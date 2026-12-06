import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import RunnerBoard from "./runner-board";
import { ProfileAvatarLink } from "@/components/profile-avatar-link";
import { TabBar } from "@/components/tab-bar";
import { DemoBar } from "@/components/demo-bar";

async function Board() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/onboarding");
  const uid = userData.user.id;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", uid)
    .maybeSingle();
  if (!profile) redirect("/onboarding");

  const { data: open } = await supabase
    .from("parcels")
    .select("*")
    .eq("status", "OPEN")
    .eq("kolej", profile.kolej)
    .neq("owner_id", uid)
    .order("created_at", { ascending: true });
  const { data: active } = await supabase
    .from("parcels")
    .select("*")
    .eq("runner_id", uid)
    .in("status", ["ACCEPTED", "COLLECTED"])
    .order("accepted_at", { ascending: false });

  return (
    <>
      <DemoBar profile={profile as never} />
      <RunnerBoard
        initialOpen={(open ?? []) as never[]}
        initialActive={(active ?? []) as never[]}
        myUserId={uid}
      />
    </>
  );
}

export const metadata = { title: "Help collect parcels — TumpangParcel" };

export default function RunnerPage() {
  return (
    <main className="flex flex-1 flex-col gap-3.5 py-[18px] pb-[110px]">
      <div className="flex items-center justify-between">
        <h1 className="font-brand text-2xl">Help collect</h1>
        <ProfileAvatarLink size={42} />
      </div>
      <Suspense fallback={<BoardSkeleton />}>
        <Board />
      </Suspense>
      <TabBar />
    </main>
  );
}

function BoardSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="animate-pulse rounded-2xl bg-white p-4 shadow-sm">
          <div className="h-6 w-1/3 rounded-full bg-gray-200" />
          <div className="mt-2 h-4 w-2/3 rounded-full bg-gray-100" />
          <div className="mt-2 h-4 w-1/2 rounded-full bg-gray-100" />
          <div className="mt-4 h-11 w-full rounded-full bg-gray-200" />
        </div>
      ))}
    </div>
  );
}
