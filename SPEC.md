# TumpangParcel @ Kolej — Build Spec (v2)

> HOW TO USE: Paste PART A (the spec) as the first message in ILMUcode, and tell it:
> "This is the source of truth. Remember it. I will send build steps one at a time. Do only the step I send."
> Then paste the prompts in PART B one at a time. Test each on a phone-sized screen before sending the next.
> If the AI wants to add features not in this spec, say no.

---

# PART A — SPEC (source of truth)

## 1. What we are building
A mobile-first web app for university residential college (kolej) students in Malaysia.

Problem: students are busy with classes and labs, or simply do not want to make the trip, to collect their parcels from the kolej parcel room (Bilik Parcel). The parcel room also runs on office hours only, and does not notify students or publish arrival lists. People already ask blockmates in group chats ("sape tolong ambilkan parcel?"), but those requests get buried and expose personal details.

Solution: a clean request board. A student posts a pickup request with a small tip. A blockmate (runner) accepts it, collects the parcel at Bilik Parcel on the student's behalf, delivers it to their block, and gets tipped through their own DuitNow QR.

Core loop (the ONLY thing that must work perfectly):
1. Owner A creates a pickup request (screenshot -> AI extracts details -> A confirms/edits), picks a drop-off point and a tip. Status OPEN.
2. Runner B (same kolej) opens the board and accepts a request (atomic; first runner wins). Status ACCEPTED.
3. B goes to Bilik Parcel and shows the Wakil Ambil authorization note on their phone to staff.
   - If the parcel is on the shelf: B taps "Collected". Status COLLECTED.
   - If it is not there yet: B taps "Not on shelf yet". The request returns to OPEN with a timestamped note, and A sees it. (This protects runners from wasted trips and tells owners why it is delayed.)
4. B delivers to the drop-off point, uploads one drop-off photo, taps "Delivered". Status DELIVERED.
5. A sees the photo, pays the tip by scanning B's DuitNow QR shown on the parcel page, and B taps "Tip received".

