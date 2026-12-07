// Hellstars Okey: Discord Activity istemcisi. Oyun mantığı botta, burası sadece masa ekranı.
(() => {
'use strict';
const Q = new URLSearchParams(location.search);
const inDiscord = Q.has('frame_id');
const px = (p) => (inDiscord ? '/.proxy' : '') + p;
const $ = (id) => document.getElementById(id);
const COLN = ['Sarı', 'Mavi', 'Siyah', 'Kırmızı'];
const REACT = ['😎', '👏', '😡', '😂', '🔥'];
const safe = (s) => String(s || '').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64);
const HUB = 'okey-hub';

let lateHello = 0, lateAt = 0;
let cfg = null, me = null, room = '', rt = null, S = null, mySeat = -1, offset = 0;
let rack = Array(24).fill(null), sel = null, hintId = null, newId = null, drag = null, waiting = false;
let ms = new Set(), staged = [];
const is101 = () => !!S && S.mode === '101';
let snd = true, gotState = false, overShown = '', lastErrAt = 0;

const toastEl = $('toast');
function toast(m) { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => toastEl.classList.remove('on'), 2200); }
function setH(el, h) { if (el._h !== h) { el._h = h; el.innerHTML = h; } }

/* ---------- ses ---------- */
let ac = null;
function tone(f, d, ty, v) { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.type = ty || 'triangle'; o.frequency.value = f; o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(v || 0.07, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d); o.start(); o.stop(ac.currentTime + d + 0.02); } catch (e) { /* ses yok */ } }
function sfx(k) {
  if (!snd) return;
  if (k === 'tap') tone(540, 0.08); else if (k === 'draw') tone(380, 0.1); else if (k === 'drop') tone(250, 0.12);
  else if (k === 'err') tone(150, 0.2, 'sawtooth', 0.05);
  else if (k === 'turn') { tone(660, 0.1); setTimeout(() => tone(880, 0.16), 110); }
  else if (k === 'tick') tone(900, 0.04, 'square', 0.03);
  else if (k === 'win') { tone(523, 0.15); setTimeout(() => tone(659, 0.15), 150); setTimeout(() => tone(784, 0.3), 300); }
  if ((k === 'drop' || k === 'turn') && navigator.vibrate) { try { navigator.vibrate(12); } catch (e) { /* titreşim yok */ } }
}

/* ---------- Discord (Embedded App SDK protokolü, elle) ---------- */
function dcConnect(clientId) {
  return new Promise((resolve, reject) => {
    const parent = window.opener || window.parent;
    const pending = new Map(); let ready = false;
    const to = setTimeout(() => reject(new Error('Discord bağlantısı kurulamadı (zaman aşımı). Etkinlik Discord içinde mi açıldı?')), 9000);
    const cmd = (name, args) => new Promise((res, rej) => { const nonce = crypto.randomUUID(); pending.set(nonce, { res, rej }); parent.postMessage([1, { cmd: name, args, nonce }], '*'); });
    window.addEventListener('message', (e) => {
      if (e.source !== parent || !Array.isArray(e.data)) return;
      const [op, p] = e.data;
      if (op === 2) { reject(new Error('Discord bağlantıyı kapattı: ' + ((p && (p.message || p.code)) || ''))); return; }
      if (op !== 1 || !p) return;
      if (p.cmd === 'DISPATCH' && p.evt === 'READY') { if (!ready) { ready = true; clearTimeout(to); resolve(cmd); } return; }
      const w = pending.get(p.nonce);
      if (w) { pending.delete(p.nonce); if (p.evt === 'ERROR') w.rej(new Error((p.data && p.data.message) || 'Discord hatası')); else w.res(p.data); }
    });
    parent.postMessage([0, { v: 1, encoding: 'json', client_id: clientId, frame_id: Q.get('frame_id') }], '*');
  });
}
async function getJson(url, body) {
  const r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return r.json();
}

/* ---------- Supabase Realtime (Phoenix) ---------- */
function makeRT(onMsg, onState) {
  const base = inDiscord ? `wss://${location.host}/.proxy/supabase` : cfg.supabaseUrl.replace(/^http/, 'ws').replace(/\/+$/, '');
  const url = `${base}/realtime/v1/websocket?apikey=${encodeURIComponent(cfg.anonKey)}&vsn=1.0.0`;
  const topics = new Set(); let ws = null, ref = 0, hb = null, open = false, retry = 1000;
  const push = (topic, event, payload) => { if (open) ws.send(JSON.stringify({ topic, event, payload, ref: String(++ref) })); };
  const join = (n) => push('realtime:' + n, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false }, access_token: cfg.anonKey });
  function connect() {
    ws = new WebSocket(url);
    ws.onopen = () => { open = true; retry = 1000; topics.forEach(join); clearInterval(hb); hb = setInterval(() => push('phoenix', 'heartbeat', {}), 25000); onState(true); };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.event === 'broadcast' && m.payload && m.payload.payload) onMsg(String(m.topic).replace(/^realtime:/, ''), m.payload.payload);
    };
    ws.onclose = () => { open = false; clearInterval(hb); onState(false); setTimeout(connect, retry); retry = Math.min(retry * 2, 10000); };
    ws.onerror = () => {};
  }
  return {
    start: connect,
    join(n) { topics.add(n); if (open) join(n); },
    send(n, payload) { push('realtime:' + n, 'broadcast', { type: 'broadcast', event: 'm', payload }); },
    isOpen: () => open,
  };
}
const roomTopic = () => 'okey-r-' + room;
function send(o) { if (rt) rt.send(roomTopic(), Object.assign({ uid: me.uid, name: me.name, av: me.av || null }, o)); }

