"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { unsubscribeForLogout } from "@/lib/use-push";
import type { Parcel } from "@/lib/types";
import { Check } from "lucide-react";

const HIDDEN_KEY = "tp-demo-guide-hidden";
const ALERTS_SEEN_KEY = "tp-demo-alerts-seen";

type Row = {
  label: string;
  href: string;
  done: boolean;
};

function Tick({ done }: { done: boolean }) {
  return (
    <span
      className={`flex h-5 w-5 flex-none items-center justify-center rounded-full ${
        done ? "bg-primary text-white" : "border-2 border-ink-3 bg-transparent"
      }`}
    >
      {done && <Check size={12} strokeWidth={3} aria-hidden />}
    </span>
  );
}

/** Demo checklist card shown under the greeting for demo users. */
export function DemoGuide({
  parcels,
  userId,
  isDemo,
}: {
  parcels: Parcel[];
  userId: string;
  isDemo: boolean;
}) {
  const router = useRouter();
  const [hidden, setHidden] = useState(true); // hidden until mounted (avoids SSR flash)
  const [alertsSeen, setAlertsSeen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        setHidden(localStorage.getItem(HIDDEN_KEY) === "1");
        setAlertsSeen(localStorage.getItem(ALERTS_SEEN_KEY) === "1");
      } catch {
        setHidden(false);
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);

  // parcels passed in are the user's own (as owner or runner)
  const myOwned = parcels;
  const posted = myOwned.length > 0;
  const latestOwned =
    [...myOwned].sort(
      (a, b) =>
        new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime(),
    )[0] ?? null;
  const deliveredTip =
    myOwned.some(
      (p) =>
        p.status === "DELIVERED" && (p.tip_rm === 0 || p.tip_paid === true),
    );
  const isRunner = parcels.some(
    (p) => p.runner_id === userId && p.owner_id !== userId,
  );

  const rows: Row[] = [
    {
      label: "Post a request — Ali (demo runner) will pick it up",
      href: "/new",
      done: posted,
    },
    {
      label: 'Watch Ali deliver it, then tap "Mark tip paid"',
      href: latestOwned ? `/parcel/${latestOwned.id}` : "/new",
      done: deliveredTip,
    },
    {
      label: "Be a runner: accept a sample parcel on the Board",
      href: "/runner",
      done: isRunner,
    },
    {
      label: "Check your Alerts",
      href: "/notifications",
      done: alertsSeen,
    },
  ];

  const allDone = rows.every((r) => r.done);

  async function createRealAccount() {
    setLeaving(true);
    try {
      await unsubscribeForLogout();
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // demo account is disposable; continue regardless
    } finally {
      router.replace("/onboarding");
      router.refresh();
    }
  }

  if (!isDemo) return null;

  // hidden state: offer a small way to bring the card back
  if (hidden) {
    return (
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.removeItem(HIDDEN_KEY);
          } catch {
            // ignore
          }
          setHidden(false);
        }}
        className="self-end text-sm text-primary underline"
      >
        📋 Show demo guide
      </button>
    );
  }

  return (
    <div className="card-v3 relative p-4">
      {allDone ? (
        <>
          <p className="text-sm font-bold">🎉 You&apos;ve seen how it works!</p>
          <button
            type="button"
            onClick={createRealAccount}
            disabled={leaving}
            className="mt-3 min-h-[48px] w-full rounded-full bg-primary text-sm font-bold text-white disabled:opacity-60"
          >
            {leaving ? "Signing out…" : "Create my real account"}
          </button>
        </>
      ) : (
        <>
          <p className="text-sm font-bold">👋 Try these in demo mode</p>
          <ul className="mt-2 flex flex-col gap-2">
            {rows.map((r) => (
              <li key={r.href}>
                <Link
                  href={r.href}
                  className="flex min-h-[44px] items-center gap-2.5 text-sm"
                >
                  <Tick done={r.done} />
                  <span className={r.done ? "text-ink-2" : ""}>{r.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-2">
            Tip: on the parcel page, tap the WhatsApp button to see how
            you&apos;d chat with your runner.
          </p>
        </>
      )}
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.setItem(HIDDEN_KEY, "1");
          } catch {
            // ignore
          }
          setHidden(true);
        }}
        className="absolute right-3 top-3 min-h-[36px] px-2 text-xs font-semibold text-ink-3 underline"
      >
        Hide
      </button>
    </div>
  );
}
