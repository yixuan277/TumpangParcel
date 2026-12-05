"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { formatTip } from "@/lib/format";
import { errorMessage } from "@/lib/errors";

export function TipReceivedButton({
  parcelId,
  tipRm,
}: {
  parcelId: string;
  tipRm: number;
}) {
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmTip() {
    setWorking(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("parcels")
        .update({ tip_paid: true })
        .eq("id", parcelId)
        .eq("status", "DELIVERED")
        .eq("tip_paid", false);
      if (updateError) throw updateError;
      router.refresh();
    } catch (err) {
      setError(
        errorMessage(err, "Could not confirm. Please try again."),
      );
      setWorking(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={confirmTip}
        disabled={working}
        className="min-h-[52px] w-full rounded-full bg-green-600 text-base font-bold text-white disabled:opacity-60"
      >
        {working ? "Confirming…" : `Tip received (${formatTip(tipRm)}) ✅`}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