/* ---------- gelen mesajlar ---------- */
function onMsg(topic, m) {
  if (topic !== roomTopic()) return;
  if (m.t === 'state') {
    gotState = true; S = m.s; offset = S.now - Date.now();
    mySeat = S.seats.findIndex((x) => x && !x.bot && x.uid === me.uid);
    waiting = false;
    if (!myTurn()) { ms = new Set(); staged = []; }
    if (mySeat < 0 && S.status !== 'playing' && S.seats.some((x) => !x || x.bot) && lateHello < 6 && Date.now() - lateAt > 800) { lateHello += 1; lateAt = Date.now(); send({ t: 'hello' }); }
    if (S.status !== 'over') overShown = '';
    render();
  } else if (m.t === 'hand' && m.to === me.uid) {
    setHand(m.tiles);
  } else if (m.t === 'react') {
    bubble(relOf(m.seat), m.e);
  } else if (m.t === 'err' && (!m.to || m.to === me.uid)) {
    toast(m.msg); sfx('err'); waiting = false;
    if (/bitmiyor/.test(m.msg)) { const r = $('rack'); if (r) { r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); } }
    if (Date.now() - lastErrAt > 1500) { lastErrAt = Date.now(); send({ t: 'hello' }); }
  }
}
function setHand(tiles) {
  const ids = new Set(tiles.map((t) => t.i));
  rack = rack.map((t) => (t && ids.has(t.i) ? t : null));
  const have = new Set(rack.filter(Boolean).map((t) => t.i));
  let added = null, nAdded = 0;
  tiles.forEach((t) => { if (!have.has(t.i)) { const k = rack.findIndex((x) => !x); if (k >= 0) { rack[k] = t; added = t.i; nAdded += 1; } } });
  if (nAdded === 1 && S && S.status === 'playing' && S.turn === mySeat && S.phase === 'discard') { newId = added; if (!is101()) sel = added; sfx('draw'); }
  if (sel !== null && !have.has(sel) && added === null) sel = null;
  hintId = null;
  const ownedIds = new Set(rack.filter(Boolean).map((t) => t.i));
  ms = new Set([...ms].filter((i) => ownedIds.has(i)));
  staged = staged.filter((g) => g.every((i) => ownedIds.has(i)));
  if (is101()) sel = ms.size === 1 ? [...ms][0] : null;
  if (!(drag && drag.moved)) renderRack();
  if (nAdded >= 10) { const r = $('rack'); r.classList.add('deal'); setTimeout(() => r.classList.remove('deal'), 1600); sfx('draw'); }
  renderBtns(); renderStaged();
}

/* ---------- yardımcılar (oyun görünümü) ---------- */
const base = () => (mySeat >= 0 ? mySeat : 0);
const seatAt = (rel) => (base() + rel) % 4;
const relOf = (seat) => (seat - base() + 4) % 4;
const isOk = (t) => S && !t.f && t.c === S.ok.c && t.n === S.ok.n;
const myTurn = () => S && S.status === 'playing' && S.turn === mySeat && mySeat >= 0;
function eff(t) { if (t.f) return { j: false, c: S.ok.c, n: S.ok.n }; if (isOk(t)) return { j: true }; return { j: false, c: t.c, n: t.n }; }
function useful(t, h) {
  const e = eff(t); if (e.j) return 100; let sc = 0; const gc = new Set();
  for (const u of h) {
    if (u.i === t.i) continue; const f = eff(u);
    if (f.j) { sc += 3; continue; }
    if (f.n === e.n && f.c !== e.c) { if (!gc.has(f.c)) { gc.add(f.c); sc += 2; } }
    else if (f.c === e.c) { const d = Math.abs(f.n - e.n); if (d === 1) sc += 3; else if (d === 2) sc += 1.5; else if (d === 0) sc += 0.7; else if (d === 12) sc += 1.5; }
  }
  return sc;
}
function findMelds(ts) {
  const pool = ts.slice(), melds = []; const nat = (t) => !isOk(t);
  for (let round = 0; round < 8; round += 1) {
    let best = null;
    for (let c = 0; c < 4; c += 1) {
      const byN = {}; pool.filter(nat).forEach((t) => { const e = eff(t); if (e.c === c) (byN[e.n] = byN[e.n] || []).push(t); });
      let n = 1;
      while (n <= 13) {
        if (byN[n]) { let m = n; const seq = []; while (m <= 13 && byN[m]) { seq.push(byN[m][0]); m += 1; } if (seq.length >= 3 && (!best || seq.length > best.length)) best = seq; n = m; } else n += 1;
      }
    }
    for (let n = 1; n <= 13; n += 1) {
      const g = {}; pool.filter(nat).forEach((t) => { const e = eff(t); if (e.n === n && !g[e.c]) g[e.c] = t; });
      const arr = Object.values(g); if (arr.length >= 3 && (!best || arr.length > best.length)) best = arr;
    }
    if (!best) break;
    melds.push(best); best.forEach((t) => { pool.splice(pool.indexOf(t), 1); });
  }
  return { melds, rest: pool };
}
function tileHTML(t, o = {}) {
  const cls = 'tile ' + (t.f ? 'fk' : 'c' + t.c) + (o.sel ? ' sel' : '') + (o.ok ? ' okey' : '') + (o.hint ? ' hint' : '') + (o.cls || '');
  return `<div class="${cls}" data-id="${t.i}">${t.f ? '★' : t.n}<i></i></div>`;
}
const initial = (s) => (s && s.name ? String(s.name).trim()[0].toUpperCase() : '?');
const AV_OK = /^https:\/\/cdn\.discordapp\.com\/(avatars|embed\/avatars)\/[\w\/.\-]+(\?size=\d+)?$/;
const avInner = (s) => esc(initial(s)) + (s && s.av && AV_OK.test(s.av) ? `<img src="${esc(s.av)}" alt="" onerror="this.remove()">` : '');

