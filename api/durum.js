// Herkese açık sağlık kontrolü: UptimeRobot gibi bir ücretsiz ping servisi bu adrese bakar.
// Bot son 3 dakikada panele veri yazdıysa 200, yazmadıysa 503 döner (servis seni telefona/e-postaya uyarır).
const { rest } = require('./_lib');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const r = await rest('GET', 'kv', 'key=eq.snapshot&select=updated_at');
    const age = r?.[0] ? Math.round((Date.now() - new Date(r[0].updated_at).getTime()) / 1000) : null;
    const ok = age !== null && age < 180;
    res.status(ok ? 200 : 503).json({ ok, age });
  } catch { res.status(503).json({ ok: false, age: null }); }
};
