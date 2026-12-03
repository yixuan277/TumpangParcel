-- Home stats, real use only (excludes the judge demo kolej).
-- Run this in the Supabase SQL editor (safe to run twice).
create or replace function public.home_stats()
returns table (delivered bigint, waiting bigint, runners bigint)
language sql
security definer
set search_path = public
as $$
  select
    (select count(*) from parcels where status = 'DELIVERED' and kolej <> 'Demo Kolej (for judges)'),
    (select count(*) from parcels where status = 'OPEN' and kolej <> 'Demo Kolej (for judges)'),
    (select count(distinct runner_id) from parcels
     where status = 'DELIVERED' and runner_id is not null
       and kolej <> 'Demo Kolej (for judges)');
$$;

grant execute on function public.home_stats() to authenticated;
