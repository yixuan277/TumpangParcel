/**
 * Normalize a Malaysian WhatsApp number to digits only with country code, e.g. 60123456789.
 * Accepts forms like 012-345 6789, +60 12-345 6789, 60123456789.
 */
export function normalizeWhatsApp(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return null;

  let normalized: string;
  if (digits.startsWith("60") && digits.length === 11) {
    normalized = digits; // 60 + 9 digits
  } else if (digits.startsWith("0") && digits.length === 10) {
    normalized = "60" + digits.slice(1); // 0 + 9 digits
  } else {
    return null;
  }

  // Mobile prefixes after country code: 11-19 (e.g. 12, 13, 19)
  if (!/^60[1][1-9]\d{7,8}$/.test(normalized)) return null;
  return normalized;
}
