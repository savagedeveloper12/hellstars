const { owner, rest, sb } = require('./_lib');
const Q = {
  snapshot: () => rest('GET', 'kv', 'key=eq.snapshot&select=value,updated_at'),
  logs: () => rest('GET', 'logs', 'order=id.desc&limit=200'),
  updates: () => rest('GET', 'updates', 'order=id.desc&limit=30'),
  backups: () => rest('GET', 'backups', 'order=created_at.desc&limit=10'),
  jobs: () => rest('GET', 'jobs', 'select=*&order=id.desc&limit=200'),
  transcripts: () => rest('GET', 'transcripts', 'select=token,expires_at,created_at,data->>number,data->>type&order=created_at.desc&limit=30'),
};

const CATS = ['message', 'reaction', 'member', 'moderation', 'voice', 'channel', 'role', 'server', 'emoji', 'invite', 'thread', 'webhook', 'event', 'automod', 'ticket', 'guard', 'command'];
const num = (v) => (/^\d{1,15}$/.test(String(v ?? '')) ? String(v) : '');
/** Discord log kopyaları: filtre, arama, sayfalama (before/after) */
function dcQuery(q) {
  const f = ['select=*', 'order=id.desc'];
  f.push(`limit=${Math.min(200, Math.max(1, Number(q.limit) || 60))}`);
  const cats = String(q.cats || '').split(',').filter((c) => CATS.includes(c));
  if (cats.length) f.push(`category=in.(${cats.join(',')})`);
  const text = String(q.q || '').replace(/[^\p{L}\p{N}\s@#._:-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (text) f.push(`search=ilike.*${encodeURIComponent(text)}*`);
  if (num(q.before)) f.push(`id=lt.${num(q.before)}`);
  if (num(q.after)) f.push(`id=gt.${num(q.after)}`);
  const h = Number(q.hours);
  if (h > 0 && h <= 24 * 365) f.push(`created_at=gte.${encodeURIComponent(new Date(Date.now() - h * 3600e3).toISOString())}`);
  return f.join('&');
}
async function dcStats(q) {
  const h = Number(q.hours);
  const since = h > 0 && h <= 24 * 365 ? `&created_at=gte.${encodeURIComponent(new Date(Date.now() - h * 3600e3).toISOString())}` : '';
  const rows = await rest('GET', 'dclogs', `select=category&order=id.desc&limit=8000${since}`);
  const counts = {};
  for (const r of rows || []) counts[r.category] = (counts[r.category] || 0) + 1;
  const head = await sb('GET', '/rest/v1/dclogs?select=id&limit=1', { headers: { Prefer: 'count=exact', Range: '0-0' }, raw: true });
  const total = Number(/\/(\d+)$/.exec(head.headers.get('content-range') || '')?.[1] ?? 0);
  return { counts, total, shown: rows?.length ?? 0 };
}
module.exports = async (req, res) => {
  if (!owner(req, res)) return;
  if (req.query.k === 'all') {
    // Tüm panel verisi tek istekte (tek fonksiyon çağrısı, sorgular paralel)
    const keys = Object.keys(Q).filter((k) => k !== 'jobs');
    const r = await Promise.allSettled(keys.map((k) => Q[k]()));
    return res.status(200).json(Object.fromEntries(keys.map((k, i) => [k, r[i].status === 'fulfilled' ? r[i].value : null])));
  }
  if (req.query.k === 'dclogs' || req.query.k === 'dcstats') {
    try { return res.status(200).json(req.query.k === 'dclogs' ? await rest('GET', 'dclogs', dcQuery(req.query)) : await dcStats(req.query)); } catch (e) { return res.status(500).json({ error: e.message }); }
  }
  const f = Q[req.query.k];
  if (!f) return res.status(400).json({ error: 'geçersiz' });
  try { res.status(200).json(await f()); } catch (e) { res.status(500).json({ error: e.message }); }
};
