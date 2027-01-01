// 扇動者（試作）：人の体と動き。1つの体（data/sendou/body.bin）を、何百人ぶんもまとめて描く
// ・骨の動きは、始めに表（テクスチャ）へ焼いておき、描くときは表を引くだけ。表は「腰から上（動きの種類×48コマ）」と「腰から下（座る→立つ 48段、歩く 48コマ）」
// ・顔は作り込まない。後ろ姿・横顔・帽子の影で見せる
(function (root) {
  'use strict';
  const THREE = root.THREE, F = 48, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = clamp(t); return t * t * (3 - 2 * t); }, S = Math.sin, C = Math.cos, TAU = Math.PI * 2;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4();
  // ---------- 骨の基準（体を作った tools と同じ数） ----------
  const AN = 24 * Math.PI / 180, UA = 0.275, FA = 0.25, SH = [V(0.182, 1.405, -0.012), V(-0.182, 1.405, -0.012)], DR = [V(S(AN), -C(AN), 0), V(-S(AN), -C(AN), 0)], CHEST = V(0, 1.05, 0), HEAD = V(0, 1.49, -0.03), HIP = [V(0.09, 0.9, 0), V(-0.09, 0.9, 0)], KN = [V(0.096, 0.49, 0), V(-0.096, 0.49, 0)], TH = 0.41, SN = 0.47;
  const rot = (rx, ry, rz) => M4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), about = (p, m) => M4().makeTranslation(p.x, p.y, p.z).multiply(m).multiply(M4().makeTranslation(-p.x, -p.y, -p.z));
  // 骨を、基準の向き d から新しい向き n へ。根元は p（基準では p0）
  const bone = (p0, d, p, n, roll) => { const q = new THREE.Quaternion().setFromUnitVectors(d, n); if (roll) q.premultiply(new THREE.Quaternion().setFromAxisAngle(n, roll)); return M4().makeTranslation(p.x, p.y, p.z).multiply(M4().makeRotationFromQuaternion(q)).multiply(M4().makeTranslation(-p0.x, -p0.y, -p0.z)); };
  // 2本の骨で、手首（足首）を t に届かせる。pole：ひじ（ひざ）が向く方
  function ik(s, t, a, b, pole) { const d = t.clone().sub(s); let L = d.length(); const mx = a + b - 0.004; if (L > mx) { d.multiplyScalar(mx / L); L = mx; } const n = d.clone().normalize(), x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x)), k = pole.clone().sub(n.clone().multiplyScalar(pole.dot(n))).normalize(); return s.clone().add(n.multiplyScalar(x)).add(k.multiplyScalar(h)); }
  function armMat(i, wrist, pole, roll) { const e = ik(SH[i], wrist, UA, FA, pole), w = wrist.clone().sub(e).normalize(), u = e.clone().sub(SH[i]).normalize(), e0 = SH[i].clone().add(DR[i].clone().multiplyScalar(UA)); return [bone(SH[i], DR[i], SH[i], u), bone(e0, DR[i], e, w, roll)]; }

  // ---------- 上半身の動き。p は 0〜1 で1周。返す：胸の傾き・頭の傾き・左右の手首の場所（胸の基準の座標） ----------
  const beat = p => Math.pow(0.5 + 0.5 * C(TAU * p), 1.6); // 0 で1、あとはゆっくり戻る
  const CLIP = {
    idle: p => ({ ch: [0.10 + 0.008 * S(TAU * p), 0, 0], he: [-0.02, 0.10 * S(TAU * p), 0.02 * S(TAU * p + 1)], L: [0.16, 0.99, 0.30], R: [-0.16, 0.99, 0.30], po: [0.5, -0.5, -0.8] }),
    clap: p => { const c = beat(p), g = lerp(0.17, 0.028, c); return { ch: [0.04 + 0.03 * c, 0, 0.012 * S(TAU * p)], he: [0.02 - 0.05 * c, 0, 0.02 * S(TAU * p)], L: [g, 1.30 + 0.012 * c, 0.36], R: [-g, 1.30 - 0.012 * c, 0.36], po: [1, -0.9, -0.3], roll: 0.5 }; },
    claph: p => { const c = beat(p), g = lerp(0.21, 0.030, c); return { ch: [-0.05 + 0.03 * c, 0, 0.02 * S(TAU * p)], he: [-0.10 - 0.04 * c, 0, 0], L: [g, 1.80 + 0.02 * c, 0.20], R: [-g, 1.80, 0.20], po: [1, -0.5, -0.2], roll: 0.5 }; },
    cheer: p => { const c = beat(p); return { ch: [-0.10 + 0.05 * c, 0.05 * S(TAU * p), 0], he: [-0.16 + 0.06 * c, 0, 0], L: [0.33 - 0.03 * c, 1.83 + 0.09 * c, 0.10], R: [-0.33 + 0.03 * c, 1.83 + 0.09 * c, 0.10], po: [0.9, -0.3, -0.35] }; },
    towel: p => { const a = TAU * p; return { ch: [-0.04, 0.10 * S(a), 0.05 * C(a)], he: [-0.08, 0.06 * S(a), 0.05 * C(a)], L: [0.21, 1.02, 0.22], R: [-0.24 + 0.06 * C(a), 1.85, 0.06 + 0.06 * S(a)], po: [-0.9, -0.3, -0.35] }; },
    fold: p => ({ ch: [0.03 + 0.007 * S(TAU * p), 0, 0], he: [0.05, 0.06 * S(TAU * p), 0], L: [-0.10, 1.17, 0.21], R: [0.11, 1.14, 0.25], po: [1, -0.8, 0.1] }),
    shout: p => { const c = 0.5 + 0.5 * C(TAU * p); return { ch: [-0.02 + 0.10 * c, 0, 0], he: [-0.10 + 0.05 * c, 0, 0], L: [0.085, 1.555, 0.16 + 0.01 * c], R: [-0.085, 1.555, 0.16 + 0.01 * c], po: [1, -0.6, 0.1] }; },
    wave: p => ({ ch: [-0.12, 0, 0], he: [-0.20, 0, 0], L: [0.24 + 0.02 * S(TAU * p), 1.915, 0.06], R: [-0.24 + 0.02 * S(TAU * p), 1.915, 0.06], po: [0.9, -0.2, -0.4] }),
    boo: p => { const c = beat(p); return { ch: [0.08 + 0.06 * c, -0.18 * c, 0], he: [-0.04, 0.08 * c, 0], L: [0.20, 1.02, 0.20], R: [-0.24, lerp(1.42, 1.72, c), lerp(0.22, 0.46, c)], po: [-0.9, -0.7, -0.2] }; },
    hush: p => { const c = sm(0.5 - 0.5 * C(TAU * p)); return { ch: [0.10 + 0.05 * c, 0, 0], he: [0.06 * c, 0, 0], L: [0.32, lerp(1.44, 1.12, c), 0.38], R: [-0.32, lerp(1.44, 1.12, c), 0.38], po: [1, -0.6, -0.4] }; },
    drum: p => { const a = beat(p), b = beat((p + 0.5) % 1); return { ch: [0.14, 0.10 * (a - b), 0], he: [0.03, -0.05 * (a - b), 0], L: [0.17, lerp(1.36, 1.10, a), 0.37], R: [-0.17, lerp(1.36, 1.10, b), 0.37], po: [1, -0.4, -0.5] }; },
    flag: p => { const a = S(TAU * p); return { ch: [-0.03, 0.16 * a, 0.07 * a], he: [-0.10, 0.05 * a, 0], L: [0.10 + 0.17 * a, 1.24, 0.30], R: [-0.02 + 0.27 * a, 1.56, 0.29], po: [1, -0.8, 0] }; },
    walk: p => { const a = S(TAU * p); return { ch: [0.05, 0.08 * a, 0.015 * a], he: [0, -0.05 * a, 0], L: [0.25, 0.95 + 0.03 * Math.abs(a), 0.05 - 0.21 * a], R: [-0.25, 0.95 + 0.03 * Math.abs(a), 0.05 + 0.21 * a], po: [0.3, -0.2, -1] }; },
    run: p => { const a = S(TAU * p); return { ch: [0.20, 0.16 * a, 0.03 * a], he: [-0.10, -0.10 * a, 0], L: [0.22, 1.20 - 0.10 * a, 0.12 - 0.26 * a], R: [-0.22, 1.20 + 0.10 * a, 0.12 + 0.26 * a], po: [0.35, -0.3, -1] }; },
    lean: p => ({ ch: [0.42 + 0.01 * S(TAU * p), 0, 0], he: [-0.36, 0.12 * S(TAU * p), 0], L: [0.07, 1.10, 0.36], R: [-0.07, 1.09, 0.36], po: [1, -0.8, 0.2] }),
    cup: p => { const c = sm(1 - Math.abs(p * 6 - 1)) * (p < 0.34 ? 1 : 0); return { ch: [0.05 - 0.05 * c, 0, 0], he: [-0.02 - 0.18 * c, 0.10 * S(TAU * p) * (1 - c), 0], L: [0.16, 0.99, 0.30], R: [lerp(-0.18, -0.05, c), lerp(1.12, 1.53, c), lerp(0.33, 0.17, c)], po: [-1, -0.8, -0.1] }; },
    bat: p => ({ ch: [0.16, -0.62, 0], he: [0.02, 0.62, 0], L: [-0.10, 1.46, 0.10], R: [-0.20, 1.50, 0.02], po: [0.6, -0.8, 0.4] }),
    ready: p => ({ ch: [0.62 + 0.01 * S(TAU * p), 0, 0], he: [-0.52, 0, 0], L: [0.20, 0.95, 0.30], R: [-0.20, 0.95, 0.30], po: [1, -0.2, -0.4] })
  };
  const NAMES = Object.keys(CLIP), ID = Object.fromEntries(NAMES.map((k, i) => [k, i]));
  // 下半身：s 0〜1 で、座る→立つ。立つ途中は、上体を前に倒してから起こす
  function legs(hip, foot, pitch) { return [0, 1].map(i => { const h = hip.clone().add(V(HIP[i].x, 0, 0)), f = foot[i], k = ik(h, f, TH, SN, V(i ? -0.12 : 0.12, 0.1, 1)); return [bone(HIP[i], V(HIP[i].x * 0 + (KN[i].x - HIP[i].x), KN[i].y - HIP[i].y, 0).normalize(), h, k.clone().sub(h).normalize()), bone(KN[i], V(0, -1, 0), k, f.clone().sub(k).normalize())]; }); }
  function rise(s) { const e = sm(s), y = lerp(0.50, 0.895, e), z = lerp(-0.17, 0.13, sm(clamp(s * 1.25))), hip = V(0, y, z), fz = lerp(0.24, 0.13, sm(s)), l = legs(hip, [V(0.105, 0.03, fz), V(-0.105, 0.03, fz)]), lean = 0.62 * S(Math.PI * clamp(s * 1.05)) * (1 - 0.35 * s); const pel = M4().makeTranslation(hip.x, hip.y - 0.9, hip.z).multiply(about(V(0, 0.9, 0), rot(lean * 0.5 - (1 - e) * 0.10, 0, 0))); return [pel, pel.clone().multiply(about(CHEST, rot(lean * 0.5, 0, 0))), l[0][0], l[0][1], l[1][0], l[1][1]]; }
  function step(p, run) { const L = run ? 0.42 : 0.29, up = run ? 0.30 : 0.10, ft = q => { q = q % 1; const st = q < (run ? 0.36 : 0.58), k = st ? q / (run ? 0.36 : 0.58) : (q - (run ? 0.36 : 0.58)) / (run ? 0.64 : 0.42); return st ? V(0, 0.03, lerp(L, -L, k)) : V(0, 0.03 + up * S(Math.PI * k) * (run ? 1.25 - 0.5 * k : 1), lerp(-L, L, sm(k))); }; const a = ft(p + 0.25), b = ft(p + 0.75), hip = V(0, (run ? 0.84 : 0.875) + 0.018 * C(TAU * 2 * p), 0); a.x = 0.09; b.x = -0.09; const l = legs(hip, [a, b]), pel = M4().makeTranslation(0, hip.y - 0.9, 0).multiply(about(V(0, 0.9, 0), rot(run ? 0.06 : 0, -0.08 * S(TAU * p), 0))); return [pel, pel.clone(), l[0][0], l[0][1], l[1][0], l[1][1]]; }
  // 中腰（守備の構え）
  function crouch() { const hip = V(0, 0.70, -0.10), l = legs(hip, [V(0.24, 0.03, 0.05), V(-0.24, 0.03, 0.05)]); const pel = M4().makeTranslation(0, hip.y - 0.9, hip.z).multiply(about(V(0, 0.9, 0), rot(0.18, 0, 0))); return [pel, pel.clone(), l[0][0], l[0][1], l[1][0], l[1][1]]; }
  const ROWL = { rise: 0, walk: F, run: F * 2, crouch: F * 3 }, UP0 = F * 3 + 1;
  function poseTexture() {
    const H = UP0 + NAMES.length * F, d = new Float32Array(18 * H * 4), put = (row, k, m) => { const e = m.elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) d[(row * 18 + k * 3 + r) * 4 + c] = e[c * 4 + r]; };
    for (let i = 0; i < F; i++) { rise(i / (F - 1)).forEach((m, k) => put(i, k, m)); step(i / F, false).forEach((m, k) => put(F + i, k, m)); step(i / F, true).forEach((m, k) => put(F * 2 + i, k, m)); } crouch().forEach((m, k) => put(F * 3, k, m));
    NAMES.forEach((n, a) => { for (let i = 0; i < F; i++) { const q = CLIP[n](i / F), ch = about(CHEST, rot(...q.ch)), he = ch.clone().multiply(about(HEAD, rot(...q.he))), po = V(...q.po), pL = V(Math.abs(po.x), po.y, po.z), pR = V(-Math.abs(po.x), po.y, po.z), A = armMat(0, V(...q.L), pL, q.roll || 0), B = armMat(1, V(...q.R), pR, -(q.roll || 0)); [ch, he, ch.clone().multiply(A[0]), ch.clone().multiply(A[1]), ch.clone().multiply(B[0]), ch.clone().multiply(B[1])].forEach((m, k) => put(UP0 + a * F + i, k, m)); } });
    const t = new THREE.DataTexture(d, 18, H, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
  }

  // ---------- 体の面 ----------
  function parse(buf) {
    const dv = new DataView(buf), out = []; let o = 0;
    for (let l = 0; l < 2; l++) { const n = dv.getUint32(o, true), nf = dv.getUint32(o + 4, true); o += 8; const vb = new Uint8Array(buf, o, n * 16).slice(), ib = new Uint16Array(buf.slice(o + n * 16, o + n * 16 + nf * 6)); o += n * 16 + nf * 6; o += (4 - (nf * 6) % 4) % 4; out.push({ n, vb, ib }); } return out;
  }
  function geometry(m) {
    const g = new THREE.InstancedBufferGeometry(), I16 = new Int16Array(m.vb.buffer), I8 = new Int8Array(m.vb.buffer), pos = new THREE.InterleavedBuffer(I16, 8), by = new THREE.InterleavedBuffer(m.vb, 16), sb = new THREE.InterleavedBuffer(I8, 16);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(pos, 3, 0, false)); g.setAttribute('aPart', new THREE.InterleavedBufferAttribute(by, 2, 6, false)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(sb, 3, 8, true)); g.setAttribute('aAo', new THREE.InterleavedBufferAttribute(by, 1, 11, true)); g.setAttribute('aBone', new THREE.InterleavedBufferAttribute(by, 2, 12, false)); g.setAttribute('aW', new THREE.InterleavedBufferAttribute(by, 1, 14, true)); g.setIndex(new THREE.BufferAttribute(m.ib, 1)); return g;
  }
  // ---------- 光（どの部品も同じ式を使う） ----------
  // 立ち上がりの曲線。a が b より大きい向きでも使うので、組み込みの smoothstep は使わない（その向きの答えは決められておらず、機種によって黒い面になる）
  const SM = 'float sstep(float a, float b, float x){ float d = b - a, t = clamp((x - a) / (abs(d) < 1e-6 ? 1e-6 : d), 0., 1.); return t * t * (3. - 2. * t); } vec2 sstep(float a, float b, vec2 x){ return vec2(sstep(a, b, x.x), sstep(a, b, x.y)); } vec3 sstep(float a, float b, vec3 x){ return vec3(sstep(a, b, x.x), sstep(a, b, x.y), sstep(a, b, x.z)); }\n';
  const LIGHT = `
uniform vec3 uKeyACol, uKeyBCol, uSkyCol, uGndCol, uHaze; uniform float uKeyH, uExp, uPulse, uHazeK;
vec3 kdir(vec3 p){ return normalize(vec3(0., uKeyH, -52.) - p); }
vec3 bdir(vec3 p){ vec2 r = p.xz - vec2(0., -52.); return normalize(vec3(r.x, length(r) * 1.1, r.y)); }
vec3 lit(vec3 n, float ao, vec3 p){ float a = max(0., dot(n, kdir(p))), b = max(0., dot(n, bdir(p))); return (uKeyACol * a + uKeyBCol * b) * (.35 + .65 * ao) * uPulse + mix(uGndCol, uSkyCol, n.y * .5 + .5) * ao; }
vec3 tone(vec3 c){ c = max(c, 0.) * uExp; c = c * (c * 2.51 + .03) / (c * (c * 2.43 + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
vec3 haze(vec3 c, float d){ return mix(c, uHaze, 1. - exp(-d * uHazeK)); }
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
`;
  const VERT = `precision highp float; precision highp int; ${SM} precision highp sampler2D;
in vec3 position, normal; in vec2 aPart, aBone; in float aAo, aW; in vec4 iA, iB, iC, iD, iE;
uniform vec3 uTwH, uTwA; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform sampler2D uPose;
out vec3 vN, vW, vR; out vec4 vC; flat out vec4 vD; flat out ivec2 vP; out float vAo, vNear; flat out float vFar;
mat4 row3(int r, int k){ vec4 a = texelFetch(uPose, ivec2(k * 3, r), 0), b = texelFetch(uPose, ivec2(k * 3 + 1, r), 0), c = texelFetch(uPose, ivec2(k * 3 + 2, r), 0); return transpose(mat4(a, b, c, vec4(0, 0, 0, 1))); }
mat4 boneOf(int b, int low, int up, int idle, float amt){
  if (b == 0) return row3(low, 0); if (b >= 7) return row3(low, b - 5);
  int k = b == 1 ? 0 : b == 2 ? 1 : b - 1; mat4 u = row3(idle, k); if (amt > .01) { mat4 v = row3(up, k); u = u * (1. - amt) + v * amt; } return row3(low, 1) * u; }
void main(){
  int part = int(aPart.x), mask = int(aPart.y), vr = int(iC.w); // 頭の種類：1 帽子 2 短い髪 4 長い髪 8 鉢巻き
  if (mask != 255 && mask != 0 && (mask & vr) == 0) { gl_Position = vec4(2., 2., 2., 1.); vP = ivec2(0); vD = vec4(0); vC = vec4(0); vN = vW = vR = vec3(0); vAo = vNear = vFar = 0.; return; }
#ifdef TOWEL
  if (int(iB.z) != ${ID.towel} || iB.y < .4) { gl_Position = vec4(2., 2., 2., 1.); vP = ivec2(0); vD = vec4(0); vC = vec4(0); vN = vW = vR = vec3(0); vAo = vNear = vFar = 0.; return; }
#endif
  vec3 p = position / 16000.; vR = p;
  int fr = int(mod(iB.w, 1.) * 48.) % 48, low = iE.w < 0. ? int(clamp(iB.x, 0., 1.) * 47. + .5) : int(iE.w), up = ${UP0} + int(iB.z) * 48 + fr, idle = ${UP0} + int(iD.w) * 48 + int(mod(iB.w * .13 + iD.z, 1.) * 48.) % 48;
#ifdef TOWEL
  { mat4 hm = boneOf(6, low, up, idle, iB.y); vec3 hd = (hm * vec4(-.42, .87, 0., 1.)).xyz; float u = position.x, a = 6.2832 * fract(iB.w) - u * 1.5 + .5, r = u * .66; vec3 of = vec3(cos(a) * r, (position.y - .5) * .17 * (.30 + .70 * sstep(0., .25, u)) + .05 * sin(u * 7. + a * 2.), sin(a) * r), q = (hd + of) * iD.x; float c = cos(iA.w), s = sin(iA.w); mat3 y = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 w = y * q + iA.xyz; vN = y * normalize(vec3(-sin(a), .25, cos(a))); vW = w; vR = vec3(u, position.y, 0.); { float sd = atan(iA.x, iA.z + 52.) * 57.29578; bool aw = sd > -163.6 && sd < -114.4; float k = fract(iD.z * 13.7); vC = vec4(k < .22 ? vec3(.66, .65, .61) : aw ? uTwA : uTwH, 1.); } vD = iE; vP = ivec2(9, int(iD.z * 997.)); vAo = 1.; vNear = distance(w, cameraPosition); vFar = distance(iA.xyz + vec3(0., 1., 0.), cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); return; }
#endif
  // 体つき：肩幅と太さ（近くの人どうしが同じ形に見えないように）
  float wd = iD.y; if (part == 0 || part == 6) { p.x *= mix(1., wd, .8); p.z *= wd; } else if (part == 1) p.x += sign(p.x) * (wd - 1.) * .14;
  mat4 m = boneOf(int(aBone.x), low, up, idle, iB.y) * aW + boneOf(int(aBone.y), low, up, idle, iB.y) * (1. - aW);
  vec3 q = (m * vec4(p, 1.)).xyz * iD.x, n = mat3(m) * normal; if (iE.w < 0. && (part == 0 || part == 4)) q.z = max(q.z, -.265 - .075 * clamp((q.y - .40) / .45, 0., 1.) - 3. * max(0., q.y - .86) - 1.2 * clamp(iB.x, 0., 1.)); // 座っている人の服が、背もたれを突き抜けないように
  float c = cos(iA.w), s = sin(iA.w); mat3 y = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
  vec3 w = y * q + iA.xyz; vN = y * n; vW = w; vC = iC; vD = iE; vP = ivec2(part, int(iD.z * 997.)); vAo = aAo; vNear = distance(w, cameraPosition); vFar = distance(iA.xyz + vec3(0., 1., 0.), cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
  const FRAG = `precision highp float; precision highp int; ${SM} precision highp sampler2D;
