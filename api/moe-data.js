const { owner, rest } = require('./_lib');
const Q = {
  snapshot: () => rest('GET', 'kv', 'key=eq.snapshot&select=value,updated_at'),
  logs: () => rest('GET', 'logs', 'order=id.desc&limit=200'),
  updates: () => rest('GET', 'updates', 'order=id.desc&limit=30'),
  backups: () => rest('GET', 'backups', 'order=created_at.desc&limit=10'),
  transcripts: () => rest('GET', 'transcripts', 'select=token,expires_at,created_at,data->>number,data->>type&order=created_at.desc&limit=30'),
};
module.exports = async (req, res) => {
  if (!owner(req, res)) return;
  if (req.query.k === 'all') {
    // Tüm panel verisi tek istekte (tek fonksiyon çağrısı, sorgular paralel)
    const keys = Object.keys(Q);
    const r = await Promise.allSettled(keys.map((k) => Q[k]()));
    return res.status(200).json(Object.fromEntries(keys.map((k, i) => [k, r[i].status === 'fulfilled' ? r[i].value : null])));
  }
  const f = Q[req.query.k];
  if (!f) return res.status(400).json({ error: 'geçersiz' });
  try { res.status(200).json(await f()); } catch (e) { res.status(500).json({ error: e.message }); }
};
