import { NextResponse } from "next/server";
import * as webpushNs from "web-push";

// web-push ships as CommonJS; pick the concrete API off the namespace.
const webpush = (webpushNs as unknown as { default?: typeof webpushNs })?.default ?? webpushNs;

export const maxDuration = 30;

type SubscriptionJson = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

/**
 * Only well-known push services are allowed — never request any other host.
 * Mirrors the validation in push.sql register_push.
 */
function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  const h = url.hostname;
  return (
    h === "fcm.googleapis.com" ||
    h === "updates.push.services.mozilla.com" ||
    h === "web.push.apple.com" ||
    h.endsWith(".push.apple.com") ||
    h.endsWith(".notify.windows.com")
  );
}

type PushBody = {
  title: string;
  body: string;
  url?: string;
  subscriptions: SubscriptionJson[];
};

/** Constant-time string compare (equalises timing across differing lengths). */
function timingSafeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) {
    // still burn comparable time before failing
    bb.compare(ab, 0, Math.min(ab.length, bb.length));
    return false;
  }
  return ab.equals(bb);
}

function parseBody(raw: unknown): PushBody | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.title !== "string" || o.title.length === 0 || o.title.length > 200)
    return null;
  if (typeof o.body !== "string" || o.body.length === 0 || o.body.length > 500)
    return null;
  if (o.url !== undefined && (typeof o.url !== "string" || o.url.length > 300))
    return null;
  if (!Array.isArray(o.subscriptions) || o.subscriptions.length === 0)
    return null;
  if (o.subscriptions.length > 100) return null;
  const subs: SubscriptionJson[] = [];
  for (const s of o.subscriptions) {
    if (typeof s !== "object" || s === null) return null;
    const so = s as Record<string, unknown>;
    const keys = so.keys as Record<string, unknown> | undefined;
    if (
      typeof so.endpoint !== "string" ||
      so.endpoint.length === 0 ||
      so.endpoint.length > 1000 ||
      typeof keys !== "object" ||
      keys === null ||
      typeof keys.p256dh !== "string" ||
      keys.p256dh.length === 0 ||
      keys.p256dh.length > 500 ||
      typeof keys.auth !== "string" ||
      keys.auth.length === 0 ||
      keys.auth.length > 500
    ) {
      return null;
    }
    subs.push({
      endpoint: so.endpoint,
      keys: { p256dh: keys.p256dh, auth: keys.auth },
    });
  }
  return { title: o.title, body: o.body, url: o.url, subscriptions: subs };
}

export async function POST(request: Request) {
  const secret = process.env.PUSH_SECRET;
  const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT;

  // Feature disabled when env vars are missing: do nothing, never crash.
  if (!secret || !vapidPublic || !vapidPrivate || !vapidSubject) {
    return NextResponse.json({ sent: 0, failed: 0, disabled: true });
  }

  const provided = request.headers.get("x-push-secret") ?? "";
  if (!timingSafeEqual(provided, secret)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = parseBody(raw);
  if (!parsed) {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }

  try {
    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
  } catch {
    return NextResponse.json({ sent: 0, failed: 0, disabled: true });
  }

  let sent = 0;
  let failed = 0;
  const payload = JSON.stringify({
    title: parsed.title,
    body: parsed.body,
    url: parsed.url ?? "/notifications",
  });

  await Promise.all(
    parsed.subscriptions.map(async (sub) => {
      if (!isAllowedPushEndpoint(sub.endpoint)) {
        // never request an unknown host
        failed += 1;
        return;
      }
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
          },
          payload,
          { TTL: 60 * 60 * 24 }, // 24 h
        );
        sent += 1;
      } catch {
        // ignore individual failures (expired/invalid subscriptions etc.)
        failed += 1;
      }
    }),
  );

  return NextResponse.json({ sent, failed });
}
