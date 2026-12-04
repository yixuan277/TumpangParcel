"use client";

import { useState } from "react";
import Link from "next/link";
import { formatTime } from "@/lib/format";
import { DEMO_KOLEJ, type Parcel } from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";
import { ParcelBoxIcon } from "@/components/home-hero";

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
      <p className="card-v3 p-4 text-sm text-ink-2">{emptyText}</p>
    );
  }
  return (
    <div className="card-v3 mt-2 px-3.5 py-1">
      <ul>
        {parcels.map((p) => (
          <li key={p.id} className="border-b border-card-line last:border-none">
            <Link
              href={`/parcel/${p.id}`}
              className="flex items-center py-3"
            >
              <ParcelBoxIcon />
              <span className="ml-3 flex min-w-0 flex-1 flex-col">
                <span className="flex min-w-0 items-center gap-2">
                  <b className="min-w-0 flex-1 truncate text-sm font-bold">
                    {p.courier} · …{p.tracking_last4}
                  </b>
                  {p.kolej === DEMO_KOLEJ && (
                    <span className="flex-none rounded-full bg-pill-grey-bg px-2 py-0.5 text-[10px] font-bold uppercase text-pill-grey-text">
                      Demo
                    </span>
                  )}
                </span>
                <span className="block text-[11.5px] text-ink-2">
                  {formatTime(p.created_at)}
                </span>
              </span>
              <StatusBadge status={p.status} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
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
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold">{title}</h2>
        <div className="flex gap-1.5">
          {(["recent", "past"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`min-h-[30px] rounded-full px-3.5 text-xs font-semibold ${
                tab === t
                  ? "bg-primary text-white"
                  : "bg-white text-pill-grey-text"
              }`}
            >
              {t === "recent" ? "Recent" : "Past"}
            </button>
          ))}
        </div>
      </div>
      <ParcelList
        parcels={shown}
        emptyText={tab === "recent" ? emptyText : "Nothing here yet."}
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
