"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { getMyProfile } from "@/lib/profile-client";
import { compressImage } from "@/lib/image";
import {
  COURIER_OPTIONS,
  SIZE_OPTIONS,
  TIP_OPTIONS,
  type Parcel,
} from "@/lib/types";

const inputClass =
  "min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/30";

type ParseData = {
  courier: string | null;
  tracking_last4: string | null;
  recipient_name: string | null;
  size_guess: "SMALL" | "MEDIUM" | "LARGE" | null;
};

const AI_FILLED = "border-teal-600 bg-teal-50";

export default function NewRequestForm() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [screenshot, setScreenshot] = useState<Blob | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parseNote, setParseNote] = useState<string | null>(null);
  const [aiFilled, setAiFilled] = useState<Record<string, boolean>>({});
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

  async function handleScreenshot(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    setParseNote(null);
    setAiFilled({});
    try {
      const blob = await compressImage(file, 1280);
      setScreenshot(blob);
      setThumbnailUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
      const fd = new FormData();
      fd.append("image", new File([blob], "screenshot.jpg", { type: "image/jpeg" }));
      const res = await fetch("/api/parse-screenshot", { method: "POST", body: fd });
      const raw = await res.text();
      let json: { ok: boolean; data?: ParseData; error?: string } | null = null;
      try {
        json = JSON.parse(raw);
      } catch {
        // Non-JSON response (e.g. Vercel 413 HTML page) — fall through to the fallback.
      }
      if (!json || !json.ok || !json.data) {
        setParseNote(json?.error ?? "Couldn't read it, please fill in manually.");
        return;
      }
      const d = json.data;
      const filled: Record<string, boolean> = {};
      if (d.recipient_name) {
        setRecipientName(d.recipient_name);
        filled.recipientName = true;
      }
      if (d.courier) {
        setCourier(d.courier);
        filled.courier = true;
      }
      if (d.tracking_last4) {
        setTrackingLast4(d.tracking_last4);
        filled.trackingLast4 = true;
      }
      if (d.size_guess) {
        setSize(d.size_guess);
        filled.size = true;
      }
      setAiFilled(filled);
      setParseNote(
        Object.keys(filled).length > 0
          ? "Filled by AI — please check."
          : "Couldn't find the details in that screenshot. Please fill in manually.",
      );
    } catch {
      setParseNote("Couldn't read it, please fill in manually.");
    } finally {
      setParsing(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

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
        <h2 className="mb-1 text-sm font-bold uppercase tracking-wide text-gray-500">
          1 · Screenshot (optional)
        </h2>
        <p className="mb-3 text-sm text-gray-600">
          Upload your Shopee/SPX/Lazada &quot;Delivered&quot; screenshot and we&apos;ll
          prefill the form.
        </p>
        <input
          ref={fileRef}
          id="screenshot"
          type="file"
          accept="image/*"
          onChange={handleScreenshot}
          className="hidden"
        />
        <label
          htmlFor="screenshot"
          className="flex min-h-[44px] cursor-pointer items-center justify-center rounded-full border border-teal-700 bg-white px-4 py-3 text-sm font-bold text-teal-700"
        >
          {parsing ? "Reading screenshot…" : screenshot ? "Choose another image" : "Upload screenshot"}
        </label>
        {screenshot && thumbnailUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbnailUrl}
            alt="Uploaded screenshot"
            className="mt-3 max-h-48 w-full rounded-xl object-contain"
          />
        )}
        {parsing && <p className="mt-2 text-sm text-gray-500">Reading screenshot…</p>}
        {parseNote && (
          <p className={`mt-2 text-sm ${parseNote.startsWith("Filled by AI") ? "text-teal-700" : "text-amber-700"}`}>
            {parseNote}
          </p>
        )}
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-500">
          2 · Parcel details
        </h2>
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor="recipientName" className="mb-1 block text-sm font-semibold">
              Name on parcel label
            </label>
            <input
              id="recipientName"
              className={`${inputClass} ${aiFilled.recipientName ? AI_FILLED : ""}`}
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="The name printed on the parcel"
            />
            {aiFilled.recipientName && (
              <p className="mt-1 text-xs text-teal-700">Filled by AI — please check.</p>
            )}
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
              className={`${inputClass} uppercase ${aiFilled.trackingLast4 ? AI_FILLED : ""}`}
              value={trackingLast4}
              onChange={(e) => setTrackingLast4(e.target.value.slice(0, 4))}
              placeholder="e.g. 8K2M"
              maxLength={4}
            />
            {aiFilled.trackingLast4 && (
              <p className="mt-1 text-xs text-teal-700">Filled by AI — please check.</p>
            )}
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
                  } ${aiFilled.size && size === s ? "ring-2 ring-teal-600/40" : ""}`}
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
          3 · Drop-off and tip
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
            {tipRm === 0 && (
              <p className="mt-1 text-xs text-gray-500">
                A tip gets your parcel picked up faster.
              </p>
            )}
            {tipRm > 0 && tipRm < 2 && (
              <p className="mt-1 text-xs text-amber-700">
                Most runners take RM2 and above first.
              </p>
            )}
            {tipRm >= 2 && (
              <p className="mt-1 text-xs text-teal-700">
                Nice — your parcel will get picked up fast. 🏃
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

      <div className="rounded-2xl border border-teal-700/30 bg-white p-4 shadow-sm">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500">
          How runners will see it
        </p>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-lg font-bold">
              {recipientName.trim() || "Parcel label name"}
            </p>
            <p className="text-sm text-gray-600">
              {courier} · ...{trackingLast4 || "????"}
            </p>
            <p className="text-sm text-gray-600">
              {size ? size.charAt(0) + size.slice(1).toLowerCase() + " · " : ""}
              Drop-off: {dropoffLocation.trim() || "your block"}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">
            {tipRm > 0 ? `RM${tipRm}` : "Free"}
          </span>
        </div>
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
        <Link href="/" className="text-teal-700 underline">
          Back to home
        </Link>
      </p>
    </form>
  );
}
