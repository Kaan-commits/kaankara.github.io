/* =========================================================
   Duble — çift taraflı hoodie
   Gerçek fotoğraflardan stop-motion. Belinden tutup yukarı
   çekince içi dışına döner; bel imleci birebir takip eder.
   - c00–c40: çevirme, a00–a15: kahverengi dans, b00–b15: çizgili dans
     (hoodie/kaynak/build.py üretir, hoodie/site/kare içine yazar)
   - Çizgiliden kahverengiye dönüş aynı karelerin tersten ve 180° dönük hâli
   - Zemindeki yazı (Sade / Sütlü) kapüşonun iki yanında durur, hep
     hoodie'nin arkasına çizilir; bel yükseldikçe biri silinir öbürü çıkar
   - Kareler ancak bölüme yaklaşınca yüklenir, ekrandan çıkınca her şey durur
   ========================================================= */
(function () {
  const sec = document.getElementById("duble");
  if (!sec) return;
  const $ = (s) => sec.querySelector(s);
  const KARE = "hoodie/site/kare/";
  const cv = $(".d-cv"), c = cv.getContext("2d"), alan = $(".d-alan"), tut = $(".d-tut"), ipucu = $(".d-ipucu");
  const flipB = $("[data-cevir]"), danceB = $("[data-dans]"), say = $(".d-duyur"), yuz = [...sec.querySelectorAll(".d-yuz b")];

  const LW = 1100, LH = 870, FW = 1080, FH = 860, N = 41, D = 16;
  // Belin kenarının her fotoğraftaki yüksekliği (yaka = 0). Bel, imleci buna göre takip eder.
  const HEM = [411, 325, 252, 161, 75, -52, -134, -174, -224, -234, -384];
  const SON = HEM.length - 1;
  // Yazının kapüşonun soluna ve sağına düşen parçaları
  const YAZI = { tr: [["Sa", "de"], ["Süt", "lü"]], en: [["Bla", "ck"], ["With", "milk"]] };
  const YAZI_Y = [-205, 235], BOSLUK = [125, 125];

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const en = () => !!window.i18n && window.i18n.lang === "en";
  const t = (key, tr) => (en() ? window.i18n.t(key) : tr);
  const pad = (n) => String(n).padStart(2, "0");
  const F = { c: [], a: [], b: [] };
  let side = 0, u = 0, r = 0, dance = -1, hold = null, raf = 0, pend = "", timer = 0;
  let touched = false, ready = false, canDance = false, bad = 0, loaded = 0, started = false;
  let S = 1, cx = 0, cy = 0, W = 0, H = 0, dpr = 1, shows = 0;
  let arrived = false, onScreen = false, awake = false;

  /* ---------- Yükleme ---------- */
  const one = (k, i) => new Promise((ok) => {
    const m = new Image();
    m.onload = () => { F[k][i] = m; ok(true); };
    m.onerror = () => ok(false);
    m.src = `${KARE}${k}${pad(i)}.webp`;
  });
  const batch = (q, tick) => Promise.all([...Array(8)].map(async () => {
    while (q.length) {
      const [k, i] = q.shift();
      if (!(await one(k, i)) && !(await one(k, i))) bad++;
      tick();
    }
  }));
  async function load() {
    if (started) return;
    started = true;
    hint();
    await one("c", 0);
    draw();
    const q = [], q2 = [];
    for (let i = 1; i < N; i++) q.push(["c", i]);
    for (const k of "ab") for (let i = 0; i < D; i++) q2.push([k, i]);
    await batch(q, () => { loaded++; hint(); });
    ready = true;
    flipB.disabled = false;
    hint();
    draw();
    if (awake) idle(1200);
    await batch(q2, () => {});   // dans kareleri sonra gelir: çevirmek için beklenmez
    canDance = F.a.filter(Boolean).length === D && F.b.filter(Boolean).length === D;
    danceB.disabled = !canDance;
    hint();
  }
  function hint() {
    ipucu.textContent = bad ? t("dbl.err", "Bazı kareler yüklenemedi, sayfayı yenile")
      : ready ? t("dbl.hint", "Belinden tut, yukarı çek")
      : `${t("dbl.load", "Yükleniyor, yüzde")} ${Math.round((loaded / (N - 1)) * 100)}`;
  }

  /* ---------- Çizim ---------- */
  function size() {
    W = sec.clientWidth; H = sec.clientHeight;
    if (!W || !H) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    const w = alan.offsetWidth + 24, h = alan.offsetHeight;
    S = Math.max(0.1, Math.min(w / LW, h / LH, 1.15));
    cx = W / 2; cy = alan.offsetTop + h / 2;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    Object.assign(tut.style, { left: `${cx - (FW / 2) * S}px`, top: `${cy - (FH / 2) * S}px`, width: `${FW * S}px`, height: `${FH * S}px` });
    draw();
  }
  const hemAt = (p) => {
    const q = p * SON, i = Math.min(SON - 1, Math.floor(q));
    return HEM[i] + (HEM[i + 1] - HEM[i]) * (q - i);
  };
  const FONT = '"Rock Salt TR", "Comic Sans MS", cursive';
  // Yazı karenin kendi düzleminde durur: kahverengi yüzde Sade dik, çizgili yüzde Sütlü baş aşağı.
  // Böylece hoodie dönünce yazı da onunla birlikte düzelir.
  function word(n, hem) {
    const [L, R] = YAZI[en() ? "en" : "tr"][n];
    const room = Math.min(W / 2 / S - 14, 760) - BOSLUK[n];
    c.save();
    c.beginPath();
    if (n === 0) c.rect(-3000, -3000, 6000, 3000 + hem); else c.rect(-3000, hem, 6000, 3000);
    c.clip();
    c.translate(0, YAZI_Y[n]);
    if (n) c.rotate(Math.PI);
    c.font = `100px ${FONT}`;
    const box = (s) => { const m = c.measureText(s); return { l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent }; };
    const a = box(L), b = box(R);
    const k = Math.min(room / (a.l + a.r), room / (b.l + b.r), 330 / (Math.max(a.a, b.a) + Math.max(a.d, b.d)));
    c.font = `${100 * k}px ${FONT}`;
    const y = ((Math.max(a.a, b.a) - Math.max(a.d, b.d)) / 2) * k;
    c.fillStyle = "#fff6e6";
    c.fillText(L, -BOSLUK[n] - a.r * k, y);
    c.fillText(R, BOSLUK[n] + b.l * k, y);
    c.restore();
  }
  function draw() {
    if (!cv.width) return;
    const p = side ? 1 - u : u;   // 0 = kahverengi, 1 = çizgili (karedeki ilerleme)
    const m = (dance >= 0 && F[side ? "b" : "a"][dance]) || F.c[Math.round(p * (N - 1))];
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    if (!m) return;
    const z = (1 - 0.1 * Math.sin(Math.PI * r)) * S * dpr;
    c.setTransform(z, 0, 0, z, cx * dpr, cy * dpr);
    c.rotate(Math.PI * (side + r));
    const hem = hemAt(p) * 1.25;
    word(0, hem);
    word(1, hem);
    c.drawImage(m, -FW / 2, -FH / 2, FW, FH);
  }

  /* ---------- Çevirme ---------- */
  const hemOf = (v) => (side ? -hemAt(1 - v) : hemAt(v));
  function uFor(y) {
    let a = 0, b = 1;
    for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (hemOf(m) > y) a = m; else b = m; }
    return (a + b) / 2;
  }
  function tween(set, from, to, ms, next) {
    if (calm) { set(to); draw(); return next(); }
    const s = performance.now();
    const go = (now) => {
      const k = Math.min(1, Math.max(0, (now - s) / ms)), e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      set(from + (to - from) * e);
      draw();
      if (k < 1) raf = requestAnimationFrame(go); else next();
    };
    raf = requestAnimationFrame(go);
  }
  function label(speak) {
    const n = side ? t("dbl.b.long", "Sütlü, krem çizgili yüzü") : t("dbl.a.long", "Sade, düz kahverengi yüzü");
    cv.setAttribute("aria-label", `${t("dbl.alt", "Duble, çift taraflı hoodie")}: ${n}`);
    yuz.forEach((b, i) => b.classList.toggle("on", i === side));
    if (speak) say.textContent = `${t("dbl.now", "Şimdi dışarıda")}: ${n}`;
  }
  function commit() { side = 1 - side; u = 0; r = 0; pend = ""; draw(); label(true); idle(2600); }
  function run(on, ms) {
    pend = on ? "on" : "off";
    tween((v) => (u = v), u, on ? 1 : 0, ms, () => {
      if (on) tween((v) => (r = v), 0, 1, 650, commit);
      else { pend = ""; idle(2600); }
    });
  }
  function stop() {
    cancelAnimationFrame(raf); clearTimeout(timer);
    dance = -1;
    if (pend === "on") commit(); else if (pend) { u = 0; pend = ""; }
    clearTimeout(timer);
    draw();
  }

  /* ---------- Dans ve kendi hâli ---------- */
  function boogie(loops, next) {
    let i = 0;
    const step = () => {
      if (i >= D * loops) { dance = -1; draw(); return next(); }
      dance = i++ % D;
      draw();
      timer = setTimeout(step, 80);
    };
    step();
  }
  function idle(ms) {
    clearTimeout(timer);
    if (calm || !awake || !ready) return;
    timer = setTimeout(() => {
      if (!canDance) return idle(1000);
      boogie(2, () => {
        shows++;
        if (!touched && shows === 1) timer = setTimeout(() => run(true, 2000), 900);
        else idle(5000);
      });
    }, ms);
  }
  function wake() {
    const on = arrived && onScreen && !document.hidden;
    if (on === awake) return;
    awake = on;
    if (on) { load(); idle(1200); } else { release(false); stop(); }
  }

  /* ---------- El ---------- */
  function release(play) {
    if (hold === null) return;
    hold = null;
    tut.classList.remove("tutuyor");
    const on = u > 0.42;
    if (play) run(on, Math.max(160, 1300 * Math.abs((on ? 1 : 0) - u)));
    else u = 0;
  }
  tut.addEventListener("pointerdown", (e) => {
    if (!ready || hold !== null || e.button) return;
    touched = true;
    if (e.pointerType === "touch" && !e.target.closest(".d-bel")) {
      if (dance >= 0) { stop(); idle(5000); }   // belin dışı: dansı durdur, sayfa kaysın
      return;
    }
    e.preventDefault();
    stop();
    try { tut.setPointerCapture(e.pointerId); } catch (err) {}
    hold = e.clientY;
    tut.classList.add("tutuyor");
  });
  tut.addEventListener("pointermove", (e) => {
    if (hold === null) return;
    u = e.clientY >= hold ? 0 : uFor(hemOf(0) + (e.clientY - hold) / S);
    draw();
  });
  tut.addEventListener("pointerup", () => release(true));
  tut.addEventListener("pointercancel", () => release(true));
  flipB.addEventListener("click", () => { if (!ready) return; touched = true; stop(); run(true, 2000); });
  danceB.addEventListener("click", () => { if (!canDance) return; touched = true; stop(); boogie(3, () => idle(5000)); });

  /* ---------- Sayfayla bağ ---------- */
  new ResizeObserver(size).observe(alan);
  new ResizeObserver(size).observe(sec);
  new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; wake(); }, { threshold: 0.15 }).observe(sec);
  document.addEventListener("visibilitychange", wake);
  document.addEventListener("langchange", () => { hint(); label(); draw(); });
  if (document.fonts) document.fonts.load(`100px ${FONT}`, "Sütlü").then(draw, () => {});
  label();
  size();

  // Giriş animasyonu yoksa (hareket azaltılmış) bölüm düz akışta durur: yaklaşınca yükle
  new IntersectionObserver((es, io) => {
    if (document.documentElement.classList.contains("entry-on")) return io.disconnect();
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); arrived = true; load(); wake(); }
  }, { rootMargin: "100% 0px" }).observe(sec);

  // togy.js: k = 0 (uzakta) … 1 (ekranı kapladı)
  window.duble = {
    yukle: load,
    yaklas(k) {
      const a = k >= 1;
      sec.classList.toggle("yolda", k > 0);
      sec.classList.toggle("geldi", a);
      sec.style.transform = a || k <= 0 ? "" : `scale(${k.toFixed(4)})`;
      if (a !== arrived) { arrived = a; wake(); }
    },
  };
})();