/* ---------- iskelet ---------- */
function buildSkeleton() {
  $('app').innerHTML = `
  <section class="scr" id="load"></section>
  <section class="scr hide" id="lobby"></section>
  <section class="scr hide" id="game">
    <div class="tb"><div class="t"><b id="gtitle">Düz Okey</b> · bahis <span id="stk"></span></div><span class="pot"><span class="coin"></span><span id="pot"></span></span><button class="ic" id="snd">♪</button><button class="ic" id="help">?</button></div>
    <div class="wood"><div class="felt">
      <div class="top"><div class="seat h" id="seat2"></div></div>
      <div class="seat" id="seat3"></div>
      <div class="cg">
        <div></div><div class="pile" id="p2"></div><div></div>
        <div class="pile" id="p3"></div><div class="mid" id="mid"></div><div class="pile" id="p1"></div>
        <div></div><div class="pile" id="p0"></div><div></div>
      </div>
      <div class="seat" id="seat1"></div>
    </div></div>
    <div class="mt hide" id="mt"></div>
    <div class="msg" id="msg"></div>
    <div id="mine">
      <div class="me"><div class="ring" id="myRing"><i id="myI">S</i></div><div class="tm"><div class="bar" id="tbar"><i id="tfill"></i></div><div class="sub" id="tlab"></div></div><div class="bub mine" id="bub0"></div></div>
      <div class="stgp hide" id="stg"></div>
      <div class="rackwrap"><div class="rack" id="rack"></div></div>
      <div class="ctl">
        <button class="btn" id="bSmart">Akıllı diz</button><button class="btn" id="bCol">Renk</button><button class="btn" id="bNum">Sayı</button>
        <button class="btn" id="bHint">İpucu</button><button class="btn hide" id="bMeld">Per yap</button><button class="btn hide pr" id="bOpen">Elini aç</button><button class="btn" id="bDis">At</button><button class="btn pr" id="bFin">Bitir</button>
      </div>
    </div>
    <div class="watch hide" id="watch">İzleyicisin. Oyun bitince bir sonraki ele katılabilirsin.</div>
    <div class="emo" id="emo">${REACT.map((e) => `<button data-e="${e}">${e}</button>`).join('')}</div>
  </section>`;
  wireGame();
}
let heroN = 0;
const heroHTML = (sub) => { const k = ++heroN; return `<div class="hero"><div class="lz"><div class="beams"></div><div class="beams b2"></div><i class="rg r1"></i><i class="rg r2"></i><svg viewBox="-50 -50 100 100" class="star"><defs><clipPath id="sc${k}"><polygon points="0,-40 9.4,-12.94 38.04,-12.36 15.22,4.94 23.51,32.36 0,16 -23.51,32.36 -15.22,4.94 -38.04,-12.36 -9.4,-12.94"/></clipPath><linearGradient id="sg${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9aa6"/><stop offset="1" stop-color="#a8283a"/></linearGradient></defs><polygon class="sf" points="0,-40 9.4,-12.94 38.04,-12.36 15.22,4.94 23.51,32.36 0,16 -23.51,32.36 -15.22,4.94 -38.04,-12.36 -9.4,-12.94" fill="url(#sg${k})"/><g clip-path="url(#sc${k})"><rect class="scan" x="-50" y="-6" width="100" height="5"/></g><polygon class="tr" points="0,-40 9.4,-12.94 38.04,-12.36 15.22,4.94 23.51,32.36 0,16 -23.51,32.36 -15.22,4.94 -38.04,-12.36 -9.4,-12.94" pathLength="100"/></svg><u class="sp"></u><u class="sp s2"></u><u class="sp s3"></u></div><b>HELLSTARS</b><span>${sub}</span></div>`; };
function show(id) { ['load', 'lobby', 'game'].forEach((k) => $(k).classList.toggle('hide', k !== id)); }
function loading(msg, err) {
  show('load');
  $('load').innerHTML = `<div class="load">${heroHTML("OKEY MASASI")}${err ? '' : '<div class="ldbar"><i></i></div>'}<p class="${err ? 'er' : ''}">${msg}</p>${err ? '<button class="btn" id="retry">Tekrar dene</button>' : ''}</div>`;
  const b = $('retry'); if (b) b.onclick = () => location.reload();
}

