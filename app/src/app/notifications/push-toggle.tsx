"use client";

import { Bell } from "lucide-react";
import { usePush } from "@/lib/use-push";

/** Compact push toggle row at the top of /notifications. */
export default function PushToggle() {
  const { state, busy, error, subscribe, unsubscribe } = usePush();

  const checked = state === "on";
  const disabled =
    busy ||
    state === "loading" ||
    state === "unsupported" ||
    state === "ios-browser" ||
    state === "denied" ||
    state === "missing-key";

  async function onToggle() {
    if (checked) await unsubscribe();
    else await subscribe();
  }

  return (
    <div className="card-v3 flex flex-col gap-1 p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-teal-tint text-primary">
          <Bell size={18} strokeWidth={1.8} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Push notifications</p>
          <p className="text-xs text-ink-2">Get alerts even when the app is closed</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label="Push notifications"
          disabled={disabled}
          onClick={onToggle}
          className={`flex h-[28px] w-[48px] flex-none items-center rounded-full px-[3px] transition-colors ${
            checked ? "bg-primary" : "bg-ink-3"
          } ${disabled ? "opacity-60" : ""} min-h-[44px] min-w-[44px]`}
        >
          <span
            className={`h-[22px] w-[22px] rounded-full bg-white shadow transition-transform ${
              checked ? "translate-x-[20px]" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {state === "denied" && (
        <p className="text-xs text-ink-2">
          Blocked in your browser. Allow notifications for this site in your browser
          settings.
        </p>
      )}
      {state === "ios-browser" && (
        <p className="text-xs text-ink-2">
          On iPhone, add TumpangParcel to your Home Screen first, then turn this on
          there.
        </p>
      )}
      {state === "unsupported" && (
        <p className="text-xs text-ink-2">Not supported on this browser.</p>
      )}
      {state === "missing-key" && (
        <p className="text-xs text-ink-2">Not available on this deployment yet.</p>
      )}
      {busy && <p className="text-xs text-ink-2">Working…</p>}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
