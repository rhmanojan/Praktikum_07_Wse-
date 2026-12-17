let token = null;
let role = null;
const $ = (id) => document.getElementById(id);
function setStatus(message) { $('status').textContent = message; }
async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}) }
  });
  const text = await res.text();
  let body = null;
  try { if (text) body = JSON.parse(text); } catch { throw Error('Respons bukan JSON.'); }
  if (!res.ok) throw Error(body?.error?.message || `HTTP ${res.status}`);
  return body;
}
function renderBooks(items) {
  $('books').replaceChildren();
  if (items.length === 0) { setStatus('Tidak ada buku yang cocok.'); return; }
  for (const b of items) {
    const li = document.createElement('li');
    li.textContent = `${b.id} · ${b.judul} · ${b.tersedia ? 'Tersedia' : 'Tidak tersedia'}`;
    $('books').appendChild(li);
  }
  setStatus(`${items.length} buku ditemukan melalui ${$('mode').value.toUpperCase()}.`);
}
async function loadBooks() {
  if (!token) return;
  setStatus('Memuat data...'); $('load').disabled = true;
  try {
    const q = $('search').value.trim();
    let items;
    if ($('mode').value === 'rest') {
      const result = await api(`/api/buku?q=${encodeURIComponent(q)}`);
      items = result.data;
    } else {
      const query = 'query Katalog($q: String) { buku(q: $q) { id judul tersedia } }';
      const result = await api('/graphql', {
        method: 'POST', body: JSON.stringify({ query, variables: { q } })
      });
      if (result.errors?.length) throw Error(result.errors[0].message);
      items = result.data.buku;
    }
    if (!Array.isArray(items)) throw Error('Struktur data tidak sesuai.');
    renderBooks(items);
  } catch (err) { setStatus(`Gagal: ${err.message}`); }
  finally { $('load').disabled = !token; }
}
$('login').addEventListener('click', async () => {
  try {
    const result = await api('/auth/login', {
      method: 'POST', body: JSON.stringify({
        username: $('username').value, password: $('password').value
      })
    });
    token = result.data.access_token; role = result.data.role;
    $('password').value = '';
    $('account').textContent = `Login sebagai ${$('username').value} (${role})`;
    $('logout').disabled = false; $('load').disabled = false;
    $('adminPanel').hidden = role !== 'admin';
    await loadBooks();
  } catch (err) { $('account').textContent = `Login gagal: ${err.message}`; }
});
$('logout').addEventListener('click', async () => {
  try { if (token) await api('/auth/logout', { method: 'POST' }); }
  catch { /* Hapus kredensial lokal walaupun server tidak dapat dijangkau. */ }
  token = null; role = null;
  $('logout').disabled = true; $('load').disabled = true;
  $('adminPanel').hidden = true; $('books').replaceChildren();
  $('account').textContent = 'Belum login'; setStatus('Login untuk memulai.');
});
$('load').addEventListener('click', loadBooks);
$('mode').addEventListener('change', () => { if (token) loadBooks(); });
$('add').addEventListener('click', async () => {
  if (role !== 'admin') return;
  const input = { judul: $('judul').value, tersedia: $('tersedia').checked };
  try {
    if ($('mode').value === 'rest') {
      await api('/api/buku', { method: 'POST', body: JSON.stringify(input) });
    } else {
      const query = 'mutation Tambah($input: BukuInput!) { tambahBuku(input: $input) { id } }';
      const result = await api('/graphql', {
        method: 'POST', body: JSON.stringify({ query, variables: { input } })
      });
      if (result.errors?.length) throw Error(result.errors[0].message);
    }
    $('judul').value = ''; await loadBooks();
  } catch (err) { setStatus(`Gagal menambah: ${err.message}`); }
});
