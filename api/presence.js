// Herkese açık profil kartı verisi (sahibin Discord durumu). Veri botun Supabase'e yazdığı 'presence' kaydından gelir.
const { rest } = require('./_lib');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'public, s-maxage=3, stale-while-revalidate=15');
  try {
    const r = await rest('GET', 'kv', 'key=eq.presence&select=value,updated_at');
    const row = r?.[0];
    if (!row) return res.status(200).json({ success: false });
    // Bot 5 dakikadan uzun süredir veri göndermiyorsa durumu bilinmiyor say
    if (Date.now() - new Date(row.updated_at).getTime() > 5 * 60000) return res.status(200).json({ success: false });
    res.status(200).json({ success: true, data: row.value });
  } catch { res.status(200).json({ success: false }); }
};
