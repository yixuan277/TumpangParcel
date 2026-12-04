"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/browser";
import { ensureSession } from "@/lib/auth";
import type { Notification } from "@/lib/types";

/** Notification bell with unread badge; polls every 15 seconds. */
export function NotificationBell() {
  const [unread, setUnread] = useState(0);
  const knownIdsRef = useRef<Set<string> | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const poll = useCallback(async () => {
    try {
      await ensureSession();
      const supabase = createClient();
      const { data } = await supabase
        .from("notifications")
        .select("id, message, read_at")
        .order("created_at", { ascending: false })
        .limit(50);
      const items = (data ?? []) as Pick<Notification, "id" | "message" | "read_at">[];
      const unreadItems = items.filter((n) => !n.read_at);
      setUnread(unreadItems.length);

      const prev = knownIdsRef.current;
      if (prev === null) {
        knownIdsRef.current = new Set(items.map((n) => n.id));
      } else {
        const fresh = unreadItems.find((n) => !prev.has(n.id));
        if (fresh) {
          setToast(fresh.message);
          if (toastTimer.current) clearTimeout(toastTimer.current);
          toastTimer.current = setTimeout(() => setToast(null), 3500);
        }
        knownIdsRef.current = new Set(items.map((n) => n.id));
      }
    } catch {
      // silent: the bell is non-critical
    }
  }, []);

  useEffect(() => {
    const first = requestAnimationFrame(() => poll());
    const t = setInterval(poll, 15000);
    return () => {
      cancelAnimationFrame(first);
      clearInterval(t);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [poll]);

  return (
    <div className="relative">
      <Link
        href="/notifications"
        aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ""}`}
        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-teal-700"
      >
        <Bell size={24} aria-hidden />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
      {toast && (
        <div
          role="status"
          className="fixed left-1/2 top-4 z-50 w-[90%] max-w-[440px] -translate-x-1/2 rounded-2xl bg-ink px-4 py-3 text-center text-sm font-semibold text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
