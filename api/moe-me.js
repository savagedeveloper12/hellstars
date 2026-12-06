const { readSession } = require('./_lib');
module.exports = (req, res) => res.status(200).json({ ok: Boolean(readSession(req)) });
