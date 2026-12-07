// Panelden gelen site dosyalarını GitHub'a tek commit olarak yükler (Vercel kendiliğinden yayınlar).
// Gerekli ortam değişkenleri: GITHUB_TOKEN (Contents: Read and write), isteğe bağlı GITHUB_REPO, GITHUB_BRANCH
const { owner, E } = require('./_lib');

const REPO = E.GITHUB_REPO || 'savagedeveloper12/hellstars';
const BRANCH = E.GITHUB_BRANCH || 'main';
const TAG = 'Panel: ';
const MAX_TOTAL = 3.5e6;

async function gh(method, path, body) {
  const r = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
    method,
    headers: { Authorization: `Bearer ${E.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'hellstars-panel', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* boş */ }
  if (!r.ok) throw new Error(`GitHub ${r.status}${j?.message ? `: ${j.message}` : ''}`);
  return j;
}

function cleanPath(rel) {
  const p = String(rel ?? '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!p || p.includes('..') || p.includes('\0')) throw new Error(`Geçersiz yol: ${rel}`);
  if (/(^|\/)\./.test(p) || /(^|\/)node_modules(\/|$)/.test(p)) throw new Error(`Bu dosya yüklenemez: ${p}`);
  return p;
}

async function head() {
  const ref = await gh('GET', `/git/ref/heads/${BRANCH}`);
  const commit = await gh('GET', `/git/commits/${ref.object.sha}`);
  return { sha: ref.object.sha, tree: commit.tree.sha };
}

async function push(files, name) {
  if (!Array.isArray(files) || !files.length) throw new Error('Yüklenecek dosya yok');
  const list = files.map((f) => ({ path: cleanPath(f.path), b64: String(f.b64 ?? '') }));
  if (list.reduce((a, f) => a + f.b64.length * 0.75, 0) > MAX_TOTAL) throw new Error('Site dosyaları çok büyük');
  const h = await head();
  const tree = [];
  for (let i = 0; i < list.length; i += 5) {
    const part = await Promise.all(list.slice(i, i + 5).map(async (f) => {
      const b = await gh('POST', '/git/blobs', { content: f.b64, encoding: 'base64' });
      return { path: f.path, mode: '100644', type: 'blob', sha: b.sha };
    }));
    tree.push(...part);
  }
  const t = await gh('POST', '/git/trees', { base_tree: h.tree, tree });
  const msg = `${TAG}${String(name || 'güncelleme').slice(0, 80)} (${list.length} dosya)`;
  const c = await gh('POST', '/git/commits', { message: msg, tree: t.sha, parents: [h.sha] });
  await gh('PATCH', `/git/refs/heads/${BRANCH}`, { sha: c.sha });
  return { ok: true, sha: c.sha, files: list.length };
}

/** Zip'teki site dosyalarının GitHub'daki şu anki hâli (panelde fark göstermek için) */
async function diff(paths) {
  const out = [];
  for (const raw of (Array.isArray(paths) ? paths : []).slice(0, 60)) {
    let p; try { p = cleanPath(raw); } catch (e) { out.push({ path: String(raw), state: 'blocked', why: e.message }); continue; }
    try {
      const j = await gh('GET', `/contents/${p.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(BRANCH)}`);
      const o = { path: p, state: 'exists', sha: j.sha, git: true, size: j.size };
      if (j.encoding === 'base64' && j.size <= 150e3 && /\.(js|json|md|txt|html|css|sql)$/i.test(p)) o.old = Buffer.from(j.content, 'base64').toString('utf8');
      out.push(o);
    } catch (e) { out.push(/ 404/.test(e.message) ? { path: p, state: 'new' } : { path: p, state: 'error', why: e.message }); }
  }
  return { files: out };
}

/** Seçilen panel commit'inden önceki hâle dönen yeni bir commit atar */
async function rollback(sha) {
  if (!/^[0-9a-f]{7,40}$/.test(String(sha))) throw new Error('Geçersiz commit');
  const target = await gh('GET', `/git/commits/${sha}`);
  if (!target.message.startsWith(TAG)) throw new Error('Sadece panelden yapılan güncellemeler geri alınır');
  const parent = await gh('GET', `/git/commits/${target.parents[0].sha}`);
  const h = await head();
  const c = await gh('POST', '/git/commits', { message: `${TAG}Geri alındı: ${target.message.slice(TAG.length, TAG.length + 70)}`, tree: parent.tree.sha, parents: [h.sha] });
  await gh('PATCH', `/git/refs/heads/${BRANCH}`, { sha: c.sha });
  return { ok: true, sha: c.sha };
}

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      if (!owner(req, res)) return;
      if (!E.GITHUB_TOKEN) return res.status(200).json({ configured: false });
      const list = await gh('GET', `/commits?sha=${BRANCH}&per_page=25`);
      const commits = list.filter((c) => c.commit.message.startsWith(TAG)).slice(0, 8)
        .map((c) => ({ sha: c.sha, msg: c.commit.message, at: c.commit.author?.date, back: c.commit.message.startsWith(`${TAG}Geri alındı`) }));
      return res.status(200).json({ configured: true, commits });
    }
    if (!owner(req, res, { write: true })) return;
    if (!E.GITHUB_TOKEN) return res.status(400).json({ error: 'GITHUB_TOKEN tanımlı değil' });
    const { action, files, name, sha } = req.body || {};
    if (action === 'push') return res.status(200).json(await push(files, name));
    if (action === 'diff') return res.status(200).json(await diff(req.body.paths));
    if (action === 'rollback') return res.status(200).json(await rollback(sha));
    res.status(400).json({ error: 'geçersiz işlem' });
  } catch (e) { res.status(500).json({ error: e.message }); }
};
