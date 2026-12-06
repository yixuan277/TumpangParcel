"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { resubscribeIfAllowed } from "@/lib/use-push";

const inputClass =
  "min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/30";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        if (/invalid login credentials/i.test(signInError.message)) {
          setError("Wrong email or password. Please try again.");
        } else if (/email not confirmed/i.test(signInError.message)) {
          setNotice(
            "Please confirm your email first — check your inbox for the confirmation link, then log in again.",
          );
        } else {
          setError(signInError.message);
        }
        return;
      }
      if (data.user) {
        // restore push silently if permission was already granted (≤3s)
        const resub = resubscribeIfAllowed();
        await Promise.race([resub, new Promise((r) => setTimeout(r, 3000))]);
        router.replace("/");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not log in. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div>
        <label htmlFor="login-email" className="mb-1 block text-sm font-semibold">
          Email
        </label>
        <input
          id="login-email"
          type="email"
          className={inputClass}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
        />
      </div>
      <div>
        <label htmlFor="login-password" className="mb-1 block text-sm font-semibold">
          Password
        </label>
        <input
          id="login-password"
          type="password"
          className={inputClass}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Your password"
          autoComplete="current-password"
        />
        <p className="mt-1 text-right text-sm">
          <Link href="/forgot-password" className="font-semibold text-teal-700 underline">
            Forgot password?
          </Link>
        </p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {notice}
        </p>
      )}
      <button
        type="submit"
        disabled={submitting}
        className="min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
      >
        {submitting ? "Logging in…" : "Log in"}
      </button>
      <p className="text-center text-sm">
        New here?{" "}
        <Link href="/onboarding" className="font-semibold text-teal-700 underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
