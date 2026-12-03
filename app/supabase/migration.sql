-- ============================================================
-- TumpangParcel @ Kolej — migration
-- Paste this whole file into the Supabase SQL editor and run it.
-- Dashboard toggles needed (do these once in the UI):
--   1. Authentication -> Sign In / Up -> "Allow anonymous sign-ins": ON
-- ============================================================

-- ---------- Tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  kolej text not null,
  block text not null,
  whatsapp text not null,
  duitnow_qr_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.parcels (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  runner_id uuid references public.profiles(id),
  kolej text not null,
  recipient_name text not null,
  courier text not null,
  tracking_last4 text not null,
  size text not null check (size in ('SMALL', 'MEDIUM', 'LARGE')),
  dropoff_location text not null,
  tip_rm integer not null default 0 check (tip_rm in (0, 1, 2, 3)),
  status text not null default 'OPEN' check (status in ('OPEN', 'ACCEPTED', 'COLLECTED', 'DELIVERED', 'CANCELLED')),
  tip_paid boolean not null default false,
  last_not_found_at timestamptz,
  is_demo boolean not null default false,
  dropoff_photo_path text,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  collected_at timestamptz,
  delivered_at timestamptz
);

create index if not exists parcels_kolej_status_idx on public.parcels (kolej, status);
create index if not exists parcels_owner_id_idx on public.parcels (owner_id);

-- ---------- Atomic accept ----------
-- First runner wins. Returns the accepted row; zero rows means someone got there first,
-- the runner owns the parcel, or the runner is from a different kolej.
create or replace function public.accept_parcel(p_parcel_id uuid)
returns setof public.parcels
language sql
security invoker
set search_path = public
as $$
  update parcels
  set status = 'ACCEPTED',
      runner_id = auth.uid(),
      accepted_at = now()
  where id = p_parcel_id
    and status = 'OPEN'
    and owner_id <> auth.uid()
    and kolej = (select kolej from profiles where id = auth.uid())
  returning *;
$$;

grant execute on function public.accept_parcel(uuid) to authenticated;

-- ---------- Counterpart contact info ----------
-- Owner and runner can only see each other's name / WhatsApp / DuitNow QR path
-- once a parcel is accepted (runner assigned). SECURITY DEFINER avoids recursive
-- RLS between profiles and parcels. The caller must be a party to the parcel.
create or replace function public.get_counterpart(p_parcel_id uuid)
returns table (name text, whatsapp text, duitnow_qr_path text)
language sql
security definer
set search_path = public
as $$
  select pr.name, pr.whatsapp, pr.duitnow_qr_path
  from parcels pa
  join profiles pr on pr.id = case
    when pa.owner_id = auth.uid() then pa.runner_id
    when pa.runner_id = auth.uid() then pa.owner_id
  end
  where pa.id = p_parcel_id
    and pa.status in ('ACCEPTED', 'COLLECTED', 'DELIVERED')
    and auth.uid() in (pa.owner_id, pa.runner_id);
$$;

grant execute on function public.get_counterpart(uuid) to authenticated;

-- ---------- Immutable columns ----------
-- The parcel's core fields can never change after insert (e.g. a tampered client
-- rewriting tracking_last4 or tip_rm through the update policies).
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
     or new.dropoff_location is distinct from old.dropoff_location
     or new.tip_rm is distinct from old.tip_rm
     or new.is_demo is distinct from old.is_demo
     or new.created_at is distinct from old.created_at then
    return null;
  end if;
  return new;
end;
$$;

drop trigger if exists parcels_guard_immutable on public.parcels;
create trigger parcels_guard_immutable
  before update on public.parcels
  for each row execute function public.guard_immutable_columns();

-- ---------- Protect DELIVERED parcels: only tip_paid may change ----------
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
       and new.kolej = old.kolej
       and new.recipient_name = old.recipient_name
       and new.courier = old.courier
       and new.tracking_last4 = old.tracking_last4
       and new.size = old.size
       and new.dropoff_location = old.dropoff_location
       and new.tip_rm = old.tip_rm
       and new.status = old.status
       and new.last_not_found_at is not distinct from old.last_not_found_at
       and new.is_demo = old.is_demo
       and new.dropoff_photo_path is not distinct from old.dropoff_photo_path
       and new.created_at = old.created_at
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

drop trigger if exists parcels_guard_delivered on public.parcels;
create trigger parcels_guard_delivered
  before update on public.parcels
  for each row execute function public.guard_delivered_parcels();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.parcels enable row level security;

-- Realtime on parcels (owner/runner pages update live)
alter publication supabase_realtime add table public.parcels;

-- profiles: users see and update their own row
drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles
  for select using (auth.uid() = id);
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "profiles: insert own" on public.profiles;
create policy "profiles: insert own" on public.profiles
  for insert with check (auth.uid() = id);

