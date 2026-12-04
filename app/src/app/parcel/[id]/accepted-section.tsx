"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { formatTime } from "@/lib/format";
import type { Parcel } from "@/lib/types";
import { OwnerAcceptedActions } from "./owner-accepted-actions";
import { RunnerAcceptedActions } from "./runner-accepted-actions";
import { WakilAmbilFullscreen } from "./wakil-ambil-fullscreen";
import { ReportBlockButton } from "./report-block-button";
import { Avatar } from "@/components/avatar";
import { AutoRefresh } from "./auto-refresh";

type Counterpart = {
  name: string;
  whatsapp: string;
  duitnow_qr_path: string | null;
  photo_path: string | null;
};

export function AcceptedSection({
  parcel,
  isOwner,
  myName,
}: {
  parcel: Parcel;
  isOwner: boolean;
  myName: string;
}) {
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

  // Page updates by itself while the runner works: poll every 5 seconds.
  return (
    <>
      <AutoRefresh active={true} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!counterpart && !error && (
        <p className="text-sm text-gray-500">Loading…</p>
      )}
      {counterpart && isOwner && (
        <>
          <p className="flex items-center gap-3 rounded-2xl bg-white p-4 text-base shadow-sm">
            <Avatar name={counterpart.name} photoPath={counterpart.photo_path} size={48} />
            <span>
              <span className="font-bold">{counterpart.name}</span> is on it 🏃
            </span>
          </p>
          <OwnerAcceptedActions parcelId={parcel.id} runnerName={counterpart.name} />
          <ReportBlockButton
            parcelId={parcel.id}
            reportedId={parcel.runner_id}
          />
        </>
      )}
      {counterpart && !isOwner && (
        <>
          <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
            <Avatar name={counterpart.name} photoPath={counterpart.photo_path} size={40} />
            <p className="text-sm text-gray-600">
              Picking up for <span className="font-bold">{counterpart.name}</span>
            </p>
          </div>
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
              Peer authorization note, not an official kolej document. Staff may ask
              for more proof.
            </p>
            <div className="mt-3">
              <WakilAmbilFullscreen
                parcel={parcel}
                ownerName={counterpart.name}
                runnerName={myName}
              />
            </div>
          </div>
          <RunnerAcceptedActions
            parcelId={parcel.id}
            ownerName={counterpart.name}
            ownerWhatsapp={counterpart.whatsapp}
          />
          <ReportBlockButton
            parcelId={parcel.id}
            reportedId={parcel.owner_id}
          />
        </>
      )}
    </>
  );
}
