"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { formatTime } from "@/lib/format";
import type { Parcel } from "@/lib/types";
import { OwnerAcceptedActions } from "./owner-accepted-actions";
import { RunnerAcceptedActions } from "./runner-accepted-actions";

type Counterpart = { name: string; whatsapp: string; duitnow_qr_path: string | null };

export function AcceptedSection({
  parcel,
  isOwner,
  myName,
}: {
  parcel: Parcel;
  isOwner: boolean;
  myName: string;
}) {
  const router = useRouter();
  const [counterpart, setCounterpart] = useState<Counterpart | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .rpc("get_counterpart", { p_parcel_id: parcel.id })
      .then(({ data, error: rpcError }) => {
        if (rpcError) setError(rpcError.message);
        else if (data && data.length > 0) setCounterpart(data[0]);
        else setError("Could not load the other party's details.");
      });
  }, [parcel.id]);

  // Owner page updates by itself when the runner acts: poll every 5 seconds.
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [router]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!counterpart) return <p className="text-sm text-gray-500">Loading…</p>;

  if (isOwner) {
    return (
      <>
        <p className="rounded-2xl bg-white p-4 text-base shadow-sm">
          <span className="font-bold">{counterpart.name}</span> is on it 🏃
        </p>
        <OwnerAcceptedActions parcelId={parcel.id} runnerName={counterpart.name} />
      </>
    );
  }

  return (
    <>
      <div className="rounded-2xl border-2 border-teal-700 bg-white p-4 shadow-sm">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-teal-700">
          Wakil Ambil — show to Bilik Parcel staff
        </p>
        <p className="text-base font-semibold leading-relaxed">
          {counterpart.name} authorizes {myName} to collect parcel ...
          {parcel.tracking_last4} ({parcel.courier}), name on label:{" "}
          {parcel.recipient_name}.
        </p>
        <p className="mt-2 text-xs text-gray-500">
          Authorized at {formatTime(parcel.accepted_at)}.
        </p>
        <p className="mt-2 text-xs text-gray-500">
          Peer authorization note, not an official kolej document. Staff may ask for
          more proof.
        </p>
      </div>
      <RunnerAcceptedActions
        parcelId={parcel.id}
        ownerName={counterpart.name}
        ownerWhatsapp={counterpart.whatsapp}
      />
    </>
  );
}
