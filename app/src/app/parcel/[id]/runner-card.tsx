"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { formatTime } from "@/lib/format";
import { toWaNumber } from "@/lib/phone";
import { DemoWhatsAppButton } from "./demo-whatsapp-button";
import { Avatar } from "@/components/avatar";
import type { Parcel } from "@/lib/types";

type Counterpart = {
  name: string;
  whatsapp: string;
  duitnow_qr_path: string | null;
  photo_path: string | null;
};

/** OWNER card: "Your runner" with avatar, accepted time and WhatsApp button. */
export function RunnerCard({
  parcel,
  isDemo = false,
}: {
  parcel: Parcel;
  isDemo?: boolean;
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
        else setError("Could not load the runner's details.");
      });
  }, [parcel.id]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!counterpart) return <p className="text-sm text-ink-2">Loading…</p>;

  const waHref = `https://wa.me/${toWaNumber(counterpart.whatsapp)}?text=${encodeURIComponent(
    `Hi ${counterpart.name}, about my parcel pickup — `,
  )}`;

  return (
    <div className="card-v3 p-4">
      <div className="flex items-center gap-3">
        <Avatar
          name={counterpart.name}
          photoPath={counterpart.photo_path}
          size={48}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-bold">{counterpart.name}</p>
          <p className="text-xs text-ink-2">
            Accepted {formatTime(parcel.accepted_at)}
          </p>
        </div>
      </div>
      {isDemo ? (
        <div className="mt-3">
          <DemoWhatsAppButton
            label={`WhatsApp ${counterpart.name}`}
            name={counterpart.name}
            prefilledText={`Hi ${counterpart.name}, about my parcel pickup — `}
          />
        </div>
      ) : (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex min-h-[44px] items-center justify-center rounded-full bg-green-600 text-sm font-bold text-white"
        >
          WhatsApp {counterpart.name}
        </a>
      )}
    </div>
  );
}
