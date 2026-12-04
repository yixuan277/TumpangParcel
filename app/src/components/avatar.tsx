"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

/** Circular avatar: the user's photo (signed URL) or a coloured initial. */
export function Avatar({
  name,
  photoPath,
  size = 72,
}: {
  name: string;
  photoPath: string | null;
  size?: number;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    (async () => {
      if (!photoPath) return;
      const supabase = createClient();
      const { data } = await supabase.storage
        .from("profile-photos")
        .createSignedUrl(photoPath, 600);
      if (!cancelled && data) setUrl(data.signedUrl);
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoPath]);

  const initial = (name || "?").trim().charAt(0).toUpperCase();
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={name}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        backgroundColor: `hsl(${hue} 45% 38%)`,
      }}
    >
      {initial}
    </span>
  );
}
