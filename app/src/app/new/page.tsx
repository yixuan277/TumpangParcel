import NewRequestForm from "./new-form";

export const metadata = { title: "Request a pickup — TumpangParcel" };

export default function NewRequestPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <h1 className="text-2xl font-bold">Request a pickup</h1>
      <p className="text-gray-600">
        A blockmate will collect it from Bilik Parcel and bring it to your block.
      </p>
      <NewRequestForm />
    </main>
  );
}
