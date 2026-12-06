"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { getMyProfile } from "@/lib/profile-client";
import { compressImage } from "@/lib/image";
import {
  COURIER_OPTIONS,
  SIZE_OPTIONS,
  type ExtraParcel,
  TIP_OPTIONS,
  TIP_MIN_CUSTOM,
  TIP_MAX_CUSTOM,
  KOLEJ_OPTIONS,
  DEMO_KOLEJ,
  type Parcel,
  type Profile,
} from "@/lib/types";
import { formatTip } from "@/lib/format";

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
  const [extras, setExtras] = useState<ExtraParcel[]>([]);
  const [showWeight, setShowWeight] = useState(false);
  const [weightKg, setWeightKg] = useState("");
  const [dropoffKolej, setDropoffKolej] = useState<string>("");
  const [dropoffLocation, setDropoffLocation] = useState("");
  const [tipRm, setTipRm] = useState(0);
  const [customTip, setCustomTip] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Default the drop-off kolej to the user's own (loaded once).
  const [profileLoaded, setProfileLoaded] = useState<Profile | null>(null);
  const [activeRequests, setActiveRequests] = useState<Parcel[]>([]);
  const [checkedActive, setCheckedActive] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const p = await getMyProfile();
      if (cancelled) return;
      if (p) {
        setProfileLoaded(p);
        setDropoffKolej(p.kolej);
        if (p.kolej !== DEMO_KOLEJ) {
          const supabase = createClient();
          const { data } = await supabase
            .from("parcels")
            .select("*")
            .eq("owner_id", p.id)
            .in("status", ["OPEN", "ACCEPTED", "COLLECTED"])
            .order("created_at", { ascending: false })
            .limit(5);
          if (!cancelled) setActiveRequests((data ?? []) as Parcel[]);
        }
      }
      if (!cancelled) setCheckedActive(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const kolejChoices = profileLoaded
    ? profileLoaded.kolej === DEMO_KOLEJ
      ? [DEMO_KOLEJ]
      : [profileLoaded.kolej, ...KOLEJ_OPTIONS.filter((k) => k !== DEMO_KOLEJ && k !== profileLoaded.kolej)]
    : [];

  function addExtra() {
    if (extras.length >= 9) return; // 10 total incl. parcel 1
    setExtras((prev) => [
      ...prev,
      { courier: COURIER_OPTIONS[0], tracking_last4: "", size: "SMALL" },
    ]);
  }

  function updateExtra(i: number, patch: Partial<ExtraParcel>) {
    setExtras((prev) =>
      prev.map((e, idx) => (idx === i ? { ...e, ...patch } : e)),
    );
  }

  function removeExtra(i: number) {
    setExtras((prev) => prev.filter((_, idx) => idx !== i));
  }

  function selectTip(value: number) {
    setTipRm(value);
    if (value !== -1) setCustomTip("");
  }

  const kgValue = weightKg.trim() === "" ? null : Number(weightKg);
  const previewTip =
    tipRm === -1
      ? customTip.trim()
        ? formatTip(customTip.trim())
        : "Other"
      : tipRm > 0
        ? formatTip(tipRm)
        : "Free";

  async function handleScreenshot(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await processScreenshot(file);
  }

  async function processScreenshot(file: File | Blob) {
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

  async function trySampleScreenshot() {
    try {
      const res = await fetch("/demo/sample-parcel.png");
      if (!res.ok) return;
      const blob = await res.blob();
      await processScreenshot(blob);
    } catch {
      setParseNote("Couldn't read it, please fill in manually.");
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
    extras.forEach((extra, i) => {
      if (!extra.courier) nextErrors[`extra${i}`] = `Choose a courier for parcel ${i + 2}.`;
      else if (extra.tracking_last4.trim().length !== 4)
        nextErrors[`extra${i}`] = `Enter exactly the last 4 characters for parcel ${i + 2}.`;
      else if (!extra.size)
        nextErrors[`extra${i}`] = `Pick a size for parcel ${i + 2}.`;
    });
    const kg = weightKg.trim() === "" ? null : Number(weightKg);
    if (kg !== null && (!Number.isFinite(kg) || kg < 0.1 || kg > 50))
      nextErrors.weightKg = "Enter a weight between 0.1 and 50 kg (one decimal).";
    let finalTip = tipRm;
    if (tipRm === -1) {
      finalTip = Number(customTip.trim());
      const valid =
        Number.isFinite(finalTip) &&
        finalTip >= TIP_MIN_CUSTOM &&
        finalTip <= TIP_MAX_CUSTOM &&
        Math.round(finalTip * 100) % 50 === 0; // 50-sen steps
      if (!valid)
        nextErrors.tip =
          "Enter an amount from RM0.50 to RM20, in steps of 50 sen.";
    }
    if (!dropoffKolej) nextErrors.dropoffKolej = "Select a drop-off kolej.";
    if (!dropoffLocation.trim())
      nextErrors.dropoffLocation = "Where should the runner drop it off?";
    if (!authorized)
      nextErrors.authorized = "Please tick the authorization box to continue.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const finalWeight = kg === null ? null : Math.round(kg * 10) / 10;
    const finalTipRm = tipRm === -1 ? Number(customTip.trim()) : tipRm;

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
          kolej: dropoffKolej,
          recipient_name: recipientName.trim(),
          courier,
          tracking_last4: trackingLast4.trim(),
          size,
          weight_kg: finalWeight,
          extra_parcels: extras.map((e) => ({
            courier: e.courier,
            tracking_last4: e.tracking_last4.trim().toUpperCase(),
            size: e.size,
          })),
          dropoff_location: dropoffLocation.trim(),
          tip_rm: finalTipRm,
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

  if (checkedActive && activeRequests.length >= 5) {
    return (
      <div className="card-v3 p-5">
        <p className="text-base">
          You already have 5 active requests. You can post a new one after one
          is delivered.
        </p>
        <Link
          href="/parcels"
          className="mt-4 flex min-h-[52px] items-center justify-center rounded-full bg-teal-700 text-base font-bold text-white"
        >
          View my request
        </Link>
        <p className="mt-3 text-center text-xs">
          <Link href="/" className="text-teal-700 underline">
            Back to home
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      {checkedActive && activeRequests.length > 0 && (
        <p className="text-xs text-gray-500">
          You have {activeRequests.length} active request(s). Tip: if your new
          parcel goes to the same place, you can add it to your existing request
          next time with &quot;+ Add another parcel&quot;.
        </p>
      )}
      <div className="card-v3 p-4">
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
        {profileLoaded?.kolej === DEMO_KOLEJ && (
          <button
            type="button"
            onClick={trySampleScreenshot}
            disabled={parsing}
            className="mt-2 min-h-[44px] w-full text-sm font-semibold text-teal-700 underline disabled:opacity-60"
          >
            Try a sample screenshot
          </button>
        )}
        {screenshot && thumbnailUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbnailUrl}
            alt="Uploaded screenshot"
            className="mt-3 max-h-48 w-full rounded-xl object-contain"
          />
        )}
        <p className="mt-2 text-xs text-gray-500">
          AI won&apos;t prefill your form if the picture is too blurry or missing
          details.
        </p>
        {parsing && <p className="mt-2 text-sm text-gray-500">Reading screenshot…</p>}
        {parseNote && (
          <p className={`mt-2 text-sm ${parseNote.startsWith("Filled by AI") ? "text-teal-700" : "text-amber-700"}`}>
            {parseNote}
          </p>
        )}
      </div>

      <div className="card-v3 p-4">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-500">
          2 · Parcel details
        </h2>
        <div className="flex flex-col gap-3">
          {extras.length > 0 && (
            <p className="text-sm font-bold">Parcel 1</p>
          )}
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
                  <span
                    className={`mt-0.5 block text-[11px] font-normal ${
                      size === s ? "text-teal-50" : "text-gray-500"
                    }`}
                  >
                    {s === "SMALL" ? "under 1 kg" : s === "MEDIUM" ? "1–3 kg" : "over 3 kg"}
                  </span>
                </button>
              ))}
            </div>
            {errors.size && <p className="mt-1 text-sm text-red-600">{errors.size}</p>}
            {extras.map((extra, i) => (
              <div key={i} className="mt-3 rounded-2xl border border-gray-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold">Parcel {i + 2}</p>
                  <button
                    type="button"
                    onClick={() => removeExtra(i)}
                    className="min-h-[44px] px-3 text-sm font-semibold text-gray-500 underline"
                  >
                    Remove
                  </button>
                </div>
                <div className="mt-2 flex flex-col gap-3">
                  <div>
                    <label
                      htmlFor={`extra-courier-${i}`}
                      className="mb-1 block text-sm font-semibold"
                    >
                      Courier
                    </label>
                    <select
                      id={`extra-courier-${i}`}
                      className={inputClass}
                      value={extra.courier}
                      onChange={(e) => updateExtra(i, { courier: e.target.value })}
                    >
                      {COURIER_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor={`extra-tracking-${i}`}
                      className="mb-1 block text-sm font-semibold"
                    >
                      Tracking number — last 4 only
                    </label>
                    <input
                      id={`extra-tracking-${i}`}
                      className={`${inputClass} uppercase`}
                      value={extra.tracking_last4}
                      onChange={(e) =>
                        updateExtra(i, {
                          tracking_last4: e.target.value.toUpperCase().slice(0, 4),
                        })
                      }
                      placeholder={`Last 4 of tracking (parcel ${i + 2})`}
                      maxLength={4}
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-sm font-semibold">Size</span>
                    <div className="grid grid-cols-3 gap-2">
                      {SIZE_OPTIONS.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => updateExtra(i, { size: sz })}
                          className={`min-h-[44px] rounded-xl border px-2 py-2 text-sm font-semibold ${
                            extra.size === sz
                              ? "border-teal-700 bg-teal-700 text-white"
                              : "border-gray-300 bg-white text-gray-700"
                          }`}
                        >
                          {sz.charAt(0) + sz.slice(1).toLowerCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                  {errors[`extra${i}`] && (
                    <p className="text-sm text-red-600">{errors[`extra${i}`]}</p>
                  )}
                </div>
              </div>
            ))}
            {extras.length < 9 && (
              <button
                type="button"
                onClick={addExtra}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-teal-700 bg-white text-sm font-bold text-teal-700"
              >
                + Add another parcel
              </button>
            )}

            {!showWeight ? (
              <button
                type="button"
                onClick={() => setShowWeight(true)}
                className="mt-2 text-sm font-semibold text-teal-700 underline"
              >
                Know the weight? Add kg
              </button>
            ) : (
              <div className="mt-2">
                <label htmlFor="weightKg" className="mb-1 block text-sm font-semibold">
                  Weight (kg)
                </label>
                <input
                  id="weightKg"
                  type="number"
                  min="0.1"
                  max="50"
                  step="0.1"
                  inputMode="decimal"
                  className={inputClass}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="e.g. 2.5"
                />
                {errors.weightKg && (
                  <p className="mt-1 text-sm text-red-600">{errors.weightKg}</p>
                )}
                {kgValue !== null && kgValue > 5 && (
                  <p className="mt-1 text-xs text-amber-700">
                    Heavy parcel, consider a bigger tip.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card-v3 p-4">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-500">
          3 · Drop-off and tip
        </h2>
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor="dropoff-kolej" className="mb-1 block text-sm font-semibold">
              Drop-off kolej
            </label>
            <select
              id="dropoff-kolej"
              className={inputClass}
              value={dropoffKolej}
              onChange={(e) => setDropoffKolej(e.target.value)}
              disabled={profileLoaded?.kolej === DEMO_KOLEJ}
            >
              {dropoffKolej && (
                <option value={dropoffKolej}>{dropoffKolej}</option>
              )}
              {kolejChoices
                .filter((k) => k !== dropoffKolej)
                .map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
            </select>
            {errors.dropoffKolej && (
              <p className="mt-1 text-sm text-red-600">{errors.dropoffKolej}</p>
            )}
          </div>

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
            <div className="grid grid-cols-5 gap-1.5">
              {TIP_OPTIONS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => selectTip(t.value)}
                  className={`min-h-[44px] rounded-full border px-1 py-2 text-sm font-bold ${
                    tipRm === t.value
                      ? "border-amber-500 bg-amber-400 text-gray-900"
                      : "border-gray-300 bg-white text-gray-700"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {tipRm === -1 && (
              <div className="mt-2">
                <label htmlFor="custom-tip" className="mb-1 block text-sm font-semibold">
                  Your tip (RM{TIP_MIN_CUSTOM}–{TIP_MAX_CUSTOM}, steps of 50 sen)
                </label>
                <input
                  id="custom-tip"
                  type="number"
                  min={TIP_MIN_CUSTOM}
                  max={TIP_MAX_CUSTOM}
                  step="0.5"
                  inputMode="decimal"
                  className={inputClass}
                  value={customTip}
                  onChange={(e) => setCustomTip(e.target.value)}
                  placeholder={`e.g. ${TIP_MIN_CUSTOM}`}
                />
                {errors.tip && <p className="mt-1 text-sm text-red-600">{errors.tip}</p>}
              </div>
            )}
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
                Nice — your parcel will get picked up fast.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="card-v3 p-4">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={authorized}
            onChange={(e) => setAuthorized(e.target.checked)}
            className="mt-1 h-5 w-5 accent-teal-700"
          />
          <span className="text-sm">
            I authorize the blockmate who accepts to collect this parcel for me.
            I understand TumpangParcel only connects blockmates and isn&apos;t
            responsible for loss, damage or delays.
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
              {size ? size.charAt(0) + size.slice(1).toLowerCase() : "Size"}
              {kgValue !== null && Number.isFinite(kgValue) ? ` · ${kgValue} kg` : ""}
              {extras.length > 0 ? ` · ${extras.length + 1} parcels` : ""} ·
              Drop-off: {dropoffLocation.trim() || "your block"}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">
            {previewTip}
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
        disabled={submitting || !profileLoaded || !dropoffKolej}
        className="min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
      >
        {submitting
          ? "Posting…"
          : !profileLoaded || !dropoffKolej
            ? "Loading…"
            : "Post request"}
      </button>
      {(!profileLoaded || !dropoffKolej) && !submitting && (
        <p className="text-center text-xs text-gray-500">Loading your details…</p>
      )}

      <p className="text-center text-xs text-gray-500">
        <Link href="/" className="text-teal-700 underline">
          Back to home
        </Link>
      </p>
    </form>
  );
}
