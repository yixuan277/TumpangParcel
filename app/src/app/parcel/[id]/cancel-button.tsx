"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { errorMessage } from "@/lib/errors";

export function CancelRequestButton({ parcelId }: { parcelId: string }) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setCancelling(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("parcels")
        .update({ status: "CANCELLED" })
        .eq("id", parcelId)
        .eq("status", "OPEN");
      if (updateError) throw updateError;
      router.refresh();
    } catch (err) {
      setError(
        errorMessage(err, "Could not cancel. Please try again."),
      );
      setCancelling(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={cancel}
        disabled={cancelling}
        className="min-h-[44px] w-full rounded-full border border-red-600 bg-white px-4 py-3 text-sm font-bold text-red-600 disabled:opacity-60"
      >
        {cancelling ? "Cancelling…" : "Cancel request"}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