## 2. Tech stack
- Next.js (App Router, TypeScript) + Tailwind CSS. Mobile-first, max content width ~480px, large tap targets (min 44px).
- Supabase: Postgres, Storage, Realtime, anonymous auth.
- AI: ILMU API (server-side only, via a Next.js route handler; API key in env var, never sent to the browser).
- Deploy: Vercel from a public GitHub repo.
- Env vars (document in `.env.example`, never commit real values):
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ILMU_API_KEY`, `ILMU_API_URL`, `ILMU_MODEL`.
- Build rule (learned from a dry run): in Next.js, a client component that uses `usePathname()` or `useSearchParams()` inside the root layout makes the production build FAIL on dynamic routes like `/parcel/[id]` unless it is wrapped in `<Suspense>`. Wrap such components in `<Suspense fallback={null}>`. Run `npm run build` and fix every error before each commit, because Vercel runs the same build.
- If ILMUcode cannot use any of this stack, say so and propose the closest equivalent. Do not silently change it.

## 3. Auth (zero friction)
- Supabase anonymous sign-in (enable it in the project). No email, no password.
- First visit: onboarding form that creates a `profiles` row: name, kolej, block, WhatsApp number.
- Session persists on the device. No other login.

## 4. Data model (Postgres)

### profiles
- id uuid PK = auth.users.id
- name text not null
- kolej text not null            (dropdown: "Kolej 10", "Other")
- block text not null            (e.g. "Blok A")
- whatsapp text not null         (digits only with country code, e.g. 60123456789)
- duitnow_qr_path text null      (Storage path of the runner's DuitNow QR image)
- created_at timestamptz default now()

### parcels
- id uuid PK default gen_random_uuid()
- owner_id uuid not null -> profiles.id
- runner_id uuid null -> profiles.id
- kolej text not null            (copied from owner at creation; scopes visibility)
- recipient_name text not null   (name printed on parcel label, so the runner can find it on the shelf)
- courier text not null          (Shopee Express, SPX, J&T, Lazada/LEX, PosLaju, Ninja Van, DHL, Other)
- tracking_last4 text not null   (ONLY the last 4 characters. Never store the full tracking number.)
- size text not null             (SMALL | MEDIUM | LARGE)
- dropoff_location text not null (e.g. "Blok A lobby", "Level 3 door")
- tip_rm integer not null default 0   (allowed: 0, 1, 2, 3)
- status text not null default 'OPEN' (OPEN | ACCEPTED | COLLECTED | DELIVERED | CANCELLED)
- tip_paid boolean not null default false
- last_not_found_at timestamptz null  (set when a runner reports "Not on shelf yet")
- is_demo boolean not null default false
- dropoff_photo_path text null
- created_at, accepted_at, collected_at, delivered_at timestamptz

No other tables. Do not add tables unless asked.

### Status rules
- OPEN -> ACCEPTED (runner, not the owner, same kolej, atomic)
- ACCEPTED -> COLLECTED (that runner only)
- ACCEPTED -> OPEN via "Not on shelf yet" (that runner only; clears runner_id, sets last_not_found_at)
- ACCEPTED -> OPEN via "Release" (that runner only; clears runner_id)
- ACCEPTED -> OPEN via "Re-open request" (owner only, only before COLLECTED; clears runner_id). This stops an owner being stuck if a runner accepts and disappears.
- COLLECTED -> DELIVERED (that runner only; requires drop-off photo)
- OPEN -> CANCELLED (owner only)
- After DELIVERED, runner can set tip_paid = true. Nothing else.

### Atomic accept (important)
Implement as a single SQL function / RPC:
`update parcels set status='ACCEPTED', runner_id=auth.uid(), accepted_at=now() where id=$1 and status='OPEN' and owner_id<>auth.uid() and kolej=(select kolej from profiles where id=auth.uid()) returning *;`
If zero rows are returned, show "Someone already accepted this" and refresh the list.

### Row Level Security (turn RLS on for all tables)
- profiles: user can read/update own row. A user can read another profile's `name`, `whatsapp`, and `duitnow_qr_path` ONLY if they are the owner/runner pair on a non-OPEN parcel (expose via a SECURITY DEFINER function or the parcel detail query; never make whatsapp publicly readable).
- parcels: any signed-in user can read OPEN parcels where kolej matches their own. Owner and runner can read their own parcels at any status. Owner can insert (owner_id = auth.uid()). Updates only through the rules above.
- Storage bucket `dropoff-photos`: PRIVATE. Only the runner can upload to `{parcel_id}/{filename}`. Owner and runner read via signed URLs.
- Storage bucket `duitnow-qr`: PRIVATE. Owner uploads to `{user_id}/qr`. Readable (signed URL) by the owner themself and by the owner of a parcel that this user has accepted.

## 5. Pages and exact behavior

### / (Home)
- App name + tagline: "Lazy to collect your parcel? Tumpang a blockmate."
- Judge demo banner (dismissible): "Judge? Tap 'Try demo' to see the full flow with sample data." Button "Try demo" calls the demo seeding function (section 7).
- Two big buttons: "Request a pickup" -> /new ; "Help collect parcels" -> /runner
- Stats strip (REAL data only, `is_demo = false`): parcels delivered, requests waiting (OPEN), runners who delivered at least one.
- "My parcels" list (as owner or runner), newest first, each with a status badge, linking to /parcel/[id].
- If no profile yet, redirect to /onboarding.

### /onboarding
Form: name, kolej, block, WhatsApp number (validate Malaysian format, normalize to 60xxxxxxxxx). Save to profiles, redirect to /.

### /profile
Shows my details. Lets me upload a DuitNow QR image (client-compressed, to the `duitnow-qr` bucket) with copy: "Add your DuitNow QR so people can tip you." Optional but runners are prompted to add it before accepting their first request.

### /new (Request a pickup)
1. Upload area: "Upload your Shopee/SPX/Lazada 'Delivered' screenshot (optional)". On upload, POST to `/api/parse-screenshot`, show a loading state, then PREFILL the form. The user can always edit. If parsing fails, show "Couldn't read it, please fill in manually" and keep the form working. The app must be fully usable without AI.
2. Form fields: recipient_name, courier (select), tracking_last4 (4 chars), size (3 big buttons), dropoff_location (text with suggestions: "Blok X lobby"), tip (4 pills: Free / RM1 / RM2 / RM3 with helper text "A tip gets your parcel picked up faster").
3. Privacy note: "We only store the last 4 digits of your tracking number."
3b. A required checkbox above the submit button: "I authorize the blockmate who accepts to collect this parcel for me." The form cannot be submitted without it. This is what the Wakil Ambil card is based on.
4. Submit creates an OPEN parcel and redirects to /parcel/[id].

### /runner (Help collect parcels)
- Header: count of OPEN requests in my kolej (excluding mine).
- List of OPEN requests, newest first. Each card: recipient_name (large), courier, "...{tracking_last4}", size badge, drop-off block, tip (highlighted, e.g. "RM2"), and "Not found earlier" tag if last_not_found_at is set. Hide phone numbers.
- Filter chips: size, tip. Search box by recipient name.
- Big "Accept pickup" button (atomic accept). If I have no DuitNow QR, show a soft nudge linking to /profile (do not block).
- Realtime updates (fall back to 10s polling).
- Section "My active pickups" at top linking to /parcel/[id].

### /parcel/[id] (shared detail page; adapts to who is viewing)
Always show: status stepper (Requested -> Accepted -> Collected -> Delivered), parcel details, timestamps, and the last "Not on shelf yet" note if any.

If viewer = OWNER:
- OPEN: "Waiting for a blockmate." Button "Cancel request". If last_not_found_at is set: "A runner checked at {time}, your parcel wasn't on the shelf yet. Still open for others."
- ACCEPTED / COLLECTED: "{runner name} is on it" + button "Message {runner name} on WhatsApp". In ACCEPTED only, also a secondary button "Runner not responding? Re-open request".
- DELIVERED: show the drop-off photo (signed URL), the runner's DuitNow QR (signed URL) and the tip amount: "Please tip RM{n} to {runner name}". Shows "Tip received" once tip_paid is true.

If viewer = RUNNER:
- ACCEPTED: "Wakil Ambil" card, big and readable on a phone held out to staff: "{owner name} authorizes {runner name} to collect parcel ...{last4} ({courier}), name on label: {recipient_name}, authorized at {accepted_at}". Small disclaimer: "Peer authorization note, not an official kolej document. Staff may ask for more proof." Buttons: "Collected" , "Not on shelf yet", "Release", and "Message {owner name} on WhatsApp" (wa.me prefilled: "Hi {owner}, I'm collecting your parcel ({courier} ...{last4}) from Bilik Parcel.").
- COLLECTED: drop-off photo upload (`<input type=file accept="image/*" capture="environment">`, compressed client-side to max ~1280px). "Mark delivered" enabled only after the upload succeeds. Prefilled WhatsApp: "I'm at {dropoff_location} with your parcel."
- DELIVERED: button "Tip received" (sets tip_paid) if tip_rm > 0.

### Shared UI rules
- Every screen works at 375px width. No bottom nav; simple top back link.
- Every async action shows a loading state and a clear error message. No silent failures.
- /parcel/[id] must also update live (Supabase Realtime, or 5-second polling as a fallback). Otherwise the owner never sees that a runner accepted, collected or delivered unless they refresh.
- Plain English UI with light Malay touches ("Tumpang", "Bilik Parcel", "Wakil Ambil"). Keep copy short.
- One accent colour, neutral background, high contrast.

## 6. AI parsing endpoint
`POST /api/parse-screenshot` (server-side route handler)
- Input: multipart form with one image (max 5 MB; reject others).
- ILMU API facts (from docs.ilmu.ai): OpenAI-compatible. Base URL `https://api.ilmu.ai/v1`, endpoint `POST /v1/chat/completions`, header `Authorization: Bearer $ILMU_API_KEY` (key starts with `sk-`). Use model `ilmu-mini-v3.3` (image input supported, cheap). If it reads screenshots badly, try `ilmu-vision-v1.3` (OCR/vision model). Put the model name in the `ILMU_MODEL` env var so it can be swapped without code changes.
- TESTED AND CONFIRMED (Dec 3): the standard OpenAI image format works on both models. `ilmu-vision-v1.3` is the better default (about 0.6 s, returns bare JSON); `ilmu-mini-v3.3` takes about 4 s and wraps its JSON in ```json fences, so always strip fences before parsing. Default `ILMU_MODEL=ilmu-vision-v1.3`. Cost is roughly 1,400 tokens (about RM0.002) per screenshot.
- Original note: the docs do not show the image request format. Try the standard OpenAI format first: a user message whose `content` is an array with a `{"type":"text"}` part and a `{"type":"image_url","image_url":{"url":"data:image/jpeg;base64,..."}}` part. If the API returns a 400 error, show me the exact error body and we adjust.
- Request JSON-only output in the prompt text (do not rely on a `response_format` parameter unless it works). Strip any ```json fences before parsing.
- Calls the ILMU API with the image and this instruction:
  "Extract from this courier delivery screenshot. Return ONLY JSON: {\"courier\": string|null, \"tracking_last4\": string|null, \"recipient_name\": string|null, \"size_guess\": \"SMALL\"|\"MEDIUM\"|\"LARGE\"|null}. Use null for anything not clearly visible. Do not guess. The text may mix Malay and English."
