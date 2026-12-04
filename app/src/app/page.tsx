import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Parcel } from "@/lib/types";
import { DEMO_KOLEJ } from "@/lib/types";
import { Logo } from "@/components/logo";
import { NotificationBell } from "@/components/notification-bell";
import { ProfileAvatarLink } from "@/components/profile-avatar-link";
import { MyParcelSections } from "./my-parcel-sections";

async function getMe(): Promise<{ user: string; profile: Profile } | null> {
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

async function Stats() {
  const me = await getMe();
  if (!me) redirect("/onboarding");
  if (me.profile.kolej === DEMO_KOLEJ) return null;

  const supabase = await createClient();
  const { data } = await supabase.rpc("home_stats");
  const stats = data?.[0] ?? { delivered: 0, waiting: 0, runners: 0 };
  const total = Number(stats.delivered) + Number(stats.waiting) + Number(stats.runners);

  if (total === 0) {
    return <p className="text-sm font-semibold text-teal-700">Be the first!</p>;
  }

  return (
    <div className="flex flex-wrap gap-2 text-sm">
      <span className="rounded-full bg-teal-50 px-3 py-1.5 font-semibold text-teal-800">
        📦 {stats.delivered} delivered
      </span>
      <span className="rounded-full bg-amber-50 px-3 py-1.5 font-semibold text-amber-800">
        ⏳ {stats.waiting} waiting
      </span>
      <span className="rounded-full bg-gray-100 px-3 py-1.5 font-semibold text-gray-700">
        🏃 {stats.runners} runners
      </span>
    </div>
  );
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
    .limit(50);

  const list = (parcels ?? []) as Parcel[];
  const requested = list.filter((p) => p.owner_id === me.user);
  const collecting = list.filter(
    (p) => p.runner_id === me.user && p.owner_id !== me.user,
  );

  return (
    <MyParcelSections
      requested={requested}
      collecting={collecting}
    />
  );
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo />
          <h1 className="font-brand text-2xl tracking-tight">TumpangParcel</h1>
        </div>
        <div className="flex items-center gap-1">
          <NotificationBell />
          <ProfileAvatarLink />
        </div>
      </div>
      <p className="text-lg text-gray-600">
        Lazy to collect your parcel? Tumpang a blockmate.
      </p>

      <Suspense fallback={null}>
        <Stats />
      </Suspense>

      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/new"
          className="flex min-h-[120px] flex-col justify-center gap-1 rounded-2xl bg-teal-700 p-4 text-white shadow-sm"
        >
          <span className="text-base font-bold">📦 Request a pickup</span>
          <span className="text-xs text-[#D8E4F0]">
            Post it, a blockmate collects it
          </span>
        </Link>
        <Link
          href="/runner"
          className="flex min-h-[120px] flex-col justify-center gap-1 rounded-2xl bg-white p-4 shadow-sm"
        >
          <span className="text-base font-bold text-orange">🏃 Help collect parcels</span>
          <span className="text-xs text-gray-500">
            Earn tips, save someone a trip
          </span>
        </Link>
      </div>

      <Suspense fallback={<p className="text-sm text-gray-500">Loading…</p>}>
        <MyParcels />
      </Suspense>

      <footer className="mt-4 border-t border-gray-200 pt-4 text-center text-sm">
        <Link href="/help" className="text-swoosh underline">
          Need help? Contact us
        </Link>
        <span className="mx-2 text-gray-300">·</span>
        <Link href="/profile" className="text-swoosh underline">
          My profile
        </Link>
      </footer>
    </main>
  );
}
