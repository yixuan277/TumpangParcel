import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfileForm from "./profile-form";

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
  return <ProfileForm />;
}

export const metadata = { title: "Profile — TumpangParcel" };

export default function ProfilePage() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <Link href="/" className="text-sm text-swoosh underline">
        ← Back
      </Link>
      <h1 className="font-brand text-2xl tracking-tight">My profile</h1>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading…</p>}>
        <Gate />
      </Suspense>
    </main>
  );
}
