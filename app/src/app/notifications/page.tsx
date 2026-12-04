import { Suspense } from "react";
import Link from "next/link";
import NotificationsList from "./notifications-list";
import { ProfileAvatarLink } from "@/components/profile-avatar-link";

export const metadata = { title: "Notifications — TumpangParcel" };

export default function NotificationsPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="text-sm text-swoosh underline">
          ← Back
        </Link>
        <ProfileAvatarLink />
      </div>
      <h1 className="font-brand text-2xl tracking-tight">Notifications</h1>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading…</p>}>
        <NotificationsList />
      </Suspense>
    </main>
  );
}
