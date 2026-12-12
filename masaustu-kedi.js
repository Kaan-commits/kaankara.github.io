/* =========================================================
   Duck OS — masaüstü kedisi "Pati"
   Piksel art bir kedi masaüstünde yaşar: oturur, gezinir,
   yalanır, uyur. Fareyle (ya da parmakla) tutup taşınabilir,
   fırlatılabilir; yüksekten düşerken paraşüt açar. Pencerelerin
   üstüne konar, pencere sürüklenirse üstünde gider.
   ========================================================= */
(function () {
  "use strict";

  /* ---------- Renkler ---------- */
  const PAL = {
    k: "#2b2220", // çizgi
    o: "#f4a04a", // tüy
    O: "#cf6b22", // çizgi deseni
    d: "#e0863a", // gölge
    w: "#fff7ea", // beyaz
    c: "#e6d3bb", // krem gölge
    p: "#ff9bb0", // pembe
    g: "#d9d2c6", // bıyık
    e: "#2b2220", // göz bebeği
    G: "#9be15d", // göz
    h: "#ffffff", // parıltı
    r: "#ff6f8a", // dil, kalp
    y: "#ffd84a", // yıldız
    b: "#a8d0ff", // Z
    B: "#2f74e0", // paraşüt mavisi
    Y: "#ffd84a", // paraşüt sarısı
    l: "#5d4c44", // ip
  };

  /* ---------- Kedi: tek gövde ----------
     Clawd gibi sade bir silüet: köşelerinde kulak olan kare gövde,
     iki nokta göz, dört kısa bacak, bir kuyruk. Her pozda gövde aynı
     kalır; yalnızca bacaklar, kuyruk ve yüz değişir. "." boş. */
  const IN = (s) => "k" + s + "k";
  const BODY = [
    "k..............k",
    "kk............kk",
    "kpk..........kpk",
    "kppkkkkkkkkkkppk",
    IN("oooooooooooooo"),
    IN("oooooooooooooo"),
    IN("oooooooooooooo"),
    IN("oooooooooooooo"),
    IN("oooooooooooooo"),
    IN("oooooooooooooo"),
    IN("ooooowwwwooooo"),
    IN("oooowwwwwwoooo"),
    IN("oooowwwwwwoooo"),
    ".kkkkkkkkkkkkkk.",
  ];
  const BW = 16, BH = BODY.length;          // gövde: 16 × 14
  const LEGS = [2, 5, 9, 12];                // bacakların sol sütunu (2 geniş)

  // Kuyruklar: gövdenin sağ kenarına (x = 15) bitişik çizilir; "o" çizgiyi delip gövdeye bağlanır
  const TAIL = {
    up: [
      ["...kk", "..kok", "..kok", ".kok.", ".kok.", "kok..", "ok...", "k...."],
      ["..kk.", ".kok.", "..kok", "..kok", ".kok.", "kok..", "ok...", "k...."],
      ["....k", "...ko", "..kok", ".kok.", ".kok.", "kok..", "ok...", "k...."],
    ],
    hang: [
      ["k...", "okk.", "kok.", ".kok", ".kok", ".kok", "..kk"],
      ["k...", "okk.", "kok.", "kok.", "kok.", "kok.", "kk.."],
    ],
    loaf: [["k.....", "okkkk.", "koooOk", ".kkkk."]],
  };

  /* ---------- Çizim ---------- */
  const GW = 40, GH = 50;          // tuval ızgarası (hücre)
  const BX = (GW - BW) / 2;        // gövdenin sol kenarı (12)
  const canvasPx = () => (matchMedia("(max-width: 720px)").matches ? 3 : 4);

  function put(ctx, map, ox, oy) {
    for (let y = 0; y < map.length; y++) {
      const row = map[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === "." || ch === " ") continue;
        ctx.fillStyle = PAL[ch];
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }
  function px(ctx, ch, x, y) {
    ctx.fillStyle = PAL[ch];
    ctx.fillRect(x, y, 1, 1);
  }
  function leg(ctx, x, top, len) {
    for (let i = 0; i < len; i++) { px(ctx, i === len - 1 ? "k" : "O", x, top + i); px(ctx, i === len - 1 ? "k" : "O", x + 1, top + i); }
  }

  // Yüz: göz, burun, ağız (gövdenin sol üst köşesine göre)
  function face(ctx, bx, by, f) {
    const P = (ch, x, y) => px(ctx, ch, bx + x, by + y);
    const eyes = f.eyes || "open";
    const lk = f.look || 0;
    if (eyes === "open") {
      for (const ex of [4, 11]) { P("k", ex + lk, 7); P("k", ex + lk, 8); }
    } else if (eyes === "wide") {
      for (const ex of [4, 11]) { P("k", ex, 6); P("k", ex, 7); P("k", ex, 8); }
    } else if (eyes === "closed") {
      P("k", 4, 8); P("k", 5, 8); P("k", 10, 8); P("k", 11, 8);
    } else if (eyes === "happy") {
      P("k", 3, 8); P("k", 4, 7); P("k", 5, 8);
      P("k", 10, 8); P("k", 11, 7); P("k", 12, 8);
    } else if (eyes === "squeeze") {
      P("k", 3, 6); P("k", 4, 7); P("k", 3, 8);
      P("k", 12, 6); P("k", 11, 7); P("k", 12, 8);
    } else if (eyes === "dizzy") {
      for (const ex of [4, 11]) { P("k", ex - 1, 6); P("k", ex + 1, 6); P("k", ex, 7); P("k", ex - 1, 8); P("k", ex + 1, 8); }
    }
    P("p", 7, 9); P("p", 8, 9);
    const m = f.mouth;
    if (m === "open") { P("k", 7, 10); P("k", 8, 10); P("r", 7, 11); P("r", 8, 11); }
    else if (m === "yawn") { for (let y = 10; y < 13; y++) for (let x = 6; x < 10; x++) P(y === 10 || x === 6 || x === 9 ? "k" : "r", x, y); }
    else if (m === "flat") { P("k", 6, 10); P("k", 7, 10); P("k", 8, 10); P("k", 9, 10); }
    if (f.blush) { P("p", 2, 9); P("p", 3, 9); P("p", 12, 9); P("p", 13, 9); }
  }

  // Pozun gövde üst satırı (ayak tabanı GH'de)
  const TOP = { stand: GH - 3 - BH, walk: GH - 3 - BH, loaf: GH - BH, dangle: GH - 8 - BH, chute: GH - 8 - BH, fly: GH - 5 - BH };
  const SCRUFF = TOP.dangle + 1;   // tutulunca imlecin geldiği satır

  // c = { pose, frame, tail, face, flip, bob }
  function drawCat(ctx, c) {
    const f = Object.assign({}, c.face || {});
    const fr = c.frame || 0;
    if (c.flip) {
      ctx.save();
      ctx.translate(GW, 0);
      ctx.scale(-1, 1);
      f.look = -(f.look || 0);
    }
    const bx = BX;
    let by = TOP[c.pose] != null ? TOP[c.pose] : TOP.stand;
    const below = by + BH;
    switch (c.pose) {
      case "walk": {
        const lift = fr % 2;
        put(ctx, TAIL.up[lift ? 1 : 0], bx + 15, by + 4);
        LEGS.forEach((x, i) => leg(ctx, bx + x, below, i % 2 === lift ? 2 : 3));
        break;
      }
      case "loaf":
        put(ctx, TAIL.loaf[0], bx + 15, by + 9);
        break;
      case "dangle":
      case "chute":
        put(ctx, TAIL.hang[fr % 2], bx + 15, by + 10);
        LEGS.forEach((x, i) => leg(ctx, bx + x, below, c.pose === "dangle" && fr % 2 && i % 2 ? 2 : 4));
        break;
      case "fly":
        put(ctx, TAIL.up[2], bx + 15, by + 4);
        for (const [x, dx] of [[2, -1], [12, 1]]) for (let i = 0; i < 3; i++) {
          const ch = i === 2 ? "k" : "O";
          px(ctx, ch, bx + x + dx * (i + 1), below + i); px(ctx, ch, bx + x + 1 + dx * (i + 1), below + i);
        }
        leg(ctx, bx + 5, below, 2); leg(ctx, bx + 9, below, 2);
        break;
      default:
        put(ctx, TAIL.up[c.tail || 0], bx + 15, by + 4);
        LEGS.forEach((x) => leg(ctx, bx + x, below, 3));
    }
    put(ctx, BODY, bx, by);
    face(ctx, bx, by, f);
    if (c.flip) ctx.restore();
  }

  /* ---------- Paraşüt ve parçacıklar ---------- */
  function line(ctx, ch, x0, y0, x1, y1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      px(ctx, ch, x0, y0);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  // Kubbe: alt kenarı bottom satırında, ortası cx'te; W genişlik, H yükseklik (hücre)
  function canopy(ctx, cx, bottom, W, H) {
    W = Math.max(4, Math.round(W)); H = Math.max(2, Math.round(H));
    const left = cx - W / 2;
    const inside = (x, r) => {
      if (r < 0 || r >= H) return false;
      const t = (r + 1) / H;
      const hw = (W / 2) * Math.sqrt(1 - (1 - t) * (1 - t));
      return x >= Math.round(cx - hw) && x < Math.round(cx + hw);
    };
    const gore = Math.max(2, W / 6);
    for (let r = 0; r < H; r++) {
      for (let x = Math.floor(left) - 1; x <= Math.ceil(left + W) + 1; x++) {
        if (!inside(x, r)) continue;
        const edge = !inside(x - 1, r) || !inside(x + 1, r) || !inside(x, r - 1) || (r === H - 1 && Math.floor((x - left) / gore * 2) % 2 === 1);
        const g = Math.floor((x - left) / gore) % 2;
        px(ctx, edge ? "k" : r < 2 ? "Y" : g ? "w" : "B", x, bottom - H + 1 + r);
      }
    }
    return [left + 1, cx - W / 6, cx + W / 6, left + W - 2];
  }

  const CB = TOP.chute - 8;        // paraşüt kubbesinin alt satırı
  const HEART = ["kk.kk", "krkrk", "krrrk", ".krk.", "..k.."];
  const HEART_IN = [".....", ".r.r.", ".rrr.", "..r..", "....."];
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
    hi: ["Merhaba!", "Miyav!", "Selam!"],
    hiEn: ["Hello!", "Meow!", "Hi!"],
    grab: ["Miyav!", "Hey!", "Bırak beni!", "Mrr?"],
    grabEn: ["Meow!", "Hey!", "Put me down!", "Mrr?"],
    wake: ["!?", "Uyuyordum!"],
    wakeEn: ["!?", "I was sleeping!"],
    throw: ["Wiiii!", "Miyaaav!", "Aaaa!"],
    throwEn: ["Wheee!", "Meeeow!", "Aaaa!"],
    pet: ["Mırr…", "Prrr", "♥"],
    petEn: ["Purr…", "Prrr", "♥"],
    grumpy: ["Hıh!", "Yeter!"],
    grumpyEn: ["Hmph!", "Enough!"],
    bonk: ["Bonk!", "Ay!"],
    bonkEn: ["Bonk!", "Ow!"],
  };
  const say = (k) => { const a = SAY[en() ? k + "En" : k]; return a[(Math.random() * a.length) | 0]; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  const box = document.createElement("div");
  box.className = "kedi";
  const cv = document.createElement("canvas");
  const hit = document.createElement("button");
  hit.type = "button";
  hit.className = "kedi-tut";
  const bubble = document.createElement("p");
  bubble.className = "kedi-balon";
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
    Object.assign(hit.style, { left: (BX - 1) * S + "px", top: (TOP.stand - 1) * S + "px", width: (BW + 5) * S + "px", height: (GH - TOP.stand + 1) * S + "px" });
  }
  function label() { hit.setAttribute("aria-label", en() ? "Cat: drag and throw it, or click to pet" : "Kedi: tutup fırlat ya da sevmek için tıkla"); }

  /* ---------- Durum ---------- */
  const cat = {
    x: 0, y: 0, vx: 0, vy: 0,       // ayak ortası (px), hız (px/s)
    ang: 0, av: 0,                  // dönüş (derece), açısal hız
    q: 0, qv: 0,                    // ezilme
    mode: "ground",                 // ground | held | air
    act: "sit", t: 0, dur: 4,       // yerdeki davranış
    air: "fly",                     // fly | fall | chute
    surf: null, surfLeft: 0,        // üstünde durduğu pencere
    flip: false, walkTo: 0,
    chute: 0, chuteGone: -1, chuteX: 0,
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
  const halfW = () => 12 * S;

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
    if (cat.surf) {
      const r = cat.surf.getBoundingClientRect();
      return [r.left + halfW() * 0.7, r.right - halfW() * 0.7];
    }
    return [halfW(), innerWidth - halfW()];
  }

  /* ---------- Yerdeki davranışlar ---------- */
  function setAct(a, dur) {
    cat.act = a; cat.t = 0; cat.dur = dur;
  }
  function nextAct() {
    if (reduce) return setAct("sit", rnd(4, 8));
    const r = Math.random();
    if (cat.idle > 35 && r < 0.35) return setAct("sleep", rnd(25, 60));
    if (cat.surf && r < 0.12) return hopDown();
    if (r < 0.45) {
      const [a, b] = surfBounds();
      if (b - a > 40) {
        let to = rnd(a, b);
        if (Math.abs(to - cat.x) < 50) to = cat.x + (to > cat.x ? 1 : -1) * 120;
        cat.walkTo = Math.max(a, Math.min(b, to));
        cat.flip = cat.walkTo < cat.x;
        return setAct("walk", 12);
      }
    }
    if (r < 0.6) return setAct("yawn", 1.8);
    setAct("sit", rnd(3, 8));
  }
  function hopDown() {
    const [a, b] = surfBounds();
    const dir = cat.x - a < b - cat.x ? -1 : 1;
    cat.flip = dir < 0;
    takeOff(dir * rnd(140, 220), -rnd(320, 420), "hop");
    cat.av = 0;
  }
  function land(vy) {
    cat.mode = "ground";
    cat.vx = cat.vy = 0;
    cat.ang = ((cat.ang % 360) + 540) % 360 - 180; // kedi hep ayaklarının üstüne düşer
    cat.av = 0;
    if (cat.chute) { cat.chuteGone = 0; cat.chuteX = 0; }
    cat.chute = 0;
    cat.q = Math.min(0.32, vy / 3200 + 0.06); cat.qv = 0;
    if (cat.surf) cat.surfLeft = cat.surf.getBoundingClientRect().left;
    if (vy > 1250) { setAct("dizzy", 1.8); }
    else setAct("land", 0.35);
  }
  function takeOff(vx, vy, kind) {
    cat.mode = "air"; cat.air = kind; cat.airT = 0;
    cat.vx = vx; cat.vy = vy; cat.surf = null;
  }

  /* ---------- Fare / dokunma ---------- */
  let grab = null;
  hit.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    hit.setPointerCapture(e.pointerId);
    const wasSleeping = cat.mode === "ground" && cat.act === "sleep";
    grab = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, samples: [{ t: performance.now(), x: e.clientX, y: e.clientY }], wasSleeping, inAir: cat.mode === "air" };
    cat.idle = 0;
    if (cat.mode === "air") startHold();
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
    cat.mode = "held"; cat.heldT = 0; cat.surf = null; cat.chute = 0;
    cat.ang = ((cat.ang % 360) + 540) % 360 - 180;
    document.body.classList.add("dragging", "kedi-tutuluyor");
    talk(grab.wasSleeping ? say("wake") : say("grab"), 1300);
  }
  function release(e) {
    if (!grab || e.pointerId !== grab.id) return;
    const g = grab;
    grab = null;
    document.body.classList.remove("dragging", "kedi-tutuluyor");
    if (!g.moved) {
      if (cat.mode === "ground") pet();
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
      cat.av = vx * 0.55 + rnd(-90, 90);
      talk(say("throw"), 1200);
    } else {
      takeOff(vx * 0.5, Math.max(0, vy * 0.5), "fall");
    }
  }
  hit.addEventListener("pointerup", release);
  hit.addEventListener("pointercancel", release);
  hit.addEventListener("lostpointercapture", release);
  hit.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && cat.mode === "ground") { e.preventDefault(); pet(); }
  });
  addEventListener("pointermove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });

  function pet() {
    const now = performance.now();
    cat.pets = cat.pets.filter((t) => now - t < 3500);
    cat.pets.push(now);
    if (cat.pets.length > 6) {
      cat.pets = [];
      talk(say("grumpy"), 1300);
      const [a, b] = surfBounds();
      cat.walkTo = cat.x < (a + b) / 2 ? Math.min(b, cat.x + 260) : Math.max(a, cat.x - 260);
      cat.flip = cat.walkTo < cat.x;
      return setAct("walk", 8);
    }
    setAct("pet", 1.7);
    for (let i = 0; i < 2; i++) parts.push({ k: "heart", x: rnd(14, 22), y: rnd(TOP.stand - 7, TOP.stand - 4), vy: -rnd(9, 14), t: 0, life: 1.3 + i * 0.2 });
    if (Math.random() < 0.5) talk(say("pet"), 1200);
  }

  /* ---------- Adım ---------- */
  function step(dt) {
    cat.t += dt; cat.idle += dt;
    const hw = halfW();

    // ezilme yayı
    cat.qv += (-260 * cat.q - 16 * cat.qv) * dt;
    cat.q += cat.qv * dt;

    if (cat.mode === "held") {
      cat.heldT += dt;
      const s = grab && grab.samples;
      let pvx = 0;
      if (s && s.length > 1) {
        const a = s[0], b = s[s.length - 1];
        if (performance.now() - b.t < 80) pvx = (b.x - a.x) / Math.max(0.016, (b.t - a.t) / 1000);
      }
      const last = s && s[s.length - 1];
      if (last) { cat.x = last.x; cat.y = last.y + (GH - SCRUFF) * S; }
      // sarkaç: el hızına karşı sallanır
      const target = Math.max(-55, Math.min(55, -pvx * 0.045));
      cat.av += ((target - cat.ang) * 70 - cat.av * 4.5) * dt;
      cat.ang += cat.av * dt;
      cat.wiggle = Math.abs(pvx) > 300 || cat.heldT < 0.7;
      return;
    }

    if (cat.mode === "air") {
      cat.airT += dt;
      const prevY = cat.y;
      if (cat.chute) {
        cat.chute = Math.min(1, cat.chute + dt * 4);
        cat.vy += (120 - cat.vy) * Math.min(1, dt * 5);
        cat.vx *= Math.exp(-1.6 * dt);
        const sway = Math.sin(cat.airT * 2.2) * 9 + cat.vx * 0.03;
        cat.av += ((sway - cat.ang) * 30 - cat.av * 6) * dt;
        cat.ang += cat.av * dt;
      } else {
        cat.vy += 2100 * dt;
        cat.vx *= Math.exp(-0.25 * dt);
        cat.ang += cat.av * dt;
        cat.av *= Math.exp(-0.4 * dt);
        if (cat.air !== "fly") cat.ang += (0 - cat.ang) * Math.min(1, dt * 3);
      }
      cat.x += cat.vx * dt;
      cat.y += cat.vy * dt;

      // duvarlar ve tavan
      if (cat.x < hw) { cat.x = hw; if (cat.vx < 0) bonk(-1); }
      if (cat.x > innerWidth - hw) { cat.x = innerWidth - hw; if (cat.vx > 0) bonk(1); }
      if (cat.y - 22 * S < 0 && cat.vy < 0) { cat.y = 22 * S; cat.vy *= -0.35; }

      // paraşüt: yeterince yüksekten düşerken açılır
      if (!cat.chute && cat.vy > 160 && cat.airT > 0.3 && !reduce) {
        const below = surfaceBelow(cat.x, cat.y, Infinity);
        if (below && below.y - cat.y > 200) { cat.chute = 0.05; cat.air = "chute"; }
      }

      if (cat.vy > 0) {
        const s = surfaceBelow(cat.x, prevY - 1, cat.y);
        if (s) {
          cat.y = s.y;
          cat.surf = s.el;
          land(cat.vy);
        }
      }
      return;
    }

    // yerde
    if (cat.surf) {
      const ok = cat.surf.isConnected && !cat.surf.hidden && !cat.surf.classList.contains("min") && !cat.surf.classList.contains("max");
      const r = ok && cat.surf.getBoundingClientRect();
      if (!ok || cat.x < r.left || cat.x > r.right || r.top < (GH - TOP.stand) * S * 0.8 || covered(cat.surf, wins(), cat.x, r.top + 2)) {
        takeOff(0, 0, "fall");
        return;
      }
      const dx = r.left - cat.surfLeft;
      cat.surfLeft = r.left;
      cat.x += dx;
      if (cat.walkTo) cat.walkTo += dx;
      const dy = r.top - cat.y;
      cat.y = r.top;
      if (dy < -2) cat.q = Math.max(cat.q, Math.min(0.2, -dy / 80)); // pencere yukarı çekilince ezilir
    } else {
      cat.y = floorY;
      cat.x = Math.max(hw, Math.min(innerWidth - hw, cat.x));
    }
    cat.ang += (0 - cat.ang) * Math.min(1, dt * 14);

    switch (cat.act) {
      case "press":
        cat.q += (0.14 - cat.q) * Math.min(1, dt * 20);
        break;
      case "walk": {
        const dir = cat.walkTo > cat.x ? 1 : -1;
        const sp = 58 * dt;
        if (Math.abs(cat.walkTo - cat.x) <= sp || cat.t > cat.dur) { cat.x = Math.abs(cat.walkTo - cat.x) <= sp ? cat.walkTo : cat.x; cat.walkTo = 0; setAct("sit", rnd(2, 5)); }
        else { cat.x += dir * sp; cat.flip = dir < 0; }
        break;
      }
      case "sleep":
        if (cat.t % 1.5 < dt) parts.push({ k: "z", x: BX + 14 + rnd(0, 2), y: TOP.loaf - 3, vy: -7, vx: 3, t: 0, life: 2.4 });
        if (cat.t > cat.dur) { cat.idle = 0; setAct("sit", 3); }
        break;
      case "dizzy":
      case "land":
      case "pet":
      case "yawn":
        if (cat.t < 0.9) cat.q += (-0.13 - cat.q) * Math.min(1, dt * 6);
        if (cat.t > cat.dur) nextAct();
        break;
      case "sit":
        if (cat.t > cat.dur) nextAct();
        break;
    }
  }

  function bonk(side) {
    const hard = Math.abs(cat.vx) > 900;
    cat.vx = -cat.vx * 0.45;
    cat.av = -cat.av * 0.6 + side * 120;
    if (hard) talk(say("bonk"), 900);
  }

  /* ---------- Çizim ---------- */
  function render(dt) {
    ctx.setTransform(cell, 0, 0, cell, 0, 0);
    ctx.clearRect(0, 0, GW, GH);
    const c = { pose: "stand", frame: 0, tail: 0, face: {}, flip: false };
    const T = performance.now() / 1000;

    // göz takibi
    let look = 0;
    if (pointer.x >= 0 && Math.hypot(pointer.x - cat.x, pointer.y - cat.y) < 520) look = pointer.x < cat.x - 30 ? -1 : pointer.x > cat.x + 30 ? 1 : 0;
    cat.blink -= dt;
    if (cat.blink < -0.13) cat.blink = rnd(2, 5);
    const eyesOpen = cat.blink > 0 ? "open" : "closed";

    if (cat.mode === "held") {
      c.pose = "dangle";
      c.frame = cat.wiggle ? Math.floor(T * 8) : 0;
      c.face = cat.heldT < 0.6 ? { eyes: "wide", mouth: "open" } : cat.wiggle ? { eyes: "squeeze", mouth: "open" } : { eyes: eyesOpen, look, mouth: "flat" };
    } else if (cat.mode === "air") {
      if (cat.chute) {
        c.pose = "chute";
        c.frame = Math.floor(T * 1.5);
        c.face = cat.airT > 1.2 && cat.air === "chute" ? { eyes: "happy" } : { eyes: eyesOpen, look: cat.ang > 3 ? 1 : cat.ang < -3 ? -1 : 0 };
      } else if (cat.air === "hop") {
        c.pose = "walk"; c.flip = !cat.flip; c.frame = 1; c.face = { eyes: "open", look: cat.flip ? -1 : 1 };
      } else if (cat.air === "fly") {
        c.pose = "fly";
        c.face = { eyes: "squeeze", mouth: "open" };
      } else {
        c.pose = "dangle";
        c.frame = Math.floor(T * 9);
        c.face = { eyes: "wide", mouth: "open" };
      }
    } else {
      switch (cat.act) {
        case "walk":
          c.pose = "walk"; c.flip = !cat.flip; c.frame = Math.floor(T * 7); c.face = { eyes: eyesOpen, look: cat.flip ? -1 : 1 };
          break;
        case "yawn":
          c.face = cat.t < 1.2 ? { eyes: "closed", mouth: "yawn" } : { eyes: "closed" };
          break;
        case "sleep":
          c.pose = "loaf"; c.frame = Math.floor(T / 1.3); c.face = { eyes: "closed" };
          break;
        case "dizzy":
          c.face = { eyes: "dizzy", mouth: "flat" };
          break;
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
      const tf = Math.floor(T / 0.45) % 6;
      c.tail = tf === 1 ? 1 : tf === 4 ? 2 : 0;
    }

    // paraşüt
    let chuteTop = null;
    if (cat.mode === "air" && cat.chute) {
      const k = cat.chute;
      const ease = 1 + Math.sin(Math.min(1, k) * Math.PI) * 0.15;
      const Wc = 34 * k * ease, Hc = 3 + 8 * k;
      chuteTop = canopy(ctx, GW / 2, CB, Wc, Hc);
    }
    drawCat(ctx, c);
    if (chuteTop) {
      const sy = TOP.chute + 4;
      line(ctx, "l", chuteTop[0], CB, BX, sy);
      line(ctx, "l", chuteTop[1], CB, BX + 1, sy);
      line(ctx, "l", chuteTop[2], CB, BX + 14, sy);
      line(ctx, "l", chuteTop[3], CB, BX + 15, sy);
    }
    // inen paraşüt yana yatıp söner
    if (cat.chuteGone >= 0) {
      cat.chuteGone += dt;
      const k = cat.chuteGone / 0.7;
      if (k >= 1) cat.chuteGone = -1;
      else {
        ctx.globalAlpha = 1 - k;
        canopy(ctx, GW / 2 + 9 * k, CB + 24 * k, 34 * (1 - k * 0.4), 11 * (1 - k * 0.75));
        ctx.globalAlpha = 1;
      }
    }

    // sersem yıldızları
    if (cat.mode === "ground" && cat.act === "dizzy") {
      for (let i = 0; i < 3; i++) {
        const a = T * 5 + (i * Math.PI * 2) / 3;
        sprite(ctx, STAR, GW / 2 - 1 + Math.cos(a) * 10, TOP.stand - 2 + Math.sin(a) * 2.5);
      }
    }
    // parçacıklar
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt; p.y += p.vy * dt; p.x += (p.vx || Math.sin(p.t * 6) * 4) * dt;
      if (p.t > p.life || cat.mode !== "ground") { parts.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, (p.life - p.t) * 3);
      if (p.k === "heart") { sprite(ctx, HEART, p.x, p.y); sprite(ctx, HEART_IN, p.x, p.y); }
      else sprite(ctx, ZED, p.x, p.y);
      ctx.globalAlpha = 1;
    }

    // konum, dönüş, ezilme
    const L = cat.x - W / 2, Tp = cat.y - H;
    const sq = Math.max(-0.25, Math.min(0.35, cat.q));
    const sx = 1 + sq * 0.7, syy = 1 - sq;
    let ox = W / 2, oy = (TOP.stand + BH / 2) * S;
    if (cat.mode === "held") { ox = W / 2; oy = SCRUFF * S; }
    box.style.transform =
      `translate3d(${L.toFixed(1)}px,${Tp.toFixed(1)}px,0) translate(${ox}px,${oy}px) rotate(${cat.ang.toFixed(2)}deg) translate(${-ox}px,${-oy}px)` +
      ` translate(${W / 2}px,${H}px) scale(${sx.toFixed(3)},${syy.toFixed(3)}) translate(${-W / 2}px,${-H}px)`;

    // konuşma balonu: başın üstünde
    const headTop = cat.y - (GH - (cat.mode === "air" && cat.chute ? CB - 11 : cat.mode === "held" ? TOP.dangle : TOP.stand)) * S;
    bubble.style.transform = `translate3d(${Math.round(cat.x)}px,${Math.round(headTop - 6)}px,0) translate(-50%,-100%)`;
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
    cat.x = rnd(innerWidth * 0.3, innerWidth * 0.75);
    if (reduce) {
      cat.y = floorY;
      setAct("sit", 5);
    } else {
      cat.y = -10;
      takeOff(rnd(-40, 40), 60, "chute");
      cat.chute = 1;
      cat.airT = 0;
      setTimeout(() => talk(say("hi"), 1800), 500);
    }
    requestAnimationFrame((t) => { last = t; frame(t); });
  }

  addEventListener("resize", () => { sizeUp(); measureFloor(); });
  document.addEventListener("langchange", label);

  // Açılış ekranı bitince gökten paraşütle iner
  function whenBooted() {
    if (!root.classList.contains("booting")) return setTimeout(start, 700);
    const mo = new MutationObserver(() => {
      if (!root.classList.contains("booting")) { mo.disconnect(); setTimeout(start, 700); }
    });
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
  }
  if (!new URLSearchParams(location.search).has("kedisiz")) whenBooted();

  window.DuckCat = { GW, GH, PAL, drawCat, cat };
})();
