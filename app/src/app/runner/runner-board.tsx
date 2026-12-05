"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Package as PackageIcon, Search as SearchIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { getMyProfile } from "@/lib/profile-client";
import { formatTip } from "@/lib/format";
import { extrasOf } from "@/lib/types";
import { DEMO_KOLEJ, KOLEJ_OPTIONS, type Parcel, type Profile } from "@/lib/types";

const ALL_KOLEJ = "__all__";

function waitingMinutes(createdIso: string | null): string {
  if (!createdIso) return "waiting";
  const mins = Math.max(0, Math.round((Date.now() - new Date(createdIso).getTime()) / 60000));
  if (mins < 1) return "waiting <1 min";
  if (mins >= 60) return `waiting ${Math.floor(mins / 60)}h ${mins % 60}m`;
  return `waiting ${mins} min`;
}

const SIZE_RANK: Record<Parcel["size"], number> = { SMALL: 0, MEDIUM: 1, LARGE: 2 };

/** LARGEST size among parcel 1 and its extras. */
function largestSize(p: Parcel): Parcel["size"] {
  let largest: Parcel["size"] = p.size;
  for (const e of extrasOf(p)) {
    if (SIZE_RANK[e.size] > SIZE_RANK[largest]) largest = e.size;
  }
  return largest;
}

/** true if ANY parcel (first or extras) has the given size. */
function hasSize(p: Parcel, size: string): boolean {
  return p.size === size || extrasOf(p).some((e) => e.size === size);
}

