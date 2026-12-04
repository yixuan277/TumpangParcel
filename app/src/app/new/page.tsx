import Link from "next/link";
import NewRequestForm from "./new-form";
import { ProfileAvatarLink } from "@/components/profile-avatar-link";

export const metadata = { title: "Request a pickup — TumpangParcel" };

export default function NewRequestPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="text-sm text-swoosh underline">
          ← Back
        </Link>
        <ProfileAvatarLink />
      </div>
      <h1 className="font-brand text-2xl tracking-tight">Request a pickup</h1>
      <p className="text-gray-600">
        A blockmate will collect it from Bilik Parcel and bring it to your block.
      </p>
      <NewRequestForm />
    </main>
  );
}
