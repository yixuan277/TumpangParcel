-- ============================================================
-- TumpangParcel — allow up to 5 active requests
-- Paste this whole file into the Supabase SQL editor and run it.
-- Idempotent: safe to run twice (create or replace; trigger kept).
-- Run AFTER fixes-v4.sql (replaces guard_one_active_request).
-- ============================================================

create or replace function public.guard_one_active_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- demo kolej is exempt (refill_demo_parcels inserts several at once)
  if new.kolej = 'Demo Kolej' then
    return new;
  end if;

  if exists (
    select 1 from public.parcels
    where owner_id = new.owner_id
      and status in ('OPEN', 'ACCEPTED', 'COLLECTED')
      having count(*) >= 5
  ) then
    raise exception 'You already have 5 active requests. Wait until one is delivered before posting another.';
  end if;

  return new;
end;
$$;

-- trigger parcels_one_active is kept as-is (already attached in fixes-v4.sql):
-- drop trigger if exists parcels_one_active on public.parcels;
-- create trigger parcels_one_active
--   before insert on public.parcels
--   for each row execute function public.guard_one_active_request();