/* ---------- lobi ---------- */
function renderLobby() {
  const host = S.host === me.uid;
  const seats = S.seats.map((s, i) => {
    if (!s) return `<div class="sc vacant"><div>Boş koltuk</div>${host ? `<button class="btn" data-act="bot" data-seat="${i}">+ Bot ekle</button>` : ''}</div>`;
    const mine = !s.bot && s.uid === me.uid;
    if (s.bot) return `<div class="sc"><div class="av bot">${initial(s)}</div><div><div class="nm">${esc(s.name)}</div><div class="rk">bot</div></div>${host ? `<button class="x" data-act="bot" data-seat="${i}">×</button>` : ''}</div>`;
    return `<div class="sc ${mine ? 'me' : ''}"><div class="av">${avInner(s)}</div><div><div class="nm">${esc(s.name)}${mine ? ' (sen)' : ''}</div><div class="rk">★ ${esc(s.rank)}</div><div class="gd2"><span class="coin"></span>${s.gold}</div></div>${s.uid === S.host ? '<div class="crown">★ kurucu</div>' : ''}</div>`;
  }).join('');
  const myGold = mySeat >= 0 ? S.seats[mySeat].gold : 0;
  const modes = [['duz', 'Düz Okey'], ['101', 'Okey 101']].map(([v, l]) => `<button class="stake ${S.mode === v ? 'on' : ''}" data-act="mode" data-v="${v}" ${host ? '' : 'disabled'}>${l}</button>`).join('');
  const stakes = S.stakes.map((v) => `<button class="stake ${S.stake === v ? 'on' : ''}" data-act="stake" data-v="${v}" ${host ? '' : 'disabled'}>${v}</button>`).join('');
  const top = (S.top || []).map((u, k) => `<div class="r"><span>${k + 1}. ${esc(u.name)}</span><span class="sub">${u.wins} galibiyet · ${u.gold} altın</span></div>`).join('');
  const poor = S.seats.some((s) => s && !s.bot && s.gold < S.stake);
  setH($('lobby'), `
    ${heroHTML("OKEY MASASI")}
    <div class="h2">MASA</div><div class="seats">${seats}</div>
    ${mySeat < 0 ? '<div class="watch">Oyun sürüyor, izleyicisin. El bitince masaya oturabilirsin.</div>' : ''}
    <div class="h2">OYUN ${host ? '' : '(kurucu seçer)'}</div><div class="stakes">${modes}</div>
    <div class="sub center">${S.mode === '101' ? '21 taş · 101 puanla elini aç · açtıktan sonra perlere işle' : '14 taş · perleri diz ve bitir'}</div>
    <div class="h2">BAHİS ${host ? '' : '(kurucu seçer)'}</div><div class="stakes">${stakes}</div>
    <div class="sub center">Pot ${S.stake * 4} altın · okey atarak ×2 · çiftle ×2 · senin bakiyen <span class="coin"></span>${myGold}</div>
    ${poor ? '<div class="sub center">Bir oyuncunun altını bu bahse yetmiyor, bahsi düşür.</div>' : ''}
    ${host ? '<button class="btn gd" data-act="start">Oyunu başlat</button>' : '<div class="sub center">Kurucu başlatınca oyun açılır.</div>'}
    ${top ? `<div class="h2">EN ÇOK KAZANANLAR</div><div class="board">${top}</div>` : ''}
    <button class="btn" data-act="help" style="width:100%">? Nasıl oynanır</button>
    <div class="sub center">Boş koltuklara bot oturur. 4 arkadaş olursanız hepsi gerçek oyuncu olur.</div>
    <div class="ver">★ Hellstars Okey · v1.0</div>`);
}
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- oyun görünümü ---------- */
function seatHTML(rel) {
  const s = seatAt(rel), p = S.seats[s]; if (!p) return '';
  const on = S.status === 'playing' && S.turn === s;
  return `<div class="ring ${on ? 'on' : ''}"><i>${p.bot ? esc(initial(p)) : avInner(p)}</i></div><div><div class="nm">${esc(p.name)}${p.bot ? ' <span class="ct">bot</span>' : ''}${S.mode === '101' && S.opened && S.opened[s] ? ' <span class="opn">AÇTI</span>' : ''}</div><div class="ct">${p.n} taş</div></div><div class="bub" id="bub${rel}"></div>`;
}
function pileHTML(rel, glow) {
  const s = seatAt(rel), pl = S.piles[s]; const t = pl && pl.top; const p = S.seats[s];
  const drop = S.last === s ? ' drop' : '';
  return (t ? tileHTML(t, { cls: (glow ? ' glow' : '') + drop }) : `<div class="empty ${glow ? 'glow' : ''}"></div>`) + `<div class="lb">${esc(p ? p.name : '')}${pl && pl.n ? ' · ' + pl.n : ''}</div>`;
}
function renderTable() {
  const myDraw = myTurn() && S.phase === 'draw';
  const keep = {}; [1, 2, 3].forEach((r) => { const b = $('bub' + r); keep[r] = b && b.classList.contains('show') ? b.textContent : null; });
  [1, 2, 3].forEach((r) => { const el = $('seat' + r), h = seatHTML(r); if (el._h !== h) { el._h = h; el.innerHTML = h; if (keep[r]) bubble(r, keep[r]); } });
  setH($('p0'), pileHTML(0, myTurn() && S.phase === 'discard' && sel != null));
  setH($('p1'), pileHTML(1, false)); setH($('p2'), pileHTML(2, false));
  setH($('p3'), pileHTML(3, myDraw && S.piles[seatAt(3)].n > 0));
  setH($('mid'), `<div class="stack"><div class="tile back${myDraw ? ' glow' : ''}" id="deck">★</div><div class="cap">Yığın · ${S.deck}</div></div><div>${tileHTML(S.ind)}<div>Gösterge</div><div class="okl">Okey: ${COLN[S.ok.c]} ${S.ok.n}</div></div>`);
  $('stk').textContent = S.stake; $('pot').textContent = S.stake * 4;
  $('gtitle').textContent = is101() ? 'Okey 101' : 'Düz Okey'; renderMelds();
  $('myRing').classList.toggle('on', myTurn()); $('rack').classList.toggle('mine', !!(S && myTurn() && S.status === 'playing'));
  const me0 = S.seats[base()]; $('myI').innerHTML = me0 ? avInner(me0) : '';
  const spectator = mySeat < 0;
  $('mine').classList.toggle('hide', spectator); $('watch').classList.toggle('hide', !spectator);
  let msg = S.msg || '';
  if (!msg) {
    if (S.status === 'over') msg = 'El bitti.';
    else if (myTurn() && is101()) msg = S.phase === 'draw' ? 'Sıra sende. Yığından ya da soldaki oyuncunun attığı taştan çek.' : (S.opened[mySeat] ? 'Per koy, işle ya da bir taş at.' : 'Elini 101 puanla aç ya da bir taş at.');
    else if (myTurn()) msg = S.phase === 'draw' ? 'Sıra sende. Yığından ya da soldaki oyuncunun attığı taştan çek.' : 'Bir taş seç ve at, elin tamamsa Bitir.';
    else msg = `${S.seats[S.turn] ? S.seats[S.turn].name : ''} oynuyor…`;
  }
  $('msg').textContent = msg;
  renderBtns();
}
function renderBtns() {
  if (!S) return;
  const d = myTurn() && S.phase === 'discard' && !waiting;
  const o = is101();
  ['bMeld', 'bOpen'].forEach((k) => $(k).classList.toggle('hide', !o)); $('bFin').classList.toggle('hide', o);
  if (o) {
    $('bDis').disabled = !(d && ms.size === 1); $('bHint').disabled = !d;
    $('bMeld').disabled = !(d && ms.size >= 3);
    const opened = S.opened && S.opened[mySeat]; const tot = stagedTotal();
    $('bOpen').classList.toggle('hide', !!opened || !staged.length);
    $('bOpen').textContent = `Elini aç (${tot}/101)`; $('bOpen').disabled = !(d && tot >= 101);
    return;
  }
  $('bDis').disabled = !(d && sel != null); $('bFin').disabled = !(d && sel != null); $('bHint').disabled = !d;
}
function renderRack() {
  const el = $('rack'); if (!el) return;
  let h = '';
  for (let i = 0; i < 24; i += 1) { const t = rack[i]; h += `<div class="slot" data-slot="${i}">${t && S ? tileHTML(t, { sel: is101() ? ms.has(t.i) : sel === t.i, ok: isOk(t), hint: hintId === t.i, cls: (newId === t.i ? ' pop' : '') + (stagedIds().has(t.i) ? ' stg' : '') }) : ''}</div>`; }
  el.innerHTML = h; newId = null; markPers(el);
}
/* ıstakada yan yana duran geçerli perleri yeşil çerçeveyle işaretle */
function markPers(el) {
  if (!S || !S.ok || !window.Meld101) return;
  for (let row = 0; row < 2; row += 1) {
    let seg = [];
    const flush = () => {
      const n = seg.length; if (n >= 3) {
        const best = new Array(n + 1).fill(0), cut = new Array(n + 1).fill(-1);
        for (let j = 1; j <= n; j += 1) {
          best[j] = best[j - 1]; cut[j] = -1;
          for (let i = Math.max(0, j - 13); i <= j - 3; i += 1) {
            const r = window.Meld101.resolve(seg.slice(i, j).map((x) => x.t), S.ok);
            if (r && best[i] + (j - i) > best[j]) { best[j] = best[i] + (j - i); cut[j] = i; }
          }
        }
        for (let j = n; j > 0;) { if (cut[j] < 0) { j -= 1; continue; } const i = cut[j]; for (let k = i; k < j; k += 1) { const d = seg[k].d; d.classList.add('per'); if (k === i) d.classList.add('pf'); if (k === j - 1) d.classList.add('pl'); } j = i; }
      }
      seg = [];
    };
    for (let c = 0; c < 12; c += 1) {
      const slot = el.children[row * 12 + c]; const d = slot && slot.firstElementChild; const t = rack[row * 12 + c];
      if (d && t) seg.push({ t, d }); else flush();
    }
    flush();
  }
}
function bubble(rel, e) {
  const el = $('bub' + rel); if (!el) return;
  el.textContent = e; el.classList.add('show'); clearTimeout(el.h); el.h = setTimeout(() => el.classList.remove('show'), 1700);
}
function render() {
  if (!S) return;
  if (S.status === 'lobby' || !S.ind) { show('lobby'); renderLobby(); return; }
  show('game'); renderTable(); turnFx();
  if (!drag || !drag.moved) renderRack();
  if (S.status === 'over' && S.result) {
    const key = `${S.result.winner}-${S.result.tile ? S.result.tile.i : 'd'}-${S.deck}`;
    if (overShown !== key) { overShown = key; showResult(); }
  }
}

