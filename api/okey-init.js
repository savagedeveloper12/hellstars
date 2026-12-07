// Okey Activity: GET -> istemci ayarları, POST {code} -> Discord OAuth kodunu access_token'a çevirir.
module.exports = async (req, res) => {
  const E = process.env;
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'POST') {
      const code = req.body && req.body.code;
      if (!code || typeof code !== 'string') return res.status(400).json({ error: 'kod yok' });
      const r = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: E.DISCORD_CLIENT_ID, client_secret: E.DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code }),
      });
      if (!r.ok) return res.status(502).json({ error: 'Discord girişi reddedildi' });
      const { access_token: accessToken } = await r.json();
      return res.status(200).json({ access_token: accessToken });
    }
    return res.status(200).json({
      clientId: E.DISCORD_CLIENT_ID || '',
      supabaseUrl: (E.SUPABASE_URL || '').replace(/\/+$/, ''),
      anonKey: E.SUPABASE_ANON_KEY || '',
    });
  } catch (e) { return res.status(500).json({ error: 'sunucu hatası' }); }
};
