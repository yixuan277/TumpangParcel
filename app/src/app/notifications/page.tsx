import { Suspense } from "react";
import NotificationsList from "./notifications-list";
import PushToggle from "./push-toggle";
import { TabBar } from "@/components/tab-bar";
import { DemoBar } from "@/components/demo-bar";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Notifications — TumpangParcel" };

async function NotificationsDemoBar() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (!profile) return null;
  return <DemoBar profile={profile as never} />;
}

export default function NotificationsPage() {
  return (
    <main className="flex flex-1 flex-col gap-3.5 py-[18px] pb-[110px]">
      <Suspense fallback={null}>
        <NotificationsDemoBar />
      </Suspense>
      <h1 className="font-brand text-2xl">Alerts</h1>
      <PushToggle />
      <Suspense fallback={<p className="text-sm text-ink-2">Loading…</p>}>
        <NotificationsList />
      </Suspense>
      <TabBar />
    </main>
  );
}
