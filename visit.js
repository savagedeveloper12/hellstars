(function () {
  var card = document.querySelector(".card.user");
  if (!card || !card.parentNode) return;
  var KEY = "hs_visitor", seen = null;
  try { seen = localStorage.getItem(KEY); } catch (e) {}
  var box = document.createElement("div");
  box.className = "vis"; box.hidden = true;
  box.innerHTML = '<span class="vis-l">ziyaretçi</span><span class="vis-n" id="vis-n">0</span><span class="vis-m" id="vis-m"></span>';
  card.parentNode.insertBefore(box, card.nextSibling);
  var nEl = document.getElementById("vis-n"), mEl = document.getElementById("vis-m");
  var fmt = function (x) { return x.toLocaleString("tr-TR"); };
  function count(to) {
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || to < 2) { nEl.textContent = fmt(to); return; }
    var t0 = performance.now(), dur = 1400;
    (function tick(t) {
      var p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
      nEl.textContent = fmt(Math.round(to * e));
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }
  fetch("/api/presence?visit=1&seen=" + (seen ? "1" : "0"), { cache: "no-store" })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d || !d.success) return;
      if (d.mine) { try { localStorage.setItem(KEY, String(d.mine)); } catch (e) {} seen = String(d.mine); }
      box.hidden = false; box.classList.add("in");
      count(d.total);
      if (seen) mEl.textContent = "sen " + fmt(Number(seen)) + ". ziyaretçisin";
    })
    .catch(function () {});
})();
