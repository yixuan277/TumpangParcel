import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StatusStepper } from "@/components/status-stepper";
import { formatTime, formatTip } from "@/lib/format";
import type { Parcel } from "@/lib/types";
import { DEMO_KOLEJ, extrasOf } from "@/lib/types";
import { CancelRequestButton } from "./cancel-button";
import { AcceptedSection } from "./accepted-section";
import { RunnerCollectedActions } from "./runner-collected-actions";
import { TipReceivedButton } from "./tip-received-button";
import { CounterpartReportButton } from "./counterpart-report-button";
import { AutoRefresh } from "./auto-refresh";
import { NextStepBanner } from "./next-step-banner";
import { DemoBotStepper } from "./demo-bot-stepper";
import { RunnerCard } from "./runner-card";
import { DemoTipPaidButton } from "./demo-tip-paid-button";
import { ParcelToast } from "./parcel-toast";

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
  // Changes whenever the parcel state changes: remounts client action
  // components so their internal "working" state can never go stale.
  const stateKey = `${p.status}-${p.accepted_at ?? ""}-${p.runner_id ?? ""}`;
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
      {p.kolej === DEMO_KOLEJ && (
        <p className="inline-flex items-center self-start rounded-full bg-gray-200 px-3 py-1 text-xs font-bold uppercase text-gray-600">
          Demo
        </p>
      )}
      <div className="card-v3 p-4">
        <StatusStepper status={p.status} />
      </div>

      <div className="card-v3 p-4">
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
            <dd className="font-semibold">
              {p.size}
              {p.weight_kg !== null ? ` · ${p.weight_kg} kg` : ""}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Drop-off kolej</dt>
            <dd className="font-semibold">{p.kolej}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Drop-off</dt>
            <dd className="font-semibold">{p.dropoff_location}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-gray-500">Tip</dt>
            <dd className="font-semibold">
              {p.tip_rm > 0 ? formatTip(p.tip_rm) : "Free (belanja air)"}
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

      {(() => {
        const extras = extrasOf(p);
        if (extras.length === 0) return null;
        const all = [
          { courier: p.courier, tracking_last4: p.tracking_last4, size: p.size },
          ...extras,
        ];
        return (
          <div className="card-v3 p-4">
            <p className="mb-2 text-sm font-bold">Parcels ({all.length})</p>
            <ul className="flex flex-col gap-1.5">
              {all.map((item, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <span className="min-w-0 truncate">
                    {item.courier} · ••{item.tracking_last4}
                  </span>
                  <span className="flex-none text-ink-2">
                    {item.size.charAt(0) + item.size.slice(1).toLowerCase()}
                  </span>
                </li>
              ))}
            </ul>
            {isRunner &&
              (p.status === "ACCEPTED" || p.status === "COLLECTED") && (
                <p className="mt-2 text-xs text-ink-2">
                  Check all {all.length} tracking numbers before tapping Collected.
                </p>
              )}
          </div>
        );
      })()}

      {p.last_not_found_at &&
        isOwner &&
        (p.status === "OPEN" || p.status === "ACCEPTED") && (
          <p className="rounded-2xl rounded-2xl bg-amber-tint p-4 text-sm text-amber-text">
            A runner checked at {formatTime(p.last_not_found_at)}: not on the shelf
            yet.
          </p>
        )}

      <NextStepBanner
        parcel={p}
        isOwner={isOwner}
        isDemo={p.kolej === DEMO_KOLEJ}
      />

      {isOwner &&
        p.kolej === DEMO_KOLEJ &&
        p.status !== "DELIVERED" &&
        p.status !== "CANCELLED" && <DemoBotStepper parcel={p} />}

      {isOwner &&
        (p.status === "ACCEPTED" ||
          p.status === "COLLECTED" ||
          p.status === "DELIVERED") && (
          <RunnerCard parcel={p} isDemo={p.kolej === DEMO_KOLEJ} />
        )}

      {isOwner && p.status === "OPEN" && (
        <>
          {p.last_not_found_at && (
            <p className="rounded-2xl rounded-2xl bg-amber-tint p-4 text-sm text-amber-text">
              A runner checked at {formatTime(p.last_not_found_at)}, your parcel
              wasn&apos;t on the shelf yet. Still open for others.
            </p>
          )}
          <p className="rounded-2xl bg-white p-4 text-gray-600 shadow-sm">
            Waiting for a blockmate.
          </p>
          <CancelRequestButton key={stateKey} parcelId={p.id} />
        </>
      )}

      {p.status === "CANCELLED" && (
        <p className="rounded-2xl rounded-2xl bg-pill-grey-bg p-4 text-pill-grey-text">
          This request was cancelled.
        </p>
      )}

      {p.status === "ACCEPTED" && (
        <AcceptedSection
          key={stateKey}
          parcel={p}
          isOwner={isOwner}
          myName={myProfile?.name ?? ""}
          isDemo={p.kolej === DEMO_KOLEJ}
        />
      )}

      {/* Runner COLLECTED: upload photo and mark delivered. */}
      {p.status === "COLLECTED" && isRunner && (
        <RunnerCollectedActions
          key={stateKey}
          parcelId={p.id}
          dropoffLocation={p.dropoff_location}
          ownerWhatsapp={(await counterpartWhatsapp(supabase, p.id)) ?? ""}
          isDemo={p.kolej === DEMO_KOLEJ}
        />
      )}

      {/* Owner COLLECTED: waiting for delivery. */}
      {p.status === "COLLECTED" && isOwner && (
        <p className="rounded-2xl bg-white p-4 text-gray-600 shadow-sm">
          Parcel collected at {formatTime(p.collected_at)}. Your runner is on the way
          to {p.dropoff_location}.
        </p>
      )}

      {/* Keep polling until the tip is settled. */}
      {p.status === "DELIVERED" && p.tip_rm > 0 && !p.tip_paid && (
        <AutoRefresh active={true} />
      )}

      {p.status === "DELIVERED" && isOwner && (
        <OwnerDelivered
          parcelId={p.id}
          path={p.dropoff_photo_path}
          tipRm={p.tip_rm}
          tipPaid={p.tip_paid}
          runnerName={(await counterpartName(supabase, p.id)) ?? "your runner"}
          isDemo={p.kolej === DEMO_KOLEJ}
        />
      )}
      {p.status === "DELIVERED" && isRunner && (
        <div className="flex flex-col gap-2">
          <p className="rounded-2xl rounded-2xl bg-pill-green-bg p-4 text-pill-green-text">
            Delivered!
          </p>
          {p.tip_rm > 0 && !p.tip_paid && (
            <TipReceivedButton key={stateKey} parcelId={p.id} tipRm={p.tip_rm} />
          )}
          {p.tip_paid && (
            <p className="text-center text-sm font-semibold text-green-700">
              Tip received ✅
            </p>
          )}
        </div>
      )}

      {/* Secondary, below all main actions and tip cards. Shown for the
          counterpart once one exists; never on OPEN parcels or to
          non-participants. CANCELLED parcels need get_counterpart to
          succeed, otherwise it stays hidden. */}
      {(isOwner || isRunner) &&
        p.kolej !== DEMO_KOLEJ &&
        ["ACCEPTED", "COLLECTED", "DELIVERED", "CANCELLED"].includes(p.status) &&
        p.status !== "OPEN" &&
        p.runner_id !== null && (
          <div className="mt-2">
            <CounterpartReportButton
              parcelId={p.id}
              reportedId={isOwner ? p.runner_id : p.owner_id}
            />
          </div>
        )}
    </>
  );
}

