-- ============================================================
-- TumpangParcel v2 — user-feedback upgrades
-- Paste this whole file into the Supabase SQL editor and run it.
-- Safe to run twice ("if not exists" / "drop ... if exists" /
-- "create or replace"). Anything NOT idempotent is marked below.
-- Do NOT run this on top of a database that skipped migration.sql.
-- ============================================================

-- ---------- a) parcels.weight_kg ----------
alter table public.parcels
  add column if not exists weight_kg numeric(4,1);

-- NOT IDEMPOTENT if the constraint name exists with a different definition:
-- the drop below is guarded, so re-running simply leaves the new check in place.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'parcels_weight_kg_check'
  ) then
    execute 'alter table public.parcels
      add constraint parcels_weight_kg_check
      check (weight_kg is null or (weight_kg > 0 and weight_kg <= 50))';
  end if;
end $$;

-- ---------- b) tip_rm 0..20 ----------
alter table public.parcels drop constraint if exists parcels_tip_rm_check;
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'parcels_tip_rm_check'
  ) then
    execute 'alter table public.parcels
      add constraint parcels_tip_rm_check
      check (tip_rm >= 0 and tip_rm <= 20)';
  end if;
end $$;

-- ---------- c) guards including weight_kg ----------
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

-- ---------- d) blocks table (must exist before is_blocked references it) ----------
create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.blocks enable row level security;

drop policy if exists "blocks: own select" on public.blocks;
create policy "blocks: own select" on public.blocks
  for select to authenticated using (blocker_id = auth.uid());
drop policy if exists "blocks: own insert" on public.blocks;
create policy "blocks: own insert" on public.blocks
  for insert to authenticated with check (blocker_id = auth.uid());
drop policy if exists "blocks: own delete" on public.blocks;
create policy "blocks: own delete" on public.blocks
  for delete to authenticated using (blocker_id = auth.uid());

grant select, insert, delete on public.blocks to authenticated;

-- ---------- d) is_blocked ----------
create or replace function public.is_blocked(a uuid, b uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b)
       or (blocker_id = b and blocked_id = a)
  );
$$;

grant execute on function public.is_blocked(uuid, uuid) to authenticated;

-- ---------- f) reports ----------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_id uuid not null references public.profiles(id) on delete cascade,
  parcel_id uuid references public.parcels(id) on delete set null,
  reason text not null check (reason in (
    'Didn''t deliver / didn''t show up',
    'Parcel damaged',
    'Parcel missing or stolen',
    'Rude or harassing',
    'Other'
  )),
  details text check (length(details) <= 500),
  created_at timestamptz not null default now()
);

alter table public.reports enable row level security;

drop policy if exists "reports: insert own" on public.reports;
create policy "reports: insert own" on public.reports
  for insert to authenticated with check (reporter_id = auth.uid());
drop policy if exists "reports: select own" on public.reports;
create policy "reports: select own" on public.reports
  for select to authenticated using (reporter_id = auth.uid());

grant select, insert on public.reports to authenticated;

-- ---------- g) feedback ----------
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (length(message) between 1 and 1000),
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

drop policy if exists "feedback: insert own" on public.feedback;
create policy "feedback: insert own" on public.feedback
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "feedback: select own" on public.feedback;
create policy "feedback: select own" on public.feedback
  for select to authenticated using (user_id = auth.uid());

grant select, insert on public.feedback to authenticated;

-- ---------- h) notifications + parcel trigger ----------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  parcel_id uuid references public.parcels(id) on delete cascade,
  kind text not null,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

-- NO insert policy: rows are only created by the SECURITY DEFINER trigger.

drop policy if exists "notifications: select own" on public.notifications;
create policy "notifications: select own" on public.notifications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "notifications: update own" on public.notifications;
create policy "notifications: update own" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- users may only mark a notification read, never edit its text
revoke update on public.notifications from authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- The trigger runs as the table owner (SECURITY DEFINER) so it bypasses
-- the missing insert policy; messages never contain phone numbers.
create or replace function public.notify_parcel_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_runner_name text;
  v_owner_id uuid := new.owner_id;
  v_runner_id uuid := new.runner_id;
begin
  if old.status = new.status and old.tip_paid = new.tip_paid then
    return new;
  end if;

  select name into v_runner_name from public.profiles where id = new.runner_id;

  -- Owner notifications
  if v_owner_id is not null and v_owner_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid) then
    if new.status = 'ACCEPTED' and old.status = 'OPEN' then
      insert into public.notifications (user_id, parcel_id, kind, message)
      values (v_owner_id, new.id, 'ACCEPTED', coalesce(v_runner_name, 'A runner') || ' accepted your pickup request');
    elsif new.status = 'COLLECTED' and old.status = 'ACCEPTED' then
      insert into public.notifications (user_id, parcel_id, kind, message)
      values (v_owner_id, new.id, 'COLLECTED', coalesce(v_runner_name, 'A runner') || ' collected your parcel');
    elsif new.status = 'DELIVERED' and old.status = 'COLLECTED' then
      insert into public.notifications (user_id, parcel_id, kind, message)
      values (v_owner_id, new.id, 'DELIVERED', 'Your parcel was delivered, please tip');
    elsif new.status = 'OPEN' and old.status = 'ACCEPTED' then
      insert into public.notifications (user_id, parcel_id, kind, message)
      values (v_owner_id, new.id, 'REOPENED', 'Your runner released the request, it is open again');
    end if;
  end if;

  -- Runner notification
  if v_runner_id is not null
     and v_runner_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
     and new.tip_paid = true and old.tip_paid = false then
    insert into public.notifications (user_id, parcel_id, kind, message)
    values (v_runner_id, new.id, 'TIP_RECEIVED', 'Tip received, thank you');
  end if;

  return new;
