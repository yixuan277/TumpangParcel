"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import type { Parcel } from "@/lib/types";

/**
 * Demo bot driver: for a demo parcel owned by the viewer, calls
 * demo_bot_step every 4 seconds and refreshes when the returned status
 * changes. Shows the "demo runner will accept" note while OPEN.
 */
export function DemoBotStepper({ parcel }: { parcel: Parcel }) {
  const router = useRouter();
  const lastStatus = useRef<string>(parcel.status);

  useEffect(() => {
    if (parcel.status === "DELIVERED" || parcel.status === "CANCELLED") return;
    const supabase = createClient();
    const t = setInterval(async () => {
      try {
        const { data } = await supabase.rpc("demo_bot_step", {
          p_parcel_id: parcel.id,
        });
        if (data && data !== lastStatus.current) {
          lastStatus.current = data;
          router.refresh();
        }
      } catch {
        // ignore: demo polling is best-effort
      }
    }, 2000);
    return () => clearInterval(t);
  }, [parcel.id, parcel.status, router]);

  if (parcel.status !== "OPEN") return null;
  return (
    <p className="text-xs text-ink-2">
      🤖 Ali (demo runner) will accept in a few seconds.
    </p>
  );
}