- Parse and validate the JSON server-side. Map courier to our list. Keep only the last 4 characters of any tracking number.
- Return `{ ok: true, data }` or `{ ok: false, error }`. Never throw an unhandled error.
- Do not store the screenshot. Process in memory and discard.
- If the ILMU API does not support image input, tell me BEFORE building, and propose: user pastes the delivery text instead; the same endpoint parses that text.
- 10-second timeout.

## 7. Demo mode (for judges)
- "Try demo" server action: ensure the user has a profile (auto-create "Demo Student", "Kolej 10", "Blok A", fake WhatsApp 60000000000), then insert 4 sample OPEN parcels from fake owners with `is_demo = true`, with a mix of sizes and tips.
- "Load sample screenshot" button on /new uploads a bundled mock image from /public/sample/ through the real parser.
- Demo parcels show a small "DEMO" tag and are excluded from Home stats.
- Never show demo data as real usage.

## 8. Explicitly OUT of scope (do not build)
Telegram bot, in-app chat, payment APIs or DuitNow integration (we only show the runner's QR image), push notifications, email login, admin panel, ratings, map, watchlist before delivery, leaderboard, pickup photo step, any extra tables.

## 9. Definition of done
- On the deployed Vercel URL, two users on phones can: onboard -> create a request -> the other accepts -> Wakil Ambil card -> Collected (and the "Not on shelf yet" path works) -> photo -> Delivered -> tip via QR -> Tip received. No errors.
- Works with AI turned off (manual form).
- `npm run build` passes with zero errors.
- Acceptance checklist (a dry run of this spec passed all of these; the real app must too). Test with two phones or a normal + incognito window:
  1. First visit redirects to onboarding; empty form and a bad phone number show clear errors.
  2. Owner posts a request; the form refuses a missing drop-off and an unticked authorization box.
  3. Owner does NOT see their own request on the runner board.
  4. Runner sees the request with name, courier, last 4, size, drop-off and tip, and NO phone number.
  5. Runner taps Accept; a second runner can no longer see or accept it.
  6. Runner sees the Wakil Ambil card with both names and the disclaimer.
  7. "Not on shelf yet" returns it to Open; the owner sees the note; the board shows "Not found earlier".
  8. Accept again, then Collected; "Mark delivered" stays disabled until a photo is uploaded.
  9. Owner sees the drop-off photo and "Please tip RM{n} to {runner}" with the runner's QR.
  10. Runner taps "Tip received"; home stats count it. Demo data never changes the stats.
  11. "Re-open request" works for the owner while ACCEPTED.
  12. No horizontal scrolling at 375px on every page.
  13. Owner's page updates by itself when the runner accepts (no refresh).
- No secrets in the repo. `.env.example` present. README explains the problem, live URL, setup, and how ILMUcode was used.

---

## 10. Visual design and UX (apply this on top of sections 5 to 9; do not add features)

Goal: it should feel like a friendly campus app, not a default template. It will be filmed for the demo video, so the key moments must look good on a phone.

### Look
- Colours: background warm off-white `#FAF7F2`; text `#1F2937`; primary deep teal `#0F766E` (main buttons, links, active step); money/tips amber `#F59E0B` on a light amber background; success green `#16A34A`; danger red `#DC2626`. Do not use the default indigo.
- Font: Plus Jakarta Sans (via next/font), body 16px minimum (inputs at least 16px so iOS does not zoom), headings bold.
- Shape: rounded corners (16px cards, full-round pills), soft shadows instead of hard borders, generous spacing.
- Icons: use a simple icon set (lucide-react) and emoji sparingly for friendliness (📦 parcel, 🏃 runner). Never show status by colour alone: always icon + word.
- A small logo: a parcel box with a hand/arrow, in the header next to the name.

### Home
- Short hero: "Lazy to collect your parcel? Tumpang a blockmate." Two large cards (not plain buttons): "📦 Request a pickup — post it, a blockmate collects it" and "🏃 Help collect parcels — earn tips, save someone a trip".
- Stats as three friendly chips. If all numbers are 0, show "Be the first!" instead of three zeros.

### New request
- Group fields into short cards: 1) Screenshot, 2) Parcel details, 3) Drop-off and tip.
- Fields filled in by the AI get a subtle teal highlight and the note "Filled by AI — please check". Show a thumbnail of the uploaded screenshot.
- Above the submit button, show a live preview card of exactly how runners will see the request.
- Tip pills show a hint under the selected one (e.g. "Most runners take RM2 and above first").

