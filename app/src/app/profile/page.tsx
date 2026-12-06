import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import ProfileForm from "./profile-form";
import { DemoBar } from "@/components/demo-bar";
import { TabBar } from "@/components/tab-bar";

async function Gate() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/onboarding");
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (!profile) redirect("/onboarding");
  const p = profile as Profile;
  return (
    <>
      <DemoBar profile={p} />
      <ProfileForm />
    </>
  );
}

export const metadata = { title: "Profile — TumpangParcel" };

export default function ProfilePage() {
  return (
    <main className="flex flex-1 flex-col gap-3.5 py-[18px] pb-[110px]">
      <h1 className="font-brand text-2xl">My profile</h1>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading…</p>}>
        <Gate />
      </Suspense>
      <TabBar />
    </main>
  );
}
