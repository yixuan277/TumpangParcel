"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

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

      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidKey) {
        setState("missing-key");
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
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

      setState("on");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not turn on notifications.",
      );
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
  })();
  // Never let push cleanup block logout for more than 3 seconds.
  await Promise.race([
    cleanup.catch(() => {}),
    new Promise<void>((resolve) => setTimeout(resolve, 3000)),
  ]);
}
