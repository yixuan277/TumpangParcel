"use client";

import { useEffect, useState } from "react";
import type { Parcel } from "@/lib/types";

/**
 * Full-screen Wakil Ambil mode: big text, high contrast, live clock,
 * screen kept awake. The key screen for the demo video.
 */
export function WakilAmbilFullscreen({
  parcel,
  ownerName,
  runnerName,
}: {
  parcel: Parcel;
  ownerName: string;
  runnerName: string;
}) {
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    if (!open) return;
    const clock = setInterval(() => setNow(new Date()), 1000);
    // Best-effort screen wake lock while the card is shown to staff.
    let wakeLock: { release: () => Promise<void> } | null = null;
    let cancelled = false;
    navigator.wakeLock
      ?.request("screen")
      .then((wl) => {
        if (cancelled) wl.release();
        else wakeLock = wl;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      clearInterval(clock);
      wakeLock?.release().catch(() => {});
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white"
      >
        Show to staff
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex flex-col bg-teal-700 p-6 text-white">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-widest">
              Wakil Ambil
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[44px] rounded-full border border-white/60 px-4 text-sm font-bold"
            >
              Close
            </button>
          </div>

          <div className="mt-8 flex flex-1 flex-col justify-center gap-6">
            <p className="text-3xl font-bold leading-snug">{ownerName}</p>
            <p className="text-lg text-teal-50">authorizes</p>
            <p className="text-3xl font-bold leading-snug">{runnerName}</p>
            <div className="rounded-3xl bg-white p-6 text-gray-900">
              <p className="text-2xl font-bold">Parcel ...{parcel.tracking_last4}</p>
              <p className="mt-1 text-xl">{parcel.courier}</p>
              <p className="mt-4 text-base text-gray-600">
                Name on label:{" "}
                <span className="font-bold text-gray-900">{parcel.recipient_name}</span>
              </p>
            </div>
          </div>

          <div className="mt-8 text-center">
            <p className="text-4xl font-bold tabular-nums">
              {now
                ? now.toLocaleTimeString("en-MY", {
                    timeZone: "Asia/Kuala_Lumpur",
                  })
                : ""}
            </p>
            <p className="mt-1 text-sm text-teal-50">
              Authorized at{" "}
              {parcel.accepted_at
                ? new Date(parcel.accepted_at).toLocaleString("en-MY", {
                    timeZone: "Asia/Kuala_Lumpur",
                  })
                : "—"}
            </p>
            <p className="mt-4 text-xs text-teal-100">
              Peer authorization note, not an official kolej document. Staff may ask
              for more proof.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
