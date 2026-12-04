import Link from "next/link";
import HelpForm from "./help-form";
import { LogoFull } from "@/components/logo";

export const metadata = { title: "Help — TumpangParcel" };

export default function HelpPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <Link href="/" className="text-sm text-swoosh underline">
        ← Back
      </Link>
      <div className="flex justify-center">
        <LogoFull height={56} />
      </div>
      <h1 className="font-brand text-2xl tracking-tight">Need help?</h1>
      <HelpForm />
    </main>
  );
}
