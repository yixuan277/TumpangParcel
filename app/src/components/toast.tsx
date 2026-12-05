"use client";

import { useCallback, useEffect, useState } from "react";

/** Small teal "Saved ✓" pill, fixed above the tab bar; auto-hides after 2s. */
export function SavedToast({ message }: { message: string | null }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!message) return;
    const show = requestAnimationFrame(() => setVisible(true));
    const timer = setTimeout(() => setVisible(false), 2000);
    return () => {
      cancelAnimationFrame(show);
      clearTimeout(timer);
    };
  }, [message]);

  if (!message || !visible) return null;
  return (
    <div
      role="status"
      className="fixed bottom-[86px] left-1/2 z-50 -translate-x-1/2 rounded-full bg-teal-700 px-5 py-2.5 text-sm font-bold text-white shadow-lg"
    >
      {message}
    </div>
  );
}

/** Hook-style toast for pages that need to fire saves from many places. */
export function useSavedToast() {
  const [message, setMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setMessage(null);
    // reset on the next tick so identical messages re-trigger the animation
    requestAnimationFrame(() => setMessage(msg));
  }, []);

  return { toastMessage: message, showToast };
}

/** Generic one-shot toast kept for existing consumers (parcel page). */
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
