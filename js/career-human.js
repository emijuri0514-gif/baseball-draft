// スカウト20年記の立体の人物：骨格と姿勢（three.js r128）
// ・関節の基準点（J）を先に決め、姿勢は骨の角度だけで決める。骨の長さは、どの姿勢でも変わらない
// ・足・尻・手は、接する面（床・椅子・机・体）から位置を決め、ひざとひじを後から計算する。だから、浮いたりめり込んだりしない
// ・同じ人（番号）・同じ姿勢・同じ時刻なら、いつも同じ形になる。乱数は番号から作る
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  // ---------- 骨格 ----------
  // 身長 1.72m の人が、腕を下げて立った姿勢。左（x が正）だけを書き、右は折り返す。単位は m
  const J = { hips: [0, .950, 0], spine: [0, 1.060, -.006], chest: [0, 1.210, -.014], neck: [0, 1.452, -.030], head: [0, 1.545, -.008], clav: [.022, 1.424, -.004], arm: [.178, 1.404, -.018], fore: [.199, 1.105, -.018], hand: [.209, .856, .002], thigh: [.088, .912, 0], shin: [.092, .491, .006], foot: [.094, .070, -.014], toe: [.099, .020, .120] };
  // 指：付け根・第二関節・第一関節（手の骨の中。下が指先、-x が手のひら、+z が親指）
  const FING = { index: [[.2095, .7690, .0300], [.2065, .7275, .0320], [.2040, .7020, .0325]], middle: [[.2115, .7665, .0085], [.2085, .7205, .0090], [.2060, .6925, .0090]], ring: [[.2110, .7700, -.0125], [.2080, .7265, -.0140], [.2055, .6995, -.0145]], little: [[.2085, .7770, -.0320], [.2060, .7430, -.0355], [.2040, .7225, -.0370]], thumb: [[.1960, .8330, .0230], [.1860, .8020, .0440], [.1810, .7740, .0560]] };
  const NAMES = ['hips', 'spine', 'chest', 'neck', 'head'], SIDE = ['clav', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot', 'toe'], FN = Object.keys(FING), HALF = ['armH', 'foreH', 'handH', 'thighH', 'shinH'], BONES = [...NAMES]; // 名前の最後の L・R が左右
  const PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck' }, REST = {}; NAMES.forEach(n => { REST[n] = J[n]; });
  const mir = (p, s) => [p[0] * s, p[1], p[2]];
  [['L', 1], ['R', -1]].forEach(([k, s]) => { SIDE.forEach(n => { BONES.push(n + k); REST[n + k] = mir(J[n], s); PARENT[n + k] = { clav: 'chest', arm: 'clav' + k, fore: 'arm' + k, hand: 'fore' + k, thigh: 'hips', shin: 'thigh' + k, foot: 'shin' + k, toe: 'foot' + k }[n]; }); FN.forEach(f => FING[f].forEach((p, i) => { const n = f + i + k; BONES.push(n); REST[n] = mir(p, s); PARENT[n] = i ? f + (i - 1) + k : 'hand' + k; })); HALF.forEach(n => { const b = n.slice(0, -1) + k; BONES.push(n + k); REST[n + k] = REST[b]; PARENT[n + k] = PARENT[b]; }); });
  const ID = Object.fromEntries(BONES.map((n, i) => [n, i])), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const LEN = { up: dist(J.arm, J.fore), low: dist(J.fore, J.hand), th: dist(J.thigh, J.shin), sh: dist(J.shin, J.foot) };

  // ---------- 姿勢 ----------
  // hip 骨盤の位置と傾き、bend 背すじ（前へ倒す・横・ひねり）、手は [どこに置くか]。座標は人の足もと（床）が原点、前が +z
  // 手 h：at 手首ではなく「手のひらの真ん中」の位置、n 手のひらの向き、f 指の向き、e ひじを逃がす向き、c 指の曲がり（0 伸ばす〜1 握る）、sp 指の開き、own 体に付いて動くか
  const SEAT = .42, DESK = .70, PALM = .0165, EDGE = .24; // 座面・机の高さ、手のひらの厚み、机の手前の縁
  const POSE = {
    stand: { sit: 0, hip: [0, 0, 0], bend: [.02, 0, 0], L: { hang: 1, c: .28 }, R: { hang: 1, c: .28 }, feet: [[.092, -.030, .10], [.092, -.030, .10]] },
    rest: { sit: 1, hip: [0, 0, -.10], bend: [.16, 0, 0], L: { on: 1, at: [.105, 0, .385], f: [-.62, 0, .78], e: [.30, -.78, -.42], c: .22 }, R: { on: 1, at: [-.095, 0, .375], f: [.66, 0, .75], e: [-.30, -.78, -.42], c: .34 } },
    lean: { sit: 1, hip: [0, .02, .12], bend: [.34, -.02, -.05], L: { on: 1, at: [.095, 0, .47], f: [-.50, 0, .86], e: [.42, -.75, -.25], c: .18 }, R: { on: 1, at: [-.095, 0, .47], f: [.50, 0, .86], e: [-.42, -.75, -.25], c: .18 } },
    fold: { sit: 1, hip: [0, 0, -.16], bend: [.05, .02, -.04], L: { own: 1, tuck: 1, at: [-.100, 1.165, .112], n: [-.35, .25, -.90], f: [-.92, .30, .10], e: [.50, -.84, .10], c: .30 }, R: { grip: .60, e: [-.50, -.84, .10], c: [.15, .17, .20, .24], t: .55, sp: -.02 } },
    // 考える（あごに手）・話しながら手を開く・頭を下げる・うなだれる・こぶし・拍手
    think: { sit: 1, hip: [0, 0, -.02], bend: [.22, 0, .03], L: { own: 2, at: [.030, 1.462, .118], n: [-.30, .55, -.78], f: [-.80, .58, .10], e: [.35, -.90, .25], c: [.30, .55, .62, .68], t: .15 }, R: { on: 1, at: [-.02, 0, .34], f: [.80, 0, .60], e: [-.32, -.80, -.35] } },
    open: { sit: 1, hip: [0, 0, -.04], bend: [.18, 0, 0], L: { at: [.185, .850, .405], n: [-.62, .72, .10], f: [.04, .22, .97], e: [.36, -.90, -.2], c: [.14, .20, .26, .32], t: 0 }, R: { on: 1, at: [-.11, 0, .37], f: [.60, 0, .80], e: [-.30, -.78, -.42] } },
    bow: { sit: 1, hip: [0, 0, .28], bend: [.62, 0, 0], head: [.55, 0, 0], L: { lap: 1, at: [.105, 0, .30], e: [.7, .1, -.7] }, R: { lap: 1, at: [-.105, 0, .30], e: [-.7, .1, -.7] } },
    slump: { sit: 1, hip: [0, 0, -.10], bend: [.30, 0, 0], head: [.42, 0, 0], L: { lap: 1, at: [.105, 0, .285], e: [.42, -.35, -.8] }, R: { lap: 1, at: [-.105, 0, .285], e: [-.42, -.35, -.8] } },
    pump: { sit: 1, hip: [0, 0, -.02], bend: [.08, 0, 0], L: { own: 1, at: [.205, 1.285, .245], n: [-.92, .10, -.38], f: [-.12, .97, .20], e: [.62, -.90, -.25], c: 1.0, t: .9 }, R: { on: 1, at: [-.10, 0, .37], f: [.62, 0, .78], e: [-.55, -.5, -.35] } },
    clap: { sit: 1, hip: [0, 0, -.02], bend: [.06, 0, 0], L: { own: 1, at: [.0175, 1.235, .285], n: [-1, 0, .02], f: [-.10, .62, .78], e: [.80, -.80, -.1], c: .06, t: .1 }, R: { own: 1, at: [-.0175, 1.228, .280], n: [1, 0, .02], f: [.16, .50, .85], e: [-.80, -.80, -.1], c: .08, t: .1 } },
    lap: { sit: 1, hip: [0, 0, -.06], bend: [.06, 0, 0], L: { lap: 1, at: [.105, 0, .275], e: [.42, -.35, -.8], c: .20 }, R: { lap: 1, at: [-.105, 0, .275], e: [-.42, -.35, -.8], c: .20 } }
  };
  // vary：同じ気持ちでも、人ごとに違う座り方。最後の数字が 1 のものは、左右を入れ替える
  Object.assign(POSE, {
    rest: { ...POSE.rest, bend: [.16, .025, .05], L: { ...POSE.rest.L, at: [.085, 0, .425] }, R: { ...POSE.rest.R, at: [-.120, 0, .335], f: [.80, 0, .60] } },
    restB: { sit: 1, hip: [.012, 0, -.06], bend: [.20, .085, -.06], L: { on: 1, at: [.060, 0, .345], f: [-.93, 0, .36], e: [.45, -.80, -.20] }, R: { lap: 1, at: [-.115, 0, .262], e: [-.45, -.3, -.8] } },
    restC: { sit: 1, hip: [-.008, 0, -.12], bend: [.10, -.035, .09], L: { on: 1, at: [.165, 0, .365], f: [-.30, 0, .95], e: [.32, -.80, -.40] }, R: { on: 1, at: [-.040, 0, .350], f: [.88, 0, .48], e: [-.36, -.80, -.35] } },
    leanB: { sit: 1, hip: [0, .02, .10], bend: [.33, .075, .06], L: { on: 1, at: [.040, 0, .400], f: [-.96, 0, .28], e: [.55, -.70, .1] }, R: { on: 1, at: [-.150, 0, .500], f: [.30, 0, .95], e: [-.45, -.70, -.2] } },
    lapB: { sit: 1, hip: [0, 0, -.06], bend: [.08, .03, -.05], L: { lap: 1, at: [.105, 0, .335], e: [.42, -.35, -.8] }, R: { lap: 1, at: [-.105, 0, .262], e: [-.45, -.3, -.8] } }
  });
  POSE.lap = { ...POSE.lap, bend: [.05, -.02, .03], L: { ...POSE.lap.L, at: [.105, 0, .240] }, R: { ...POSE.lap.R, at: [-.105, 0, .300] } };
  const flipH = h => { const o = { ...h }; ['at', 'n', 'f', 'e'].forEach(k => { if (h[k]) o[k] = [-h[k][0], h[k][1], h[k][2]]; }); return o; }, mirror = P => ({ ...P, hip: [-P.hip[0], P.hip[1], P.hip[2]], bend: [P.bend[0], -P.bend[1], -P.bend[2]], ...(P.head ? { head: [P.head[0], -P.head[1], -P.head[2]] } : {}), L: flipH(P.R), R: flipH(P.L) });
  const VARY = { rest: [['rest', 0], ['restB', 1], ['restC', 0], ['restB', 0], ['rest', 1], ['restC', 1]], lean: [['lean', 0], ['leanB', 0], ['leanB', 1]], lap: [['lap', 0], ['lapB', 1], ['lap', 1]], fold: [['fold', 0], ['fold', 1]], open: [['open', 0], ['open', 1]], think: [['think', 0], ['think', 1]] }, MADE = {}, vary = (n, i) => { const L = VARY[n]; if (!L) return POSE[n]; const [k, m] = L[((i % L.length) + L.length) % L.length], q = k + m; return MADE[q] || (MADE[q] = m ? mirror(POSE[k]) : POSE[k]); };
  // 手の面で、机や太ももに触れる所：手首の下のふくらみと、指先（骨の位置と太さ）
  const SET = {}, HEEL = [[.1840, .835], [.1835, .815], [.1855, .884]], TIPS = { index: [.2022, .6800, .0325, .0068], middle: [.2042, .6685, .0088, .0069], ring: [.2037, .6765, -.0148, .0065], little: [.2026, .7050, -.0378, .0057], thumb: [.1785, .7485, .0635, .0084] };
  const V = (...a) => new THREE.Vector3(...a), Q = () => new THREE.Quaternion(), Mx = () => new THREE.Matrix4();

  // 布が面に触れる所：座面より下の尻・太もも、机より下の袖は、面の上でつぶれる。画面の側（js/career-person.js）でも同じ式を使う
  function press(v, r, P, k) { if (!P.sit) return v; const seat = P.seat || SEAT, desk = P.desk || DESK, ed = P.edge === undefined ? EDGE : P.edge; if (r[1] > .55 && r[1] < 1.15 && Math.abs(r[0]) < .20 && v.y > seat - .11 && v.z < .30 && v.y < seat) v.y = seat; if (r[1] > .84 && r[1] < 1.22 && Math.abs(r[0]) > .15 && (P.L.on || P.R.on) && v.z > ed && v.y > desk - .09 && v.y < desk + .008) v.y = desk + .0004; return v; }
  class Body {
    // k：身長の倍率
    // k：身長の倍率、tor 胴の太さ、gir 手足の太さ、sw 肩幅（m）、leg 脚の長さ、hd 頭の大きさ
    constructor(o = {}) {
      this.k = o.k || 1; this.g = {}; BONES.forEach(n => { this.g[n] = { p: V(), q: Q() }; }); this.mats = BONES.map(Mx); this.err = {}; const tor = o.tor || 1, gir = o.gir || 1, leg = o.leg || 1, hd = o.hd || 1, sw = o.sw || 0; this.tor = tor; this.gir = gir; this.S = {}; this.own = {}; this.stoop = o.stoop || 0;
      const kind = n => (/^(thigh|shin)/.test(n) ? [gir, leg, gir] : /^(arm|fore)/.test(n) ? [gir, 1, gir] : /^(hips|spine|chest)/.test(n) ? [tor, 1, tor] : /^clav/.test(n) ? [1, 1, tor] : n === 'head' ? [hd, hd, hd] : n === 'neck' ? [(1 + gir) / 2, 1, (1 + gir) / 2] : [1, 1, 1]);
      BONES.forEach(n => { this.S[n] = kind(n); }); BONES.forEach(n => { const p = PARENT[n], r = REST[n]; if (!p) { this.own[n] = [r[0], r[1] + (leg - 1) * (J.thigh[1] - J.foot[1]), r[2]]; return; } const a = this.own[p], b = REST[p], s = this.S[p], w = /^arm/.test(n) ? sw * Math.sign(r[0]) : 0, tw = /^clav/.test(n) ? 1 : s[0]; this.own[n] = [a[0] + (r[0] - b[0]) * (/^(thigh|spine|chest|neck|head)/.test(n) ? (tw + 1) / 2 : 1) + w, a[1] + (r[1] - b[1]) * (/^(thigh|shin)/.test(p) ? leg : 1), a[2] + (r[2] - b[2])]; });
    }
    rest(n) { return V(...this.own[n]).multiplyScalar(this.k); }
    // 親の骨に付けて動かす：回転 q（部屋の向き）
    hang(n, q) { const a = this.g[PARENT[n]], b = this.g[n], d = this.rest(n).sub(this.rest(PARENT[n])).applyQuaternion(a.q); b.p.copy(a.p).add(d); b.q.copy(q); return b; }
    // 2本の骨を、先端が t に着くように曲げる。pole：関節を逃がす向き。ref：骨の「前」が、曲げた面のどちらを向くか
    two(a, b, c, t, pole, sgn) {
      const A = this.g[a].p, l1 = this.rest(a).distanceTo(this.rest(b)), l2 = this.rest(b).distanceTo(this.rest(c)), d = V().subVectors(t, A), D0 = d.length(), D = clamp(D0, Math.abs(l1 - l2) + .02, (l1 + l2) * .9985); d.normalize(); this.err[c] = D0 - D;
      const n = V().copy(pole).addScaledVector(d, -pole.dot(d)); if (n.lengthSq() < 1e-6) n.set(0, 0, 1).addScaledVector(d, -d.z); n.normalize(); const x = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), E = V().copy(A).addScaledVector(d, l1 * x).addScaledVector(n, l1 * Math.sqrt(Math.max(0, 1 - x * x))), W = V().copy(A).addScaledVector(d, D);
      const aim = (n1, n2, p, q) => { const r = this.rest(n2).sub(this.rest(n1)).normalize(), v = V().subVectors(q, p).normalize(), fr = V(0, 0, 1), f0 = V().copy(fr).addScaledVector(r, -fr.dot(r)).normalize(), h = V().copy(n).multiplyScalar(sgn), f1 = h.addScaledVector(v, -h.dot(v)).normalize(), m0 = Mx().makeBasis(V().crossVectors(r, f0), r, f0), m1 = Mx().makeBasis(V().crossVectors(v, f1), v, f1); return Q().setFromRotationMatrix(m1.multiply(m0.transpose())); };
      this.g[a].q.copy(aim(a, b, A, E)); this.g[b].p.copy(E); this.g[b].q.copy(aim(b, c, E, W)); this.g[c].p.copy(W);
    }
    // 手のひらの向き n と、指の向き f から、手の回転を作る（腕を下げたとき：指は下、手のひらは内側）
    palm(s, n, f) { const y = V().copy(f).normalize().negate(), nx = V().copy(n).addScaledVector(y, -n.dot(y)).normalize(), x = nx.multiplyScalar(-s), z = V().crossVectors(x, y); return Q().setFromRotationMatrix(Mx().makeBasis(x, y, z)); }
    // 指の曲がり。手の骨から見た回転と、指先の位置（手首からの距離 u・手のひら側への深さ v）を返す
    curl(s, H, tc) {
      const E = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), cu = H.c === undefined ? .2 : H.c, C = Array.isArray(cu) ? cu : [cu, cu, cu, cu], ax = V(0, 0, 1), sp = H.sp || 0, q = {}, tip = {}, K = s > 0 ? 'L' : 'R', W = REST['hand' + K];
      const chain = (fn, Qs) => { const p = V(...REST[fn + 0 + K]).sub(V(...W)), J3 = []; for (let m = 0; m < 3; m++) { J3.push([-p.y, -s * p.x, m ? .0085 : .0070]); q[fn + m] = Qs[m]; const a = REST[fn + m + K], t = TIPS[fn], b = m < 2 ? REST[fn + (m + 1) + K] : [t[0] * s, t[1], t[2]]; p.add(V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).applyQuaternion(Qs[m])); } tip[fn] = [-p.y, -s * p.x, TIPS[fn][3]]; if (fn === 'thumb') tip.joints = J3; };
      ['index', 'middle', 'ring', 'little'].forEach((fn, i) => { const c = C[i] * (1 + (i - 1) * .10), a = [c * 1.35, c * 1.65, c * 1.05]; let r = Q().setFromAxisAngle(V(1, 0, 0), (1.2 - i) * (.05 + sp)); chain(fn, a.map(v => (r = r.clone().multiply(Q().setFromAxisAngle(ax, -s * v))))); });
      const T = t => { let r = E(-t * .35, s * -t * .5, -s * t * .35); chain('thumb', [0, 1, 2].map(m => (m ? (r = r.clone().multiply(E(-t * .15, 0, -s * t * .7))) : r))); return tip.thumb; }; T(tc === undefined ? (H.t === undefined ? .25 : H.t) : tc); return { q, tip, T };
    }
    // 平らな面に置く手：手首の下のふくらみを面に付け、5本の指先が全部、面に触れる曲がりを探す。d は手首から面までの高さ、a は手の傾き
    settle(s, H) {
      const a = H.a || 0, rd = H.lap ? [.0055, .0004, .0018, .0068, .009] : [0, 0, 0, 0, 0], key = s + '|' + a + '|' + (H.sp || 0) + (H.lap ? 'L' : ''), got = SET[key]; if (got) return got; const W = REST.handL, ca = Math.cos(a), sa = Math.sin(a), d = Math.max(...HEEL.map(p => (W[0] - p[0]) * ca + (W[1] - p[1]) * sa)) + .004, dep = ([u, v, r]) => v * ca + u * sa + r, find = (lo, hi, f, e) => { for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (f(m) > d + e) hi = m; else lo = m; } return (lo + hi) / 2; };
      const c = [0, 1, 2, 3].map(i => find(-.1, .9, v => { const C = [.2, .2, .2, .2]; C[i] = v; return dep(this.curl(s, { ...H, c: C }).tip[FN[i]]); }, rd[i])), t = find(-.75, 1, v => { const q = this.curl(s, { ...H, c }, v).tip; return Math.max(dep(q.thumb), dep(q.joints[1]), dep(q.joints[2])); }, rd[4]); return SET[key] = { q: this.curl(s, { ...H, c }, t).q, a, d, c, t };
    }
    // 手の置き方 H から、手首の位置 w・手の向き q・ひじを逃がす向き e・指 f を決める
    reach(H, s, P, bf) {
      const k = this.k, g = this.g, K = s > 0 ? 'L' : 'R', E = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), sh = g['arm' + K].p;
      if (H.hang) return { w: sh.clone().add(V(s * .052, -(LEN.up + LEN.low) * .985, .050 + bf * .1).multiplyScalar(k)), q: E(bf * .3, 0, 0).multiply(E(.10, s * .18, s * .05)), e: V(s * .35, 0, -1), f: this.curl(s, H).q };
      if (H.grip) { // 反対の二の腕に添える手。t：肩からひじまでの割合
        const O = K === 'L' ? 'R' : 'L', a = g['arm' + O].p, b = g['fore' + O].p, ax = V().subVectors(b, a).normalize(), d = V(-s * .55, .10, .83).applyQuaternion(g.chest.q); d.addScaledVector(ax, -d.dot(ax)).normalize(); const f = V().crossVectors(ax, d).multiplyScalar(s).addScaledVector(ax, -.34).normalize(), c = V().lerpVectors(a, b, H.grip).addScaledVector(d, (.0575 * this.gir + .0165) * k), n = d.clone().negate(), q = this.palm(s, n, f);
        return { w: c.addScaledVector(f, -.030 * k).sub(V(-.004 * s, -.078, .002).multiplyScalar(k).applyQuaternion(q)), q, e: V(...H.e).applyQuaternion(g.chest.q), f: this.curl(s, H).q };
      }
      if (H.on || H.lap) { // 面に置く手
        const c = this.settle(s, H), at = V(...H.at), n = V(0, -1, 0), f = V(0, 0, 1); at.multiplyScalar(k); at.z += P.back || 0;
        if (H.lap) { const a = g['thigh' + K].p, b = g['shin' + K].p, t = clamp((at.z - a.z) / (b.z - a.z || 1), 0, 1), th = V().lerpVectors(a, b, t), R = [[0, .099], [.24, .097], [.60, .0885], [.88, .0775], [1, .075]]; let r = R[4][1]; for (let i = 1; i < 5; i++) if (t <= R[i][0]) { r = lerp(R[i - 1][1], R[i][1], (t - R[i - 1][0]) / (R[i][0] - R[i - 1][0])); break; } f.subVectors(b, a).normalize(); n.set(0, -1, 0).addScaledVector(f, f.y).normalize(); at.copy(th).addScaledVector(n, -(r * this.gir + .001) * k).add(V(s * -.010 * k, 0, 0)); f.add(V(-s * .14, 0, 0)).normalize(); } else { f.set(...H.f).setY(0).normalize(); at.y = (P.desk || DESK) + (H.up || 0); }
        const f2 = f.clone().multiplyScalar(Math.cos(c.a)).addScaledVector(n, Math.sin(c.a)), n2 = n.clone().multiplyScalar(Math.cos(c.a)).addScaledVector(f, -Math.sin(c.a)); return { w: at.clone().addScaledVector(n, -c.d * k).addScaledVector(f, -.078 * k), q: this.palm(s, n2, f2), e: V(...H.e), f: c.q };
      }
      const at = V(...H.at), n = H.n ? V(...H.n) : V(0, -1, 0), f = V(...H.f), pole = V(...H.e); if (H.own) { const b = g[H.own === 2 ? 'head' : 'chest']; at.multiplyScalar(k).sub(V(...REST[H.own === 2 ? 'head' : 'chest']).multiplyScalar(k)).applyQuaternion(b.q).add(b.p); n.applyQuaternion(b.q); f.applyQuaternion(b.q); pole.applyQuaternion(g.chest.q); } else { at.multiplyScalar(k); at.y += (P.desk || DESK) - DESK * k; at.z += P.back || 0; }
      const q = this.palm(s, n, f); return { w: at.sub(V(-.004 * s, -.078, .002).multiplyScalar(k).applyQuaternion(q)), q, e: pole, f: this.curl(s, H).q };
    }
    // P：姿勢、P0 と t：前の姿勢と、移り具合（0〜1）。手は、前と次の置き場所を先に計算してから、弧を描いて移す
    pose(P, P0, t = 1) {
      let bf = 0; const k = this.k, g = this.g, E = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), mix = P0 && t < 1, L = (a, b) => (mix ? lerp(a, b, t) : b), A = P0 || P, sit = L(A.sit || 0, P.sit || 0), back = P.back || 0, hip = P.hip.map((v, i) => L(A.hip[i], v)), bd = P.bend.map((v, i) => L(A.bend[i], v)), [, bs, bt] = bd, h = (P.head || [0, 0, 0]), yaw = P.yaw || 0; bf = bd[0] + this.stoop;
      // 骨盤：座るときは、座面から尻の厚みだけ上
      g.hips.p.set(hip[0], lerp(this.own.hips[1] * k - (P.sink || .0015), (P.seat || SEAT) + (REST.hips[1] - REST.thighL[1] + .104 * (this.tor + this.gir) / 2) * k, sit), back); g.hips.q.copy(E(hip[2], yaw, 0));
      // 背すじ：3つに分けて曲げる
      this.hang('spine', E(hip[2] + (bf - hip[2]) * .45, yaw + bt * .4, bs * .4)); this.hang('chest', E(bf, yaw + bt, bs)); this.hang('neck', E(lerp(bf, h[0], .55) + .13, lerp(yaw + bt, h[1] + yaw, .45), lerp(bs, h[2], .5))); this.hang('head', E(h[0], h[1] + yaw, h[2]));
      (P.L.grip || (P0 && P0.L.grip) ? ['R', 'L'] : ['L', 'R']).forEach(K => { const i = K === 'L' ? 0 : 1, s = i ? -1 : 1;
        // 脚：足首は、床から足の厚みだけ上。ひざは前へ
        this.hang('thigh' + K, g.hips.q); const ft = (P.feet || (sit > .5 ? [[.105, .412, .12], [.105, .412, .12]] : POSE.stand.feet))[i], ank = V(ft[0] * s * k + hip[0], REST.footL[1] * k, ft[1] * k + REST.footL[2] * k + back); this.two('thigh' + K, 'shin' + K, 'foot' + K, ank, V(s * (.10 + (P.knee || 0)), 0, 1), 1); g['foot' + K].q.copy(E(0, s * ft[2], 0)); this.hang('toe' + K, g['foot' + K].q);
        // 腕
        this.hang('clav' + K, g.chest.q); this.hang('arm' + K, g['clav' + K].q); const c1 = this.reach(P[K], s, P, bf), c0 = mix ? this.reach(P0[K], s, P0, bf) : null, pro = c => { const d = c.w.clone().sub(g['arm' + K].p).applyQuaternion(g.chest.q.clone().invert()).divideScalar((LEN.up + LEN.low) * k); return clamp(d.z, 0, 1) * .10 + clamp(-s * d.x, 0, .8) * .30; }, pr = c0 ? lerp(pro(c0), pro(c1), t) : pro(c1); if (pr > .001) { g['clav' + K].q.multiply(E(0, -s * pr, 0)); this.hang('arm' + K, g['clav' + K].q); } let w = c1.w, hq = c1.q, e = c1.e, fq = c1.f; if (c0) { w = c0.w.clone().lerp(c1.w, t); w.y += Math.sin(t * Math.PI) * Math.min(.075, c0.w.distanceTo(c1.w) * .35); hq = c0.q.clone().slerp(c1.q, t); e = c0.e.clone().lerp(c1.e, t); fq = {}; Object.keys(c1.f).forEach(n => { fq[n] = c0.f[n].clone().slerp(c1.f[n], t); }); } this.two('arm' + K, 'fore' + K, 'hand' + K, w, e, -1);
        g['hand' + K].q.copy(hq); Object.keys(FING).forEach(fn => { for (let m = 0; m < 3; m++) this.hang(fn + m + K, hq.clone().multiply(fq[fn + m])); });
        // 関節の間の骨：前後の骨の、ちょうど中間の向き。曲げた所がやせないようにする
        HALF.forEach(hn => { const c = hn.slice(0, -1) + K, a = g[PARENT[c]], b = g[c], o = g[hn + K]; o.p.copy(b.p); const pa = c.startsWith('hand') ? a.q : a.q; o.q.copy(pa).slerp(b.q, .5); });
      });
      this.P = P; const H = t < .6 && P0 ? P0 : P; this.hide = H.L.tuck ? 'L' : H.R.tuck ? 'R' : ''; return this;
    }
    // 骨ごとの行列（立った姿勢 → いまの姿勢）
    matrices() { const s = V(); BONES.forEach((n, i) => { const b = this.g[n], m = this.mats[i], q = this.S[n]; const h = this.hide && /^(hand|index|middle|ring|little|thumb)/.test(n) && !/^handH/.test(n) && n.endsWith(this.hide) ? .001 : this.k; const sl = /^armH/.test(n) ? 1 - .15 * Math.min(1, 2 * Math.acos(Math.min(1, Math.abs(this.g['clav' + n.slice(-1)].q.dot(this.g['arm' + n.slice(-1)].q)))) / 1.3) : 1; /* 腕を上げた肩は、つぶれて丸みが小さくなる */ s.set(q[0] * h * sl, q[1] * h * sl, q[2] * h * sl); m.compose(h < .01 ? this.g['hand' + this.hide].p : b.p, b.q, s); m.multiply(Mx().makeTranslation(-REST[n][0], -REST[n][1], -REST[n][2])); }); return this.mats; }
    // 骨の長さのずれ（m）
    drift() { let w = 0; BONES.forEach(n => { const p = PARENT[n]; if (!p || n.endsWith('HL') || n.endsWith('HR')) return; w = Math.max(w, Math.abs(this.g[n].p.distanceTo(this.g[p].p) - this.rest(n).distanceTo(this.rest(p)))); }); return w; }
  }
  root.CareerHuman = { J, FING, REST, PARENT, BONES, ID, LEN, POSE, SEAT, DESK, PALM, EDGE, press, vary, mirror, Body };
})(typeof window !== 'undefined' ? window : globalThis);
