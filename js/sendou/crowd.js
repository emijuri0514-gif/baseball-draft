// 扇動者（試作）：客席いっぱいの人。近くは本物の体（People）、遠くは「前もって撮っておいた写真の板」を1枚ずつ
// ・遠くの板は、始めに同じ体から撮る（外から画像を読み込まない）。5つの向き×2つの高さ×16の姿勢
// ・立つ・座る・腕の動きは、客席の計算（core.js）の結果を小さな画像にして渡す。人数ぶんの計算は、画面側ではしない
(function (root) {
  'use strict';
  const THREE = root.THREE, K = root.SendouCore, P = root.SendouPeople, { COLS, ROWS, SEC, N, WALK } = K, { clamp, lerp } = K, TAU = Math.PI * 2;
  const CW = 96, CH = 128, NX = 16, NY = 15, HH = 1.15, HW = HH * CW / CH; // 1こまの大きさ
  // 姿勢：[立つ割合, 腕の大きさ, 動き, 位相]
  const POSES = [[0, 0, 'idle', 0], [0, 1, 'clap', 0.5], [0, 1, 'clap', 0], [0, 1, 'fold', 0], [0, 1, 'shout', 0], [1, 0, 'idle', 0], [1, 1, 'clap', 0.5], [1, 1, 'clap', 0], [1, 1, 'cheer', 0.5], [1, 1, 'cheer', 0], [1, 1, 'towel', 0], [1, 1, 'towel', 0.5], [1, 1, 'wave', 0], [1, 1, 'boo', 0], [0.45, 0, 'idle', 0], [0.5, 0.7, 'wave', 0]];
  const BAKE = `precision highp float; precision highp int; in vec3 vN, vW, vR; in vec4 vC; flat in vec4 vD; flat in ivec2 vP; in float vAo, vNear; flat in float vFar; out vec4 o;
void main(){ vec3 n = normalize(vN); if (vP.x == 9 && !gl_FrontFacing) n = -n; float s = vAo * (.30 + .45 * max(0., n.y * .8 + n.z * .25 + .2) + .25 * max(0., n.y)) * 1.15; int p = vP.x; o = vec4(p == 0 || p == 4 || p == 9 ? s : 0., p == 1 || p == 2 ? s : 0., p == 3 || p > 4 && p < 9 ? s : 0., 1.); }`;
  const VS = `precision highp float; precision highp int; precision highp sampler2D;
in vec2 position; in vec4 iP, iC, iL; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform sampler2D uS0, uS1; uniform float uK, uBeat, uTime, uRad, uKeyH;
out vec2 vU; out vec3 vC, vL; flat out float vLod, vD, vS; uniform vec3 uKeyACol, uKeyBCol, uSkyCol, uGndCol; uniform float uPulse;
void main(){
  ivec2 q = ivec2(int(iL.x), int(iL.y)); vec4 a = texelFetch(uS0, q, 0), b = texelFetch(uS1, q, 0); float s = mix(a.x, b.x, uK), am = mix(a.y, b.y, uK), lag = iL.z; int act = int(b.z * 255. + .5); float own = mix(a.w, b.w, uK);
  if (act == 255) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 c = iP.xyz + vec3(0., 1.02 * iL.w, 0.), v = cameraPosition - c; float d = length(v); vD = d;
  if (uRad > 0. && distance(iP.xyz + vec3(0., 1., 0.), cameraPosition) < uRad) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float f; int p; bool up = s > .5;
  if (s > .22 && s < .72) p = am > .3 ? 15 : 14; else if (am < .3) p = up ? 5 : 0;
  else if (act == 1) { f = fract(uBeat + (lag - .5) * .24); p = (up ? 6 : 1) + (abs(f - .5) > .28 ? 1 : 0); }
  else if (act == 2) { f = fract(uBeat * .5 + lag); p = up ? (f < .5 ? 8 : 9) : 1; } else if (act == 3) { f = fract(uBeat * .5 + lag); p = up ? (f < .5 ? 10 : 11) : 2; }
  else if (act == 4) p = up ? 5 : 3; else if (act == 5) p = up ? 8 : 4; else if (act == 6) p = 12; else { f = fract(uBeat * .5 + lag * .4); p = up ? (f < .5 ? 13 : 5) : 4; }
  float yaw = iP.w + (lag - .5) * .5, rel = atan(v.x, v.z) - yaw; rel = mod(rel + 3.14159265, 6.2831853) - 3.14159265; float el = atan(v.y, length(v.xz)); int k = int(min(4., floor(abs(rel) / .785398 + .5))); float mir = rel < 0. ? -1. : 1.;
  int row = el > .50 ? 10 + k : k + (iC.w > .5 ? 5 : 0);
  vec3 vd = v / d, r = normalize(cross(vec3(0., 1., 0.), vd)), u = cross(vd, r); float jump = up && am > .5 && act != 1 && act != 6 ? abs(sin((uBeat * .5 + lag * .3) * 3.14159265)) * .10 * step(.45, fract(lag * 7.)) : 0.;
  vec3 w = c + (r * position.x * ${HW.toFixed(5)} + u * position.y * ${HH.toFixed(5)}) * iL.w + vec3(0., jump, 0.);
  vU = (vec2(float(p), float(row)) + vec2(position.x * mir, position.y) * .5 + .5) / vec2(${NX}., ${NY}.);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); vLod = clamp(d / 90., 0., 1.); vS = lag; float gl = act == 6 && am > .3 ? 1.42 : .80 + .32 * fract(lag * 37.);
  vec3 face = vec3(sin(iP.w), 0., cos(iP.w)), nn = normalize(face * .25 + vd * .75 + vec3(0., .55, 0.)), kd = normalize(vec3(0., uKeyH, -52.) - c); vec2 rr = c.xz - vec2(0., -52.); vec3 bd = normalize(vec3(rr.x, length(rr) * 1.1, rr.y));
  vL = (uKeyACol * max(0., dot(nn, kd)) + uKeyBCol * max(0., dot(nn, bd))) * uPulse + mix(uGndCol, uSkyCol, .75) * .9; vC = mix(vec3(dot(iC.rgb, vec3(.3, .6, .1)) * .66 + .016) * vec3(.94, 1., 1.10), iC.rgb * 1.12, own); vL *= gl; }`;
  const FS = `precision highp float; precision highp int; in vec2 vU; in vec3 vC, vL; flat in float vLod, vD, vS; uniform sampler2D uAt; uniform float uRad; out vec4 o; ${P.LIGHT}
void main(){ vec4 t = texture(uAt, vU); float a = t.a; if (a < mix(.45, .10, vLod)) discard;
  vec3 sk = mix(vec3(.62, .42, .30), vec3(.50, .33, .23), vS), dk = vS < .3 ? vec3(.05, .055, .085) : vec3(.022, .020, .022); vec3 c = (vC * t.r + sk * t.g + dk * t.b) / a * 1.25;
  o = vec4(tone(haze(c * vL, vD)), 1.); }`;

  const API = { POSES };
  API.create = function (ren, people, L, opt) {
    const G = {}, grp = G.group = new THREE.Group();
    // ---------- 板の写真を撮る ----------
    const rt = new THREE.WebGLRenderTarget(CW * NX, CH * NY, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true, stencilBuffer: false });
    rt.texture.anisotropy = 2;
    { const b = people.batch(0, 1, false, BAKE), sc = new THREE.Scene(); sc.add(b.mesh); const cam = new THREE.OrthographicCamera(-HW, HW, HH, -HH, 0.1, 20), old = ren.getClearColor(new THREE.Color()).clone(), oa = ren.getClearAlpha(), auto = ren.autoClear;
      ren.setRenderTarget(rt); ren.setClearColor(0, 0); rt.scissorTest = false; ren.clear(true, true, false); ren.autoClear = false;
      for (let row = 0; row < NY; row++) for (let p = 0; p < NX; p++) { const hi = row >= 10, k = row % 5, a = k * Math.PI / 4, el = hi ? 0.80 : 0.16, q = POSES[p]; b.begin(); b.add(0, 0, 0, 0, q[0], q[1], P.ID[q[2]], q[3] + 0.001, 1, 1, 1, row >= 5 && !hi ? 1 : hi ? 2 : 2, 1, 1, 0.501, 0, 0, 0, 0, -1); b.commit(); cam.position.set(Math.sin(a) * Math.cos(el) * 8, 1.02 + Math.sin(el) * 8, Math.cos(a) * Math.cos(el) * 8); cam.lookAt(0, 1.02, 0); rt.viewport.set(p * CW, row * CH, CW, CH); ren.setRenderTarget(rt); ren.info.reset(); ren.render(sc, cam); }
      rt.viewport.set(0, 0, CW * NX, CH * NY); ren.setRenderTarget(null); ren.setClearColor(old, oa); ren.autoClear = auto; }
    G.atlas = rt;
    // ---------- 1人ずつの見た目（決まったら変わらない） ----------
    const col = G.col = new Float32Array(N * 3), vr = G.vr = new Uint8Array(N), hh = G.hh = new Float32Array(N), ww = G.ww = new Float32Array(N), seed = G.seed = new Float32Array(N), hair = G.hair = new Uint8Array(N), pants = G.pants = new Uint8Array(N), lag = G.lag = new Float32Array(N), pos = G.pos = new Float32Array(N * 3), yaw = G.yaw = new Float32Array(N), veil = new Float32Array(N), duck = new Float32Array(N);
    const lin = h => { const c = new THREE.Color(h); return [c.r ** 2.2, c.g ** 2.2, c.b ** 2.2]; }, OTHER = ['#d9d6cc', '#c9c4b8', '#8d9096', '#3a3d44', '#23262d', '#6f7f93', '#93a7b8', '#b9a98c', '#5c6b58', '#7a5648', '#c8b7a2', '#a9b7c0', '#4a4f63', '#d5c9a8', '#6d6a72'].map(lin), WHITE = lin('#dcdad2');
    G.dress = function (g, st) { // 球場（チームの色）が決まったら、服を着せる
      people.tw1.value.setRGB(...lin(st.home.color)); people.tw2.value.setRGB(...lin(st.away.color)); const rnd = K.rng(977), H = lin(st.home.color), H2 = lin(st.home.color2 || '#e8e4da'), A = lin(st.away.color), T = K.T;
      for (let r = 0, i = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++, i++) {
        const t = g.type[i], u = rnd(), u2 = rnd(), tm = g.team[i], fan = K.CHEER.includes(K.secOf(c)) || K.VISIT.includes(K.secOf(c)) ? 0.74 : 0.46; let q = tm === 2 || u > fan ? (u2 < 0.24 ? WHITE : OTHER[(u2 * 97 | 0) % OTHER.length]) : tm === 1 ? A : u2 < 0.72 ? H : H2; const j = 0.62 + rnd() * 0.42, gy = rnd() * 0.22, lm = q[0] * 0.3 + q[1] * 0.6 + q[2] * 0.1; q = q.map(v => lerp(v, lm, gy));
        for (let k = 0; k < 3; k++) col[i * 3 + k] = Math.min(0.9, q[k] * j); const cap = rnd() < (tm === 2 ? 0.2 : 0.46), long = rnd() < 0.36; vr[i] = t === T.ultra && rnd() < 0.6 ? 8 : cap ? 1 : long ? 4 : 2; const kid = t === T.kid; hh[i] = kid ? 0.72 + rnd() * 0.08 : (long ? 0.92 : 0.965) + rnd() * 0.075; ww[i] = kid ? 0.9 : t === T.drunk ? 1.08 + rnd() * 0.12 : 0.90 + rnd() * 0.20; seed[i] = rnd(); const hu = rnd(); hair[i] = hu < 0.62 ? 0 : hu < 0.82 ? 1 : hu < 0.94 ? 2 : 3; pants[i] = rnd() * 4 | 0; lag[i] = rnd(); }
      const tp = [0, 0, 0]; for (let r = 0, i = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++, i++) { K.seatPos(c, r, tp); const th = K.thetaOf(c), jx = (lag[i] * 13 % 1 - 0.5) * 0.10, jz = (lag[i] * 29 % 1 - 0.5) * 0.10; pos[i * 3] = tp[0] + Math.cos(th) * jx + Math.sin(th) * jz; pos[i * 3 + 1] = tp[1]; pos[i * 3 + 2] = tp[2] - Math.sin(th) * jx + Math.cos(th) * jz; yaw[i] = th + Math.PI; }
      secs.forEach(m => m && fill(m, g));
    };
    // ---------- 板：1区画ずつの入れ物（見えない区画は描かない） ----------
    const mk = () => { const t = new THREE.DataTexture(new Uint8Array(N * 4), COLS, ROWS, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
    let tA = mk(), tB = mk(); const U = { uAt: { value: rt.texture }, uS0: { value: tA }, uS1: { value: tB }, uK: { value: 0 }, uBeat: { value: 0 }, uTime: { value: 0 }, uRad: { value: 14 }, ...L };
    const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: U, side: THREE.DoubleSide });
    const quad = new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2), qi = [0, 1, 2, 0, 2, 3];
    const secs = G.secs = Array.from({ length: COLS / SEC }, (_, k) => { if (K.BOARD.includes(k)) return null; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad); g.setIndex(qi); const n = SEC * ROWS; for (const a of ['iP', 'iC', 'iL']) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); const m = new THREE.Mesh(g, mat); m.k = k; grp.add(m); return m; });
    function fill(m, g) { const a = m.geometry.attributes, p = a.iP.array, c = a.iC.array, l = a.iL.array; let n = 0; const box = new THREE.Box3(), v = new THREE.Vector3(); for (let r = 0; r < ROWS; r++) for (let q = m.k * SEC; q < (m.k + 1) * SEC; q++) { const i = r * COLS + q; if (!g.on[i]) continue; const o = n++ * 4; p[o] = pos[i * 3]; p[o + 1] = pos[i * 3 + 1]; p[o + 2] = pos[i * 3 + 2]; p[o + 3] = yaw[i]; c[o] = col[i * 3]; c[o + 1] = col[i * 3 + 1]; c[o + 2] = col[i * 3 + 2]; c[o + 3] = vr[i] === 1 ? 1 : 0; l[o] = q; l[o + 1] = r; l[o + 2] = lag[i]; l[o + 3] = hh[i]; box.expandByPoint(v.set(p[o], p[o + 1], p[o + 2])); }
      m.geometry.instanceCount = n; for (const k of ['iP', 'iC', 'iL']) a[k].needsUpdate = true; box.expandByScalar(2); m.geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); m.geometry.boundingBox = box; }
    // ---------- 近くの人 ----------
    const nA = G.nA = people.batch(0, 40, true), nB = G.nB = people.batch(1, 460, false); grp.add(nA.mesh, nB.mesh);
    const ACT = K.ACT, CL = []; CL[ACT.idle] = P.ID.idle; CL[ACT.clap] = P.ID.clap; CL[ACT.cheer] = P.ID.cheer; CL[ACT.towel] = P.ID.towel; CL[ACT.fold] = P.ID.fold; CL[ACT.shout] = P.ID.shout; CL[ACT.wave] = P.ID.wave; CL[ACT.boo] = P.ID.boo;
    const s0 = new Float32Array(N), s1 = new Float32Array(N), a0 = new Float32Array(N), a1 = new Float32Array(N), ow = new Float32Array(N); let tick = -1; // ow：自分が動かした人（1）。まだの人（0）は、服の色をうすくする
    G.radB = 15; G.radA = 4.2; G.maxA = 26; const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere(new THREE.Vector3(), 1.3), IDL = [P.ID.idle, P.ID.idle, P.ID.lean, P.ID.cup, P.ID.idle, P.ID.fold, P.ID.cup, P.ID.lean];
    G.sync = function (g, match) { // 計算が1歩進むたびに、前の歩と今の歩を入れかえる
      if (g.tick === tick) return; tick = g.tick; s0.set(s1); a0.set(a1); s1.set(g.s); a1.set(g.amt); const first = g.tick < 2, all = g.demo; const t = tA; tA = tB; tB = t; const d = tB.image.data; for (let i = 0, o = 0; i < N; i++, o += 4) { d[o] = s1[i] * 255; d[o + 1] = a1[i] < 0 ? 0 : a1[i] * 255; d[o + 2] = g.act[i]; const w = all || g.own[i] ? 1 : 0; ow[i] = first ? w : ow[i] + clamp(w - ow[i], -0.2, 0.14); d[o + 3] = ow[i] * 255; if (match && match.rushT !== undefined && match.isGone(i, g)) d[o + 2] = 255; } tB.needsUpdate = true; U.uS0.value = tA; U.uS1.value = tB;
    };
    const cand = [];
    // cam：カメラ、me：自分の足もと（その席の人は描かない）。eye：カメラから自分までをふさぐ人は、すかす
    G.update = function (g, cam, dt, me, time, match) {
      G.sync(g, match); const k = g.k; U.uK.value = k; U.uBeat.value = g.beat % 1024; U.uTime.value = time; nA.begin(); nB.begin(); const cp = cam.position, dx0 = cp.x, dz0 = cp.z - K.CZ, R = Math.hypot(dx0, dz0), rad = G.radB; U.uRad.value = rad; nB.mesh.material.uniforms.uRad.value = rad; nB.towel.material.uniforms.uRad.value = rad;
      if (R > K.R0 - rad && cp.y < 60) {
        pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); const c0 = Math.round(K.mod(Math.atan2(dx0, dz0) / TAU * COLS - 0.5, COLS)), span = Math.ceil(rad / 0.52) + 2, r0 = clamp(Math.floor((R - rad - K.R0) / K.DEPTH), 0, ROWS - 1), r1 = clamp(Math.ceil((R + rad - K.R0) / K.DEPTH), 0, ROWS - 1); cand.length = 0;
        const mx = me.x - cp.x, my = me.y + 1.1 - cp.y, mz = me.z - cp.z, ml = Math.hypot(mx, my, mz) || 1, mc = Math.round(me.col), mr = Math.round(me.row), gd = me.gd;
        for (let r = r0; r <= r1; r++) for (let q = -span; q <= span; q++) { const c = K.mod(c0 + q, COLS), i = r * COLS + c; if (!g.on[i]) continue; const o = i * 3, x = pos[o], y = pos[o + 1] + 1, z = pos[o + 2], ex = x - cp.x, ey = y - cp.y, ez = z - cp.z, d = Math.hypot(ex, ey, ez); if (d > rad) continue; sp.center.set(x, y, z);
          let hide = r === mr && c === mc && me.moving < 0.35 && me.show ? 1 : 0, sit = 0; if (me.show) { const t = (ex * mx + ey * my + ez * mz) / ml; if (t < ml - 0.35 && t > -0.6) { const px = ex - mx / ml * t, pz = ez - mz / ml * t, side = Math.hypot(px, pz); if (side < (me.wide || 0.62) + 0.25) { sit = 1; if (side < 0.45 && ml - t < (me.wideView ? 2.8 : 1.75)) hide = 1; } } } if (d < (me.clear || 0)) hide = 1; if (gd) { const gx = Math.hypot(x - gd.x, z - gd.z), ax = gd.x - cp.x, ay = gd.y + 1.0 - cp.y, az = gd.z - cp.z, al = Math.hypot(ax, ay, az), t = (ex * ax + ey * ay + ez * az) / al; if (gx < (gd.far ? 0.55 : 0.75)) hide = 1; else if (gx < 2.4) sit = 1; if (t < al - 0.3 && t > 0) { const w = Math.hypot(ex - ax / al * t, ez - az / al * t); if (w < (gd.far ? 0.4 : 0.62)) hide = 1; else if (w < 1.1) sit = 1; } } // 警備員のそばの人は座り、手前の人はよける
          duck[i] += clamp(sit - duck[i], -dt * 2.2, dt * 3.2); veil[i] += clamp(hide - veil[i], -dt * 14, dt * 40); if (veil[i] > 0.97 || !fr.intersectsSphere(sp)) continue; cand.push(d, i); }
        // 近い順に、いちばん近い人だけ細かい体で
        const gd2 = me.gd;
        let lim = G.radA; if (cand.length > G.maxA * 2) { const ds = []; for (let j = 0; j < cand.length; j += 2) if (cand[j] < lim) ds.push(cand[j]); if (ds.length > G.maxA) { ds.sort((a, b) => a - b); lim = ds[G.maxA]; } }
        for (let j = 0; j < cand.length; j += 2) { const d = cand[j], i = cand[j + 1], o = i * 3, dk = 1 - duck[i] * duck[i] * (3 - 2 * duck[i]), s = lerp(s0[i], s1[i], k) * dk, am = clamp(lerp(a0[i], a1[i], k)) * (g.act[i] === 1 && !gd2 ? 1 : dk), ac = g.act[i], lg = lag[i], jump = s > 0.8 && am > 0.6 && (ac === 2 || ac === 3) && lg * 7 % 1 > 0.45 ? Math.abs(Math.sin((g.beat * 0.5 + lg * 0.3) * Math.PI)) * 0.10 : 0;
          const w = ow[i], gr = (col[o] * 0.3 + col[o + 1] * 0.6 + col[o + 2] * 0.1) * 0.66 + 0.016, ph = ac === 1 ? g.beat + (lg - 0.5) * 0.24 + 8 : ac === 7 ? g.beat * 0.5 + lg * 0.4 : ac === 2 || ac === 3 ? g.beat * 0.5 + lg : time * 0.11 + lg; (d < lim ? nA : nB).add(pos[o], pos[o + 1] + jump, pos[o + 2], yaw[i] + (lg - 0.5) * 0.5 + Math.sin(time * 0.21 + lg * 40) * 0.10, s, am, ac === 1 && lg * 23 % 1 < 0.35 && g.e[i] > 0.4 ? P.ID.claph : CL[ac], ph, lerp(gr * 0.94, col[o] * 1.12, w), lerp(gr, col[o + 1] * 1.12, w), lerp(gr * 1.10, col[o + 2] * 1.12, w), vr[i], hh[i], ww[i], seed[i], IDL[(lg * 8) | 0], 0, hair[i] + 8 * Math.round(veil[i] * 15), pants[i], -1); }
        G.count = cand.length / 2; if (G.count > nB.max - 20) G.radB = Math.max(8, G.radB - 0.5);
      }
    };
    G.commit = () => { nA.commit(); nB.commit(); };
    return G;
  };
  root.SendouCrowd = API;
})(window);
