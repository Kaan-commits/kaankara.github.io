/* =========================================================
   Duck OS — masaüstü slime'ı
   Jöle gibi bir slime masaüstünde yaşar: zıplayarak gezinir,
   esner, yayılıp uyur. Fareyle (ya da parmakla) tutulunca damla
   gibi sarkar, fırlatılınca uçar, çarpınca yassılaşıp titrer;
   yüksekten düşerken kendini yayıp süzülür. Pencerelerin
   üstüne konar, pencere sürüklenirse üstünde gider.
   ?slimesiz ile kapatılır.
   ========================================================= */
(function () {
  "use strict";

  /* ---------- Renkler ---------- */
  const PAL = {
    K: "#1d4a32", // dış çizgi
    G: "#5ad66f", // jöle
    D: "#36a957", // gölge
    J: "#a8f5a6", // kenar ışığı
    h: "#ffffff", // parıltı
    e: "#17261d", // göz, ağız
    k: "#2b2220", // kalp çizgisi
    p: "#ff8fb0", // yanak
    r: "#ff6f8a", // ağız içi, kalp
    y: "#ffd84a", // yıldız
    b: "#a8d0ff", // Z
  };

  /* ---------- Slime ----------
     Piksel haritası yok: şekil her karede hesaplanır, böylece
     ezilir, uzar, sarkar, yayılır. Kubbe (ayakta), damla (tutulunca),
     top (uçarken). Yüz şeklin boyuna göre yerleşir. */
  const GW = 40, GH = 50;          // tuval ızgarası (hücre)
  const MID = GW / 2;              // orta çizgi (19 ile 20 arası)
  const canvasPx = () => (matchMedia("(max-width: 720px)").matches ? 3 : 4);

  // Pozun üst satırı (taban GH - 1)
  const TOP = { stand: GH - 13, loaf: GH - 9, dangle: GH - 20, fly: GH - 16 };
  const SCRUFF = TOP.dangle + 1;   // tutulunca imlecin geldiği satır

  function px(ctx, ch, x, y) {
    ctx.fillStyle = PAL[ch];
    ctx.fillRect(x, y, 1, 1);
  }

  // Yarı genişlik: v = 0 taban, 1 tepe
  function halfWidth(kind, w, v) {
    let k;
    if (kind === "drop") {
      // altta yuvarlak bir torba, yukarı doğru tutulan noktaya incelir
      k = v > 0.4 ? 0.14 + 0.86 * Math.pow(1 - (v - 0.4) / 0.6, 1.25) : Math.sqrt(Math.max(0, 1 - Math.pow((0.4 - v) / 0.55, 2)));
    } else if (kind === "ball") {
      const t = 2 * v - 1;
      return (w / 2) * Math.sqrt(Math.max(0, 1 - t * t));
    } else {
      k = Math.pow(Math.max(0, 1 - Math.pow(v, 2.4)), 1 / 2.4);
    }
    if (v < 0.12) k *= 0.8 + 1.65 * v;   // tabanın köşeleri yuvarlak
    return (w / 2) * k;
  }

  // Gövdeyi çizer, yüzün yerini döndürür
  function blob(ctx, kind, w, h, base) {
    const inside = (x, y) => {
      const v = (base + 1 - (y + 0.5)) / h;
      if (v <= 0 || v > 1) return false;
      return Math.abs(x + 0.5 - MID) < halfWidth(kind, w, v);
    };
    const x0 = Math.floor(MID - w / 2) - 1, x1 = Math.ceil(MID + w / 2) + 1;
    const y0 = Math.floor(base - h) - 1;
    const hlx = Math.round(MID - w * 0.27), hly = Math.round(base - h * (kind === "drop" ? 0.5 : 0.74));
    for (let y = y0; y <= base; y++) {
      for (let x = x0; x <= x1; x++) {
        if (!inside(x, y)) continue;
        let ch;
        if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) ch = "K";
        else {
          const u = (x + 0.5 - MID) / (w / 2);
          const v = (base + 1 - (y + 0.5)) / h;
          if ((!inside(x - 2, y) || !inside(x, y - 2)) && u < 0.25 && v > 0.35) ch = "J";
          else if (v < 0.2 || u > 0.58 || (!inside(x + 2, y) && u > 0)) ch = "D";
          else ch = "G";
          if ((x === hlx || x === hlx + 1) && y === hly) ch = "h";
          if (x === hlx && y === hly + 1) ch = "h";
          if (x === hlx + 3 && y === hly - 1) ch = "h";
        }
        ctx.globalAlpha = ch === "K" || ch === "h" ? 1 : 0.9;
        px(ctx, ch, x, y);
      }
    }
    ctx.globalAlpha = 1;
    // iç kabarcıklar
    const b1 = [Math.round(MID + w * 0.2), Math.round(base - h * 0.28)];
    if (inside(b1[0] - 1, b1[1]) && inside(b1[0] + 1, b1[1])) px(ctx, "J", b1[0], b1[1]);
    const eyeY = Math.round(base - h * (kind === "drop" ? 0.36 : kind === "ball" ? 0.55 : 0.52));
    const d = Math.max(2, Math.round(w * 0.16));
    return { eyeY, lx: MID - d - 2, rx: MID + d, my: eyeY + 3, inside };
  }

  // Göz ve ağız
  function face(ctx, g, f) {
    const P = (ch, x, y) => px(ctx, ch, x, y);
    const eyes = f.eyes || "open";
    const lk = f.look || 0;
    const y = g.eyeY;
    for (const [ex, side] of [[g.lx, -1], [g.rx, 1]]) {
      if (eyes === "open") {
        const x = ex + lk;
        for (let r = -1; r < 2; r++) { P("e", x, y + r); P("e", x + 1, y + r); }
        P("h", lk > 0 ? x + 1 : x, y - 1);
      } else if (eyes === "wide") {
        for (let r = -2; r < 2; r++) { P("e", ex, y + r); P("e", ex + 1, y + r); }
        P("h", ex, y - 2); P("h", ex + 1, y - 1);
      } else if (eyes === "closed") {
        P("e", ex - 1, y); P("e", ex, y + 1); P("e", ex + 1, y + 1); P("e", ex + 2, y);
      } else if (eyes === "happy") {
        P("e", ex - 1, y + 1); P("e", ex, y); P("e", ex + 1, y); P("e", ex + 2, y + 1);
      } else if (eyes === "squeeze") {
        const o = side < 0 ? ex - 1 : ex + 2;
        P("e", o, y - 1); P("e", o - side, y); P("e", o - 2 * side, y); P("e", o, y + 1);
      } else if (eyes === "dizzy") {
        P("e", ex - 1, y - 1); P("e", ex + 1, y - 1); P("e", ex, y); P("e", ex - 1, y + 1); P("e", ex + 1, y + 1);
      }
    }
    const m = f.mouth, my = g.my, c = MID - 1;
    if (m === "open") {
      P("e", c, my); P("e", c + 1, my);
      P("e", c - 1, my + 1); P("r", c, my + 1); P("r", c + 1, my + 1); P("e", c + 2, my + 1);
      P("e", c, my + 2); P("e", c + 1, my + 2);
    } else if (m === "yawn") {
      for (let r = 0; r < 3; r++) for (let x = -1; x < 3; x++) P(r === 0 || x === -1 || x === 2 ? "e" : "r", c + x, my + r);
      P("e", c, my + 3); P("e", c + 1, my + 3);
    } else if (m === "flat") {
      for (let x = -1; x < 3; x++) P("e", c + x, my + 1);
    } else {
      P("e", c - 1, my); P("e", c, my + 1); P("e", c + 1, my + 1); P("e", c + 2, my);
    }
    if (f.blush) { P("p", g.lx - 1, y + 2); P("p", g.lx, y + 2); P("p", g.rx + 1, y + 2); P("p", g.rx + 2, y + 2); }
  }

  // c = { pose, frame, face, squash, lift, flat }
  function drawSlime(ctx, c) {
    const f = c.face || {};
    const sq = c.squash || 0;
    const base = GH - 1 - Math.round(c.lift || 0);
    let g;
    switch (c.pose) {
      case "loaf":
        g = blob(ctx, "dome", 22 + (c.frame % 2), 9 - (c.frame % 2), base);
        break;
      case "dangle": {
        const j = c.frame ? Math.sin(c.frame) * 1.2 : 0;
        g = blob(ctx, "drop", 14 - j * 0.6, 19 + j, base);
        break;
      }
      case "fly":
        g = blob(ctx, "ball", 15, 15, base - 1);
        break;
      case "splat": {
        // yere yapışmış gözleme: flat 1 → tamamen yassı, 0 → normal
        const k = c.flat || 0;
        g = blob(ctx, "dome", 18 + 16 * k, 13 - 9 * k, base);
        break;
      }
      default:
        g = blob(ctx, "dome", 18 * (1 + sq * 0.6), 13 * (1 - sq), base);
    }
    face(ctx, g, f);
  }

  /* ---------- Parçacıklar ---------- */
  const HEART = ["kk.kk", "krkrk", "krrrk", ".krk.", "..k.."];
  const HEART_IN = [".....", ".r.r.", ".rrr.", "..r..", "....."];
  const DROP = ["JG", "GD"];
  const ZED = ["bbb", "..b", ".b.", "bbb"];
  const STAR = [".y.", "yyy", ".y."];

  function sprite(ctx, map, x, y) {
    for (let r = 0; r < map.length; r++)
      for (let q = 0; q < map[r].length; q++) if (map[r][q] !== ".") px(ctx, map[r][q], Math.round(x) + q, Math.round(y) + r);
  }

  /* =========================================================
     Davranış
     ========================================================= */
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const en = () => root.lang === "en";
  const SAY = {
    hi: ["Merhaba!", "Blop!", "Selam!"],
    hiEn: ["Hello!", "Blop!", "Hi!"],
    grab: ["Blop!", "Hey!", "Bırak beni!", "Yapışkanım ama!"],
    grabEn: ["Blop!", "Hey!", "Put me down!", "I'm sticky!"],
    wake: ["!?", "Uyuyordum!"],
    wakeEn: ["!?", "I was sleeping!"],
    throw: ["Wiiii!", "Bloooop!", "Aaaa!"],
    throwEn: ["Wheee!", "Bloooop!", "Aaaa!"],
    pet: ["Hihi", "Blub…", "♥"],
    petEn: ["Hehe", "Blub…", "♥"],
    grumpy: ["Hıh!", "Yeter!"],
    grumpyEn: ["Hmph!", "Enough!"],
    bonk: ["Bonk!", "Ay!"],
    bonkEn: ["Bonk!", "Ow!"],
    splat: ["Splat!", "Şlap!"],
    splatEn: ["Splat!", "Splosh!"],
  };
  const say = (k) => { const a = SAY[en() ? k + "En" : k]; return a[(Math.random() * a.length) | 0]; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  const box = document.createElement("div");
  box.className = "slime";
  const cv = document.createElement("canvas");
  const hit = document.createElement("button");
  hit.type = "button";
  hit.className = "slime-tut";
  const bubble = document.createElement("p");
  bubble.className = "slime-balon";
  bubble.setAttribute("aria-live", "polite");
  box.append(cv, hit);
  const ctx = cv.getContext("2d");

  let S = 3, cell = 3, W = 0, H = 0;
  function sizeUp() {
    S = canvasPx();
    cell = Math.max(1, Math.round(S * Math.min(2, window.devicePixelRatio || 1)));
    W = GW * S; H = GH * S;
    cv.width = GW * cell; cv.height = GH * cell;
    cv.style.width = W + "px"; cv.style.height = H + "px";
    box.style.width = W + "px"; box.style.height = H + "px";
    Object.assign(hit.style, { left: (MID - 11) * S + "px", top: (TOP.stand - 2) * S + "px", width: 22 * S + "px", height: (GH - TOP.stand + 2) * S + "px" });
  }
  function label() { hit.setAttribute("aria-label", en() ? "Slime: drag and throw it, or click to pet" : "Slime: tutup fırlat ya da sevmek için tıkla"); }

  /* ---------- Durum ---------- */
  const sl = {
    x: 0, y: 0, vx: 0, vy: 0,       // ayak ortası (px), hız (px/s)
    ang: 0, av: 0,                  // dönüş (derece), açısal hız
    q: 0, qv: 0,                    // ezilme
    mode: "ground",                 // ground | held | air
    act: "sit", t: 0, dur: 4,       // yerdeki davranış
    air: "fly",                     // fly | fall | hop
    surf: null, surfLeft: 0,        // üstünde durduğu pencere
    flip: false, walkTo: 0, hop: 0,
    airT: 0, idle: 0, blink: 0, pets: [],
    heldT: 0,
  };
  const parts = [];
  let pointer = { x: -1, y: -1 };
  let floorY = 0;
  let bubbleTimer = 0;

  function measureFloor() {
    const tb = document.querySelector(".taskbar");
    floorY = tb ? tb.getBoundingClientRect().top : innerHeight;
  }
  const halfW = () => 10 * S;

  function talk(text, ms) {
    bubble.textContent = text;
    bubble.classList.add("on");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove("on"), ms || 1600);
  }

  /* ---------- Zeminler: görev çubuğu ve pencerelerin üst kenarı ---------- */
  function wins() {
    return Array.from(document.querySelectorAll("#windows .win")).filter((w) => !w.hidden && !w.classList.contains("min") && !w.classList.contains("max") && !w.classList.contains("closing"));
  }
  function covered(win, list, x, y) {
    const z = +win.style.zIndex || 0;
    return list.some((o) => {
      if (o === win || (+o.style.zIndex || 0) <= z) return false;
      const r = o.getBoundingClientRect();
      return x > r.left && x < r.right && y > r.top && y < r.bottom;
    });
  }
  // Kedinin altında, from..to arasında kalan en üstteki zemin
  function surfaceBelow(x, from, to) {
    let best = { y: floorY, el: null };
    if (to < floorY) best = null;
    const list = wins();
    for (const w of list) {
      const r = w.getBoundingClientRect();
      if (r.top < (GH - TOP.stand) * S || r.top >= floorY - 10) continue;
      if (x < r.left + 10 || x > r.right - 10) continue;
      if (r.top < from || r.top > to) continue;
      if (covered(w, list, x, r.top + 2)) continue;
      if (!best || r.top < best.y) best = { y: r.top, el: w };
    }
    return best;
  }
  function surfBounds() {
    if (sl.surf) {
      const r = sl.surf.getBoundingClientRect();
      return [r.left + halfW() * 0.7, r.right - halfW() * 0.7];
    }
    return [halfW(), innerWidth - halfW()];
  }

  /* ---------- Yerdeki davranışlar ---------- */
  function setAct(a, dur) {
    sl.act = a; sl.t = 0; sl.dur = dur;
  }
  function nextAct() {
    if (reduce) return setAct("sit", rnd(4, 8));
    const r = Math.random();
    if (sl.idle > 35 && r < 0.35) return setAct("sleep", rnd(25, 60));
    if (sl.surf && r < 0.12) return hopDown();
    if (r < 0.45) {
      const [a, b] = surfBounds();
      if (b - a > 40) {
        let to = rnd(a, b);
        if (Math.abs(to - sl.x) < 50) to = sl.x + (to > sl.x ? 1 : -1) * 120;
        sl.walkTo = Math.max(a, Math.min(b, to));
        sl.flip = sl.walkTo < sl.x;
        return setAct("walk", 12);
      }
    }
    if (r < 0.6) return setAct("yawn", 1.8);
    setAct("sit", rnd(3, 8));
  }
  function hopDown() {
    const [a, b] = surfBounds();
    const dir = sl.x - a < b - sl.x ? -1 : 1;
    sl.flip = dir < 0;
    takeOff(dir * rnd(140, 220), -rnd(320, 420), "hop");
    sl.av = 0;
  }
  function land(vy) {
    sl.mode = "ground";
    sl.vx = sl.vy = 0;
    sl.ang = ((sl.ang % 360) + 540) % 360 - 180; // slime hep tabanının üstüne oturur
    sl.av = 0;
    if (sl.surf) sl.surfLeft = sl.surf.getBoundingClientRect().left;
    if (vy > 650) {
      // SPLAT: yayılır, damlalar sıçrar, sonra jöle gibi toparlanır
      sl.q = 0; sl.qv = 0; sl.ang = 0;
      sl.splatHard = vy > 1500;
      setAct("splat", 1.4);
      if (!reduce) for (let i = 0; i < 7; i++) {
        const side = i % 2 ? 1 : -1;
        parts.push({ k: "drop", x: MID - 1 + side * rnd(5, 12), y: GH - 4 - rnd(0, 3), vx: side * rnd(6, 14), vy: -rnd(18, 34), g: 90, t: 0, life: 0.9 });
      }
      if (vy > 1100) talk(say("splat"), 1000);
    } else {
      sl.q = Math.min(0.4, vy / 2200 + 0.12); sl.qv = 0;
      setAct("land", 0.35);
    }
  }
  function takeOff(vx, vy, kind) {
    sl.mode = "air"; sl.air = kind; sl.airT = 0;
    sl.vx = vx; sl.vy = vy; sl.surf = null;
  }

  /* ---------- Fare / dokunma ---------- */
  let grab = null;
  hit.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    hit.setPointerCapture(e.pointerId);
    const wasSleeping = sl.mode === "ground" && sl.act === "sleep";
    grab = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, samples: [{ t: performance.now(), x: e.clientX, y: e.clientY }], wasSleeping, inAir: sl.mode === "air" };
    sl.idle = 0;
    if (sl.mode === "air") startHold();
    else setAct("press", 999);
  });
  hit.addEventListener("pointermove", (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const now = performance.now();
    grab.samples.push({ t: now, x: e.clientX, y: e.clientY });
    while (grab.samples.length > 2 && now - grab.samples[0].t > 110) grab.samples.shift();
    if (!grab.moved && Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) > 5) startHold();
  });
  function startHold() {
    grab.moved = true;
    sl.mode = "held"; sl.heldT = 0; sl.surf = null;
    sl.ang = ((sl.ang % 360) + 540) % 360 - 180;
    document.body.classList.add("dragging", "slime-tutuluyor");
    talk(grab.wasSleeping ? say("wake") : say("grab"), 1300);
  }
  function release(e) {
    if (!grab || e.pointerId !== grab.id) return;
    const g = grab;
    grab = null;
    document.body.classList.remove("dragging", "slime-tutuluyor");
    if (!g.moved) {
      if (sl.mode === "ground") pet();
      return;
    }
    const a = g.samples[0], b = g.samples[g.samples.length - 1];
    const dt = Math.max(16, b.t - a.t) / 1000;
    let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
    if (performance.now() - b.t > 90) vx = vy = 0; // bırakmadan önce durduysa
    const sp = Math.hypot(vx, vy);
    if (sp > 2600) { vx *= 2600 / sp; vy *= 2600 / sp; }
    if (sp > 260) {
      takeOff(vx, vy, "fly");
      sl.av = vx * 0.55 + rnd(-90, 90);
      talk(say("throw"), 1200);
    } else {
      takeOff(vx * 0.5, Math.max(0, vy * 0.5), "fall");
    }
  }
  hit.addEventListener("pointerup", release);
  hit.addEventListener("pointercancel", release);
  hit.addEventListener("lostpointercapture", release);
  hit.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && sl.mode === "ground") { e.preventDefault(); pet(); }
  });
  addEventListener("pointermove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });

  function pet() {
    const now = performance.now();
    sl.pets = sl.pets.filter((t) => now - t < 3500);
    sl.pets.push(now);
    if (sl.pets.length > 6) {
      sl.pets = [];
      talk(say("grumpy"), 1300);
      const [a, b] = surfBounds();
      sl.walkTo = sl.x < (a + b) / 2 ? Math.min(b, sl.x + 260) : Math.max(a, sl.x - 260);
      sl.flip = sl.walkTo < sl.x;
      return setAct("walk", 8);
    }
    setAct("pet", 1.7);
    for (let i = 0; i < 2; i++) parts.push({ k: "heart", x: rnd(MID - 6, MID + 2), y: rnd(TOP.stand - 7, TOP.stand - 4), vy: -rnd(9, 14), t: 0, life: 1.3 + i * 0.2 });
    if (Math.random() < 0.5) talk(say("pet"), 1200);
  }

  /* ---------- Adım ---------- */
  function step(dt) {
    sl.t += dt; sl.idle += dt;
    const hw = halfW();

    // ezilme yayı
    sl.qv += (-190 * sl.q - 5.5 * sl.qv) * dt; // jöle: az sönümlü, uzun titrer
    sl.q += sl.qv * dt;

    if (sl.mode === "held") {
      sl.heldT += dt;
      const s = grab && grab.samples;
      let pvx = 0;
      if (s && s.length > 1) {
        const a = s[0], b = s[s.length - 1];
        if (performance.now() - b.t < 80) pvx = (b.x - a.x) / Math.max(0.016, (b.t - a.t) / 1000);
      }
      const last = s && s[s.length - 1];
      if (last) { sl.x = last.x; sl.y = last.y + (GH - SCRUFF) * S; }
      // sarkaç: el hızına karşı sallanır
      const target = Math.max(-55, Math.min(55, -pvx * 0.045));
      sl.av += ((target - sl.ang) * 70 - sl.av * 4.5) * dt;
      sl.ang += sl.av * dt;
      sl.wiggle = Math.abs(pvx) > 300 || sl.heldT < 0.7;
      return;
    }

    if (sl.mode === "air") {
      sl.airT += dt;
      const prevY = sl.y;
      sl.vy += 2100 * dt;
      sl.vx *= Math.exp(-0.25 * dt);
      sl.ang += sl.av * dt;
      sl.av *= Math.exp(-0.4 * dt);
      if (sl.air !== "fly") sl.ang += (0 - sl.ang) * Math.min(1, dt * 3);
      sl.x += sl.vx * dt;
      sl.y += sl.vy * dt;

      // duvarlar ve tavan
      if (sl.x < hw) { sl.x = hw; if (sl.vx < 0) bonk(-1); }
      if (sl.x > innerWidth - hw) { sl.x = innerWidth - hw; if (sl.vx > 0) bonk(1); }
      if (sl.y - 22 * S < 0 && sl.vy < 0) { sl.y = 22 * S; sl.vy *= -0.35; }

      if (sl.vy > 0) {
        const s = surfaceBelow(sl.x, prevY - 1, sl.y);
        if (s) {
          sl.y = s.y;
          sl.surf = s.el;
          land(sl.vy);
        }
      }
      return;
    }

    // yerde
    if (sl.surf) {
      const ok = sl.surf.isConnected && !sl.surf.hidden && !sl.surf.classList.contains("min") && !sl.surf.classList.contains("max");
      const r = ok && sl.surf.getBoundingClientRect();
      if (!ok || sl.x < r.left || sl.x > r.right || r.top < (GH - TOP.stand) * S * 0.8 || covered(sl.surf, wins(), sl.x, r.top + 2)) {
        takeOff(0, 0, "fall");
        return;
      }
      const dx = r.left - sl.surfLeft;
      sl.surfLeft = r.left;
      sl.x += dx;
      if (sl.walkTo) sl.walkTo += dx;
      const dy = r.top - sl.y;
      sl.y = r.top;
      if (dy < -2) sl.q = Math.max(sl.q, Math.min(0.2, -dy / 80)); // pencere yukarı çekilince ezilir
    } else {
      sl.y = floorY;
      sl.x = Math.max(hw, Math.min(innerWidth - hw, sl.x));
    }
    sl.ang += (0 - sl.ang) * Math.min(1, dt * 14);

    switch (sl.act) {
      case "press":
        sl.q += (0.3 - sl.q) * Math.min(1, dt * 20);
        break;
      case "walk": {
        // zıplayarak: çömel (0–.25), havada (.25–.8), kon (.8–1)
        const prev = sl.hop % 1;
        sl.hop += dt / 0.62;
        const p = sl.hop % 1;
        const dir = sl.walkTo > sl.x ? 1 : -1;
        sl.flip = dir < 0;
        if (p > 0.25 && p < 0.8) sl.x += dir * Math.min(Math.abs(sl.walkTo - sl.x), 125 * dt);
        if (p < prev && (Math.abs(sl.walkTo - sl.x) < 4 || sl.t > sl.dur)) { sl.walkTo = 0; sl.hop = 0; setAct("sit", rnd(2, 5)); }
        break;
      }
      case "sleep":
        if (sl.t % 1.5 < dt) parts.push({ k: "z", x: MID + 8 + rnd(0, 2), y: TOP.loaf - 4, vy: -7, vx: 3, t: 0, life: 2.4 });
        if (sl.t > sl.dur) { sl.idle = 0; setAct("sit", 3); }
        break;
      case "splat":
        if (sl.t > sl.dur) {
          if (sl.splatHard) setAct("dizzy", 1.4);
          else nextAct();
        }
        break;
      case "dizzy":
      case "land":
      case "pet":
      case "yawn":
        if (sl.t < 0.9) sl.q += (-0.13 - sl.q) * Math.min(1, dt * 6);
        if (sl.t > sl.dur) nextAct();
        break;
      case "sit":
        if (sl.t > sl.dur) nextAct();
        break;
    }
  }

  function bonk(side) {
    const hard = Math.abs(sl.vx) > 900;
    sl.vx = -sl.vx * 0.45;
    sl.av = -sl.av * 0.6 + side * 120;
    sl.q = -0.35; sl.qv = 0; // duvara yapışıp ince uzar
    if (hard) talk(say("bonk"), 900);
  }

  /* ---------- Çizim ---------- */
  function render(dt) {
    ctx.setTransform(cell, 0, 0, cell, 0, 0);
    ctx.clearRect(0, 0, GW, GH);
    const c = { pose: "stand", frame: 0, face: {}, squash: 0, lift: 0 };
    const T = performance.now() / 1000;

    // göz takibi
    let look = 0;
    if (pointer.x >= 0 && Math.hypot(pointer.x - sl.x, pointer.y - sl.y) < 520) look = pointer.x < sl.x - 30 ? -1 : pointer.x > sl.x + 30 ? 1 : 0;
    sl.blink -= dt;
    if (sl.blink < -0.13) sl.blink = rnd(2, 5);
    const eyesOpen = sl.blink > 0 ? "open" : "closed";

    if (sl.mode === "held") {
      c.pose = "dangle";
      c.frame = sl.wiggle ? T * 14 : T * 3;
      c.face = sl.heldT < 0.6 ? { eyes: "wide", mouth: "open" } : sl.wiggle ? { eyes: "squeeze", mouth: "open" } : { eyes: eyesOpen, look, mouth: "flat" };
    } else if (sl.mode === "air") {
      if (sl.air === "hop") {
        c.squash = -0.15; c.face = { eyes: "open", look: sl.flip ? -1 : 1 };
      } else if (sl.air === "fly") {
        c.pose = "fly";
        c.face = { eyes: "squeeze", mouth: "open" };
      } else {
        c.squash = -0.14;
        c.face = { eyes: "wide", mouth: "open" };
      }
    } else {
      switch (sl.act) {
        case "walk":
          c.face = { eyes: eyesOpen, look: sl.flip ? -1 : 1 };
          {
            const p = sl.hop % 1;
            if (p < 0.25) c.squash = Math.sin((p / 0.25) * Math.PI) * 0.28;
            else if (p < 0.8) { const a = (p - 0.25) / 0.55; c.lift = Math.sin(a * Math.PI) * 7; c.squash = -0.16 * Math.sin(a * Math.PI); }
            else c.squash = Math.sin(((p - 0.8) / 0.2) * Math.PI) * 0.22;
          }
          break;
        case "yawn":
          c.face = sl.t < 1.2 ? { eyes: "closed", mouth: "yawn" } : { eyes: "closed" };
          break;
        case "sleep":
          c.pose = "loaf"; c.frame = Math.floor(T / 1.3); c.face = { eyes: "closed" };
          break;
        case "dizzy":
          c.face = { eyes: "dizzy", mouth: "flat" };
          break;
        case "splat": {
          // önce yassı kalır, sonra yaylanarak toparlanır (elastik)
          const k = sl.t / sl.dur;
          const hold = 0.28;
          if (k < hold) c.flat = 1;
          else {
            const u = (k - hold) / (1 - hold);
            c.flat = Math.max(-0.25, Math.pow(2, -7 * u) * Math.cos(u * Math.PI * 3.2));
          }
          c.pose = "splat";
          c.face = k < hold ? { eyes: sl.splatHard ? "dizzy" : "squeeze", mouth: "open" } : { eyes: sl.splatHard ? "dizzy" : "squeeze" };
          break;
        }
        case "pet":
          c.face = { eyes: "happy", blush: true };
          break;
        case "press":
          c.face = { eyes: "squeeze", mouth: "open" };
          break;
        case "land":
          c.face = { eyes: "squeeze" };
          break;
        default:
          c.face = { eyes: eyesOpen, look };
      }
      if (sl.act !== "walk" && sl.act !== "sleep" && !reduce) c.squash = Math.sin(T * 2.6) * 0.035; // nefes
    }

    drawSlime(ctx, c);

    // sersem yıldızları
    if (sl.mode === "ground" && sl.act === "dizzy") {
      for (let i = 0; i < 3; i++) {
        const a = T * 5 + (i * Math.PI * 2) / 3;
        sprite(ctx, STAR, GW / 2 - 1 + Math.cos(a) * 10, TOP.stand - 2 + Math.sin(a) * 2.5);
      }
    }
    // parçacıklar
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (p.g) p.vy += p.g * dt;
      p.t += dt; p.y += p.vy * dt; p.x += (p.vx || Math.sin(p.t * 6) * 4) * dt;
      if (p.t > p.life || sl.mode !== "ground") { parts.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, (p.life - p.t) * 3);
      if (p.k === "heart") { sprite(ctx, HEART, p.x, p.y); sprite(ctx, HEART_IN, p.x, p.y); }
      else if (p.k === "drop") sprite(ctx, DROP, p.x, p.y);
      else sprite(ctx, ZED, p.x, p.y);
      ctx.globalAlpha = 1;
    }

    // konum, dönüş, ezilme
    const L = sl.x - W / 2, Tp = sl.y - H;
    const sq = Math.max(-0.25, Math.min(0.35, sl.q));
    const sx = 1 + sq * 0.7, syy = 1 - sq;
    let ox = W / 2, oy = (GH - 7) * S;
    if (sl.mode === "held") { ox = W / 2; oy = SCRUFF * S; }
    box.style.transform =
      `translate3d(${L.toFixed(1)}px,${Tp.toFixed(1)}px,0) translate(${ox}px,${oy}px) rotate(${sl.ang.toFixed(2)}deg) translate(${-ox}px,${-oy}px)` +
      ` translate(${W / 2}px,${H}px) scale(${sx.toFixed(3)},${syy.toFixed(3)}) translate(${-W / 2}px,${-H}px)`;

    // konuşma balonu: başın üstünde
    const headTop = sl.y - (GH - (sl.mode === "held" ? TOP.dangle : sl.mode === "ground" && sl.act === "sleep" ? TOP.loaf : TOP.stand)) * S;
    bubble.style.transform = `translate3d(${Math.round(sl.x)}px,${Math.round(headTop - 6)}px,0) translate(-50%,-100%)`;
  }

  /* ---------- Döngü ---------- */
  let last = 0, running = false;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    step(dt);
    render(dt);
    requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    sizeUp();
    label();
    measureFloor();
    document.body.append(box, bubble);
    sl.x = rnd(innerWidth * 0.3, innerWidth * 0.75);
    if (reduce) {
      sl.y = floorY;
      setAct("sit", 5);
    } else {
      sl.y = -10;
      sl.y = -20;
      takeOff(rnd(-40, 40), 0, "fall");
      setTimeout(() => talk(say("hi"), 1800), 1900);
    }
    requestAnimationFrame((t) => { last = t; frame(t); });
  }

  addEventListener("resize", () => { sizeUp(); measureFloor(); });
  document.addEventListener("langchange", label);

  // Açılış ekranı bitince gökten düşüp splat olur
  function whenBooted() {
    if (!root.classList.contains("booting")) return setTimeout(start, 700);
    const mo = new MutationObserver(() => {
      if (!root.classList.contains("booting")) { mo.disconnect(); setTimeout(start, 700); }
    });
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
  }
  if (!new URLSearchParams(location.search).has("slimesiz")) whenBooted();

  window.DuckSlime = { GW, GH, PAL, drawSlime, sl };
})();
