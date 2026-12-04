"use client";

import { useState } from "react";
import Link from "next/link";
import { usePush } from "@/lib/use-push";

/** Dismissible push prompt on /notifications. Never asks automatically. */
export default function PushPrompt() {
  const { state, busy, subscribe, iosHint } = usePush();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;
  if (state === "on" || state === "loading" || state === "unsupported") return null;

  return (
    <div className="rounded-3xl bg-teal-tint p-4 shadow-sm">
      <p className="text-sm font-semibold text-teal-800">
        Get notified when your parcels move 📳
      </p>
      {state === "ios-browser" && (
        <p className="mt-2 text-xs text-amber-700">{iosHint}</p>
      )}
      {state === "denied" && (
        <p className="mt-2 text-xs text-gray-600">
          Notifications are blocked in your browser settings — allow them for this
          site first.
        </p>
      )}
      <div className="mt-3 flex items-center gap-3">
        {(state === "off" || state === "denied") && (
          <button
            type="button"
            onClick={subscribe}
            disabled={busy}
            className="min-h-[44px] flex-1 rounded-full bg-teal-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
          >
            {busy ? "Working…" : "Turn on notifications"}
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="min-h-[44px] px-3 text-sm font-semibold text-gray-500 underline"
        >
          Not now
        </button>
      </div>
      {state === "missing-key" && (
        <p className="mt-2 text-xs text-gray-500">
          Notifications aren&apos;t set up on this deployment yet.{" "}
          <Link href="/profile" className="underline">
            Profile
          </Link>
        </p>
      )}
    </div>
  );
}
