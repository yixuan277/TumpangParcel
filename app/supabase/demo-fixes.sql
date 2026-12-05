-- ============================================================
-- TumpangParcel — demo fixes
-- Paste this whole file into the Supabase SQL editor and run it.
-- Idempotent: safe to run twice (drop-if-exists + create-or-replace).
-- Run AFTER migration.sql, v2.sql and (optionally) push.sql /
-- tip-decimal.sql — needs parcels/profiles and is_blocked().
-- Do NOT run automatically; the app owner runs this manually.
-- ============================================================

-- ---------- 4) Judges can browse REAL boards (view only) ----------
-- Everyone signed in can read OPEN parcels in REAL kolej;
-- only demo-kolej users can also read OPEN demo-kolej parcels.
-- Blocking (either direction) still hides owners.
-- accept_parcel and the runner-transitions policy are NOT changed:
-- demo users still cannot accept real parcels (accept_parcel requires
-- the demo-kolej equality), and real users never see demo parcels.
drop policy if exists "parcels: read open in my kolej" on public.parcels;
create policy "parcels: read open in my kolej" on public.parcels
  for select using (
    status = 'OPEN'
    and auth.uid() is not null
    and (
      kolej <> 'Demo Kolej (for judges)'
      or (
        kolej = 'Demo Kolej (for judges)'
        and (select kolej from profiles where id = auth.uid()) = 'Demo Kolej (for judges)'
      )
    )
    and not public.is_blocked(auth.uid(), owner_id)
  );

-- ---------- 5) Demo kolej always has sample parcels ----------
-- SECURITY DEFINER so it can read/insert regardless of the caller's RLS.
-- guard_parcel_insert_kolej blocks demo users creating real-kolej parcels
-- and real users creating demo parcels — inserting demo parcels as a demo
-- user passes both checks, so the triggers need no changes.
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
  if v_me_kolej is null or v_me_kolej <> 'Demo Kolej (for judges)' then
    return;
  end if;

  -- the oldest other demo profile "owns" the sample parcels
  select id into v_bot
  from profiles
  where kolej = 'Demo Kolej (for judges)' and id <> auth.uid()
  order by created_at asc, id asc
  limit 1;
  if v_bot is null then
    return;
  end if;

  select count(*) into v_count
  from parcels
  where kolej = 'Demo Kolej (for judges)'
    and owner_id = v_bot
    and status = 'OPEN';

  if v_count >= 4 then
    return;
  end if;

  -- fixed sample list; skip names that already have an OPEN parcel from v_bot
  if v_count < 4 and not exists (
    select 1 from parcels
    where kolej = 'Demo Kolej (for judges)' and owner_id = v_bot
      and status = 'OPEN' and recipient_name = 'Aina Sofea'
  ) then
    insert into parcels (owner_id, kolej, recipient_name, courier, tracking_last4,
                         size, dropoff_location, tip_rm, status, is_demo)
    values (v_bot, 'Demo Kolej (for judges)', 'Aina Sofea', 'Shopee Express', '8K2M',
            'MEDIUM', 'Blok A lobby', 2, 'OPEN', true);
    v_count := v_count + 1;
  end if;

  if v_count < 4 and not exists (
    select 1 from parcels
    where kolej = 'Demo Kolej (for judges)' and owner_id = v_bot
      and status = 'OPEN' and recipient_name = 'Hakim Rosli'
  ) then
    insert into parcels (owner_id, kolej, recipient_name, courier, tracking_last4,
                         size, dropoff_location, tip_rm, status, is_demo)
    values (v_bot, 'Demo Kolej (for judges)', 'Hakim Rosli', 'J&T', '4F7Q',
            'SMALL', 'Blok C, level 2', 1, 'OPEN', true);
    v_count := v_count + 1;
  end if;

  if v_count < 4 and not exists (
    select 1 from parcels
    where kolej = 'Demo Kolej (for judges)' and owner_id = v_bot
      and status = 'OPEN' and recipient_name = 'Mei Ling'
  ) then
    insert into parcels (owner_id, kolej, recipient_name, courier, tracking_last4,
                         size, dropoff_location, tip_rm, status, is_demo)
    values (v_bot, 'Demo Kolej (for judges)', 'Mei Ling', 'Lazada/LEX', '2B9X',
            'LARGE', 'Blok B lobby', 3, 'OPEN', true);
    v_count := v_count + 1;
  end if;

  if v_count < 4 and not exists (
    select 1 from parcels
    where kolej = 'Demo Kolej (for judges)' and owner_id = v_bot
      and status = 'OPEN' and recipient_name = 'Priya Nair'
  ) then
    insert into parcels (owner_id, kolej, recipient_name, courier, tracking_last4,
                         size, dropoff_location, tip_rm, status, is_demo)
    values (v_bot, 'Demo Kolej (for judges)', 'Priya Nair', 'PosLaju', '6T1W',
            'SMALL', 'Blok D lobby', 1.5, 'OPEN', true);
    v_count := v_count + 1;
  end if;
end;
$$;

revoke all on function public.refill_demo_parcels() from public, anon;
grant execute on function public.refill_demo_parcels() to authenticated;
