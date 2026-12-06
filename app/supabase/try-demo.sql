-- ============================================================
-- TumpangParcel — one-tap "Try the demo" with a demo runner bot
-- Paste this whole file into the Supabase SQL editor and run it.
-- Idempotent: safe to run twice (create-or-replace, guarded seed).
-- Run AFTER migration.sql, v2.sql, demo-fixes.sql (needs profiles,
-- parcels, refill_demo_parcels and the notify trigger).
--
-- NOTE: the bot seed (section 2) expects at least one profile with
-- kolej = 'Demo Kolej' to exist. If demo_config ends up empty, create
-- one demo account through the app first and re-run this file.
-- ============================================================

-- ---------- 1) demo_config (server-only; RLS on, no policies) ----------
create table if not exists public.demo_config (
  id int primary key default 1 check (id = 1),
  bot_id uuid references public.profiles(id)
);

alter table public.demo_config enable row level security;

-- No policies and no grants: only SECURITY DEFINER functions read it.

-- ---------- 2) Seed the bot ----------
-- If demo_config is empty, use the OLDEST profile with kolej = 'Demo Kolej'
-- as the bot and rename it. If NO such profile exists, create one demo
-- account through the app first and re-run this file.
do $$
declare
  v_bot uuid;
begin
  select bot_id into v_bot from public.demo_config where id = 1;
  if v_bot is not null then
    return; -- already seeded
  end if;

  select id into v_bot
  from public.profiles
  where kolej = 'Demo Kolej'
  order by created_at asc, id asc
  limit 1;

  if v_bot is null then
    raise notice 'No Demo Kolej profile found. Create one demo account in the app, then re-run this file.';
    return;
  end if;

  insert into public.demo_config (id, bot_id) values (1, v_bot)
  on conflict (id) do nothing;

  update public.profiles
  set name = 'Ali (demo runner)',
      whatsapp = '0100000000'
  where id = v_bot;
end;
$$;

-- ---------- 3) refill_demo_parcels: bot from demo_config ----------
create or replace function public.refill_demo_parcels()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me_kolej text;
  v_bot uuid;
  v_count integer;
begin
  select kolej into v_me_kolej from profiles where id = auth.uid();
  if v_me_kolej is null or v_me_kolej <> 'Demo Kolej' then
    return;
  end if;

  -- the demo bot owns the sample parcels
  select bot_id into v_bot from demo_config where id = 1;
  if v_bot is null then
    return;
  end if;

  select count(*) into v_count
  from parcels
  where kolej = 'Demo Kolej'
    and owner_id = v_bot
    and status = 'OPEN';

  if v_count >= 4 then
    return;
  end if;

  -- fixed sample list; skip names that already have an OPEN parcel from v_bot
  if v_count < 4 and not exists (
    select 1 from parcels
    where kolej = 'Demo Kolej' and owner_id = v_bot
      and status = 'OPEN' and recipient_name = 'Aina Sofea'
  ) then
    insert into parcels (owner_id, kolej, recipient_name, courier, tracking_last4,
                         size, dropoff_location, tip_rm, status, is_demo)
    values (v_bot, 'Demo Kolej', 'Aina Sofea', 'Shopee Express', '8K2M',
            'MEDIUM', 'Blok A lobby', 2, 'OPEN', true);
    v_count := v_count + 1;
  end if;

  if v_count < 4 and not exists (
    select 1 from parcels
    where kolej = 'Demo Kolej' and owner_id = v_bot
      and status = 'OPEN' and recipient_name = 'Hakim Rosli'
  ) then
    insert into parcels (owner_id, kolej, recipient_name, courier, tracking_last4,
                         size, dropoff_location, tip_rm, status, is_demo)
    values (v_bot, 'Demo Kolej', 'Hakim Rosli', 'J&T', '4F7Q',
            'SMALL', 'Blok C, level 2', 1, 'OPEN', true);
    v_count := v_count + 1;
  end if;

  if v_count < 4 and not exists (
    select 1 from parcels
    where kolej = 'Demo Kolej' and owner_id = v_bot
      and status = 'OPEN' and recipient_name = 'Mei Ling'
  ) then
    insert into parcels (owner_id, kolej, recipient_name, courier, tracking_last4,
                         size, dropoff_location, tip_rm, status, is_demo)
    values (v_bot, 'Demo Kolej', 'Mei Ling', 'Lazada/LEX', '2B9X',
            'LARGE', 'Blok B lobby', 3, 'OPEN', true);
    v_count := v_count + 1;
  end if;

  if v_count < 4 and not exists (
    select 1 from parcels
    where kolej = 'Demo Kolej' and owner_id = v_bot
      and status = 'OPEN' and recipient_name = 'Priya Nair'
  ) then
    insert into parcels (owner_id, kolej, recipient_name, courier, tracking_last4,
                         size, dropoff_location, tip_rm, status, is_demo)
    values (v_bot, 'Demo Kolej', 'Priya Nair', 'PosLaju', '6T1W',
            'SMALL', 'Blok D lobby', 1.5, 'OPEN', true);
    v_count := v_count + 1;
  end if;
