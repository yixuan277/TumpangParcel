import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StatusStepper } from "@/components/status-stepper";
import { formatTime } from "@/lib/format";
import type { Parcel } from "@/lib/types";
import { CancelRequestButton } from "./cancel-button";
import { AcceptedSection } from "./accepted-section";
import { RunnerCollectedActions } from "./runner-collected-actions";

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

  const { data: myProfile } = await supabase
    .from("profiles")
    .select("name")
    .eq("id", userData.user.id)
    .maybeSingle();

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
          {p.accepted_at && (
            <div className="flex justify-between gap-4">
              <dt className="text-gray-500">Accepted</dt>
              <dd className="font-semibold">{formatTime(p.accepted_at)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Requested</dt>
            <dd className="font-semibold">{formatTime(p.created_at)}</dd>
          </div>
        </dl>
      </div>

      {p.last_not_found_at && isOwner && p.status !== "OPEN" && (
        <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
          A runner checked at {formatTime(p.last_not_found_at)}: not on the shelf yet.
        </p>
      )}

      {isOwner && p.status === "OPEN" && (
        <>
          {p.last_not_found_at && (
            <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
              A runner checked at {formatTime(p.last_not_found_at)}, your parcel
              wasn&apos;t on the shelf yet. Still open for others.
            </p>
          )}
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

      {p.status === "ACCEPTED" && (
        <AcceptedSection
          parcel={p}
          isOwner={isOwner}
          myName={myProfile?.name ?? ""}
        />
      )}

      {/* Runner COLLECTED: upload photo and mark delivered. */}
      {p.status === "COLLECTED" && isRunner && (
        <RunnerCollectedActions parcelId={p.id} dropoffLocation={p.dropoff_location} />
      )}

      {/* Owner COLLECTED: waiting for delivery. */}
      {p.status === "COLLECTED" && isOwner && (
        <p className="rounded-2xl bg-white p-4 text-gray-600 shadow-sm">
          Parcel collected at {formatTime(p.collected_at)}. Your runner is on the way
          to {p.dropoff_location}. 🏃
        </p>
      )}

      {p.status === "DELIVERED" && isOwner && p.dropoff_photo_path && (
        <OwnerDeliveredPhoto parcelId={p.id} path={p.dropoff_photo_path} />
      )}
      {p.status === "DELIVERED" && isRunner && (
        <p className="rounded-2xl bg-green-50 p-4 text-green-800 shadow-sm">
          Delivered! 🎉 Tip settlement comes in the next build.
        </p>
      )}
    </>
  );
}

async function OwnerDeliveredPhoto({
  parcelId,
  path,
}: {
  parcelId: string;
  path: string;
}) {
  const supabase = await createClient();
  const { data } = await supabase.storage
    .from("dropoff-photos")
    .createSignedUrl(path, 600);
  if (!data) {
    return <p className="text-sm text-red-600">Could not load the drop-off photo.</p>;
  }
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <p className="mb-2 text-sm font-bold">Delivered to your drop-off point 🎉</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={data.signedUrl}
        alt={`Drop-off photo for parcel ${parcelId}`}
        className="max-h-72 w-full rounded-xl object-cover"
      />
    </div>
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
