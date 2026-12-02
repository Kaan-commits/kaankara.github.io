/* =========================================================
   PİST KAOSU — oval pistte piksel yarış
   · Tempo turu → yeşil bayrak → 8 tur; canlı sıralama kulesi
   · Bir arabaya tıkla: lastiği patlar, zincirleme kaza
   · Takla, tel örgüyü yırtma, tribüne uçma, yakıt, yangın, patlama
   · Seyirciler: kazaya yakın olan çıkışlara koşar (izdiham, düşen
     ezilir), uzaktakiler donar, ayağa kalkar, yüzünü kapatır,
     meraklılar örgüye yığılıp telefonla çeker
   · Sarı bayrak: itfaiye, ambulans, çekici piste girer; temizlenince
     yarış sürer. Büyük felakette kırmızı bayrak.
   · Pit: araçlar lastik/yakıt için pite girer, ekip koşuşturur;
     pitte de kaza olabilir
   · Hava: açık, yağmur, kar (pist kayganlaşır, çimen beyazlar)
   · Altta gecikmeli kayan haber yazısı
   · Kaza sonrası ağır çekim tekrar: yakın açı, ileri/geri sarılabilir
   · Yarış asla temiz bitmez: son turun son virajında hep bir şey olur
   ========================================================= */
(function () {
  "use strict";
  const P = window.Piksel;
  const { clamp, rand, pick } = P;

  const L = P.i18n({
    tr: {
      title: "PİST KAOSU", hint: "Bir arabaya tıkla", reset: "Yeniden başlat", replay: "Tekrar", mute: "M: ses",
      pace: "TEMPO TURU", green: "YEŞİL BAYRAK!", yellow: "SARI BAYRAK", red: "KIRMIZI BAYRAK", checkered: "DAMALI BAYRAK", won: "KAZANDI!",
      tag: "● TEKRAR", slow: "AĞIR ÇEKİM", live: "CANLI",
    },
    en: {
      title: "TRACK CHAOS", hint: "Click a car", reset: "Restart", replay: "Replay", mute: "M: sound",
      pace: "PACE LAP", green: "GREEN FLAG!", yellow: "CAUTION", red: "RED FLAG", checkered: "CHECKERED FLAG", won: "WINS!",
      tag: "● REPLAY", slow: "SLOW MOTION", live: "LIVE",
    },
  }, () => { document.title = L.t("title") + " · Kaan Kara"; resetBtn.textContent = L.t("reset"); replayBtn.textContent = L.t("replay"); });
  const EN = () => L.lang === "en";
  document.title = L.t("title") + " · Kaan Kara";
  const $ = (id) => document.getElementById(id);
  const resetBtn = $("reset"), replayBtn = $("replayBtn");
  resetBtn.textContent = L.t("reset"); replayBtn.textContent = L.t("replay");

  const canvas = $("game");
  let W = 320, H = 200, ready = false;
  const scr = P.screen(canvas, { w: 320, minH: 180, maxH: 250, onresize: (s) => { W = s.W; H = s.H; if (ready) build(); } });
  const ctx = scr.ctx;
  const Q = new URLSearchParams(location.search);

  /* ---------- pist geometrisi: iki düzlük + iki viraj ---------- */
  let cx = 0, cy = 0, hw = 12, rr = 60, Lh = 60, PL = 1, WALL = 12, FENCE = 14, OUT = 30;
  const STAND = 16;
  const pj = { s: 0, d: 0, nx: 0, ny: 0 };
  function project(x, y) {
    const px = x - cx, py = y - cy;
    if (px >= -Lh && px <= Lh) {
      if (py >= 0) { pj.s = px + Lh; pj.d = py - rr; pj.nx = 0; pj.ny = 1; }
      else { pj.s = 2 * Lh + Math.PI * rr + (Lh - px); pj.d = -py - rr; pj.nx = 0; pj.ny = -1; }
    } else if (px > Lh) {
      const dx = px - Lh, dist = Math.hypot(dx, py) || 1e-6, th = Math.atan2(py, dx);
      pj.s = 2 * Lh + (Math.PI / 2 - th) * rr; pj.d = dist - rr; pj.nx = dx / dist; pj.ny = py / dist;
    } else {
      const dx = px + Lh, dist = Math.hypot(dx, py) || 1e-6;
      let th = Math.atan2(py, dx);
      if (th > 0) th -= Math.PI * 2;
      pj.s = 4 * Lh + Math.PI * rr + (-Math.PI / 2 - th) * rr; pj.d = dist - rr; pj.nx = dx / dist; pj.ny = py / dist;
    }
    return pj;
  }
  const pp = { x: 0, y: 0, tx: 1, ty: 0, nx: 0, ny: 1 };
  function pathPoint(s, off) {
    s = ((s % PL) + PL) % PL;
    let x, y;
    if (s < 2 * Lh) { x = -Lh + s; y = rr; pp.tx = 1; pp.ty = 0; pp.nx = 0; pp.ny = 1; }
    else if (s < 2 * Lh + Math.PI * rr) {
      const th = Math.PI / 2 - (s - 2 * Lh) / rr;
      x = Lh + rr * Math.cos(th); y = rr * Math.sin(th); pp.tx = Math.sin(th); pp.ty = -Math.cos(th); pp.nx = Math.cos(th); pp.ny = Math.sin(th);
    } else if (s < 4 * Lh + Math.PI * rr) { x = Lh - (s - 2 * Lh - Math.PI * rr); y = -rr; pp.tx = -1; pp.ty = 0; pp.nx = 0; pp.ny = -1; }
    else {
      const th = -Math.PI / 2 - (s - 4 * Lh - Math.PI * rr) / rr;
      x = -Lh + rr * Math.cos(th); y = rr * Math.sin(th); pp.tx = Math.sin(th); pp.ty = -Math.cos(th); pp.nx = Math.cos(th); pp.ny = Math.sin(th);
    }
    pp.x = cx + x + pp.nx * off; pp.y = cy + y + pp.ny * off;
    return pp;
  }
  const inCorner = (s) => { s = ((s % PL) + PL) % PL; return (s > 2 * Lh && s < 2 * Lh + Math.PI * rr) || s > 4 * Lh + Math.PI * rr; };
  const wrapS = (ds) => { ds = ((ds % PL) + PL) % PL; return ds > PL / 2 ? ds - PL : ds; };
  const wrapA = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  const hex = (c) => parseInt(c.slice(1), 16);
  const rgb = (n, k = 1) => `rgb(${((n >> 16) & 255) * k | 0},${((n >> 8) & 255) * k | 0},${(n & 255) * k | 0})`;

  // pit yolu (ön düzlüğün iç tarafı) ve tribün çıkışları
  let pitS0 = 0, pitS1 = 0, PITD = -20, boxS = [], EXITS = [];
  const sBot = (s) => (s > 4 * Lh + Math.PI * rr ? s - PL : s); // ön düzlüğe göre s (sol viraj negatif)
  const inPitZone = (s, d) => { const b = sBot(s); return b > pitS0 - 18 && b < pitS1 + 18 && d < -hw - 2 && d > -hw - 17; };

  /* ---------- hava ---------- */
  let weather = "acik", grip = 1, rainStartAt = 0;
  const GRIP = { acik: 1, yagmur: 0.72, kar: 0.6 };
  const drops = [];
  function setWeather(w) {
    weather = w; grip = GRIP[w];
    drops.length = 0;
    const n = w === "acik" ? 0 : w === "yagmur" ? 160 : 140;
    for (let k = 0; k < n; k++) drops.push({ x: rand(0, W), y: rand(0, H), v: rand(0.7, 1.3) });
  }

  /* ---------- zemin: statik çizim + kalıcı izler ---------- */
  const base = document.createElement("canvas"), bctx = base.getContext("2d");
  const decal = document.createElement("canvas"), dctx = decal.getContext("2d");
  function makeBase() {
    base.width = W; base.height = H;
    const img = bctx.createImageData(W, H), a = img.data;
    const put = (i, c, n) => { a[i] = clamp(c[0] + n, 0, 255); a[i + 1] = clamp(c[1] + n, 0, 255); a[i + 2] = clamp(c[2] + n, 0, 255); a[i + 3] = 255; };
    const snow = weather === "kar", wet = weather === "yagmur";
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, n = (Math.random() - 0.5) * 8;
      const { d, s } = project(x + 0.5, y + 0.5);
      const b = sBot(s);
      let exit = false;
      for (const e of EXITS) if (Math.abs(wrapS(s - e)) < 3) exit = true;
      if (d > OUT + 1.5) put(i, snow ? [196, 204, 216] : Math.random() < 0.01 ? [210, 200, 140] : [26, 30, 37], n);
      else if (exit && d > OUT - 6) put(i, [18, 20, 24], n * 0.3);
      else if (d > OUT) put(i, [138, 143, 153], n);
      else if (d > FENCE + 1) { const row = Math.floor((d - FENCE - 1) / 2); put(i, row % 2 ? [92, 97, 108] : [80, 85, 96], n); }
      else if (d > WALL + 1) put(i, [44, 47, 54], n);
      else if (d > WALL - 0.5) put(i, [228, 230, 236], n * 0.5);
      else if (d >= -hw) {
        let c = wet ? [42, 45, 54] : [54, 57, 63];
        if (d > -3 && d < 5) c = wet ? [36, 38, 47] : [46, 48, 54];
        if (s > Lh - 2 && s < Lh + 2) c = ((Math.floor(s - Lh + 2) + Math.floor(d)) & 1) ? [240, 240, 240] : [20, 20, 20];
        put(i, c, n);
      } else if (d > -hw - 1.2) put(i, [217, 178, 58], n * 0.4);
      else if (d > -hw - 3.8) put(i, [78, 82, 90], n);
      else if (b > pitS0 && b < pitS1 && d > -hw - 4.8) put(i, [206, 206, 212], n * 0.4);
      else if (b > pitS0 - 12 && b < pitS1 + 12 && d > -hw - 14) {
        let c = wet ? [52, 55, 63] : [64, 66, 72];
        const step = boxS[1] - boxS[0];
        if (d < -hw - 12.3 && b > boxS[0] - step / 2 - 0.5 && b < boxS[11] + step / 2 + 0.5) { const e = (b - (boxS[0] - step / 2)) / step; if (Math.abs(e - Math.round(e)) * step < 0.5) c = [230, 230, 230]; }
        put(i, c, n);
      } else if (b > pitS0 && b < pitS1 && d > -hw - 18.5) put(i, (Math.floor(b) % 8 < 1) ? [86, 90, 98] : [104, 108, 116], n);
      else put(i, snow ? ((Math.floor(x / 6) & 1) ? [230, 236, 244] : [218, 226, 236]) : (Math.floor(x / 6) & 1) ? (wet ? [38, 104, 50] : [46, 122, 58]) : (wet ? [34, 94, 45] : [41, 110, 52]), n);
    }
    bctx.putImageData(img, 0, 0);
    bctx.globalAlpha = 0.35;
    P.text(bctx, "DUCK OS 500", cx, cy - 4, { size: 8, align: "center", color: snow ? "#7a8aa8" : "#ffffff", shadow: false });
    bctx.globalAlpha = 1;
  }
  function stamp(x, y, color, a = 1) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    dctx.globalAlpha = a; dctx.fillStyle = color; dctx.fillRect(Math.floor(x), Math.floor(y), 1, 1); dctx.globalAlpha = 1;
  }

  /* ---------- tel örgü ---------- */
  let fence = new Uint8Array(1);
  const fenceIdx = (s) => Math.floor((((s % PL) + PL) % PL) / 3) % fence.length;
  function breakFence(s, n) { for (let k = -n; k <= n; k++) fence[(fenceIdx(s) + k + fence.length) % fence.length] = 1; }

  /* ---------- seyirciler (tribün + pit ekipleri) ----------
     st: 0 oturuyor/izliyor · 1 kaçıyor · 2 yanıyor · 3 öldü · 4 çıktı · 5 düştü · 6 meraklı (örgüye gider, çeker) */
  const SKIN = ["#f1c7a0", "#d9a477", "#a8714a", "#6b4429"];
  const SHIRT = ["#e8483a", "#3f8ef0", "#ffd23f", "#ffffff", "#2fb36a", "#ff8a1f", "#a463ec", "#1d1d1d", "#ff7ad9", "#6fd3ff"];
  let people = [], deaths = 0;
  function person(o) {
    return Object.assign({ st: 0, vx: 0, vy: 0, sk: pick(SKIN), sh: pick(SHIRT), hop: rand(0, 6), t: 0, burn: 0, cheer: 0, shock: 0, standAt: Infinity, cover: 0, phone: false, trample: 0, fallT: 0, exitS: 0, sp: 30, gawkS: 0, spread: 0 }, o);
  }
  function makePeople() {
    people = [];
    for (let y = 1; y < H - 1; y += 3) for (let x = 1; x < W - 1; x += 3) {
      const px = x + rand(-0.8, 0.8), py = y + rand(-0.6, 0.6);
      const { d } = project(px, py);
      if (d < FENCE + 2.2 || d > OUT - 0.8 || Math.random() < 0.18) continue;
      people.push(person({
        x: px, y: py,
        ang: Math.atan2((py - cy) / rr, (px - cx) / (Lh + rr)),
        flag: Math.random() < 0.07 ? pick(["#e8483a", "#ffd23f", "#3f8ef0", "#2fb36a", "#ffffff"]) : null,
        umb: Math.random() < 0.35 ? pick(["#e8483a", "#2f74e0", "#ffd23f", "#1d1d1d", "#2fb36a", "#ff7ad9"]) : null,
        walk: Math.random() < 0.015 ? (Math.random() < 0.5 ? -1 : 1) : 0,
      }));
    }
    // pit ekipleri: her kutuda 3 kişi, takım renginde
    for (let i = 0; i < 12; i++) for (let k = 0; k < 3; k++) {
      const p = pathPoint(boxS[i] + (k - 1) * 2, -hw - 15.5 - (k === 1 ? 1.2 : 0));
      people.push(person({ x: p.x, y: p.y, hx: p.x, hy: p.y, crew: true, box: i, crewK: k, sh: "#888888", ang: 0, flag: null, umb: null, walk: 0 }));
    }
  }

  /* ---------- arabalar ---------- */
  const COLORS = ["#e8483a", "#2f74e0", "#ffd23f", "#2fb36a", "#ff8a1f", "#f4f4f4", "#a463ec", "#1d1d1d", "#ff7ad9", "#6fd3ff", "#b5462a", "#9ad63a"];
  const NUMS = [24, 3, 48, 88, 11, 9, 18, 5, 22, 42, 2, 99];
  let LAPS = 8;
  { const q = +Q.get("tur"); if (q >= 1 && q <= 50) LAPS = q; }
  const PACE_V = 68;
  let cars = [], pace = null;
  function makeCars() {
    cars = [];
    const lead = 2 * Lh + Math.PI * rr + Lh * 1.4;
    const order0 = NUMS.map((n, i) => i).sort(() => Math.random() - 0.5);
    for (let k = 0; k < 12; k++) {
      const row = Math.floor(k / 2), lane = k % 2 ? 4 : -4, s0 = lead - row * 12;
      const p = pathPoint(s0, lane), i = order0[k];
      cars.push({
        id: k, num: NUMS[i], prog: s0 - (PL + Lh), prevS: s0, out: false, outT: 0, grid: lane, box: k,
        x: p.x, y: p.y, a: Math.atan2(p.ty, p.tx), vx: p.tx * PACE_V, vy: p.ty * PACE_V, va: 0, z: 0, vz: 0, roll: 0, rollv: 0,
        vmax: rand(104, 118), lane, laneT: rand(1, 4), s: 0, crashed: false, dmg: 0, leak: false, leakT: 0,
        fire: false, fireT: 0, burnLeft: 0, exploded: false, side: 0, color: COLORS[i], skill: rand(0.5, 1), smokeT: 0,
        pit: 0, pitLap: 0, pitT: 0, pitWild: false,
        towed: null, parked: false, stopT: 0,
      });
    }
    // pit turları: tur başına en fazla 2 araba (2. turdan son turdan öncekine)
    if (LAPS >= 3) {
      const slots = [];
      for (let l = 2; l <= LAPS - 1; l++) slots.push(l, l);
      slots.sort(() => Math.random() - 0.5);
      cars.forEach((c, k) => { c.pitLap = slots[k] || 0; });
    }
    // crew renkleri arabaya göre
    for (const p of people) if (p.crew) p.sh = cars[p.box].color;
    pace = { s: lead + 22, lane: 0, v: PACE_V, x: 0, y: 0, a: 0, gone: 0 };
  }

  /* ---------- parçacıklar, yakıt, tehlike ---------- */
  let parts = [], puddles = [], dangers = [], booms = [];
  const MAXP = 1800;
  function part(o) { if (parts.length < MAXP) parts.push(Object.assign({ z: 0, vz: 0, life: 1, max: 1 }, o)); }
  function sparks(x, y, n, vx = 0, vy = 0) {
    for (let k = 0; k < n; k++) part({ t: "spark", x, y, vx: vx * 0.4 + rand(-50, 50), vy: vy * 0.4 + rand(-50, 50), z: rand(0, 2), vz: rand(10, 50), life: rand(0.2, 0.5) });
  }
  function debris(x, y, n, color, vx = 0, vy = 0) {
    for (let k = 0; k < n; k++) part({ t: "debris", x, y, vx: vx * 0.5 + rand(-45, 45), vy: vy * 0.5 + rand(-45, 45), z: rand(0, 3), vz: rand(20, 80), life: 9, c: Math.random() < 0.5 ? color : pick(["#2a2a2a", "#8a8f99", "#c9ccd3"]), rot: rand(0, 6) });
  }
  function fireP(x, y, z = 0, spread = 2) {
    part({ t: "fire", x: x + rand(-spread, spread), y: y + rand(-spread, spread), z, vx: rand(-6, 6), vy: rand(-6, 6), vz: rand(10, 28), life: rand(0.35, 0.8), max: 0.8 });
  }
  function smokeP(x, y, z = 0, dark = false) {
    part({ t: "smoke", x: x + rand(-1, 1), y: y + rand(-1, 1), z, vx: rand(-5, 5) + wind, vy: rand(-5, 2), vz: rand(8, 18), life: rand(1.2, 2.4), max: 2.4, dark });
  }
  function bloodSpray(x, y, n, vx = 0, vy = 0) {
    for (let k = 0; k < n; k++) part({ t: "blood", x, y, vx: vx * 0.5 + rand(-35, 35), vy: vy * 0.5 + rand(-35, 35), z: rand(1, 3), vz: rand(10, 45), life: 3 });
  }

  /* ---------- haber bandı (gecikmeli) ---------- */
  let newsQ = [], tick = null, newsSeen = new Set();
  function news(tr, en, once) {
    const txt = EN() ? en : tr;
    const key = once || txt;
    if (newsSeen.has(key)) return;
    newsSeen.add(key);
    if (!once) setTimeout(() => newsSeen.delete(key), 8000);
    newsQ.push({ txt, at: T + rand(1.6, 3.8) });
  }
  function stepTicker() {
    newsQ = newsQ.filter((n) => T - n.at < 15);
    if (!tick) {
      const i = newsQ.findIndex((n) => n.at <= T);
      if (i >= 0) { tick = { txt: newsQ[i].txt, x: W }; newsQ.splice(i, 1); }
    } else {
      tick.x -= (60 + 25 * newsQ.filter((n) => n.at <= T).length) * DT;
      if (tick.x + tick.txt.length * 8 < 12) tick = null;
    }
  }

  /* ---------- olaylar ---------- */
  let phase = "pace", flag = "green", greenT = 0, finishT = 0, redT = 0, winner = null, leader = null, order = [], autoAt = 40, waveT = 8, wave = null, flashes = [], bannerT = 0;
  let T = 0, raceT0 = 0, lastCrash = 0, chaos = false, chaosT0 = 0, lastEvent = 0, shake = 0, flash = 0, fade = 0, resetting = false, hintT = 0, wind = 0, lastLapDone = false;
  let moments = [], dispatchAt = Infinity, units = [], victims = [], unitT = 0, panicNews = false, ambSent = false;
  function mark(x, y) {
    lastEvent = T;
    if (!chaos) {
      chaos = true; chaosT0 = T;
      if (flag === "green" && phase !== "finish") { flag = "yellow"; news("Sarı bayrak! Pistte kaza var", "Caution! Crash on track"); }
      dispatchAt = T + 3;
      if (x !== undefined) farReact(x, y);
    }
  }
  function moment(x, y) { if (!moments.length || T - moments[moments.length - 1].T > 4) moments.push({ T, x, y }); }
  function crash(c, spin = 1, why) {
    if (!c.crashed) {
      c.crashed = true; c.out = true; c.outT = T; lastCrash = T; mark(c.x, c.y); moment(c.x, c.y);
      if (why === "wall") news(`#${c.num} duvara çarptı`, `#${c.num} hits the wall`);
      else if (why === "click") news(`#${c.num} lastik patlattı!`, `#${c.num} blows a tire!`);
    }
    c.va += rand(4, 8) * spin * (Math.random() < 0.5 ? -1 : 1);
  }
  function ignite(c) {
    if (!c.fire && !c.exploded) {
      c.fire = true; c.fireT = rand(2.2, 4.5); mark(c.x, c.y);
      news(`#${c.num} alev aldı!`, `#${c.num} is on fire!`);
    }
  }
  function explode(c) {
    c.exploded = true; c.fire = true; c.burnLeft = rand(10, 16); c.leak = false; c.crashed = true; c.out = true;
    boom(c.x, c.y, 30, c.color);
    news(`#${c.num} infilak etti!`, `#${c.num} explodes!`);
  }
  function boom(x, y, R, color) {
    mark(x, y); moment(x, y);
    shake = Math.max(shake, 5); flash = Math.max(flash, 0.55);
    booms.push({ x, y, R, t: 0 });
    dangers.push({ x, y, r: 70, t: 1.6 });
    farReact(x, y);
    P.sound.noise(0.9, { vol: 0.32, freq: 520, key: "boom", gap: 0.12 });
    P.sound.beep(80, 0.6, { slide: 28, type: "sawtooth", vol: 0.07 });
    for (let k = 0; k < 34; k++) { const a = rand(0, 6.28), v = rand(10, 60); part({ t: "fire", x, y, z: rand(0, 4), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rand(10, 50), life: rand(0.5, 1.1), max: 1.1 }); }
    for (let k = 0; k < 18; k++) smokeP(x + rand(-6, 6), y + rand(-6, 6), rand(2, 8), true);
    debris(x, y, 16, color);
    for (let k = 0; k < 40; k++) { const a = rand(0, 6.28), rd = rand(0, R * 0.45); stamp(x + Math.cos(a) * rd, y + Math.sin(a) * rd, "#141414", 0.55); }
    for (const o of cars) {
      if (o.towed || o.parked) continue;
      const dx = o.x - x, dy = o.y - y, dist = Math.hypot(dx, dy) || 1;
      if (dist > R * 1.1 || o.exploded) continue;
      const k = 1 - dist / (R * 1.1);
      o.vx += (dx / dist) * 160 * k; o.vy += (dy / dist) * 160 * k; o.vz += 70 * k; o.rollv += rand(-12, 12) * k;
      o.dmg += 80 * k; crash(o); if (k > 0.35) ignite(o);
    }
    for (const p of puddles) if (Math.hypot(p.x - x, p.y - y) < R) p.lit = Math.max(p.lit, rand(10, 16));
    const ps = project(x, y);
    if (ps.d > WALL - 8 && ps.d < OUT + 4) breakFence(ps.s, 3);
    for (const p of people) {
      if (p.st === 3 || p.st === 4) continue;
      const dx = p.x - x, dy = p.y - y, dist = Math.hypot(dx, dy) || 1;
      if (dist < R * 0.5) killPerson(p, (dx / dist) * 90, (dy / dist) * 90, 60, Math.random() < 0.6);
      else if (dist < R) { if (Math.random() < 0.7) setBurning(p); else panic(p, x, y); }
    }
  }

  function killPerson(p, vx, vy, vz, charred, nBlood = 10) {
    if (p.st === 3 || p.st === 4) return;
    p.st = 3; deaths++; mark(p.x, p.y);
    victims.push({ x: p.x, y: p.y, T });
    part({ t: "body", x: p.x, y: p.y, z: 1, vx, vy, vz, life: 6, sk: p.sk, sh: charred ? "#1a1a1a" : p.sh, charred });
    if (!charred) bloodSpray(p.x, p.y, nBlood, vx, vy);
    if (p.crew) news("Pit ekibinden yaralılar var", "Pit crew members hurt", "crewhurt");
    else news("Tribünde yaralılar var", "Injuries in the stands", "hurt");
    scream();
  }
  function setBurning(p) { if (p.st !== 3 && p.st !== 4 && p.st !== 2) { p.st = 2; p.burn = rand(2, 4.5); p.t = 0; mark(p.x, p.y); scream(); } }
  function nearestExit(s, dangerS) {
    let best = EXITS[0], bd = Infinity;
    for (const e of EXITS) {
      const ds = wrapS(e - s);
      // tehlikenin olduğu yöne koşma
      let pen = 0;
      if (dangerS !== undefined) { const dd = wrapS(dangerS - s); if (Math.sign(dd) === Math.sign(ds) && Math.abs(dd) < Math.abs(ds)) pen = 400; }
      if (Math.abs(ds) + pen < bd) { bd = Math.abs(ds) + pen; best = e; }
    }
    return best;
  }
  function panic(p, x, y) {
    if (p.st !== 0 && p.st !== 6) return;
    p.st = 1;
    p.sp = rand(20, 36);
    if (p.crew) {
      const dx = p.x - x, dy = p.y - y, dl = Math.hypot(dx, dy) || 1;
      p.vx = (dx / dl) * p.sp; p.vy = (dy / dl) * p.sp; p.t = rand(1.5, 3);
    } else {
      const ps = project(p.x, p.y).s, ds = project(x, y).s;
      p.exitS = nearestExit(ps, ds);
    }
    if (!panicNews) { panicNews = true; news("Seyirciler çıkışlara koşuyor", "Fans rush to the exits"); }
    if (Math.random() < 0.08) scream();
  }
  // kazadan uzaktakiler: donar, ayağa kalkar, yüzünü kapatır; meraklılar örgüye gider
  function farReact(x, y) {
    const es = project(x, y).s;
    for (const p of people) {
      if (p.st !== 0 || p.crew) continue;
      const dist = Math.hypot(p.x - x, p.y - y);
      if (dist < 40) continue;
      p.shock = Math.max(p.shock, rand(0.8, 2.2));
      p.standAt = Math.min(p.standAt, T + rand(0.6, 3.5));
      if (Math.random() < 0.2) p.cover = rand(2, 5);
      if (dist < 160 && Math.random() < 0.16) { p.st = 6; p.gawkS = es; p.spread = rand(-14, 14); p.phone = Math.random() < 0.75; p.sp = rand(9, 15); }
    }
  }
  function scream() { P.sound.beep(rand(700, 1100), 0.32, { slide: rand(1200, 1700), type: "triangle", vol: 0.022, key: "scream", gap: 0.14 }); }

  /* ---------- kurulum ---------- */
  function build() {
    cx = W / 2; cy = H / 2;
    hw = 12;
    rr = Math.max(30, H / 2 - 2 - STAND - 4 - hw);
    Lh = Math.max(20, W / 2 - 2 - STAND - 4 - hw - rr);
    PL = 4 * Lh + 2 * Math.PI * rr;
    WALL = hw; FENCE = hw + 2; OUT = hw + 4 + STAND;
    pitS0 = Lh * 0.12; pitS1 = Lh * 1.88; PITD = -hw - 9.5;
    boxS = []; for (let i = 0; i < 12; i++) boxS.push(pitS0 + 4 + i * ((pitS1 - pitS0 - 8) / 11));
    EXITS = [Lh * 0.15, 2 * Lh + Math.PI * rr * 0.5, 3 * Lh + Math.PI * rr, 4 * Lh + Math.PI * rr * 1.5];
    decal.width = W; decal.height = H;
    resetRace();
  }
  function resetRace() {
    const qw = Q.get("hava");
    setWeather(["acik", "yagmur", "kar"].includes(qw) ? qw : (() => { const r = Math.random(); return r < 0.45 ? "acik" : r < 0.75 ? "yagmur" : "kar"; })());
    rainStartAt = weather === "acik" && Math.random() < 0.35 ? rand(15, 45) : 0;
    makeBase();
    dctx.clearRect(0, 0, W, H);
    fence = new Uint8Array(Math.ceil(PL / 3));
    makePeople(); makeCars();
    parts = []; puddles = []; dangers = []; booms = []; units = []; victims = []; moments = []; deaths = 0;
    chaos = false; lastCrash = T; lastEvent = T; shake = 0; flash = 0; hintT = 0; raceT0 = T;
    phase = "pace"; flag = "green"; greenT = 0; finishT = 0; redT = 0; winner = null; leader = null; order = cars.slice(); lastLapDone = false;
    autoAt = +Q.get("kaza") || rand(25, 70); waveT = rand(6, 12); wave = null; flashes = []; bannerT = 0; dispatchAt = Infinity; panicNews = false; ambSent = false;
    newsQ = []; tick = null; newsSeen = new Set();
    rec = []; decSnaps = []; autoReplayDone = false; hmapKey = ""; cmap = null;
    replayBtn.hidden = true;
    const wn = { acik: ["Hava açık, pist kuru", "Clear skies, dry track"], yagmur: ["Yağmur yağıyor, pist kaygan", "Rain is falling, track is slick"], kar: ["Kar yağıyor! Pist buz gibi", "Snow! The track is icy"] }[weather];
    news("Duck OS 500 başlıyor · " + wn[0], "Duck OS 500 is about to start · " + wn[1]);
  }

  /* ---------- güncelle: arabalar ---------- */
  const DT = 1 / 60;
  function stepCar(c) {
    if (c.towed || c.parked) return;
    const fx = Math.cos(c.a), fy = Math.sin(c.a), rx = -fy, ry = fx;
    let vf = c.vx * fx + c.vy * fy, vr = c.vx * rx + c.vy * ry;
    const air = c.z > 0.2 || c.vz > 0;
    let pr = project(c.x, c.y);
    c.s = pr.s;
    let ds = pr.s - c.prevS;
    if (ds < -PL / 2) ds += PL; else if (ds > PL / 2) ds -= PL;
    if (!c.out) c.prog += ds;
    c.prevS = pr.s;
    const d0 = pr.d;
    const pitZone = inPitZone(pr.s, d0);
    if (!c.crashed && !air) {
      // pit stop
      const lapNow = Math.floor(c.prog / PL) + 1, b = sBot(pr.s);
      if (c.pit === 0 && phase === "green" && c.pitLap && lapNow === c.pitLap && pr.s > PL - Math.PI * rr * 0.45) {
        c.pit = 1; c.pitWild = Math.random() < 0.18;
        news(`#${c.num} pite giriyor`, `#${c.num} heads to pit road`);
      }
      let danger = false, block = false, follow = Infinity;
      const others = pace && !pace.gone ? cars.concat([pace]) : cars;
      for (const u of units) {
        const dx = u.x - c.x, dy = u.y - c.y, ah = dx * fx + dy * fy, lat = dx * rx + dy * ry;
        if (ah > 0 && ah < 16 && Math.abs(lat) < 6 && Math.random() < 0.15 + 0.35 * c.skill) danger = true;
      }
      const inPitLane = c.pit >= 1 && c.pit <= 3;
      for (const o of others) {
        if (o === c || o.towed || o.parked) continue;
        // pistteki araba, pit yolundakini engel saymaz (ve tersi)
        if (o !== pace && !inPitLane && o.pit >= 1 && o.pit <= 3 && !o.crashed && project(o.x, o.y).d < -hw - 2) continue;
        const dx = o.x - c.x, dy = o.y - c.y, ah = dx * fx + dy * fy, lat = dx * rx + dy * ry;
        if (ah > 0 && ah < 30 && Math.abs(lat) < 5.5) {
          if (o.crashed || o.exploded) { if (ah < 16) danger = true; }
          else if (ah < 20) { block = true; if (ah < 13) follow = Math.min(follow, (o === pace ? pace.v : o.vx * fx + o.vy * fy) - (13 - ah) * 3); }
        }
      }
      const laneFree = (ln) => {
        for (const o of cars) {
          if (o === c || o.towed || o.parked) continue;
          const dx = o.x - c.x, dy = o.y - c.y, ah = dx * fx + dy * fy;
          if (Math.abs(ah) < 11 && Math.abs(project(o.x, o.y).d - ln) < 4.5) return false;
        }
        return true;
      };
      c.laneT -= DT;
      let cap = c.vmax * (0.9 + 0.1 * grip);
      if (c.pit === 1 || c.pit === 3) {
        c.lane = c.pit === 1 && b < pitS0 - 18 ? -hw - 1.5 : PITD;
        // önce pit yoluna geç, sonra yavaşla
        if (d0 > -hw - 3) cap = c.vmax * 0.82;
        else if (b > pitS0 - 30 && b < pitS1 + 8) cap = c.pitWild ? 95 : b < pitS0 - 8 ? 55 : 34;
        if (c.pit === 1 && b > 0 && Math.abs(b - boxS[c.box]) < 1.8 && !c.pitWild) { c.pit = 2; c.pitT = rand(2.2, 3.4); c.pitStart = T; }
        if (c.pit === 1 && b > pitS1 + 4) c.pit = 3; // yabani giriş: kutuyu kaçırdı
        if (c.pit === 3 && b > pitS1 + 10) { c.pit = 4; c.lane = 2; }
      } else if (c.pit === 2) {
        c.vx = 0; c.vy = 0; c.pitT -= DT;
        if (c.pitT <= 0) { c.pit = 3; news(`#${c.num} pit stop: ${(T - c.pitStart).toFixed(1)} sn`, `#${c.num} pit stop: ${(T - c.pitStart).toFixed(1)} s`); }
        return;
      } else if (phase === "pace") { c.lane = c.grid; c.laneT = 1; cap = PACE_V + 6; }
      else if ((block || danger) && c.laneT <= 0) {
        const ln = c.lane > 0 ? -5 : 6;
        if (danger || laneFree(ln)) { c.lane = ln; c.laneT = rand(1.2, 2.5); } else c.laneT = 0.3;
      } else if (c.laneT <= -4) { const ln = pick([-6, -2, 2, 6]); if (laneFree(ln)) c.lane = ln; c.laneT = rand(2, 5); }
      if (phase === "finish" && c.prog > LAPS * PL) cap = 50;
      const tgt = pathPoint(c.s + 15, c.lane);
      const want = Math.atan2(tgt.y - c.y, tgt.x - c.x);
      c.a += clamp(wrapA(want - c.a), -2.8 * DT, 2.8 * DT);
      const vt = Math.min(follow, cap * (inCorner(c.s) ? 0.93 : 1) * (danger ? 0.9 + 0.08 * c.skill : 1));
      vf += (vt - vf) * Math.min(1, (vt < vf ? 2.4 : 1.4) * DT);
      vr *= 1 - Math.min(1, 14 * grip * DT);
      if (danger && Math.random() < 0.012 * (1.3 - c.skill)) crash(c, 0.8);
      // ıslak/karlı pistte virajda kayma
      if (grip < 1 && inCorner(c.s) && flag === "green" && phase === "green" && Math.random() < 0.00025 * (1 - grip) * 4) { crash(c, 0.9); news(`#${c.num} kaygan pistte kaydı!`, `#${c.num} spins on the slick track!`); }
      // pite hızlı giren: ekibe ve arabalara dalar
      if (c.pitWild && c.pit >= 1 && c.pit <= 3 && pitZone && Math.abs(b - boxS[c.box]) < 6 && Math.random() < 0.08) {
        crash(c, 1.2); c.leak = true; c.dmg += 40;
        news(`Pit yolunda kaza! #${c.num} ekibe daldı`, `Pit road crash! #${c.num} plows into the crew`);
      }
    } else if (!air) {
      vr *= 1 - Math.min(1, 1.3 * grip * DT);
      vf *= 1 - Math.min(1, 0.5 * grip * DT);
      c.va *= 1 - Math.min(1, 1.2 * DT);
      if (Math.hypot(c.vx, c.vy) > 25 && !c.exploded) stamp(c.x - fx * 3, c.y - fy * 3, "#151515", 0.5);
    }
    if (!air && d0 < -hw - 4 && !pitZone) { vf *= 1 - 1.6 * DT; vr *= 1 - 2 * DT; c.va *= 1 - 2 * DT; }
    if (!air && c.side === 1) { vf *= 1 - 2.6 * DT; vr *= 1 - 3 * DT; }
    c.vx = fx * vf + rx * vr; c.vy = fy * vf + ry * vr;
    c.a += c.va * DT;
    if (air) {
      c.vz -= 260 * DT; c.z += c.vz * DT; c.roll += c.rollv * DT;
      if (c.z <= 0) {
        c.z = 0;
        if (c.vz < -45) {
          const hit = -c.vz;
          c.dmg += hit * 0.45; c.vz = hit * 0.32; c.rollv *= 0.5;
          sparks(c.x, c.y, 8, c.vx, c.vy); debris(c.x, c.y, 4, c.color, c.vx, c.vy);
          P.sound.noise(0.25, { vol: 0.14, freq: 1200, key: "crash", gap: 0.08 });
          if (c.leak && Math.random() < 0.5) ignite(c);
          shake = Math.max(shake, 2);
        } else { c.vz = 0; c.rollv = 0; c.roll = Math.round(c.roll / Math.PI) * Math.PI; }
      }
    }
    c.x += c.vx * DT; c.y += c.vy * DT;

    // duvar / tel örgü / tribün
    pr = project(c.x, c.y);
    const speed = Math.hypot(c.vx, c.vy);
    if (c.side === 0 && pr.d > WALL - 2.5) {
      const vn = c.vx * pr.nx + c.vy * pr.ny;
      if (fence[fenceIdx(pr.s)] || c.z > 6) {
        c.side = 1; mark(c.x, c.y); dangers.push({ x: c.x, y: c.y, r: 60, t: 1.2 });
        news(`#${c.num} tribüne uçtu!`, `#${c.num} flies into the stands!`);
      } else if (vn > 72) {
        breakFence(pr.s, 2); c.side = 1; c.vx *= 0.7; c.vy *= 0.7; crash(c, 1, "wall"); c.dmg += 40;
        debris(c.x, c.y, 10, "#9aa3ad", c.vx, c.vy); sparks(c.x, c.y, 14, c.vx, c.vy);
        dangers.push({ x: c.x, y: c.y, r: 60, t: 1.2 }); shake = Math.max(shake, 3);
        news(`#${c.num} tel örgüyü yırttı!`, `#${c.num} tears through the catch fence!`);
        P.sound.noise(0.4, { vol: 0.2, freq: 900, key: "crash", gap: 0.08 });
      } else if (vn > 0) {
        c.x -= pr.nx * (pr.d - (WALL - 2.5)); c.y -= pr.ny * (pr.d - (WALL - 2.5));
        c.vx -= 1.35 * vn * pr.nx; c.vy -= 1.35 * vn * pr.ny; c.vx *= 0.92; c.vy *= 0.92;
        if (vn > 8) { sparks(c.x + pr.nx * 2, c.y + pr.ny * 2, Math.min(12, vn / 4 | 0), c.vx, c.vy); c.dmg += vn * 0.55; }
        if (vn > 22) { crash(c, 1, "wall"); debris(c.x, c.y, Math.min(8, vn / 8 | 0), c.color, c.vx, c.vy); P.sound.noise(0.25, { vol: 0.14, freq: 1400, key: "crash", gap: 0.08 }); }
        if (vn > 45 && Math.random() < 0.45) { c.vz = vn * 0.8; c.rollv = rand(8, 14) * (Math.random() < 0.5 ? -1 : 1); }
      }
    }
    if (c.side === 1) {
      if (pr.d < FENCE && !fence[fenceIdx(pr.s)] && c.z < 4) { const vn = c.vx * pr.nx + c.vy * pr.ny; if (vn < 0) { c.vx -= 1.3 * vn * pr.nx; c.vy -= 1.3 * vn * pr.ny; } }
      if (pr.d < WALL - 3) c.side = 0;
      if (pr.d > OUT - 1.5) {
        const vn = c.vx * pr.nx + c.vy * pr.ny;
        if (vn > 0) { c.x -= pr.nx * (pr.d - OUT + 1.5); c.y -= pr.ny * (pr.d - OUT + 1.5); c.vx -= 1.2 * vn * pr.nx; c.vy -= 1.2 * vn * pr.ny; c.dmg += vn * 0.5; sparks(c.x, c.y, 6); }
      }
    }
    // insanlara çarpma: tribündeki herkes, pistteki kaçanlar, pit ekibi
    if (speed > 12 && c.z < 5) {
      for (const p of people) {
        if (p.st === 3 || p.st === 4) continue;
        if (c.side === 0 && !p.crew && p.st !== 1 && p.st !== 2 && p.st !== 5) continue;
        const dx = p.x - c.x, dy = p.y - c.y;
        if (dx * dx + dy * dy < (p.crew ? 12 : 15)) killPerson(p, c.vx * 0.85 + rand(-20, 20), c.vy * 0.85 + rand(-20, 20), 30 + speed * 0.3, c.fire && Math.random() < 0.5);
      }
    }

    // hasar: duman → sızıntı → yangın → patlama
    if (c.dmg > 70 && !c.exploded) c.leak = true;
    if (c.dmg > 130) ignite(c);
    c.smokeT -= DT;
    if (c.dmg > 45 && c.smokeT <= 0) { smokeP(c.x, c.y, c.z + 2, c.dmg > 90 || c.exploded); c.smokeT = c.exploded ? 0.12 : 0.25; }
    if (c.leak) {
      c.leakT -= DT;
      if (c.leakT <= 0 && c.z < 1) {
        c.leakT = 0.07;
        let near = null;
        for (const p of puddles) if (Math.abs(p.x - c.x) < 3 && Math.abs(p.y - c.y) < 3) { near = p; break; }
        if (near) near.r = Math.min(7, near.r + (speed < 5 ? 0.12 : 0.03));
        else puddles.push({ x: c.x + rand(-1, 1), y: c.y + rand(-1, 1), r: speed < 5 ? 1.5 : 0.8, lit: 0 });
      }
    }
    if (c.fire && !c.exploded) {
      if (Math.random() < 0.7) fireP(c.x, c.y, c.z + 1, 2);
      c.fireT -= DT * (weather === "yagmur" ? 0.8 : 1);
      for (const p of puddles) if (!p.lit && Math.abs(p.x - c.x) < p.r + 3 && Math.abs(p.y - c.y) < p.r + 3) p.lit = rand(10, 16);
      if (c.fireT <= 0) explode(c);
    }
    if (c.exploded && c.burnLeft > 0) { c.burnLeft -= DT; if (Math.random() < 0.6) fireP(c.x, c.y, 1, 3); }
    if ((c.fire && !c.exploded) || (c.exploded && c.burnLeft > 0)) dangers.push({ x: c.x, y: c.y, r: 34, t: DT * 2 });
    if (c.crashed && speed > 30 && (c.side === 1 || pr.d > WALL - 10 || pitZone)) dangers.push({ x: c.x, y: c.y, r: 36, t: DT * 2 });
    if (c.crashed && speed < 3) c.stopT += DT; else c.stopT = 0;
  }

  function collideCars() {
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      if (a.towed || b.towed || a.parked || b.parked) continue;
      if (Math.abs(a.z - b.z) > 5) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 > 49 || d2 < 1e-4) continue;
      const dist = Math.sqrt(d2), nx = dx / dist, ny = dy / dist, ov = 7 - dist;
      const am = a.pit === 2 ? 0 : 1, bm = b.pit === 2 ? 0 : 1;
      a.x -= nx * ov / 2 * am; a.y -= ny * ov / 2 * am; b.x += nx * ov / 2 * bm; b.y += ny * ov / 2 * bm;
      const vrel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vrel >= 0) continue;
      const imp = -vrel, j2 = imp * 1.3 / 2;
      a.vx -= j2 * nx; a.vy -= j2 * ny; b.vx += j2 * nx; b.vy += j2 * ny;
      if (imp > 5) sparks((a.x + b.x) / 2, (a.y + b.y) / 2, Math.min(10, imp / 4 | 0), (a.vx + b.vx) / 2, (a.vy + b.vy) / 2);
      a.dmg += imp * 0.55; b.dmg += imp * 0.55;
      if (imp > ((a.crashed || b.crashed || a.pit === 2 || b.pit === 2) ? 16 : 40)) {
        const sp = imp / 12;
        a.va += rand(-sp, sp) * 1.2; b.va += rand(-sp, sp) * 1.2;
        const fresh = !a.crashed && !b.crashed;
        if (a.pit === 2) a.pit = 0;
        if (b.pit === 2) b.pit = 0;
        crash(a, 0.5); crash(b, 0.5);
        if (fresh) news(`#${a.num} ile #${b.num} çarpıştı!`, `#${a.num} and #${b.num} collide!`);
        debris((a.x + b.x) / 2, (a.y + b.y) / 2, Math.min(8, imp / 6 | 0), Math.random() < 0.5 ? a.color : b.color, (a.vx + b.vx) / 2, (a.vy + b.vy) / 2);
        P.sound.noise(0.3, { vol: 0.16, freq: 1100, key: "crash", gap: 0.07 });
      }
      if (imp > 50 && Math.random() < 0.5) {
        const o = Math.random() < 0.5 ? a : b;
        o.vz = 40 + imp * 0.5; o.rollv = rand(8, 15) * (Math.random() < 0.5 ? -1 : 1);
      }
      if (imp > 85 && Math.random() < 0.35) ignite(Math.random() < 0.5 ? a : b);
    }
  }

  /* ---------- güncelle: insanlar ---------- */
  const GC = 2; let gW = 1, gH = 1, grid = new Uint8Array(1);
  function stepPeople() {
    // tehlikeyi gören kaçar
    for (const dg of dangers) {
      const r2 = dg.r * dg.r;
      for (const p of people) {
        if (p.st !== 0 && p.st !== 6) continue;
        const dx = p.x - dg.x, dy = p.y - dg.y;
        if (dx * dx + dy * dy < r2) panic(p, dg.x, dg.y);
      }
    }
    // kalabalık yoğunluğu (izdiham)
    gW = Math.ceil(W / GC) + 1; gH = Math.ceil(H / GC) + 1;
    if (grid.length !== gW * gH) grid = new Uint8Array(gW * gH); else grid.fill(0);
    for (const p of people) if (p.st === 1 && !p.crew) { const gi = ((p.y / GC) | 0) * gW + ((p.x / GC) | 0); if (gi >= 0 && gi < grid.length && grid[gi] < 255) grid[gi]++; }
    const dens = (x, y) => { const gi = ((y / GC) | 0) * gW + ((x / GC) | 0); return gi >= 0 && gi < grid.length ? grid[gi] : 0; };

    for (const p of people) {
      if (p.st === 3 || p.st === 4 || p.st === 7) continue;
      if (p.st === 0) {
        p.hop -= DT; if (p.hop < -0.3) p.hop = rand(1, 7);
        if (p.cheer > 0) p.cheer -= DT;
        if (p.shock > 0) p.shock -= DT;
        if (p.cover > 0) p.cover -= DT;
        if (p.crew) {
          // pit ekibi: kendi arabası pitteyse koşar
          const c = cars[p.box];
          let tx = p.hx, ty = p.hy;
          if (c && c.pit === 2) { const k = p.crewK; tx = c.x + (k - 1) * 3; ty = c.y + (k === 1 ? -3 : 3); if (Math.random() < 0.03) part({ t: "debris", x: c.x, y: c.y, vx: rand(-15, 15), vy: rand(-15, 15), z: 1, vz: rand(10, 25), life: 1.2, c: "#1a1a1a", rot: 0 }); }
          const dx = tx - p.x, dy = ty - p.y, dl = Math.hypot(dx, dy);
          if (dl > 0.4) { p.x += (dx / dl) * Math.min(dl, 45 * DT); p.y += (dy / dl) * Math.min(dl, 45 * DT); }
          continue;
        }
        if (p.walk) {
          const pr = project(p.x, p.y);
          p.x += pr.ny * p.walk * 6 * DT; p.y += -pr.nx * p.walk * 6 * DT;
          if (pr.d < FENCE + 2.5 || pr.d > OUT - 1 || Math.random() < 0.002) p.walk *= -1;
        }
        continue;
      }
      if (p.st === 6) {
        // meraklı: kaza yönüne, örgünün dibine
        const pr = project(p.x, p.y), dS = wrapS(p.gawkS + p.spread - pr.s);
        let mx = 0, my = 0;
        if (Math.abs(dS) > 2) { mx += pr.ny * Math.sign(dS); my += -pr.nx * Math.sign(dS); }
        const wantD = FENCE + 2.8 + (Math.abs(p.spread) % 3);
        mx -= pr.nx * clamp((pr.d - wantD) * 0.4, -1, 1); my -= pr.ny * clamp((pr.d - wantD) * 0.4, -1, 1);
        const ml = Math.hypot(mx, my);
        if (ml > 0.15) { p.x += (mx / ml) * p.sp * DT; p.y += (my / ml) * p.sp * DT; }
        if (p.phone && Math.random() < 0.025) flashes.push({ x: p.x + 1, y: p.y - 2, t: 0.07 });
        continue;
      }
      if (p.st === 5) {
        // düştü: üstünden geçilirse ezilir
        p.fallT -= DT;
        if (dens(p.x, p.y) >= 2) p.trample += DT;
        if (p.trample > 0.9) { killPerson(p, 0, 0, 2, false, 4); continue; }
        if (p.fallT <= 0) p.st = 1;
        continue;
      }
      if (p.st === 2) {
        p.t -= DT;
        if (p.t <= 0) { const a = rand(0, 6.28), v = rand(30, 50); p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.t = rand(0.2, 0.6); }
        if (Math.random() < 0.6) fireP(p.x, p.y, 2, 0.6);
        p.burn -= DT * (weather === "acik" ? 1 : 1.3);
        if (Math.random() < 0.01) scream();
        for (const q of people) if ((q.st === 0 || q.st === 1 || q.st === 6) && Math.abs(q.x - p.x) < 1.6 && Math.abs(q.y - p.y) < 1.6 && Math.random() < 0.02) setBurning(q);
        if (p.burn <= 0) { killPerson(p, p.vx * 0.3, p.vy * 0.3, 5, true); continue; }
      } else if (p.crew) {
        p.vx += rand(-20, 20) * DT; p.vy += rand(-20, 20) * DT;
        p.t -= DT;
        if (p.t <= 0) { p.st = 0; continue; }
      } else {
        // kaçış: tribün boyunca en yakın çıkışa, kalabalıkta yavaşlar, düşebilir
        const pr = project(p.x, p.y), dS = wrapS(p.exitS - pr.s);
        let mx = rand(-0.3, 0.3), my = rand(-0.3, 0.3);
        if (Math.abs(dS) > 2.5) { mx += pr.ny * Math.sign(dS); my += -pr.nx * Math.sign(dS); }
        const wantD = Math.abs(dS) > 2.5 ? (FENCE + OUT) / 2 + 1 : OUT + 8;
        const k = clamp((wantD - pr.d) * 0.35, -1, 1);
        mx += pr.nx * k; my += pr.ny * k;
        const ml = Math.hypot(mx, my) || 1, n = dens(p.x, p.y);
        const sp = p.sp / (1 + Math.max(0, n - 2) * 0.8);
        p.vx = (mx / ml) * sp; p.vy = (my / ml) * sp;
        if (n >= 4 && Math.random() < 0.003) {
          p.st = 5; p.fallT = rand(1.5, 3); p.trample = 0;
          news("Çıkışlarda izdiham!", "Stampede at the exits!", "stampede");
          continue;
        }
        if (Math.abs(dS) < 3.5 && pr.d > OUT - 1) { p.st = 4; continue; }
      }
      const nx = p.x + p.vx * DT, ny = p.y + p.vy * DT;
      const pr = project(nx, ny);
      if (!p.crew && pr.d < FENCE + 1 && pr.d > WALL && !fence[fenceIdx(pr.s)]) { const vn = p.vx * pr.nx + p.vy * pr.ny; p.vx -= 2 * vn * pr.nx; p.vy -= 2 * vn * pr.ny; continue; }
      p.x = nx; p.y = ny;
      for (const f of puddles) if (f.lit && Math.abs(f.x - p.x) < f.r && Math.abs(f.y - p.y) < f.r) { setBurning(p); break; }
      if (p.x < -4 || p.y < -4 || p.x > W + 4 || p.y > H + 4) p.st = 4;
    }
  }

  function stepPuddles() {
    for (const f of puddles) {
      if (!f.lit) continue;
      f.lit -= DT * (weather === "acik" ? 1 : 1.6);
      if (Math.random() < 0.35 + f.r * 0.08) fireP(f.x, f.y, 0, f.r * 0.7);
      for (const g of puddles) if (!g.lit && Math.abs(g.x - f.x) < f.r + g.r + 2 && Math.abs(g.y - f.y) < f.r + g.r + 2 && Math.random() < 0.08) g.lit = rand(9, 15);
      for (const c of cars) if (!c.exploded && !c.towed && Math.abs(c.x - f.x) < f.r + 2 && Math.abs(c.y - f.y) < f.r + 2 && c.z < 2 && (c.leak || Math.random() < 0.004)) ignite(c);
      dangers.push({ x: f.x, y: f.y, r: f.r + 22, t: DT * 2 });
      if (f.lit <= 0) { f.lit = 0; f.dead = true; for (let k = 0; k < f.r * 3; k++) stamp(f.x + rand(-f.r, f.r), f.y + rand(-f.r, f.r), "#121212", 0.5); }
    }
    puddles = puddles.filter((f) => !f.dead);
  }

  function stepParts() {
    for (const p of parts) {
      p.life -= DT;
      p.x += p.vx * DT; p.y += p.vy * DT;
      if (p.t === "confetti") { p.vx += rand(-20, 20) * DT; p.vy = Math.min(18, p.vy + 6 * DT); continue; }
      if (p.t === "foam") { p.vx *= 0.94; p.vy *= 0.94; p.z = Math.max(0, p.z - 6 * DT); if (p.life <= 0 && Math.random() < 0.3) stamp(p.x, p.y, "#e8eef5", 0.35); continue; }
      if (p.t === "fire" || p.t === "smoke") { p.z += p.vz * DT; p.vx *= 0.97; p.vy *= 0.97; if (p.t === "smoke") p.vx += wind * DT * 3; continue; }
      if (p.t === "spark") { p.vz -= 200 * DT; p.z += p.vz * DT; if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; } if (p.life <= 0) for (const f of puddles) if (!f.lit && Math.abs(f.x - p.x) < f.r + 1 && Math.abs(f.y - p.y) < f.r + 1 && Math.random() < 0.3) f.lit = rand(10, 16); continue; }
      p.vz -= 220 * DT; p.z += p.vz * DT;
      if (p.rot !== undefined) p.rot += (Math.abs(p.vx) + Math.abs(p.vy)) * 0.02;
      if (p.z <= 0) {
        p.z = 0;
        if (p.vz < -25) p.vz *= -0.3; else p.vz = 0;
        p.vx *= p.t === "blood" ? 0 : 0.86; p.vy *= p.t === "blood" ? 0 : 0.86;
        if (Math.abs(p.vx) + Math.abs(p.vy) < 3 && p.vz === 0) {
          if (p.t === "blood") { stamp(p.x, p.y, "#8c0e0e", 0.85); if (Math.random() < 0.5) stamp(p.x + rand(-1, 1), p.y + rand(-1, 1), "#6d0a0a", 0.7); }
          else if (p.t === "debris") stamp(p.x, p.y, p.c, 0.95);
          else if (p.t === "body") {
            if (!p.charred) for (let k = 0; k < 7; k++) stamp(p.x + rand(-2, 2), p.y + rand(-1.5, 1.5), "#7a0b0b", 0.8);
            stamp(p.x, p.y, p.sh); stamp(p.x + 1, p.y, p.charred ? "#2a2a2a" : p.sk);
          }
          p.life = 0;
        }
      }
    }
    parts = parts.filter((p) => p.life > 0);
  }

  /* ---------- acil durum ekipleri ---------- */
  const GATE = () => ({ x: cx - Lh * 0.15, y: cy + rr - hw - 22 });
  function clampToTrack(x, y) { const pr = project(x, y); if (pr.d > WALL - 5) { const p = pathPoint(pr.s, WALL - 6); return { x: p.x, y: p.y }; } return { x, y }; }
  function spawnUnit(type, tx, ty, extra) {
    const g = GATE(), t = clampToTrack(tx, ty);
    units.push(Object.assign({ type, x: g.x, y: g.y, a: -Math.PI / 2, v: 0, tx: t.x, ty: t.y, sx: tx, sy: ty, state: "go", t: 0 }, extra));
  }
  function fireSites() {
    const out = [];
    for (const c of cars) if (!c.towed && ((c.fire && !c.exploded) || (c.exploded && c.burnLeft > 0))) out.push({ x: c.x, y: c.y });
    for (const f of puddles) if (f.lit) out.push({ x: f.x, y: f.y });
    return out;
  }
  const unitName = (u) => (u.type === "fire" ? "İtfaiye aracı" : u.type === "amb" ? "Ambulans" : "Çekici");
  const unitNameEn = (u) => (u.type === "fire" ? "The fire truck" : u.type === "amb" ? "The ambulance" : "The tow truck");
  function keepOffStands(u) {
    const pr = project(u.x, u.y);
    if (pr.d > WALL - 4) { u.x -= pr.nx * (pr.d - (WALL - 4)); u.y -= pr.ny * (pr.d - (WALL - 4)); if (u.crashed) { const vn = u.svx * pr.nx + u.svy * pr.ny; if (vn > 0) { u.svx -= 1.4 * vn * pr.nx; u.svy -= 1.4 * vn * pr.ny; } } }
  }
  // ekip aracı ↔ araba çarpışması: ekip aracı da kaza yapabilir
  function collideUnits() {
    for (const u of units) {
      const uvx = u.crashed ? u.svx : Math.cos(u.a) * u.v, uvy = u.crashed ? u.svy : Math.sin(u.a) * u.v;
      for (const c of cars) {
        if (c.towed || c.parked || c.z > 3 || c === u.car) continue;
        const dx = c.x - u.x, dy = c.y - u.y, d2 = dx * dx + dy * dy;
        if (d2 > 64 || d2 < 1e-4) continue;
        const dist = Math.sqrt(d2), nx = dx / dist, ny = dy / dist, ov = 8 - dist;
        c.x += nx * ov * 0.7; c.y += ny * ov * 0.7; u.x -= nx * ov * 0.3; u.y -= ny * ov * 0.3;
        const vrel = (c.vx - uvx) * nx + (c.vy - uvy) * ny;
        if (vrel >= 0) continue;
        const imp = -vrel;
        c.vx += imp * 0.6 * nx; c.vy += imp * 0.6 * ny; c.dmg += imp * 0.5;
        sparks((c.x + u.x) / 2, (c.y + u.y) / 2, Math.min(12, imp / 4 | 0), c.vx, c.vy);
        if (imp > 18) {
          crash(c, 0.8);
          if (!u.crashed) {
            u.crashed = true; u.svx = uvx - imp * 0.5 * nx; u.svy = uvy - imp * 0.5 * ny; u.spin = rand(-4, 4); u.fire = 0;
            if (u.car) { u.car.towed = null; u.car.vx = u.car.vy = 0; u.car = null; }
            mark(u.x, u.y); moment(u.x, u.y);
            news(`#${c.num} ${EN() ? "" : ""}${unitName(u).toLowerCase()} ile çarpıştı!`, `#${c.num} slams into ${unitNameEn(u).toLowerCase()}!`);
            debris(u.x, u.y, 8, u.type === "fire" ? "#c81e1e" : u.type === "amb" ? "#f4f4f4" : "#ffcf2e", u.svx, u.svy);
            P.sound.noise(0.35, { vol: 0.18, freq: 1000, key: "crash", gap: 0.07 });
          }
          if (imp > 50 && !u.fire) u.fire = rand(3, 5);
        }
      }
    }
  }
  function stepUnits() {
    if (chaos && T > dispatchAt && flag !== "green") {
      unitT -= DT;
      if (unitT <= 0) {
        unitT = 1.2;
        const fires = fireSites();
        const fireUnits = units.filter((u) => u.type === "fire");
        for (const s of fires) {
          if (fireUnits.length >= 3) break;
          if (fireUnits.some((u) => Math.hypot(u.sx - s.x, u.sy - s.y) < 18)) continue;
          spawnUnit("fire", s.x, s.y); fireUnits.push(units[units.length - 1]);
          news("İtfaiye piste giriyor", "Fire crews enter the track", "fire" + fireUnits.length);
        }
        const recent = victims.filter((v) => T - v.T < 25);
        if (recent.length && !units.some((u) => u.type === "amb") && !ambSent) {
          const vx = recent.reduce((s, v) => s + v.x, 0) / recent.length, vy = recent.reduce((s, v) => s + v.y, 0) / recent.length;
          spawnUnit("amb", vx, vy); ambSent = true;
          news("Ambulans olay yerine gidiyor", "Ambulance on its way", "amb");
        }
        const tows = units.filter((u) => u.type === "tow");
        for (const c of cars) {
          if (tows.length >= 2) break;
          if (!c.crashed || c.towed || c.parked || c.side || c.stopT < 1.5 || (c.fire && !c.exploded) || c.burnLeft > 0 || c.z > 0) continue;
          if (units.some((u) => u.car === c)) continue;
          spawnUnit("tow", c.x, c.y, { car: c }); tows.push(units[units.length - 1]);
          news(`Kurtarma aracı #${c.num}'i çekiyor`, `Tow truck hooks up #${c.num}`);
        }
      }
    }
    for (const u of units) {
      u.t += DT;
      if (u.crashed) {
        u.x += u.svx * DT; u.y += u.svy * DT; u.svx *= 1 - 1.6 * DT; u.svy *= 1 - 1.6 * DT; u.a += u.spin * DT; u.spin *= 1 - 1.5 * DT;
        if (Math.random() < 0.25) smokeP(u.x, u.y, 3, u.fire > 0);
        if (u.fire > 0) { if (Math.random() < 0.7) fireP(u.x, u.y, 2, 2.5); u.fire -= DT; if (u.fire <= 0) { u.fire = -1; boom(u.x, u.y, 26, u.type === "fire" ? "#c81e1e" : u.type === "amb" ? "#f4f4f4" : "#ffcf2e"); news(`${unitName(u)} infilak etti!`, `${unitNameEn(u)} explodes!`); } }
        keepOffStands(u);
        continue;
      }
      if (u.state === "go" || u.state === "back" || u.state === "tow") {
        const dx = u.tx - u.x, dy = u.ty - u.y, dl = Math.hypot(dx, dy);
        const want = Math.atan2(dy, dx);
        u.a += clamp(wrapA(want - u.a), -3 * DT, 3 * DT);
        const vmax = u.state === "tow" ? 26 : 42;
        u.v += ((dl < 10 ? vmax * dl / 10 : vmax) - u.v) * 2 * DT;
        u.x += Math.cos(u.a) * u.v * DT; u.y += Math.sin(u.a) * u.v * DT;
        keepOffStands(u);
        if (Math.floor(u.t * 4) % 2 === 0 && Math.random() < 0.02) P.sound.beep(u.type === "fire" ? 760 : 920, 0.12, { type: "triangle", vol: 0.012, key: "siren", gap: 0.4 });
        if (u.state === "tow" && u.car) {
          const c = u.car;
          c.x = u.x - Math.cos(u.a) * 8; c.y = u.y - Math.sin(u.a) * 8; c.a += wrapA(u.a - c.a) * 3 * DT; c.vx = c.vy = 0;
        }
        if (dl < 4) {
          if (u.state === "go") {
            u.state = "work"; u.t = 0;
            if (u.type === "tow" && u.car) {
              if (u.car.burnLeft > 0 || (u.car.fire && !u.car.exploded)) { u.state = "back"; const g = GATE(); u.tx = g.x; u.ty = g.y; }
              else { u.car.towed = u; u.state = "tow"; u.tx = cx + rand(-Lh * 0.5, Lh * 0.5); u.ty = cy + rand(-14, 6); }
            }
            if (u.type === "amb") {
              for (let k = 0; k < 2; k++) people.push(person({ x: u.x, y: u.y, hx: u.x, hy: u.y, medic: true, crew: true, box: -1, sh: "#ffffff", st: 7, ang: 0, flag: null, umb: null, walk: 0, unit: u, k }));
            }
          } else if (u.state === "tow") {
            u.car.towed = null; u.car.parked = true; u.car = null;
            u.state = "back"; const g = GATE(); u.tx = g.x; u.ty = g.y;
          } else if (u.state === "back") u.gone = true;
        }
      } else if (u.state === "work") {
        if (u.type === "fire") {
          // köpük sık: yakındaki yangınları söndür
          const s = fireSites().filter((f) => Math.hypot(f.x - u.x, f.y - u.y) < 22);
          if (!s.length || u.t > 20) {
            const more = fireSites().filter((f) => !units.some((o) => o !== u && o.type === "fire" && Math.hypot(o.sx - f.x, o.sy - f.y) < 18));
            if (more.length && u.t < 30) { const t = clampToTrack(more[0].x, more[0].y); u.sx = more[0].x; u.sy = more[0].y; u.tx = t.x; u.ty = t.y; u.state = "go"; }
            else { u.state = "back"; const g = GATE(); u.tx = g.x; u.ty = g.y; }
            continue;
          }
          const tg = s[0];
          for (let k = 0; k < 3; k++) { const dx = tg.x - u.x, dy = tg.y - u.y, dl = Math.hypot(dx, dy) || 1; part({ t: "foam", x: u.x, y: u.y, z: 3, vx: (dx / dl) * rand(45, 70) + rand(-8, 8), vy: (dy / dl) * rand(45, 70) + rand(-8, 8), life: rand(0.4, 0.8) }); }
          for (const f of puddles) if (f.lit && Math.hypot(f.x - tg.x, f.y - tg.y) < 9) f.lit = Math.max(0.01, f.lit - 5 * DT);
          for (const c of cars) if (Math.hypot(c.x - tg.x, c.y - tg.y) < 9) { if (c.fire && !c.exploded) { c.fire = false; c.fireT = 0; c.leak = false; } if (c.exploded) c.burnLeft = Math.max(0, c.burnLeft - 3 * DT); }
          for (const p of people) if (p.st === 2 && Math.hypot(p.x - tg.x, p.y - tg.y) < 12) { p.st = 1; p.sp = 15; p.exitS = nearestExit(project(p.x, p.y).s); }
        } else if (u.type === "amb") {
          if (u.t > 9) { u.state = "back"; const g = GATE(); u.tx = g.x; u.ty = g.y; for (const p of people) if (p.medic && p.unit === u) p.st = 4; }
        } else { u.state = "back"; const g = GATE(); u.tx = g.x; u.ty = g.y; }
      }
    }
    units = units.filter((u) => !u.gone);
    // sağlık ekibi: yaralıların başına koşar, sonra döner
    for (const p of people) {
      if (!p.medic || p.st !== 7) continue;
      const u = p.unit;
      const v = victims[(victims.length - 1 - p.k) % victims.length] || { x: u.x, y: u.y };
      const back = u.t > 7;
      const tx = back ? u.x : v.x + (p.k ? 2 : -2), ty = back ? u.y : v.y;
      const dx = tx - p.x, dy = ty - p.y, dl = Math.hypot(dx, dy);
      if (dl > 0.5) { p.x += (dx / dl) * Math.min(dl, 30 * DT); p.y += (dy / dl) * Math.min(dl, 30 * DT); }
    }
  }

  /* ---------- yarış akışı: tempo, bayraklar, sıralama, finiş, seyirci ---------- */
  function cheerAll(t) { for (const p of people) if (p.st === 0 && !p.crew) p.cheer = Math.max(p.cheer, t * rand(0.7, 1)); }
  function flashBurst(n) { for (let k = 0; k < n; k++) { const p = people[(Math.random() * people.length) | 0]; if (p && (p.st === 0 || p.st === 6) && !p.crew) flashes.push({ x: p.x, y: p.y - 1, t: rand(0.05, 0.12) + k * 0.01 }); } }
  function stepRace() {
    if (pace && pace.gone < 5) {
      pace.s += pace.v * DT;
      const pull = pace.s - (4 * Lh + Math.PI * rr + Math.PI * rr * 0.35);
      if (pull > 0) { pace.lane = Math.max(-17, -pull * 0.35); pace.v = Math.max(40, pace.v - 20 * DT); }
      const p = pathPoint(pace.s, pace.lane);
      pace.x = p.x; pace.y = p.y; pace.a = Math.atan2(p.ty, p.tx);
      if (phase !== "pace") pace.gone += DT;
    }
    order = cars.slice().sort((a, b) => (a.out !== b.out ? (a.out ? 1 : -1) : b.prog - a.prog));
    const lead = order[0];
    if (phase === "pace" && lead.prog > -16) {
      phase = "green"; greenT = T; bannerT = 2.2; cheerAll(1.6); flashBurst(60);
      P.sound.tune([523, 659, 784, 1047], 0.09, { type: "square", vol: 0.03 });
      news("Yeşil bayrak! Yarış başladı", "Green flag! The race is on");
    }
    if (phase === "green" && flag === "green" && leader && lead !== leader && !lead.out) { flashBurst(12); news(`#${lead.num} liderliğe yükseldi`, `#${lead.num} takes the lead`); }
    const lapNow = Math.floor(lead.prog / PL) + 1;
    if (phase === "green" && lapNow === LAPS) news("Son tur!", "Final lap!", "final");
    if (phase === "green" && !lastLapDone && !lead.out && lead.prog > LAPS * PL - (Math.PI * rr * 0.55 + Lh * 0.2)) lastLapDisaster(lead);
    leader = lead;
    if (phase === "green" && !lead.out && lead.prog >= LAPS * PL && flag !== "red") {
      phase = "finish"; finishT = T; winner = lead; bannerT = 6; cheerAll(3.5); flashBurst(80);
      for (let k = 0; k < 160; k++) part({ t: "confetti", x: rand(0, W), y: rand(-20, H * 0.3), vx: rand(-8, 8), vy: rand(6, 16), life: rand(3, 6), c: pick(SHIRT) });
      P.sound.tune([784, 988, 1175, 1568, 1175, 1568], 0.1, { type: "square", vol: 0.03 });
      news(`#${lead.num} enkazın arasından kazandı!`, `#${lead.num} wins through the wreckage!`);
    }
    // bayraklar: sarı → (temizlenince) yeşil, büyük felakette kırmızı
    const outN = cars.filter((c) => c.out).length, running = cars.length - outN;
    if (flag !== "red" && phase !== "pace" && (cars.some((c) => c.exploded) || outN >= 6 || deaths >= 18 || (phase === "green" && running <= 3))) {
      flag = "red"; redT = T; news("Kırmızı bayrak! Yarış durduruldu", "Red flag! The race is stopped");
    }
    if (flag === "yellow" && phase === "green" && T - lastEvent > 9 && !fireSites().length && !units.some((u) => !u.crashed && u.state !== "back") &&
        cars.every((c) => !c.crashed || c.parked || c.side === 1 || c.stopT === 0)) {
      flag = "green"; chaos = false; bannerT = 2.2; autoAt = T - greenT + rand(20, 55);
      for (const p of people) if (!p.crew) { if (p.st === 6) p.st = 0; p.standAt = Infinity; p.cover = 0; p.shock = 0; }
      news("Pist temizlendi, yeşil bayrak!", "Track is clear, back to green!");
    }
    if (phase === "finish" && !resetting && T - finishT > 9) resetting = true;
    if (flag === "red" && !resetting && ((T - lastEvent > 12 && T - redT > 18) || T - redT > 60)) resetting = true;
    if (!resetting && T - raceT0 > 300) resetting = true;
    if (bannerT > 0) bannerT -= DT;
    // yağmur yarışın ortasında başlayabilir
    if (rainStartAt && phase === "green" && T - greenT > rainStartAt) {
      rainStartAt = 0; setWeather("yagmur"); makeBase();
      news("Yağmur başladı! Pist kayganlaşıyor", "Rain starts! The track is getting slick");
    }
    // seyirci: meksika dalgası, geçen arabaya coşku, flaşlar
    if (flag === "green" && phase !== "pace") {
      waveT -= DT;
      if (waveT <= 0 && !wave) { wave = { a: rand(-3.14, 3.14), t: 0 }; waveT = rand(16, 26); }
    }
    if (wave) {
      wave.a = wrapA(wave.a - 1.5 * DT); wave.t += DT;
      for (const p of people) if (p.st === 0 && !p.crew && Math.abs(wrapA(p.ang - wave.a)) < 0.15) p.cheer = Math.max(p.cheer, 0.3);
      if (wave.t > 6 || flag !== "green") wave = null;
    }
    if (!chaos) {
      for (const c of cars) {
        if (c.out || c.side || c.pit === 2) continue;
        for (const p of people) {
          if (p.st !== 0 || p.crew || p.cheer > 0.1) continue;
          const dx = p.x - c.x, dy = p.y - c.y;
          if (dx * dx + dy * dy < 300 && Math.random() < 0.08) p.cheer = rand(0.3, 0.6);
        }
      }
      if (Math.random() < 0.5) flashBurst(1);
    }
    flashes = flashes.filter((f) => (f.t -= DT) > 0);
  }
  function lastLapDisaster(lead) {
    lastLapDone = true;
    const second = order.find((c) => c !== lead && !c.out);
    const pr = project(lead.x, lead.y);
    lead.vx = lead.vx * 1.05 + pr.nx * 55; lead.vy = lead.vy * 1.05 + pr.ny * 55;
    lead.vz = 55; lead.rollv = rand(10, 15); lead.leak = true; lead.dmg += 70;
    crash(lead, 1.3);
    if (second) { second.vx -= pr.nx * 25; second.vy -= pr.ny * 25; second.dmg += 30; crash(second, 1); }
    sparks(lead.x, lead.y, 16, lead.vx, lead.vy);
    for (const c of cars) if (!c.out) c.vmax += 8;
    news(`Son virajda #${lead.num} ile #${second ? second.num : "?"} birbirine girdi!`, `Last corner: #${lead.num} and #${second ? second.num : "?"} tangle!`);
    P.sound.beep(1800, 0.3, { slide: 900, type: "sawtooth", vol: 0.03 });
    P.sound.noise(0.35, { vol: 0.18, freq: 1100, key: "crash", gap: 0.07 });
  }
  function autoDisaster() {
    let best = null;
    for (const c of cars) if (!c.crashed && c.pit !== 2 && inCorner(c.s) && (!best || c.vmax > best.vmax)) best = c;
    if (!best) best = cars.find((c) => !c.crashed && c.pit !== 2);
    if (!best) return;
    const pr = project(best.x, best.y);
    best.vx = best.vx * 1.1 + pr.nx * 70; best.vy = best.vy * 1.1 + pr.ny * 70;
    best.vz = 70; best.rollv = rand(9, 14); best.leak = true; best.dmg += 60;
    crash(best, 1.2);
    news(`#${best.num} kontrolü kaybetti!`, `#${best.num} loses control!`);
    P.sound.beep(1800, 0.3, { slide: 900, type: "sawtooth", vol: 0.03 });
  }

  function update() {
    T += DT;
    wind = Math.sin(T * 0.3) * 4;
    dangers = dangers.filter((d) => (d.t -= DT) > 0);
    for (const c of cars) stepCar(c);
    collideCars();
    stepPuddles();
    stepPeople();
    stepUnits();
    collideUnits();
    stepParts();
    for (const b of booms) b.t += DT;
    booms = booms.filter((b) => b.t < 0.6);
    shake *= 0.9; flash *= 0.9; hintT += DT;
    stepRace();
    stepTicker();
    for (const dp of drops) {
      if (weather === "yagmur") { dp.x -= 30 * dp.v * DT; dp.y += 220 * dp.v * DT; }
      else { dp.x += (Math.sin(T + dp.v * 9) * 8 + wind * 2) * DT; dp.y += 18 * dp.v * DT; }
      if (dp.y > H) { dp.y = -2; dp.x = rand(0, W + 20); }
      if (dp.x < -2) dp.x += W + 4;
    }
    if (phase === "green" && flag === "green" && !chaos && T - greenT > autoAt) autoDisaster();
    if (resetting) { fade += DT; if (fade >= 1) { resetRace(); resetting = false; } }
    else if (fade > 0) fade = Math.max(0, fade - DT * 1.5);
    recordFrame();
  }

  /* ---------- çiz ---------- */
  function drawCar(c) {
    const sx = c.x, sy = c.y - c.z * 0.7;
    if (c.z > 0.5) { ctx.globalAlpha = 0.35; ctx.fillStyle = "#000"; ctx.fillRect(Math.round(c.x - 3), Math.round(c.y - 1), 6, 3); ctx.globalAlpha = 1; }
    ctx.save();
    ctx.translate(sx, sy); ctx.rotate(c.a);
    const s = 1 + c.z / 60; ctx.scale(s, s);
    const flip = Math.cos(c.roll) < 0;
    const k = Math.max(0.35, 1 - c.dmg / 260);
    ctx.fillStyle = c.exploded ? (Math.random() < 0.2 ? "#4a2a14" : "#1e1e1e") : flip ? "#2b2d31" : rgb(hex(c.color), k);
    ctx.fillRect(-4, -2, 8, 4);
    if (!flip && !c.exploded) {
      ctx.fillStyle = "#1c2633"; ctx.fillRect(0.5, -1.5, 1.5, 3); ctx.fillRect(-3, -1.5, 1, 3);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(-1.5, -0.5, 1, 1);
    } else if (flip) { ctx.fillStyle = "#111"; ctx.fillRect(-3.5, -2, 1, 4); ctx.fillRect(2.5, -2, 1, 4); }
    ctx.restore();
  }
  function drawUnit(u) {
    ctx.save(); ctx.translate(u.x, u.y); ctx.rotate(u.a);
    const blink = u.crashed ? 0 : Math.floor(T * 6) % 2;
    if (u.fire === -1) { ctx.fillStyle = "#1e1e1e"; ctx.fillRect(-5, -2, 10, 4); ctx.restore(); return; }
    if (u.type === "fire") { ctx.fillStyle = "#c81e1e"; ctx.fillRect(-5, -2, 10, 4); ctx.fillStyle = "#e8e8e8"; ctx.fillRect(-4, -0.5, 6, 1); ctx.fillStyle = blink ? "#3f8ef0" : "#ff4d4d"; ctx.fillRect(2, -2, 1, 4); }
    else if (u.type === "amb") { ctx.fillStyle = "#f4f4f4"; ctx.fillRect(-4, -2, 8, 4); ctx.fillStyle = "#e8483a"; ctx.fillRect(-2, -0.5, 2, 1); ctx.fillRect(-1.5, -1, 1, 2); ctx.fillStyle = blink ? "#3f8ef0" : "#ff4d4d"; ctx.fillRect(1.5, -2, 1, 4); }
    else { ctx.fillStyle = "#ffcf2e"; ctx.fillRect(-4, -2, 8, 4); ctx.fillStyle = "#333"; ctx.fillRect(-4.5, -0.5, 1.5, 1); ctx.fillStyle = blink ? "#ff8a1f" : "#ffe66a"; ctx.fillRect(1, -2, 1, 4); }
    ctx.restore();
  }
  function drawPeople() {
    for (const p of people) {
      if (p.st === 3 || p.st === 4) continue;
      const x = Math.round(p.x), y0 = Math.round(p.y);
      if (p.st === 5) { ctx.fillStyle = p.sh; ctx.fillRect(x, y0, 1, 1); ctx.fillStyle = p.sk; ctx.fillRect(x + 1, y0, 1, 1); continue; }
      const idle = p.st === 0 || p.st === 6;
      const ch = p.st === 0 && p.cheer > 0;
      const standing = idle && !p.crew && T > p.standAt;
      const up = idle && p.shock <= 0 && (ch ? Math.sin(T * 18 + p.ang * 7) > 0 : !standing && p.hop < 0) ? 1 : standing ? 1 : 0;
      const y = y0 - up;
      if (standing) { ctx.fillStyle = "#2a2d35"; ctx.fillRect(x, y0, 1, 1); }
      ctx.fillStyle = p.st === 2 ? (Math.random() < 0.5 ? "#ff8a1f" : "#ffd23f") : p.sh;
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = p.st === 2 ? "#3a1a0a" : p.sk;
      ctx.fillRect(x, y - 1, 1, 1);
      if (ch) { ctx.fillRect(x - 1, y - 2, 1, 1); ctx.fillRect(x + 1, y - 2, 1, 1); }
      else if (idle && p.cover > 0) { ctx.fillRect(x - 1, y - 1, 1, 1); ctx.fillRect(x + 1, y - 1, 1, 1); }
      if (p.st === 6 && p.phone) { ctx.fillStyle = Math.floor(T * 3 + p.spread) % 2 ? "#cfe8ff" : "#ffffff"; ctx.fillRect(x + 1, y - 2, 1, 1); }
      if (idle && p.flag && p.shock <= 0 && !chaos) { ctx.fillStyle = p.flag; ctx.fillRect(x + 1, y - 2 - ((T * 5 + p.ang * 3) & 1), 1, 1); }
      if (weather === "yagmur" && p.umb && idle) { ctx.fillStyle = p.umb; ctx.fillRect(x - 1, y - 2, 3, 1); }
    }
  }
  function drawPartsLow() {
    for (const p of parts) {
      const x = Math.round(p.x), y = Math.round(p.y - p.z * 0.7);
      if (p.t === "spark") { ctx.fillStyle = Math.random() < 0.5 ? "#fff6b0" : "#ffcf3f"; ctx.fillRect(x, y, 1, 1); }
      else if (p.t === "fire") {
        const k = p.life / p.max;
        ctx.fillStyle = k > 0.7 ? "#fff1a0" : k > 0.45 ? "#ffb02e" : k > 0.25 ? "#e8481f" : "#5a1e0e";
        ctx.fillRect(x, y, 1, 1);
        if (k > 0.6) ctx.fillRect(x, y - 1, 1, 1);
      } else if (p.t === "smoke") {
        const k = p.life / p.max, sz = Math.round(1 + (1 - k) * 3);
        ctx.globalAlpha = 0.35 * k; ctx.fillStyle = p.dark ? "#1a1a1a" : "#8a8f99";
        ctx.fillRect(x - (sz >> 1), y - (sz >> 1), sz, sz); ctx.globalAlpha = 1;
      } else if (p.t === "foam") { ctx.globalAlpha = 0.85; ctx.fillStyle = Math.random() < 0.5 ? "#ffffff" : "#d8ecff"; ctx.fillRect(x, y, 1, 1); ctx.globalAlpha = 1; }
      else if (p.t === "debris") { ctx.fillStyle = p.c; ctx.fillRect(x, y, 1, 1); }
      else if (p.t === "blood") { ctx.fillStyle = "#b01414"; ctx.fillRect(x, y, 1, 1); }
      else if (p.t === "confetti") { ctx.fillStyle = p.c; ctx.fillRect(x, y, 1, 1); }
      else if (p.t === "body") { ctx.fillStyle = p.sh; ctx.fillRect(x, y, 1, 1); ctx.fillStyle = p.charred ? "#2a2a2a" : p.sk; ctx.fillRect(x + (p.z > 1 ? 0 : 1), y - (p.z > 1 ? 1 : 0), 1, 1); }
    }
  }
  function draw() {
    ctx.save();
    ctx.translate(Math.round(rand(-shake, shake)), Math.round(rand(-shake, shake)));
    ctx.drawImage(base, 0, 0);
    ctx.drawImage(decal, 0, 0);
    ctx.fillStyle = "#a9b1bc";
    for (let k = 0; k < fence.length; k++) { if (fence[k]) continue; const p = pathPoint(k * 3 + 1.5, FENCE); ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
    for (const f of puddles) {
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = f.lit ? (Math.random() < 0.5 ? "#ff8a1f" : "#ffcf3f") : "#15131c";
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.7, 0, 0, 6.29); ctx.fill();
      if (!f.lit && f.r > 2) { ctx.fillStyle = "#4a3d6e"; ctx.fillRect(Math.round(f.x), Math.round(f.y - 1), 1, 1); }
    }
    ctx.globalAlpha = 1;
    drawPeople();
    for (const f of flashes) {
      ctx.globalAlpha = 0.35; ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(f.x) - 1, Math.round(f.y) - 1, 3, 3);
      ctx.globalAlpha = 1; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
    }
    if (pace && pace.gone < 5) {
      ctx.save(); ctx.translate(pace.x, pace.y); ctx.rotate(pace.a);
      ctx.globalAlpha = pace.gone ? 1 - pace.gone / 5 : 1;
      ctx.fillStyle = "#f4f4f4"; ctx.fillRect(-4, -2, 8, 4);
      ctx.fillStyle = "#1c2633"; ctx.fillRect(0.5, -1.5, 1.5, 3);
      ctx.fillStyle = Math.floor(T * 6) % 2 ? "#ffb02e" : "#ffe66a"; ctx.fillRect(-1.5, -2, 1, 4);
      ctx.restore(); ctx.globalAlpha = 1;
    }
    const zs = cars.slice().sort((a, b) => a.z - b.z);
    for (const c of zs) drawCar(c);
    for (const u of units) drawUnit(u);
    drawPartsLow();
    for (const b of booms) {
      const k = b.t / 0.6;
      ctx.globalAlpha = (1 - k) * 0.8; ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.R * k, 0, 6.29); ctx.stroke();
      ctx.globalAlpha = (1 - k) * 0.5; ctx.fillStyle = "#ffcf6a";
      ctx.beginPath(); ctx.arc(b.x, b.y, b.R * 0.35 * (1 - k * 0.5), 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // hava
    if (weather === "yagmur") {
      ctx.fillStyle = "rgba(170,195,230,0.55)";
      for (const dp of drops) { ctx.fillRect(Math.round(dp.x), Math.round(dp.y), 1, 1); ctx.fillRect(Math.round(dp.x + 0.5), Math.round(dp.y - 2), 1, 1); }
      ctx.fillStyle = "rgba(20,30,50,0.16)"; ctx.fillRect(0, 0, W, H);
    } else if (weather === "kar") {
      ctx.fillStyle = "#ffffff";
      for (const dp of drops) ctx.fillRect(Math.round(dp.x), Math.round(dp.y), 1, 1);
      ctx.fillStyle = "rgba(210,220,240,0.07)"; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    if (flash > 0.02) { ctx.globalAlpha = flash; ctx.fillStyle = "#fff3d0"; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    drawTower();
    if (flag === "yellow" && phase !== "finish" && Math.floor(T * 2) % 2 === 0) P.text(ctx, L.t("yellow"), 6, 6, { size: 8, color: "#ffd23f" });
    if (flag === "red" && Math.floor(T * 2) % 2 === 0) P.text(ctx, L.t("red"), 6, 6, { size: 8, color: "#ff4d4d" });
    if (phase === "pace" && !chaos) P.text(ctx, L.t("pace"), W / 2, 4, { size: 8, align: "center", color: "#ffe66a" });
    if (phase === "green" && flag === "green" && bannerT > 0) P.text(ctx, L.t("green"), W / 2, 4, { size: 8, align: "center", color: "#5dff7a" });
    if (phase === "finish" && winner) {
      P.text(ctx, L.t("checkered"), W / 2, 4, { size: 8, align: "center", color: "#ffffff" });
      P.text(ctx, "#" + winner.num + " " + L.t("won"), W / 2, 15, { size: 8, align: "center", color: "#ffd23f" });
    }
    if (!chaos && hintT < 9) {
      ctx.globalAlpha = hintT < 7 ? 1 : (9 - hintT) / 2;
      P.text(ctx, L.t("hint"), W / 2, H / 2 + 8, { size: 8, align: "center", color: "#ffffff" });
      P.text(ctx, L.t("mute"), W / 2, H / 2 + 20, { size: 8, align: "center", color: "#c9ccd3" });
      ctx.globalAlpha = 1;
    }
    drawTicker();
    if (fade > 0) { ctx.globalAlpha = clamp(fade, 0, 1); ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }
  function drawTicker() {
    const y = H - 10;
    ctx.globalAlpha = 0.78; ctx.fillStyle = "#07090c"; ctx.fillRect(0, y, W, 10); ctx.globalAlpha = 1;
    ctx.save(); ctx.beginPath(); ctx.rect(12, y, W - 12, 10); ctx.clip();
    if (tick) P.text(ctx, tick.txt, tick.x, y + 1, { size: 8, color: "#ffffff", shadow: false });
    ctx.restore();
    ctx.fillStyle = "#c8281e"; ctx.fillRect(0, y, 11, 10);
    ctx.fillStyle = Math.floor(T * 2) % 2 ? "#ffffff" : "#ffb3b3"; ctx.fillRect(4, y + 4, 3, 3);
  }

  // küçük 3x5 piksel yazı (sıralama kulesi için)
  const F3 = {
    0: "111101101101111", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111", 4: "101101111001001",
    5: "111100111001111", 6: "111100111101111", 7: "111001010010010", 8: "111101111101111", 9: "111101111001111",
    T: "111010010010010", U: "101101101101111", R: "110101110101101", L: "100100100100111", A: "010101111101101",
    P: "110101110100100", "/": "001001010100100", X: "101101010101101", " ": "000000000000000",
  };
  function t3(str, x, y, col) {
    ctx.fillStyle = col;
    for (const ch of String(str)) {
      const g = F3[ch];
      if (g) for (let i = 0; i < 15; i++) if (g[i] === "1") ctx.fillRect(x + (i % 3), y + ((i / 3) | 0), 1, 1);
      x += 4;
    }
  }
  function drawTower() {
    const x0 = Math.round(cx - Lh - 22), y0 = Math.round(Math.max(cy - rr + hw + 6, Math.min(cy - 44, cy + rr - hw - 21 - (8 + order.length * 6))));
    ctx.globalAlpha = 0.55; ctx.fillStyle = "#0b0d10"; ctx.fillRect(x0 - 2, y0 - 2, 31, 8 + order.length * 6 + 3); ctx.globalAlpha = 1;
    const lap = clamp(Math.floor((order[0] ? order[0].prog : 0) / PL) + 1, 1, LAPS);
    t3((EN() ? "LAP " : "TUR ") + (phase === "pace" ? 0 : lap) + "/" + LAPS, x0, y0, "#ffd23f");
    order.forEach((c, k) => {
      const y = y0 + 8 + k * 6;
      const col = c.out ? "#6b6f78" : k === 0 ? "#ffd23f" : "#e6e8ec";
      t3(String(k + 1).padStart(2, " "), x0, y, col);
      ctx.fillStyle = c.out ? "#3a3d44" : c.color; ctx.fillRect(x0 + 9, y, 3, 5);
      t3(c.out ? "X" : String(c.num).padStart(2, " "), x0 + 14, y, col);
      if (c.pit >= 1 && c.pit <= 3 && !c.out) t3("P", x0 + 24, y, "#6fd3ff");
    });
  }

  /* =========================================================
     AĞIR ÇEKİM TEKRAR
     Son 12 saniye kaydedilir (saniyede 30 kare). Tekrarda kamera kazaya
     yakınlaşır, sahne yüksek çözünürlükte, ayrıntılı çizilir.
     ========================================================= */
  const REC_FPS = 30, REC_MAX = 12 * REC_FPS;
  const PT = { spark: 0, fire: 1, smoke: 2, debris: 3, blood: 4, body: 5, confetti: 6, foam: 7 };
  let rec = [], decSnaps = [], recTick = 0, autoReplayDone = false;
  function recordFrame() {
    if (++recTick % 2) return;
    const n = Math.min(parts.length, 900);
    const pa = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const p = parts[i], o = i * 6;
      pa[o] = p.x; pa[o + 1] = p.y; pa[o + 2] = p.z; pa[o + 3] = PT[p.t];
      pa[o + 4] = p.t === "fire" || p.t === "smoke" ? p.life / p.max : p.t === "debris" || p.t === "confetti" ? hex(p.c) : p.t === "body" ? hex(p.sh) : p.life;
      pa[o + 5] = p.t === "smoke" ? (p.dark ? 1 : 0) : p.t === "body" ? (p.charred ? 1 : 0) : p.rot || 0;
    }
    const pn = people.length, ppl = new Int16Array(pn * 2), pst = new Uint8Array(pn);
    for (let i = 0; i < pn; i++) { const p = people[i]; ppl[i * 2] = p.x * 8; ppl[i * 2 + 1] = p.y * 8; pst[i] = p.st | ((p.st === 0 && p.cheer > 0) ? 16 : 0) | (p.cover > 0 ? 32 : 0) | (T > p.standAt ? 64 : 0); }
    rec.push({
      T, weather, flag, fence: fence.slice(),
      cars: cars.map((c) => [c.x, c.y, c.a, c.z, c.roll, c.dmg, c.exploded ? 1 : 0, (c.fire && !c.exploded) || c.burnLeft > 0 ? 1 : 0, c.out && !c.parked && !c.towed && T - c.outT < 8 ? 1 : 0]),
      units: units.map((u) => [u.type === "fire" ? 0 : u.type === "amb" ? 1 : 2, u.x, u.y, u.a, u.crashed ? (u.fire === -1 ? 2 : 1) : 0]),
      pace: pace && pace.gone < 5 ? [pace.x, pace.y, pace.a] : null,
      puddles: puddles.map((f) => [f.x, f.y, f.r, f.lit ? 1 : 0]),
      parts: pa, ppl, pst, pn,
    });
    if (rec.length > REC_MAX) rec.shift();
    if (recTick % 30 === 0) {
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      cv.getContext("2d").drawImage(decal, 0, 0);
      decSnaps.push({ T, cv });
      while (decSnaps.length > 2 && rec.length && decSnaps[1].T < rec[0].T) decSnaps.shift();
    }
    if (moments.length) replayBtn.hidden = false;
    // kazadan birkaç saniye sonra tekrarı bir kez kendiliğinden göster
    if (!autoReplayDone && moments.length && T - moments[0].T > 5 && !RP.open) { autoReplayDone = true; openReplay(moments[0], true); }
  }

  const RP = { open: false, i: 0, playing: true, speed: 0.25, zoom: 1, auto: false, cam: null, endI: 0 };
  const rpEl = $("replay"), rc = $("rc"), rcx = rc.getContext("2d"), rpSlider = $("rpSlider"), rpTime = $("rpTime"), rpTag = $("rpTag");
  function openReplay(m, auto) {
    if (!rec.length) return;
    RP.open = true; RP.auto = !!auto; RP.playing = true; RP.cam = null;
    let i0 = rec.findIndex((f) => f.T >= m.T - 1.5);
    if (i0 < 0) i0 = 0;
    RP.i = i0; RP.endI = auto ? Math.min(rec.length - 1, i0 + REC_FPS * 5) : rec.length - 1;
    if (auto) { RP.speed = 0.35; $("rpSpeed").textContent = "0.35x"; }
    RP.focus = { x: m.x, y: m.y }; CAM.ready = false; cmap = null;
    rpSlider.max = String(rec.length - 1);
    rpTag.textContent = L.t("tag");
    rpEl.hidden = false;
    $("rpPlay").textContent = "||";
    sizeReplay();
  }
  function closeReplay() { RP.open = false; rpEl.hidden = true; last = 0; }
  function sizeReplay() {
    const r = rc.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    rc.width = Math.max(1, Math.round(r.width * dpr)); rc.height = Math.max(1, Math.round(r.height * dpr));
  }
  addEventListener("resize", () => { if (RP.open) sizeReplay(); });
  $("rpClose").addEventListener("click", closeReplay);
  $("rpPlay").addEventListener("click", () => { RP.auto = false; RP.playing = !RP.playing; if (RP.playing && RP.i >= rec.length - 1) RP.i = 0; $("rpPlay").textContent = RP.playing ? "||" : ">"; });
  $("rpBack").addEventListener("click", () => { RP.auto = false; RP.i = Math.max(0, RP.i - REC_FPS); });
  $("rpFwd").addEventListener("click", () => { RP.auto = false; RP.i = Math.min(rec.length - 1, RP.i + REC_FPS); });
  $("rpSpeed").addEventListener("click", (e) => { RP.speed = RP.speed === 0.25 ? 0.5 : RP.speed === 0.5 ? 1 : RP.speed === 1 ? 0.1 : 0.25; e.target.textContent = RP.speed + "x"; });
  $("rpZoom").addEventListener("click", () => { RP.zoom = RP.zoom === 1 ? 1.8 : RP.zoom === 1.8 ? 0.6 : 1; });
  rpSlider.addEventListener("input", () => { RP.auto = false; RP.playing = false; $("rpPlay").textContent = ">"; RP.i = +rpSlider.value; });
  replayBtn.addEventListener("click", () => { if (moments.length) openReplay(moments[moments.length - 1], false); });
  // tekrarda sürükleyerek ileri/geri sar
  let drag = null;
  rc.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, i: RP.i }; RP.auto = false; RP.playing = false; $("rpPlay").textContent = ">"; rc.setPointerCapture(e.pointerId); });
  rc.addEventListener("pointermove", (e) => { if (drag) RP.i = clamp(drag.i + (e.clientX - drag.x) * 0.25, 0, rec.length - 1); });
  rc.addEventListener("pointerup", () => { drag = null; });

  /* ---------- 3B piksel tekrar (voxel) ----------
     Kamera iç sahada, çimenin üstünde durur ve kazaya bakar. Zemin pistin
     piksel haritasıdır (renk) + bir yükseklik haritası (tribün basamakları,
     duvar). Her ekran sütunu için yakından uzağa ışın yürütülür (Comanche
     usulü); arabalar, insanlar ve parçacıklar küçük küpler (voxel) olarak
     derinlik tamponuyla çizilir. Hepsi düşük çözünürlükte, sonra büyütülür. */
  const PK = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const PKH = (h) => PK((h >> 16) & 255, (h >> 8) & 255, h & 255);
  const unpk = (c) => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
  const mixPk = (c, d, t) => { const a = unpk(c), b = unpk(d); return PK(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); };
  const shadePk = (c, k) => { const a = unpk(c); return PK(Math.min(255, a[0] * k), Math.min(255, a[1] * k), Math.min(255, a[2] * k)); };
  const hexCache = new Map();
  const PH = (s) => { let v = hexCache.get(s); if (v === undefined) { v = PKH(hex(s)); hexCache.set(s, v); } return v; };

  let RW = 320, RH = 180, rimg = null, rbuf = null, zbuf = null;
  const rlow = document.createElement("canvas"), rlx = rlow.getContext("2d");
  let hmap = null, hmapKey = "", cmap = null, cmapSnap = null;
  const standTop = () => 1.2 + (OUT - FENCE - 1) * 0.52;
  function groundH(x, y) { const ix = x | 0, iy = y | 0; return ix >= 0 && iy >= 0 && ix < W && iy < H ? hmap[iy * W + ix] : 0; }
  function buildHeight() {
    const key = W + "x" + H;
    if (hmapKey === key) return;
    hmapKey = key; hmap = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const { d, s } = project(x + 0.5, y + 0.5), b = sBot(s);
      let h = 0;
      let exit = false;
      for (const e of EXITS) if (Math.abs(wrapS(s - e)) < 3) exit = true;
      if (d > OUT + 1.5) h = 0;
      else if (exit && d > OUT - 6) h = 0.4;
      else if (d > OUT) h = standTop() + 1.4;
      else if (d > FENCE + 1) h = 1.2 + Math.floor((d - FENCE - 1) / 2) * 1.04;
      else if (d > WALL + 1) h = 0.3;
      else if (d > WALL - 0.5) h = 1.3;
      else if (b > pitS0 && b < pitS1 && d < -hw - 3.6 && d > -hw - 5) h = 0.9;
      hmap[y * W + x] = h;
    }
  }
  function buildColor(snap) {
    if (cmap && cmapSnap === snap) return;
    const t = document.createElement("canvas"); t.width = W; t.height = H;
    const g = t.getContext("2d"); g.drawImage(base, 0, 0); if (snap) g.drawImage(snap.cv, 0, 0);
    cmap = new Uint32Array(g.getImageData(0, 0, W, H).data.buffer.slice(0));
    cmapSnap = snap;
  }
  // kamera durumu
  const CAM = { x: 0, y: 0, yaw: 0, h: 4, ready: false };
  let cfx = 1, cfy = 0, crx = 0, cry = 1, FOC = 200, HZ = 70;
  function splat(wx, wy, wz, size, col, mode = 0, alpha = 1) {
    const dx = wx - CAM.x, dy = wy - CAM.y, depth = dx * cfx + dy * cfy;
    if (depth < 0.6) return;
    const lat = dx * crx + dy * cry, k = FOC / depth;
    const sx = RW / 2 + lat * k, sy = HZ + (CAM.h - wz) * k;
    const s = Math.max(1, size * k);
    let x0 = Math.round(sx - s / 2), y0 = Math.round(sy - s / 2), x1 = Math.round(sx + s / 2), y1 = Math.round(sy + s / 2);
    if (x1 === x0) x1++; if (y1 === y0) y1++;
    if (x1 <= 0 || y1 <= 0 || x0 >= RW || y0 >= RH) return;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(RW, x1); y1 = Math.min(RH, y1);
    for (let y = y0; y < y1; y++) {
      let i = y * RW + x0;
      for (let x = x0; x < x1; x++, i++) {
        if (zbuf[i] <= depth) continue;
        if (mode === 0) { rbuf[i] = col; zbuf[i] = depth; }
        else if (mode === 1) rbuf[i] = mixPk(rbuf[i], col, alpha);
        else { const a = unpk(rbuf[i]), b = unpk(col); rbuf[i] = PK(Math.min(255, a[0] + b[0] * alpha), Math.min(255, a[1] + b[1] * alpha), Math.min(255, a[2] + b[2] * alpha)); }
      }
    }
  }
  // araba modeli: 8 uzun × 4 geniş × 3 kat küp
  const CAR_VOX = (() => {
    const v = [];
    for (let x = -3.5; x <= 3.5; x++) for (let y = -1.5; y <= 1.5; y++) {
      const wheel = (Math.abs(x) === 2.5) && Math.abs(y) === 1.5;
      v.push([x, y, 0.5, wheel ? "wheel" : "low"]);
      v.push([x, y, 1.5, x === 3.5 && Math.abs(y) === 1.5 ? "light" : x === -3.5 ? "spoiler" : "body"]);
    }
    for (let x = -1.5; x <= 1.5; x++) for (let y = -1.5; y <= 1.5; y++) v.push([x, y, 2.4, x === 1.5 || x === -1.5 ? "glass" : Math.abs(y) === 0.5 ? "num" : "roof"]);
    return v;
  })();
  const UNIT_VOX = [0, 1, 2].map((type) => {
    const v = [], L2 = type === 0 ? 5 : 4;
    for (let x = -L2 + 0.5; x <= L2 - 0.5; x++) for (let y = -1.5; y <= 1.5; y++) {
      v.push([x, y, 0.5, Math.abs(x) === L2 - 1.5 && Math.abs(y) === 1.5 ? "wheel" : "low"]);
      v.push([x, y, 1.5, x === L2 - 0.5 ? "glass" : "body"]);
      if (type !== 2 || x < 0) v.push([x, y, 2.5, x === L2 - 0.5 ? "glass" : Math.abs(y) === 0.5 && x === L2 - 1.5 ? "lightbar" : type === 1 && Math.abs(x) < 1 && Math.abs(y) === 0.5 ? "cross" : type === 0 && Math.abs(y) === 0.5 ? "ladder" : "roof"]);
    }
    return v;
  });
  function drawVoxModel(model, x, y, z, a, roll, colorOf) {
    const ca = Math.cos(a), sa = Math.sin(a), cr = Math.cos(roll), sr = Math.sin(roll);
    const gz = groundH(x, y);
    for (const [lx, ly, lz, role] of model) {
      const col = colorOf(role, lx, ly);
      if (col === 0) continue;
      const zz = lz - 1.2, ry = ly * cr - zz * sr, rz = zz * cr + ly * sr + 1.2;
      splat(x + lx * ca - ry * sa, y + lx * sa + ry * ca, gz + z + rz, 1.08, col);
    }
  }
  const SKY = { acik: [PK(96, 150, 220), PK(200, 225, 245)], yagmur: [PK(70, 78, 92), PK(140, 148, 160)], kar: [PK(150, 160, 178), PK(220, 226, 236)] };
  function render3D(f, f1, t, Wc, Hc) {
    // tampon boyutu: pencerenin oranında, ~320 piksel genişlik
    const rh = clamp(Math.round(320 * Hc / Wc), 120, 260);
    if (!rimg || RH !== rh) { RW = 320; RH = rh; rlow.width = RW; rlow.height = RH; rimg = rlx.createImageData(RW, RH); rbuf = new Uint32Array(rimg.data.buffer); zbuf = new Float32Array(RW * RH); }
    buildHeight();
    let snap = decSnaps[0]; for (const s of decSnaps) if (s.T <= f.T) snap = s;
    buildColor(snap);
    // odak: yarış dışı kalan arabaların ortası
    let fx = 0, fy = 0, fn = 0;
    f.cars.forEach((c) => { if (c[8]) { const w = c[3] > 1 ? 1.5 : 1; fx += c[0] * w; fy += c[1] * w; fn += w; } });
    const tx = fn ? fx / fn : RP.focus.x, ty = fn ? fy / fn : RP.focus.y;
    if (!RP.cam) RP.cam = { x: tx, y: ty };
    RP.cam.x += (tx - RP.cam.x) * 0.08; RP.cam.y += (ty - RP.cam.y) * 0.08;
    // kamera: iç sahada, odağın biraz gerisinde ve içeride
    const pf = project(RP.cam.x, RP.cam.y);
    let px, py;
    if (RP.zoom === 0.6) { px = cx; py = cy; }
    else {
      const dist = RP.zoom === 1.8 ? 22 : 40;
      const cd = Math.max(-rr + 4, Math.min(-hw - 20, Math.min(pf.d, WALL) - dist));
      const p = pathPoint(pf.s - (RP.zoom === 1.8 ? 10 : 18), cd); px = p.x; py = p.y;
    }
    if (!CAM.ready) { CAM.x = px; CAM.y = py; CAM.yaw = Math.atan2(RP.cam.y - py, RP.cam.x - px); CAM.ready = true; }
    CAM.x += (px - CAM.x) * 0.05; CAM.y += (py - CAM.y) * 0.05;
    CAM.yaw += wrapA(Math.atan2(RP.cam.y - CAM.y, RP.cam.x - CAM.x) - CAM.yaw) * 0.1;
    CAM.h = RP.zoom === 1.8 ? 5 : RP.zoom === 0.6 ? 9 : 7.5;
    cfx = Math.cos(CAM.yaw); cfy = Math.sin(CAM.yaw); crx = -cfy; cry = cfx;
    const FOV = 1.05; FOC = (RW / 2) / Math.tan(FOV / 2); HZ = Math.round(RH * 0.3);
    // gökyüzü
    const sky = SKY[f.weather];
    for (let y = 0; y < RH; y++) { const c = mixPk(sky[0], sky[1], clamp(y / HZ, 0, 1)); for (let x = 0; x < RW; x++) { rbuf[y * RW + x] = c; zbuf[y * RW + x] = Infinity; } }
    // zemin: her sütun için ışın yürüt
    const fogC = sky[1], outC = f.weather === "kar" ? PK(196, 204, 216) : PK(26, 30, 37), ZF = 240;
    for (let i = 0; i < RW; i++) {
      const u = (i + 0.5 - RW / 2) / FOC, dx = cfx + crx * u, dy = cfy + cry * u;
      let yb = RH, z = 0.8;
      while (z < ZF && yb > 0) {
        const wx = CAM.x + dx * z, wy = CAM.y + dy * z, ix = wx | 0, iy = wy | 0;
        let h = 0, col = outC;
        if (ix >= 0 && iy >= 0 && ix < W && iy < H) { const k = iy * W + ix; h = hmap[k]; col = cmap[k]; }
        const sy = Math.ceil(HZ + (CAM.h - h) * FOC / z);
        if (sy < yb) {
          const fog = z > 70 ? Math.min(0.55, (z - 70) / 300) : 0;
          const c = fog ? mixPk(col, fogC, fog) : col;
          for (let y = Math.max(0, sy); y < yb; y++) { const j = y * RW + i; rbuf[j] = c; zbuf[j] = z; }
          yb = Math.max(0, sy);
        }
        z += Math.max(0.18, z * 0.011);
      }
    }
    // tel örgü direkleri ve teli
    const postC = PK(196, 202, 212);
    for (let k = 0; k < f.fence.length; k += 1) {
      if (f.fence[k]) continue;
      const p = pathPoint(k * 3, FENCE), gx = p.x, gy = p.y, gz = groundH(gx, gy);
      const dd = (gx - CAM.x) * cfx + (gy - CAM.y) * cfy;
      if (dd < 1 || dd > 160) continue;
      for (let zz = 0.4; zz < 5.5; zz += 0.5) splat(gx, gy, gz + zz, 0.22, postC);
      if (!f.fence[(k + 1) % f.fence.length]) { const q = pathPoint(k * 3 + 3, FENCE); for (let s2 = 0.15; s2 < 1; s2 += 0.15) splat(gx + (q.x - gx) * s2, gy + (q.y - gy) * s2, gz + 5.3, 0.18, postC); }
    }
    // yakıt birikintileri (zeminde)
    for (const [x, y, r, lit] of f.puddles) {
      const c = lit ? (Math.random() < 0.5 ? PK(255, 150, 40) : PK(255, 210, 80)) : PK(18, 16, 26);
      for (let a = -r; a <= r; a += 0.8) for (let b = -r * 0.7; b <= r * 0.7; b += 0.8) if (a * a + (b / 0.7) ** 2 <= r * r) splat(x + a, y + b, groundH(x + a, y + b) + 0.05, 0.85, c);
    }
    // insanlar
    const vis = 150;
    for (let i = 0; i < f.pn; i++) {
      const stf = f.pst[i], st = stf & 15;
      if (st === 3 || st === 4) continue;
      const x = f.ppl[i * 2] / 8, y = f.ppl[i * 2 + 1] / 8;
      const dd = (x - CAM.x) * cfx + (y - CAM.y) * cfy;
      if (dd < 0.6 || dd > vis) continue;
      const p = people[i]; if (!p) continue;
      const gz = groundH(x, y);
      if (st === 5) { splat(x - 0.3, y, gz + 0.25, 0.6, PH(p.sh)); splat(x + 0.4, y, gz + 0.25, 0.45, PH(p.sk)); continue; }
      const up = stf & 64 ? 0.35 : 0, burning = st === 2;
      const sh = burning ? (Math.random() < 0.5 ? PK(255, 138, 31) : PK(255, 210, 63)) : PH(p.sh);
      splat(x, y, gz + 0.45 + up, 0.7, sh);
      splat(x, y, gz + 1.15 + up, 0.55, burning ? PK(58, 26, 10) : PH(p.sk));
      if (stf & 16) { splat(x - 0.45, y, gz + 1.5 + up, 0.25, PH(p.sk)); splat(x + 0.45, y, gz + 1.5 + up, 0.25, PH(p.sk)); }
      if (st === 6 && p.phone) splat(x + 0.4, y, gz + 1.3 + up, 0.25, PK(220, 240, 255));
      if (burning) splat(x, y, gz + 1.8, 1.4, PK(255, 140, 40), 2, 0.5);
    }
    // arabalar (ara karelerle yumuşak)
    const blink = Math.floor(performance.now() / 160) % 2;
    if (f.pace) { const [x, y, a] = f.pace; drawVoxModel(CAR_VOX, x, y, 0, a, 0, (role) => role === "wheel" ? PK(17, 17, 17) : role === "glass" ? PK(32, 48, 74) : role === "roof" || role === "num" ? (blink ? PK(255, 176, 46) : PK(255, 230, 106)) : role === "low" ? PK(190, 190, 195) : PK(244, 244, 244)); }
    f.cars.forEach((a, k) => {
      const b = f1.cars[k] || a, c = cars[k];
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, ang = lerpA(a[2], b[2], t), z = a[3] + (b[3] - a[3]) * t, roll = a[4] + (b[4] - a[4]) * t;
      const dd = (x - CAM.x) * cfx + (y - CAM.y) * cfy;
      if (dd < 0.5 || dd > 220) return;
      const dmgK = Math.max(0.45, 1 - a[5] / 260), base0 = PH(c.color), exploded = a[6];
      const body = shadePk(base0, dmgK), low = shadePk(base0, dmgK * 0.68), roof = shadePk(base0, Math.min(1.3, dmgK * 1.18));
      drawVoxModel(CAR_VOX, x, y, z, ang, roll, (role, lx, ly) => {
        if (exploded) return role === "wheel" ? PK(10, 10, 10) : Math.random() < 0.12 ? PK(255, 120, 30) : (lx + ly) % 2 ? PK(30, 30, 30) : PK(48, 40, 34);
        if (role === "wheel") return PK(17, 17, 17);
        if (role === "low") return Math.cos(roll) < 0 ? PK(42, 44, 49) : low;
        if (role === "light") return PK(255, 246, 200);
        if (role === "spoiler") return PK(21, 21, 21);
        if (role === "glass") return PK(32, 48, 74);
        if (role === "num") return ly < 0 ? PK(255, 255, 255) : PK(20, 20, 20);
        if (role === "roof") return roof;
        return a[5] > 60 && ((lx * 7 + ly * 3 + c.id) % 5 === 0) ? PK(30, 30, 30) : body;
      });
      if (a[7]) for (let q = 0; q < 6; q++) splat(x + rand(-2.5, 2.5), y + rand(-1.5, 1.5), groundH(x, y) + z + rand(2, 5), rand(0.8, 1.6), Math.random() < 0.5 ? PK(255, 150, 40) : PK(255, 220, 110), 2, 0.8);
    });
    for (const u of f.units) {
      const [type, x, y, a, cr] = u;
      const main = type === 0 ? PK(200, 30, 30) : type === 1 ? PK(244, 244, 244) : PK(255, 207, 46);
      drawVoxModel(UNIT_VOX[type], x, y, 0, a, 0, (role) => {
        if (cr === 2) return role === "wheel" ? PK(10, 10, 10) : PK(32, 30, 28);
        if (role === "wheel") return PK(17, 17, 17);
        if (role === "glass") return PK(32, 48, 74);
        if (role === "lightbar") return cr ? PK(60, 60, 60) : blink ? PK(80, 140, 255) : PK(255, 70, 70);
        if (role === "cross") return PK(232, 72, 58);
        if (role === "ladder") return PK(215, 215, 215);
        if (role === "low") return shadePk(main, 0.7);
        return cr ? shadePk(main, 0.75) : main;
      });
    }
    // parçacıklar: önce saydam olmayanlar, sonra duman ve ateş
    const pa = f.parts;
    for (let o = 0; o < pa.length; o += 6) {
      const ty = pa[o + 3]; if (ty === 1 || ty === 2 || ty === 0) continue;
      const x = pa[o], y = pa[o + 1], z = groundH(x, y) + pa[o + 2] * 0.5, e = pa[o + 4], e2 = pa[o + 5];
      if (ty === 3) splat(x, y, z + 0.2, 0.5, PKH(e));
      else if (ty === 4) splat(x, y, z + 0.1, 0.32, PK(150, 14, 14));
      else if (ty === 5) { splat(x, y, z + 0.3, 0.6, PKH(e)); splat(x + 0.5, y, z + 0.3, 0.45, e2 ? PK(42, 42, 42) : PK(217, 164, 119)); }
      else if (ty === 6) splat(x, y, z, 0.3, PKH(e));
      else if (ty === 7) splat(x, y, z + 0.6, 0.7, PK(240, 248, 255), 1, 0.85);
    }
    for (let o = 0; o < pa.length; o += 6) {
      const ty = pa[o + 3]; if (ty !== 2) continue;
      const x = pa[o], y = pa[o + 1], k = pa[o + 4];
      splat(x, y, groundH(x, y) + pa[o + 2] * 0.5 + 1, 1 + (1 - k) * 3, pa[o + 5] ? PK(22, 22, 24) : PK(140, 146, 156), 1, 0.35 * k);
    }
    for (let o = 0; o < pa.length; o += 6) {
      const ty = pa[o + 3]; if (ty !== 1 && ty !== 0) continue;
      const x = pa[o], y = pa[o + 1], z = groundH(x, y) + pa[o + 2] * 0.5, k = pa[o + 4];
      if (ty === 1) splat(x, y, z + 0.5, 0.5 + (1 - k) * 1.1, k > 0.6 ? PK(255, 230, 150) : k > 0.35 ? PK(255, 150, 40) : PK(200, 60, 20), 2, 0.9);
      else splat(x, y, z + 0.3, 0.25, PK(255, 240, 170), 2, 1);
    }
    // hava (piksel)
    if (f.weather !== "acik") {
      const rain = f.weather === "yagmur";
      for (let k = 0; k < (rain ? 140 : 110); k++) {
        const x = ((k * 97 + f.T * (rain ? 30 : 5) * (1 + (k % 3))) % RW + RW) % RW | 0;
        const y = ((k * 53 + f.T * (rain ? 260 : 25) * (1 + (k % 2) * 0.4)) % RH + RH) % RH | 0;
        const c = rain ? PK(180, 200, 230) : PK(255, 255, 255);
        rbuf[y * RW + x] = rain ? mixPk(rbuf[y * RW + x], c, 0.6) : c;
        if (rain && y + 1 < RH) rbuf[(y + 1) * RW + x] = mixPk(rbuf[(y + 1) * RW + x], c, 0.45);
      }
    }
    rlx.putImageData(rimg, 0, 0);
  }
  function lerpA(a, b, t) { return a + wrapA(b - a) * t; }
  function renderReplay(dt) {
    if (!rec.length) return;
    if (RP.playing) {
      RP.i += dt * REC_FPS * RP.speed;
      const end = RP.auto ? RP.endI : rec.length - 1;
      if (RP.i >= end) { RP.i = end; if (RP.auto) { closeReplay(); return; } RP.playing = false; $("rpPlay").textContent = ">"; }
    }
    const i0 = Math.floor(RP.i), i1 = Math.min(rec.length - 1, i0 + 1), t = RP.i - i0;
    const f = rec[i0], f1 = rec[i1];
    rpSlider.value = String(i0);
    rpTime.textContent = `${(f.T - rec[0].T).toFixed(1)} / ${(rec[rec.length - 1].T - rec[0].T).toFixed(1)}  ${RP.speed}x`;
    const Wc = rc.width, Hc = rc.height;
    render3D(f, f1, t, Wc, Hc);
    const g = rcx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(rlow, 0, 0, Wc, Hc);
    const fs = Math.max(10, Math.round(Wc / 60));
    g.font = `${fs}px "Press Start 2P", monospace`; g.textAlign = "left"; g.textBaseline = "top";
    g.fillStyle = "rgba(0,0,0,.6)"; g.fillText(RP.speed < 1 ? L.t("slow") : L.t("tag").slice(2), fs + 2, fs + 2);
    g.fillStyle = "#ff4d4d"; g.fillText(RP.speed < 1 ? L.t("slow") : L.t("tag").slice(2), fs, fs);
  }

  /* ---------- giriş ---------- */
  canvas.addEventListener("pointerdown", (e) => {
    const p = scr.toLogical(e.clientX, e.clientY);
    let best = null, bd = 64;
    for (const c of cars) {
      if (c.crashed || c.towed || c.parked) continue;
      const dx = c.x - p.x, dy = c.y - c.z * 0.7 - p.y, d2 = dx * dx + dy * dy;
      if (d2 < bd) { bd = d2; best = c; }
    }
    if (!best) return;
    if (best.pit === 2) {
      // pitte duran arabaya tıklama: yakıt hortumu kopar, alev alır
      best.pit = 0; best.leak = true; best.dmg += 60;
      for (let k = 0; k < 6; k++) puddles.push({ x: best.x + rand(-4, 4), y: best.y + rand(-3, 3), r: rand(1.5, 3), lit: 0 });
      crash(best, 0.3); ignite(best);
      news(`Pitte yangın! #${best.num} alev aldı`, `Fire on pit road! #${best.num} goes up in flames`);
      return;
    }
    const ang = rand(0.25, 0.5) * (Math.random() < 0.6 ? -1 : 1);
    const cs = Math.cos(ang), sn = Math.sin(ang), vx = best.vx, vy = best.vy;
    best.vx = vx * cs - vy * sn; best.vy = vx * sn + vy * cs;
    best.dmg += 25;
    crash(best, 1.1, "click");
    debris(best.x, best.y, 5, "#1a1a1a", best.vx, best.vy);
    P.sound.beep(1800, 0.3, { slide: 900, type: "sawtooth", vol: 0.03 });
  });
  addEventListener("keydown", (e) => {
    if (RP.open) {
      if (e.key === "Escape") closeReplay();
      if (e.key === "ArrowLeft") { RP.auto = false; RP.playing = false; RP.i = Math.max(0, RP.i - 1); }
      if (e.key === "ArrowRight") { RP.auto = false; RP.playing = false; RP.i = Math.min(rec.length - 1, RP.i + 1); }
      if (e.key === " ") { e.preventDefault(); $("rpPlay").click(); }
      return;
    }
    if (e.key === "m" || e.key === "M") P.sound.toggle();
    if (e.key === "r" || e.key === "R") resetting = true;
  });
  resetBtn.addEventListener("click", () => { if (RP.open) closeReplay(); resetting = false; fade = 0.6; resetRace(); });

  /* ---------- döngü ---------- */
  let last = 0, acc = 0, raf = 0;
  function loop(t) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (t - (last || t)) / 1000);
    last = t;
    if (RP.open) { renderReplay(dt); return; }
    acc += dt;
    let n = 0;
    while (acc >= DT && n < 4) { update(); acc -= DT; n++; }
    if (n === 4) acc = 0;
    draw();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else { last = 0; raf = requestAnimationFrame(loop); }
  });
  ready = true;
  build();
  P.fontReady().then(() => { makeBase(); });
  raf = requestAnimationFrame(loop);
})();