/* ---------- sonuç ---------- */
function showResult() {
  const x = S.result, win = x.winner >= 0 ? S.seats[x.winner] : null;
  const tags = []; if (x.byPenalty) tags.push('Yığın bitti, en az cezası olan kazandı'); if (x.joker) tags.push('Okey atarak bitirdi ×2'); if (x.kind === 2) tags.push('Çift ile bitirdi ×2');
  const mp = S.seats.map((s, i) => ({ s, i, p: (S.result.pay || {})[i] })).filter((o) => o.s && !o.s.bot && o.p);
  const mine = (S.result.pay || {})[mySeat];
  const head = x.draw ? 'Berabere' : (x.winner === mySeat ? 'Kazandın ★' : `${esc(win.name)} bitirdi`);
  const hand = x.hand.slice().sort((a, b) => (a.f - b.f) || (a.c - b.c) || (a.n - b.n)).map((t) => tileHTML(t, { ok: isOk(t) })).join('');
  $('ov').innerHTML = `<div class="card${x.winner === mySeat && !x.draw ? ' wincard' : ''}"><h3>${head}</h3>${x.draw ? '<p>Yığın bitti, bahisler iade edildi.</p>' : ''}${tags.length ? `<div class="tags">${tags.map((t) => `<span class="tag2">${t}</span>`).join('')}</div>` : ''}
    ${mine ? `<div class="gain ${mine.net < 0 ? 'neg' : ''}"><span class="coin"></span>${mine.net >= 0 ? '+' : ''}${mine.net}</div>` : ''}
    ${x.draw ? '' : (x.hand && x.hand.length ? `<div class="sub">${esc(win.name)} eli</div><div class="hand">${hand}</div>` : '')}
    ${x.pen ? `<div class="sub">Kalan ceza puanları</div>${x.pen.map((v, i) => (S.seats[i] ? `<div class="pay"><span>${esc(S.seats[i].name)}</span><span>${v}</span></div>` : '')).join('')}` : ''}
    ${mp.map((o) => `<div class="pay"><span>${esc(o.s.name)}</span><span>${o.p.net >= 0 ? '+' : ''}${o.p.net} altın · +${o.p.xp} XP</span></div>`).join('')}
    <div class="ctl">${S.host === me.uid ? '<button class="btn pr" id="again">Yeni el</button>' : '<span class="sub">Yeni eli kurucu başlatır</span>'}<button class="btn" id="tolobby">Lobiye dön</button><button class="btn" id="closeov">Masaya bak</button></div></div>`;
  $('ov').classList.add('on');
  if (mySeat >= 0 && x.winner === mySeat) { sfx('win'); confetti(); }
  const a = $('again'); if (a) a.onclick = () => { $('ov').classList.remove('on'); send({ t: 'start' }); };
  $('tolobby').onclick = () => { $('ov').classList.remove('on'); send({ t: 'again' }); };
  $('closeov').onclick = () => $('ov').classList.remove('on');
}
function confetti() {
  const c = $('ov').querySelector('.card'); if (!c) return; const cols = ['#d9707a', '#e8c35a', '#fff', '#c4586a'];
  for (let i = 0; i < 40; i += 1) { const d = document.createElement('div'); d.className = 'cf'; d.style.left = Math.random() * 100 + '%'; d.style.background = cols[i % 4]; d.style.animationDelay = Math.random() * 0.8 + 's'; c.appendChild(d); }
}