end;
$$;

drop trigger if exists parcels_notify on public.parcels;
create trigger parcels_notify
  after update on public.parcels
  for each row execute function public.notify_parcel_updates();

-- ---------- i) drop-off kolej access rules ----------
-- READ: demo users only see demo-kolej OPEN parcels; real users only see
-- non-demo OPEN parcels; blocked pairs (either direction) are hidden.
drop policy if exists "parcels: read open in my kolej" on public.parcels;
create policy "parcels: read open in my kolej" on public.parcels
  for select using (
    status = 'OPEN'
    and auth.uid() is not null
    and (
      (kolej = 'Demo Kolej (for judges)') =
      ((select kolej from profiles where id = auth.uid()) = 'Demo Kolej (for judges)')
    )
    and not public.is_blocked(auth.uid(), owner_id)
  );

-- ACCEPT (atomic, first-wins, owner excluded, blocked pairs excluded)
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
    and ((kolej = 'Demo Kolej (for judges)') =
         ((select kolej from profiles where id = auth.uid()) = 'Demo Kolej (for judges)'))
    and not public.is_blocked(auth.uid(), owner_id)
  returning *;
$$;

-- RUNNER TRANSITIONS (OPEN branch): same rules as accept_parcel.
drop policy if exists "parcels: runner transitions" on public.parcels;
create policy "parcels: runner transitions" on public.parcels
  for update using (
    (
      auth.uid() = runner_id
      and status in ('ACCEPTED', 'COLLECTED', 'DELIVERED')
    )
    or (
      status = 'OPEN'
      and runner_id is null
      and auth.uid() is not null
      and owner_id <> auth.uid()
      and (
        (kolej = 'Demo Kolej (for judges)') =
        ((select kolej from profiles where id = auth.uid()) = 'Demo Kolej (for judges)')
      )
      and not public.is_blocked(auth.uid(), owner_id)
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
    -- delivered: COLLECTED -> DELIVERED (photo required; also covers the
    -- tip_paid flip, which the guard trigger keeps to tip_paid only)
    or (status = 'DELIVERED' and runner_id = auth.uid() and delivered_at is not null and dropoff_photo_path is not null)
  );

-- INSERT: demo users can only create demo-kolej parcels; real users can
-- never create a demo-kolej parcel. Enforced by trigger so it applies no
-- matter which insert policy a client passes.
create or replace function public.guard_parcel_insert_kolej()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kolej text;
begin
  select kolej into v_kolej from public.profiles where id = auth.uid();
  if v_kolej is null then
    return new; -- server-side inserts (none today) bypass auth.uid()
  end if;
  if (new.kolej = 'Demo Kolej (for judges)') and v_kolej <> 'Demo Kolej (for judges)' then
    return null;
  end if;
  if (new.kolej <> 'Demo Kolej (for judges)') and v_kolej = 'Demo Kolej (for judges)' then
    return null;
  end if;
  return new;
end;
$$;

drop trigger if exists parcels_guard_insert_kolej on public.parcels;
create trigger parcels_guard_insert_kolej
  before insert on public.parcels
  for each row execute function public.guard_parcel_insert_kolej();

-- ---------- j) profiles.photo_path + bucket ----------
alter table public.profiles
  add column if not exists photo_path text;

insert into storage.buckets (id, name, public)
values ('profile-photos', 'profile-photos', false)
on conflict (id) do nothing;

drop policy if exists "profile-photos: self upload" on storage.objects;
create policy "profile-photos: self upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'profile-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "profile-photos: self read" on storage.objects;
create policy "profile-photos: self read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'profile-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Counterpart read (both directions), modelled on duitnow-qr:
-- I may read the photo of anyone who shares a parcel with me at
-- ACCEPTED/COLLECTED/DELIVERED — as owner reading the runner's photo or
-- runner reading the owner's.
drop policy if exists "profile-photos: counterpart read" on storage.objects;
create policy "profile-photos: counterpart read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'profile-photos'
    and exists (
      select 1 from public.parcels p
      where p.status in ('ACCEPTED', 'COLLECTED', 'DELIVERED')
        and (
          (p.owner_id = auth.uid() and p.runner_id::text = (storage.foldername(name))[1])
          or (p.runner_id = auth.uid() and p.owner_id::text = (storage.foldername(name))[1])
        )
    )
  );

-- ---------- k) get_counterpart v2 (returns photo_path) ----------
-- DROP + CREATE: "create or replace" cannot change a return type.
drop function if exists public.get_counterpart(uuid);
create function public.get_counterpart(p_parcel_id uuid)
returns table (name text, whatsapp text, duitnow_qr_path text, photo_path text)
language sql
security definer
set search_path = public
as $$
  select pr.name, pr.whatsapp, pr.duitnow_qr_path, pr.photo_path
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
