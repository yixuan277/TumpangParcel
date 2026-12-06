"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { errorMessage } from "@/lib/errors";

/** Demo-only: the "mark tip paid" action shown to the owner for demo parcels. */
export function DemoTipPaidButton({ parcelId }: { parcelId: string }) {
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function markPaid() {
    setWorking(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("parcels")
        .update({ tip_paid: true })
        .eq("id", parcelId)
        .eq("status", "DELIVERED")
        .eq("tip_paid", false);
      if (error) throw error;
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Could not update. Please try again."));
      setWorking(false);
    }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={markPaid}
        disabled={working}
        className="min-h-[52px] w-full rounded-full bg-green-600 text-base font-bold text-white disabled:opacity-60"
      >
        {working ? "Updating…" : "Mark tip paid"}
      </button>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
