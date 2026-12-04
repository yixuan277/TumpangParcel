import { Suspense } from "react";
import Link from "next/link";
import NotificationsList from "./notifications-list";
import PushPrompt from "./push-prompt";
import { ProfileAvatarLink } from "@/components/profile-avatar-link";

export const metadata = { title: "Notifications — TumpangParcel" };

export default function NotificationsPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="text-sm text-teal-700 underline">
          ← Back
        </Link>
        <ProfileAvatarLink />
      </div>
      <h1 className="text-2xl font-bold">Notifications</h1>
      <PushPrompt />
      <Suspense fallback={<p className="text-sm text-gray-500">Loading…</p>}>
        <NotificationsList />
      </Suspense>
    </main>
  );
}
