"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/browser";
import { resubscribeIfAllowed } from "@/lib/use-push";

/**
 * Once per page load: if a user session exists, silently re-subscribe push
 * when permission is already granted (recovers subscriptions lost on logout
 * or browser resets). Never requests permission; capped at ~3s.
 */
export function PushAutoResubscribe() {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        if (cancelled || !data.session?.user) return;
        await resubscribeIfAllowed();
      } catch {
        // silent — this is best-effort recovery
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
