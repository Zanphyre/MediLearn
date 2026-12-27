// Connexion d'un autre appareil avec un code court.
//   { action: 'create' } + session : renvoie un code valable 10 minutes, utilisable une fois.
//   { action: 'redeem', code }     : échange le code contre un jeton de connexion.
// La fonction vérifie elle-même la session : l'échange d'un code se fait sans être connecté.
const URL_ = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // sans 0/O, 1/I/L
const LENGTH = 8; // 31^8 combinaisons : impossible à deviner en 10 minutes
const MINUTES = 10;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const admin = (path: string, init: RequestInit = {}) =>
  fetch(URL_ + path, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });

function newCode() {
  let code = '';
  while (code.length < LENGTH) {
    // On écarte les octets qui favoriseraient les premières lettres.
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < 248 && code.length < LENGTH) code += ALPHABET[b % 31];
    }
  }
  return code;
}
async function hash(text: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function must(res: Response) {
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res;
}

async function create(req: Request) {
  const res = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: KEY, Authorization: req.headers.get('Authorization') || '' } });
  if (!res.ok) return reply({ error_code: 'not_signed_in', msg: 'Not signed in' }, 401);
  const user = await res.json();
  if (!user?.id) return reply({ error_code: 'not_signed_in', msg: 'Not signed in' }, 401);
  const code = newCode();
  await must(await admin('/rest/v1/pairing_codes?on_conflict=user_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ code_hash: await hash(code), user_id: user.id, expires_at: new Date(Date.now() + MINUTES * 60000).toISOString() }),
  }));
  return reply({ code, minutes: MINUTES });
}

async function redeem(raw: unknown) {
  const invalid = () => reply({ error_code: 'code_invalid', msg: 'Invalid or expired code' }, 403);
  const code = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== LENGTH) return invalid();
  // Suppression et lecture en une seule requête : un code ne sert qu'une fois.
  const rows = await (await must(await admin(`/rest/v1/pairing_codes?code_hash=eq.${await hash(code)}&expires_at=gt.${new Date().toISOString()}`, {
    method: 'DELETE', headers: { Prefer: 'return=representation' },
  }))).json();
  if (!rows.length) return invalid();
  const user = await (await must(await admin(`/auth/v1/admin/users/${rows[0].user_id}`))).json();
  const link = await (await must(await admin('/auth/v1/admin/generate_link', {
    method: 'POST', body: JSON.stringify({ type: 'magiclink', email: user.email }),
  }))).json();
  return reply({ token_hash: link.hashed_token });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply({ msg: 'Method not allowed' }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.action === 'create') return await create(req);
    if (body?.action === 'redeem') return await redeem(body.code);
    return reply({ msg: 'Unknown action' }, 400);
  } catch (e) {
    console.error(e);
    return reply({ msg: 'Server error' }, 500);
  }
});
