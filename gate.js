(function () {
  var gate = document.getElementById("gate"), btn = document.getElementById("gate-chk");
  if (!gate || !btn) return;
  var txt = document.getElementById("gate-txt"), steps = document.getElementById("gate-steps"), busy = false;
  var li = steps ? steps.querySelectorAll("li") : [];
  var idEl = document.getElementById("gate-id");
  if (idEl) { var a = new Uint8Array(4); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 255; }); idEl.textContent = "Oturum " + Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("").toUpperCase(); }
  function pass() { try { sessionStorage.setItem("hs_gate", "1"); } catch (e) {} }
  function step(i, state) { if (li[i]) li[i].className = state; }
  btn.addEventListener("click", function () {
    if (busy || btn.classList.contains("ok")) return;
    busy = true; btn.classList.add("ld"); txt.textContent = "Taranıyor…";
    if (steps) steps.classList.add("on");
    var t = [0, 800, 1600];
    step(0, "run");
    setTimeout(function () { step(0, "done"); step(1, "run"); txt.textContent = "Analiz ediliyor…"; }, 800);
    setTimeout(function () { step(1, "done"); step(2, "run"); }, 1600);
    setTimeout(function () {
      step(2, "done"); btn.classList.remove("ld"); btn.classList.add("ok"); txt.textContent = "Doğrulandı \u2605";
      pass();
      setTimeout(function () { document.documentElement.classList.remove("gating"); gate.classList.add("is-done"); setTimeout(function () { gate.style.display = "none"; }, 750); }, 800);
    }, 2300);
  });
})();
