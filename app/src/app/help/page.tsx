import Link from "next/link";
import HelpForm from "./help-form";

export const metadata = { title: "Help — TumpangParcel" };

const TERMS = [
  "TumpangParcel is a student project that connects blockmates. We are not a courier.",
  "Parcels are collected and delivered at your own risk. We don't insure parcels and aren't responsible for loss, damage or delays.",
  "Tips are paid directly between users. We don't handle any money.",
  "Report or block anyone who misbehaves. We may remove users who break the rules.",
];

export default function HelpPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <Link href="/" className="text-sm text-teal-700 underline">
        ← Back
      </Link>
      <h1 className="text-2xl font-bold">Need help?</h1>
      <HelpForm />
      <section className="card-v3 p-4">
        <h2 className="font-bold">Terms in brief</h2>
        <ul className="mt-2 flex list-inside list-disc flex-col gap-1.5 text-sm text-gray-600">
          {TERMS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