end;
$$;

-- ---------- 4) demo_bot_step: the fake runner advances the parcel ----------
-- Only the parcel's OWNER can drive it; only for demo parcels; never for
-- the bot itself. Updates fire the existing notify trigger so the owner
-- gets alerts + push.
create or replace function public.demo_bot_step(p_parcel_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
  v_kolej text;
  v_status text;
  v_runner_id uuid;
  v_accepted_at timestamptz;
  v_collected_at timestamptz;
  v_bot uuid;
begin
  select owner_id, kolej, status, runner_id, accepted_at, collected_at
  into v_owner_id, v_kolej, v_status, v_runner_id, v_accepted_at, v_collected_at
  from parcels
  where id = p_parcel_id;

  if not found then
    return null;
  end if;

  -- guards: caller must be the owner; parcel must be a demo parcel;
  -- bot must be configured and must not be the caller.
  if v_owner_id is distinct from auth.uid() then
    return null;
  end if;
  if v_kolej is null or v_kolej <> 'Demo Kolej' then
    return null;
  end if;

  select bot_id into v_bot from demo_config where id = 1;
  if v_bot is null or v_bot = auth.uid() then
    return null;
  end if;

  if v_status = 'OPEN' and v_accepted_at is null and v_collected_at is null then
    -- find created_at
    if (select created_at from parcels where id = p_parcel_id)
        <= now() - interval '8 seconds' then
      update parcels
      set status = 'ACCEPTED', runner_id = v_bot, accepted_at = now()
      where id = p_parcel_id and status = 'OPEN';
      -- the notify trigger skips the caller (= owner), so alert the owner here
      if found then  -- only alert if the update really happened
        insert into notifications (user_id, parcel_id, kind, message)
        values (v_owner_id, p_parcel_id, 'ACCEPTED',
                (select name from profiles where id = v_bot) || ' accepted your pickup request');
      end if;
      return 'ACCEPTED';
    end if;
    return 'OPEN';

  elsif v_status = 'ACCEPTED' and v_runner_id = v_bot
        and v_accepted_at <= now() - interval '15 seconds' then
    update parcels
    set status = 'COLLECTED', collected_at = now()
    where id = p_parcel_id and status = 'ACCEPTED' and runner_id = v_bot;
    if found then  -- only alert if the update really happened
      insert into notifications (user_id, parcel_id, kind, message)
      values (v_owner_id, p_parcel_id, 'COLLECTED',
              (select name from profiles where id = v_bot) || ' collected your parcel');
    end if;
    return 'COLLECTED';

  elsif v_status = 'COLLECTED' and v_runner_id = v_bot
        and v_collected_at <= now() - interval '15 seconds' then
    update parcels
    set status = 'DELIVERED', delivered_at = now(),
        dropoff_photo_path = 'demo:sample'
    where id = p_parcel_id and status = 'COLLECTED' and runner_id = v_bot;
    if found then  -- only alert if the update really happened
      insert into notifications (user_id, parcel_id, kind, message)
      values (v_owner_id, p_parcel_id, 'DELIVERED', 'Your parcel was delivered, please tip');
    end if;
    return 'DELIVERED';
  end if;

  return v_status;
end;
$$;

revoke all on function public.demo_bot_step(uuid) from public, anon;
grant execute on function public.demo_bot_step(uuid) to authenticated;

-- ---------- 1a) Demo: owner marks tip paid via RPC ----------
-- RLS doesn't let the owner update a DELIVERED parcel, so this SECURITY
-- DEFINER function performs the tip_paid flip for demo parcels only.
create or replace function public.demo_mark_tip_paid(p_parcel_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
  v_kolej text;
  v_status text;
  v_tip_paid boolean;
  v_runner_id uuid;
  v_bot uuid;
begin
  select owner_id, kolej, status, tip_paid, runner_id
  into v_owner_id, v_kolej, v_status, v_tip_paid, v_runner_id
  from parcels
  where id = p_parcel_id;

  if not found then
    return false;
  end if;

  select bot_id into v_bot from demo_config where id = 1;

  if v_owner_id = auth.uid()
     and v_kolej = 'Demo Kolej'
     and v_status = 'DELIVERED'
     and v_tip_paid = false
     and v_bot is not null
     and v_runner_id = v_bot then
    update parcels
    set tip_paid = true
    where id = p_parcel_id;
    return true;
  end if;

  return false;
end;
$$;

revoke all on function public.demo_mark_tip_paid(uuid) from public, anon;
grant execute on function public.demo_mark_tip_paid(uuid) to authenticated;
