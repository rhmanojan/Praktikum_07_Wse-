const crypto = require('node:crypto');
const { HttpError } = require('./errors.cjs');
const sessions = new Map();
const attempts = new Map();
const TTL = 15 * 60 * 1000;
const required = ['ADMIN_PASSWORD', 'READER_PASSWORD'];
for (const key of required) {
  if (!process.env[key] || process.env[key].length < 12)
    throw new Error(`Konfigurasi ${key} belum ada/minimal 12 karakter.`);
}
const users = [
  { username: 'admin', role: 'admin', password: process.env.ADMIN_PASSWORD },
  { username: 'pembaca', role: 'reader', password: process.env.READER_PASSWORD }
].map(u => {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(u.password, salt, 64);
  return { username: u.username, role: u.role, salt, hash };
});
function digest(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}
function login(req, res) {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string' ||
    username.length > 60 || password.length > 200)
    throw new HttpError(400, 'INVALID_LOGIN', 'Kredensial tidak valid.');
  const ip = req.ip || 'local', now = Date.now();
  const previous = attempts.get(ip);
  if (previous && previous.until > now && previous.count >= 5)
    throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Coba lagi nanti.');
  const user = users.find(u => u.username === username);
  const salt = user ? user.salt : Buffer.alloc(16);
  const hash = user ? user.hash : crypto.scryptSync('dummy-password', salt, 64);
  const actual = crypto.scryptSync(password, salt, 64);
  if (!user || !crypto.timingSafeEqual(actual, hash)) {
    const count = previous && previous.until > now ? previous.count + 1 : 1;
    attempts.set(ip, { count, until: now + 60_000 });
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Username/password salah.');
  }
  attempts.delete(ip);
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(digest(token), { username, role: user.role, expiresAt: now + TTL });
  res.set('Cache-Control', 'no-store').json({ success: true, data: {
    access_token: token, token_type: 'Bearer', expires_in: TTL / 1000, role: user.role
  } });
}
function requireAuth(req, res, next) {
  const match = /^Bearer ([a-f0-9]{64})$/i.exec(req.get('Authorization') || '');
  if (!match) {
    res.set('WWW-Authenticate', 'Bearer');
    throw new HttpError(401, 'TOKEN_REQUIRED', 'Bearer token diperlukan.');
  }
  const key = digest(match[1]), session = sessions.get(key);
  if (!session || session.expiresAt <= Date.now()) {
    sessions.delete(key);
    res.set('WWW-Authenticate', 'Bearer error="invalid_token"');
    throw new HttpError(401, 'INVALID_TOKEN', 'Token salah atau kedaluwarsa.');
  }
  req.user = { username: session.username, role: session.role };
  req.sessionKey = key;
  next();
}
function adminOnly(req, res, next) {
  if (req.user?.role !== 'admin')
    throw new HttpError(403, 'FORBIDDEN', 'Hanya admin dapat mengubah katalog.');
  next();
}
function logout(req, res) {
  sessions.delete(req.sessionKey); res.status(204).end();
}
module.exports = { login, requireAuth, adminOnly, logout };
