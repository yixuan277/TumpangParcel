"use client";

import { usePush } from "@/lib/use-push";

/** "Turn on notifications" card on /profile with clear states. */
export default function PushSettings() {
  const { state, busy, error, subscribe, unsubscribe, iosHint } = usePush();

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="font-bold">Notifications</p>
      <p className="mb-3 text-sm text-gray-600">
        Get a push on your phone when something happens to your parcels — even with
        the app closed.
      </p>

      {state === "loading" && <p className="text-sm text-gray-500">Checking…</p>}

      {state === "unsupported" && (
        <p className="text-sm text-gray-600">
          This browser doesn&apos;t support push notifications. Try Chrome or
          install the app to your home screen.
        </p>
      )}

      {state === "ios-browser" && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-700">
          {iosHint}
        </p>
      )}

      {state === "denied" && (
        <p className="text-sm text-gray-600">
          Notifications are blocked in your browser settings. Allow them for this
          site, then tap the button again.
        </p>
      )}

      {state === "missing-key" && (
        <p className="text-sm text-gray-500">
          Notifications aren&apos;t set up on this deployment yet.
        </p>
      )}

      {(state === "on" || state === "off") && (
        <>
          <button
            type="button"
            onClick={state === "on" ? unsubscribe : subscribe}
            disabled={busy}
            className="min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
          >
            {busy
              ? "Working…"
              : state === "on"
                ? "Turn off notifications"
                : "Turn on notifications"}
          </button>
          <p className="mt-2 text-xs text-gray-500">
            {state === "on" ? "Push notifications are on." : "Push notifications are off."}
          </p>
        </>
      )}

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
