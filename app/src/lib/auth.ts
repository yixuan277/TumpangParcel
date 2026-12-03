"use client";

import { createBrowserClient } from "@supabase/ssr";

let signingIn: Promise<void> | null = null;

/**
 * Ensure there is a Supabase session (anonymous sign-in on first visit).
 * Safe to call repeatedly; concurrent calls share one sign-in.
 */
export async function ensureSession(): Promise<void> {
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

  const { data } = await supabase.auth.getSession();
  if (data.session) return;

  if (!signingIn) {
    signingIn = supabase.auth
      .signInAnonymously()
      .then(() => undefined)
      .finally(() => {
        signingIn = null;
      });
  }
  await signingIn;
}
