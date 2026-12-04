import { Suspense } from "react";
import NotificationsList from "./notifications-list";
import PushToggle from "./push-toggle";
import { TabBar } from "@/components/tab-bar";

export const metadata = { title: "Notifications — TumpangParcel" };

export default function NotificationsPage() {
  return (
    <main className="flex flex-1 flex-col gap-3.5 py-[18px] pb-[110px]">
      <h1 className="font-brand text-2xl">Alerts</h1>
      <PushToggle />
      <Suspense fallback={<p className="text-sm text-ink-2">Loading…</p>}>
        <NotificationsList />
      </Suspense>
      <TabBar />
    </main>
  );
}