/* ---------- eylemler ---------- */
function act(a) {
  if (a === 'draw-deck') { if (myTurn() && S.phase === 'draw' && !waiting) { waiting = true; send({ t: 'draw', src: 'deck' }); } }
  else if (a === 'draw-pile') { if (myTurn() && S.phase === 'draw' && !waiting && S.piles[seatAt(3)].n > 0) { waiting = true; send({ t: 'draw', src: 'pile' }); } }
}
function doDiscard(id) {
  if (!(myTurn() && S.phase === 'discard') || waiting) return;
  if (stagedIds().has(id)) { toast('Bu taş hazırlanan perde, önce perden çıkar'); return; }
  const i = rack.findIndex((t) => t && t.i === id); if (i < 0) return;
  rack[i] = null; sel = null; ms = new Set(); staged = []; hintId = null; waiting = true; sfx('drop');
  send({ t: 'discard', id }); renderRack(); renderBtns();
}
function doFinish() {
  if (!(myTurn() && S.phase === 'discard') || sel == null || waiting) return;
  send({ t: 'finish', id: sel });
}
function sortRack(mode) {
  const ts = rack.filter(Boolean); hintId = null;
  if (mode === 's') {
    const { melds, rest } = findMelds(ts); const out = Array(24).fill(null); let pos = 0;
    const place = (arr) => { if (pos % 12 + arr.length > 12) pos = Math.ceil(pos / 12) * 12; arr.forEach((t) => { if (pos < 24) out[pos++] = t; }); pos += 1; };
    melds.forEach(place);
    rest.slice().sort((a, b) => (a.f - b.f) || (a.c - b.c) || (a.n - b.n)).forEach((t) => { while (pos < 24 && out[pos]) pos += 1; if (pos < 24) out[pos++] = t; });
    if (out.filter(Boolean).length === ts.length) { rack = out; renderRack(); toast(melds.length ? `${melds.length} per bulundu` : 'Per yok, renge dizildi'); return; }
  }
  const key = (t) => (t.f ? 9999 : mode === 'n' ? t.n * 4 + t.c : t.c * 20 + t.n);
  ts.sort((a, b) => key(a) - key(b)); rack = Array(24).fill(null); ts.forEach((t, i) => { rack[i] = t; }); renderRack();
}
function moveTo(id, slot) {
  const from = rack.findIndex((t) => t && t.i === id); if (from < 0 || from === slot) return;
  const tmp = rack[slot]; rack[slot] = rack[from]; rack[from] = tmp;
}
function wireGame() {
  const rackEl = $('rack');
  rackEl.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('.tile'); if (!t) return;
    drag = { id: +t.dataset.id, x: e.clientX, y: e.clientY, moved: false, ghost: null, el: t };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) {
      drag.moved = true; const g = drag.el.cloneNode(true); g.classList.remove('sel', 'pop');
      g.style.cssText = 'position:fixed;pointer-events:none;z-index:70;opacity:.93;transform:translate(-50%,-50%) scale(1.18) rotate(-4deg)';
      document.body.appendChild(g); drag.ghost = g; drag.el.style.opacity = 0.25;
    }
    if (drag.moved) { drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px'; }
  });
  window.addEventListener('pointerup', (e) => {
    if (!drag) return; const d = drag; drag = null;
    if (d.moved) {
      d.ghost.remove();
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const slot = el && el.closest('[data-slot]'), pile = el && el.closest('#p0');
      if (slot) { moveTo(d.id, +slot.dataset.slot); sfx('tap'); }
      else if (pile && myTurn() && S.phase === 'discard') { doDiscard(d.id); return; }
      renderRack();
    } else if (is101()) { toggleSel(d.id); }
    else if (sel === d.id && myTurn() && S.phase === 'discard') doDiscard(d.id);
    else { sel = d.id; hintId = null; sfx('tap'); renderRack(); renderBtns(); renderTable(); }
  });
  window.addEventListener('pointercancel', () => { if (drag) { if (drag.ghost) drag.ghost.remove(); drag = null; renderRack(); } });
  rackEl.addEventListener('click', (e) => {
    const slot = e.target.closest('.slot'); if (!slot || slot.querySelector('.tile') || sel == null) return;
    moveTo(sel, +slot.dataset.slot); renderRack();
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('#deck')) act('draw-deck');
    else if (e.target.closest('#p3')) act('draw-pile');
    else if (e.target.closest('#p0') && sel != null && S && myTurn() && S.phase === 'discard') doDiscard(sel);
  });
  $('bSmart').onclick = () => sortRack('s'); $('bCol').onclick = () => sortRack('c'); $('bNum').onclick = () => sortRack('n');
  $('bDis').onclick = () => { if (is101()) { if (ms.size === 1) doDiscard([...ms][0]); } else if (sel != null) doDiscard(sel); };
  $('bMeld').onclick = () => {
    const ids = [...ms]; if (ids.length < 3) return toast('En az 3 taş seç');
    const r = window.Meld101.resolve(tilesOf(ids), S.ok);
    if (!r) { sfx('err'); return toast('Geçersiz per: aynı sayı farklı renk ya da aynı renk ardışık olmalı'); }
    if (S.opened[mySeat]) { send({ t: 'open', groups: [ids] }); ms = new Set(); sel = null; return; }
    staged.push(ids); ms = new Set(); sel = null; sfx('tap'); renderRack(); renderBtns(); renderStaged();
  };
  $('bOpen').onclick = () => { if (stagedTotal() < 101) return toast('En az 101 puan gerek'); send({ t: 'open', groups: staged }); };
  $('bFin').onclick = doFinish;
  $('bHint').onclick = () => {
    const ts = rack.filter(Boolean); if (!ts.length) return; let bi = 0, bv = 1e9;
    ts.forEach((t, i) => { const v = useful(t, ts); if (v < bv) { bv = v; bi = i; } });
    hintId = ts[bi].i; sel = hintId; toast('En az işine yarayan taş işaretlendi'); renderRack(); renderBtns();
  };
  $('emo').onclick = (e) => { const b = e.target.closest('button'); if (b) { send({ t: 'react', e: b.dataset.e }); sfx('tap'); } };
  $('snd').onclick = () => { snd = !snd; $('snd').style.opacity = snd ? 1 : 0.4; };
  $('help').onclick = showHelp;
  setInterval(tick, 250);
}

