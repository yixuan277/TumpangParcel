"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { errorMessage } from "@/lib/errors";

export type PushState =
  | "loading"
  | "unsupported"
  | "ios-browser" // iPhone/iPad Safari not installed to home screen
  | "denied" // blocked in browser settings
  | "on"
  | "off"
  | "missing-key"; // VAPID public key not configured

function detectState(): PushState {
  if (
    typeof process !== "undefined" &&
    !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  ) {
    return "missing-key";
  }
  if (typeof window === "undefined") return "loading";
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    // iOS Safari supports Web Push only from a home-screen web app
    if (/iPad|iPhone|iPod/.test(navigator.userAgent) && !(window.navigator as Navigator & { standalone?: boolean }).standalone) {
      return "ios-browser";
    }
    return "unsupported";
  }
  return "loading";
}

async function currentState(): Promise<PushState> {
  if (
    typeof process !== "undefined" &&
    !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  ) {
    return "missing-key";
  }
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    if (/iPad|iPhone|iPod/.test(navigator.userAgent) && !(window.navigator as Navigator & { standalone?: boolean }).standalone) {
      return "ios-browser";
    }
    return "unsupported";
  }
  const permission = Notification.permission;
  if (permission === "denied") return "denied";

  // Never await serviceWorker.ready here: it hangs when no worker is
  // registered yet (first-time users). getRegistration resolves to null.
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return "off";
  const sub = await reg.pushManager.getSubscription();
  if (permission === "granted" && sub) return "on";
  return "off";
}

/** Run currentState() with a 3s safety timeout so the UI never stays on "loading". */
function withTimeout(): Promise<PushState> {
  return Promise.race([
    currentState().catch(() => "off" as PushState),
    new Promise<PushState>((resolve) => {
      setTimeout(() => resolve("off"), 3000);
    }),
  ]);
}

const OPTOUT_KEY = "tp-push-optout";
const REGISTERED_KEY = "tp-push-registered";

function setOptOut(v: boolean) {
  try {
    if (v) localStorage.setItem(OPTOUT_KEY, "1");
    else localStorage.removeItem(OPTOUT_KEY);
  } catch {
    // storage may be unavailable; ignore
  }
}

function isOptedOut(): boolean {
  try {
    return localStorage.getItem(OPTOUT_KEY) === "1";
  } catch {
    return false;
  }
}

async function currentUserId(): Promise<string | null> {
  try {
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

const IOS_HINT =
  "On iPhone: tap Share, then Add to Home Screen, then open TumpangParcel from your home screen and turn notifications on there.";

/** Web push subscription state + actions. Permission is only requested on explicit user tap. */
export function usePush() {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const s = detectState();
      if (cancelled) return;
      if (s !== "loading") {
        setState(s);
        return;
      }
      setState(await withTimeout());
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const subscribe = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      // Permission is requested here — only on an explicit user tap.
      const permission = await Notification.requestPermission();
      if (permission === "denied") {
        setState("denied");
        return;
      }
      if (permission !== "granted") return;

      const ok = await ensurePushSubscription();
      if (!ok) throw new Error("Could not turn on notifications.");
      setOptOut(false);
      setState("on");
    } catch (err) {
      setError(errorMessage(err, "Could not turn on notifications."));
    } finally {
      setBusy(false);
    }
  }, []);

  const unsubscribe = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        const supabase = createClient();
        const { error: deleteError } = await supabase
          .from("push_subscriptions")
          .delete()
          .eq("endpoint", endpoint);
        if (deleteError) throw deleteError;
        await sub.unsubscribe();
      }
      setOptOut(true); // user deliberately turned notifications off
      setState("off");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not turn off notifications.",
      );
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, error, subscribe, unsubscribe, iosHint: IOS_HINT };
}

/**
 * Best-effort cleanup used on Log out: unsubscribe the browser and delete the
 * current endpoint's row so the device never keeps receiving a previous
 * account's notifications. Never throws.
 */
export async function unsubscribeForLogout(): Promise<void> {
  const cleanup = (async () => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    // getRegistration resolves to null when no worker is registered yet;
    // awaiting serviceWorker.ready would hang forever in that case.
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    const endpoint = sub.endpoint;
    const supabase = createClient();
    await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
    await sub.unsubscribe();
    try {
      localStorage.removeItem(REGISTERED_KEY); // next account re-registers
      // NOTE: no opt-out flag here — logging out is not turning push off.
    } catch {
      // ignore
    }
  })();
  // Never let push cleanup block logout for more than 3 seconds.
  await Promise.race([
    cleanup.catch(() => {}),
    new Promise<void>((resolve) => setTimeout(resolve, 3000)),
  ]);
}

/** Check whether Web Push is supported and the VAPID key is configured. */
function pushSupported(): boolean {
  if (
    typeof process === "undefined" ||
    !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  ) {
    return false;
  }
  if (typeof window === "undefined") return false;
  return "serviceWorker" in navigator && "PushManager" in window;
}

/**
 * Register /sw.js, wait for ready (3s safety timeout), get or create the
 * push subscription and save it via the register_push RPC.
 * Does NOT request permission — callers must have "granted" already.
 */
async function ensurePushSubscription(): Promise<boolean> {
  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidKey) return false;

  const regPromise = navigator.serviceWorker.register("/sw.js").then(async () => {
    // serviceWorker.ready hangs when registration is slow; guard with a timeout
    return Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Service worker timeout")), 3000),
      ),
    ]);
  });

  const reg = await regPromise;
  const existing = await reg.pushManager.getSubscription();
  const sub =
    existing ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: vapidKey,
    }));

  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error("Could not read the subscription.");
  }

  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Not signed in.");

  const { error: rpcError } = await supabase.rpc("register_push", {
    p_endpoint: json.endpoint,
    p_p256dh: json.keys.p256dh,
    p_auth: json.keys.auth,
  });
  if (rpcError) throw rpcError;
  const uid = await currentUserId();
  if (uid) {
    try {
      localStorage.setItem(REGISTERED_KEY, uid);
    } catch {
      // ignore
    }
  }
  return true;
}

/**
 * Silent auto re-subscribe: only when push is supported, the VAPID key is
 * configured and permission is already "granted". NEVER requests permission.
 * Swallows all errors (warn only); resolves within ~3s worst case.
 */
export async function resubscribeIfAllowed(): Promise<void> {
  try {
    if (!pushSupported()) return;
    if (typeof Notification === "undefined") return;
    if (Notification.permission !== "granted") return;
    if (isOptedOut()) return; // user turned the toggle off — respect it

    // Already registered for this user? No need to touch the database again.
    const uid = await currentUserId();
    if (uid) {
      try {
        if (localStorage.getItem(REGISTERED_KEY) === uid) {
          const reg = await navigator.serviceWorker.getRegistration();
          const sub = await reg?.pushManager.getSubscription();
          if (sub) return; // still subscribed — nothing to do
        }
      } catch {
        // fall through and re-register
      }
    }

    const ok = await Promise.race([
      ensurePushSubscription(),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 3000)),
    ]);
    if (!ok) console.warn("Push auto re-subscribe timed out or failed");
  } catch (err) {
    console.warn("Push auto re-subscribe skipped:", err);
  }
}
