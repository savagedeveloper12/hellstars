const { owner, rest } = require('./_lib');
const ALLOWED = ['bot-profile', 'bot-profile-get', 'panels-refresh', 'restart', 'backup', 'reload', 'panic', 'say', 'send', 'lookup', 'punish', 'modlists', 'warn-clear', 'warn-clear-all', 'unban', 'unban-all', 'unmute', 'unmute-all', 'notes-save', 'update-apply', 'update-stage', 'update-rollback', 'update-diff', 'sched-save', 'scan', 'roles', 'rolemembers', 'hg', 'cfg', 'muzik-token', 'muzik-token-clear', 'muzik-token2', 'muzik-token2-clear', 'muzik-token3', 'muzik-token3-clear', 'muzik-stay', 'muzik-logroom', 'muzik-secret', 'muzik-cookies', 'muzik-conf', 'muzik-ctl', 'robrun-token', 'robrun-token-clear', 'robrun-conf', 'robrun-ctl'];
const SLOW = ['panels-refresh', 'update-apply', 'update-stage', 'backup', 'unban-all', 'unmute-all', 'scan'];
module.exports = async (req, res) => {
  if (req.query && req.query.dx !== undefined) return require('./_dexis')(req, res); // /dexis hesabı: ayrı giriş, ayrı işlem listesi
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
    const id = r[0].id;
    // Kısa işlerde sonucu burada bekleyip tek yanıtta ver: tarayıcının tekrar tekrar sorması gerekmez
    if (!SLOW.includes(type)) {
      const end = Date.now() + 6000;
      for (let d = 60; Date.now() < end; d = Math.min(140, d + 20)) {
        await new Promise((x) => setTimeout(x, d));
        const j = (await rest('GET', 'jobs', `id=eq.${id}&select=id,status,result`))?.[0];
        if (j && (j.status === 'done' || j.status === 'error')) return res.status(200).json({ id, status: j.status, result: j.result });
      }
    }
    res.status(200).json({ id });
  } catch (e) { res.status(500).json({ error: e.message }); }
};
