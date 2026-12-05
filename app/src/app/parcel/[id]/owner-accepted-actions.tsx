"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { errorMessage } from "@/lib/errors";

export function OwnerAcceptedActions({
  parcelId,
}: {
  parcelId: string;
}) {
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reopen() {
    setWorking(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("parcels")
        .update({ status: "OPEN", runner_id: null })
        .eq("id", parcelId)
        .eq("status", "ACCEPTED");
      if (updateError) throw updateError;
      router.refresh();
    } catch (err) {
      setError(
        errorMessage(err, "Could not re-open. Please try again."),
      );
      setWorking(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={reopen}
        disabled={working}
        className="min-h-[44px] w-full rounded-full border border-gray-300 bg-white px-4 py-3 text-sm font-bold text-gray-700 disabled:opacity-60"
      >
        {working ? "Re-opening…" : "Runner not responding? Re-open request"}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
