(function () {
  var root = document.documentElement;
  var card = document.querySelector(".card.user");
  if (!card) return;
  var $ = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)").matches;

  /* ---- yumuşak eğim: imleci gecikmeli (lerp) takip eder, sadece kart üstündeyken çalışır ---- */
  card.classList.add("fx-tilt"); card.setAttribute("tabindex", "0"); card.setAttribute("role", "button"); card.setAttribute("aria-label", "Profili aç");
  var tx = 0, ty = 0, cx = 0, cy = 0, run = 0, over = false, MAX = 6;
  function loop() {
    cx += (tx - cx) * .14; cy += (ty - cy) * .14;
    card.style.setProperty("--rx", cy.toFixed(2) + "deg"); card.style.setProperty("--ry", cx.toFixed(2) + "deg");
    if (over || Math.abs(tx - cx) > .02 || Math.abs(ty - cy) > .02) run = requestAnimationFrame(loop); else run = 0;
  }
  if (fine && !reduce) {
    card.addEventListener("pointermove", function (e) {
      var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      tx = (x - .5) * 2 * MAX; ty = (.5 - y) * 2 * MAX; over = true;
      card.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); card.style.setProperty("--my", (y * 100).toFixed(1) + "%"); card.style.setProperty("--sh", "1");
      if (!run) run = requestAnimationFrame(loop);
    });
    card.addEventListener("pointerleave", function () { over = false; tx = 0; ty = 0; card.style.setProperty("--sh", "0"); if (!run) run = requestAnimationFrame(loop); });
  }

  /* ---- profil penceresi ---- */
  var dlg = document.createElement("dialog"); dlg.className = "pw"; dlg.setAttribute("aria-label", "Profil");
  dlg.innerHTML = '<div class="pw-box"><div class="pw-bar"><span>&gt;profil</span><button type="button" class="pw-x" aria-label="Kapat">x</button></div>' +
    '<div class="pw-head"><img class="pw-av" alt="" width="96" height="96"><div><div class="pw-n"></div><div class="pw-h"></div><div class="pw-s"><i></i><span></span></div></div></div>' +
    '<div class="pw-badges"></div><div class="pw-row pw-c" hidden></div><div class="pw-row pw-g" hidden></div><div class="pw-row pw-m" hidden></div></div>';
  document.body.appendChild(dlg);
  var q = function (s) { return dlg.querySelector(s); };
  function fill() {
    var src = ($("user-avatar") || {}).src, av = q(".pw-av");
    if (src && !$("user-avatar").hidden) { av.src = src.replace("size=128", "size=256"); av.hidden = false; } else { av.src = "assets/logo.png"; av.hidden = false; }
    q(".pw-n").textContent = $("user-name").textContent; q(".pw-h").textContent = $("user-handle").textContent;
    var dot = $("user-dot"); q(".pw-s i").setAttribute("data-st", dot ? dot.getAttribute("data-status") : "offline"); q(".pw-s span").textContent = $("user-status").textContent;
    var b = $("user-badges"); q(".pw-badges").innerHTML = b ? b.outerHTML.replace(/ id="user-badges"/, "") : "";
    var c = $("user-custom"), g = $("user-game"), s = $("user-spotify");
    q(".pw-c").hidden = c.hidden; q(".pw-c").textContent = c.textContent;
    q(".pw-g").hidden = g.hidden; q(".pw-g").textContent = g.textContent;
    var m = q(".pw-m"); m.hidden = s.hidden;
    if (!s.hidden) m.textContent = "dinliyor: " + $("sp-song").textContent + " · " + $("sp-artist").textContent;
  }
  var last = null;
  function open() {
    if (dlg.open) return; last = document.activeElement; fill(); dlg.classList.remove("out");
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  }
  function close() {
    if (!dlg.open || dlg.classList.contains("out")) return;
    if (reduce) { dlg.close(); return; }
    dlg.classList.add("out");
    setTimeout(function () { dlg.close(); dlg.classList.remove("out"); }, 180);
  }
  dlg.addEventListener("close", function () { if (last && last.focus) last.focus(); });
  dlg.addEventListener("cancel", function (e) { e.preventDefault(); close(); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg || e.target.classList.contains("pw-x")) close(); });
  var press = { x: 0, y: 0 };
  card.addEventListener("pointerdown", function (e) { press.x = e.clientX; press.y = e.clientY; });
  card.addEventListener("click", function (e) { if (Math.abs(e.clientX - press.x) < 8 && Math.abs(e.clientY - press.y) < 8) open(); });
  card.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });

  /* ---- hoş geldin kutusu: oturumda bir kez ---- */
  var shown = false;
  function toast() {
    if (shown) return; shown = true;
    try { if (sessionStorage.getItem("hs_welcome")) return; sessionStorage.setItem("hs_welcome", "1"); } catch (e) {}
    var t = document.createElement("div"); t.className = "fx-toast"; t.setAttribute("role", "status"); t.textContent = "hoş geldin ★";
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2700);
  }
  if (root.classList.contains("entered")) toast();
  else new MutationObserver(function (m, o) { if (root.classList.contains("entered")) { o.disconnect(); setTimeout(toast, 500); } }).observe(root, { attributes: true, attributeFilter: ["class"] });
})();
