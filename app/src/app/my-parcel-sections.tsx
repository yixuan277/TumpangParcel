"use client";

import { useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { formatTime } from "@/lib/format";
import { DEMO_KOLEJ, type Parcel } from "@/lib/types";

function isRecent(p: Parcel, tab: "recent" | "past"): boolean {
  const active =
    p.status === "OPEN" ||
    p.status === "ACCEPTED" ||
    p.status === "COLLECTED" ||
    (p.status === "DELIVERED" &&
      Boolean(
        p.delivered_at &&
          Date.now() - new Date(p.delivered_at).getTime() < 24 * 60 * 60 * 1000,
      ));
  if (tab === "recent") return active;
  return !active; // older DELIVERED and CANCELLED
}

function ParcelList({ parcels, emptyText }: { parcels: Parcel[]; emptyText: string }) {
  if (parcels.length === 0) {
    return (
      <p className="rounded-2xl bg-white p-4 text-sm text-gray-500 shadow-sm">
        {emptyText}
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {parcels.map((p) => (
        <li key={p.id}>
          <Link
            href={`/parcel/${p.id}`}
            className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm"
          >
            <span className="min-w-0">
              <span className="block truncate font-semibold">
                {p.recipient_name} · ...{p.tracking_last4}
                {p.kolej === DEMO_KOLEJ && (
                  <span className="ml-2 rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-600">
                    Demo
                  </span>
                )}
              </span>
              <span className="block text-xs text-gray-500">
                {p.courier} · {formatTime(p.created_at)}
              </span>
            </span>
            <StatusBadge status={p.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Section({
  title,
  parcels,
  emptyText,
}: {
  title: string;
  parcels: Parcel[];
  emptyText: string;
}) {
  const [tab, setTab] = useState<"recent" | "past">("recent");
  const shown = parcels.filter((p) => isRecent(p, tab));

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wide text-gray-500">
          {title}
        </h2>
        <div className="flex gap-1">
          {(["recent", "past"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`min-h-[32px] rounded-full border px-3 text-xs font-bold ${
                tab === t
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-gray-300 bg-white text-gray-700"
              }`}
            >
              {t === "recent" ? "Recent" : "Past"}
            </button>
          ))}
        </div>
      </div>
      <ParcelList
        parcels={shown}
        emptyText={
          tab === "recent"
            ? emptyText
            : "Nothing here yet."
        }
      />
    </section>
  );
}

export function MyParcelSections({
  requested,
  collecting,
}: {
  requested: Parcel[];
  collecting: Parcel[];
}) {
  return (
    <>
      <Section
        title="Parcels I requested"
        parcels={requested}
        emptyText="No requests yet. Post one — a blockmate will pick it up!"
      />
      <Section
        title="Parcels I'm collecting"
        parcels={collecting}
        emptyText="Not collecting any parcels yet. Check the board to earn tips!"
      />
    </>
  );
}
