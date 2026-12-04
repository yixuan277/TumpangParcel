"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/browser";
import { ensureSession } from "@/lib/auth";
import type { Profile } from "@/lib/types";
import { Avatar } from "@/components/avatar";

/** Small tappable avatar linking to /profile (min 44px tap target). */
export function ProfileAvatarLink({ size = 36 }: { size?: number }) {
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let cancelled = false;
    ensureSession()
      .then(() => getMyProfile())
      .then((p) => {
        if (!cancelled) setProfile(p);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Link
      href="/profile"
      aria-label="My profile"
      className="flex min-h-[44px] min-w-[44px] items-center justify-center"
    >
      <Avatar name={profile?.name ?? ""} photoPath={profile?.photo_path ?? null} size={size} />
    </Link>
  );
}

async function getMyProfile(): Promise<Profile | null> {
  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userData.user.id)
    .maybeSingle();
  return (profile as Profile | null) ?? null;
}
