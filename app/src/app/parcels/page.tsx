"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/browser";
import { getMyProfile } from "@/lib/profile-client";
import { StatusBadge } from "@/components/status-badge";
import { formatTime } from "@/lib/format";
import { DEMO_KOLEJ, extrasOf, type Parcel } from "@/lib/types";

/** Simple list of all my parcels (owner or runner), newest first. */
export default function MyParcelsPage() {
  const [parcels, setParcels] = useState<Parcel[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const profile = await getMyProfile();
      if (!profile || cancelled) return;
      const supabase = createClient();
      const { data } = await supabase
        .from("parcels")
        .select("*")
        .or(`owner_id.eq.${profile.id},runner_id.eq.${profile.id}`)
        .order("created_at", { ascending: false })
        .limit(50);
      if (!cancelled) setParcels((data ?? []) as Parcel[]);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="flex flex-1 flex-col gap-3.5 py-[18px] pb-[110px]">
      <Link href="/" className="text-sm text-primary underline">
        ← Back
      </Link>
      <h1 className="font-brand text-2xl">My parcels</h1>
      {parcels === null ? (
        <p className="text-sm text-ink-2">Loading…</p>
      ) : parcels.length === 0 ? (
        <p className="card-v3 p-4 text-sm text-ink-2">
          No parcels yet. Post a request or help a blockmate!
        </p>
      ) : (
        <div className="card-v3 px-3.5 py-1">
          <ul>
            {parcels.map((p) => (
              <li key={p.id} className="border-b border-card-line last:border-none">
                <Link href={`/parcel/${p.id}`} className="flex items-center py-3">
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm font-bold">
                      {p.recipient_name} · …{p.tracking_last4}
                      {extrasOf(p).length > 0 &&
                        ` · ${extrasOf(p).length + 1} parcels`}
                      {p.kolej === DEMO_KOLEJ && (
                        <span className="ml-2 rounded-full bg-pill-grey-bg px-2 py-0.5 align-middle text-[10px] font-bold uppercase text-pill-grey-text">
                          Demo
                        </span>
                      )}
                    </b>
                    <span className="block text-[11.5px] text-ink-2">
                      {p.courier} · {formatTime(p.created_at)}
                    </span>
                  </span>
                  <StatusBadge status={p.status} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}
