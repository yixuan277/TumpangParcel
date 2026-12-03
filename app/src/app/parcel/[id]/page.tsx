import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StatusStepper } from "@/components/status-stepper";
import { formatTime } from "@/lib/format";
import type { Parcel } from "@/lib/types";
import { CancelRequestButton } from "./cancel-button";

async function ParcelContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/onboarding");

  const { data: parcel } = await supabase
    .from("parcels")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!parcel) notFound();
  const p = parcel as Parcel;
  const isOwner = p.owner_id === userData.user.id;
  const isRunner = p.runner_id === userData.user.id;

  if (!isOwner && !isRunner) {
    return (
      <p className="rounded-2xl bg-white p-4 text-gray-600 shadow-sm">
        This parcel is not yours to view.
      </p>
    );
  }

  return (
    <>
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <StatusStepper status={p.status} />
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <dl className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Recipient</dt>
            <dd className="font-semibold">{p.recipient_name}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Courier</dt>
            <dd className="font-semibold">{p.courier}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Size</dt>
            <dd className="font-semibold">{p.size}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Drop-off</dt>
            <dd className="font-semibold">{p.dropoff_location}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Tip</dt>
            <dd className="font-semibold">
              {p.tip_rm > 0 ? `RM${p.tip_rm}` : "Free (belanja air)"}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Requested</dt>
            <dd className="font-semibold">{formatTime(p.created_at)}</dd>
          </div>
        </dl>
      </div>

      {isOwner && p.status === "OPEN" && (
        <>
          <p className="rounded-2xl bg-white p-4 text-gray-600 shadow-sm">
            Waiting for a blockmate. 🏃
          </p>
          <CancelRequestButton parcelId={p.id} />
        </>
      )}

      {p.status === "CANCELLED" && (
        <p className="rounded-2xl bg-gray-100 p-4 text-gray-600">
          This request was cancelled.
        </p>
      )}

      {/* Runner / later states arrive in the next build steps. */}
      {!isOwner && (
        <p className="rounded-2xl bg-white p-4 text-gray-600 shadow-sm">
          Runner view coming in the next step.
        </p>
      )}
    </>
  );
}

export default function ParcelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6">
      <Link href="/" className="text-sm text-teal-700 underline">
        ← Back
      </Link>
      <h1 className="text-2xl font-bold">Parcel</h1>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading…</p>}>
        <ParcelContent params={params} />
      </Suspense>
    </main>
  );
}
