"use client";

import { useState } from "react";

const MAX_CHARS = 1000;

export default function HelpForm() {
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = message.trim();
    if (!trimmed || trimmed.length > MAX_CHARS) {
      setError(`Write a message (up to ${MAX_CHARS} characters).`);
      return;
    }
    setSubmitting(true);
    try {
      const { getMyProfile } = await import("@/lib/profile-client");
      const profile = await getMyProfile();
      if (!profile) throw new Error("Profile missing — please refresh the page.");
      const { createClient } = await import("@/lib/supabase/browser");
      const supabase = createClient();
      const { error: insertError } = await supabase.from("feedback").insert({
        user_id: profile.id,
        message: trimmed,
      });
      if (insertError) throw insertError;
      setDone(true);
      setMessage("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <a
        href="mailto:tumpangparcel.help@gmail.com?subject=TumpangParcel%20help"
        className="flex min-h-[52px] items-center justify-center rounded-full bg-teal-700 text-base font-bold text-white"
      >
        Email us
      </a>
      <p className="text-center text-xs text-gray-500">
        tumpangparcel.help@gmail.com
      </p>

      <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-4 shadow-sm">
        <label htmlFor="feedback" className="mb-1 block text-sm font-semibold">
          Or send us a quick message
        </label>
        <textarea
          id="feedback"
          className="min-h-[120px] w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/30"
          value={message}
          onChange={(e) => setMessage(e.target.value.slice(0, MAX_CHARS))}
          placeholder="How can we help?"
        />
        <p className="mt-1 text-right text-xs text-gray-500">
          {message.length}/{MAX_CHARS}
        </p>
        {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
        {done && (
          <p className="mt-1 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">
            Sent! We&apos;ll get back to you.
          </p>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="mt-3 min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
        >
          {submitting ? "Sending…" : "Send message"}
        </button>
      </form>
    </div>
  );
}
