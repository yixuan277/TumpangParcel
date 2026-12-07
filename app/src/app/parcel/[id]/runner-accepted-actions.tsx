"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { toWaNumber } from "@/lib/phone";
import { DemoWhatsAppButton } from "./demo-whatsapp-button";
import { StickyBar } from "./sticky-bar";
import { errorMessage } from "@/lib/errors";

type Props = {
  parcelId: string;
  ownerName: string;
  ownerWhatsapp: string;
  isDemo?: boolean;
};

export function RunnerAcceptedActions({
  parcelId,
  ownerName,
  ownerWhatsapp,
  isDemo = false,
}: Props) {
  const router = useRouter();
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function transition(
    action: "release" | "not-found" | "collected",
  ) {
    setWorking(action);
    setError(null);
    try {
      const supabase = createClient();
      const update =
        action === "not-found"
          ? { status: "OPEN", runner_id: null, last_not_found_at: new Date().toISOString() }
          : action === "collected"
            ? { status: "COLLECTED", collected_at: new Date().toISOString() }
            : { status: "OPEN", runner_id: null };
      const { error: updateError } = await supabase
        .from("parcels")
        .update(update)
        .eq("id", parcelId)
        .eq("status", "ACCEPTED");
      if (updateError) throw updateError;
      setWorking(null); // reset before navigating away
      router.refresh();
      if (action !== "collected") router.push("/runner");
    } catch (err) {
      setError(
        errorMessage(err, "Could not update. Please try again."),
      );
      setWorking(null);
    }
  }

  const waText = `Hi ${ownerName}, I'm collecting your parcel from Bilik Parcel.`;

  const secondary = (
    <>
      {isDemo ? (
        <DemoWhatsAppButton
          label={`Message ${ownerName} on WhatsApp`}
          name={ownerName}
          prefilledText={waText}
        />
      ) : (
      <a
        href={`https://wa.me/${toWaNumber(ownerWhatsapp)}?text=${encodeURIComponent(waText)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-[44px] items-center justify-center rounded-full border border-green-600 bg-white text-sm font-bold text-green-700"
      >
        Message {ownerName} on WhatsApp
      </a>
      )}
      <button
        type="button"
        onClick={() => transition("not-found")}
        disabled={working !== null}
        className="min-h-[44px] w-full rounded-full border border-amber-500 bg-white text-sm font-bold text-amber-700 disabled:opacity-60"
      >
        {working === "not-found" ? "Reporting…" : "Not on shelf yet"}
      </button>
      <button
        type="button"
        onClick={() => transition("release")}
        disabled={working !== null}
        className="min-h-[44px] w-full rounded-full border border-gray-300 bg-white text-sm font-bold text-gray-700 disabled:opacity-60"
      >
        {working === "release" ? "Cancelling…" : "Cancel pickup"}
      </button>
    </>
  );

  return (
    <>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <StickyBar
        secondary={secondary}
        primary={
          <button
            type="button"
            onClick={() => transition("collected")}
            disabled={working !== null}
            className="min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
          >
            {working === "collected" ? "Marking…" : "Collected ✅"}
          </button>
        }
      />
    </>
  );
}
