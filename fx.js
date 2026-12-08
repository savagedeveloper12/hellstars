(function () {
  /* ---- otomatik hafif mod: telefon kasıyorsa ağır efektleri (duman, ateş, kıvılcım) kapatır ---- */
  var root = document.documentElement;
  function goLite() {
    root.classList.add("lite");
    try { if (typeof particles !== "undefined") particles.length = 0; } catch (e) {}
  }
  var forced = null;
  try { forced = localStorage.getItem("hs_lite"); } catch (e) {}
  if (forced === "1") { goLite(); }
  else if (forced !== "0") {
    var ov = document.getElementById("overlay");
    var started = false;
    function probe() {
      if (started) return; started = true;
      setTimeout(function () {
        var last = 0, n = 0, sum = 0;
        function f(t) {
          if (last) { sum += t - last; n++; }
          last = t;
          if (n < 90) return requestAnimationFrame(f);
          if (document.hidden) return;
          if (sum / n > 24) { goLite(); try { localStorage.setItem("hs_lite", "1"); } catch (e) {} }
        }
        requestAnimationFrame(f);
      }, 1500);
    }
    if (ov) { if (ov.classList.contains("is-hidden")) probe(); else new MutationObserver(function () { if (ov.classList.contains("is-hidden")) probe(); }).observe(ov, { attributes: true, attributeFilter: ["class"] }); }
  }
  var card = document.querySelector(".card.user");
  if (!card) return;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- 3D tilt ---- */
  var shine = document.createElement("span"); shine.className = "fx-shine"; shine.setAttribute("aria-hidden", "true");
  card.appendChild(shine);
  var MAX = 11, raf = 0, rest;
  function tilt(cx, cy) {
    var r = card.getBoundingClientRect();
    var x = Math.min(Math.max((cx - r.left) / r.width, 0), 1), y = Math.min(Math.max((cy - r.top) / r.height, 0), 1);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function () {
      card.classList.remove("tilt-rest"); card.classList.add("tilting");
      card.style.setProperty("--ry", ((x - .5) * 2 * MAX).toFixed(2) + "deg");
      card.style.setProperty("--rx", ((.5 - y) * 2 * MAX).toFixed(2) + "deg");
      card.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
      card.style.setProperty("--my", (y * 100).toFixed(1) + "%");
    });
  }
  function reset() {
    cancelAnimationFrame(raf);
    card.classList.remove("tilting"); card.classList.add("tilt-rest");
    card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg");
    clearTimeout(rest); rest = setTimeout(function () { card.classList.remove("tilt-rest"); }, 520);
  }
  if (!reduce) {
    card.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") tilt(e.clientX, e.clientY); });
    card.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") reset(); });
    card.addEventListener("touchstart", function (e) { var t = e.touches[0]; tilt(t.clientX, t.clientY); }, { passive: true });
    card.addEventListener("touchmove", function (e) { var t = e.touches[0]; tilt(t.clientX, t.clientY); }, { passive: true });
    card.addEventListener("touchend", reset); card.addEventListener("touchcancel", reset);
  }

  /* ---- ses ayarı ---- */
  var music = document.getElementById("music"), mute = document.getElementById("mute");
  if (music && mute) {
    var KEY = "hs_vol", v = 0.7;
    try { var sv = parseFloat(localStorage.getItem(KEY)); if (sv >= 0 && sv <= 1) v = sv; } catch (e) {}
    var svg = mute.querySelector("svg");
    if (svg) svg.innerHTML = '<path class="speaker" d="M4 9v6h4l5 4V5L8 9z"/><path class="waves w1" d="M16 9.5a3.5 3.5 0 0 1 0 5"/><path class="waves w2" d="M18.6 6.8a7.5 7.5 0 0 1 0 10.4"/><path class="cross" d="M16 9l6 6M22 9l-6 6"/>';
    var box = document.createElement("div"); box.className = "fx-vol"; box.hidden = mute.hidden;
    document.body.appendChild(box);
    box.appendChild(mute);
    var mid = document.createElement("div"); mid.className = "fx-mid";
    mid.innerHTML = '<input type="range" id="fx-vr" min="0" max="100" step="1" aria-label="Ses seviyesi"><div class="fx-ticks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>';
    box.appendChild(mid);
    var eq = document.createElement("span"); eq.className = "fx-eq"; eq.setAttribute("aria-hidden", "true"); eq.innerHTML = "<i></i><i></i><i></i><i></i>"; box.appendChild(eq);
    var num = document.createElement("span"); num.className = "fx-vn"; box.appendChild(num);
    var rng = document.getElementById("fx-vr"), pulse;
    function setVol(x, save) {
      v = Math.min(1, Math.max(0, x)); music.volume = v;
      var pct = Math.round(v * 100);
      rng.value = pct; box.style.setProperty("--p", pct + "%"); box.style.setProperty("--v", v.toFixed(2)); num.textContent = pct;
      num.classList.remove("pop"); void num.offsetWidth; num.classList.add("pop");
      mute.dataset.lvl = v === 0 ? "0" : v < 0.45 ? "1" : "2";
      if (save) { try { localStorage.setItem(KEY, String(v)); } catch (e) {} }
      if (v > 0 && music.muted) mute.click();
      box.classList.add("pulse"); clearTimeout(pulse); pulse = setTimeout(function () { box.classList.remove("pulse"); }, 250);
    }
    setVol(v, false);
    rng.addEventListener("input", function () { setVol(rng.value / 100, true); });
    rng.addEventListener("wheel", function (e) { e.preventDefault(); setVol(v + (e.deltaY < 0 ? .05 : -.05), true); }, { passive: false });
    function playing() { box.classList.toggle("quiet", music.muted || music.paused || v === 0); }
    ["play", "pause", "volumechange"].forEach(function (ev) { music.addEventListener(ev, playing); }); playing();
    new MutationObserver(function () { box.hidden = mute.hidden; playing(); }).observe(mute, { attributes: true, attributeFilter: ["hidden"] });
  }
})();
