-- ============================================================
-- TumpangParcel — profile polish
-- Paste this whole file into the Supabase SQL editor and run it.
-- Idempotent: safe to run twice (create or replace).
-- Run AFTER migration.sql and v2.sql (needs blocks + profiles.photo_path).
-- ============================================================

-- ---------- 2) Blocked users with name + photo ----------
create or replace function public.get_my_blocked()
returns table (blocked_id uuid, name text, photo_path text)
language sql
security definer
stable
set search_path = public
as $$
  select b.blocked_id, p.name, p.photo_path
  from blocks b
  join profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc;
$$;

revoke all on function public.get_my_blocked() from public, anon;
grant execute on function public.get_my_blocked() to authenticated;

-- ---------- 7) Home stats as one number ----------
create or replace function public.home_total_requests()
returns bigint
language sql
security definer
stable
set search_path = public
as $$
  select count(*)::bigint
  from parcels
  where kolej <> 'Demo Kolej (for judges)'
    and status <> 'CANCELLED';
$$;

revoke all on function public.home_total_requests() from public, anon;
grant execute on function public.home_total_requests() to authenticated;
