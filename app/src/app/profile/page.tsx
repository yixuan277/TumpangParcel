import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfileForm from "./profile-form";
import PushSettings from "./push-settings";
import { TabBar } from "@/components/tab-bar";

async function Gate() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/onboarding");
  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (!profile) redirect("/onboarding");
  return (
    <>
      <ProfileForm />
      <PushSettings />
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
