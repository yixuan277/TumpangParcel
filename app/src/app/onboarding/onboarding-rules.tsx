"use client";

import { useState } from "react";
import { LogoFull } from "@/components/logo";

const NOT_CARRIED = [
  "Cash and other valuables",
  "Fragile items",
  "Illegal items",
];

/** "Before you start" rules gate — shown before the onboarding form. */
export default function OnboardingRules({
  children,
}: {
  children: React.ReactNode;
}) {
  const [accepted, setAccepted] = useState(false);

  if (accepted) return <>{children}</>;

  return (
    <div className="flex flex-1 flex-col justify-center gap-5">
      <div className="flex flex-col items-center gap-2">
        <LogoFull height={72} />
        <p className="text-center text-sm text-ink-2">
          Lazy to collect your parcel? Tumpang a blockmate.
        </p>
      </div>
      <div className="card-v3 p-5">
        <h1 className="text-2xl font-bold">Before you start</h1>
        <ul className="mt-3 flex flex-col gap-2 text-sm text-gray-700">
          <li>We only handle parcels — nothing else.</li>
          <li>Tips are in RM only.</li>
          <li>
            <span className="font-semibold">Runners will NOT carry:</span>
            <ul className="mt-1 flex list-inside list-disc flex-col gap-1 text-gray-600">
              {NOT_CARRIED.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </li>
          <li className="font-bold">
            Use at your own risk. TumpangParcel only connects blockmates — we
            don&apos;t handle, insure or guarantee any parcel, and we&apos;re not
            responsible for loss, damage or delays. Check your parcel when you get
            it.
          </li>
        </ul>
        <button
          type="button"
          onClick={() => setAccepted(true)}
          className="mt-5 min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white"
        >
          I understand
        </button>
      </div>
    </div>
  );
}
