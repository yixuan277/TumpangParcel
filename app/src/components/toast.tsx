"use client";

import { useEffect, useState } from "react";

/** One-shot success toast. Auto-dismisses after 3.5s. */
export function Toast({ message }: { message: string | null }) {
  const [visible, setVisible] = useState(Boolean(message));

  useEffect(() => {
    if (!message) return;
    const show = requestAnimationFrame(() => setVisible(true));
    const t = setTimeout(() => setVisible(false), 3600);
    return () => {
      cancelAnimationFrame(show);
      clearTimeout(t);
    };
  }, [message]);

  if (!message || !visible) return null;
  return (
    <div
      role="status"
      className="fixed bottom-24 left-1/2 z-50 w-[90%] max-w-[440px] -translate-x-1/2 rounded-2xl bg-ink px-4 py-3 text-center text-sm font-semibold text-white shadow-lg"
    >
      {message}
    </div>
  );
}