async function counterpartWhatsapp(
  supabase: Awaited<ReturnType<typeof createClient>>,
  parcelId: string,
): Promise<string | null> {
  const { data } = await supabase.rpc("get_counterpart", {
    p_parcel_id: parcelId,
  });
  return data?.[0]?.whatsapp ?? null;
}

async function counterpartName(
  supabase: Awaited<ReturnType<typeof createClient>>,
  parcelId: string,
): Promise<string | null> {
  const { data } = await supabase.rpc("get_counterpart", {
    p_parcel_id: parcelId,
  });
  return data?.[0]?.name ?? null;
}

async function OwnerDelivered({
  parcelId,
  path,
  tipRm,
  tipPaid,
  runnerName,
  isDemo,
}: {
  parcelId: string;
  path: string | null;
  tipRm: number;
  tipPaid: boolean;
  runnerName: string;
  isDemo: boolean;
}) {
  const supabase = await createClient();
  let qrUrl: string | null = null;

  if (isDemo) {
    // demo parcels show the sample QR through the same UI as real ones
    qrUrl = "/demo/sample-tip-qr.png";
  } else {
    const { data: counterpart } = await supabase.rpc("get_counterpart", {
      p_parcel_id: parcelId,
    });
    const qrPath = counterpart?.[0]?.duitnow_qr_path ?? null;
    if (qrPath) {
      const { data } = await supabase.storage
        .from("duitnow-qr")
        .createSignedUrl(qrPath, 600);
      qrUrl = data?.signedUrl ?? null;
    }
  }

  let photoUrl: string | null = null;
  if (path === "demo:sample") {
    photoUrl = "/demo/sample-dropoff.jpg";
  } else if (path) {
    const { data } = await supabase.storage
      .from("dropoff-photos")
      .createSignedUrl(path, 600);
    photoUrl = data?.signedUrl ?? null;
  }

  return (
    <>
      <div className="rounded-2xl bg-amber-50 p-4 shadow-sm">
        <p className="text-lg font-bold">Delivered!</p>
        <p className="mt-1 text-base">
          {tipRm > 0 ? (
            <>
              Please tip <span className="font-bold">{formatTip(tipRm)}</span> to{" "}
              <span className="font-bold">{runnerName}</span>.
            </>
          ) : (
            <>
              {qrUrl
                ? "Your parcel was free of charge — if you'd like, scan the QR to belanja air 🥤"
                : `Your parcel was free of charge — belanja ${runnerName} air next time 🥤`}
            </>
          )}
        </p>
        {isDemo && (
          <p className="mt-3 text-sm text-amber-800">
            Demo — no real payment. Tap below to see what happens.
          </p>
        )}
        {qrUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrUrl}
              alt={`${runnerName}'s DuitNow QR`}
              className="mx-auto mt-3 max-h-72 rounded-xl bg-white object-contain p-2"
            />
            <a
              href={qrUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex min-h-[44px] items-center justify-center rounded-full bg-amber-500 px-4 py-3 text-sm font-bold text-gray-900"
            >
              Save QR (open image)
            </a>
          </>
        ) : (
          !isDemo &&
          tipRm > 0 && (
            <p className="mt-3 text-sm text-amber-800">
              The runner hasn&apos;t added a DuitNow QR yet — pay them another way.
            </p>
          )
        )}
        {tipPaid && (
          <p className="mt-3 text-center text-sm font-bold text-green-700">
            Tip received ✅
          </p>
        )}
        {isDemo && !tipPaid && (
          <DemoTipPaidButton parcelId={parcelId} />
        )}
      </div>
      {photoUrl && (
        <div className="card-v3 p-4">
          <p className="mb-2 text-sm font-bold">Drop-off photo</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoUrl}
            alt={`Drop-off photo for parcel ${parcelId}`}
            className="max-h-72 w-full rounded-xl object-cover"
          />
        </div>
      )}
    </>
  );
}

export default function ParcelPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  return (
    <main className="flex flex-1 flex-col gap-4 py-6 pb-28">
      <Suspense fallback={null}>
        <BackLink searchParams={searchParams} />
      </Suspense>
      <h1 className="text-2xl font-bold">Parcel</h1>
      <Suspense fallback={<p className="text-sm text-gray-500">Loading…</p>}>
        <ParcelContent params={params} />
      </Suspense>
      <ParcelToast />
    </main>
  );
}

async function BackLink({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const { from } = await searchParams;
  const backHref =
    from === "alerts" ? "/notifications" : from === "board" ? "/runner" : "/";
  return (
    <Link href={backHref} className="text-sm text-teal-700 underline">
      ← Back
    </Link>
  );
}
