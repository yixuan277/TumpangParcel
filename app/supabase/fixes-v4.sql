-- ============================================================
-- TumpangParcel — fixes v4
-- Paste this whole file into the Supabase SQL editor and run it.
-- Idempotent: safe to run twice (drop-if-exists + create-or-replace).
-- Run AFTER migration.sql, v2.sql, demo-fixes.sql.
-- ============================================================

-- ---------- A1) Storage: allow upsert (update) of own files ----------
drop policy if exists "profile-photos: self update" on storage.objects;
create policy "profile-photos: self update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'profile-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'profile-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "duitnow-qr: self update" on storage.objects;
create policy "duitnow-qr: self update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'duitnow-qr'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'duitnow-qr'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ---------- A2) One active request per user ----------
create or replace function public.guard_one_active_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- demo kolej is exempt (refill_demo_parcels inserts several at once)
  if new.kolej = 'Demo Kolej (for judges)' then
    return new;
  end if;

  if exists (
    select 1 from public.parcels
    where owner_id = new.owner_id
      and status in ('OPEN', 'ACCEPTED', 'COLLECTED')
  ) then
    raise exception 'You already have an active request. Wait until it is delivered before posting another.';
  end if;

  return new;
end;
$$;

drop trigger if exists parcels_one_active on public.parcels;
create trigger parcels_one_active
  before insert on public.parcels
  for each row execute function public.guard_one_active_request();

-- ---------- A3) Does a phone number already have an account? ----------
-- normalized(x) = digits only, leading 0 replaced by the 60 country code.
create or replace function public.phone_has_account(p_phone text)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    where u.email is not null
      and u.id is distinct from auth.uid()
      and regexp_replace(regexp_replace(p.whatsapp, '\D', '', 'g'), '^0', '60')
          = regexp_replace(regexp_replace(p_phone, '\D', '', 'g'), '^0', '60')
  );
$$;

revoke all on function public.phone_has_account(text) from public;
grant execute on function public.phone_has_account(text) to anon, authenticated;
