"use client";

import { useCallback, useEffect, useState } from "react";
import { Package as PackageIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { getMyProfile } from "@/lib/profile-client";
import { DEMO_KOLEJ, KOLEJ_OPTIONS, type Parcel, type Profile } from "@/lib/types";

function waitingMinutes(createdIso: string | null): string {
  if (!createdIso) return "waiting";
  const mins = Math.max(0, Math.round((Date.now() - new Date(createdIso).getTime()) / 60000));
  if (mins < 1) return "waiting <1 min";
  if (mins >= 60) return `waiting ${Math.floor(mins / 60)}h ${mins % 60}m`;
  return `waiting ${mins} min`;
}

function SizeIcon({ size }: { size: Parcel["size"] }) {
  const label = { SMALL: "Small", MEDIUM: "Medium", LARGE: "Large" }[size];
  return (
    <span className="inline-flex items-center gap-1" title={label}>
      <PackageIcon
        size={size === "SMALL" ? 13 : size === "MEDIUM" ? 16 : 19}
        className="text-gray-500"
        aria-hidden
      />
      <span className="sr-only">{label} parcel</span>
    </span>
  );
}

type Props = {
  initialOpen: Parcel[];
  initialActive: Parcel[];
  myUserId: string;
};

const cardBase =
  "rounded-2xl bg-white p-4 shadow-sm";

type TipFilter = "all" | "free" | "low" | "high";

export default function RunnerBoard({
  initialOpen,
  initialActive,
  myUserId,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState<Parcel[]>(initialOpen);
  const [active, setActive] = useState<Parcel[]>(initialActive);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [boardKolej, setBoardKolej] = useState<string>("");
  const [sizeFilter, setSizeFilter] = useState<string>("");
  const [tipFilter, setTipFilter] = useState<TipFilter>("all");
  const [search, setSearch] = useState("");
  const [accepting, setAccepting] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<Parcel | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyProfile().then((p) => {
      setProfile(p);
      if (p) setBoardKolej(p.kolej);
    });
  }, []);

  // When the board kolej changes, fetch OPEN parcels for that kolej.
  useEffect(() => {
    if (!boardKolej) return;
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from("parcels")
        .select("*")
        .eq("status", "OPEN")
        .eq("kolej", boardKolej)
        .neq("owner_id", myUserId)
        .order("created_at", { ascending: true });
      if (!cancelled) setOpen((data ?? []) as Parcel[]);
    })();
    return () => {
      cancelled = true;
    };
  }, [boardKolej, myUserId]);

  const refresh = useCallback(async () => {
    const supabase = createClient();
    if (boardKolej) {
      const { data: openData } = await supabase
        .from("parcels")
        .select("*")
        .eq("status", "OPEN")
        .eq("kolej", boardKolej)
        .neq("owner_id", myUserId)
        .order("created_at", { ascending: true });
      setOpen((openData ?? []) as Parcel[]);
    }
    const { data: activeData } = await supabase
      .from("parcels")
      .select("*")
      .eq("runner_id", myUserId)
      .in("status", ["ACCEPTED", "COLLECTED"])
      .order("accepted_at", { ascending: false });
    setActive((activeData ?? []) as Parcel[]);
  }, [myUserId, boardKolej]);

  // Realtime updates with 10s polling fallback
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("runner-board")
      .on("postgres_changes", { event: "*", schema: "public", table: "parcels" }, () => {
        refresh();
      })
      .subscribe();
    const poll = setInterval(refresh, 10000);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(poll);
    };
  }, [refresh]);

  const filtered = open
    .filter((p) => {
      if (sizeFilter && p.size !== sizeFilter) return false;
      if (
        tipFilter === "free" ? p.tip_rm !== 0
        : tipFilter === "low" ? !(p.tip_rm >= 1 && p.tip_rm <= 2)
        : tipFilter === "high" ? !(p.tip_rm >= 3)
        : false
      )
        return false;
      if (search && !p.recipient_name.toLowerCase().includes(search.toLowerCase()))
        return false;
      return true;
    })
    .sort((a, b) => b.tip_rm - a.tip_rm); // highest tip first; DB returns oldest first within equal tips

  async function accept(p: Parcel) {
    setConfirming(null);
    setAccepting(p.id);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: rpcError } = await supabase.rpc("accept_parcel", {
        p_parcel_id: p.id,
      });
      if (rpcError) throw rpcError;
      if (!data || data.length === 0) {
        setError("Someone already accepted this. The list has been refreshed.");
        await refresh();
        return;
      }
      sessionStorage.setItem("toast", "Accepted! Head to Bilik Parcel 📦");
      router.push(`/parcel/${p.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not accept. Please try again.",
      );
      setAccepting(null);
    }
  }

  const chip = (selected: boolean) =>
    `min-h-[36px] rounded-full border px-3 py-1.5 text-sm font-semibold ${
      selected
        ? "border-teal-700 bg-teal-700 text-white"
        : "border-gray-300 bg-white text-gray-700"
    }`;

  return (
    <div className="flex flex-col gap-4">
      {profile && !profile.duitnow_qr_path && (
        <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
          Add your DuitNow QR in{" "}
          <Link href="/profile" className="font-bold underline">
            your profile
          </Link>{" "}
          so people can tip you.
        </p>
      )}

      <p className="text-sm font-semibold text-gray-700">
        {open.length} open request{open.length === 1 ? "" : "s"} in your kolej
      </p>

      {active.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-gray-500">
            My active pickups
          </h2>
          <ul className="flex flex-col gap-2">
            {active.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/parcel/${p.id}`}
                  className={`flex items-center justify-between gap-3 ${cardBase}`}
                >
                  <span className="font-semibold">
                    {p.recipient_name} · ...{p.tracking_last4}
                  </span>
                  <span className="text-xs font-bold uppercase text-teal-700">
                    {p.status}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={boardKolej}
          onChange={(e) => setBoardKolej(e.target.value)}
          aria-label="Filter by kolej"
          disabled={!profile || profile.kolej === DEMO_KOLEJ}
          className="min-h-[36px] max-w-full rounded-full border border-gray-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-teal-700"
        >
          {profile?.kolej === DEMO_KOLEJ ? (
            <option value={DEMO_KOLEJ}>{DEMO_KOLEJ}</option>
          ) : (
            KOLEJ_OPTIONS.filter((k) => k !== DEMO_KOLEJ).map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))
          )}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {["", "SMALL", "MEDIUM", "LARGE"].map((s) => (
          <button key={s || "all"} type="button" onClick={() => setSizeFilter(s)} className={chip(sizeFilter === s)}>
            {s === "" ? "All sizes" : s.charAt(0) + s.slice(1).toLowerCase()}
          </button>
        ))}
        {(
          [
            ["all", "All tips"],
            ["free", "Free"],
            ["low", "RM1–2"],
            ["high", "RM3+"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTipFilter(value)}
            className={chip(tipFilter === value)}
          >
            {label}
          </button>
        ))}
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name…"
          className="min-h-[36px] flex-1 rounded-full border border-gray-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-teal-700"
        />
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      {filtered.length === 0 ? (
        <div className={cardBase + " flex flex-col items-center gap-2 py-8 text-center"}>
          <PackageIcon size={40} className="text-gray-300" aria-hidden />
          <p className="text-sm text-gray-500">
            No parcels waiting. Check back after lunch!
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {filtered.map((p) => (
            <li key={p.id} className={cardBase}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-lg font-bold">
                    {p.recipient_name}
                    {p.kolej === DEMO_KOLEJ && (
                      <span className="ml-2 rounded-full bg-gray-200 px-2 py-0.5 align-middle text-[10px] font-bold uppercase text-gray-600">
                        Demo
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-gray-600">
                    {p.courier} · ...{p.tracking_last4}
                  </p>
                  <p className="flex items-center gap-1 text-sm text-gray-600">
                    <SizeIcon size={p.size} />
                    <span>waiting {waitingMinutes(p.created_at)}</span>
                  </p>
                  <p className="text-sm text-gray-600">
                    Drop-off: {p.dropoff_location}
                    {p.weight_kg !== null ? ` · ${p.weight_kg} kg` : ""}
                    {p.kolej !== boardKolej ? ` · ${p.kolej}` : ""}
                  </p>
                  {p.last_not_found_at && (
                    <p className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                      Not found earlier
                    </p>
                  )}
                </div>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">
                  {p.tip_rm > 0 ? `RM${p.tip_rm}` : "Free"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setConfirming(p)}
                disabled={accepting === p.id}
                className="mt-3 min-h-[44px] w-full rounded-full bg-teal-700 text-sm font-bold text-white disabled:opacity-60"
              >
                {accepting === p.id ? "Accepting…" : "Accept pickup"}
              </button>
            </li>
          ))}
        </ul>
      )}

      {confirming && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-4 pb-6">
          <div className="w-full max-w-[448px] rounded-3xl bg-white p-5 shadow-xl">
            <p className="text-base">
              You&apos;ll collect{" "}
              <span className="font-bold">{confirming.recipient_name}</span>
              &apos;s parcel from Bilik Parcel and deliver it to{" "}
              <span className="font-bold">{confirming.dropoff_location}</span>.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirming(null)}
                className="min-h-[44px] rounded-full border border-gray-300 text-sm font-bold text-gray-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => accept(confirming)}
                disabled={accepting === confirming.id}
                className="min-h-[44px] rounded-full bg-teal-700 text-sm font-bold text-white disabled:opacity-60"
              >
                {accepting === confirming.id ? "Accepting…" : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
