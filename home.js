(function () {
  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  /* serit yazilari */
  var unit = "★ HËLLSTARS ★ BIGGER THAN SATAN ★ ";
  [$("rb1"), $("rb2")].forEach(function (el) { if (el) { var s = ""; for (var i = 0; i < 24; i++) s += unit; el.textContent = s; } });

  /* baslik yazma efekti */
  var typed = $("typed"), full = ">hëllstars", ti = 0;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function type() { if (!typed) return; if (reduce) { typed.textContent = full; return; } if (ti <= full.length) { typed.textContent = full.slice(0, ti++); setTimeout(type, 110); } }

  /* giris + muzik */
  var ov = $("overlay"), audio = $("music"), mute = $("mute"), mb = $("mute-b"), vol = $("vol"), vn = $("vol-n");
  var gateDone = root.classList.contains("gate-pass");
  function enter() {
    if (root.classList.contains("entered")) return;
    root.classList.add("entered");
    if (ov) ov.classList.add("is-hidden");
    setTimeout(type, 250);
    if (audio) {
      audio.volume = (Number(vol.value) || 50) / 100;
      var p = audio.play(); if (p && p.catch) p.catch(function () {});
      if (mute) mute.hidden = false;
    }
  }
  if (ov) ov.addEventListener("click", enter);
  if (mb) mb.addEventListener("click", function () {
    var m = mb.getAttribute("aria-pressed") !== "true";
    mb.setAttribute("aria-pressed", String(m)); mb.setAttribute("aria-label", m ? "Sesi aç" : "Sesi kapat");
    if (audio) { audio.muted = m; if (!m && audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); } }
  });
  if (vol) vol.addEventListener("input", function () { vn.textContent = vol.value; if (audio) audio.volume = vol.value / 100; });

  /* discord profili */
  var STATUS = { online: "çevrimiçi", idle: "boşta", dnd: "rahatsız etmeyin", offline: "çevrimdışı" };
  var sp = null, spTimer = 0;
  function mmss(ms) { var s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  function tickSpotify() {
    if (!sp || !sp.start || !sp.end) return;
    var len = sp.end - sp.start, cur = Math.min(len, Math.max(0, Date.now() - sp.start));
    $("sp-fill").style.width = (cur / len * 100).toFixed(1) + "%";
    $("sp-cur").textContent = mmss(cur); $("sp-len").textContent = mmss(len);
  }
  function render(d) {
    var u = d.discord_user || {};
    var name = u.global_name || u.username || "hëllstars";
    $("user-name").textContent = name;
    $("user-handle").textContent = u.username ? "@" + u.username : "";
    var st = d.discord_status || "offline";
    $("user-dot").setAttribute("data-status", st); $("user-status").textContent = STATUS[st] || st;
    var img = $("user-avatar");
    if (u.id && u.avatar) {
      var src = "https://cdn.discordapp.com/avatars/" + u.id + "/" + u.avatar + ".png?size=128";
      if (img.getAttribute("src") !== src) { img.onload = function () { img.hidden = false; var f = document.querySelector(".avatar-fallback"); if (f) f.hidden = true; }; img.src = src; }
    }
    var acts = d.activities || [], custom = null, game = null;
    acts.forEach(function (a) { if (a.type === 4) custom = a; else if (a.type === 0 && !game) game = a; });
    var ce = $("user-custom");
    if (custom && (custom.state || (custom.emoji && custom.emoji.name))) { ce.textContent = ((custom.emoji && custom.emoji.name && !custom.emoji.id) ? custom.emoji.name + " " : "") + (custom.state || ""); ce.hidden = false; } else ce.hidden = true;
    var ge = $("user-game");
    if (game) { ge.innerHTML = ""; ge.appendChild(document.createTextNode("oynuyor: ")); var b = document.createElement("b"); b.textContent = game.name; ge.appendChild(b); if (game.details) ge.appendChild(document.createTextNode(" • " + game.details)); ge.hidden = false; } else ge.hidden = true;
    var box = $("user-spotify");
    if (d.listening_to_spotify && d.spotify) {
      sp = d.spotify; box.hidden = false;
      $("sp-song").textContent = sp.song || ""; $("sp-artist").textContent = sp.artist || "";
      var art = $("sp-art"); if (sp.art) { art.src = sp.art; art.hidden = false; var fb = document.querySelector(".sp-art-fallback"); if (fb) fb.hidden = true; } else art.hidden = true;
      var timed = !!(sp.start && sp.end); $("sp-bar").hidden = !timed; $("sp-time").hidden = !timed;
      tickSpotify(); if (!spTimer) spTimer = setInterval(tickSpotify, 1000);
    } else { sp = null; box.hidden = true; if (spTimer) { clearInterval(spTimer); spTimer = 0; } }
  }
  function load() {
    fetch("/api/presence", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.success && j.data) render(j.data); }).catch(function () {});
  }
  load(); setInterval(load, 15000);

  /* kapi gecildiyse: tiklama ekrani gorunur kalir; gate bitince html.gating kalkar (gate.js) */
})();

/* tema düğmesi: atari (varsayılan) ⇄ sprey */
(function(){
  var b=document.createElement('button');b.className='tema-b';b.type='button';b.setAttribute('aria-label','Temayı değiştir');b.textContent='◐';
  b.onclick=function(){var h=document.documentElement;var s=h.getAttribute('data-tema')==='sprey';
    if(s)h.removeAttribute('data-tema');else h.setAttribute('data-tema','sprey');
    try{localStorage.setItem('hs-tema',s?'atari':'sprey')}catch(e){}};
  document.body.appendChild(b);
})();
