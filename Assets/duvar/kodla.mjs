// Duvar kağıdı videosu hazırlama: büyük bir videodan küçük, kesintisiz dönen MP4 + kapak resmi üretir.
// LED duvar kağıdı ekranı ~200 noktaya indirdiği için 384x216 yeterli; 4K bir video birkaç yüz KB'a iner.
// Videonun sonu, başına 1 saniyelik geçişle bağlanır: döngü dönerken atlama görünmez.
//
// Kullanım (depo kökünde):
//   1) python3 -m http.server 8765
//   2) node Assets/duvar/kodla.mjs kaynak.mp4 Assets/duvar/orman [genişlik=384] [yükseklik=216] [kbps=700]
//      -> Assets/duvar/orman.mp4 ve Assets/duvar/orman.jpg
// Gerekenler: Google Chrome (H.264 kaydı için), Node 22+.
// Kaynak videoyu depoya eklemeyin (GitHub 100 MB üstünü kabul etmez); yalnızca çıktılar eklenir.
import { spawn } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [SRC, OUT, VW = "384", VH = "216", KBPS = "700"] = process.argv.slice(2);
if (!SRC || !OUT) {
  console.log("kullanım: node Assets/duvar/kodla.mjs kaynak.mp4 Assets/duvar/isim [genişlik] [yükseklik] [kbps]");
  process.exit(1);
}
const PORT = process.env.PORT || "8765";
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const prof = mkdtempSync(join(tmpdir(), "duvar-kodla-"));
const ch = spawn(CHROME, [
  "--headless=new", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows", "--remote-debugging-port=9399", `--user-data-dir=${prof}`, "about:blank",
], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0;
const pend = new Map();
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
};

try {
  let list;
  for (let k = 0; k < 40; k++) {
    try { list = await (await fetch("http://127.0.0.1:9399/json")).json(); if (list.find((t) => t.type === "page")) break; } catch { /* bekle */ }
    await sleep(250);
  }
  ws = new WebSocket(list.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d.result); pend.delete(d.id); } };
  await send("Page.navigate", { url: `http://localhost:${PORT}/` });
  await sleep(500);
  const url = `http://localhost:${PORT}/${SRC.replace(/^\.?\//, "")}`;
  const t0 = Date.now();

  // 1) kareleri küçültüp belleğe al (video önce tamamen indirilir: basit sunucular ileri sarmayı desteklemez)
  const n = await ev(`(async () => {
    const W = ${VW}, H = ${VH}, FPS = 30;
    const v = document.createElement("video"); v.muted = true; v.preload = "auto";
    v.src = URL.createObjectURL(await (await fetch(${JSON.stringify(url)})).blob());
    await new Promise((r, j) => { v.onloadeddata = r; v.onerror = () => j("video açılamadı"); });
    const N = Math.floor(v.duration * FPS);
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"); x.imageSmoothingQuality = "high";
    window.__F = [];
    for (let i = 0; i < N; i++) {
      await new Promise((r) => { v.onseeked = r; v.currentTime = Math.min(v.duration - 0.01, (i + 0.25) / FPS); });
      x.drawImage(v, 0, 0, W, H);
      __F.push(await createImageBitmap(c));
    }
    return N;
  })()`);
  console.log(`${n} kare çıkarıldı (${((Date.now() - t0) / 1000).toFixed(1)} sn)`);

  // 2) sonu başa geçişle bağla, gerçek zamanlı oynatıp H.264 MP4 olarak kaydet
  const b64 = await ev(`(async () => {
    const F = __F, N = F.length, K = 30, L = N - K, W = ${VW}, H = ${VH};
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    const frame = (i) => {
      x.globalAlpha = 1; x.drawImage(F[i + K], 0, 0);
      if (i >= L - K) { x.globalAlpha = (i - (L - K)) / K; x.drawImage(F[i - (L - K)], 0, 0); }
    };
    frame(0);
    window.__poster = c.toDataURL("image/jpeg", 0.82);
    const st = c.captureStream(0), tr = st.getVideoTracks()[0];
    const rec = new MediaRecorder(st, { mimeType: "video/mp4;codecs=avc1.640028", videoBitsPerSecond: ${KBPS} * 1000 });
    const chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise((r) => (rec.onstop = r));
    rec.start();
    const start = performance.now();
    for (let i = 0; i < L; i++) {
      frame(i); tr.requestFrame();
      const due = start + (i + 1) * (1000 / 30);
      await new Promise((r) => setTimeout(r, Math.max(0, due - performance.now())));
    }
    rec.stop(); await done;
    const buf = new Uint8Array(await new Blob(chunks, { type: "video/mp4" }).arrayBuffer());
    let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(s);
  })()`);
  writeFileSync(`${OUT}.mp4`, Buffer.from(b64, "base64"));
  const poster = await ev("window.__poster");
  writeFileSync(`${OUT}.jpg`, Buffer.from(poster.split(",")[1], "base64"));
  console.log(`hazır: ${OUT}.mp4 ve ${OUT}.jpg (${((Date.now() - t0) / 1000).toFixed(1)} sn)`);
} finally {
  ch.kill();
}
