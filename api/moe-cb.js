const { E, SITE, sign, makeSession, cookie } = require('./_lib');
module.exports = async (req, res) => {
  const isDx = String(req.query.state || '').startsWith('dx-');
  const fail = () => res.redirect(302, isDx ? '/dexis?hata=1' : '/moe?hata=1');
  try {
    const { code, state } = req.query;
    const m = /(?:^|;\s*)moe_state=([^;]+)/.exec(req.headers.cookie || '');
    if (!code || !state || !m) return fail();
    const [n, sig] = m[1].split('.');
    if (n !== state || sig !== sign(n)) return fail();
    const tr = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: E.DISCORD_CLIENT_ID, client_secret: E.DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code, redirect_uri: `${SITE}/moe/giris/cb` }),
    });
    if (!tr.ok) return fail();
    const { access_token: tok } = await tr.json();
    const me = await (await fetch('https://discord.com/api/users/@me', { headers: { Authorization: `Bearer ${tok}` } })).json();
    if (isDx) { if (!me?.id) return fail(); return require('./_dexis').after(me, res); }
    if (!me?.id || me.id !== E.OWNER_DISCORD_ID) return res.redirect(302, '/moe?hata=erisim');
    res.setHeader('Set-Cookie', [`moe=${makeSession(me.id).replace(/;/g, '')}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${12 * 3600}`, 'moe_state=; Path=/; Max-Age=0']);
    res.redirect(302, '/moe');
  } catch { fail(); }
};
