import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 30;

// Simple per-user rate limit: 20 requests per hour (in-memory; resets on cold start).
const RATE_LIMIT = 20;
const WINDOW_MS = 60 * 60 * 1000;
const hits = new Map<string, number[]>();

const COURIER_LIST = [
  "Shopee Express",
  "SPX",
  "J&T",
  "Lazada/LEX",
  "PosLaju",
  "Ninja Van",
  "DHL",
  "Other",
] as const;

type ParseResult = {
  courier: string | null;
  tracking_last4: string | null;
  recipient_name: string | null;
  size_guess: "SMALL" | "MEDIUM" | "LARGE" | null;
};

/** Map a courier string from the AI onto our list; null if no confident match. */
function mapCourier(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw
    .toLowerCase()
    .replace(/[&]/g, " and ")
    .replace(/[^a-z]/g, "");
  if (s.includes("shopee")) return "Shopee Express";
  if (s.includes("spx")) return "SPX";
  if (s.includes("jandt") || s === "jt" || s.includes("jnt")) return "J&T";
  if (s.includes("lazada") || s.includes("lex")) return "Lazada/LEX";
  if (s.includes("poslaju")) return "PosLaju";
  if (s.includes("ninja")) return "Ninja Van";
  if (s.includes("dhl")) return "DHL";
  if (s.includes("other")) return "Other";
  return null;
}

function last4(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const candidate = raw.trim().slice(-4);
  return /^[A-Za-z0-9]{4}$/.test(candidate) ? candidate : null;
}

function sizeGuess(raw: unknown): "SMALL" | "MEDIUM" | "LARGE" | null {
  if (
    raw === "SMALL" ||
    raw === "MEDIUM" ||
    raw === "LARGE"
  ) {
    return raw;
  }
  return null;
}

function stripFences(text: string): string {
  return text.replace(/```(?:json)?\s*/g, "").replace(/```/g, "").trim();
}

function buildPrompt(): string {
  return (
    'Extract from this courier delivery screenshot. Return ONLY JSON: ' +
    '{"courier": string|null, "tracking_last4": string|null, "recipient_name": string|null, "size_guess": "SMALL"|"MEDIUM"|"LARGE"|null}. ' +
    "courier must be exactly one of: Shopee Express, SPX, J&T, Lazada/LEX, PosLaju, Ninja Van, DHL, Other, or null. " +
    "Use null for anything not clearly visible. Do not guess. The text may mix Malay and English."
  );
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      return NextResponse.json(
        { ok: false, error: "Please sign in." },
        { status: 401 },
      );
    }

    const now = Date.now();
    const userHits = (hits.get(userData.user.id) ?? []).filter(
      (t) => now - t < WINDOW_MS,
    );
    if (userHits.length >= RATE_LIMIT) {
      return NextResponse.json(
        { ok: false, error: "You've tried a lot of screenshots this hour. Please fill in the form manually for now." },
        { status: 429 },
      );
    }
    userHits.push(now);
    hits.set(userData.user.id, userHits);

    const formData = await request.formData();
    const image = formData.get("image");

    if (!(image instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "No image uploaded." },
        { status: 400 },
      );
    }
    if (image.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: "Image is too large (max 5 MB)." },
        { status: 400 },
      );
    }
    if (!image.type.startsWith("image/")) {
      return NextResponse.json(
        { ok: false, error: "Please upload an image file." },
        { status: 400 },
      );
    }

    const apiKey = process.env.ILMU_API_KEY;
    const apiUrl = process.env.ILMU_API_URL;
    const model = process.env.ILMU_MODEL;
    if (!apiKey || !apiUrl || !model) {
      return NextResponse.json(
        { ok: false, error: "AI parsing is not configured. Please fill in the form manually." },
        { status: 503 },
      );
    }

    const buffer = Buffer.from(await image.arrayBuffer());
    const dataUrl = `data:${image.type};base64,${buffer.toString("base64")}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    let apiResponse: Response;
    try {
      apiResponse = await fetch(`${apiUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          max_tokens: 200,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: buildPrompt() },
                { type: "image_url", image_url: { url: dataUrl } },
              ],
            },
          ],
        }),
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timeout);
      const aborted = err instanceof Error && err.name === "AbortError";
      return NextResponse.json(
        {
          ok: false,
          error: aborted
            ? "The AI took too long. Please fill in the form manually."
            : "Couldn't read it, please fill in manually.",
        },
        { status: 502 },
      );
    }
    clearTimeout(timeout);

    if (!apiResponse.ok) {
      const body = await apiResponse.text();
      console.error("ILMU API error:", apiResponse.status, body.slice(0, 500));
      return NextResponse.json(
        { ok: false, error: "Couldn't read it, please fill in manually." },
        { status: 502 },
      );
    }

    const completion = (await apiResponse.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const rawText = completion.choices?.[0]?.message?.content ?? "";
    const cleaned = stripFences(rawText);

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      console.error("ILMU returned non-JSON:", rawText.slice(0, 500));
      return NextResponse.json(
        { ok: false, error: "Couldn't read it, please fill in manually." },
        { status: 502 },
      );
    }

    const obj = parsed as Record<string, unknown>;
    const data: ParseResult = {
      courier: mapCourier(obj.courier),
      tracking_last4: last4(obj.tracking_last4),
      recipient_name:
        typeof obj.recipient_name === "string" && obj.recipient_name.trim()
          ? obj.recipient_name.trim()
          : null,
      size_guess: sizeGuess(obj.size_guess),
    };

    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("parse-screenshot failed:", err);
    return NextResponse.json(
      { ok: false, error: "Couldn't read it, please fill in manually." },
      { status: 500 },
    );
  }
}
