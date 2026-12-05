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

/**
 * Build the number for a wa.me/<number> link: digits only; a leading 0 is
 * replaced with the 60 country code (0123456789 -> 60123456789).
 */
export function toWaNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.startsWith("0") ? "60" + digits.slice(1) : digits;
}
