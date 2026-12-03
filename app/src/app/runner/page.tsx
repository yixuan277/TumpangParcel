import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import RunnerBoard from "./runner-board";

async function Board() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/onboarding");
  const uid = userData.user.id;

  const { data: profile } = await supabase
    .from("profiles")
    .select("kolej")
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
    <RunnerBoard
      initialOpen={(open ?? []) as never[]}
      initialActive={(active ?? []) as never[]}
      myUserId={uid}
      openCount={(open ?? []).length}
    />
  );
}

export const metadata = { title: "Help collect parcels — TumpangParcel" };

export default function RunnerPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <Link href="/" className="text-sm text-teal-700 underline">
        ← Back
      </Link>
      <h1 className="text-2xl font-bold">Help collect parcels 🏃</h1>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading…</p>}>
        <Board />
      </Suspense>
    </main>
  );
}
