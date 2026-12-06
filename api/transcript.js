const { rest } = require('./_lib');
module.exports = async (req, res) => {
  try {
    const t = String(req.query.t || '');
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(t)) return res.status(200).json({ status: 'gone' });
    const r = await rest('GET', 'transcripts', `token=eq.${t}`);
    const row = r?.[0];
    if (!row) return res.status(200).json({ status: 'gone' });
    if (new Date(row.expires_at) < new Date()) { await rest('DELETE', 'transcripts', `token=eq.${t}`).catch(() => {}); return res.status(200).json({ status: 'gone' }); }
    res.status(200).json({ status: 'ok', expires: row.expires_at, data: row.data });
  } catch { res.status(500).json({ status: 'error' }); }
};
