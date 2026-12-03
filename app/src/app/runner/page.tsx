import Link from "next/link";

export const metadata = { title: "Help collect parcels — TumpangParcel" };

export default function RunnerPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <Link href="/" className="text-sm text-teal-700 underline">
        ← Back
      </Link>
      <h1 className="text-2xl font-bold">Help collect parcels</h1>
      <p className="rounded-2xl bg-white p-4 text-gray-600 shadow-sm">
        The runner board is coming in the next step.
      </p>
    </main>
  );
}
