-- ============================================================
-- TumpangParcel — Web Push
-- Paste this whole file into the Supabase SQL editor and run it.
-- Idempotent: safe to run twice ("if not exists" / "drop ... if exists" /
-- "create or replace").
--
-- Run AFTER app/supabase/migration.sql (needs public.notifications)
-- and AFTER app/supabase/v2.sql (needs public.profiles with photo_path etc.
-- is not strictly required, but v2.sql created the notifications table's
-- trigger used alongside this one).
-- ============================================================

-- ---------- pg_net (used to POST to /api/push/send from the trigger) ----------
create extension if not exists pg_net;

-- ---------- push_subscriptions ----------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_idx
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions: own select" on public.push_subscriptions;
create policy "push_subscriptions: own select" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "push_subscriptions: own insert" on public.push_subscriptions;
create policy "push_subscriptions: own insert" on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "push_subscriptions: own delete" on public.push_subscriptions;
create policy "push_subscriptions: own delete" on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, delete on public.push_subscriptions to authenticated;

-- ---------- register_push RPC ----------
-- The client cannot upsert directly: ON CONFLICT DO UPDATE would need an UPDATE
-- policy, and a stale endpoint row from a previous account is invisible under
-- RLS so the insert would hit the unique constraint. This SECURITY DEFINER
-- function replaces any row for the endpoint (any user) and inserts it for the
-- current user. It validates the endpoint host against known push services so
-- it can never be used to register an arbitrary URL.
create or replace function public.register_push(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000 then
    raise exception 'Invalid push endpoint';
  end if;
  if p_p256dh is null or length(p_p256dh) not between 1 and 500
     or p_auth is null or length(p_auth) not between 1 and 500 then
    raise exception 'Invalid subscription keys';
  end if;

  if not (
    p_endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com)(/|$)'
    or p_endpoint ~ '^https://[^/]+\.push\.apple\.com(/|$)'
    or p_endpoint ~ '^https://[^/]+\.notify\.windows\.com(/|$)'
  ) then
    raise exception 'Unsupported push service';
  end if;

  -- same browser may have been subscribed by a previous account
  delete from push_subscriptions where endpoint = p_endpoint;

  insert into push_subscriptions (user_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth);
end;
$$;

revoke execute on function public.register_push(text, text, text) from public, anon;
grant execute on function public.register_push(text, text, text) to authenticated;

-- ---------- push_config (server-only secrets; clients can NEVER read it) ----------
create table if not exists public.push_config (
  key text primary key,
  value text not null
);

alter table public.push_config enable row level security;

-- Intentionally NO policies and NO grants: with RLS on and no policies,
-- anon/authenticated clients can neither select nor modify any row.
-- (Table owners bypass RLS; the SECURITY DEFINER trigger below reads it.)

-- Fill these in with your real values, then run them separately
-- (or run the whole file after editing — the WHERE NOT EXISTS guard makes
-- them safe to keep in this file, but do NOT commit real values to git):
-- INSERT INTO public.push_config (key, value)
-- VALUES ('push_url', 'https://YOUR-LIVE-SITE.vercel.app/api/push/send')
-- ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
-- INSERT INTO public.push_config (key, value)
-- VALUES ('push_secret', 'YOUR-LONG-RANDOM-SECRET')
-- ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- ---------- notify_push trigger ----------
-- AFTER INSERT on public.notifications: POST the message to /api/push/send.
-- SECURITY DEFINER so it can read push_config and push_subscriptions
-- (which have no client grants). Failures are swallowed: a failed push
-- must NEVER block or fail the notification insert or the parcel update.
create or replace function public.notify_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_push_url   text;
  v_push_secret text;
  v_payload    jsonb;
  v_subs       jsonb;
begin
  begin
    select value into v_push_url from push_config where key = 'push_url';
    select value into v_push_secret from push_config where key = 'push_secret';

    if v_push_url is null or v_push_secret is null then
      return new; -- not configured; skip silently
    end if;

    select coalesce(jsonb_agg(jsonb_build_object(
      'endpoint', s.endpoint,
      'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth)
    )), '[]'::jsonb)
    into v_subs
    from push_subscriptions s
    where s.user_id = new.user_id;

    if v_subs = '[]'::jsonb then
      return new; -- no subscriptions; skip
    end if;

    v_payload := jsonb_build_object(
      'title', 'TumpangParcel',
      'body', new.message,
      'url', coalesce(
        case when new.parcel_id is not null then '/parcel/' || new.parcel_id::text end,
        '/notifications'
      ),
      'subscriptions', v_subs
    );

    perform net.http_post(
      url := v_push_url,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-push-secret', v_push_secret
      ),
      body := v_payload
    );
  exception when others then
    -- never fail the notification insert because of a push problem
    return new;
  end;

  return new;
end;
$$;

drop trigger if exists notifications_notify_push on public.notifications;
create trigger notifications_notify_push
  after insert on public.notifications
  for each row execute function public.notify_push();
