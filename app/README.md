# TumpangParcel @ Kolej

Mobile-first web app for university residential college (kolej) students in Malaysia.
Students are busy (or just lazy) and the Bilik Parcel has no notifications and office hours only.
TumpangParcel is a clean request board: post a pickup request with a small tip, and a blockmate
("runner") collects the parcel on your behalf and delivers it to your block.

## Stack

- Next.js (App Router, TypeScript) + Tailwind CSS, mobile-first (max-width 480px)
- Supabase: Postgres, Storage, Realtime, anonymous auth
- ILMU API (server-side only) for courier screenshot parsing
- Deployed on Vercel

## Setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — from Supabase Project Settings → API
   - `ILMU_API_KEY`, `ILMU_API_URL`, `ILMU_MODEL` — ILMU API credentials (server-side only)
3. Run the SQL in `supabase/migration.sql` in the Supabase SQL editor (see that file's header comments).
4. `npm run dev` and open http://localhost:3000

## Built with ILMUcode

This project was built with [ILMUcode](https://ilmu.ai), spec-first: PART A of `SPEC.md` is the
source of truth, and PART B was executed one build prompt at a time.
