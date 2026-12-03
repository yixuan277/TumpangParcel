# TumpangParcel @ Kolej

**Live URL: https://tumpang-parcel.vercel.app**

## The problem

University residential college (kolej) students in Malaysia are busy with classes and
labs — or simply don't want to make the trip — to collect their parcels from the kolej
parcel room (Bilik Parcel). The parcel room runs on office hours only, doesn't notify
students, and doesn't publish arrival lists. People already ask blockmates in group
chats ("sape tolong ambilkan parcel?"), but those requests get buried and expose
personal details.

## The solution

A clean request board:

1. **Owner** posts a pickup request (optional AI extraction from a courier screenshot),
   picks a drop-off point and a small tip. Status: OPEN.
2. **Runner** (same kolej) accepts — atomically, first runner wins. Status: ACCEPTED.
3. The runner shows the **Wakil Ambil** authorization card to Bilik Parcel staff,
   then taps **Collected** — or **Not on shelf yet**, which returns the request to
   OPEN with a timestamped note for the owner.
4. The runner delivers to the drop-off point, uploads one photo, taps **Delivered**.
5. The owner scans the runner's **DuitNow QR** to tip; the runner taps **Tip received**.

Privacy by design: only the last 4 characters of tracking numbers are stored, phone
numbers and QR images are only visible to the owner/runner pair after an accept, and
all photos live in private storage buckets.

## Stack

- Next.js (App Router, TypeScript) + Tailwind CSS, mobile-first (max-width 480px)
- Supabase: Postgres, Storage, Realtime, anonymous auth
- ILMU API (server-side only) for courier screenshot parsing
- Deployed on Vercel

## How to test in 60 seconds

1. Sign up and choose **Demo Kolej (for judges)** as your kolej.
2. Open a second private/incognito window and sign up as another person (same demo kolej).
3. In window 1, post a pickup request (📷 optional: upload a courier screenshot to see AI prefill).
4. In window 2, open **Help collect parcels**, accept the request, then tap **Collected** at the "Bilik Parcel", upload a drop-off photo and **Mark delivered**.
5. In window 1, scan the runner's DuitNow QR shown on the parcel page (or skip paying); in window 2 tap **Tip received**.

Everything above happens inside the demo kolej, so it never affects the real stats on
the home page. Demo parcels are tagged "Demo".

<!-- Demo video: add the link here once recorded. -->

## Setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — from Supabase Project Settings → API
   - `ILMU_API_KEY`, `ILMU_API_URL`, `ILMU_MODEL` — ILMU API credentials (server-side only)
3. Run the SQL in `supabase/migration.sql` and `supabase/home-stats.sql` in the Supabase
   SQL editor, and enable anonymous sign-ins (Authentication → Sign In / Up).
4. `npm run dev` and open http://localhost:3000

## Built with ILMUcode

This project was built with [ILMUcode](https://ilmu.ai), spec-first: PART A of `SPEC.md`
is the source of truth, and PART B was executed one build prompt at a time — each step
run, tested, and committed before moving on. ILMUcode wrote the Next.js app, the Supabase
migration and RLS policies, and the ILMU-powered screenshot parser; the AI parser calls
the ILMU API (`ilmu-vision-v1.3`) from a server route so the key never reaches the browser.
