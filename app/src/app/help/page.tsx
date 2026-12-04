import Link from "next/link";
import HelpForm from "./help-form";

export const metadata = { title: "Help — TumpangParcel" };

export default function HelpPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <Link href="/" className="text-sm text-teal-700 underline">
        ← Back
      </Link>
      <h1 className="text-2xl font-bold">Need help?</h1>
      <HelpForm />
    </main>
  );
}
