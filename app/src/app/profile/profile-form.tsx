"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { compressImage } from "@/lib/image";
import { getMyProfile } from "@/lib/profile-client";
import type { Profile } from "@/lib/types";

export default function ProfileForm() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const p = await getMyProfile();
      setProfile(p);
      if (p?.duitnow_qr_path) {
        const supabase = createClient();
        const { data } = await supabase.storage
          .from("duitnow-qr")
          .createSignedUrl(p.duitnow_qr_path, 600);
        if (data) setQrUrl(data.signedUrl);
      }
    })();
  }, []);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const p = await getMyProfile();
      if (!p) throw new Error("Profile missing — please refresh.");
      const blob = await compressImage(file, 1024);
      const path = `${p.id}/qr`;
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from("duitnow-qr")
        .upload(path, blob, { contentType: "image/jpeg", upsert: true });
      if (uploadError) throw uploadError;
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ duitnow_qr_path: path })
        .eq("id", p.id);
      if (updateError) throw updateError;
      const { data: urlData } = await supabase.storage
        .from("duitnow-qr")
        .createSignedUrl(path, 600);
      if (urlData) setQrUrl(urlData.signedUrl);
      setProfile({ ...p, duitnow_qr_path: path });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Upload failed. Please try again.",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="text-lg font-bold">{profile?.name ?? "Loading…"}</p>
        {profile && (
          <p className="text-sm text-gray-600">
            {profile.kolej} · {profile.block} · WhatsApp {profile.whatsapp}
          </p>
        )}
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="mb-1 font-bold">Your DuitNow QR</p>
        <p className="mb-3 text-sm text-gray-600">
          Add your DuitNow QR so people can tip you.
        </p>
        {qrUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrUrl}
            alt="My DuitNow QR"
            className="mx-auto max-h-64 rounded-xl object-contain"
          />
        )}
        <input
          ref={inputRef}
          id="duitnow-upload"
          type="file"
          accept="image/*"
          onChange={handleFile}
          className="hidden"
        />
        <label
          htmlFor="duitnow-upload"
          className="mt-3 flex min-h-[44px] cursor-pointer items-center justify-center rounded-full bg-teal-700 px-4 py-3 text-sm font-bold text-white"
        >
          {uploading
            ? "Uploading…"
            : qrUrl
              ? "Replace QR image"
              : "Upload QR image"}
        </label>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
}
