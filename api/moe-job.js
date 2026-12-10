const { owner, rest } = require('./_lib');
const ALLOWED = ['restart', 'backup', 'reload', 'panic', 'say', 'send', 'lookup', 'punish', 'modlists', 'warn-clear', 'warn-clear-all', 'unban', 'unban-all', 'unmute', 'unmute-all', 'notes-save', 'update-apply', 'update-stage', 'update-rollback', 'update-diff', 'sched-save', 'scan', 'roles', 'rolemembers', 'muzik-token', 'muzik-token-clear', 'muzik-token2', 'muzik-token2-clear', 'muzik-token3', 'muzik-token3-clear', 'muzik-stay', 'muzik-logroom', 'muzik-secret', 'muzik-cookies', 'muzik-conf', 'muzik-ctl'];
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      if (!owner(req, res)) return;
      const r = await rest('GET', 'jobs', `id=eq.${Number(req.query.id) || 0}`);
      return res.status(200).json(r?.[0] ?? null);
    }
    if (!owner(req, res, { write: true })) return;
    const { type, payload } = req.body || {};
    if (!ALLOWED.includes(type)) return res.status(400).json({ error: 'geçersiz iş' });
    const r = await rest('POST', 'jobs', '', { type, payload: payload ?? {} }, 'return=representation');
    res.status(200).json({ id: r[0].id });
  } catch (e) { res.status(500).json({ error: e.message }); }
};
