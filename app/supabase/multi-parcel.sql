-- ============================================================
-- TumpangParcel — multiple parcels in one request
-- Paste this whole file into the Supabase SQL editor and run it.
-- Idempotent: safe to run twice (add-if-not-exists, drop-if-exists,
-- create-or-replace). Run AFTER migration.sql, v2.sql, tip-decimal.sql.
-- ============================================================

-- ---------- Column ----------
alter table public.parcels
  add column if not exists extra_parcels jsonb not null default '[]'::jsonb;

-- ---------- Constraint ----------
alter table public.parcels drop constraint if exists parcels_extra_parcels_check;
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'parcels_extra_parcels_check'
  ) then
    execute 'alter table public.parcels
      add constraint parcels_extra_parcels_check
      check (
        jsonb_typeof(extra_parcels) = ''array''
        and jsonb_array_length(extra_parcels) <= 9
      )';
  end if;
end $$;

-- ---------- Guards (latest v2.sql definitions + extra_parcels) ----------
create or replace function public.guard_immutable_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.owner_id is distinct from old.owner_id
     or new.kolej is distinct from old.kolej
     or new.recipient_name is distinct from old.recipient_name
     or new.courier is distinct from old.courier
     or new.tracking_last4 is distinct from old.tracking_last4
     or new.size is distinct from old.size
     or new.weight_kg is distinct from old.weight_kg
     or new.extra_parcels is distinct from old.extra_parcels
     or new.dropoff_location is distinct from old.dropoff_location
     or new.tip_rm is distinct from old.tip_rm
     or new.is_demo is distinct from old.is_demo
     or new.created_at is distinct from old.created_at then
    return null;
  end if;
  return new;
end;
$$;

create or replace function public.guard_delivered_parcels()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'DELIVERED' then
    if new.tip_paid = true
       and old.tip_paid = false
       and new.owner_id = old.owner_id
       and new.runner_id is not distinct from old.runner_id
       and new.kolej is not distinct from old.kolej
       and new.recipient_name is not distinct from old.recipient_name
       and new.courier is not distinct from old.courier
       and new.tracking_last4 is not distinct from old.tracking_last4
       and new.size is not distinct from old.size
       and new.weight_kg is not distinct from old.weight_kg
       and new.extra_parcels is not distinct from old.extra_parcels
       and new.dropoff_location is not distinct from old.dropoff_location
       and new.tip_rm is not distinct from old.tip_rm
       and new.status is not distinct from old.status
       and new.last_not_found_at is not distinct from old.last_not_found_at
       and new.is_demo is not distinct from old.is_demo
       and new.dropoff_photo_path is not distinct from old.dropoff_photo_path
       and new.created_at is not distinct from old.created_at
       and new.accepted_at is not distinct from old.accepted_at
       and new.collected_at is not distinct from old.collected_at
       and new.delivered_at is not distinct from old.delivered_at then
      return new;
    end if;
    -- any other change to a DELIVERED parcel is rejected
    return null;
  end if;
  return new;
end;
$$;
