/* =========================================================
   Duck OS — nokta-piksel duvar kağıdı (v4)

   Nasıl çiziliyor?
   · Ekran kare hücrelere bölünür; her hücre bir "piksel"dir ve yuvarlak bir
     nokta olarak çizilir (LED ekran gibi, aralarda koyu boşluk).
   · Sahne her karede hücre hücre boyanır (gökyüzü, tepeler, ağaç, göl, çimen),
     göl yukarıdaki her şeyi yansıtır.
   · Parlak hücreler küçültülüp büyütülerek bulanıklaştırılır ve üstüne eklenir:
     yumuşak parlama.

   Sahne: göl kenarı, solda büyük ağaç, sağda fenerli iskele, sazlar, nilüferler,
   güneş huzmeleri · sitenin ördeği (piksel art) gölde yüzer, kışın buzda durur.
   Mevsimler sırayla döner (gerçek mevsimden başlar): ilkbahar çiçekleri,
   yaz ışıltısı, sonbahar yaprakları, kış karı. Ördeğin kıyafeti de değişir.

   Etkileşim: katmanlar fareyle hafifçe kayar · parçacıklar imleçten kaçar ·
   ördeğe tıkla: zıplar, konuşur, kalpler · göle tıkla: halka · gökyüzüne tıkla:
   sıradaki mevsim · başka yere tıkla: o mevsimin parçacıklarından bir avuç.
   "Hareketi azalt" açıksa durağan tek bir kare çizilir.
   ========================================================= */
