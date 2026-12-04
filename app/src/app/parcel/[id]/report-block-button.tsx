"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { getMyProfile } from "@/lib/profile-client";
import { Toast } from "@/components/toast";

const REASONS = [
  "Didn't deliver / didn't show up",
  "Parcel damaged",
  "Parcel missing or stolen",
  "Rude or harassing",
  "Other",
] as const;

export function ReportBlockButton({
  parcelId,
  reportedId,
}: {
  parcelId: string;
  reportedId: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("");
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  if (!reportedId) return null;

  async function submit() {
    if (!reason) {
      setError("Please pick a reason.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const profile = await getMyProfile();
      if (!profile) throw new Error("Profile missing — please refresh the page.");
      const supabase = createClient();
      const { error: reportError } = await supabase.from("reports").insert({
        reporter_id: profile.id,
        reported_id: reportedId,
        parcel_id: parcelId,
        reason,
        details: details.trim() || null,
      });
      if (reportError) throw reportError;
      if (alsoBlock) {
        const { error: blockError } = await supabase.from("blocks").insert({
          blocker_id: profile.id,
          blocked_id: reportedId,
        });
        if (blockError && !/duplicate key/i.test(blockError.message)) {
          throw blockError;
        }
      }
      setOpen(false);
      setReason("");
      setDetails("");
      setToast("Reported. Thanks for keeping TumpangParcel safe.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-[44px] w-full rounded-full border border-gray-300 bg-white px-4 py-3 text-sm font-bold text-gray-600"
      >
        Report or block this user
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-4 pb-6">
          <div className="flex max-h-[85dvh] w-full max-w-[448px] flex-col rounded-3xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-bold">Report or block this user</h2>
            <div className="mt-3 flex flex-col gap-2 overflow-y-auto">
              {REASONS.map((r) => (
                <label
                  key={r}
                  className="flex min-h-[44px] items-center gap-3 rounded-xl border border-gray-200 px-3 text-sm"
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={r}
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="h-4 w-4 accent-teal-700"
                  />
                  {r}
                </label>
              ))}

              <div>
                <label
                  htmlFor="report-details"
                  className="mb-1 mt-2 block text-sm font-semibold"
                >
                  Details (optional)
                </label>
                <textarea
                  id="report-details"
                  className="min-h-[80px] w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-base outline-none focus:border-teal-700"
                  value={details}
                  onChange={(e) => setDetails(e.target.value.slice(0, 500))}
                  placeholder="Tell us what happened"
                />
                <p className="mt-1 text-right text-xs text-gray-500">
                  {details.length}/500
                </p>
              </div>

              <label className="flex items-center gap-3 py-1 text-sm">
                <input
                  type="checkbox"
                  checked={alsoBlock}
                  onChange={(e) => setAlsoBlock(e.target.checked)}
                  className="h-5 w-5 accent-teal-700"
                />
                Also block this user
              </label>

              {error && <p className="text-sm text-red-600">{error}</p>}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-[44px] rounded-full border border-gray-300 text-sm font-bold text-gray-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={submitting}
                className="min-h-[44px] rounded-full bg-red-600 text-sm font-bold text-white disabled:opacity-60"
              >
                {submitting ? "Submitting…" : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
      <Toast message={toast} />
    </>
  );
}
