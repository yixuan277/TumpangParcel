"use client";

import Link from "next/link";
import { Package, ChevronRight, MapPin, Sparkles } from "lucide-react";
import type { Parcel } from "@/lib/types";
import { formatTip } from "@/lib/format";
import { extrasOf } from "@/lib/types";

const STEPS = ["Open", "Accepted", "Collected", "Delivered"] as const;

function stepIndex(p: Parcel): number {
  switch (p.status) {
    case "OPEN":
      return 0;
    case "ACCEPTED":
      return 1;
    case "COLLECTED":
      return 2;
    case "DELIVERED":
      return 3;
    default:
      return 0; // CANCELLED hero is not shown
  }
}

/** Gradient hero for the user's active parcel (or an empty CTA). */
export function HomeHero({
  parcel,
  moreCount = 0,
}: {
  parcel: Parcel | null;
  moreCount?: number;
}) {
  if (!parcel) {
    return (
      <Link
        href="/new"
        className="hero-gradient relative block overflow-hidden rounded-3xl p-[18px] text-white"
      >
        <div className="flex items-start justify-between">
          <small className="text-[11px] font-bold uppercase tracking-wide opacity-80">
            Nothing active right now
          </small>
          <Sparkles size={20} aria-hidden className="opacity-80" />
        </div>
        <p className="mt-2 text-[19px] font-bold leading-snug">
          Lazy to collect your parcel?
        </p>
        <p className="mt-1 text-[11px] opacity-80">
          Post a request — a blockmate picks it up for you.
        </p>
        <span className="mt-4 inline-flex min-h-[40px] items-center rounded-xl bg-white/15 px-4 text-sm font-bold">
          Request a pickup
        </span>
      </Link>
    );
  }

  const current = stepIndex(parcel);
  const label = STEPS[current];

  return (
    <div className="flex flex-col">
    <Link
      href={`/parcel/${parcel.id}`}
      className="hero-gradient relative block overflow-hidden rounded-3xl p-[18px] text-white"
      aria-hidden={false}
    >
      {/* decorative circle */}
      <span className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />

      <div className="flex items-center justify-between">
        <small className="text-[11px] font-bold uppercase tracking-wide opacity-80">
          {parcel.status === "DELIVERED" ? "Recent" : "Your active parcel"}
        </small>
        <span className="rounded-full bg-white px-2.5 py-[5px] text-[11px] font-bold text-primary">
          {label}
        </span>
      </div>
      <p className="mt-2 text-[19px] font-bold leading-snug">
        {parcel.courier} · …{parcel.tracking_last4}
        {extrasOf(parcel).length > 0 && ` · ${extrasOf(parcel).length + 1} parcels`}
      </p>
      <small className="text-[11px] opacity-80">
        Drop-off: {parcel.dropoff_location} · Tip{" "}
        {parcel.tip_rm > 0 ? formatTip(parcel.tip_rm) : "Free"}
      </small>

      {/* progress line — dots at 0%, 33.3%, 66.7%, 100% */}
      <div className="mt-[18px] flex items-center">
        {STEPS.map((s, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <span
              key={s}
              className={i < STEPS.length - 1 ? "flex flex-1 items-center" : "flex flex-none items-center"}
            >
              <span
                className={`h-3.5 w-3.5 flex-none rounded-full border-2 ${
                  now
                    ? "border-amber-soft bg-amber-soft shadow-[0_0_0_4px_rgba(251,191,36,0.3)]"
                    : done
                      ? "border-white bg-white"
                      : "border-white bg-transparent"
                }`}
              />
              {i < STEPS.length - 1 && (
                <span className={`h-0.5 flex-1 ${done ? "bg-white" : "bg-white/35"}`} />
              )}
            </span>
          );
        })}
      </div>
      {/* labels positioned under their own dots */}
      <div className="relative mt-1 h-4">
        {STEPS.map((s, i) => {
          const position =
            i === 0
              ? "left-0"
              : i === STEPS.length - 1
                ? "right-0"
                : { 1: "left-[33.333%]", 2: "left-[66.667%]" }[i] ?? "";
          const alignment =
            i === 0 ? "" : i === STEPS.length - 1 ? "" : "-translate-x-1/2";
          return (
            <span
              key={s}
              className={`absolute ${position} ${alignment} whitespace-nowrap text-[10.5px] opacity-90`}
            >
              {s}
            </span>
          );
        })}
      </div>

      <div className="mt-[14px] flex items-center justify-between border-t border-white/20 pt-3">
        <span className="flex items-center gap-1 text-[11px] opacity-90">
          <MapPin size={12} aria-hidden /> Tap to track
        </span>
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20">
          <ChevronRight size={18} aria-hidden />
        </span>
      </div>
    </Link>
      {moreCount > 0 && (
        <Link
          href="/parcels"
          className="mt-2 self-end text-sm text-primary underline"
        >
          +{moreCount} more requests →
        </Link>
      )}
    </div>
  );
}

export function ParcelBoxIcon({ size = 18 }: { size?: number }) {
  return (
    <span className="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-xl bg-teal-tint text-primary">
      <Package size={size} strokeWidth={1.8} aria-hidden />
    </span>
  );
}
