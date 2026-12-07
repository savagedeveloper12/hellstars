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
  else if (k === 'win') { tone(523, 0.15); setTimeout(() => tone(659, 0.15), 150); setTimeout(() => tone(784, 0.3), 300); }
  if (k === 'drop' && navigator.vibrate) { try { navigator.vibrate(12); } catch (e) { /* titreşim yok */ } }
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
function send(o) { if (rt) rt.send(roomTopic(), Object.assign({ uid: me.uid, name: me.name }, o)); }

/* ---------- gelen mesajlar ---------- */
function onMsg(topic, m) {
  if (topic !== roomTopic()) return;
  if (m.t === 'state') {
    gotState = true; S = m.s; offset = S.now - Date.now();
    mySeat = S.seats.findIndex((x) => x && !x.bot && x.uid === me.uid);
    waiting = false;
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
  if (nAdded === 1 && S && S.status === 'playing' && S.turn === mySeat && S.phase === 'discard') { newId = added; sel = added; sfx('draw'); }
  if (sel !== null && !have.has(sel) && added === null) sel = null;
  hintId = null;
  if (!(drag && drag.moved)) renderRack();
  renderBtns();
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

/* ---------- iskelet ---------- */
function buildSkeleton() {
  $('app').innerHTML = `
  <section class="scr" id="load"></section>
  <section class="scr hide" id="lobby"></section>
  <section class="scr hide" id="game">
    <div class="tb"><div class="t"><b>Düz Okey</b> · bahis <span id="stk"></span></div><span class="pot"><span class="coin"></span><span id="pot"></span></span><button class="ic" id="snd">♪</button><button class="ic" id="help">?</button></div>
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
    <div class="msg" id="msg"></div>
    <div id="mine">
      <div class="me"><div class="ring" id="myRing"><i id="myI">S</i></div><div class="tm"><div class="bar" id="tbar"><i id="tfill"></i></div><div class="sub" id="tlab"></div></div><div class="bub mine" id="bub0"></div></div>
      <div class="rackwrap"><div class="rack" id="rack"></div></div>
      <div class="ctl">
        <button class="btn" id="bSmart">Akıllı diz</button><button class="btn" id="bCol">Renk</button><button class="btn" id="bNum">Sayı</button>
        <button class="btn" id="bHint">İpucu</button><button class="btn" id="bDis">At</button><button class="btn pr" id="bFin">Bitir</button>
      </div>
    </div>
    <div class="watch hide" id="watch">İzleyicisin. Oyun bitince bir sonraki ele katılabilirsin.</div>
    <div class="emo" id="emo">${REACT.map((e) => `<button data-e="${e}">${e}</button>`).join('')}</div>
  </section>`;
  wireGame();
}
function show(id) { ['load', 'lobby', 'game'].forEach((k) => $(k).classList.toggle('hide', k !== id)); }
function loading(msg, err) {
  show('load');
  $('load').innerHTML = `<div class="load"><div class="st">★</div><p class="${err ? 'er' : ''}">${msg}</p>${err ? '<button class="btn" id="retry">Tekrar dene</button>' : ''}</div>`;
  const b = $('retry'); if (b) b.onclick = () => location.reload();
}

/* ---------- lobi ---------- */
function renderLobby() {
  const host = S.host === me.uid;
  const seats = S.seats.map((s, i) => {
    if (!s) return `<div class="sc vacant"><div>Boş koltuk</div>${host ? `<button class="btn" data-act="bot" data-seat="${i}">+ Bot ekle</button>` : ''}</div>`;
    const mine = !s.bot && s.uid === me.uid;
    if (s.bot) return `<div class="sc"><div class="av bot">${initial(s)}</div><div><div class="nm">${esc(s.name)}</div><div class="rk">bot</div></div>${host ? `<button class="x" data-act="bot" data-seat="${i}">×</button>` : ''}</div>`;
    return `<div class="sc ${mine ? 'me' : ''}"><div class="av">${initial(s)}</div><div><div class="nm">${esc(s.name)}${mine ? ' (sen)' : ''}</div><div class="rk">★ ${esc(s.rank)}</div><div class="gd2"><span class="coin"></span>${s.gold}</div></div>${s.uid === S.host ? '<div class="crown">★ kurucu</div>' : ''}</div>`;
  }).join('');
  const myGold = mySeat >= 0 ? S.seats[mySeat].gold : 0;
  const stakes = S.stakes.map((v) => `<button class="stake ${S.stake === v ? 'on' : ''}" data-act="stake" data-v="${v}" ${host ? '' : 'disabled'}>${v}</button>`).join('');
  const top = (S.top || []).map((u, k) => `<div class="r"><span>${k + 1}. ${esc(u.name)}</span><span class="sub">${u.wins} galibiyet · ${u.gold} altın</span></div>`).join('');
  const poor = S.seats.some((s) => s && !s.bot && s.gold < S.stake);
  setH($('lobby'), `
    <div class="logo"><b>★ HELLSTARS</b><span>OKEY MASASI</span></div>
    <div class="h2">MASA</div><div class="seats">${seats}</div>
    ${mySeat < 0 ? '<div class="watch">Oyun sürüyor, izleyicisin. El bitince masaya oturabilirsin.</div>' : ''}
    <div class="h2">BAHİS ${host ? '' : '(kurucu seçer)'}</div><div class="stakes">${stakes}</div>
    <div class="sub center">Pot ${S.stake * 4} altın · okey atarak ×2 · çiftle ×2 · senin bakiyen <span class="coin"></span>${myGold}</div>
    ${poor ? '<div class="sub center">Bir oyuncunun altını bu bahse yetmiyor, bahsi düşür.</div>' : ''}
    ${host ? '<button class="btn gd" data-act="start">Oyunu başlat</button>' : '<div class="sub center">Kurucu başlatınca oyun açılır.</div>'}
    ${top ? `<div class="h2">EN ÇOK KAZANANLAR</div><div class="board">${top}</div>` : ''}
    <div class="sub center">Boş koltuklara bot oturur. 4 arkadaş olursanız hepsi gerçek oyuncu olur.</div>
    <div class="sub center" style="opacity:.45;font-size:11px">v3 · ${esc(me.name)} · ${esc(me.uid)} · oda ${esc(room).slice(-8)} · durum ${esc(S.status)} · koltuk ${mySeat} · hello ${lateHello}</div>`);
}
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- oyun görünümü ---------- */
function seatHTML(rel) {
  const s = seatAt(rel), p = S.seats[s]; if (!p) return '';
  const on = S.status === 'playing' && S.turn === s;
  return `<div class="ring ${on ? 'on' : ''}"><i>${initial(p)}</i></div><div><div class="nm">${esc(p.name)}${p.bot ? ' <span class="ct">bot</span>' : ''}</div><div class="ct">${p.n} taş</div></div><div class="bub" id="bub${rel}"></div>`;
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
  $('myRing').classList.toggle('on', myTurn());
  const me0 = S.seats[base()]; $('myI').textContent = initial(me0);
  const spectator = mySeat < 0;
  $('mine').classList.toggle('hide', spectator); $('watch').classList.toggle('hide', !spectator);
  let msg = S.msg || '';
  if (!msg) {
    if (S.status === 'over') msg = 'El bitti.';
    else if (myTurn()) msg = S.phase === 'draw' ? 'Sıra sende. Yığından ya da soldaki oyuncunun attığı taştan çek.' : 'Bir taş seç ve at, elin tamamsa Bitir.';
    else msg = `${S.seats[S.turn] ? S.seats[S.turn].name : ''} oynuyor…`;
  }
  $('msg').textContent = msg;
  renderBtns();
}
function renderBtns() {
  if (!S) return;
  const d = myTurn() && S.phase === 'discard' && !waiting;
  $('bDis').disabled = !(d && sel != null); $('bFin').disabled = !(d && sel != null); $('bHint').disabled = !d;
}
function renderRack() {
  const el = $('rack'); if (!el) return;
  let h = '';
  for (let i = 0; i < 24; i += 1) { const t = rack[i]; h += `<div class="slot" data-slot="${i}">${t && S ? tileHTML(t, { sel: sel === t.i, ok: isOk(t), hint: hintId === t.i, cls: newId === t.i ? ' pop' : '' }) : ''}</div>`; }
  el.innerHTML = h; newId = null;
}
function bubble(rel, e) {
  const el = $('bub' + rel); if (!el) return;
  el.textContent = e; el.classList.add('show'); clearTimeout(el.h); el.h = setTimeout(() => el.classList.remove('show'), 1700);
}
function render() {
  if (!S) return;
  if (S.status === 'lobby' || !S.ind) { show('lobby'); renderLobby(); return; }
  show('game'); renderTable();
  if (!drag || !drag.moved) renderRack();
  if (S.status === 'over' && S.result) {
    const key = `${S.result.winner}-${S.result.tile ? S.result.tile.i : 'd'}-${S.deck}`;
    if (overShown !== key) { overShown = key; showResult(); }
  }
}

/* ---------- sonuç ---------- */
function showResult() {
  const x = S.result, win = x.winner >= 0 ? S.seats[x.winner] : null;
  const tags = []; if (x.joker) tags.push('Okey atarak bitirdi ×2'); if (x.kind === 2) tags.push('Çift ile bitirdi ×2');
  const mp = S.seats.map((s, i) => ({ s, i, p: (S.result.pay || {})[i] })).filter((o) => o.s && !o.s.bot && o.p);
  const mine = (S.result.pay || {})[mySeat];
  const head = x.draw ? 'Berabere' : (x.winner === mySeat ? 'Kazandın ★' : `${esc(win.name)} bitirdi`);
  const hand = x.hand.slice().sort((a, b) => (a.f - b.f) || (a.c - b.c) || (a.n - b.n)).map((t) => tileHTML(t, { ok: isOk(t) })).join('');
  $('ov').innerHTML = `<div class="card"><h3>${head}</h3>${x.draw ? '<p>Yığın bitti, bahisler iade edildi.</p>' : ''}${tags.length ? `<div class="tags">${tags.map((t) => `<span class="tag2">${t}</span>`).join('')}</div>` : ''}
    ${mine ? `<div class="gain ${mine.net < 0 ? 'neg' : ''}"><span class="coin"></span>${mine.net >= 0 ? '+' : ''}${mine.net}</div>` : ''}
    ${x.draw ? '' : `<div class="sub">${esc(win.name)} eli</div><div class="hand">${hand}</div>`}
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
  const i = rack.findIndex((t) => t && t.i === id); if (i < 0) return;
  rack[i] = null; sel = null; hintId = null; waiting = true; sfx('drop');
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
    } else if (sel === d.id && myTurn() && S.phase === 'discard') doDiscard(d.id);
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
  $('bDis').onclick = () => { if (sel != null) doDiscard(sel); };
  $('bFin').onclick = doFinish;
  $('bHint').onclick = () => {
    const ts = rack.filter(Boolean); if (!ts.length) return; let bi = 0, bv = 1e9;
    ts.forEach((t, i) => { const v = useful(t, ts); if (v < bv) { bv = v; bi = i; } });
    hintId = ts[bi].i; sel = hintId; toast('En az işine yarayan taş işaretlendi'); renderRack(); renderBtns();
  };
  $('emo').onclick = (e) => { const b = e.target.closest('button'); if (b) { send({ t: 'react', e: b.dataset.e }); sfx('tap'); } };
  $('snd').onclick = () => { snd = !snd; $('snd').style.opacity = snd ? 1 : 0.4; };
  $('help').onclick = () => {
    $('ov').innerHTML = `<div class="card"><h3>Nasıl oynanır?</h3>
    <p><b>Amaç:</b> 14 taşı perlere böl. Per ya <i>farklı renkten aynı sayı</i> (3-4 taş) ya da <i>aynı renkten ardışık</i> (en az 3) taşlardır. 12-13-1 de olur. 7 çift ile de bitirebilirsin.</p>
    <p><b>Gösterge &amp; okey:</b> ortadaki taş göstergedir. Okey (joker) aynı renkten bir üst sayıdır, altın çerçeveli görünür. ★ sahte okeydir, okeyin yerine geçen normal taştır.</p>
    <p><b>Sıra:</b> yığından ya da soldaki oyuncunun attığı taştan çek, sonra bir taş at. 35 saniyen var.</p>
    <p><b>Bitirmek:</b> atacağın son taşı seç, <b>Bitir</b>'e bas.</p>
    <p><b>Kazanç:</b> pot = bahsin ×4. Okey atarak bitirirsen ×2, çiftle bitirirsen ×2.</p>
    <div class="ctl"><button class="btn pr" id="close2">Tamam</button></div></div>`;
    $('ov').classList.add('on'); $('close2').onclick = () => $('ov').classList.remove('on');
  };
  setInterval(tick, 250);
}
function tick() {
  if (!S || S.status !== 'playing' || $('game').classList.contains('hide')) return;
  const left = Math.max(0, (S.deadline || 0) - (Date.now() + offset));
  const mine = myTurn();
  const el = $('tfill'); if (el) el.style.width = (S.deadline && mine ? (left / 35000) * 100 : 0) + '%';
  $('tbar').classList.toggle('low', mine && left < 8000);
  const cur = S.seats[S.turn];
  $('tlab').textContent = mine ? `Süre: ${Math.ceil(left / 1000)} sn` : (cur ? (cur.bot ? `${cur.name} oynuyor…` : `${cur.name} düşünüyor · ${Math.ceil(left / 1000)} sn`) : '');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b || !S) return;
  const a = b.dataset.act;
  if (a === 'bot') send({ t: 'bot', seat: +b.dataset.seat });
  else if (a === 'stake') send({ t: 'stake', v: +b.dataset.v });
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
      const u = auth.user; me = { uid: u.id, name: u.global_name || u.username };
      room = safe(Q.get('instance_id'));
    } else {
      me = { uid: Q.get('uid') || 'misafir' + Math.floor(Math.random() * 1e4), name: Q.get('name') || 'Misafir' };
      room = safe(Q.get('room') || 'demo');
    }
    $('myI').textContent = initial(me);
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
window.__okey = { get S() { return S; }, get rack() { return rack; } };
boot();
})();
