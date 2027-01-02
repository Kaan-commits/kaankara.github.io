/* =========================================================
   Mindfield sayfasındaki oynanabilir mini köprü.
   Oyunun kuralları küçültülmüş hâlde: 8 sıra, 3 tuzak türü.
   Harita 3 saniye görünür, sonra cama dokunarak ya da ok
   tuşlarıyla geçilir. En az bir yol her zaman açıktır.
   ========================================================= */
(function () {
  const root = document.getElementById("kopru");
  if (!root || !window.i18n) return;

  window.i18n.extend({
    tr: {
      "mk.idle": "Bu köprüyü geçebilir misin?",
      "mk.idlep": "Haritayı 3 saniye görürsün, sonra tuzaklar kaybolur.",
      "mk.start": "Başla",
      "mk.look": "Ezberle! {n}",
      "mk.go": "Koş! Cama dokun",
      "mk.row": "{n} / {m} sıra",
      "mk.bomb": "Bomba! 3 sıra geri",
      "mk.ice": "Buz! 2 sıra ileri",
      "mk.fell": "Düştün!",
      "mk.fellp": "{n} sıra geçtin. Tuzaklar buradaydı.",
      "mk.again": "Tekrar dene",
      "mk.won": "Karşıya geçtin!",
      "mk.wonp": "Oyunda 16 sıra var ve tuzakları rakibin kuruyor.",
      "mk.new": "Yeni köprü",
      "mk.tile": "Sıra {n}, {c} cam",
      "mk.c0": "sol", "mk.c1": "orta", "mk.c2": "sağ",
      "mk.finish": "Bitiş",
    },
    en: {
      "mk.aria": "Mini Mindfield: glass bridge",
      "mk.eye": "Eye",
      "mk.modes": "How do you want to play?",
      "mk.more": "What else is in the game?",
      "mk.m1": "Normal", "mk.m2": "Mountain", "mk.m3": "Volcano", "mk.m4": "Canyon",
      "mk.idle": "Can you cross this bridge?",
      "mk.idlep": "You see the map for 3 seconds, then the traps disappear.",
      "mk.start": "Start",
      "mk.look": "Memorize! {n}",
      "mk.go": "Run! Tap the glass",
      "mk.row": "Row {n} / {m}",
      "mk.bomb": "Bomb! Back 3 rows",
      "mk.ice": "Ice! Forward 2 rows",
      "mk.fell": "You fell!",
      "mk.fellp": "Rows crossed: {n}. Here's where the traps were.",
      "mk.again": "Try again",
      "mk.won": "You made it!",
      "mk.wonp": "The real game has 16 rows, and your rival sets the traps.",
      "mk.new": "New bridge",
      "mk.tile": "Row {n}, {c} glass",
      "mk.c0": "left", "mk.c1": "middle", "mk.c2": "right",
      "mk.finish": "Finish",
    },
  });
  window.i18n.apply();

  const ROWS = 8, COLS = 3, LOOK = 3;
  const t = (k, v = {}) => window.i18n.t("mk." + k).replace(/\{(\w)\}/g, (_, n) => v[n]);
  const $ = (id) => document.getElementById(id);
  const plane = $("kPlane"), layer = $("kLayer"), bar = $("kBar"), rowText = $("kRow");
  const bubble = $("kBubble"), peek = $("kPeek"), panel = $("kPanel"), go = $("kGo");
  const rnd = (n) => Math.floor(Math.random() * n);

  const ART = {
    glass: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 20L4 5M20 20L36 7M20 20L3 27M20 20l5 18M20 20l17 8M20 20L19 2M11 12l9-4 9 5M10 24l2 9 11-1 8-8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M15 17l6-2 3 5-6 3z" fill="#dfe6ee"/></svg>',
    ice: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M9 20l11-9 11 9M9 31l11-9 11 9" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>',
    bomb: "",
  };
  const BOMB = '<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M24 12l4-6" stroke="#8b8fa3" stroke-width="4" stroke-linecap="round"/><circle cx="30" cy="5" r="4.5" fill="#ffb032"/><circle cx="20" cy="28" r="17" fill="#20222f"/><ellipse cx="14" cy="21" rx="4" ry="3" fill="#fff" opacity=".75" transform="rotate(-35 14 21)"/></svg>';
  const RUNNER = '<svg viewBox="0 0 40 62" aria-hidden="true"><ellipse cx="20" cy="57" rx="19" ry="5" fill="#0b0e28" opacity=".35"/><path d="M3 54V30a17 17 0 0 1 34 0v24c0 5-34 5-34 0z" fill="#3b95ea"/><path d="M3 54V37c6 4 28 4 34 0v17c0 5-34 5-34 0z" fill="#2f80d0"/><path d="M9 29a11 11 0 0 1 7-9" stroke="#9fd0ff" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M9 17L7 4l7 6 6-9 6 9 7-6-2 13c-5 3-17 3-22 0z" fill="#ffc93b"/><path d="M9 17c5 3 17 3 22 0l.5-4c-6 3-17 3-23 0z" fill="#d99a14"/></svg>';

  let map, tiles = [], bombs, runner, pos, state = "idle", best = 0, run = 0, busy = false, left = 0, said = null;

  /* ---------- Harita: önce güvenli yol, sonra yolun dışına tuzak ---------- */
  function build() {
    const safe = Array.from({ length: ROWS }, () => new Set());
    let c = rnd(COLS);
    for (let r = 0; r < ROWS; r++) {
      safe[r].add(c);
      if (r && r < ROWS - 1 && Math.random() < 0.55) {
        const d = c === 0 ? 1 : c === COLS - 1 ? -1 : Math.random() < 0.5 ? 1 : -1;
        c += d;
        safe[r].add(c);
      }
    }
    const spots = [];
    for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) if (!safe[r].has(k)) spots.push([r, k]);
    for (let i = spots.length - 1; i > 0; i--) { const j = rnd(i + 1); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const kinds = ["bomb", "bomb", "ice", "glass", "glass", "glass", "glass", "glass", "glass"];
    const trap = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    spots.slice(0, kinds.length).forEach(([r, k], i) => (trap[r][k] = kinds[i]));
    // Dik duran bomba arkasındaki camı kapatır; orada tuzak bırakma ki harita okunabilsin
    for (let r = 0; r < ROWS - 1; r++) for (let k = 0; k < COLS; k++) if (trap[r][k] === "bomb") trap[r + 1][k] = null;
    map = { trap, safe };
  }

  function draw() {
    plane.textContent = "";
    layer.textContent = "";
    bombs = new Map();
    tiles = [];
    const finish = document.createElement("button");
    finish.type = "button";
    finish.className = "pad finish";
    plane.append(finish);
    for (let r = ROWS - 1; r >= 0; r--) {
      tiles[r] = [];
      for (let c = 0; c < COLS; c++) {
        const b = document.createElement("button");
        const kind = map.trap[r][c];
        b.type = "button";
        b.className = "tile" + (kind ? " t-" + kind : "");
        if (kind) b.innerHTML = ART[kind];
        plane.append(b);
        tiles[r][c] = b;
        if (kind === "bomb") {
          const el = document.createElement("div");
          el.className = "bomb";
          el.innerHTML = BOMB;
          layer.append(el);
          bombs.set(b, el);
        }
      }
    }
    tiles[ROWS] = [finish, finish, finish];
    const start = document.createElement("div");
    start.className = "pad start";
    plane.append(start);
    tiles[-1] = [start, start, start];
    runner = document.createElement("div");
    runner.className = "runner";
    runner.innerHTML = RUNNER;
    layer.append(runner);
    pos = { r: -1, c: 1 };
    best = 0;
    layout();
    label();
  }

  /* ---------- Yerleşim: eğik camların ekrandaki yerini ölç ---------- */
  function spot(r, c) {
    const box = root.getBoundingClientRect();
    const q = tiles[r][c].getBoundingClientRect();
    const pad = r < 0 || r >= ROWS;
    const w = pad ? q.width / 3.2 : q.width;
    const x = pad ? q.left + q.width / 2 + (c - 1) * w : q.left + q.width / 2;
    return { x: x - box.left, y: q.top + q.height * 0.72 - box.top, w };
  }
  function put(el, r, c, size) {
    const s = spot(r, c), w = s.w * size;
    el.style.width = w + "px";
    el.style.translate = `${s.x - w / 2}px calc(${s.y}px - 100%)`;
  }
  function layout() {
    bombs.forEach((el, b) => {
      for (let r = 0; r < ROWS; r++) { const c = tiles[r].indexOf(b); if (c > -1) put(el, r, c, 0.5); }
    });
    put(runner, pos.r, pos.c, 0.46);
  }

  /* ---------- Yazılar ---------- */
  function say(key, v) {
    said = key ? [key, v] : null;
    bubble.hidden = !key;
    if (key) bubble.textContent = t(key, v);
  }
  function label() {
    rowText.textContent = t("row", { n: Math.min(best, ROWS), m: ROWS });
    bar.style.width = (Math.min(best, ROWS) / ROWS) * 100 + "%";
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) tiles[r][c].setAttribute("aria-label", t("tile", { n: r + 1, c: t("c" + c) }));
    tiles[ROWS][0].setAttribute("aria-label", t("finish"));
    const k = { idle: ["idle", "idlep", "start"], fell: ["fell", "fellp", "again"], won: ["won", "wonp", "new"] }[state];
    panel.hidden = !k;
    if (k) {
      $("kTitle").textContent = t(k[0]);
      $("kText").textContent = t(k[1], { n: best });
      go.textContent = t(k[2]);
    }
    peek.hidden = state !== "run" && state !== "look";
    peek.disabled = state !== "run" || left === 0;
    peek.querySelector("b").textContent = left;
    root.classList.toggle("run", state === "run");
    for (let r = 0; r <= ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (r === ROWS && c) break;
      const can = state === "run" && near(r, r === ROWS ? pos.c : c);
      tiles[r][c].classList.toggle("can", can);
      tiles[r][c].tabIndex = can ? 0 : -1;
    }
  }
  function traps(on) {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (map.trap[r][c]) tiles[r][c].classList.toggle("show", on);
    bombs.forEach((el, b) => el.classList.toggle("show", on && !b.classList.contains("gone")));
  }

  /* ---------- Oyun ---------- */
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const near = (r, c) =>
    pos.r < 0 ? r === 0 : Math.abs(r - pos.r) + Math.abs(c - pos.c) === 1;

  async function start() {
    const id = ++run;
    build();
    left = 1;
    busy = false;
    state = "look";
    draw();
    traps(true);
    root.focus({ preventScroll: true });
    for (let n = LOOK; n > 0; n--) {
      say("look", { n });
      await wait(1000);
      if (id !== run) return;
    }
    traps(false);
    state = "run";
    say("go");
    label();
  }

  function end(how) {
    state = how;
    say(null);
    traps(true);
    label();
    go.focus({ preventScroll: true });
  }

  function hop(r, c) {
    pos = { r, c };
    best = Math.max(best, r + 1);
    runner.classList.remove("hop");
    void runner.offsetWidth;
    runner.classList.add("hop");
    put(runner, r, c, 0.46);
  }

  async function tap(r, c) {
    if (state !== "run" || busy || !near(r, c)) return;
    const id = run;
    let reached = best;
    busy = true;
    say(null);
    hop(r, c);
    label();
    await wait(210);
    if (id !== run) return;
    while (true) {
      if (pos.r >= ROWS) {
        best = ROWS;
        runner.classList.remove("hop");
        runner.classList.add("win");
        end("won");
        break;
      }
      const b = tiles[pos.r] && tiles[pos.r][pos.c];
      const kind = pos.r < 0 ? null : b.classList.contains("gone") ? "glass" : map.trap[pos.r][pos.c];
      if (!kind) break;
      if (kind !== "glass") reached = best;
      if (kind === "glass") {
        best = Math.max(reached, pos.r);
        b.classList.add("gone");
        runner.classList.remove("hop");
        runner.classList.add("fall");
        await wait(560);
        if (id !== run) return;
        end("fell");
        break;
      }
      if (kind === "bomb") {
        say("bomb");
        const s = spot(pos.r, pos.c), boom = document.createElement("div");
        boom.className = "boom";
        boom.style.cssText = `width:${s.w}px;height:${s.w}px;translate:${s.x - s.w / 2}px ${s.y - s.w * 0.8}px`;
        layer.append(boom);
        setTimeout(() => boom.remove(), 450);
        b.classList.add("gone");
        bombs.get(b).classList.remove("show");
        const back = pos.r - 3;
        await wait(220);
        if (id !== run) return;
        // Geri düşülen sırada hep sağlam bir cama in
        hop(Math.max(back, -1), back < 0 || map.safe[back].has(pos.c) ? pos.c : [...map.safe[back]][0]);
      } else {
        say("ice");
        b.classList.add("show");
        await wait(260);
        if (id !== run) return;
        hop(Math.min(pos.r + 2, ROWS), pos.c);
      }
      label();
      await wait(260);
      if (id !== run) return;
    }
    busy = false;
    if (state === "run") label();
  }

  // Uzaktaki camlar küçük: dokunuşu, gidilebilecek en yakın cama say
  root.addEventListener("click", (e) => {
    if (state !== "run" || busy || e.target.closest(".peek, .panel")) return;
    const box = root.getBoundingClientRect();
    const key = e.detail === 0 && e.target.closest("button");
    let pick = null, min = Infinity;
    for (let r = 0; r <= ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!near(r, c)) continue;
      const s = spot(r, c);
      const d = key ? (tiles[r][c] === key ? 0 : Infinity) : Math.hypot(e.clientX - box.left - s.x, e.clientY - box.top - s.y) / s.w;
      if (d < min) { min = d; pick = [r, c]; }
    }
    if (pick && min < 1.2) tap(...pick);
  });
  go.addEventListener("click", start);
  peek.addEventListener("click", async () => {
    if (state !== "run" || !left) return;
    const id = run;
    left = 0;
    traps(true);
    label();
    root.focus({ preventScroll: true });
    await wait(900);
    if (id === run && state === "run") traps(false);
  });
  root.addEventListener("keydown", (e) => {
    const d = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!d || state !== "run") return;
    e.preventDefault();
    if (busy) return;
    const c = pos.c + d[1];
    if (c < 0 || c >= COLS) return;
    if (pos.r < 0 && !d[0]) return hop(-1, c);
    const r = pos.r + d[0];
    if (r >= 0) tap(r, c);
  });
  document.addEventListener("langchange", () => { label(); if (said) say(...said); });
  new ResizeObserver(layout).observe(root);

  build();
  draw();
  traps(true);
})();