function showHelp() {
  const T = (n, c, x = '') => `<div class="tile c${c}${x}" style="--tw:26px">${n}<i></i></div>`;
  const KEY = (t, d, cls = '') => `<div class="hk"><span class="btn ${cls}">${t}</span><span>${d}</span></div>`;
  $('ov').innerHTML = `<div class="card hlp"><button class="hx" id="close3" aria-label="Kapat">×</button>
  <h3>★ Nasıl oynanır?</h3>
  <div class="hs"><div class="ht">1 · Amaç</div>
    <p>14 taşını <b>perlere</b> böl, atacağın son taşla <b>Bitir</b>.</p>
    <div class="hr"><div class="tl">${T(7, 0)}${T(7, 1)}${T(7, 3)}</div><span>Aynı sayı, farklı renk (3-4 taş)</span></div>
    <div class="hr"><div class="tl">${T(4, 1)}${T(5, 1)}${T(6, 1)}</div><span>Aynı renk, ardışık (en az 3). 12-13-1 de olur</span></div>
    <div class="hr"><div class="tl">${T(2, 3)}${T(2, 3)}${T(9, 0)}${T(9, 0)}</div><span>7 çift de bitirir, kazanç ×2</span></div></div>
  ${is101() ? `<div class="hs"><div class="ht">★ Okey 101 kuralları</div>
    <div class="hk"><span class="hn">1</span><span>Herkese <b>21 taş</b>, başlayana 22. Sırayla çek, at.</span></div>
    <div class="hk"><span class="hn">2</span><span><b>Açma:</b> taşları seçip <b>Per yap</b>'a bas. Perlerin toplamı <b>101</b> olunca <b>Elini aç</b> yanar.</span></div>
    <div class="hk"><span class="hn">3</span><span><b>İşleme:</b> açtıktan sonra taşı seç, masadaki bir pere dokun, taş o pere eklenir.</span></div>
    <div class="hk"><span class="hn">4</span><span><b>As</b> 1 ya da 11 sayılır (K-A de olur, 11 puan). Okey joker, perde istediğin taşın yerine geçer.</span></div>
    <div class="hk"><span class="hn">5</span><span>Elini ilk <b>bitiren</b> kazanır. Yığın biterse cezası en az olan kazanır. Hiç açmayan 202 ceza yer.</span></div>
    <p class="sm">60 saniyen var. Okey atarak bitirirsen kazanç ×2.</p></div>` : ''}
  <div class="hs"><div class="ht">2 · Gösterge ve okey</div>
    <p>Ortadaki taş <b>göstergedir</b>. Okey (joker), göstergenin aynı renkten bir üst sayısıdır ve <b>altın çerçeveli</b> görünür, istediğin taşın yerine geçer. <b>★</b> sahte okeydir, okeyin yerini tutan normal taştır.</p></div>
  <div class="hs"><div class="ht">3 · Sıra sende</div>
    <div class="hk"><span class="hn">1</span><span><b>Çek:</b> ortadaki kapalı <b>yığına</b> ya da solundaki oyuncunun attığı <b>parlayan taşa</b> dokun.</span></div>
    <div class="hk"><span class="hn">2</span><span><b>Taş seç:</b> ıstakada bir taşa dokun, yukarı kalkar.</span></div>
    <div class="hk"><span class="hn">3</span><span><b>At:</b> seçili taşa tekrar dokun, ya da taşı sürükleyip <b>"Sen"</b> alanına bırak.</span></div>
    <p class="sm">35 saniyen var. Süre bitince senin yerine otomatik oynanır. Üst üste 2 kez kaçırırsan yerine bot geçer.</p></div>
  <div class="hs"><div class="ht">4 · Istaka</div>
    <div class="hk"><span class="hn">↔</span><span>Taşı <b>sürükleyip</b> başka yuvaya bırak. Seçiliyken boş yuvaya dokunman da yeter.</span></div></div>
  <div class="hs"><div class="ht">5 · Tuşlar</div>
    ${KEY('Akıllı diz', 'Perleri bulur, yan yana dizer')}
    ${KEY('Renk', 'Renge göre sıralar')}
    ${KEY('Sayı', 'Sayıya göre sıralar')}
    ${KEY('İpucu', 'En az işine yarayan taşı işaretler')}
    ${KEY('At', 'Seçili taşı atar')}
    ${KEY('Bitir', 'Seçili taşı atıp eli bitirir. Elin tamam değilse hata verir', 'pr')}
    <div class="hk"><span class="emj">😎 👏 🔥</span><span>Oyunculara tepki gönder, herkes görür.</span></div>
    <div class="hk"><span class="emj">♪</span><span>Sesi aç/kapat</span></div></div>
  <div class="hs"><div class="ht">6 · Kazanç</div>
    <p>Pot = bahsin ×4. <b>Okey atarak</b> bitirirsen ×2, <b>çiftle</b> bitirirsen ×2.</p></div>
  <div class="ctl"><button class="btn pr" id="close2">Anladım</button></div></div>`;
  $('ov').classList.add('on');
  $('close2').onclick = () => $('ov').classList.remove('on');
  $('close3').onclick = () => $('ov').classList.remove('on');
}