in vec3 vN, vW, vR; in vec4 vC; flat in vec4 vD; flat in ivec2 vP; in float vAo, vNear; flat in float vFar; out vec4 o;
uniform vec3 cameraPosition; uniform sampler2D uNum; uniform float uNearCut, uFine, uRad; ${LIGHT}
const vec3 SK[4] = vec3[4](vec3(.62, .42, .30), vec3(.55, .36, .25), vec3(.68, .48, .36), vec3(.46, .29, .20));
const vec3 HR[4] = vec3[4](vec3(.012, .010, .010), vec3(.030, .018, .012), vec3(.075, .040, .020), vec3(.16, .15, .145));
const vec3 PT[6] = vec3[6](vec3(.030, .040, .075), vec3(.022, .022, .025), vec3(.20, .16, .11), vec3(.07, .075, .085), vec3(.62, .62, .60), vec3(.30, .31, .33));
void main(){
  float dth = h21(gl_FragCoord.xy + .37), veil = floor(vD.y / 8.) / 15.; int hr = int(mod(vD.y, 8.)), sp = int(vD.x);
  if (veil > .01 && dth < veil * 1.02) discard; if (uRad > 0. && vFar >= uRad) discard; if (vNear < uNearCut) discard;
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW), alb; int part = vP.x, sd = vP.y; float ao = vAo;
  vec3 shirt = vC.rgb; bool uni = (sd % 3) != 0 || sp > 0;
  if (part == 0) { alb = shirt; float ax = abs(vR.x), lum = dot(shirt, vec3(.3, .6, .1)); bool top = vR.y > 1.;
    if (uni) { float slv = ax * .407 + (1.405 - vR.y) * .913; alb = mix(alb, lum > .3 ? vec3(.10, .10, .12) : vec3(.66), sstep(.172, .178, slv) * step(.20, ax) * (1. - sstep(.188, .193, slv)) * .8); }
    if (sp == 2) { float vst = step(ax, .150) * step(vR.y, 1.40) ; alb = mix(alb, vec3(.42, .62, .05), vst); alb = mix(alb, vec3(.72), vst * step(abs(vR.y - 1.02), .022)); }
    if (sp == 1) { alb = mix(alb, vec3(.42, .022, .018), step(vR.y, .885)); alb = mix(alb, vec3(.42, .022, .018), step(ax, .040) * step(.02, vR.z)); }
    vec2 nU = vec2(.5 - vR.x / .27, (vR.y - 1.00) / .37) / vec2(8., 4.), nX = dFdx(nU), nY = dFdy(nU); if (uni && vR.z < -.02 && ax < .135 && vR.y > 1.00 && vR.y < 1.37) { vec2 uv = nU * vec2(8., 4.); int t = sp == 1 ? 16 : sp == 2 ? 17 : sd % 16; if (sp != 1 && sp != 2 && uv.y < .73) t = (sd / 16 + sd * 5) % 16; float a = textureGrad(uNum, (vec2(float(t % 8), float(3 - t / 8)) + clamp(uv, .02, .98)) / vec2(8., 4.), nX, nY).r; vec3 ink = sp == 1 ? vec3(.42, .022, .018) : sp == 2 ? vec3(.02, .03, .06) : lum > .3 ? vec3(.07, .07, .08) : vec3(.74, .73, .70); alb = mix(alb, ink, a * .96); }
    if (uFine > .5) { float w = n2(vR.xy * 260.) * n2(vR.yz * 240. + 7.); alb *= .90 + .22 * w; } }
  else if (part == 1) alb = vD.w < -1.5 && vR.y > .845 ? shirt * .92 : SK[sd & 3];
  else if (part == 2) { alb = SK[sd & 3]; float f = sstep(.02, .09, vR.z); alb *= mix(1., .80, f); float ey = sstep(1.5, .55, length(vec2(abs(vR.x) - .031, (vR.y - 1.630) * 1.7) / .013)), bw = sstep(1.3, .5, length(vec2(abs(vR.x) - .032, (vR.y - 1.652 + abs(vR.x) * .12) * 3.6) / .017)), mo = sstep(1.4, .5, length(vec2(vR.x, (vR.y - 1.568) * 3.4) / .020)); alb = mix(alb, vec3(.05, .035, .03), max(ey * .80, bw * .62) * f); alb = mix(alb, alb * vec3(.62, .42, .42), mo * .7 * f); ao *= mix(1., .72, f * sstep(1.68, 1.60, vR.y)); }
  else if (part == 3) { alb = HR[hr]; float st = uFine > .5 ? n2(vec2(atan(vR.x, -vR.z) * 46., vR.y * 26.)) : .5; alb *= .55 + .9 * st; }
  else if (part == 4) { alb = sp == 2 ? vec3(.02, .03, .06) : shirt.r + shirt.g + shirt.b > 1.5 ? vec3(.05, .06, .10) : shirt * .85; if (vR.z > .075) alb *= .72; }
  else if (part == 5) alb = sp == 1 ? vec3(.50, .03, .02) : vec3(.70, .69, .66); else if (part == 6) alb = PT[int(vD.z)]; else if (part == 9) { alb = mix(shirt, vec3(.72), step(.40, abs(vR.y - .5))); if (!gl_FrontFacing) n = -n; } else alb = (sd & 1) == 0 ? vec3(.55) : vec3(.03);
  if (uFine > .5 && part == 0) { vec3 g = vec3(n2(vR.yz * 34. + 3.) - .5, n2(vR.xy * vec2(26., 40.)) - .5, n2(vR.zx * 30.) - .5); n = normalize(n + g * .30); }
  vec3 K = kdir(vW); float rim = pow(1. - max(0., dot(n, v)), 2.2), bk = max(0., -dot(v, K) * .6 + .4); vec3 L = lit(n, ao, vW), h = normalize(K + v); float sg = pow(max(0., dot(n, h)), part == 3 ? 24. : 14.) * (part == 3 ? .10 : part == 1 || part == 2 ? .06 : .02);
  vec3 c = alb * L + uKeyACol * rim * bk * max(0., dot(n, K) * .8 + .35) * ao * (.22 + alb * 1.9) * (sp == 1 ? 1.3 : 1.) + uKeyACol * sg * ao; if (sp == 1) c += alb * .10;
  c = haze(c, vNear); o = vec4(tone(c), 1.); }`;
  // 背番号（名前は架空）
  function numbers() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#fff'; x.textAlign = 'center'; const L = [['MOMOI', 14], ['ARASHI', 38], ['KUGA', 5], ['TOKIWA', 29], ['HAYASE', 44], ['MINASE', 66], ['KASUGA', 88], ['YUZUKI', 23], ['AOTSUKI', 9], ['RIKUO', 71], ['SHIDO', 0], ['OBORO', 57], ['TSUBAKI', 32], ['HIBIKI', 19], ['NAGUMO', 48], ['ENJO', 91]];
    L.forEach(([n, k], i) => { const X = i % 8 * 128 + 64, Y = (i >> 3) * 128; x.font = '700 23px "Arial Narrow",Arial,sans-serif'; x.fillText(n, X, Y + 27, 112); x.font = '900 92px "Arial Narrow",Arial,sans-serif'; x.fillText(String(k), X, Y + 112, 100); });
    x.font = '900 104px "Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP",serif'; x.fillText('扇', 64, 256 + 102, 120); x.font = '900 52px "Hiragino Sans","Noto Sans CJK JP",sans-serif'; x.fillText('警備', 192, 256 + 70, 116);
    const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
  }
  const API = { ID, NAMES, F, ROWL, LIGHT, SM };
  // 作る：L は光の uniform（全部品で共有）
  API.create = async function (url, L) {
    const lods = parse(await (await fetch(url)).arrayBuffer()), pose = poseTexture(), num = numbers();
    const tw1 = { value: new THREE.Color(0.6, 0.1, 0.1) }, tw2 = { value: new THREE.Color(0.1, 0.2, 0.6) }; const mat = (fine, tw, frag) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, defines: tw ? { TOWEL: 1 } : {}, side: tw ? THREE.DoubleSide : THREE.FrontSide, vertexShader: VERT, fragmentShader: frag || FRAG, uniforms: { uPose: { value: pose }, uNum: { value: num }, uNearCut: { value: 0.75 }, uFine: { value: fine ? 1 : 0 }, uRad: { value: 0 }, uTwH: tw1, uTwA: tw2, ...L } });
    const strip = (() => { const p = [], ix = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) p.push(i / 7, j, 0); for (let i = 0; i < 7; i++) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); return { p, ix }; })();
    // 1つの入れ物に max 人まで。rows へ書いて commit する
    function batch(lod, max, fine, frag) { const g = geometry(lods[lod]), A = {}; for (const k of ['iA', 'iB', 'iC', 'iD', 'iE']) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); A[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A[k]); } g.instanceCount = 0; const m = new THREE.Mesh(g, mat(fine, 0, frag)); m.frustumCulled = false; m.tris = lods[lod].ib.length / 3;
      const tg = new THREE.InstancedBufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(strip.p, 3)); for (const [k, n] of [['normal', 3], ['aPart', 2], ['aBone', 2], ['aAo', 1], ['aW', 1]]) tg.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(16 * n), n)); tg.setIndex(strip.ix); for (const k in A) tg.setAttribute(k, A[k]); const tm = new THREE.Mesh(tg, mat(0, 1, frag)); tm.frustumCulled = false; m.add(tm);
      return { mesh: m, towel: tm, max, n: 0, A, begin() { this.n = 0; }, add(x, y, z, yaw, s, amt, act, fr, r, gg, b, vr, h, w, seed, idle, skin, hair, pants, low) { if (this.n >= max) return; const o = this.n++ * 4, q = A; let a = q.iA.array; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = yaw; a = q.iB.array; a[o] = s; a[o + 1] = amt; a[o + 2] = act; a[o + 3] = fr; a = q.iC.array; a[o] = r; a[o + 1] = gg; a[o + 2] = b; a[o + 3] = vr; a = q.iD.array; a[o] = h; a[o + 1] = w; a[o + 2] = seed; a[o + 3] = idle; a = q.iE.array; a[o] = skin; a[o + 1] = hair; a[o + 2] = pants; a[o + 3] = low; }, commit() { g.instanceCount = tg.instanceCount = this.n; m.visible = this.n > 0; for (const k in A) { A[k].updateRange.offset = 0; A[k].updateRange.count = this.n * 4; A[k].needsUpdate = true; } } }; }
    return { batch, pose, num, lods, mat, tw1, tw2 };
  };
  API.pose = { CLIP, rise, step, ik, armMat, SH, UA, FA, UP0 }; root.SendouPeople = API;
})(window);
