"use client";

import { useState } from "react";

/**
 * Demo replacement for the real WhatsApp link: same-looking green button,
 * but tapping opens a bottom sheet explaining what the real button does.
 */
export function DemoWhatsAppButton({
  label,
  name,
  prefilledText,
}: {
  label: string; // exact label the real link would show
  name: string;
  prefilledText: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-[44px] w-full items-center justify-center rounded-full bg-green-600 text-sm font-bold text-white"
      >
        {label}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-4 pb-6">
          <div className="w-full max-w-[448px] rounded-3xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-bold">💬 Chat on WhatsApp</h2>
            <p className="mt-1 text-sm text-gray-600">
              In the real app, this opens a WhatsApp chat with{" "}
              <span className="font-bold">{name}</span> with a ready-made
              message, e.g. &quot;{prefilledText}&quot;. Use it to say where to
              drop your parcel or ask if they&apos;ve arrived.
            </p>
            <p className="mt-2 text-xs text-gray-500">
              Turned off in demo so you don&apos;t message a stranger.
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-4 min-h-[48px] w-full rounded-full bg-primary text-sm font-bold text-white"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
