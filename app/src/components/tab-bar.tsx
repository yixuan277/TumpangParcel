"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ClipboardList, Bell, User, Plus } from "lucide-react";

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/runner", label: "Board", icon: ClipboardList },
  // centre + button handled separately
  { href: "/notifications", label: "Alerts", icon: Bell },
  { href: "/profile", label: "Profile", icon: User },
] as const;

function UnreadBadge() {
  // reuse a tiny inline poll (same source as the header bell)
  const [count, setCount] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const { ensureSession } = await import("@/lib/auth");
        await ensureSession();
        const { createClient } = await import("@/lib/supabase/browser");
        const supabase = createClient();
        const { count: c } = await supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .is("read_at", null);
        if (!cancelled) setCount(c ?? 0);
      } catch {
        // silent
      }
    };
    poll();
    const t = setInterval(poll, 15000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, []);
  if (count === 0) return null;
  return (
    <span className="absolute right-2 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-strong px-1 text-[9px] font-bold text-white">
      {count > 9 ? "9+" : count}
    </span>
  );
}

function TabBarInner() {
  const pathname = usePathname();

  return (
    <nav
      className="safe-bottom fixed bottom-4 left-1/2 z-40 flex h-[66px] w-[calc(100%-32px)] max-w-[448px] -translate-x-1/2 items-center justify-around rounded-3xl bg-white px-1.5 shadow-[0_8px_30px_rgba(15,42,42,0.12)]"
      aria-label="Main navigation"
    >
      {TABS.slice(0, 2).map((tab) => (
        <TabLink key={tab.href} {...tab} active={pathname === tab.href} />
      ))}

      <Link
        href="/new"
        aria-label="New request"
        className="-mt-[30px] flex h-[54px] w-[54px] items-center justify-center rounded-[18px] bg-gradient-to-br from-[#0F766E] to-[#0D9488] text-white shadow-[0_10px_20px_rgba(15,118,110,0.35)]"
      >
        <Plus size={26} strokeWidth={2.4} aria-hidden />
      </Link>

      {TABS.slice(2).map((tab) => (
        <TabLink key={tab.href} {...tab} active={pathname === tab.href} showBadge={tab.href === "/notifications"}>
          {tab.href === "/notifications" && <UnreadBadge />}
        </TabLink>
      ))}
    </nav>
  );
}

function TabLink({
  href,
  label,
  icon: Icon,
  active,
  showBadge,
  children,
}: {
  href: string;
  label: string;
  icon: typeof Home;
  active: boolean;
  showBadge?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`relative flex w-[56px] flex-col items-center gap-[3px] text-[10px] ${
        active ? "font-bold text-primary" : "text-ink-3"
      }`}
    >
      <Icon size={22} strokeWidth={1.8} aria-hidden />
      {showBadge && children}
      {label}
    </Link>
  );
}

/** Fixed bottom tab bar for the four main pages. Rendered by each page. */
export function TabBar() {
  return (
    <Suspense fallback={null}>
      <TabBarInner />
    </Suspense>
  );
}