### Runner board
- Sort by highest tip, then oldest first. Each card shows: name (large), size as an icon (small, medium, large box), courier and last 4, drop-off block, tip as a prominent amber pill, and "waiting 25 min".
- Tapping "Accept pickup" opens a bottom sheet: "You'll collect {name}'s parcel from Bilik Parcel and deliver it to {drop-off}." with Confirm and Cancel. This prevents accidental accepts.
- Empty state: a friendly message with an icon ("No parcels waiting. Check back after lunch!"), not a blank list.
- Skeleton placeholders while loading.

### Parcel page
- A "Next step" banner at the top that says exactly what to do now (e.g. "Next: show the Wakil Ambil card to staff").
- Status stepper with icons and the timestamp under each completed step.
- One primary action per state, placed in a sticky bar at the bottom of the screen (thumb zone). Secondary actions (Release, Not on shelf yet) sit above it as lighter buttons.
- A disabled button always explains why in small text underneath (e.g. "Upload a photo to continue").
- Wakil Ambil card: add a "Show to staff" button that opens it full screen with big text, high contrast, a live clock (proves it is current) and keeps the screen awake. This is the key screen for the demo video.
- Delivered, owner view: show the tip card FIRST (amount, runner's QR, "Save QR" button), with the drop-off photo as a small tappable thumbnail below. Show a short "Delivered! 🎉" confirmation.

### Feedback and microcopy
- Use toasts for success ("Accepted! Head to Bilik Parcel") and clear inline errors. Optimistic UI where safe.
- Friendly short copy with light Malay: "Tumpang", "Bilik Parcel", "Wakil Ambil", "Belanja air" for a free tip. No technical wording in errors.

### Known pitfalls (found in a dry run)
- A native `<input type="file">` is wider than a 375px card and causes sideways scrolling. Hide the input (`className="hidden"`) and wrap it in a styled `<label>` button instead.
- The sticky bottom bar covers content unless the page has enough bottom padding (about 112px) on any page that shows it.

### Accessibility and PWA
- Contrast at least 4.5:1, tap targets at least 44px, visible focus rings.
- Add a web app manifest, an app icon and a theme colour so it can be added to the home screen.

---

# PART B — BUILD PROMPTS (send one at a time)

For each prompt: send it, test it, commit to GitHub, then send the next.

## Prompt 1 — Project setup
"Set up the project exactly per the spec: Next.js App Router with TypeScript and Tailwind, mobile-first layout (max-width 480px centered), Supabase client helpers (browser and server), a `.env.example` listing all env vars from the spec, and a README skeleton. Add a simple home page placeholder. Run `npm run build` and make sure it passes (see the Build rule in section 2). Do not build any features yet. Tell me which env vars I must fill in and how to run it locally."
Test: app runs, page shows at phone width. Commit.

## Prompt 2 — Database, RLS, storage
"Write one SQL migration for `profiles` and `parcels` exactly as defined in section 4, with indexes on parcels(kolej, status) and parcels(owner_id), the atomic accept function, row level security policies as specified, and the two private storage buckets `dropoff-photos` and `duitnow-qr` with the specified policies. Give me the SQL to paste into the Supabase SQL editor and list any dashboard settings I must toggle (e.g. enable anonymous sign-ins). Do not touch the UI."
Test: run the SQL, confirm tables exist and anonymous sign-ins are on. Commit.

## Prompt 3 — Auth and onboarding
"Implement anonymous sign-in on first visit, the /onboarding page with validation (Malaysian WhatsApp normalization to 60xxxxxxxxx), saving to `profiles`, and redirect logic: no profile -> /onboarding, otherwise /. Show the user's name on Home."
Test: onboarding on a phone; reload keeps the session. Commit.

## Prompt 4 — Create request (manual first)
"Build /new with the manual form only (no AI yet): recipient_name, courier select, tracking_last4, size buttons, dropoff_location, tip pills (Free/RM1/RM2/RM3), privacy note. Validate inputs. On submit insert an OPEN parcel (kolej copied from my profile) and redirect to /parcel/[id]. Build /parcel/[id] for the OWNER view in the OPEN state with the status stepper and Cancel button. Add the 'My parcels' list to Home."
Test: create, view and cancel a request. Commit.

## Prompt 5 — Runner board and accept
"Build /runner per spec: OPEN requests in my kolej excluding mine, size filter chips, name search, highlighted tip, Realtime updates (fall back to 10s polling), and the 'Accept pickup' button using the atomic accept function with 'Someone already accepted this' handling. Show 'My active pickups' on top. Extend /parcel/[id] for the ACCEPTED state for both OWNER and RUNNER: the Wakil Ambil card with disclaimer, WhatsApp deep links with prefilled text, and the Release button. No collect or photo steps yet."
Test with two profiles (use an incognito window as the second user): accept, race on one request, release. Commit.

## Prompt 6 — Collect, not-found, deliver
"Add the rest of the runner flow on /parcel/[id]: 'Collected' (ACCEPTED -> COLLECTED), 'Not on shelf yet' (back to OPEN, clear runner, set last_not_found_at, and show the note to the owner and a 'Not found earlier' tag on the runner board), drop-off photo upload for COLLECTED (file input with capture=environment, client-side compression to max 1280px, upload to the private bucket at `{parcel_id}/{filename}`), and 'Mark delivered' enabled only after the upload succeeds. OWNER sees the photo via a signed URL. Add loading and error states everywhere."
Test the full loop with two users on real phones, including the not-found path. Commit.

## Prompt 7 — DuitNow QR and tip settlement
"Add /profile with DuitNow QR upload to the private `duitnow-qr` bucket (compressed client-side). On /parcel/[id] in the DELIVERED state, show the OWNER the runner's QR (signed URL) and 'Please tip RM{n} to {runner}'; show the RUNNER a 'Tip received' button that sets tip_paid. Add the soft nudge on /runner when the runner has no QR. No payment API."
Test: runner uploads QR, owner sees it after delivery. Commit.

## Prompt 8 — AI screenshot parsing
"Implement `/api/parse-screenshot` per section 6 using the ILMU API (I will provide the endpoint, model name and key via env vars; ask me for the exact request format if you don't know it). On /new add the upload area that calls it and prefills the form, with loading state and a graceful manual fallback on any error. Do not store the screenshot. If ILMU does not accept images, stop and propose the text-paste alternative from section 6."
Test with 5 to 10 real screenshots (Shopee, SPX, Lazada). Note which fields fail. Commit.

## Prompt 9 — Judge demo mode and stats
"Implement section 7: the 'Try demo' server action, demo parcels flagged is_demo with a DEMO tag on the runner board, the 'Load sample screenshot' button on /new using a bundled image at /public/sample/, and the Home stats strip counting real data only (is_demo = false). Add the dismissible judge banner on Home."
Test: fresh incognito window, one tap to a working demo. Commit.

## Prompt 10 — Polish and hardening
"Review the whole app against section 9 Definition of Done. Fix: any screen that breaks at 375px width, missing loading/error states, any place a phone number or QR could leak before an accept, any secret in the repo. Add the finished README (problem, live URL placeholder, setup steps, env vars, a short 'Built with ILMUcode' section). Do not add new features."
Test everything on two real phones on the deployed URL. Commit and tag the release.

## Prompt 10b — Design pass (after the app works end to end)
"Apply section 10 (Visual design and UX) to every screen: the colour palette, font, rounded cards, icons, the home cards, the live preview card on /new, runner board sorting and waiting time, the Accept confirmation bottom sheet, empty and loading states, the Next-step banner, the sticky bottom action bar, the full-screen Wakil Ambil mode, the tip card shown first on delivery, toasts, and the PWA manifest. Do not change any data model, status rule or feature. Run `npm run build` and check every page at 375px width."
Test: film a 30-second screen recording of the full flow and watch it as a judge would.
