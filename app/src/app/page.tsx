import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { MapPin, Package, Footprints } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Parcel } from "@/lib/types";
import { DEMO_KOLEJ } from "@/lib/types";
import { NotificationBell } from "@/components/notification-bell";
import { DemoBar } from "@/components/demo-bar";
import { ProfileAvatarLink } from "@/components/profile-avatar-link";
import { TabBar } from "@/components/tab-bar";
import { HomeHero } from "@/components/home-hero";
import { DemoGuide } from "@/components/demo-guide";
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

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

async function Greeting() {
  const me = await getMe();
  if (!me) redirect("/onboarding");

  return (
    <>
      <DemoBar profile={me.profile} />
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <ProfileAvatarLink size={42} />
          <div className="ml-3">
            <b className="block text-base font-bold">
              Hi, {firstName(me.profile.name)}
            </b>
            <span className="flex items-center gap-1 text-xs text-ink-2">
              <MapPin size={12} aria-hidden />
              {me.profile.kolej}
            </span>
          </div>
        </div>
        <NotificationBell />
      </div>
    </>
  );
}

async function Guide() {
  const me = await getMe();
  if (!me) redirect("/onboarding");
  if (me.profile.kolej !== DEMO_KOLEJ) return null;

  const supabase = await createClient();
  const { data: parcels } = await supabase
    .from("parcels")
    .select("*")
    .or(`owner_id.eq.${me.user},runner_id.eq.${me.user}`)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <DemoGuide
      parcels={(parcels ?? []) as Parcel[]}
      userId={me.user}
      isDemo={true}
    />
  );
}

async function Hero() {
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
  const active = list.filter(
    (p) =>
      p.status === "OPEN" ||
      p.status === "ACCEPTED" ||
      p.status === "COLLECTED" ||
      (p.status === "DELIVERED" && p.tip_rm > 0 && !p.tip_paid),
  );

  return (
    <HomeHero
      parcel={active[0] ?? null}
      moreCount={Math.max(0, active.length - 1)}
    />
  );
}

async function Stats() {
  const me = await getMe();
  if (!me) redirect("/onboarding");

  const supabase = await createClient();
  const { count: requested } = await supabase
    .from("parcels")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", me.user)
    .neq("status", "CANCELLED");
  const { count: collected } = await supabase
    .from("parcels")
    .select("id", { count: "exact", head: true })
    .eq("runner_id", me.user)
    .eq("status", "DELIVERED");

  return (
    <p className="text-sm text-ink-2">
      You requested <b className="font-bold text-primary">{requested ?? 0}</b> · You
      collected <b className="font-bold text-primary">{collected ?? 0}</b>
    </p>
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

  return <MyParcelSections requested={requested} collecting={collecting} />;
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col gap-3.5 py-[18px] pb-[150px]">
      <Suspense fallback={null}>
        <Greeting />
      </Suspense>

      <Suspense fallback={null}>
        <Guide />
      </Suspense>

      <Suspense fallback={null}>
        <Hero />
      </Suspense>

      <div className="mt-1 grid grid-cols-2 gap-3">
        <Link href="/new" className="card-v3 block p-3.5">
          <span className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-[14px] bg-teal-tint text-primary">
            <Package size={22} strokeWidth={1.8} aria-hidden />
          </span>
          <b className="block text-sm font-bold">Request pickup</b>
          <span className="text-[11.5px] text-ink-2">
            A blockmate collects it
          </span>
        </Link>
        <Link href="/runner" className="card-v3 block p-3.5">
          <span className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-[14px] bg-amber-tint text-amber-text">
            <Footprints size={22} strokeWidth={1.8} aria-hidden />
          </span>
          <b className="block text-sm font-bold">Help collect</b>
          <span className="text-[11.5px] text-ink-2">
            Earn tips, save a trip
          </span>
        </Link>
      </div>

      <Suspense fallback={null}>
        <Stats />
      </Suspense>

      <Suspense fallback={<p className="text-sm text-ink-2">Loading…</p>}>
        <MyParcels />
      </Suspense>

      <footer className="mt-4 pt-2 text-center text-[12px] text-ink-2">
        <Link href="/help" className="text-primary underline">
          Need help? Contact us
        </Link>
        <span className="mx-2 text-ink-3">·</span>
        <Link href="/profile" className="text-primary underline">
          My profile
        </Link>
      </footer>

      <TabBar />
    </main>
  );
}
