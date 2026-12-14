// Herkese açık profil kartı verisi (sahibin Discord durumu). Veri botun Supabase'e yazdığı 'presence' kaydından gelir.
// Aynı adres ziyaretçi sayacını da yürütür (?visit=1): Vercel'in 12 fonksiyon sınırı yüzünden ayrı dosya açılmadı.
const { rest } = require('./_lib');

const BOT = /bot|crawl|spider|preview|facebookexternalhit|discord|slack|telegram|whatsapp|curl|wget|headless/i;

async function visits(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const r = await rest('GET', 'kv', 'key=eq.visits&select=value');
    let n = Number(r?.[0]?.value?.n) || 0;
    let mine = null;
    // seen=0: bu tarayıcı daha önce sayılmamış. Bot/önizleme isteklerini sayma.
    if (req.query.seen === '0' && !BOT.test(req.headers['user-agent'] || '')) {
      n += 1; mine = n;
      await rest('POST', 'kv', 'on_conflict=key', [{ key: 'visits', value: { n }, updated_at: new Date().toISOString() }], 'resolution=merge-duplicates,return=minimal');
    }
    res.status(200).json({ success: true, total: n, mine });
  } catch { res.status(200).json({ success: false }); }
}

module.exports = async (req, res) => {
  if (req.query && req.query.visit === '1') return visits(req, res);
  res.setHeader('Cache-Control', 'public, s-maxage=3, stale-while-revalidate=15');
  try {
    const r = await rest('GET', 'kv', 'key=eq.presence&select=value,updated_at');
    const row = r?.[0];
    if (!row) return res.status(200).json({ success: false });
    // Bot 5 dakikadan uzun süredir veri göndermiyorsa durumu bilinmiyor say
    // Bot kapalıyken kart boş kalmasın: son bilinen profil (ad, resim, rozet) çevrimdışı olarak gösterilir
    if (Date.now() - new Date(row.updated_at).getTime() > 5 * 60000) return res.status(200).json({ success: true, stale: true, data: { ...row.value, discord_status: 'offline', activities: [], listening_to_spotify: false, spotify: null } });
    res.status(200).json({ success: true, data: row.value });
  } catch { res.status(200).json({ success: false }); }
};
