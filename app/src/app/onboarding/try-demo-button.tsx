"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { ensureSession } from "@/lib/auth";
import { DEMO_KOLEJ } from "@/lib/types";

function randomDigits(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

/** One-tap demo entry: anonymous sign-in + a throwaway demo profile. */
export default function TryDemoButton() {
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startDemo() {
    setWorking(true);
    setError(null);
    try {
      // anonymous sign-in (reuses an existing session if there is one)
      await ensureSession();
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Could not start the demo.");

      await supabase.from("profiles").upsert({
        id: userData.user.id,
        name: `Demo user ${randomDigits()}`,
        kolej: DEMO_KOLEJ,
        block: "A",
        whatsapp: "0100000000",
      });

      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start the demo. Please try again.",
      );
      setWorking(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={startDemo}
        disabled={working}
        className="min-h-[52px] w-full rounded-full border-2 border-teal-700 bg-white text-base font-bold text-teal-700 disabled:opacity-60"
      >
        {working ? "Starting demo…" : "👀 Try the demo — no sign-up"}
      </button>
      <p className="text-xs text-gray-500">
        See how it works with a demo account. Nothing is real.
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

