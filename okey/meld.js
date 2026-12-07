// Okey 101 per kuralları. Hem bot hem tarayıcı aynı dosyayı kullanır (tek kaynak).
// Taş: { i, c: renk 0-3, n: sayı 1-13, f: sahte okey (1/0) }. ok = { c, n } gerçek okey (joker) taşı.
(function (root) {
  const isJoker = (t, ok) => !t.f && t.c === ok.c && t.n === ok.n;
  const val = (n, high) => (n === 1 ? (high ? 11 : 1) : n); // As: dizide başta 1, sonda 11; küçük sette 11
  const JOKER_PEN = 25;

  /** Taş listesi geçerli bir per mi? Geçerliyse { kind, pts, cells:[{t,c,n,jk}] } döner, değilse null. */
  function resolve(tiles, ok) {
    const jokers = tiles.filter((t) => isJoker(t, ok));
    const norm = tiles.filter((t) => !isJoker(t, ok)).map((t) => (t.f ? { t, c: ok.c, n: ok.n } : { t, c: t.c, n: t.n }));
    const J = jokers.length; const total = tiles.length;
    if (total < 3 || !norm.length) return null;
    let best = null;
    const n0 = norm[0].n;
    if (total <= 4 && norm.every((x) => x.n === n0) && new Set(norm.map((x) => x.c)).size === norm.length) {
      const used = new Set(norm.map((x) => x.c)); const free = [0, 1, 2, 3].filter((c) => !used.has(c));
      const cells = norm.map((x) => ({ t: x.t, c: x.c, n: x.n, jk: 0 }));
      jokers.forEach((jt, k) => cells.push({ t: jt, c: free[k], n: n0, jk: 1 }));
      best = { kind: 'set', pts: val(n0, true) * total, cells };
    }
    const c0 = norm[0].c;
    if (total <= 14 && norm.every((x) => x.c === c0)) {
      const aces = norm.filter((x) => x.n === 1).length;
      for (let h = 0; h <= aces; h += 1) {
        let hi = h; const pos = norm.map((x) => { if (x.n === 1 && hi > 0) { hi -= 1; return { x, p: 14 }; } return { x, p: x.n }; });
        const ps = pos.map((o) => o.p);
        if (new Set(ps).size !== ps.length) continue;
        const lo = Math.min(...ps); const top = Math.max(...ps);
        const gaps = (top - lo + 1) - norm.length;
        if (gaps > J) continue;
        const extra = J - gaps;
        const up = Math.min(extra, 14 - top); const down = extra - up;
        if (down > lo - 1) continue;
        const start = lo - down; const end = top + up;
        const at = new Map(pos.map((o) => [o.p, o.x]));
        let jk = 0; let pts = 0; const cells = [];
        for (let p = start; p <= end; p += 1) {
          const x = at.get(p);
          const n = p === 14 ? 1 : p;
          pts += p === 14 ? 11 : p;
          if (x) cells.push({ t: x.t, c: x.c, n, jk: 0 }); else { cells.push({ t: jokers[jk], c: c0, n, jk: 1 }); jk += 1; }
        }
        if (!best || pts > best.pts) best = { kind: 'run', pts, cells };
      }
    }
    return best;
  }

  /** Kalan eldeki ceza puanı (açmamışsa 202) */
  function penalty(hand, ok, opened) {
    if (!opened) return 202;
    return hand.reduce((s, t) => s + (isJoker(t, ok) ? JOKER_PEN : t.f ? val(ok.n, true) : val(t.n, true)), 0);
  }

  const api = { resolve, penalty, isJoker, val, JOKER_PEN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Meld101 = api;
}(typeof self !== 'undefined' ? self : this));
