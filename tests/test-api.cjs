const BASE = 'https://localhost:3543';
const checks = [];
async function send(method, endpoint, token, body) {
  const res = await fetch(BASE + endpoint, {
    method, headers: { Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(5000)
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}
function check(name, actual, expected) {
  const ok = actual === expected;
  checks.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${actual} (harapan ${expected})`);
}
async function main() {
  check('health', (await send('GET', '/health')).status, 200);
  check('REST tanpa token', (await send('GET', '/api/buku')).status, 401);
  check('GraphQL tanpa token', (await send('POST', '/graphql', null, {query:'{buku{id}}'})).status, 401);
  async function login(user, pass) {
    return send('POST', '/auth/login', null, { username: user, password: pass });
  }
  const reader = await login('pembaca', process.env.READER_PASSWORD);
  check('login pembaca', reader.status, 200);
  const r = reader.data.data.access_token;
  check('REST baca reader', (await send('GET', '/api/buku', r)).status, 200);
  check('REST tulis reader ditolak', (await send('POST', '/api/buku', r,
    { judul: 'Ditolak', tersedia: true })).status, 403);
  const qr = await send('POST', '/graphql', r, {query:'query { buku { judul } }'});
  check('GraphQL baca reader', qr.status, 200);
  check('GraphQL array reader', Array.isArray(qr.data?.data?.buku), true);
  const denied = await send('POST', '/graphql', r, {query:
    'mutation { tambahBuku(input:{judul:"Ditolak", tersedia:true}) { id } }'});
  check('GraphQL mutation reader error', denied.data?.errors?.[0]?.extensions?.code, 'FORBIDDEN');
  const admin = await login('admin', process.env.ADMIN_PASSWORD);
  check('login admin', admin.status, 200);
  const a = admin.data.data.access_token;
  const made = await send('POST', '/graphql', a, {query:
    'mutation ($input: BukuInput!) { tambahBuku(input:$input) { id judul } }',
    variables:{ input:{judul:'Buku Uji GraphQL',tersedia:true} } });
  check('GraphQL admin tambah', made.status, 200);
  const id = made.data?.data?.tambahBuku?.id;
  check('Data baru ada', Boolean(id), true);
  check('REST melihat hasil GraphQL', (await send('GET', `/api/buku/${id}`, r)).status, 200);
  check('REST admin hapus', (await send('DELETE', `/api/buku/${id}`, a)).status, 204);
  check('GraphQL variabel salah', (await send('POST', '/graphql', a,
    {query:'query($x: Int!) { buku { id } }',variables:{x:'salah'}})).status, 400);
  check('Logout', (await send('POST', '/auth/logout', a)).status, 204);
  check('Token dicabut', (await send('GET','/api/buku',a)).status, 401);
  console.log(`HASIL: ${checks.filter(Boolean).length}/${checks.length} PASS`);
  if (checks.includes(false)) process.exitCode = 1;
}
main().catch(err => { console.error('ERROR:', err.message); process.exitCode = 1; });
