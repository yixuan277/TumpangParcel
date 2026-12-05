"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { errorMessage } from "@/lib/errors";
import { Toast } from "@/components/toast";

type Action = "reopen" | "cancel" | null;

export function OwnerAcceptedActions({
  parcelId,
}: {
  parcelId: string;
}) {
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [working, setWorking] = useState<Action>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Shared first step: re-open (status OPEN, runner cleared), same as before.
  async function reopenForOtherRunners() {
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("parcels")
      .update({ status: "OPEN", runner_id: null })
      .eq("id", parcelId)
      .eq("status", "ACCEPTED");
    if (updateError) throw updateError;
  }

  async function handleReopen() {
    setWorking("reopen");
    setError(null);
    try {
      await reopenForOtherRunners();
      setSheetOpen(false);
      setWorking(null);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Could not re-open. Please try again."));
      setWorking(null);
    }
  }

  async function handleCancel() {
    setWorking("cancel");
    setError(null);
    try {
      // step 1: same re-open (the cancel path expects an OPEN parcel)
      await reopenForOtherRunners();
      // step 2: same cancel code path as CancelRequestButton
      const supabase = createClient();
      const { error: cancelError } = await supabase
        .from("parcels")
        .update({ status: "CANCELLED" })
        .eq("id", parcelId)
        .eq("status", "OPEN");
      if (cancelError) throw cancelError;
      setSheetOpen(false);
      setWorking(null);
      setToast("Request cancelled");
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Could not cancel. Please try again."));
      setWorking(null);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        disabled={working !== null}
        className="min-h-[44px] w-full rounded-full border border-gray-300 bg-white px-4 py-3 text-sm font-bold text-gray-700 disabled:opacity-60"
      >
        Runner not responding? Re-open request
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}

      {sheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-4 pb-6">
          <div className="w-full max-w-[448px] rounded-3xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-bold">Runner not responding?</h2>
            <p className="mt-1 text-sm text-gray-600">
              Try WhatsApp first. If they still don&apos;t reply, choose what to do:
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <button
                type="button"
                onClick={handleReopen}
                disabled={working !== null}
                className="min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
              >
                {working === "reopen" ? "Working…" : "Re-open for other runners"}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={working !== null}
                className="min-h-[52px] w-full rounded-full border border-gray-300 bg-white text-base font-bold text-red-600 disabled:opacity-60"
              >
                {working === "cancel" ? "Working…" : "Cancel my request"}
              </button>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                disabled={working !== null}
                className="min-h-[44px] w-full text-sm font-semibold text-gray-500 underline"
              >
                Keep waiting
              </button>
            </div>
          </div>
        </div>
      )}
      <Toast message={toast} />
    </div>
  );
}
