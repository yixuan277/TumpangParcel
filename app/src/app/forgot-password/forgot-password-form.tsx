"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

const inputClass =
  "min-h-[44px] w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/30";

export default function ForgotPasswordForm() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [working, setWorking] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setWorking(true);
    try {
      const supabase = createClient();
      const { error: sendError } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
      );
      if (sendError) {
        if (/rate limit/i.test(sendError.message)) {
          setError("Too many tries — please wait a few minutes.");
        } else {
          setError(sendError.message);
        }
        return;
      }
      setInfo("We've emailed you a 6-digit code.");
      setStep(2);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send the code. Please try again.",
      );
    } finally {
      setWorking(false);
    }
  }

  async function resetPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    setWorking(true);
    try {
      const supabase = createClient();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: "recovery",
      });
      if (verifyError) throw verifyError;
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) throw updateError;
      setInfo("Password updated ✓");
      setTimeout(() => {
        router.replace("/");
        router.refresh();
      }, 1200);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not reset. Please try again.";
      setError(
        /rate limit/i.test(message)
          ? "Too many tries — please wait a few minutes."
          : message,
      );
      setWorking(false);
    }
  }

  return (
    <form
      onSubmit={step === 1 ? sendCode : resetPassword}
      className="card-v3 flex flex-col gap-4 p-5"
      noValidate
    >
      {step === 1 ? (
        <>
          <div>
            <label htmlFor="fp-email" className="mb-1 block text-sm font-semibold">
              Email
            </label>
            <input
              id="fp-email"
              type="email"
              className={inputClass}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>
          <button
            type="submit"
            disabled={working}
            className="min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
          >
            {working ? "Sending…" : "Send code"}
          </button>
        </>
      ) : (
        <>
          <div>
            <label htmlFor="fp-code" className="mb-1 block text-sm font-semibold">
              6-digit code
            </label>
            <input
              id="fp-code"
              className={inputClass}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </div>
          <div>
            <label htmlFor="fp-password" className="mb-1 block text-sm font-semibold">
              New password (min 8 characters)
            </label>
            <input
              id="fp-password"
              type="password"
              className={inputClass}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password"
              autoComplete="new-password"
            />
          </div>
          <div>
            <label htmlFor="fp-confirm" className="mb-1 block text-sm font-semibold">
              Confirm new password
            </label>
            <input
              id="fp-confirm"
              type="password"
              className={inputClass}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              autoComplete="new-password"
            />
          </div>
          <button
            type="submit"
            disabled={working}
            className="min-h-[52px] w-full rounded-full bg-teal-700 text-base font-bold text-white disabled:opacity-60"
          >
            {working ? "Resetting…" : "Reset password"}
          </button>
        </>
      )}

      {info && (
        <p className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">
          {info}
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <p className="text-center text-sm">
        <Link href="/login" className="font-semibold text-teal-700 underline">
          Back to log in
        </Link>
      </p>
    </form>
  );
}
