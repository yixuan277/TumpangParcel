import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

async function ProfileGate() {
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
    <p className="text-base">
      Hi <span className="font-semibold">{p.name}</span> ({p.kolej}, {p.block})
    </p>
  );
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col justify-center gap-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">TumpangParcel</h1>
      <p className="text-lg text-gray-600">
        Lazy to collect your parcel? Tumpang a blockmate.
      </p>
      <Suspense fallback={null}>
        <ProfileGate />
      </Suspense>
      <p className="text-sm text-gray-500">
        Placeholder — the request board is coming in the next steps.
      </p>
    </main>
  );
}
