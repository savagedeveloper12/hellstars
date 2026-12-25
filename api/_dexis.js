// Dexis API: /api/moe-job?dx=1 üzerinden çalışır (Vercel'in fonksiyon sınırını aşmamak için ayrı fonksiyon açılmadı).
// Giriş: Discord hesabı (moe-login.js / moe-cb.js içinden, dx- ön ekli state). Hesap listesini bot tutar. Oturum çerezi imzalıdır;
// her işlemde bot hesabın hâlâ var olduğunu kontrol eder, yani hesap silinince erişim hemen düşer.
const { E, rest, sign } = require('./_lib');

const OPS = ['logout', 'me', 'users', 'job', 'list', 'create', 'delete', 'status', 'start', 'stop', 'restart', 'logs', 'clear-log', 'exec',
  'files', 'read', 'write', 'rm', 'cfg-set', 'env-set', 'env-del', 'upload-part', 'upload-done', 'backups', 'restore'];
const NAME_RE = /^[a-z0-9_-]{2,20}$/;
const COOKIE = 'dx';
const DX_OWNERS = ['228971558972948491']; // Dexis sahibi (hesap değiştirebilir, herkesin botunu görür)
const AGE = 12 * 3600;

const crypto = require('node:crypto');
function session(req) {
  const m = /(?:^|;\s*)dx=([^;]+)/.exec(req.headers.cookie || ''); if (!m) return null;
  const [name, role, exp, sig] = m[1].split('.');
  if (!name || !role || !exp || !sig || !NAME_RE.test(name)) return null;
  const good = sign(`dx:${name}.${role}.${exp}`);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  if (Number(exp) < Date.now()) return null;
  return { name, owner: role === 'o' };
}
const setCookie = (v, age) => `${COOKIE}=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;

async function waitJob(id, ms) {
  const end = Date.now() + ms;
  for (let d = 80; Date.now() < end; d = Math.min(200, d + 30)) {
    await new Promise((x) => setTimeout(x, d));
    const j = (await rest('GET', 'jobs', `id=eq.${id}&select=id,status,result,payload`))?.[0];
    if (j && (j.status === 'done' || j.status === 'error')) return j;
  }
  return null;
}

/** Discord girişi doğrulandıktan sonra moe-cb.js çağırır: bot hesabı var mı diye bakar, çerezi verir */
async function after(me, res) {
  try {
    const isOwner = me.id === E.OWNER_DISCORD_ID || DX_OWNERS.includes(me.id);
    const r = await rest('POST', 'jobs', '', { type: 'dexis', payload: { op: 'discord-login', id: me.id, owner: isOwner } }, 'return=representation');
    const j = await waitJob(r[0].id, 9000);
    if (!j) return res.redirect(302, '/dexis?hata=bot');
    if (j.status === 'error') return res.redirect(302, '/dexis?hata=erisim');
    const v = `${j.result.name}.${isOwner ? 'o' : 'u'}.${Date.now() + AGE * 1000}`;
    res.setHeader('Set-Cookie', [setCookie(`${v}.${sign(`dx:${v}`)}`, AGE), 'moe_state=; Path=/; Max-Age=0']);
    return res.redirect(302, '/dexis');
  } catch { return res.redirect(302, '/dexis?hata=1'); }
}

const handler = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST' || req.headers['x-dx'] !== '1') return res.status(400).json({ error: 'geçersiz istek' });
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const op = String(body.op ?? '');
    if (!OPS.includes(op)) return res.status(400).json({ error: 'geçersiz işlem' });

    if (op === 'logout') { res.setHeader('Set-Cookie', setCookie('', 0)); return res.status(200).json({ ok: true }); }

    const ses = session(req);
    if (!ses) return res.status(401).json({ error: 'oturum yok' });
    // Sahip istersen başka bir hesabın adına işlem yapabilir (as); diğerleri sadece kendi hesabında
    const asName = ses.owner && NAME_RE.test(String(body.as ?? '')) ? String(body.as) : ses.name;
    const user = asName;

    if (op === 'job') { // yavaş işin sonucunu sor (sadece kendi işin)
      const j = (await rest('GET', 'jobs', `id=eq.${Number(body.id) || 0}&type=eq.dexis&select=id,status,result,payload`))?.[0];
      if (!j || j.payload?.user !== user) return res.status(404).json({ error: 'iş yok' });
      if (j.status === 'done') return res.status(200).json({ id: j.id, status: 'done', result: j.result });
      if (j.status === 'error') return res.status(200).json({ id: j.id, status: 'error', error: j.result?.error || 'hata' });
      return res.status(200).json({ id: j.id, status: j.status });
    }

    const { op: _o, user: _u, as: _a, owner: _w, ...rest_ } = body;
    const payload = { ...rest_, op, user, owner: ses.owner };
    const r = await rest('POST', 'jobs', '', { type: 'dexis', payload }, 'return=representation');
    const j = await waitJob(r[0].id, op === 'upload-done' || op === 'restart' || op === 'restore' ? 8000 : 6000);
    if (!j) return res.status(200).json({ id: r[0].id, pending: true });
    if (j.status === 'error') {
      const msg = j.result?.error || 'hata';
      return res.status(msg === 'Hesap bulunamadı' ? 401 : 400).json({ error: msg });
    }
    const result = op === 'me' ? { ...j.result, owner: ses.owner, realName: ses.name } : j.result;
    return res.status(200).json({ id: j.id, status: 'done', result });
  } catch (e) { res.status(500).json({ error: e.message }); }
};
module.exports = handler;
module.exports.after = after;
