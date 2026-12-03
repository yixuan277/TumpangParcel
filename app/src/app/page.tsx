import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Parcel } from "@/lib/types";
import { StatusBadge } from "@/components/status-badge";
import { formatTime } from "@/lib/format";

async function getMe(): Promise<{ user: string; profile: Profile | null } | null> {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (!profile) redirect("/onboarding");
  return { user: userData.user.id, profile: profile as Profile };
}

async function MyParcels() {
  const me = await getMe();
  if (!me) redirect("/onboarding");

  const supabase = await createClient();
  const { data: parcels } = await supabase
    .from("parcels")
    .select("*")
    .or(`owner_id.eq.${me.user},runner_id.eq.${me.user}`)
    .order("created_at", { ascending: false })
    .limit(20);

  const list = (parcels ?? []) as Parcel[];

  if (list.length === 0) {
    return (
      <p className="rounded-2xl bg-white p-4 text-sm text-gray-500 shadow-sm">
        No parcels yet. Post a request or help a blockmate!
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {list.map((p) => (
        <li key={p.id}>
          <Link
            href={`/parcel/${p.id}`}
            className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm"
          >
            <span className="min-w-0">
              <span className="block truncate font-semibold">
                {p.recipient_name} · ...{p.tracking_last4}
              </span>
              <span className="block text-xs text-gray-500">
                {p.courier} · {formatTime(p.created_at)}
                {p.is_demo ? " · DEMO" : ""}
              </span>
            </span>
            <StatusBadge status={p.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <h1 className="text-3xl font-bold tracking-tight">TumpangParcel</h1>
      <p className="text-lg text-gray-600">
        Lazy to collect your parcel? Tumpang a blockmate.
      </p>

      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/new"
          className="flex min-h-[96px] flex-col justify-center rounded-2xl bg-teal-700 p-4 text-white shadow-sm"
        >
          <span className="text-base font-bold">📦 Request a pickup</span>
        </Link>
        <Link
          href="/runner"
          className="flex min-h-[96px] flex-col justify-center rounded-2xl bg-white p-4 shadow-sm"
        >
          <span className="text-base font-bold">🏃 Help collect parcels</span>
        </Link>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-gray-500">
          My parcels
        </h2>
        <Suspense fallback={<p className="text-sm text-gray-500">Loading…</p>}>
          <MyParcels />
        </Suspense>
      </section>
    </main>
  );
}
