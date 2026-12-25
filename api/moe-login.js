const crypto = require('node:crypto');
const { E, SITE, sign } = require('./_lib');
module.exports = (req, res) => {
  const n = (req.query && req.query.dx !== undefined ? 'dx-' : '') + crypto.randomBytes(16).toString('base64url');
  res.setHeader('Set-Cookie', `moe_state=${n}.${sign(n)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  const u = new URL('https://discord.com/api/oauth2/authorize');
  u.search = new URLSearchParams({ client_id: E.DISCORD_CLIENT_ID, redirect_uri: `${SITE}/moe/giris/cb`, response_type: 'code', scope: 'identify', state: n, ...(n.startsWith('dx-') ? {} : { prompt: 'none' }) });
  res.redirect(302, u.toString());
};
