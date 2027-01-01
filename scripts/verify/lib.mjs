// 検証（npm run verify）の共通部品：サイトを手元で配る・ブラウザを開く・時計を早回しする・画面のおかしい所を探す・一覧の画像を作る
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = process.env.VERIFY_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const OUT = process.env.VERIFY_OUT || path.join(ROOT, 'verify-out');
export const PHONE = { name: 'phone', width: 390, height: 844, isMobile: true, hasTouch: true };
export const PC = { name: 'pc', width: 1280, height: 800 };
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript', '.mjs': 'application/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };

// サイトを配る。見つからなかったファイルは miss に残す
export function serve(root = ROOT) {
  const miss = new Set();
  const sv = http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
    const f = path.join(root, u);
    if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, d) => { if (e) { miss.add(u); r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(u)] || 'application/octet-stream' }); r.end(d); });
  });
  return new Promise(k => sv.listen(0, '127.0.0.1', () => k({ base: `http://127.0.0.1:${sv.address().port}/`, miss, close: () => sv.close() })));
}

export async function launch() {
  const { chromium } = await import('playwright-core');
  const own = [process.env.VERIFY_CHROME, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(f => f && fs.existsSync(f));
  return chromium.launch({ ...(own ? { executablePath: own } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
}

// 外への通信は全部止める（広告・計測・Firebase に、検証のアクセスを送らない）
export async function context(b, base, view = PHONE, o = {}) {
  const { name, ...v } = view, { width, height, ...rest } = v;
  const cx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale: 'ja-JP', timezoneId: 'Asia/Tokyo', ...rest });
  await cx.route(u => !String(u).startsWith(base) && !/^(data|blob|about):/.test(String(u)), r => r.abort());
  await cx.addInitScript(() => { try { localStorage.setItem('dt9_demo_seen_v1', '1'); } catch (e) { /* 使えなくても動く */ } window.__adsDryRun = true; });
  await cx.addInitScript(SEED, o.seed ?? 1);
  if (o.clock) await cx.addInitScript(CLOCK);
  return cx;
}

// 乱数を種で決める（失敗したときに、同じ流れをもう一度出せるように）
const SEED = s => { window.__seed = n => { let x = n >>> 0; Math.random = () => { x |= 0; x = x + 0x6D2B79F5 | 0; let t = Math.imul(x ^ x >>> 15, 1 | x); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }; window.__seed(s); };

// 時計の早回し。演出の待ち時間を、実際に待たずに進める（__step(ミリ秒)）
const CLOCK = () => {
  const RT = window.setTimeout.bind(window); let now = 0, id = 1, q = [], raf = []; const D0 = Date.now(); window.__rt = RT; performance.now = () => now; Date.now = () => D0 + now;
  window.setTimeout = (f, d = 0, ...a) => { q.push({ id: ++id, t: now + Math.max(0, +d || 0), f, a }); return id; };
  window.setInterval = (f, d = 0, ...a) => { q.push({ id: ++id, t: now + Math.max(4, +d), f, a, every: Math.max(4, +d) }); return id; };
  window.clearTimeout = window.clearInterval = i => { q = q.filter(x => x.id !== i); };
  window.requestAnimationFrame = f => { raf.push({ id: ++id, f }); return id; }; window.cancelAnimationFrame = i => { raf = raf.filter(x => x.id !== i); };
  window.__step = dt => {
    const end = now + dt;
    for (;;) { const n = q.filter(x => x.t <= end).sort((a, b) => a.t - b.t || a.id - b.id)[0]; if (!n) break; now = Math.max(now, n.t); if (n.every) n.t += n.every; else q = q.filter(x => x !== n); if (typeof n.f === 'function') { try { n.f(...n.a); } catch (e) { RT(() => { throw e; }, 0); } } }
    now = end; const r = raf; raf = []; r.forEach(x => { try { x.f(now); } catch (e) { RT(() => { throw e; }, 0); } });
    for (const a of document.getAnimations()) { try { const e = a.effect.getComputedTiming().endTime, c = (a.currentTime || 0) + dt; if (a.playState === 'running') a.pause(); if (c >= e) a.finish(); else a.currentTime = c; } catch (_) { a.currentTime = (a.currentTime || 0) + dt; } }
  };
  // 時計を ms 進める。cond（式の文字列）が真になったら止まる
  window.__run = async (ms, cond, dt = 50) => { for (let t = 0; t < ms; t += dt) { window.__step(dt); await new Promise(k => RT(k, 0)); if (cond && (0, eval)(cond)) return true; } return !cond; };
};

// ページを開いて、エラー・見つからないファイルを集める
export async function open(cx, url) {
  const p = await cx.newPage(), errs = [];
  p.on('pageerror', e => errs.push('エラー: ' + String(e.message || e).split('\n')[0].slice(0, 200)));
  p.on('console', m => { if (m.type() === 'error' && !/net::ERR|Failed to load resource|WebGL|GPU|GL Driver/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
  await p.goto(url, { waitUntil: 'load', timeout: 60000 });
  return { p, errs };
}

// いま見えている画面のおかしい所を探す。戻り値は {kind, text}[]
export const scan = (p, o = {}) => p.evaluate(({ skipClip }) => {
  const R = [], add = (kind, text) => { if (R.length < 12 && !R.some(x => x.kind === kind && x.text === text)) R.push({ kind, text }); };
  const vis = e => { if (!e.getClientRects().length) return false; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.visibility === 'hidden' || +s.opacity === 0 || s.display === 'none') return false; } return true; };
  const name = e => (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')).slice(0, 60);
  // 1) 壊れた文字。コードを見せる欄は除く
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const t = n.nodeValue; if (!/undefined|\bNaN\b|\[object |Infinity|\bnull\b|\$\{/.test(t)) continue; const e = n.parentElement; if (!e || e.closest('script,style,noscript,template,code,pre') || !vis(e)) continue; add('壊れた文字', t.trim().slice(0, 80)); }
  // 2) 画像の欠け
  for (const im of document.images) if (im.complete && !im.naturalWidth && im.getAttribute('src') && vis(im) && new URL(im.src, location).origin === location.origin) add('画像が出ていない', im.getAttribute('src').slice(0, 100));
  // 3) 横のはみ出し
  const VW = document.documentElement.clientWidth, over = document.documentElement.scrollWidth - VW; // innerWidth は、はみ出した分だけ広がる（スマホ表示）ので使わない
  if (over > 1) { let worst = null; for (const e of document.body.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (r.width && r.right > VW + 1 && vis(e) && getComputedStyle(e).position !== 'fixed') { let c = false; for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).overflowX !== 'visible') { c = true; break; } if (!c && (!worst || r.right > worst[1])) worst = [name(e), r.right]; } } add('横にはみ出し', `${over}px ${worst ? worst[0] : ''}`); }
  // 4) 文字切れ：箱からはみ出した文字が、… もなしに切られている
  if (!skipClip) for (const e of document.body.querySelectorAll('button,a,h1,h2,h3,p,span,td,th,label,li,div')) {
    if (e.children.length > 3 || !e.textContent.trim() || !(e.scrollWidth > e.clientWidth + 2)) continue; const s = getComputedStyle(e);
    if (s.display === 'inline' || !/hidden|clip/.test(s.overflowX) || s.textOverflow === 'ellipsis' || e.clientWidth < 12 || !vis(e)) continue;
    if (![...e.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim())) continue; add('文字切れ', `${name(e)}「${e.textContent.trim().slice(0, 24)}」 ${e.scrollWidth - e.clientWidth}px`); }
  return R;
}, o);

// 画面の写真から、真っ黒で何もない大きな面を探す。戻り値は面の割合（0〜1）と場所
export const black = (judge, png) => judge.evaluate(async b64 => {
  const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const W = 60, H = Math.round(60 * im.height / im.width), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, dark = (i, j) => { const k = (j * W + i) * 4; return d[k] < 14 && d[k + 1] < 14 && d[k + 2] < 14; };
  // 真っ黒な長方形のうち、一番大きいもの
  const h = new Array(W).fill(0); let best = [0, 0, 0, 0, 0]; for (let j = 0; j < H; j++) { for (let i = 0; i < W; i++) h[i] = dark(i, j) ? h[i] + 1 : 0; for (let i = 0; i < W; i++) { let m = 1e9; for (let k = i; k < W; k++) { m = Math.min(m, h[k]); if (!m) break; const a = m * (k - i + 1); if (a > best[0]) best = [a, i, j - m + 1, k - i + 1, m]; } } }
  return { share: best[0] / (W * H), at: `左${Math.round(best[1] / W * 100)}% 上${Math.round(best[2] / H * 100)}% 幅${Math.round(best[3] / W * 100)}% 高さ${Math.round(best[4] / H * 100)}%` };
}, png.toString('base64'));

// 写真を並べて1枚にする。shots：[{label, file, bad}]
export async function sheet(b, file, shots, o = {}) {
  if (!shots.length) return; const w = o.w || 180, cols = o.cols || 10, h = o.h || 390;
  const p = await b.newPage({ viewport: { width: cols * (w + 8) + 8, height: 400 } });
  await p.setContent(`<!doctype html><style>body{margin:8px;align-content:start;background:#333;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:8px;font:11px sans-serif;color:#eee}div{overflow:hidden}img{display:block;width:${w}px;height:${h}px;object-fit:cover;object-position:top;background:#555}span{display:block;height:28px;overflow:hidden}.b span{background:#a22}</style>` + shots.map(s => `<div class="${s.bad ? 'b' : ''}"><span>${s.label.replace(/[<&]/g, '')}</span><img src="data:image/jpeg;base64,${fs.readFileSync(s.file).toString('base64')}"></div>`).join(''));
  await p.screenshot({ path: file, fullPage: true, type: 'jpeg', quality: 80 }); await p.close();
}

// 結果の入れ物。ng＝失敗、note＝気にかけること（失敗にはしない）、num＝数字
export function report(title) {
  const r = { title, ok: true, checks: 0, ng: [], note: [], num: {} };
  return { r, pass: (n = 1) => { r.checks += n; }, ng: t => { r.checks++; r.ok = false; r.ng.push(t); }, eq: (what, a, b) => { r.checks++; if (String(a) !== String(b)) { r.ok = false; r.ng.push(`${what}：${a} と ${b} が違う`); } }, note: t => r.note.push(t), num: (k, v) => { r.num[k] = v; } };
}
export const mkdir = d => { fs.mkdirSync(d, { recursive: true }); return d; };
export const pool = async (items, n, f) => { const q = items.map((x, i) => [x, i]); await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { for (let e; (e = q.shift());) await f(...e); })); };
