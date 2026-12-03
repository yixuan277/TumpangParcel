"use client";

import { createBrowserClient } from "@supabase/ssr";
import { ensureSession } from "@/lib/auth";
import type { Profile } from "@/lib/types";

/** Get the signed-in user's profile row (null if none yet). */
export async function getMyProfile(): Promise<Profile | null> {
  await ensureSession();
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userData.user.id)
    .maybeSingle();
  return (profile as Profile | null) ?? null;
}
