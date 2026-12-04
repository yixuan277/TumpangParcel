export function formatTime(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Tips: whole amounts as "RM2", fractional as "RM1.50"; 0 handled by callers. */
export function formatTip(value: number | string): string {
  const n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) return "RM0";
  // guard float noise (e.g. 1.5000000001) by rounding to 2dp first
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded)
    ? `RM${rounded}`
    : `RM${rounded.toFixed(2)}`;
}