-- parcels: read OPEN parcels in my kolej + my own parcels (as owner or runner).
-- In the USING clause, column values refer to the EXISTING (old) row.
drop policy if exists "parcels: read open in my kolej" on public.parcels;
create policy "parcels: read open in my kolej" on public.parcels
  for select using (
    status = 'OPEN'
    and auth.uid() is not null
    and kolej = (select kolej from profiles where id = auth.uid())
  );
drop policy if exists "parcels: read own as owner" on public.parcels;
create policy "parcels: read own as owner" on public.parcels
  for select using (auth.uid() = owner_id);
drop policy if exists "parcels: read own as runner" on public.parcels;
create policy "parcels: read own as runner" on public.parcels
  for select using (auth.uid() = runner_id);
drop policy if exists "parcels: insert own" on public.parcels;
create policy "parcels: insert own" on public.parcels
  for insert with check (auth.uid() = owner_id);

-- Updates: only the status-rule transitions. USING checks the old row,
-- WITH CHECK checks the new row.
drop policy if exists "parcels: runner transitions" on public.parcels;
create policy "parcels: runner transitions" on public.parcels
  for update using (
    -- OPEN rows (about to be accepted) have runner_id null
    (
      auth.uid() = runner_id
      and status in ('ACCEPTED', 'COLLECTED', 'DELIVERED')
    )
    or (
      status = 'OPEN'
      and runner_id is null
      and auth.uid() is not null
      and owner_id <> auth.uid()
      and kolej = (select kolej from profiles where id = auth.uid())
    )
  )
  with check (
    -- accept: OPEN -> ACCEPTED
    (
      status = 'ACCEPTED'
      and runner_id = auth.uid()
      and accepted_at is not null
      and tip_paid = false
    )
    -- release / not-found: ACCEPTED -> OPEN (runner cleared)
    or (status = 'OPEN' and runner_id is null)
    -- collected: ACCEPTED -> COLLECTED
    or (status = 'COLLECTED' and runner_id = auth.uid() and collected_at is not null)
    -- delivered: COLLECTED -> DELIVERED (photo required; also covers the tip_paid flip,
    -- which the guard trigger keeps to tip_paid only)
    or (status = 'DELIVERED' and runner_id = auth.uid() and delivered_at is not null and dropoff_photo_path is not null)
  );

drop policy if exists "parcels: owner transitions" on public.parcels;
create policy "parcels: owner transitions" on public.parcels
  for update using (
    auth.uid() = owner_id
    and status in ('OPEN', 'ACCEPTED')
  )
  with check (
    -- re-open: ACCEPTED -> OPEN (runner cleared), or cancel: OPEN -> CANCELLED
    (status = 'OPEN' and runner_id is null)
    or status = 'CANCELLED'
  );

-- ---------- Storage buckets ----------
insert into storage.buckets (id, name, public)
values ('dropoff-photos', 'dropoff-photos', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('duitnow-qr', 'duitnow-qr', false)
on conflict (id) do nothing;

-- dropoff-photos: runner uploads to {parcel_id}/{filename}; owner and runner read
drop policy if exists "dropoff-photos: runner upload" on storage.objects;
create policy "dropoff-photos: runner upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'dropoff-photos'
    and auth.uid() = (
      select p.runner_id from public.parcels p
      where p.id::text = (storage.foldername(name))[1]
    )
  );

drop policy if exists "dropoff-photos: owner read" on storage.objects;
create policy "dropoff-photos: owner read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'dropoff-photos'
    and auth.uid() = (
      select p.owner_id from public.parcels p
      where p.id::text = (storage.foldername(name))[1]
    )
  );

drop policy if exists "dropoff-photos: runner read" on storage.objects;
create policy "dropoff-photos: runner read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'dropoff-photos'
    and auth.uid() = (
      select p.runner_id from public.parcels p
      where p.id::text = (storage.foldername(name))[1]
    )
  );

-- duitnow-qr: user uploads to {user_id}/qr; owner reads own;
-- a parcel owner reads the QR of the runner who accepted their parcel
drop policy if exists "duitnow-qr: self upload" on storage.objects;
create policy "duitnow-qr: self upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'duitnow-qr'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "duitnow-qr: self read" on storage.objects;
create policy "duitnow-qr: self read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'duitnow-qr'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "duitnow-qr: parcel owner read runner qr" on storage.objects;
create policy "duitnow-qr: parcel owner read runner qr" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'duitnow-qr'
    and exists (
      select 1 from public.parcels p
      where p.runner_id::text = (storage.foldername(name))[1]
        and p.owner_id = auth.uid()
        and p.status in ('ACCEPTED', 'COLLECTED', 'DELIVERED')
    )
  );

-- ---------- Grants ----------
grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.parcels to authenticated;
