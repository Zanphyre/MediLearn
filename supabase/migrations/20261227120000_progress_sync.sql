-- Synchronisation de la progression MediLearn.
-- Une ligne par élément de progression ("cards/cardio:c1", "activity/2026-12-27"…).
create table public.progress (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  key        text        not null check (length(key) between 1 and 300),
  value      jsonb,                                   -- null = élément effacé
  mtime      bigint      not null default 0,          -- date de modification sur l'appareil (ms)
  rev        bigint      not null,                    -- numéro de version, croissant pour chaque utilisateur
  acks       jsonb       not null default '{}'::jsonb, -- appareil -> dernier envoi pris en compte
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
create index progress_user_rev on public.progress (user_id, rev);

alter table public.progress enable row level security;
revoke all on public.progress from public, anon, authenticated;
grant select, insert, update on public.progress to authenticated;

create policy "lire sa progression" on public.progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "ajouter sa progression" on public.progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "modifier sa progression" on public.progress
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Envoie des changements et récupère tout ce qui a changé depuis p_cursor, en une transaction.
-- Un changement n'est écrit que si l'appareil connaissait la dernière version (rev) ; sinon la ligne
-- actuelle lui est renvoyée, il fusionne et renvoie. Rien n'est donc écrasé à l'aveugle.
create function public.sync_progress(p_device text, p_push text, p_cursor bigint, p_changes jsonb default '[]'::jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid   uuid := auth.uid();
  next  bigint;
  c     record;
  stale text[] := '{}';
  n     integer;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  -- Un seul échange à la fois par utilisateur : les numéros de version restent dans l'ordre.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text, 0));
  select coalesce(max(p.rev), 0) into next from public.progress p where p.user_id = uid;

  for c in select * from pg_catalog.jsonb_to_recordset(p_changes) as x(key text, value jsonb, mtime bigint, rev bigint) loop
    next := next + 1;
    insert into public.progress as p (user_id, key, value, mtime, rev, acks)
    values (uid, c.key, nullif(c.value, 'null'::jsonb), coalesce(c.mtime, 0), next, pg_catalog.jsonb_build_object(p_device, p_push))
    on conflict (user_id, key) do update
      set value = excluded.value, mtime = excluded.mtime, rev = excluded.rev,
          acks = p.acks || excluded.acks, updated_at = pg_catalog.now()
      where p.rev = c.rev;
    get diagnostics n = row_count;
    if n = 0 then stale := stale || c.key; end if;
  end loop;

  return pg_catalog.jsonb_build_object(
    'cursor', (select coalesce(max(p.rev), 0) from public.progress p where p.user_id = uid),
    'rows', (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'key', p.key, 'value', p.value, 'mtime', p.mtime, 'rev', p.rev, 'ack', p.acks ->> p_device) order by p.rev), '[]'::jsonb)
             from public.progress p
             where p.user_id = uid and (p.rev > coalesce(p_cursor, 0) or p.key = any (stale))));
end;
$$;
revoke all on function public.sync_progress(text, text, bigint, jsonb) from public, anon;
grant execute on function public.sync_progress(text, text, bigint, jsonb) to authenticated;
