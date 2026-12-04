-- ============================================================
-- TumpangParcel — decimal tips (RM0.50 steps)
-- Paste into the Supabase SQL editor and run.
-- Idempotent: safe to run twice (the USING clause re-casts the
-- same type harmlessly; the constraint is dropped and re-added).
-- Run AFTER app/supabase/migration.sql and app/supabase/v2.sql.
-- No other column, policy, trigger or function is touched.
-- ============================================================

alter table public.parcels
  alter column tip_rm type numeric(4,2) using tip_rm::numeric(4,2);

alter table public.parcels drop constraint if exists parcels_tip_rm_check;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'parcels_tip_rm_check'
  ) then
    execute 'alter table public.parcels
      add constraint parcels_tip_rm_check
      check (
        tip_rm >= 0 and tip_rm <= 20
        and (tip_rm * 2) = floor(tip_rm * 2)
      )';
  end if;
end $$;
