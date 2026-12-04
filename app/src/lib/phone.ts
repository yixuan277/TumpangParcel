/**
 * Validate and normalize a phone number for v2: accept any length, allow
 * digits, spaces, dashes and a leading +. Require 8-15 digits after
 * stripping those. Returns the cleaned string (digits and a leading +),
 * or null when invalid.
 */
export function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\+?[0-9\- ]+$/.test(trimmed)) return null;

  const plus = trimmed.startsWith("+") ? "+" : "";
  const digits = trimmed.replace(/[^\d]/g, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return plus + digits;
}