/* ---------- okey 101 ---------- */
const stagedIds = () => new Set(staged.flat());
function tilesOf(ids) { return ids.map((id) => rack.find((t) => t && t.i === id)).filter(Boolean); }
function stagedTotal() { return staged.reduce((a, g) => { const r = window.Meld101.resolve(tilesOf(g), S.ok); return a + (r ? r.pts : 0); }, 0); }
function toggleSel(id) {
  if (stagedIds().has(id)) { toast('Bu taş hazırlanan perde. Perin yanındaki ✕ ile çıkar'); return; }
  if (ms.has(id)) ms.delete(id); else ms.add(id);
  sel = ms.size === 1 ? [...ms][0] : null; hintId = null; sfx('tap');
  renderRack(); renderBtns(); renderTable();
}
function renderStaged() {
  const el = $('stg'); if (!el) return;
  if (!is101() || !staged.length) { el.classList.add('hide'); el.innerHTML = ''; return; }
  el.classList.remove('hide');
  el.innerHTML = `<div class="sh">Hazırlanan perler · <b>${stagedTotal()}</b> / 101 puan</div>` + staged.map((g, k) => {
    const r = window.Meld101.resolve(tilesOf(g), S.ok);
    return `<div class="sg"><div class="sgt">${(r ? r.cells : []).map((c) => `<div class="tile mini c${c.t.f ? c.c : c.c}${c.jk ? ' okey' : ''}">${c.n}<i></i></div>`).join('')}</div><span class="sp">${r ? r.pts : 0}</span><button class="x2" data-unstage="${k}" aria-label="Çıkar">✕</button></div>`;
  }).join('');
}
function renderMelds() {
  const el = $('mt'); if (!el) return;
  if (!is101() || !S.melds || !S.melds.length) { el.classList.add('hide'); el.innerHTML = ''; return; }
  el.classList.remove('hide');
  const byOwner = [0, 1, 2, 3].map((o) => S.melds.filter((m) => m.owner === o));
  const html = byOwner.map((ms2, o) => (ms2.length ? `<div class="mo"><div class="ml">${esc(S.seats[o] ? S.seats[o].name : '')}${o === mySeat ? ' (sen)' : ''}</div><div class="mr">${ms2.map((m) => `<div class="meld" data-meld="${m.id}">${m.cells.map((c) => `<div class="tile mini c${c.c}${c.jk ? ' okey' : ''}">${c.n}<i></i></div>`).join('')}</div>`).join('')}</div></div>` : '')).join('');
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
}
let wasMine = false, lastTick = -1, hadHand = false;
function turnFx() {
  const m = !!(S && S.status === 'playing' && myTurn() && S.phase === 'draw');
  if (m && !wasMine) {
    sfx('turn'); const g = $('game'); let b = document.getElementById('tbn');
    if (!b) { b = document.createElement('div'); b.id = 'tbn'; b.className = 'tbn'; b.textContent = '★ SIRA SENDE'; g.appendChild(b); }
    b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
  }
  wasMine = m || (S && S.status === 'playing' && myTurn());
  if (S && S.status !== 'playing') wasMine = false;
}
function tick() {
  if (!S || S.status !== 'playing' || $('game').classList.contains('hide')) return;
  const left = Math.max(0, (S.deadline || 0) - (Date.now() + offset));
  const mine = myTurn();
  const el = $('tfill'); if (el) el.style.width = (S.deadline && mine ? (left / (S.turnMs || 35000)) * 100 : 0) + '%';
  $('tbar').classList.toggle('low', mine && left < 8000);
  const sec = Math.ceil(left / 1000); if (mine && sec <= 5 && sec > 0 && sec !== lastTick) { lastTick = sec; sfx('tick'); } if (!mine) lastTick = -1;
  const cur = S.seats[S.turn];
  $('tlab').textContent = mine ? `Süre: ${Math.ceil(left / 1000)} sn` : (cur ? (cur.bot ? `${cur.name} oynuyor…` : `${cur.name} düşünüyor · ${Math.ceil(left / 1000)} sn`) : '');
}
document.addEventListener('click', (e) => {
  const un = e.target.closest('[data-unstage]');
  if (un && S) { staged.splice(+un.dataset.unstage, 1); renderRack(); renderBtns(); renderStaged(); return; }
  const mel = e.target.closest('[data-meld]');
  if (mel && S && is101()) {
    if (!(myTurn() && S.phase === 'discard')) { toast('Sıra sende değilken işleyemezsin'); return; }
    if (!S.opened[mySeat]) { toast('Önce elini açmalısın'); return; }
    if (ms.size !== 1) { toast('İşlemek için tek bir taş seç'); return; }
    send({ t: 'add', id: [...ms][0], meld: +mel.dataset.meld }); ms = new Set(); sel = null; return;
  }
  const b = e.target.closest('[data-act]'); if (!b || !S) return;
  const a = b.dataset.act;
  if (a === 'help') showHelp();
  else if (a === 'bot') send({ t: 'bot', seat: +b.dataset.seat });
  else if (a === 'stake') send({ t: 'stake', v: +b.dataset.v });
  else if (a === 'mode') send({ t: 'mode', v: b.dataset.v });
  else if (a === 'start') send({ t: 'start' });
});

/* ---------- açılış ---------- */
async function boot() {
  buildSkeleton();
  loading('Hellstars Okey açılıyor…');
  try {
    cfg = await getJson(px('/api/okey-init'));
    if (!cfg.anonKey || !cfg.supabaseUrl) throw new Error('Sunucu ayarı eksik: SUPABASE_ANON_KEY (Vercel) tanımlı değil.');
    if (inDiscord) {
      loading('Discord ile bağlanılıyor…');
      const cmd = await dcConnect(cfg.clientId);
      const { code } = await cmd('AUTHORIZE', { client_id: cfg.clientId, response_type: 'code', state: '', prompt: 'none', scope: ['identify'] });
      loading('Giriş yapılıyor…');
      const tok = await getJson(px('/api/okey-init'), { code });
      const auth = await cmd('AUTHENTICATE', { access_token: tok.access_token });
      const u = auth.user; me = { uid: u.id, name: u.global_name || u.username, av: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64` : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(u.id) >> 22n) % 6n)}.png` };
      room = safe(Q.get('instance_id'));
    } else {
      me = { uid: Q.get('uid') || 'misafir' + Math.floor(Math.random() * 1e4), name: Q.get('name') || 'Misafir' };
      room = safe(Q.get('room') || 'demo');
    }
    $('myI').innerHTML = avInner(me);
    loading('Masaya bağlanılıyor…');
    rt = makeRT(onMsg, (up) => { if (up && gotState) setTimeout(() => send({ t: 'hello' }), 500); });
    rt.join(roomTopic()); rt.join(HUB); rt.start();
    let tries = 0;
    const hello = () => {
      if (!rt.isOpen()) return;
      if (!gotState) { rt.send(HUB, { t: 'open', room }); tries += 1; if (tries === 8) loading('Okey sunucusu (bot) yanıt vermiyor. Bot açık mı? Tekrar deneniyor…', true); }
      send({ t: 'hello' });
    };
    setTimeout(hello, 700); const hi = setInterval(() => { if (gotState) clearInterval(hi); else hello(); }, 2500);
    setInterval(() => { if (gotState) send({ t: 'ping' }); }, 15000);
    window.addEventListener('beforeunload', () => {});
  } catch (e) { loading(esc(e.message || e), true); }
}
window.__okey = { get S() { return S; }, get rack() { return rack; }, get ms() { return ms; }, set ms(v) { ms = v; }, get staged() { return staged; }, get mySeat() { return mySeat; }, act, sortRack, doDiscard, findMelds, stagedIds, toggleSel, renderBtns };
boot();
})();