function SizeIcon({ size }: { size: Parcel["size"] }) {
  const label = { SMALL: "Small", MEDIUM: "Medium", LARGE: "Large" }[size];
  return (
    <span
      className="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-xl bg-teal-tint text-primary"
      title={label}
    >
      <PackageIcon
        size={size === "SMALL" ? 14 : size === "MEDIUM" ? 18 : 21}
        strokeWidth={1.8}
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
  "card-v3";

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

  const isDemoUser = profile?.kolej === DEMO_KOLEJ;

  useEffect(() => {
    getMyProfile().then((p) => {
      setProfile(p);
      if (p) setBoardKolej(p.kolej === DEMO_KOLEJ ? p.kolej : ALL_KOLEJ);
    });
  }, []);

  // Shared OPEN-parcels query. "All kolej" shows every real kolej
  // (demo parcels excluded); a specific kolej — including Demo Kolej —
  // matches exactly, so demo users can see their sample parcels.
  const buildOpenQuery = useCallback(
    (supabase: ReturnType<typeof createClient>) => {
      let query = supabase
        .from("parcels")
        .select("*")
        .eq("status", "OPEN")
        .neq("owner_id", myUserId)
        .order("created_at", { ascending: true });
      if (boardKolej === ALL_KOLEJ) query = query.neq("kolej", DEMO_KOLEJ);
      else query = query.eq("kolej", boardKolej);
      return query;
    },
    [boardKolej, myUserId],
  );

  const refresh = useCallback(async () => {
    const supabase = createClient();
    if (boardKolej) {
      const { data: openData } = await buildOpenQuery(supabase);
      setOpen((openData ?? []) as Parcel[]);
      setAccepting(null); // unstick any "Accepting…" button after a refresh
    }
    const { data: activeData } = await supabase
      .from("parcels")
      .select("*")
      .eq("runner_id", myUserId)
      .in("status", ["ACCEPTED", "COLLECTED"])
      .order("accepted_at", { ascending: false });
    setActive((activeData ?? []) as Parcel[]);
  }, [myUserId, boardKolej, buildOpenQuery]);

  // Keep the demo board stocked with sample parcels (demo users only,
  // once per visit; errors ignored). The refilled ref guards double calls.
  const refilledRef = useRef(false);
  useEffect(() => {
    if (!profile || profile.kolej !== DEMO_KOLEJ) return;
    if (refilledRef.current) return;
    refilledRef.current = true;
    const supabase = createClient();
    supabase.rpc("refill_demo_parcels").then(({ error: rpcError }) => {
      if (!rpcError) refresh();
    });
  }, [profile, refresh]);

  // When the board kolej changes, fetch OPEN parcels for the selection.
  useEffect(() => {
    if (!boardKolej) return;
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const { data } = await buildOpenQuery(supabase);
      if (!cancelled) {
        setOpen((data ?? []) as Parcel[]);
        setAccepting(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [boardKolej, myUserId, buildOpenQuery]);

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
      if (sizeFilter && !hasSize(p, sizeFilter)) return false;
      if (
        tipFilter === "free" ? p.tip_rm !== 0
        : tipFilter === "low" ? !(p.tip_rm > 0 && p.tip_rm < 3)
        : tipFilter === "high" ? !(p.tip_rm >= 3)
        : false
      )
        return false;
      if (
        search &&
        !(
          p.recipient_name.toLowerCase().includes(search.toLowerCase()) ||
          p.kolej.toLowerCase().includes(search.toLowerCase()) ||
          p.dropoff_location.toLowerCase().includes(search.toLowerCase())
        )
      )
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
      router.push(`/parcel/${p.id}?from=board`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not accept. Please try again.",
      );
      setAccepting(null);
    }
  }

  const chip = (selected: boolean) =>
    `min-h-[36px] whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold ${
      selected ? "bg-primary text-white" : "bg-white text-pill-grey-text"
    }`;

  return (
    <div className="flex flex-col gap-3">
      {profile && !profile.duitnow_qr_path && (
        <p className="card-v3 p-4 text-sm text-amber-text">
          Add your DuitNow QR in{" "}
          <Link href="/profile" className="font-bold underline">
            your profile
          </Link>{" "}
          so people can tip you.
        </p>
      )}

      {active.length > 0 && (
        <section>
          <h2 className="mb-2 text-base font-bold">My active pickups</h2>
          <ul className="flex flex-col gap-2">
            {active.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/parcel/${p.id}?from=board`}
                  className={`flex items-center justify-between gap-3 ${cardBase} p-4`}
                >
                  <span className="font-semibold">
                    {p.recipient_name} · ...{p.tracking_last4}
                  </span>
                  <span className="text-xs font-bold uppercase text-primary">
                    {p.status}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <label className="flex h-[46px] items-center gap-2.5 rounded-2xl bg-white px-3.5 text-[13px] text-ink-3 shadow-[0_2px_12px_rgba(15,42,42,0.05)]">
        <SearchIcon size={18} strokeWidth={1.8} aria-hidden />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search kolej, blok or name"
          className="min-h-[44px] flex-1 bg-transparent text-[15px] outline-none"
        />
      </label>

      <select
        value={boardKolej}
        onChange={(e) => setBoardKolej(e.target.value)}
        aria-label="Filter by kolej"
        disabled={!profile}
        className="text-xs font-semibold text-ink-2 outline-none"
      >
        {profile?.kolej === DEMO_KOLEJ ? (
          <>
            <option value={DEMO_KOLEJ}>{DEMO_KOLEJ}</option>
            <option value={ALL_KOLEJ}>All kolej</option>
            {KOLEJ_OPTIONS.filter((k) => k !== DEMO_KOLEJ).map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </>
        ) : (
          <>
            <option value={ALL_KOLEJ}>All kolej</option>
            {KOLEJ_OPTIONS.filter((k) => k !== DEMO_KOLEJ).map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </>
        )}
      </select>

      {isDemoUser && boardKolej !== DEMO_KOLEJ && (
        <p className="card-v3 p-3 text-xs font-semibold text-amber-text">
          View only — you&apos;re in demo mode, so you can see real requests but not
          accept them.
        </p>
      )}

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
      </div>

      {error && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold">
          {filtered.length} waiting near you
        </h2>
        <span className="text-xs font-semibold text-ink-2">Highest tip first</span>
      </div>

      {filtered.length === 0 ? (
        <div className={cardBase + " flex flex-col items-center gap-2 py-8 text-center"}>
          <PackageIcon size={40} className="text-ink-3" aria-hidden />
          <p className="text-sm text-ink-2">
            No parcels waiting. Check back after lunch!
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {filtered.map((p) => (
            <li key={p.id} className={`${cardBase} p-4`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <SizeIcon size={largestSize(p)} />
                  <div className="min-w-0">
                    <b className="block truncate text-[15px] font-bold">
                      {p.recipient_name}
                      {p.kolej === DEMO_KOLEJ && (
                        <span className="ml-2 rounded-full bg-pill-grey-bg px-2 py-0.5 align-middle text-[10px] font-bold uppercase text-pill-grey-text">
                          Demo
                        </span>
                      )}
                    </b>
                    <span className="block text-[11.5px] text-ink-2">
                      {[p.courier, ...extrasOf(p).map((e) => e.courier)]
                        .filter((c, i, arr) => arr.indexOf(c) === i)
                        .join(", ")}{" "}
                      · ...{p.tracking_last4}
                    </span>
                  </div>
                </div>
                {(() => {
                  const extraCount = extrasOf(p).length;
                  return extraCount > 0 ? (
                    <span className="flex-none rounded-full bg-teal-tint px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                      {extraCount + 1} parcels
                    </span>
                  ) : null;
                })()}
                <span
                  className={`flex-none rounded-xl px-2.5 py-1.5 text-[13px] font-extrabold ${
                    p.tip_rm > 0
                      ? "bg-amber-tint text-amber-text"
                      : "bg-pill-grey-bg text-pill-grey-text"
                  }`}
                >
                  {p.tip_rm > 0 ? formatTip(p.tip_rm) : "Free"}
                </span>
              </div>
              <div className="mt-2.5 flex gap-3.5 text-[11.5px] text-ink-2">
                <div>
                  Size
                  <b className="block text-[13px] text-ink">
                    {largestSize(p).charAt(0) + largestSize(p).slice(1).toLowerCase()}
                    {p.weight_kg !== null ? ` · ${p.weight_kg} kg` : ""}
                  </b>
                </div>
                <div className="min-w-0 flex-1">
                  Drop-off
                  <b className="block truncate text-[13px] text-ink">
                    {p.dropoff_location}
                  </b>
                </div>
                <div className="flex-none">
                  Waiting
                  <b className="block text-[13px] text-ink">
                    {waitingMinutes(p.created_at).replace("waiting ", "")}
                  </b>
                </div>
              </div>
              {p.last_not_found_at && (
                <p className="mt-2 inline-block rounded-full bg-amber-tint px-2 py-0.5 text-[11px] font-semibold text-amber-text">
                  Not found earlier
                </p>
              )}
              {p.kolej !== boardKolej && (
                <p className="mt-1 text-[11px] text-ink-2">Kolej: {p.kolej}</p>
              )}
              {isDemoUser && boardKolej !== DEMO_KOLEJ ? (
                <button
                  type="button"
                  disabled
                  className="mt-3.5 min-h-[44px] w-full rounded-[14px] bg-pill-grey-bg text-sm font-bold text-pill-grey-text opacity-70"
                >
                  View only
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirming(p)}
                  disabled={accepting === p.id}
                  className="mt-3.5 min-h-[44px] w-full rounded-[14px] bg-primary text-sm font-bold text-white disabled:opacity-60"
                >
                  {accepting === p.id
                  ? "Accepting…"
                  : p.last_not_found_at
                    ? "Accept pickup (try again)"
                    : "Accept pickup"}
                </button>
              )}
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
            <p className="mt-2 text-xs text-gray-500">
              You&apos;re helping a blockmate as a favour. Handle the parcel with
              care and hand it over as agreed.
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
