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
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="mb-4 flex justify-center">
        <LogoFull height={56} />
      </div>
      <h1 className="font-brand text-2xl tracking-tight">Before you start</h1>
      <ul className="mt-3 flex flex-col gap-2 text-sm text-gray-700">
        <li>📦 We only handle parcels — nothing else.</li>
        <li>💰 Tips are in RM only.</li>
        <li>
          <span className="font-semibold">Runners will NOT carry:</span>
          <ul className="mt-1 flex list-inside list-disc flex-col gap-1 text-gray-600">
            {NOT_CARRIED.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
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
  );
}
