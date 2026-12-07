"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { compressImage } from "@/lib/image";
import { toWaNumber } from "@/lib/phone";
import { DemoWhatsAppButton } from "./demo-whatsapp-button";
import { StickyBar } from "./sticky-bar";
import { errorMessage } from "@/lib/errors";

type Props = {
  parcelId: string;
  dropoffLocation: string;
  ownerWhatsapp: string;
  isDemo?: boolean;
};

export function RunnerCollectedActions({
  parcelId,
  dropoffLocation,
  ownerWhatsapp,
  isDemo = false,
}: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [delivering, setDelivering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const blob = await compressImage(file, 1280);
      const supabase = createClient();
      const path = `${parcelId}/dropoff-${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("dropoff-photos")
        .upload(path, blob, { contentType: "image/jpeg", upsert: true });
      if (uploadError) throw uploadError;
      setPhotoPath(path);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    } catch (err) {
      setError(
        errorMessage(err, "Upload failed. Please try again."),
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function markDelivered() {
    if (!photoPath) return;
    setDelivering(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("parcels")
        .update({
          status: "DELIVERED",
          delivered_at: new Date().toISOString(),
          dropoff_photo_path: photoPath,
        })
        .eq("id", parcelId)
        .eq("status", "COLLECTED");
      if (updateError) throw updateError;
      router.refresh();
    } catch (err) {
      setError(
        errorMessage(err, "Could not deliver. Please try again."),
      );
      setDelivering(false);
    }
  }

  const waText = `I'm at ${dropoffLocation} with your parcel.`;

  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-2xl bg-white p-4 text-gray-600 shadow-sm">
        Collected! Now deliver it to{" "}
        <span className="font-bold">{dropoffLocation}</span> and snap a photo as proof.
      </p>

      <input
        ref={inputRef}
        id="dropoff-photo"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFile}
        className="hidden"
      />
      <label
        htmlFor="dropoff-photo"
        className="flex min-h-[44px] cursor-pointer items-center justify-center rounded-full bg-teal-700 px-4 py-3 text-sm font-bold text-white"
      >
        {uploading ? "Uploading…" : photoPath ? "Retake photo" : "Upload drop-off photo"}
      </label>

      {previewUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={previewUrl}
          alt="Drop-off photo preview"
          className="max-h-64 w-full rounded-2xl object-cover"
        />
      )}

      {isDemo ? (
        <DemoWhatsAppButton
          label="Message on WhatsApp"
          name="the owner"
          prefilledText={waText}
        />
      ) : (
      <a
        href={`https://wa.me/${toWaNumber(ownerWhatsapp)}?text=${encodeURIComponent(waText)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-[44px] items-center justify-center rounded-full border border-green-600 bg-white text-sm font-bold text-green-700"
      >
        Message on WhatsApp
      </a>
      )}

      <StickyBar
        primary={
          <>
            <button
              type="button"
              onClick={markDelivered}
              disabled={!photoPath || uploading || delivering}
              className="min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-50"
            >
              {delivering ? "Marking…" : "Mark delivered"}
            </button>
            {!photoPath && (
              <p className="mt-1 text-center text-xs text-gray-500">
                Upload a photo to continue.
              </p>
            )}
          </>
        }
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
