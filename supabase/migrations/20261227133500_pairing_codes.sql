-- Codes courts pour connecter un autre appareil (fonction Edge « pair »).
-- Seule la fonction y accède : aucune règle RLS, donc rien n'est lisible depuis l'app.
create table public.pairing_codes (
  code_hash  text        primary key,
  user_id    uuid        not null unique references auth.users (id) on delete cascade, -- un code actif par compte
  expires_at timestamptz not null
);
alter table public.pairing_codes enable row level security;
revoke all on public.pairing_codes from public, anon, authenticated;
grant select, insert, update, delete on public.pairing_codes to service_role;
