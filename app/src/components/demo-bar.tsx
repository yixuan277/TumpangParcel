"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { unsubscribeForLogout } from "@/lib/use-push";
import { DEMO_KOLEJ, type Profile } from "@/lib/types";
import { DemoBotBackground } from "@/components/demo-bot-background";

/**
 * Thin sticky bar shown at the top of every logged-in page for demo users:
 * "Demo mode — nothing here is real." + a direct path to a real account.
 * Sign-out for demo users skips the "account not saved" confirm but still
 * runs the push cleanup.
 */
export function DemoBar({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  if (profile.kolej !== DEMO_KOLEJ) return null;

  async function goToOnboarding() {
    setLeaving(true);
    try {
      await unsubscribeForLogout();
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // continue regardless; the demo account is disposable
    } finally {
      router.replace("/onboarding");
      router.refresh();
    }
  }

  return (
    <>
    <DemoBotBackground />
    <div className="sticky top-0 z-30 -mx-4 mb-3 flex items-center justify-between gap-3 bg-amber-tint px-4 py-2">
      <p className="text-xs font-semibold text-amber-text">
        Demo mode — nothing here is real.
      </p>
      <button
        type="button"
        onClick={goToOnboarding}
        disabled={leaving}
        className="min-h-[44px] flex-none rounded-full border border-teal-700 bg-white px-3 py-1.5 text-xs font-bold text-teal-700 disabled:opacity-60"
      >
        {leaving ? "Signing out…" : "Create my real account"}
      </button>
    </div>
    </>
  );
}

/** Convenience check for other pages. */
export function useIsDemoUser(): boolean | null {
  const [isDemo, setIsDemo] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();
        if (!data.user) return;
        const { data: profile } = await supabase
          .from("profiles")
          .select("kolej")
          .eq("id", data.user.id)
          .maybeSingle();
        if (!cancelled) setIsDemo(profile?.kolej === DEMO_KOLEJ);
      } catch {
        if (!cancelled) setIsDemo(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return isDemo;
}
