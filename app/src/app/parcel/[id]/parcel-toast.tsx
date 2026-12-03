"use client";

import { useEffect, useState } from "react";
import { Toast } from "@/components/toast";

/** Shows a one-shot toast stored in sessionStorage (e.g. after accepting). */
export function ParcelToast() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const t = sessionStorage.getItem("toast");
    if (t) sessionStorage.removeItem("toast");
    else return;
    const id = requestAnimationFrame(() => setMessage(t));
    return () => cancelAnimationFrame(id);
  }, []);

  return <Toast message={message} />;
}
