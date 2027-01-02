/* =========================================================
   Komparsita sayfasındaki oynanabilir mini el.
   Bota karşı 10 kart: karo ve maçadan A, 2, 3, 4, 5.
   Açılan kart kısa süre görünür, sonra akılda tutulur.
   Puanlar oyundaki gibi: tam 120, değer 50, tür 30; bir kez X3.
   ========================================================= */
(function () {
  const root = document.getElementById("masa");
  if (!root || !window.i18n) return;

  window.i18n.extend({
    tr: {
      "kt.idle": "Bota karşı 10 kart",
      "kt.idlep": "Destede karo ve maçadan A, 2, 3, 4, 5 var. Açılan kartları aklında tut, sıradakini tahmin et.",
      "kt.start": "Oyna",
      "kt.pick": "Sıra sende",
      "kt.think": "Sıra botta",
      "kt.yg": "Tahminin: {c}",
      "kt.bg": "Bot dedi ki: {c}",
      "kt.was": "{g}, çıkan {c}. {p} puan",
      "kt.win": "Kazandın!", "kt.lose": "Bot kazandı", "kt.tie": "Berabere!",
      "kt.winp": "{a} – {b}. Oyunda 52 kartlık desteler ve gerçek rakipler var.",
      "kt.losep": "{a} – {b}. Son kartlar hafızana kalıyor, bir el daha?",
      "kt.again": "Bir el daha",
      "kt.s0": "Karo", "kt.s1": "Maça",
      "kt.ok": "Onayla", "kt.x3": "X3 çarpan, elde bir kez",
    },
    en: {
      "kt.aria": "Mini Komparsita: 10 cards against the bot",
      "kt.you": "You",
      "kt.modes": "How do you want to play?",
      "kt.off": "Offline",
      "kt.offp": "Matches of 13, 26 or 52 cards against the bot. A quick hand or a long strategy match.",
      "kt.t1": "New Year", "kt.t2": "Gingerbread", "kt.t3": "Classic", "kt.t4": "Retro",
      "kt.idle": "10 cards against the bot",
      "kt.idlep": "The deck holds A, 2, 3, 4, 5 of diamonds and spades. Remember what's been played and guess the next card.",
      "kt.start": "Play",
      "kt.pick": "Your turn",
      "kt.think": "Bot's turn",
      "kt.yg": "Your guess: {c}",
      "kt.bg": "Bot says: {c}",
      "kt.was": "{g}, it was {c}. {p} points",
      "kt.win": "You win!", "kt.lose": "The bot wins", "kt.tie": "It's a tie!",
      "kt.winp": "{a} – {b}. The full game has 52-card decks and real opponents.",
      "kt.losep": "{a} – {b}. The last cards come down to memory. Another hand?",
      "kt.again": "Another hand",
      "kt.s0": "Diamonds", "kt.s1": "Spades",
      "kt.ok": "Confirm", "kt.x3": "X3 multiplier, once per hand",
    },
  });
  window.i18n.apply();

  const t = (k, v = {}) => window.i18n.t("kt." + k).replace(/\{(\w)\}/g, (_, n) => v[n]);
  const $ = (id) => document.getElementById(id);
  const turn = $("mTurn"), card = $("mCard"), front = $("mFront"), pop = $("mPop"), deckEl = $("mDeck");
  const pick = $("mPick"), x3 = $("mX3"), ok = $("mOk"), panel = $("mPanel"), go = $("mGo");
  const suits = [...pick.querySelectorAll("[data-s]")], vals = [...pick.querySelectorAll("[data-v]")];
  const NAMES = ["A", "2", "3", "4", "5"], SIGN = ["♦", "♠"], BOT_MEMORY = 0.6;
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const name = (c) => SIGN[c.s] + "\uFE0E" + NAMES[c.v];
  const long = (c) => t("s" + c.s) + " " + NAMES[c.v];
  const pts = (n) => (n > 0 ? "+" + n : n < 0 ? "−" + -n : "0");

  /* ---------- Kart çizimi ---------- */
  const PATH = ["M0-10L7.5 0 0 10-7.5 0z", "M0-10C-3-5.5-9-2.5-9 2a4.3 4.3 0 0 0 7.6 2.7C-1.5 7-2.2 8.7-3.5 10h7C2.2 8.7 1.5 7 1.4 4.7A4.3 4.3 0 0 0 9 2C9-2.5 3-5.5 0-10z"];
  const PIPS = [[[50, 77]], [[50, 42], [50, 112]], [[50, 42], [50, 77], [50, 112]], [[34, 42], [66, 42], [34, 112], [66, 112]], [[34, 42], [66, 42], [50, 77], [34, 112], [66, 112]]];
  function face(c) {
    const col = c.s ? "#1d2430" : "#cf1224";
    const mark = (x, y, k, r = 0) => `<path d="${PATH[c.s]}" transform="translate(${x} ${y}) rotate(${r}) scale(${k})"/>`;
    const corner = `<text x="14" y="26" text-anchor="middle" font-size="25" font-family="Georgia,serif" font-weight="700">${NAMES[c.v]}</text>` + mark(14, 39, 0.85);
    front.innerHTML = `<svg viewBox="0 0 100 154.5" aria-hidden="true"><rect x="26" y="24" width="48" height="106" fill="#fbfdff"/><g fill="${col}">${corner}<g transform="rotate(180 50 77.25)">${corner}</g>${PIPS[c.v].map(([x, y]) => mark(x, y, c.v ? 1.1 : 2.3, y > 80 ? 180 : 0)).join("")}</g></svg>`;
  }

  /* ---------- El ---------- */
  let deck = [], i = 0, score = [0, 0], has = [true, true], memory, guess = {}, useX3 = false, state = "idle", run = 0, line = null;

  function points(g, c, x) {
    const s = g.s === c.s, v = g.v === c.v;
    const p = s && v ? 120 : v ? 50 : s ? 30 : 0;
    return x ? (p ? p * 3 : -30) : p;
  }
  function say(fn, you) {
    line = fn;
    turn.textContent = fn ? fn() : "";
    turn.classList.toggle("you", !!you);
  }
  function draw() {
    const mine = state === "you";
    root.classList.toggle("idle", state === "idle" || state === "end");
    $("mYouPt").textContent = score[0];
    $("mBotPt").textContent = score[1];
    $("mYou").classList.toggle("now", mine);
    $("mBot").classList.toggle("now", state === "bot");
    const left = state === "idle" ? 10 : deck.length - i;
    $("mLeft").textContent = left;
    deckEl.classList.toggle("last", left === 1);
    deckEl.classList.toggle("empty", left === 0);
    pick.classList.toggle("off", !mine);
    suits.forEach((b, k) => { b.disabled = !mine; b.setAttribute("aria-pressed", guess.s === k); b.setAttribute("aria-label", t("s" + k)); });
    vals.forEach((b, k) => { b.disabled = !mine; b.setAttribute("aria-pressed", guess.v === k); });
    x3.disabled = !mine || !has[0];
    x3.setAttribute("aria-pressed", useX3);
    x3.setAttribute("aria-label", t("x3"));
    x3.classList.toggle("used", !has[0] && !useX3);
    ok.disabled = !mine || guess.s == null || guess.v == null;
    ok.setAttribute("aria-label", t("ok"));
    panel.hidden = state !== "idle" && state !== "end";
    if (state === "idle") {
      $("mTitle").textContent = t("idle");
      $("mText").textContent = t("idlep");
      go.textContent = t("start");
    } else if (state === "end") {
      const d = score[0] - score[1];
      $("mTitle").textContent = t(d > 0 ? "win" : d < 0 ? "lose" : "tie");
      $("mText").textContent = t(d > 0 ? "winp" : "losep", { a: score[0], b: score[1] });
      go.textContent = t("again");
    }
  }

  async function reveal(who, g, x) {
    const id = run, c = deck[i++];
    state = "show";
    face(c);
    draw();
    card.className = "card";
    void card.offsetWidth;
    card.classList.add("open");
    await wait(560);
    if (id !== run) return false;
    const p = points(g, c, x);
    score[who] += p;
    pop.textContent = pts(p);
    pop.className = "pop " + (p > 0 ? "good" : p < 0 ? "bad" : "zero");
    void pop.offsetWidth;
    pop.classList.add("go");
    say(() => t(who ? "bg" : "yg", { c: name(g) + (x ? " X3" : "") }));
    turn.setAttribute("aria-label", t("was", { g: t(who ? "bg" : "yg", { c: long(g) }), c: long(c), p: pts(p) }));
    if (Math.random() < BOT_MEMORY) memory.add(c.s * 5 + c.v);
    draw();
    await wait(1700);
    if (id !== run) return false;
    turn.removeAttribute("aria-label");
    card.classList.remove("open");
    card.classList.add("away");
    await wait(360);
    return id === run;
  }

  function next() {
    guess = {};
    useX3 = false;
    if (i >= deck.length) {
      state = "end";
      say(null);
      draw();
      go.focus({ preventScroll: true });
      return;
    }
    // Bot başlar; son kart oyuncuya kalır, aklında tuttuysan kesin bilirsin
    if (i % 2) {
      state = "you";
      say(() => t("pick"), true);
      draw();
    } else bot();
  }

  async function bot() {
    const id = run;
    state = "bot";
    say(() => t("think"));
    draw();
    await wait(900);
    if (id !== run) return;
    const pool = [];
    for (let k = 0; k < 10; k++) if (!memory.has(k)) pool.push({ s: k < 5 ? 0 : 1, v: k % 5 });
    const g = pool[Math.floor(Math.random() * pool.length)];
    const x = has[1] && pool.length <= 3;
    if (x) has[1] = false;
    say(() => t("bg", { c: name(g) + (x ? " X3" : "") }));
    await wait(900);
    if (id !== run) return;
    if (await reveal(1, g, x)) next();
  }

  function start() {
    run++;
    deck = Array.from({ length: 10 }, (_, k) => ({ s: k < 5 ? 0 : 1, v: k % 5 }));
    for (let k = 9; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [deck[k], deck[j]] = [deck[j], deck[k]]; }
    i = 0;
    score = [0, 0];
    has = [true, true];
    memory = new Set();
    card.className = "card";
    next();
  }

  go.addEventListener("click", start);
  suits.forEach((b, k) => b.addEventListener("click", () => { guess.s = k; draw(); }));
  vals.forEach((b, k) => b.addEventListener("click", () => { guess.v = k; draw(); }));
  x3.addEventListener("click", () => { has[0] = false; useX3 = true; draw(); }); // oyundaki gibi geri alınamaz
  ok.addEventListener("click", async () => {
    if (state !== "you" || guess.s == null || guess.v == null) return;
    const g = { s: guess.s, v: guess.v };
    say(() => t("yg", { c: name(g) + (useX3 ? " X3" : "") }));
    if (await reveal(0, g, useX3)) next();
  });
  document.addEventListener("langchange", () => { draw(); if (line) turn.textContent = line(); });
  draw();
})();