(function () {
  "use strict";
  const desk = document.getElementById("desktop");
  const cv = document.getElementById("wallpaper");
  const quack = document.getElementById("quack");
  if (!desk || !cv || !cv.getContext) return;
  const ctx = cv.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  // ---------- yardımcılar ----------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function ih(x, y) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vn1(x, s) {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), a = ih(i, s);
    return a + (ih(i + 1, s) - a) * u;
  }
  function vn2(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = ih(ix, iy), b = ih(ix + 1, iy), c = ih(ix, iy + 1), d = ih(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function rng(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- mevsimler ----------
  const SEASONS = [
    { // ilkbahar
      skyTop: [112, 178, 240], skyBot: [214, 236, 250], sun: [255, 247, 220], sunStr: 0.8, cloudAmt: 0.45, cloud: [255, 255, 255],
      hill: [150, 186, 196], tlA: [86, 146, 96], tlB: [150, 196, 128],
      leafA: [206, 96, 140], leafB: [242, 152, 186], leafC: [255, 214, 230], foliage: 0.95, branch: [112, 78, 58],
      grassA: [58, 124, 58], grassB: [118, 196, 88], grassTip: [170, 226, 120],
      waterFar: [126, 192, 216], waterNear: [48, 124, 168], frozen: 0, snow: 0, flowers: 0.07, litter: 0, lily: 0.7,
      rayStr: 0.55, ray: [255, 238, 214], lantern: 0, reed: [96, 146, 72],
      nSnow: 0, nPetal: 1, nLeaf: 0, nMote: 0.25,
    },
    { // yaz
      skyTop: [64, 150, 236], skyBot: [198, 232, 250], sun: [255, 250, 226], sunStr: 1, cloudAmt: 0.3, cloud: [255, 255, 255],
      hill: [126, 176, 190], tlA: [44, 104, 58], tlB: [92, 152, 70],
      leafA: [34, 92, 40], leafB: [78, 146, 48], leafC: [168, 214, 86], foliage: 1, branch: [96, 68, 50],
      grassA: [46, 112, 40], grassB: [118, 198, 66], grassTip: [188, 234, 108],
      waterFar: [72, 186, 202], waterNear: [22, 110, 138], frozen: 0, snow: 0, flowers: 0.04, litter: 0, lily: 1,
      rayStr: 1, ray: [255, 244, 200], lantern: 0, reed: [70, 130, 56],
      nSnow: 0, nPetal: 0, nLeaf: 0, nMote: 1,
    },
    { // sonbahar
      skyTop: [138, 168, 214], skyBot: [255, 222, 186], sun: [255, 222, 164], sunStr: 0.8, cloudAmt: 0.42, cloud: [255, 238, 222],
      hill: [176, 156, 156], tlA: [168, 78, 40], tlB: [216, 142, 52],
      leafA: [168, 56, 24], leafB: [228, 112, 38], leafC: [255, 186, 78], foliage: 0.82, branch: [92, 62, 46],
      grassA: [126, 106, 40], grassB: [204, 178, 80], grassTip: [232, 206, 112],
      waterFar: [96, 162, 176], waterNear: [34, 98, 114], frozen: 0, snow: 0, flowers: 0, litter: 0.12, lily: 0.2,
      rayStr: 0.8, ray: [255, 212, 152], lantern: 0.65, reed: [168, 138, 80],
      nSnow: 0, nPetal: 0, nLeaf: 1, nMote: 0.2,
    },
    { // kış
      skyTop: [92, 116, 168], skyBot: [214, 206, 224], sun: [255, 232, 220], sunStr: 0.45, cloudAmt: 0.5, cloud: [226, 230, 242],
      hill: [146, 162, 200], tlA: [74, 94, 124], tlB: [196, 210, 230],
      leafA: [255, 255, 255], leafB: [255, 255, 255], leafC: [255, 255, 255], foliage: 0, branch: [86, 66, 58],
      grassA: [150, 170, 206], grassB: [242, 246, 255], grassTip: [255, 255, 255],
      waterFar: [166, 198, 228], waterNear: [112, 152, 200], frozen: 1, snow: 1, flowers: 0, litter: 0, lily: 0,
      rayStr: 0.2, ray: [255, 230, 222], lantern: 1, reed: [184, 162, 122],
      nSnow: 1, nPetal: 0, nLeaf: 0, nMote: 0,
    },
  ];
  const KEYS = Object.keys(SEASONS[0]);
  const P = {};
  for (const k of KEYS) P[k] = Array.isArray(SEASONS[0][k]) ? [0, 0, 0] : 0;
  function blendSeasons(a, b, t) {
    for (const k of KEYS) {
      const va = a[k], vb = b[k];
      if (Array.isArray(va)) { const o = P[k]; o[0] = mix(va[0], vb[0], t); o[1] = mix(va[1], vb[1], t); o[2] = mix(va[2], vb[2], t); }
      else P[k] = mix(va, vb, t);
    }
  }
  const month = new Date().getMonth();
  let sIdx = month >= 2 && month <= 4 ? 0 : month >= 5 && month <= 7 ? 1 : month >= 8 && month <= 10 ? 2 : 3;
  // ?mevsim=ilkbahar|yaz|sonbahar|kis ile başlangıç mevsimi seçilebilir
  try {
    const q = new URLSearchParams(location.search).get("mevsim");
    const qi = ["ilkbahar", "yaz", "sonbahar", "kis"].indexOf(q);
    if (qi >= 0) sIdx = qi;
  } catch (e) { /* yok say */ }
  let sNext = sIdx, sK = 0, sClock = 0;
  const SEASON_SEC = 40, TRANS_SEC = 5;
  function nextSeason() { if (sNext === sIdx) { sNext = (sIdx + 1) % 4; sK = 0; } }
  function seasonTick(dt) {
    if (sNext !== sIdx) {
      sK += dt / TRANS_SEC;
      if (sK >= 1) { sIdx = sNext; sK = 0; sClock = 0; }
    } else if ((sClock += dt) > SEASON_SEC) nextSeason();
    blendSeasons(SEASONS[sIdx], SEASONS[sNext], sNext === sIdx ? 0 : sstep(0, 1, sK));
  }
  const outfit = () => (sNext !== sIdx && sK > 0.5 ? sNext : sIdx);

  // ---------- duvar modu ----------
  // "orman": LED'e çevrilmiş video (Pixabay, telifsiz) + derede süzülen ördek
  // "sahne": mevsimli göl kenarı (?duvar=sahne ile ya da video yoksa)
  const VIDEO_SRC = "Assets/duvar/orman.mp4?v=2", POSTER_SRC = "Assets/duvar/orman.jpg?v=2";
  let MODE = "orman";
  try { if (new URLSearchParams(location.search).get("duvar") === "sahne") MODE = "sahne"; } catch (e) { /* yok say */ }
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  let video = null, vidReady = false, poster = null, posterReady = false;
  function initMedia() {
    if (MODE !== "orman") return;
    poster = new Image();
    poster.onload = () => { posterReady = true; if (still.matches) refresh(); };
    poster.onerror = () => { if (!vidReady) { MODE = "sahne"; size(); start(); } };
    poster.src = POSTER_SRC;
  }
  function ensureVideo() {
    if (MODE !== "orman" || video || saveData || still.matches) return;
    video = document.createElement("video");
    video.muted = true; video.loop = true; video.playsInline = true; video.preload = "auto";
    video.setAttribute("muted", ""); video.setAttribute("playsinline", "");
    video.addEventListener("playing", () => { vidReady = true; });
    video.addEventListener("error", () => { vidReady = false; video = null; });
    video.src = VIDEO_SRC;
    playVideo();
    addEventListener("pointerdown", playVideo, { once: true });
  }
  function playVideo() { if (video) { const pr = video.play(); if (pr) pr.catch(() => {}); } }

  // ---------- ördek (piksel art, 28x23) ----------
  const DW = 28, DH = 24, WATERLINE = 17, FEET = 22;
  const DUCK = (function () {
    const g = Array.from({ length: DH }, () => Array(DW).fill("."));
    const fill = (r, a, b, ch) => { for (let c = a; c <= b; c++) g[r][c] = ch; };
    [[4, 14, 18], [5, 13, 19], [6, 12, 20], [7, 12, 21], [8, 12, 21], [9, 12, 21], [10, 13, 21], [11, 14, 20]].forEach((s) => fill(s[0], s[1], s[2], "Y"));
    [[12, 6, 19], [13, 1, 20], [14, 1, 21], [15, 1, 21], [16, 1, 21], [17, 1, 21], [18, 2, 20], [19, 3, 19], [20, 5, 17]].forEach((s) => fill(s[0], s[1], s[2], "Y"));
    fill(10, 1, 1, "Y"); fill(11, 1, 3, "Y"); fill(12, 1, 5, "Y");
    fill(4, 15, 16, "L"); fill(5, 14, 15, "L"); fill(6, 13, 14, "L"); fill(13, 15, 19, "L"); fill(12, 16, 18, "L");
    fill(17, 1, 2, "y"); fill(18, 2, 4, "y"); fill(18, 18, 20, "y"); fill(19, 3, 19, "y"); fill(20, 5, 17, "y"); fill(11, 1, 1, "y");
    fill(14, 6, 11, "y"); fill(15, 5, 13, "y"); fill(16, 5, 14, "y"); fill(17, 6, 13, "y"); fill(18, 8, 12, "v");
    fill(14, 7, 10, "L");
    g[7][18] = "W"; g[7][19] = "K"; g[8][18] = "K"; g[8][19] = "K";
    g[10][19] = "P"; g[10][20] = "P";
    fill(8, 22, 25, "O"); fill(9, 22, 26, "O"); fill(10, 22, 24, "o");
    fill(21, 8, 10, "F"); fill(21, 13, 15, "F"); fill(22, 7, 10, "F"); fill(22, 13, 16, "F");
    return g;
  })();
  // kıyafetler: mevsime göre ördeğin üstüne eklenir
  function outfitGrid(s) {
    const g = Array.from({ length: DH }, () => Array(DW).fill("."));
    const fill = (r, a, b, ch) => { for (let c = a; c <= b; c++) g[r][c] = ch; };
    const scarf = (A, B) => {
      fill(11, 13, 21, A); fill(12, 13, 20, B);
      fill(13, 12, 13, A); fill(14, 12, 13, B); fill(15, 12, 13, A); g[16][12] = B;
    };
    if (s === 3) {
      fill(1, 15, 17, "W"); fill(2, 15, 17, "W");
      fill(3, 13, 19, "R"); fill(4, 12, 20, "R"); fill(5, 12, 21, "R");
      for (let r = 3; r <= 5; r++) for (let c = 12; c <= 21; c++) if (g[r][c] === "R" && c % 2) g[r][c] = "r";
      fill(6, 11, 21, "W");
      for (let c = 11; c <= 21; c += 2) g[6][c] = "w";
      scarf("S", "r");
    } else if (s === 2) {
      scarf("A", "a");
    } else if (s === 0) {
      g[2][16] = "p"; g[3][15] = "p"; g[3][17] = "p"; g[3][16] = "c"; g[4][16] = "p"; g[3][18] = "g";
    }
    return g;
  }
  // taban ördek + kıyafet birleşir, sonra 1 piksellik koyu dış hat eklenir ("X")
  const OUTFITS = [0, 1, 2, 3].map((s) => {
    const o = outfitGrid(s);
    const g = DUCK.map((row, r) => row.map((ch, c) => (o[r][c] !== "." ? o[r][c] : ch)));
    const filled = (r, c) => r >= 0 && c >= 0 && r < DH && c < DW && g[r][c] !== "." && g[r][c] !== "X";
    for (let r = 0; r < DH; r++) for (let c = 0; c < DW; c++) {
      if (g[r][c] !== ".") continue;
      if (filled(r - 1, c) || filled(r + 1, c) || filled(r, c - 1) || filled(r, c + 1)) g[r][c] = "X";
    }
    return g;
  });
  const DPAL = {
    Y: [255, 210, 63], y: [236, 168, 30], v: [198, 128, 22], L: [255, 236, 150], O: [255, 140, 40], o: [214, 94, 24],
    K: [28, 20, 16], W: [255, 255, 255], w: [214, 222, 236], P: [255, 140, 150], F: [255, 140, 40],
    R: [226, 62, 52], r: [182, 40, 40], S: [226, 62, 52], s: [246, 246, 246], A: [222, 118, 40], a: [250, 214, 140],
    p: [255, 160, 206], c: [255, 220, 80], g: [90, 170, 80], X: [70, 44, 34],
  };

  // ---------- tuvaller ----------
  const mk = () => document.createElement("canvas");
  const colCv = mk(), cctx = colCv.getContext("2d");
  const emiCv = mk(), ectx = emiCv.getContext("2d");
  const glowA = mk(), gactx = glowA.getContext("2d");
  const glowB = mk(), gbctx = glowB.getContext("2d");
  const tile = mk(), tctx = tile.getContext("2d");
  let dotPat = null;

  let W = 1, H = 1, d = 8, dpr = 1, C = 1, R = 1, N = 1, Z = 1, portrait = false;
  let PS = 1; // piksel ölçeği: ince noktalarda ördek, kalp ve tozlar PS x PS nokta bloklarıyla çizilir
  let img, col, emImg, emi, EM, RND, RND2, GTEX, CAN, BR;
  let hillTop, tlTop, shoreRow, canCol;
  let hz = 0, treeX = 0, sunX = 0, sunY = 0, sunR = 0, waterRow = 0, standRow = 0;
  let dockX0 = 0, dockY = 0, canX0 = 0, canX1 = 0, trunkBase = 0;
  let lilies = [], reeds = [];

  function setCol(i, r, g, b) { const j = i << 2; col[j] = r; col[j + 1] = g; col[j + 2] = b; }
  function blendCol(i, r, g, b, a) {
    const j = i << 2;
    col[j] += (r - col[j]) * a; col[j + 1] += (g - col[j + 1]) * a; col[j + 2] += (b - col[j + 2]) * a;
  }
  const inG = (x, y) => x >= 0 && y >= 0 && x < C && y < R;

  // ---------- yerleşim (boyut değişince) ----------
  function layout() {
    portrait = W < H * 0.9;
    Z = Math.min(R, C * 0.75);
    hz = Math.round(R * (portrait ? 0.5 : 0.48));
    treeX = Math.round(C * (portrait ? 0.14 : 0.2));
    sunX = C * 0.8; sunY = R * (portrait ? 0.1 : 0.14); sunR = Z * 0.05;
    const rnd = rng(4242);

    hillTop = new Int16Array(C); tlTop = new Int16Array(C); shoreRow = new Int16Array(C); canCol = new Float32Array(C);
    for (let x = 0; x < C; x++) {
      hillTop[x] = Math.round(hz - Z * (0.07 + 0.05 * vn1(x * 0.025, 3) + 0.02 * vn1(x * 0.09, 4)));
      const slot = Math.floor(x / 5), c0 = slot * 5 + 2.5, w0 = 2.4 + ih(slot, 8) * 1.6;
      const crown = Math.sqrt(Math.max(0, 1 - ((x - c0) / w0) ** 2));
      tlTop[x] = Math.round(hz - Z * (0.018 + 0.022 * crown * (0.6 + 0.6 * ih(slot, 9)) + 0.01 * vn1(x * 0.05, 5)));
      const u = x / C;
      shoreRow[x] = Math.max(hz + 4, Math.round(R * (portrait ? 0.8 : 0.8) - Z * 0.11 * Math.exp(-(((x - treeX) / (C * 0.16)) ** 2)) + Z * 0.012 * Math.sin(u * 19)));
    }
    trunkBase = shoreRow[treeX] + 2;
    waterRow = Math.round(hz + (R * 0.8 - hz) * 0.55);
    standRow = waterRow + 4;
    dockX0 = Math.round(C * (portrait ? 0.72 : 0.78));
    dockY = Math.round(hz + (R * 0.8 - hz) * 0.42);

    // statik rastgele dokular
    for (let i = 0; i < N; i++) {
      const x = i % C, y = (i / C) | 0;
      RND[i] = ih(x * 3 + 11, y * 7 + 5);
      RND2[i] = ih(x * 5 + 2, y * 3 + 17);
      GTEX[i] = vn2(x * 0.9, y * 0.18) * 0.6 + vn2(x * 0.3, y * 0.5) * 0.4 - 0.5;
    }

    // ağaç: gövde + özyinelemeli dallar + yaprak kümeleri
    BR.fill(0); CAN.fill(0);
    const blobs = [];
    function seg(x0, y0, x1, y1, r0, r1, kind) {
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.ceil(len * 2));
      for (let s = 0; s <= n; s++) {
        const t = s / n, cx = mix(x0, x1, t), cy = mix(y0, y1, t), r = mix(r0, r1, t);
        for (let yy = Math.floor(cy - r); yy <= Math.ceil(cy + r); yy++) {
          for (let xx = Math.floor(cx - r); xx <= Math.ceil(cx + r); xx++) {
            if (!inG(xx, yy) || (xx + 0.5 - cx) ** 2 + (yy + 0.5 - cy) ** 2 > r * r) continue;
            const i = yy * C + xx;
            if (BR[i] === 0 || kind < BR[i]) BR[i] = kind;
          }
        }
      }
    }
    function branch(x, y, ang, len, th, depth) {
      const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len;
      seg(x, y, x1, y1, th, th * 0.7, 2);
      if (depth <= 2) blobs.push([mix(x, x1, 0.55), mix(y, y1, 0.55), Z * (0.07 + rnd() * 0.04)]);
      if (depth === 0) { blobs.push([x1, y1, Z * (0.08 + rnd() * 0.045)]); return; }
      const spread = 0.38 + rnd() * 0.22;
      branch(x1, y1, ang - spread, len * (0.62 + rnd() * 0.15), th * 0.68, depth - 1);
      branch(x1, y1, ang + spread, len * (0.62 + rnd() * 0.15), th * 0.68, depth - 1);
      blobs.push([x1, y1, Z * (0.07 + rnd() * 0.04)]);
    }
    const tw = Math.max(1.6, Z * 0.032), topY = trunkBase - Z * 0.4, topX = treeX + Z * 0.02;
    seg(treeX - tw * 0.6, trunkBase + 1, treeX + tw * 0.6, trunkBase + 1, tw * 1.4, tw * 1.4, 1);
    seg(treeX, trunkBase, topX, topY, tw, tw * 0.75, 1);
    const L = Z * 0.26;
    branch(topX, topY, -0.55, L * 1.35, tw * 0.6, 3);
    branch(topX, topY, -1.45, L * 0.9, tw * 0.6, 3);
    branch(topX, topY, -2.35, L * 0.85, tw * 0.55, 3);
    branch(topX, topY + Z * 0.08, -0.15, L * 0.9, tw * 0.45, 2);
    canX0 = C; canX1 = 0;
    for (const [bx, by, br] of blobs) {
      const x0 = Math.floor(bx - br - 2), x1 = Math.ceil(bx + br + 2), y0 = Math.floor(by - br - 2), y1 = Math.ceil(by + br + 2);
      for (let yy = Math.max(0, y0); yy <= Math.min(R - 1, y1); yy++) {
        for (let xx = Math.max(0, x0); xx <= Math.min(C - 1, x1); xx++) {
          const f = 1 - Math.hypot(xx + 0.5 - bx, yy + 0.5 - by) / br;
          const i = yy * C + xx;
          if (f > CAN[i]) CAN[i] = f;
        }
      }
      canX0 = Math.min(canX0, Math.max(0, x0)); canX1 = Math.max(canX1, Math.min(C - 1, x1));
    }
    for (let i = 0; i < N; i++) {
      if (CAN[i] <= 0) continue;
      const x = i % C, y = (i / C) | 0;
      const n = vn2(x * 0.22, y * 0.22) * 0.65 + vn2(x * 0.55, y * 0.55) * 0.35;
      CAN[i] = clamp(CAN[i] * 1.8 + (n - 0.5) * 1.0, 0, 1.8);
    }
    for (let x = 0; x < C; x++) {
      let c = 0;
      for (let y = 0; y < hz; y++) if (CAN[y * C + x] > 0.4) c++;
      canCol[x] = clamp(c / (Z * 0.18), 0, 1);
    }

    // nilüferler ve sazlar
    lilies = [];
    for (let k = 0; k < 9; k++) {
      const x = Math.round(C * (0.3 + rnd() * 0.45)), y = Math.round(hz + (R * 0.8 - hz) * (0.25 + rnd() * 0.6));
      if (Math.abs(y - waterRow) < 3) continue;
      lilies.push({ x, y, w: 2 + Math.round(rnd() * 2), fl: rnd() < 0.45, r: rnd() });
    }
    reeds = [];
    const addReeds = (cx, n) => {
      for (let k = 0; k < n; k++) {
        const x = Math.round(cx + (rnd() - 0.5) * n * 2.2);
        if (x < 0 || x >= C) continue;
        reeds.push({ x, y: shoreRow[x] - 1, h: Math.round(Z * (0.05 + rnd() * 0.06)), cat: rnd() < 0.6, ph: rnd() * 6.28 });
      }
    };
    addReeds(treeX + Z * 0.2, 7);
    addReeds(dockX0 - Z * 0.06, 5);
  }

  function layoutVideo() {
    portrait = W < H * 0.9;
    Z = Math.min(R, C * 0.75);
    hz = Math.round(R * 0.56);
    shoreRow = new Int16Array(C).fill(R + 5); canCol = new Float32Array(C);
    waterRow = Math.round(R * 0.86); standRow = waterRow + 4;
    dockX0 = C; canX0 = 0; canX1 = C - 1; trunkBase = R;
    lilies = []; reeds = [];
  }
  function videoParams() {
    blendSeasons(SEASONS[sIdx], SEASONS[sIdx], 0);
    P.frozen = 0; P.snow = 0; P.nSnow = 0; P.nPetal = 0; P.nLeaf = 0; P.nMote = 1;
  }

  // ---------- durum ----------
  let T = 0, wind = 0;
  const ptr = { x: -9999, y: -9999, vx: 0, in: false };
  const duck = { x: 0, dir: 1, pause: 0, hop: 0, blink: 0, nextBlink: 80, wake: 0, step: 0 };
  let parts = [], rings = [], hearts = [];

  // ---------- katmanlar ----------
  function skyPass() {
    const sT = P.skyTop, sB = P.skyBot, sun = P.sun, cl = P.cloud;
    const cAmt = P.cloudAmt;
    for (let y = 0; y < hz; y++) {
      const v = Math.pow(y / hz, 1.15);
      const br = mix(sT[0], sB[0], v), bg = mix(sT[1], sB[1], v), bb = mix(sT[2], sB[2], v);
      for (let x = 0; x < C; x++) {
        const i = y * C + x;
        let r = br, g = bg, b = bb, e = 0;
        const dx = x + 0.5 - sunX, dy = y + 0.5 - sunY, dsun = Math.sqrt(dx * dx + dy * dy);
        if (dsun < sunR) { r = sun[0]; g = sun[1]; b = sun[2]; e = P.sunStr; }
        else {
          const gl = P.sunStr * (Math.exp(-(dsun - sunR) / (Z * 0.06)) * 0.6 + Math.exp(-(dsun - sunR) / (Z * 0.25)) * 0.2);
          r += (sun[0] - r) * gl; g += (sun[1] - g) * gl; b += (sun[2] - b) * gl;
        }
        if (y < hz * 0.75 && cAmt > 0.02) {
          const n = vn2((x + T * 0.6) * 0.045, y * 0.1) * 0.65 + vn2((x + T * 0.9) * 0.12, y * 0.24) * 0.35;
          const fall = 1 - sstep(hz * 0.45, hz * 0.75, y);
          const c = sstep(1 - cAmt * 0.62, 1.08 - cAmt * 0.62, n) * fall;
          if (c > 0) {
            const sh = 0.86 + 0.14 * sstep(0.5, 0.9, n);
            r = mix(r, cl[0] * sh, c); g = mix(g, cl[1] * sh, c); b = mix(b, cl[2] * sh, c);
          }
        }
        if (y >= hillTop[x]) {
          const k = 0.45 + 0.1 * (y - hillTop[x]) / (Z * 0.1);
          r = mix(P.hill[0], sB[0], k); g = mix(P.hill[1], sB[1], k); b = mix(P.hill[2], sB[2], k);
        }
        if (y >= tlTop[x]) {
          const n = RND[i], top = y - tlTop[x] < 1;
          const k = top ? 0.75 : 0.25 + n * 0.4;
          r = mix(P.tlA[0], P.tlB[0], k); g = mix(P.tlA[1], P.tlB[1], k); b = mix(P.tlA[2], P.tlB[2], k);
          r = mix(r, sB[0], 0.22); g = mix(g, sB[1], 0.22); b = mix(b, sB[2], 0.22);
        }
        setCol(i, r, g, b);
        EM[i] = e;
      }
    }
  }

  function treePass(y0, y1) {
    const thr = P.foliage > 0.01 ? 1.08 - 0.72 * P.foliage : 9;
    const A = P.leafA, B = P.leafB, Cc = P.leafC, brc = P.branch;
    const sway = Math.sin(T * 1.3) * 0.5 + wind * 0.3;
    for (let y = Math.max(0, y0); y < Math.min(R, y1); y++) {
      for (let x = 0; x < C; x++) {
        const i = y * C + x;
        const can = CAN[i];
        if (can > thr) {
          const n = RND2[i];
          const shim = 0.08 * Math.sin(T * 2.2 + n * 30 + x * 0.2 + sway);
          const l = clamp(0.3 + (can - thr) * 0.55 + (x - treeX) / C * 0.6 - (y / R) * 0.5 + (n - 0.5) * 0.5 + shim, 0, 1);
          let r, g, b;
          if (l < 0.5) { const k = l / 0.5; r = mix(A[0], B[0], k); g = mix(A[1], B[1], k); b = mix(A[2], B[2], k); }
          else { const k = (l - 0.5) / 0.5; r = mix(B[0], Cc[0], k); g = mix(B[1], Cc[1], k); b = mix(B[2], Cc[2], k); }
          setCol(i, r, g, b);
          EM[i] = 0;
          continue;
        }
        const bk = BR[i];
        if (!bk) continue;
        // gövde / dal: sağ kenar aydınlık, sol kenar koyu, kabuk dokusu
        const lft = x > 0 && BR[i - 1], rgt = x < C - 1 && BR[i + 1], up = y > 0 && BR[i - C];
        let k = 0.75 + (GTEX[i] * 0.5);
        if (!rgt) k += 0.45; else if (!lft) k -= 0.3;
        let r = brc[0] * k, g = brc[1] * k, b = brc[2] * k;
        if (!up && P.snow > 0.05) { r = mix(r, 248, P.snow); g = mix(g, 250, P.snow); b = mix(b, 255, P.snow); }
        setCol(i, r, g, b);
        EM[i] = 0;
      }
    }
  }

  function lakeCell(i, x, y) {
    const sr = shoreRow[x], dep = (y - hz) / Math.max(1, sr - hz);
    const wf = P.waterFar, wn = P.waterNear, fz = P.frozen;
    let r = mix(wf[0], wn[0], dep), g = mix(wf[1], wn[1], dep), b = mix(wf[2], wn[2], dep);
    const wob = Math.round(Math.sin(y * 0.9 + T * 2.2) * (0.3 + dep * 1.3) * (1 - fz));
    const xs = clamp(x + wob, 0, C - 1), ym = Math.max(0, 2 * hz - y - 1);
    const j = (ym * C + xs) << 2;
    const k = (0.55 - dep * 0.25) * (1 - fz * 0.75);
    r = mix(r, col[j] * 0.92, k); g = mix(g, col[j + 1] * 0.95, k); b = mix(b, col[j + 2], k);
    let e = 0;
    if (fz < 0.98) {
      const rp = vn2(x * 0.16 + T * 0.5, y * 1.05 - T * 0.15);
      if (rp > 0.7) { const a = (rp - 0.7) * 1.4 * (1 - fz); r += (255 - r) * a; g += (255 - g) * a; b += (255 - b) * a; }
      // güneş yolu ışıltısı
      const gx = Math.abs(x + 0.5 - sunX), gw = 2 + (y - hz) * 0.45;
      const tw = Math.sin(T * (3 + RND[i] * 5) + RND2[i] * 40);
      if ((gx < gw && RND[i] < 0.18 * P.sunStr && tw > 0.55) || (RND[i] < 0.012 * P.sunStr && tw > 0.9)) {
        const a = (1 - fz) * (gx < gw ? 0.9 : 0.6);
        r = mix(r, 255, a); g = mix(g, 252, a); b = mix(b, 236, a); e = a;
      }
    }
    if (fz > 0.02) {
      // buz: hafif çizgiler, kar lekeleri
      const st = vn2(x * 0.08 + y * 0.3, y * 0.6);
      let ir = mix(wf[0], wn[0], dep * 0.7), ig = mix(wf[1], wn[1], dep * 0.7), ib = mix(wf[2], wn[2], dep * 0.7);
      if (st > 0.66) { ir += 25; ig += 25; ib += 20; }
      if (vn2(x * 0.12, y * 0.35) > 0.78) { ir = 226; ig = 236; ib = 250; }
      if (RND[i] < 0.01 && Math.sin(T * 3 + RND2[i] * 50) > 0.85) { ir = 255; ig = 255; ib = 255; e = 0.7 * fz; }
      r = mix(r, ir, fz); g = mix(g, ig, fz); b = mix(b, ib, fz);
    }
    setCol(i, r, g, b);
    EM[i] = e;
  }

  function grassCell(i, x, y) {
    const dd = y - shoreRow[x];
    let lit = 1;
    const cs = canCol[x] * P.foliage;
    if (cs > 0.02) {
      const dp = vn2(x * 0.15 + T * 0.25 + wind * 0.2, y * 0.32);
      lit = mix(1, 0.4 + 0.6 * sstep(0.45, 0.62, dp), cs);
    }
    const tdx = (x - (treeX - 3)) / (Z * 0.14), tdy = (y - trunkBase - 1) / (Z * 0.035);
    if (tdx * tdx + tdy * tdy < 1) lit *= 0.6;
    const tex = GTEX[i];
    const A = P.grassA, B = P.grassB;
    const k = clamp(lit * 0.78 + tex * 0.45 + (dd < 2 ? 0.15 : 0) - Math.min(dd / (R * 0.3), 1) * 0.12, 0, 1);
    let r = mix(A[0], B[0], k), g = mix(A[1], B[1], k), b = mix(A[2], B[2], k);
    if (dd < 1) { r = mix(r, P.grassTip[0], 0.55); g = mix(g, P.grassTip[1], 0.55); b = mix(b, P.grassTip[2], 0.55); }
    const n = RND[i], n2 = RND2[i];
    if (dd > 1 && n < P.flowers) {
      const fc = n2 < 0.3 ? [255, 255, 255] : n2 < 0.55 ? [255, 224, 90] : n2 < 0.8 ? [255, 150, 196] : [170, 200, 255];
      r = fc[0]; g = fc[1]; b = fc[2];
    }
    if (dd > 0 && n2 < P.litter) {
      const lc = n < 0.33 ? [214, 92, 34] : n < 0.66 ? [236, 160, 52] : [150, 60, 30];
      r = lc[0]; g = lc[1]; b = lc[2];
    }
    let e = 0;
    if (P.snow > 0.01) {
      const cover = sstep(n * 0.7, n * 0.7 + 0.3, P.snow);
      const drift = vn2(x * 0.05, y * 0.12);
      const sl = clamp(lit * 0.5 + tex * 0.5 + drift * 0.35 + (dd < 2 ? 0.2 : 0) - Math.min(dd / (R * 0.25), 1) * 0.15, 0, 1);
      const sr = mix(112, 228, sl), sg = mix(132, 236, sl), sb = mix(186, 252, sl);
      r = mix(r, sr, cover); g = mix(g, sg, cover); b = mix(b, sb, cover);
      if (n2 < 0.012 && Math.sin(T * 2.5 + n * 60) > 0.8) { r = 255; g = 255; b = 255; e = 0.6 * P.snow; }
    }
    setCol(i, r, g, b);
    EM[i] = e;
  }

  function lakeAndGround() {
    for (let y = hz; y < R; y++) {
      for (let x = 0; x < C; x++) {
        const i = y * C + x;
        if (y < shoreRow[x]) lakeCell(i, x, y);
        else grassCell(i, x, y);
      }
    }
  }

  function drawLilies() {
    const a = P.lily * (1 - P.frozen);
    if (a < 0.02) return;
    for (const L of lilies) {
      if (L.r > a) continue;
      for (let dx = -L.w; dx <= L.w; dx++) {
        const x = L.x + dx;
        if (!inG(x, L.y)) continue;
        const i = L.y * C + x;
        if (L.y >= shoreRow[x]) continue;
        const edge = Math.abs(dx) === L.w;
        setCol(i, edge ? 50 : 76, edge ? 118 : 156, edge ? 56 : 74);
        if (dx === 0 && inG(x, L.y + 1)) blendCol(i + C, 30, 80, 60, 0.5);
      }
      if (L.fl && inG(L.x, L.y - 1)) { setCol((L.y - 1) * C + L.x, 255, 176, 206); setCol(L.y * C + L.x, 255, 230, 120); }
    }
  }

  function drawReeds() {
    const rc = P.reed;
    for (const rd of reeds) {
      const sw = Math.round(Math.sin(T * 1.2 + rd.ph) * 0.6 + wind * 0.4);
      for (let k = 0; k < rd.h; k++) {
        const y = rd.y - k, x = rd.x + (k > rd.h * 0.55 ? sw : 0);
        if (!inG(x, y)) continue;
        const sh = 0.8 + 0.25 * (k / rd.h);
        setCol(y * C + x, rc[0] * sh, rc[1] * sh, rc[2] * sh);
      }
      const tx = rd.x + sw, ty = rd.y - rd.h;
      if (rd.cat) {
        for (let k = 0; k < 2; k++) if (inG(tx, ty + 1 - k + 1)) setCol((ty + 2 - k) * C + tx, 118, 76, 46);
      }
      if (P.snow > 0.3 && inG(tx, ty)) setCol(ty * C + tx, 250, 252, 255);
    }
  }

  function drawDock() {
    const y0 = dockY, sn = P.snow;
    for (let x = dockX0; x < C; x++) {
      for (let y = y0; y <= y0 + 2; y++) {
        if (!inG(x, y)) continue;
        const gap = (x - dockX0) % 4 === 3;
        let r = gap ? 96 : 150, g = gap ? 66 : 106, b = gap ? 46 : 72;
        if (y === y0) { r += 30; g += 26; b += 20; if (sn > 0.3) { r = mix(r, 250, sn); g = mix(g, 252, sn); b = mix(b, 255, sn); } }
        if (y === y0 + 2) { r *= 0.75; g *= 0.75; b *= 0.75; }
        setCol(y * C + x, r, g, b);
      }
      if ((x - dockX0) % 9 === 1) {
        for (let y = y0 + 3; y <= y0 + 5; y++) if (inG(x, y)) setCol(y * C + x, 74, 52, 38);
        for (let y = y0 + 6; y <= y0 + 9; y++) if (inG(x, y)) blendCol(y * C + x, 40, 34, 40, 0.45 * (1 - P.frozen * 0.5));
      }
    }
    // fener
    const lx = dockX0 + 2, on = P.lantern, fl = 0.85 + 0.15 * Math.sin(T * 6 + Math.sin(T * 2.3) * 2);
    for (let y = y0 - 7; y < y0; y++) if (inG(lx, y)) setCol(y * C + lx, 58, 48, 44);
    for (let dy = -10; dy <= -8; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = lx + dx, y = y0 + dy;
        if (!inG(x, y)) continue;
        const core = dx === 0 && dy === -9;
        const i = y * C + x;
        if (core) { setCol(i, mix(90, 255, on * fl), mix(80, 206, on * fl), mix(64, 120, on * fl)); EM[i] = on * fl; }
        else setCol(i, 52, 42, 38);
      }
    }
    if (inG(lx, y0 - 11)) setCol((y0 - 11) * C + lx, 52, 42, 38);
    // fenerin göldeki yansıması
    if (on > 0.05 && P.frozen < 0.9) {
      for (let k = 0; k < 5; k++) {
        const y = y0 + 4 + k * 2, x = lx + Math.round(Math.sin(T * 2 + k) * 0.6);
        if (inG(x, y) && y < shoreRow[x]) { const i = y * C + x; blendCol(i, 255, 200, 120, on * 0.6 * (1 - k / 6)); EM[i] = on * 0.3; }
      }
    }
  }

  function duckColor(ch) { return DPAL[ch]; }
  function drawDuck() {
    const s = outfit(), og = OUTFITS[s], k = PS;
    const standing = P.frozen > 0.5;
    const ox = Math.round(duck.x), hop = duck.hop > 0 ? Math.round(Math.sin((duck.hop / 12) * Math.PI) * 3 * k) : 0;
    const base = standing ? standRow : waterRow;
    const top = base - (standing ? FEET : WATERLINE) * k - hop;
    const maxR = standing ? DH : WATERLINE;
    const flip = duck.dir < 0;
    const walk = standing && duck.step % 20 < 10;
    const colX = (c) => ox + (flip ? DW - 1 - c : c) * k;
    // gölge
    if (standing) {
      for (let c = 2; c <= 19; c++) for (let a = 0; a < k; a++) {
        const x = colX(c) + a, y = base + 1;
        if (inG(x, y)) blendCol(y * C + x, 110, 130, 170, 0.35);
      }
    }
    for (let r = 0; r < maxR; r++) {
      for (let c = 0; c < DW; c++) {
        let ch = og[r][c];
        if (ch === ".") continue;
        if (duck.blink > 0 && r === 7 && (ch === "W" || ch === "K")) ch = "Y";
        if (walk && r >= 21 && c < 12) continue;
        const p = DPAL[ch], x0 = colX(c), y0 = top + r * k;
        for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) {
          const x = x0 + a, y = y0 + b;
          if (!inG(x, y)) continue;
          setCol(y * C + x, p[0], p[1], p[2]);
          EM[y * C + x] = 0;
        }
      }
    }
    if (standing) return;
    // suda yansıma
    for (let kk = 0; kk < 8 * k; kk++) {
      const r = WATERLINE - 1 - Math.floor(kk / k), y = base + 1 + kk;
      const wob = Math.round(Math.sin(T * 2.4 + (kk / k) * 0.9) * 0.7 * k);
      const fade = 0.38 * (1 - kk / (9 * k));
      for (let c = 0; c < DW; c++) {
        const ch = og[r][c];
        if (ch === ".") continue;
        const p = DPAL[ch];
        for (let a = 0; a < k; a++) {
          const x = colX(c) + a + wob;
          if (inG(x, y) && y < shoreRow[x]) blendCol(y * C + x, p[0], p[1], p[2], fade);
        }
      }
    }
    // su çizgisi
    for (let c = 1; c <= 21; c++) for (let a = 0; a < k; a++) {
      const x = colX(c) + a;
      if (inG(x, base)) blendCol(base * C + x, 230, 245, 255, 0.35);
    }
  }

  function drawRings() {
    for (const g of rings) {
      const rx = g.r, ry = g.r * 0.35, a = g.life * 0.55;
      const n = Math.max(8, Math.round(rx * 5));
      for (let k = 0; k < n; k++) {
        const t = (k / n) * Math.PI * 2;
        const x = Math.round(g.x + Math.cos(t) * rx), y = Math.round(g.y + Math.sin(t) * ry);
        if (inG(x, y) && y >= hz && y < shoreRow[x]) blendCol(y * C + x, 235, 248, 255, a);
      }
    }
  }

  const HEART = [".X.X.", "XXXXX", ".XXX.", "..X.."];
  function drawParticles() {
    for (const p of parts) {
      const x = Math.round(p.x), y = Math.round(p.y);
      if (!inG(x, y)) continue;
      const i = y * C + x, c = p.c;
      if (p.t === 3) {
        const tw = 0.5 + 0.5 * Math.sin(T * 4 + p.ph);
        for (let b = 0; b < PS; b++) for (let a = 0; a < PS; a++) {
          if (!inG(x + a, y + b)) continue;
          const ii = (y + b) * C + x + a;
          blendCol(ii, c[0], c[1], c[2], 0.5 + 0.5 * tw);
          EM[ii] = Math.max(EM[ii], 0.6 * tw);
        }
        continue;
      }
      setCol(i, c[0], c[1], c[2]);
      if (p.t === 2 || (p.t === 1 && p.big)) {
        const ox = Math.sin(T * 3 + p.ph) > 0 ? 1 : 0;
        const x2 = x + ox, y2 = y + 1 - ox;
        if (inG(x2, y2)) setCol(y2 * C + x2, c[0] * 0.85, c[1] * 0.85, c[2] * 0.85);
      }
      if (p.t === 0 && p.big) {
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inG(x + ax, y + ay)) blendCol((y + ay) * C + x + ax, 255, 255, 255, 0.55);
      }
    }
    for (const h of hearts) {
      const x0 = Math.round(h.x), y0 = Math.round(h.y);
      for (let r = 0; r < 4 * PS; r++) for (let c = 0; c < 5 * PS; c++) {
        if (HEART[(r / PS) | 0][(c / PS) | 0] !== "X" || !inG(x0 + c, y0 + r)) continue;
        const i = (y0 + r) * C + x0 + c;
        blendCol(i, 255, 96, 140, h.life);
        EM[i] = Math.max(EM[i], 0.3 * h.life);
      }
    }
  }

  function rayPass() {
    const rs = P.rayStr;
    if (rs < 0.02) return;
    const rc = P.ray;
    for (let y = 0; y < R; y++) {
      const v = y / R;
      const fade = sstep(0.02, 0.18, v) * (1 - sstep(0.55, 0.95, v)) * rs;
      if (fade < 0.01) continue;
      for (let x = 0; x < C; x++) {
        const s = x * 0.83 + y * 0.56;
        const ray = sstep(0.6, 0.86, vn1(s * 0.06 + T * 0.035, 77));
        if (ray <= 0) continue;
        const a = ray * fade * 0.15;
        const j = (y * C + x) << 2;
        col[j] += rc[0] * a; col[j + 1] += rc[1] * a; col[j + 2] += rc[2] * a;
      }
    }
  }

  function compose() {
    skyPass();
    treePass(0, hz);
    lakeAndGround();
    drawLilies();
    treePass(hz, R);
    drawReeds();
    drawDock();
    drawRings();
    drawDuck();
    rayPass();
    drawParticles();
    glowPass(0.94, 4);
  }

  // parlama katmanı: belirgin parlak hücreler + açıkça ışık saçanlar
  function glowPass(th, k) {
    for (let i = 0, j = 0; i < N; i++, j += 4) {
      const lum = (col[j] * 0.3 + col[j + 1] * 0.59 + col[j + 2] * 0.11) / 255;
      const e = Math.min(1, EM[i] + Math.max(0, lum - th) * k);
      emi[j] = col[j]; emi[j + 1] = col[j + 1]; emi[j + 2] = col[j + 2]; emi[j + 3] = e * 255;
    }
  }

  // video (ya da yüklenene kadar kapak resmi) hücrelere küçültülür: ekranı kaplayacak şekilde kırpılır
  const srcCv = mk(), sctx = srcCv.getContext("2d", { willReadFrequently: true });
  const GAM = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) GAM[v] = 255 * Math.pow(v / 255, 1.1) * 1.06;
  function composeVideo() {
    const src = vidReady && video && video.readyState >= 2 ? video : posterReady ? poster : null;
    if (src) {
      const w0 = src.videoWidth || src.naturalWidth, h0 = src.videoHeight || src.naturalHeight;
      const sa = w0 / h0, da = C / R;
      let sx = 0, sy = 0, sw = w0, sh = h0;
      if (sa > da) { sw = h0 * da; sx = (w0 - sw) / 2; } else { sh = w0 / da; sy = (h0 - sh) / 2; }
      sctx.imageSmoothingEnabled = true;
      sctx.imageSmoothingQuality = "high";
      sctx.drawImage(src, sx, sy, sw, sh, 0, 0, C, R);
      const s = sctx.getImageData(0, 0, C, R).data;
      // keskinleştir (3x3 ortalamaya göre farkı büyüt), doygunluk ve hafif koyu gölgeler
      for (let y = 0; y < R; y++) {
        const y0 = y > 0 ? y - 1 : 0, y1 = y < R - 1 ? y + 1 : y;
        for (let x = 0; x < C; x++) {
          const x0 = x > 0 ? x - 1 : 0, x1 = x < C - 1 ? x + 1 : x;
          const i = y * C + x, j = i << 2;
          let br = 0, bg = 0, bb = 0;
          for (let yy = y0; yy <= y1; yy++) {
            for (let xx = x0; xx <= x1; xx++) { const k = (yy * C + xx) << 2; br += s[k]; bg += s[k + 1]; bb += s[k + 2]; }
          }
          const nb = (y1 - y0 + 1) * (x1 - x0 + 1);
          let r = s[j] + (s[j] - br / nb) * 0.9, g = s[j + 1] + (s[j + 1] - bg / nb) * 0.9, b = s[j + 2] + (s[j + 2] - bb / nb) * 0.9;
          const l = r * 0.3 + g * 0.59 + b * 0.11;
          r = l + (r - l) * 1.3; g = l + (g - l) * 1.3; b = l + (b - l) * 1.3;
          col[j] = GAM[clamp(r | 0, 0, 255)]; col[j + 1] = GAM[clamp(g | 0, 0, 255)]; col[j + 2] = GAM[clamp(b | 0, 0, 255)];
          EM[i] = 0;
        }
      }
    } else {
      for (let i = 0, j = 0; i < N; i++, j += 4) { col[j] = 8; col[j + 1] = 14; col[j + 2] = 12; EM[i] = 0; }
    }
    drawRings();
    drawDuck();
    drawParticles();
    glowPass(0.9, 2.5);
  }
  function refresh() {
    if (MODE === "orman") composeVideo(); else { seasonTick(0); compose(); }
    render();
  }

  // ---------- çiz ----------
  function makeDots() {
    const s = Math.round(d * dpr);
    tile.width = tile.height = s;
    tctx.clearRect(0, 0, s, s);
    tctx.fillStyle = "#fff";
    tctx.beginPath();
    tctx.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
    tctx.fill();
    dotPat = ctx.createPattern(tile, "repeat");
  }
  function render() {
    cctx.putImageData(img, 0, 0);
    ectx.putImageData(emImg, 0, 0);
    gactx.clearRect(0, 0, glowA.width, glowA.height);
    gactx.drawImage(emiCv, 0, 0, glowA.width, glowA.height);
    gbctx.clearRect(0, 0, glowB.width, glowB.height);
    gbctx.drawImage(glowA, 0, 0, glowB.width, glowB.height);
    const w = cv.width, h = cv.height;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(colCv, 0, 0, w, h);
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = dotPat;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "destination-over";
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 0.22;
    ctx.drawImage(colCv, 0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.45;
    ctx.drawImage(glowA, 0, 0, w, h);
    ctx.globalAlpha = 0.6;
    ctx.drawImage(glowB, 0, 0, w, h);
    ctx.restore();
  }

  // ---------- parçacıklar ----------
  const PETAL = [[255, 182, 212], [255, 222, 236], [250, 150, 190]];
  const LEAF = [[226, 96, 34], [244, 160, 50], [190, 60, 30], [250, 200, 80]];
  function pickType() {
    const w = [P.nSnow, P.nPetal, P.nLeaf, P.nMote], s = w[0] + w[1] + w[2] + w[3];
    let r = Math.random() * s;
    for (let k = 0; k < 4; k++) { if ((r -= w[k]) <= 0) return k; }
    return 0;
  }
  function spawn(p, top) {
    p.t = pickType();
    p.ph = Math.random() * 6.28;
    p.vx = 0; p.vy = 0;
    p.big = Math.random() < 0.2;
    p.x = Math.random() * C;
    p.y = top ? -2 - Math.random() * 6 : Math.random() * R;
    if (p.t === 3) { p.y = Math.random() * R * 0.75; p.life = 1; }
    p.base = p.t === 0 ? 0.12 + Math.random() * 0.2 : p.t === 1 ? 0.07 + Math.random() * 0.07 : p.t === 2 ? 0.1 + Math.random() * 0.1 : 0;
    p.c = p.t === 0 ? [255, 255, 255] : p.t === 1 ? PETAL[(Math.random() * 3) | 0] : p.t === 2 ? LEAF[(Math.random() * 4) | 0] : [255, 230, 150];
    // yapraklar ve yapraklar ağaçtan düşer
    if ((p.t === 1 || p.t === 2) && top && Math.random() < 0.7) { p.x = canX0 + Math.random() * (canX1 - canX0); p.y = Math.random() * hz * 0.6; }
    return p;
  }
  function stepParticles() {
    const want = Math.round((C * R) / ((MODE === "orman" ? 260 : P.nSnow > 0.5 ? 70 : P.nMote > 0.6 ? 95 : 120) * PS * PS));
    while (parts.length < want) parts.push(spawn({}, false));
    if (parts.length > want) parts.length = want;
    const px = ptr.x / d, py = ptr.y / d, RAD = 7 * PS;
    for (const p of parts) {
      p.ph += 0.05;
      if (ptr.in) {
        const dx = p.x - px, dy = p.y - py, d2 = dx * dx + dy * dy;
        if (d2 < RAD * RAD && d2 > 0.01) { const dd = Math.sqrt(d2), k = (1 - dd / RAD) * 0.35; p.vx += (dx / dd) * k; p.vy += (dy / dd) * k; }
      }
      p.vx *= 0.9; p.vy *= 0.9;
      if (p.t === 3) {
        p.x += p.vx + (Math.sin(p.ph * 0.7) * 0.05 + wind * 0.05) * PS;
        p.y += p.vy + Math.cos(p.ph * 0.5) * 0.04 * PS;
        if (Math.random() < 0.002) spawn(p, false);
      } else {
        const swayA = p.t === 0 ? 0.08 : 0.2;
        p.x += p.vx + Math.sin(p.ph) * swayA + wind * (p.t === 0 ? 0.15 : 0.25);
        p.y += p.vy + p.base;
      }
      if (p.y > R + 2 || p.x < -4 || p.x > C + 4 || (p.t !== 3 && p.y > shoreRow[clamp(Math.round(p.x), 0, C - 1)] + 2 && Math.random() < 0.08)) spawn(p, true);
    }
    for (let k = rings.length - 1; k >= 0; k--) { const g = rings[k]; g.r += 0.18 * PS; g.life -= 0.02; if (g.life <= 0) rings.splice(k, 1); }
    for (let k = hearts.length - 1; k >= 0; k--) { const h = hearts[k]; h.y -= 0.15 * PS; h.x += Math.sin(T * 3 + h.ph) * 0.08 * PS; h.life -= 0.015; if (h.life <= 0) hearts.splice(k, 1); }
  }

  function stepDuck() {
    const standing = P.frozen > 0.5;
    const minX = MODE === "orman" ? Math.round(C * (portrait ? 0.12 : 0.38)) : Math.round(C * (portrait ? 0.18 : 0.33));
    const maxX = MODE === "orman" ? Math.max(minX + 6, Math.round(C * (portrait ? 0.88 : 0.66)) - DW * PS) : Math.max(minX + 6, dockX0 - DW - 2);
    if (duck.x === 0) duck.x = mix(minX, maxX, 0.5);
    if (duck.hop > 0) duck.hop--;
    if (duck.blink > 0) duck.blink--;
    else if (--duck.nextBlink <= 0) { duck.blink = 4; duck.nextBlink = 70 + Math.random() * 110; }
    if (duck.pause > 0) { duck.pause--; return; }
    const sp = (standing ? 0.05 : 0.07) * PS;
    duck.x += duck.dir * sp;
    if (standing) duck.step++;
    if (duck.x > maxX) { duck.x = maxX; duck.dir = -1; duck.pause = 60 + Math.random() * 90; }
    if (duck.x < minX) { duck.x = minX; duck.dir = 1; duck.pause = 60 + Math.random() * 90; }
    if (!standing && --duck.wake <= 0) {
      duck.wake = 26;
      const rear = duck.dir > 0 ? duck.x + 2 * PS : duck.x + (DW - 3) * PS;
      rings.push({ x: rear, y: waterRow + 1, r: 1, life: 0.8 });
    }
    if (Math.random() < 0.002) { duck.pause = 50 + Math.random() * 80; if (Math.random() < 0.5) duck.dir *= -1; }
  }

  let quackTimer = 0;
  function sayQuack() {
    duck.hop = 12;
    for (let k = 0; k < 3; k++) hearts.push({ x: duck.x + (10 + k * 3 + Math.random() * 2) * PS, y: (P.frozen > 0.5 ? standRow - FEET * PS : waterRow - WATERLINE * PS) + (1 - k * 2) * PS, life: 1, ph: Math.random() * 6 });
    if (!quack) return;
    const lang = window.i18n && window.i18n.lang === "en" ? "en" : "tr";
    const s = outfit();
    const extra = lang === "en" ? ["Spring!", "Lovely sun!", "Leaves everywhere!", "It's cold out here!"][s] : ["Bahar geldi!", "Güneş ne güzel!", "Yapraklar dökülüyor!", "Burası çok soğuk!"][s];
    const words = (lang === "en" ? ["Quack!", "Quack quack!", "Hi!"] : ["Vak!", "Vak vak!", "Selam!"]).concat([extra]);
    quack.textContent = words[Math.floor(Math.random() * words.length)];
    const top = (P.frozen > 0.5 ? standRow - FEET * PS : waterRow - WATERLINE * PS) + PS;
    quack.style.left = (duck.x + (duck.dir > 0 ? 18 : 6) * PS) * d + "px";
    quack.style.top = top * d + "px";
    quack.classList.remove("on");
    void quack.offsetWidth;
    quack.classList.add("on");
    clearTimeout(quackTimer);
    quackTimer = setTimeout(() => quack.classList.remove("on"), 1400);
  }

  function duckHit(cx, cy) {
    const standing = P.frozen > 0.5;
    const top = standing ? standRow - FEET * PS : waterRow - WATERLINE * PS;
    const bot = standing ? standRow : waterRow;
    return cx >= duck.x && cx < duck.x + DW * PS && cy >= top && cy <= bot;
  }

  // ---------- olaylar ----------
  let lastX = null;
  addEventListener("pointermove", (e) => {
    const r = desk.getBoundingClientRect();
    ptr.x = e.clientX - r.left;
    ptr.y = e.clientY - r.top;
    ptr.in = ptr.y < r.height;
    if (lastX !== null) ptr.vx += (e.clientX - lastX) * 0.5;
    ptr.vx = clamp(ptr.vx, -60, 60);
    lastX = e.clientX;
    if (e.target === cv) cv.style.cursor = duckHit(ptr.x / d, ptr.y / d) ? "pointer" : "";
  }, { passive: true });
  document.addEventListener("pointerleave", () => { ptr.in = false; ptr.x = ptr.y = -9999; lastX = null; });
  addEventListener("blur", () => { ptr.in = false; });

  cv.addEventListener("click", (e) => {
    const r = desk.getBoundingClientRect();
    const cx = (e.clientX - r.left) / d, cy = (e.clientY - r.top) / d;
    const xi = clamp(Math.floor(cx), 0, C - 1);
    if (duckHit(cx, cy)) sayQuack();
    else if (MODE === "sahne" && cy < hz && CAN[Math.floor(cy) * C + xi] <= 0.4 && !BR[Math.floor(cy) * C + xi]) nextSeason();
    else if (cy >= hz && cy < shoreRow[xi]) { rings.push({ x: cx, y: cy, r: 0.5, life: 1 }); rings.push({ x: cx, y: cy, r: -1.5, life: 1 }); }
    else {
      for (let k = 0; k < 14; k++) {
        const p = spawn({}, false);
        p.x = cx; p.y = cy;
        const a = Math.random() * 6.28, v = 0.4 + Math.random() * 0.8;
        p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v - 0.4;
        parts.push(p);
      }
    }
    if (still.matches) refresh();
  });

  // ---------- boyut + döngü ----------
  function size() {
    const r = desk.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = clamp(Math.round((window.devicePixelRatio || 1) * 2) / 2, 1, 3);
    const p = W < H * 0.9;
    if (MODE === "orman") {
      // video: nokta boyu sabite yakın, sayısı ekranla artar (büyük ekranda daha çok ayrıntı)
      d = p ? clamp(Math.round(W / 130), 3, 5) : clamp(Math.round(W / 380), 4, 7);
      PS = Math.max(1, Math.round((p ? W * 0.28 : Math.min(W * 0.15, 240)) / (DW * d)));
    } else {
      d = p ? clamp(Math.round(W / 95), 4, 8) : clamp(Math.round(W / 175), 5, 12);
      PS = 1;
    }
    C = Math.ceil(W / d); R = Math.ceil(H / d); N = C * R;
    cv.width = Math.round(C * d * dpr); cv.height = Math.round(R * d * dpr);
    cv.style.width = C * d + "px"; cv.style.height = R * d + "px";
    cv.style.background = "#07090c";
    colCv.width = emiCv.width = C; colCv.height = emiCv.height = R;
    glowA.width = Math.ceil(W / 16); glowA.height = Math.ceil(H / 16);
    glowB.width = Math.ceil(W / 48); glowB.height = Math.ceil(H / 48);
    img = cctx.createImageData(C, R); col = img.data;
    emImg = ectx.createImageData(C, R); emi = emImg.data;
    for (let j = 3; j < col.length; j += 4) col[j] = 255;
    EM = new Float32Array(N); RND = new Float32Array(N); RND2 = new Float32Array(N); GTEX = new Float32Array(N);
    CAN = new Float32Array(N); BR = new Uint8Array(N);
    srcCv.width = C; srcCv.height = R;
    makeDots();
    if (MODE === "orman") { layoutVideo(); videoParams(); } else layout();
    duck.x = 0;
    parts = [];
    stepDuck();
    refresh();
  }

  let raf = 0, last = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < 32) return;
    last = t;
    T += 1 / 30;
    wind += (ptr.vx * 0.02 - wind) * 0.08;
    ptr.vx *= 0.85;
    if (MODE === "sahne") seasonTick(1 / 30);
    stepDuck();
    stepParticles();
    if (MODE === "orman") composeVideo(); else compose();
    render();
  }
  function start() {
    cancelAnimationFrame(raf);
    if (still.matches) { if (video) video.pause(); refresh(); }
    else { ensureVideo(); playVideo(); raf = requestAnimationFrame(frame); }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(raf); if (video) video.pause(); }
    else start();
  });
  still.addEventListener("change", start);
  let rt = 0;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(size, 80); });
  initMedia();
  size();
  start();
})();
