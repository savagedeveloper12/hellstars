const { owner, rest, sb } = require('./_lib');
module.exports = async (req, res) => {
  if (!owner(req, res, { write: req.method !== 'GET' })) return;
  try {
    const name = String(req.query.name || '');
    if (!/^(bot|site)-[\d-]+\.hsb$/.test(name)) return res.status(400).json({ error: 'geçersiz ad' });
    if (req.method === 'DELETE') {
      await sb('DELETE', '/storage/v1/object/backups', { body: { prefixes: [name] } });
      await rest('DELETE', 'backups', `name=eq.${name}`);
      return res.status(200).json({ ok: true });
    }
    const r = await sb('GET', `/storage/v1/object/backups/${name}`, { raw: true });
    if (!r.ok) return res.status(404).json({ error: 'yok' });
    res.setHeader('Content-Type', 'application/octet-stream');
    res.status(200).send(Buffer.from(await r.arrayBuffer()));
  } catch (e) { res.status(500).json({ error: e.message }); }
};
