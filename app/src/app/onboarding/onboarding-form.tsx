"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { ensureSession } from "@/lib/auth";
import { normalizePhone } from "@/lib/phone";
import { KOLEJ_OPTIONS, DEMO_KOLEJ } from "@/lib/types";

export default function OnboardingForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [kolej, setKolej] = useState<string>("");
  const [block, setBlock] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [phoneTaken, setPhoneTaken] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function checkPhoneAccount() {
    const normalized = normalizePhone(whatsapp);
    if (!normalized) return false;
    try {
      const supabase = createClient();
      const { data } = await supabase.rpc("phone_has_account", {
        p_phone: whatsapp,
      });
      const taken = data === true;
      setPhoneTaken(taken);
      return taken;
    } catch {
      setPhoneTaken(false); // fail open: never block sign-up on a check error
      return false;
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = "Please enter your name.";
    if (!kolej) nextErrors.kolej = "Please select your kolej.";
    if (!block.trim()) nextErrors.block = "Please enter your block (e.g. Blok A).";
    const normalized = normalizePhone(whatsapp);
    if (!normalized) {
      nextErrors.whatsapp =
        "Enter a valid phone number, e.g. 012-345 6789 (8-15 digits).";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const taken = await checkPhoneAccount();
    if (taken) {
      setSaving(false);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      await ensureSession();
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not signed in. Please refresh the page.");

      const insert = {
        id: userData.user.id,
        name: name.trim(),
        kolej,
        block: block.trim(),
        whatsapp: normalized!,
      };
      const { error } = await supabase.from("profiles").upsert(insert);
      if (error) throw error;

      router.replace("/");
      router.refresh();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Something went wrong. Please try again.",
      );
      setSaving(false);
    }
  }

  const inputClass =
    "min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/30";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div>
        <label htmlFor="name" className="mb-1 block text-sm font-semibold">
          Name
        </label>
        <input
          id="name"
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          autoComplete="name"
        />
        {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
      </div>

      <div>
        <label htmlFor="kolej" className="mb-1 block text-sm font-semibold">
          Kolej
        </label>
        <select
          id="kolej"
          className={inputClass}
          value={kolej}
          onChange={(e) => setKolej(e.target.value)}
        >
          <option value="" disabled>
            Select your kolej
          </option>
          {KOLEJ_OPTIONS.filter((k) => k !== DEMO_KOLEJ).map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        {errors.kolej && <p className="mt-1 text-sm text-red-600">{errors.kolej}</p>}
      </div>

      <div>
        <label htmlFor="block" className="mb-1 block text-sm font-semibold">
          Block
        </label>
        <input
          id="block"
          className={inputClass}
          value={block}
          onChange={(e) => setBlock(e.target.value)}
          placeholder="e.g. Blok A"
        />
        {errors.block && <p className="mt-1 text-sm text-red-600">{errors.block}</p>}
      </div>

      <div>
        <label htmlFor="whatsapp" className="mb-1 block text-sm font-semibold">
          WhatsApp number
        </label>
        <input
          id="whatsapp"
          className={inputClass}
          value={whatsapp}
          onChange={(e) => {
            setWhatsapp(e.target.value);
            setPhoneTaken(false);
          }}
          onBlur={checkPhoneAccount}
          placeholder="012-345 6789"
          inputMode="tel"
          autoComplete="tel"
        />
        {errors.whatsapp && (
          <p className="mt-1 text-sm text-red-600">{errors.whatsapp}</p>
        )}
        {phoneTaken && (
          <p className="mt-1 text-sm text-amber-700">
            This number already has an account. Press{" "}
            <a href="/login" className="font-bold underline">
              Log in
            </a>
            .
          </p>
        )}
      </div>

      {formError && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={saving || phoneTaken}
        className="mt-2 min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
      >
        {saving ? "Saving…" : "Start tumpang-ing"}
      </button>
    </form>
  );
}
