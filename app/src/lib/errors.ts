/**
 * Supabase errors are plain objects ({ message: string }), not Error
 * instances, so instanceof checks hide the real reason. Returns
 * err.message when err is an object with a string message, else fallback.
 */
export function errorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err) {
    const message = (err as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
