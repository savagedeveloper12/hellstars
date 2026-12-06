const crypto = require('node:crypto');
const E = process.env;
const SITE = (E.SITE_URL || 'https://www.hellstars.net').replace(/\/+$/, '');

async function sb(method, path, { body, headers = {}, raw = false } = {}) {
  const r = await fetch(`${E.SUPABASE_URL.replace(/\/+$/, '')}${path}`, {
    method, headers: { apikey: E.SUPABASE_SERVICE_KEY, Authorization: `Bearer ${E.SUPABASE_SERVICE_KEY}`, 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : (typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)),
  });
  if (raw) return r;
  if (!r.ok) throw new Error(`db ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const rest = (m, t, q = '', body, prefer) => sb(m, `/rest/v1/${t}${q ? `?${q}` : ''}`, { body, headers: prefer ? { Prefer: prefer } : {} });

const sign = (v) => crypto.createHmac('sha256', E.SESSION_SECRET).update(v).digest('base64url');
function makeSession(id) { const v = `${id}.${Date.now() + 12 * 3600e3}`; return `${v}.${sign(v)}`; }
function readSession(req) {
  const m = /(?:^|;\s*)moe=([^;]+)/.exec(req.headers.cookie || ''); if (!m) return null;
  const [id, exp, sig] = m[1].split('.');
  if (!id || !exp || !sig) return null;
  const good = sign(`${id}.${exp}`);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  if (Number(exp) < Date.now() || id !== E.OWNER_DISCORD_ID) return null;
  return id;
}
/** Sadece sahip: oturum + özel başlık (CSRF) kontrolü */
function owner(req, res, { write = false } = {}) {
  if (!readSession(req) || (write && req.headers['x-moe'] !== '1')) { res.status(401).json({ error: 'yetkisiz' }); return false; }
  return true;
}
const cookie = (v, age) => `moe=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
module.exports = { E, SITE, sb, rest, sign, makeSession, readSession, owner, cookie };
