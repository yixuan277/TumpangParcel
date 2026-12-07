"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { getMyProfile } from "@/lib/profile-client";
import { DEMO_KOLEJ } from "@/lib/types";
import { ensureSession } from "@/lib/auth";
import { formatTime } from "@/lib/format";
import type { Notification } from "@/lib/types";

function relativeTime(iso: string): string {
  const secs = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (secs < 60) return "just now";
  if (secs < 3600) return `${Math.floor(secs / 60)} min ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)} h ago`;
  return formatTime(iso);
}

export default function NotificationsList() {
  const router = useRouter();
  const [items, setItems] = useState<Notification[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      await ensureSession();
      const supabase = createClient();
      const { data, error: loadError } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (loadError) throw loadError;
      setItems((data ?? []) as Notification[]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load notifications.",
      );
    }
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => load());
    return () => cancelAnimationFrame(id);
  }, [load]);

  // mark the demo "Check your Alerts" checklist row as seen
  useEffect(() => {
    let cancelled = false;
    getMyProfile().then((profile) => {
      if (cancelled || !profile || profile.kolej !== DEMO_KOLEJ) return;
      try {
        localStorage.setItem("tp-demo-alerts-seen", "1");
      } catch {
        // ignore
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function markRead(id: string, parcelId: string | null) {
    try {
      const supabase = createClient();
      await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", id)
        .is("read_at", null);
    } catch {
      // non-critical: still navigate
    }
    if (parcelId) router.push(`/parcel/${parcelId}?from=alerts`);
  }

  async function markAllRead() {
    try {
      const supabase = createClient();
      await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .is("read_at", null);
      setItems((prev) =>
        (prev ?? []).map((n) => ({
          ...n,
          read_at: n.read_at ?? new Date().toISOString(),
        })),
      );
    } catch {
      setError("Could not mark all as read. Please try again.");
    }
  }

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (items === null) return <p className="text-sm text-gray-500">Loading…</p>;

  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-gray-700">
          {unread > 0 ? `${unread} unread` : "All read"}
        </p>
        {unread > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="min-h-[36px] rounded-full border border-gray-300 px-3 text-sm font-bold text-gray-700"
          >
            Mark all as read
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-sm text-gray-500 shadow-sm">
          Nothing yet. We&apos;ll ping you here when something happens to your
          parcels.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => markRead(n.id, n.parcel_id)}
                className={`flex w-full flex-col items-start rounded-2xl p-4 text-left shadow-sm ${
                  n.read_at ? "card-v3 opacity-70" : "bg-teal-tint"
                }`}
              >
                <span className="text-sm font-semibold text-gray-900">
                  {n.message}
                </span>
                <span className="mt-1 text-xs text-gray-500">
                  {relativeTime(n.created_at)}
                  {!n.read_at && (
                    <span className="ml-2 inline-block h-2 w-2 rounded-full bg-teal-700" />
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
