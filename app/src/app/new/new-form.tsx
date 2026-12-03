"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { getMyProfile } from "@/lib/profile-client";
import {
  COURIER_OPTIONS,
  SIZE_OPTIONS,
  TIP_OPTIONS,
  type Parcel,
} from "@/lib/types";

const inputClass =
  "min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/30";

export default function NewRequestForm() {
  const router = useRouter();
  const [recipientName, setRecipientName] = useState("");
  const [courier, setCourier] = useState<string>(COURIER_OPTIONS[0]);
  const [trackingLast4, setTrackingLast4] = useState("");
  const [size, setSize] = useState<Parcel["size"] | "">("");
  const [dropoffLocation, setDropoffLocation] = useState("");
  const [tipRm, setTipRm] = useState(0);
  const [authorized, setAuthorized] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!recipientName.trim())
      nextErrors.recipientName = "Please enter the name on the parcel label.";
    if (trackingLast4.trim().length !== 4)
      nextErrors.trackingLast4 = "Enter exactly the last 4 characters.";
    if (!size) nextErrors.size = "Pick a parcel size.";
    if (!dropoffLocation.trim())
      nextErrors.dropoffLocation = "Where should the runner drop it off?";
    if (!authorized)
      nextErrors.authorized = "Please tick the authorization box to continue.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setFormError(null);
    try {
      const profile = await getMyProfile();
      if (!profile) throw new Error("Profile missing — please refresh the page.");

      const supabase = createClient();
      const { data, error } = await supabase
        .from("parcels")
        .insert({
          owner_id: profile.id,
          kolej: profile.kolej,
          recipient_name: recipientName.trim(),
          courier,
          tracking_last4: trackingLast4.trim(),
          size,
          dropoff_location: dropoffLocation.trim(),
          tip_rm: tipRm,
          status: "OPEN",
        })
        .select("id")
        .single();
      if (error) throw error;

      router.push(`/parcel/${data.id}`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Something went wrong. Please try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-500">
          Parcel details
        </h2>
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor="recipientName" className="mb-1 block text-sm font-semibold">
              Name on parcel label
            </label>
            <input
              id="recipientName"
              className={inputClass}
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="The name printed on the parcel"
            />
            {errors.recipientName && (
              <p className="mt-1 text-sm text-red-600">{errors.recipientName}</p>
            )}
          </div>

          <div>
            <label htmlFor="courier" className="mb-1 block text-sm font-semibold">
              Courier
            </label>
            <select
              id="courier"
              className={inputClass}
              value={courier}
              onChange={(e) => setCourier(e.target.value)}
            >
              {COURIER_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="trackingLast4" className="mb-1 block text-sm font-semibold">
              Tracking number — last 4 only
            </label>
            <input
              id="trackingLast4"
              className={`${inputClass} uppercase`}
              value={trackingLast4}
              onChange={(e) => setTrackingLast4(e.target.value.slice(0, 4))}
              placeholder="e.g. 8K2M"
              maxLength={4}
            />
            <p className="mt-1 text-xs text-gray-500">
              We only store the last 4 digits of your tracking number.
            </p>
            {errors.trackingLast4 && (
              <p className="mt-1 text-sm text-red-600">{errors.trackingLast4}</p>
            )}
          </div>

          <div>
            <span className="mb-1 block text-sm font-semibold">Size</span>
            <div className="grid grid-cols-3 gap-2">
              {SIZE_OPTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  className={`min-h-[44px] rounded-xl border px-2 py-2 text-sm font-semibold ${
                    size === s
                      ? "border-teal-700 bg-teal-700 text-white"
                      : "border-gray-300 bg-white text-gray-700"
                  }`}
                >
                  {s.charAt(0) + s.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
            {errors.size && <p className="mt-1 text-sm text-red-600">{errors.size}</p>}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-500">
          Drop-off and tip
        </h2>
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor="dropoff" className="mb-1 block text-sm font-semibold">
              Drop-off location
            </label>
            <input
              id="dropoff"
              className={inputClass}
              value={dropoffLocation}
              onChange={(e) => setDropoffLocation(e.target.value)}
              placeholder="e.g. Blok A lobby"
              list="dropoff-suggestions"
            />
            <datalist id="dropoff-suggestions">
              <option value="Blok A lobby" />
              <option value="Blok B lobby" />
              <option value="Blok C lobby" />
              <option value="Level 3 door" />
            </datalist>
            {errors.dropoffLocation && (
              <p className="mt-1 text-sm text-red-600">{errors.dropoffLocation}</p>
            )}
          </div>

          <div>
            <span className="mb-1 block text-sm font-semibold">
              Tip — belanja your runner
            </span>
            <div className="grid grid-cols-4 gap-2">
              {TIP_OPTIONS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setTipRm(t.value)}
                  className={`min-h-[44px] rounded-full border px-2 py-2 text-sm font-bold ${
                    tipRm === t.value
                      ? "border-amber-500 bg-amber-400 text-gray-900"
                      : "border-gray-300 bg-white text-gray-700"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {tipRm > 0 && (
              <p className="mt-1 text-xs text-gray-500">
                A tip gets your parcel picked up faster.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={authorized}
            onChange={(e) => setAuthorized(e.target.checked)}
            className="mt-1 h-5 w-5 accent-teal-700"
          />
          <span className="text-sm">
            I authorize the blockmate who accepts to collect this parcel for me.
          </span>
        </label>
        {errors.authorized && (
          <p className="mt-1 text-sm text-red-600">{errors.authorized}</p>
        )}
      </div>

      {formError && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
      >
        {submitting ? "Posting…" : "Post request"}
      </button>

      <p className="text-center text-xs text-gray-500">
        AI screenshot prefill is coming in a later step.
      </p>
      <p className="text-center text-xs">
        <Link href="/" className="text-teal-700 underline">
          Back to home
        </Link>
      </p>
    </form>
  );
}
