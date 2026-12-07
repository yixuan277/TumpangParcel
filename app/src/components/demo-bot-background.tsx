"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { DEMO_KOLEJ } from "@/lib/types";

const POLL_MS = 2000;

/**
 * Background demo runner: advanced by demo_bot_step every 2s for the user's
 * own OPEN/ACCEPTED/COLLECTED demo parcels (max 5) — so the bot keeps
 * working on every page, not just the parcel page. Stops when there are
 * none. Skips the parcel currently open (DemoBotStepper already polls it).
 * Rendered inside DemoBar, so it only runs for demo users.
 */
export function DemoBotBackground() {
  const router = useRouter();
  const pathname = usePathname();
  const stoppedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    const tick = async () => {
      if (cancelled) return;
      try {
        const { data: userData } = await supabase.auth.getUser();
        const uid = userData.user?.id;
        if (!uid) return;

        const { data: mine } = await supabase
          .from("parcels")
          .select("id, status")
          .eq("owner_id", uid)
          .eq("kolej", DEMO_KOLEJ)
          .in("status", ["OPEN", "ACCEPTED", "COLLECTED"])
          .order("created_at", { ascending: false })
          .limit(5);

        const list = (mine ?? []) as { id: string; status: string }[];
        if (list.length === 0) {
          stoppedRef.current = true; // nothing to drive; stop polling
          return;
        }

        // skip the parcel on the current page (DemoBotStepper owns it there)
        const match = pathname?.match(/^\/parcel\/([^/?]+)/);
        const currentParcelId = match?.[1];

        let changed = false;
        for (const item of list) {
          if (item.id === currentParcelId) continue;
          const { data } = await supabase.rpc("demo_bot_step", {
            p_parcel_id: item.id,
          });
          if (data && data !== item.status) changed = true;
        }
        if (changed && !cancelled) router.refresh();
      } catch {
        // best-effort; ignore
      }
    };

    const interval = setInterval(tick, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [router, pathname]);

  return null;
}
