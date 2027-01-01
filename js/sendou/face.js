// 扇動者（試作）：きみの顔。部品を選んで組み立てる（写真は読み込まない）
// ・描くのは js/career-portrait.js（読むだけ）。めがねと鉢巻きは、ここで形を作って同じ部屋に足す
// ・できた顔は小さい絵にして端末に残す。客席の姿には、髪型・髪の色・肌・かぶりものだけを写す
(function (root) {
  'use strict';
  const js = s => new Promise((ok, ng) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = () => { e.remove(); ng(new Error(s)); }; document.head.appendChild(e); });
  // ---------- 部品 ----------
  // 髪型は [描く側の番号, 名前, 客席の姿での長さ 0 短い・1 長い]
  const HAIR = [[1, '短髪'], [5, '横を刈り上げ'], [13, '流す刈り上げ'], [0, '横分け'], [11, 'まん中分け'], [4, '前髪を下ろす'], [14, '丸い前髪', 1], [2, '後ろへ流す'], [10, 'まん中を立てる'], [6, 'ゆるい巻き毛'], [15, '大きい巻き毛', 1], [9, '長い髪', 1], [17, '後ろで結ぶ', 1], [16, '編み込み'], [12, '角刈り'], [8, '丸刈り'], [3, '生え際が高い']];
  // 髪の色 [色, 名前, 客席の姿での色]
  const TINT = [['#16110f', '黒', 0], ['#33231a', 'こげ茶', 1], ['#5a3a24', '茶', 2], ['#8a5c34', '明るい茶', 2], ['#b58a4c', '金', 2], ['#6b2a1c', '赤茶', 2], ['#6f6c68', '灰色', 3], ['#b9b6ae', '白髪', 3]];
  const SKIN = [['#d6a987', '明るい', 2], ['#cb9872', 'やや明るい', 2], ['#bd865f', 'ふつう', 0], ['#a87150', '日焼け', 1], ['#8a5a3b', '濃い', 3], ['#5f3d28', 'とても濃い', 3]];
  const FORM = ['丸顔', '面長', '角ばったあご', '細いあご', '卵形', 'ほお骨が高い', '細面', 'がっしり'], EYE = ['細い', '切れ長', '丸い', 'たれ目', 'つり目', '奥二重', '大きい'], BROW = ['太い', '細い', 'つり上がり', '下がり', 'まっすぐ', '薄い'], NOSE = ['丸い', '高い', '低い', '幅が広い', '細い'], LIP = ['小さい', '横に広い', 'ふつう', '厚い', '小さく厚い'], BEARD = ['なし', '剃り跡', '無精ひげ', '口ひげ', 'あごひげ', '口とあご', '濃いひげ'];
  // 表情 [描く側の番号, 名前]
  const MOOD = [[1, '口を結ぶ'], [2, 'ほほえむ'], [3, '笑う'], [4, '叫ぶ'], [6, 'にやり'], [5, 'にらむ']];
  const SET = { hair: ['髪型', HAIR.map(h => h[1]), 0], tint: ['髪の色', TINT.map(h => h[1]), 0, TINT], head: ['かぶりもの', ['なし', '鉢巻き', '帽子', '帽子を後ろ'], 1], form: ['輪郭', FORM, 4], skin: ['肌', SKIN.map(h => h[1]), 2, SKIN], age: ['しわ', ['なし', '少し', '深い'], 0], eye: ['目', EYE, 5], brow: ['まゆ', BROW, 5], lash: ['まつげと口紅', ['なし', 'あり'], 0], nose: ['鼻', NOSE, 0], lip: ['口', LIP, 2], beard: ['ひげ', BEARD, 0], lens: ['めがね', ['なし', '丸', '四角', '横長', '色つき'], 0], mood: ['表情', MOOD.map(h => h[1]), 1] };
  const KEYS = Object.keys(SET), TAB = [['髪', ['hair', 'tint']], ['かぶりもの', ['head']], ['輪郭と肌', ['form', 'skin', 'age']], ['目とまゆ', ['eye', 'brow', 'lash']], ['鼻と口', ['nose', 'lip']], ['ひげ', ['beard']], ['めがね', ['lens']], ['表情', ['mood']]];
  // 見本で寄せて見せる所（300×300 の中の 左・上・大きさ）
  const NEAR = { form: [45, 40, 220], age: [60, 70, 190], eye: [82, 92, 140], brow: [82, 78, 140], lash: [72, 96, 168], nose: [82, 112, 140], lip: [82, 134, 140], beard: [62, 100, 176], lens: [57, 62, 190], mood: [57, 66, 190] };
  const base = () => KEYS.reduce((o, k) => ((o[k] = SET[k][2]), o), {}), code = p => 'a' + KEYS.map(k => p[k].toString(36)).join('');
  // 読む：形が違えば null。1つだけおかしければ、そこだけ最初の値に
  const parse = s => { if (typeof s !== 'string' || !/^a[0-9a-z]+$/.test(s) || s.length !== KEYS.length + 1) return null; const p = base(); KEYS.forEach((k, i) => { const v = parseInt(s[i + 1], 36); if (v < SET[k][1].length) p[k] = v; }); return p; };
  const random = () => { const p = {}, R = n => Math.floor(Math.random() * n); KEYS.forEach(k => { p[k] = R(SET[k][1].length); }); if (Math.random() < .6) p.beard = 0; if (Math.random() < .6) p.lens = 0; if (Math.random() < .75) p.age = 0; if (Math.random() < .6) p.tint = R(3); p.skin = R(4); p.lash = p.beard ? 0 : R(2); return p; };
  // 客席の姿：頭の種類・髪の色・肌（肌は、人ごとの番号の下2桁で決まる）
  const figure = p => { const long = HAIR[p.hair][2] ? 4 : 0; return { vr: [long || 2, 8 | long, 1 | long, 1 | long][p.head], hair: TINT[p.tint][2], seed: (496 + SKIN[p.skin][2] + .5) / 997 }; };

  // ---------- 描く ----------
  let job = null, T = null, rig = null; const ready = () => !!(root.CareerPortrait && root.CareerPortrait.on);
  const load = () => job || (job = (async () => { if (!root.CareerLooks) await js('js/career-looks.js?v=1'); if (!root.CareerBody) await js('js/career-body.js?v=2'); if (!root.CareerPortrait) await js('js/career-portrait.js?v=2'); T = root.THREE; await root.CareerPortrait.load(); return true; })().catch(e => { job = null; throw e; }));
  function look(p, yaw = .30) {
    const L = root.CareerLooks, q = L.make(7, { g: 'am', color: '#8e1b1b' }), F = L.FORM[p.form], E = L.EYE[p.eye], B = L.BROW[p.brow], N = L.NOSE[p.nose], M = L.MOOD[MOOD[p.mood][0]], h = HAIR[p.hair][0], hc = TINT[p.tint][0], s = SKIN[p.skin][0];
    return Object.assign(q, { h, hc: h === 8 ? L.mix(hc, s, .07) : hc, hc0: hc, s, thick: L.HAIR[h][1], part: 1, head: ['bare', 'bare', 'cap', 'rev'][p.head], helm: false, sun: p.lens === 4 ? 1 : 0, lens: 0, black: 0, neck: 0, mark: 1, kit: { color: '#8e1b1b', jersey: '#d3cfc5', under: '#8e1b1b', line: '#8e1b1b', cap: '#1b2338', brim: '#1b2338', on: '#e6e0d0', helm: '#1b2338', look: 1 }, sb: .2, shape: F.slice(1), nose: N.slice(1), crown: .003, eye: E.slice(1), brow: [Math.min(B[1], 1.75), B[2], B[3]], lip: L.LIP[p.lip].slice(1), beard: L.BEARD[p.beard].slice(1), m1: [0, 0, 0, 0], m2: [0, 0, 0, 0], age: [.02, .34, .66][p.age], w: 1, gz: [0, 0], mood: { eye: M[1], mo: M[2], br: p.head && M[3] > 0 ? M[3] * .3 : M[3], joy: M[4], op: M[5] }, side: yaw < 0 ? -1 : 1, by: Math.abs(yaw) * .72, hy: Math.abs(yaw) * .28, pitch: .01, roll: 0, bg: 3, iris: '#2a1a12' });
  }
  const capY = c => .197 + .009 * c - (c < 0 ? .013 * c * c : 0);
  // 鉢巻き：髪の外側をなぞって1周する帯。前に「扇」
  const cloth = () => { const c = document.createElement('canvas'); c.width = 2048; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#82160f'; x.fillRect(0, 0, 2048, 96); for (let i = 0; i < 9000; i++) { x.fillStyle = i % 2 ? 'rgba(0,0,0,.10)' : 'rgba(255,200,170,.07)'; x.fillRect(Math.random() * 2048, Math.random() * 96, 2 + Math.random() * 7, 1); } [22, 52, 78].forEach((y, k) => { x.strokeStyle = 'rgba(30,0,0,.30)'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 2048; i += 32) x.lineTo(i, y + Math.sin(i / 2048 * Math.PI * 2 * (3 + k) + k) * 5); x.stroke(); }); x.fillStyle = '#efe8d8'; x.font = '900 78px "Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP",serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('扇', 1024, 50); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  function bandOf(hair, face) {
    const U = 96, V = 6, H = .0265, LIFT = .0085, CZ = -.011, R = new Float32Array(U).fill(.06); [hair.geometry, face.geometry].forEach(g => { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const X = a.getX(i), y = a.getY(i), z = a.getZ(i) - CZ, r = Math.hypot(X, z); if (r < .05) continue; const c = z / r, y0 = capY(c) + LIFT; if (y < y0 - .004 || y > y0 + H + .004) continue; const k = Math.round(Math.atan2(X, z) / (Math.PI * 2) * U + U) % U; if (r > R[k]) R[k] = r; } });
    let S = R; for (let n = 0; n < 4; n++) { const Q = S; S = Q.map((v, i) => Math.max(n < 1 ? v : 0, (Q[(i + U - 1) % U] + v * 2 + Q[(i + 1) % U]) / 4)); }
    const P = [], W = [], I = []; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const a = (i / U - .5) * Math.PI * 2, c = Math.cos(a), v = j / V, e = Math.abs(v - .5) * 2, r = S[(i + U / 2) % U] + .0022 - .0024 * Math.pow(e, 6) - .0030 * v; P.push(Math.sin(a) * r, capY(c) + LIFT + v * H, c * r + CZ); W.push(i / U, v); if (i < U && j < V) { const q = j * (U + 1) + i; I.push(q, q + 1, q + U + 1, q + 1, q + U + 2, q + U + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(W, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // めがね：顔の丸みに沿って曲げた枠・鼻の橋・つる
  function glasses(kind) {
    const G = new T.Group(), dark = new T.MeshStandardMaterial({ color: new T.Color(['#1d1712', '#0b0c0e', '#3a3833'][kind - 1]).convertSRGBToLinear(), roughness: .42, metalness: kind === 2 ? 0 : .25 }), pane = new T.MeshStandardMaterial({ color: '#dfe8f0', roughness: .05, metalness: .2, transparent: true, opacity: .10, side: T.DoubleSide }), [rx, ry, pw, tk] = [[.0205, .0195, 2, .0013], [.0225, .0172, 3.6, .0022], [.0225, .0128, 3, .0011]][kind - 1], X0 = .0335, Y0 = .1735, on = (x, y) => { const a = Math.asin(Math.max(-1, Math.min(1, x / .0770))); return new T.Vector3(x, y, .0405 + Math.cos(a) * .0660); };
    const add = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = m === dark; G.add(o); }, tube = (L, r, closed) => add(new T.TubeGeometry(new T.CatmullRomCurve3(L, !!closed), L.length * 2, r, 8, !!closed), dark), sp = (t, n) => Math.sign(t) * Math.pow(Math.abs(t), 2 / n);
    [-1, 1].forEach(s => { const L = [], P = [], I = []; for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; L.push(on(s * X0 + sp(Math.cos(a), pw) * rx, Y0 + sp(Math.sin(a), pw) * ry)); } tube(L, tk, true); const c = on(s * X0, Y0); P.push(c.x, c.y, c.z); L.forEach((v, i) => { P.push(v.x, v.y, v.z); I.push(0, i + 1, (i + 1) % 36 + 1); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); add(g, pane); const e = on(s * (X0 + rx), Y0 + ry * .45); tube([e, new T.Vector3(s * .0725, Y0 + ry * .48, .060), new T.Vector3(s * .0755, Y0 + ry * .42, .030), new T.Vector3(s * .0755, Y0 + ry * .30, .004)], tk * .9); });
    const a = on(-(X0 - rx), Y0 + ry * .25), b = on(X0 - rx, Y0 + ry * .25), m = on(0, Y0 + ry * .25 + .004); m.z += .002; tube([a, m, b], tk); return G;
  }
  // 撮影の部屋ができた時に、めがねと鉢巻きを足す
  function furnish(scene) {
    const rt = scene.children.find(o => o.isGroup), hd = rt && rt.children.find(o => o.isGroup && o.children.length > 3); if (!hd) return null; const r = { hd, face: hd.children[0], hair: hd.children[1], bands: {}, map: cloth(), fem: null, glass: [1, 2, 3].map(k => { const g = glasses(k); g.visible = false; hd.add(g); return g; }) }; r.band = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ map: r.map, roughness: .9, side: T.DoubleSide })); r.band.castShadow = r.band.receiveShadow = true; r.band.visible = false; hd.add(r.band);
    try { const s = { uniforms: {}, vertexShader: '', fragmentShader: '' }; r.face.material.onBeforeCompile(s); r.fem = s.uniforms.uFem || null; } catch (e) { /* まつげが出ないだけ */ } return r;
  }
  function wear(p, q) { if (!rig) return; rig.glass.forEach((g, i) => { g.visible = p.lens === i + 1; g.scale.x = 1 + q.shape[0] * .9 + Math.max(0, q.shape[3]) * .4; }); rig.band.visible = p.head === 1; rig.band.scale.x = 1 + q.shape[0] + Math.max(0, q.shape[4]); if (rig.band.visible && rig.bands[q.h]) rig.band.geometry = rig.bands[q.h]; if (rig.fem) rig.fem.value = p.lash ? 1 : 0; }
  // f：描く。部屋が新しく作られたら、足してからもう一度描く
  function shoot(p, q, f) {
    const K = T.Scene; let made = null; wear(p, q); T.Scene = function () { made = new K(); return made; }; try { f(); } finally { T.Scene = K; } if (made) rig = furnish(made); if (!rig) return; let again = !!made; if (p.head === 1 && !rig.bands[q.h]) { rig.bands[q.h] = bandOf(rig.hair, rig.face); again = true; } if (again) { wear(p, q); f(); }
  }
  // 丸や四角に切って使う顔（背景つき）
  function mug(p, size, yaw) { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), q = look(p, yaw); if (ready()) try { shoot(p, q, () => root.CareerPortrait.mug(x, size, q)); return c; } catch (e) { root.CareerPortrait.free(); rig = null; } flat(x, size, p, q); return c; }
  // 胸から上（背景なし）
  function bust(p, yaw) { const q = look(p, yaw); if (ready()) try { let c = null; shoot(p, q, () => { c = root.CareerPortrait.bust(q); }); return c; } catch (e) { root.CareerPortrait.free(); rig = null; } const c = document.createElement('canvas'); c.width = c.height = 520; flat(c.getContext('2d'), 520, p, q, 1); return c; }
  // 立体を出せない端末：平らな絵に、めがねと鉢巻きを描き足す
  function flat(x, S, p, q, clear) {
    root.CareerLooks.flat(x, S, q, clear); x.save(); x.scale(S / 100, S / 100); const sn = Math.sin((q.by + q.hy) * q.side), cx = 50 + sn * 2, rx = 19.5 * (1 + q.shape[0] * 1.25), fx = cx + sn * rx * .74; if (p.head === 1) { x.fillStyle = '#9c1d17'; x.beginPath(); x.moveTo(cx - rx - 2, 38); x.quadraticCurveTo(cx, 33, cx + rx + 2, 38); x.lineTo(cx + rx + 2, 44); x.quadraticCurveTo(cx, 39, cx - rx - 2, 44); x.fill(); x.fillStyle = '#efe8d8'; x.font = '900 5.5px serif'; x.textAlign = 'center'; x.fillText('扇', fx, 40.5); }
    if (p.lens > 0 && p.lens < 4) { x.strokeStyle = '#1c1a18'; x.lineWidth = p.lens === 2 ? 1.5 : 1; [-1, 1].forEach(s => { const X = fx + s * 8.6; x.beginPath(); if (p.lens === 1) x.arc(X, 51, 6.2, 0, 7); else { const h = p.lens === 2 ? 5 : 3.6; x.rect(X - 6.6, 51 - h, 13.2, h * 2); } x.stroke(); }); x.beginPath(); x.moveTo(fx - 2.4, 50); x.lineTo(fx + 2.4, 50); x.stroke(); } x.restore();
  }

  // ---------- 作る画面 ----------
  // box：置く場所、now：いまの顔（無ければ null）、done(p, 絵)：決めた時、quit：やめた時、none：顔を消す時
  function open(box, now, { done, quit, none }) {
    let p = now ? { ...now } : base(), tab = 0, yaw = .30, alive = true, turn = 0, dirty = true; const d = document.createElement('section'); d.className = 'fm'; d.innerHTML = `<header><h2>きみの顔</h2>${now ? '<button type="button" data-f="none">顔を消す</button>' : ''}<button type="button" data-f="quit">やめる</button></header><div class="fm-v"><canvas width="520" height="520" role="img" aria-label="作っている顔"></canvas><p class="fm-l" role="status">顔を準備しています</p></div><nav role="tablist">${TAB.map((t, i) => `<button type="button" role="tab" data-t="${i}" aria-selected="${i === 0}">${t[0]}</button>`).join('')}</nav><div class="fm-o"></div><footer><button type="button" data-f="rnd">おまかせ</button><button type="button" class="ok" data-f="ok" disabled>この顔にする</button></footer>`; box.appendChild(d);
    const cv = d.querySelector('canvas'), x = cv.getContext('2d'), opt = d.querySelector('.fm-o'), msg = d.querySelector('.fm-l');
    const show = () => { const b = bust(p, yaw); x.clearRect(0, 0, 520, 520); if (b.height > 520) x.drawImage(b, 62, 14, 400, 400, 0, 0, 520, 520); else x.drawImage(b, 0, 0, 520, 520); };
    // 部品の見本：いまの顔に、その部品だけを替えて描く。1コマに1枚ずつ
    function options() {
      const my = ++turn, Q = []; opt.scrollTop = 0; opt.innerHTML = TAB[tab][1].map(k => { const [name, L, , C] = SET[k]; return `${TAB[tab][1].length > 1 ? `<h3>${name}</h3>` : ''}<div class="${C ? 'fm-c' : 'fm-g'}" role="radiogroup" aria-label="${name}">${L.map((n, i) => `<button type="button" role="radio" data-k="${k}" data-i="${i}" aria-checked="${p[k] === i}" aria-label="${n}">${C ? `<i style="background:${C[i][0]}"></i>` : '<canvas width="168" height="168"></canvas>'}<span>${n}</span></button>`).join('')}</div>`; }).join('');
      opt.querySelectorAll('.fm-g button').forEach(b => Q.push(b)); const step = () => { if (!alive || my !== turn) return; const b = Q.shift(); if (!b) return; const k = b.dataset.k, [X, Y, S] = NEAR[k] || [0, 0, 300]; b.querySelector('canvas').getContext('2d').drawImage(mug({ ...p, [k]: +b.dataset.i }, 300, .22), X, Y, S, S, 0, 0, 168, 168); requestAnimationFrame(step); }; requestAnimationFrame(step);
    }
    const loop = () => { if (!alive) return; if (dirty) { dirty = false; show(); } requestAnimationFrame(loop); };
    const end = () => { alive = false; d.remove(); if (root.CareerPortrait) root.CareerPortrait.free(); rig = null; };
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const f = b.dataset.f; if (f === 'quit') { end(); quit(); } else if (f === 'none') { end(); none(); } else if (!ready2) return; else if (f === 'rnd') { p = random(); dirty = true; options(); } else if (f === 'ok') { const c = mug(p, 300, .30); end(); done(p, c); } else if (b.dataset.t !== undefined) { tab = +b.dataset.t; d.querySelectorAll('[data-t]').forEach(t => t.setAttribute('aria-selected', t === b)); b.scrollIntoView({ inline: 'center', block: 'nearest' }); options(); } else if (b.dataset.k) { const k = b.dataset.k, same = p[k] === +b.dataset.i; p[k] = +b.dataset.i; if (same) return; dirty = true; const keep = opt.scrollTop; if (TAB[tab][1].length > 1 || k !== 'hair') options(); else opt.querySelectorAll(`[data-k=${k}]`).forEach(t => t.setAttribute('aria-checked', t === b)); opt.scrollTop = keep; } });
    // 横になぞると、顔の向きが変わる
    let gx = null; cv.addEventListener('pointerdown', e => { gx = [e.clientX, yaw]; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', e => { if (gx) { yaw = Math.max(-1.25, Math.min(1.25, gx[1] + (e.clientX - gx[0]) / 130)); dirty = ready2; } }); ['pointerup', 'pointercancel'].forEach(k => cv.addEventListener(k, () => { gx = null; }));
    let ready2 = false; load().catch(() => (root.CareerLooks ? 0 : Promise.reject())).then(() => { if (!alive) return; ready2 = true; msg.textContent = '横になぞると、向きが変わる'; d.querySelector('.ok').disabled = false; options(); loop(); }).catch(() => { if (alive) msg.textContent = '顔の部品を読み込めませんでした。電波のよい所で、もう一度開いてください'; }); return end;
  }
  root.SendouFace = { SET, KEYS, TAB, base, code, parse, random, figure, load, mug, bust, open, get rig() { return rig; } };
})(window);
