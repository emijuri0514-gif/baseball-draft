// スカウト20年記の抽選：壇上に並ぶ球団の代表を、編成会議・入団交渉と同じ人物（js/career-person.js）で描く
// ・会場・抽選箱・カメラ・進み方は、AIドラフトの部品（js/draft-crew.js・draft-lot.js）のまま。元のファイルは変えず、体だけを差し替える
// ・人物は、指名の読み上げの間に1人ずつ作っておく。間に合わなかったとき・立体を出せないときは、もとの代表のまま進む
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1), io = t => t * t * (3 - 2 * t), out = t => 1 - Math.pow(1 - t, 3), pick = (L, n) => L[((n % L.length) + L.length) % L.length], idle = () => new Promise(r => (root.requestIdleCallback ? root.requestIdleCallback(() => r(), { timeout: 400 }) : setTimeout(r, 30)));
  const figs = {}; let live = 0, warm = null;

  // 球団ごとに1人。同じ球団は、その年の間ずっと同じ人。自分の球団は監督が引く
  function look(t, no, seed) {
    const L = root.CareerLooks3D, id = seed * 5 + no * 11 + 3, q = L.traits(id, 'corp'), u = k => (Math.sin(id * 12.9898 + k * 78.233) * 43758.5453 % 1 + 1) % 1, base = t.isUser ? { ...L.LOOKS.mgr, cap: undefined, h: 1 } : { ...q, h: pick([0, 2, 1, 3, 0, 5, 2], id), a: .30 + u(1) * .65, g: u(2) < .3 ? 0 : u(2), o: pick([0, 0, 1, 0, 2, 0, 3], id * 3 + 1), r: [u(3) * .35, 0, 0, .6 + u(4) * .4], body: { k: .97 + u(5) * .065, tor: .97 + u(6) * .10, gir: .95 + u(7) * .09, stoop: u(8) * .05 }, bel: u(9) * .032 };
    return { ...base, wear: 0, suit: pick(['#272b36', '#22242b', '#2b303d', '#34343a'], id >> 1), pants: undefined, tie: root.CareerData ? (root.CareerData.TEAMS.find(x => x.name === t.name) || {}).color || t.color : t.color, st: id % 2, w2: undefined, shoe: '#1b1b1d' };
  }
  const can = () => !!(root.CareerPerson && root.CareerPerson.ready && root.CareerLooks3D && root.DraftLot && root.THREE && !(root.Career3D && root.Career3D.off));
  // 使う人物を、手の空いたときに1人ずつ作る。最後に、描く準備（シェーダー）も済ませる
  async function plan(teams, seed) {
    const id = ++live; if (root.Career3D && root.Career3D.off) return; for (let i = 0; i < 40 && !can(); i++) { await new Promise(r => setTimeout(r, 300)); if (id !== live) return; } if (!can()) return;
    for (const k in figs) if (figs[k].seed !== seed) { figs[k].f.dispose(); delete figs[k]; }
    for (const [i, t] of teams.entries()) { if (figs[t.name]) continue; await idle(); if (id !== live || !can()) return; try { figs[t.name] = { seed, f: new root.CareerPerson.Figure(look(t, i, seed)) }; } catch (e) { return; } }
    if (teams.length && (!warm || warm !== root.DraftLot.R || root.DraftLot.lost())) { await idle(); if (id !== live) return; try { const T = root.THREE, r = root.DraftLot.tool(), s = new T.Scene(), f = figs[teams[0].name].f, c = new T.PerspectiveCamera(30, 1, .1, 20), k = new T.SpotLight('#fff', 1); k.castShadow = true; s.add(new T.HemisphereLight('#fff', '#444', .5), k, k.target, new T.DirectionalLight('#fff', .5), new T.DirectionalLight('#fff', 1), f.group); r.compile(s, c); s.remove(f.group); warm = r; } catch (e) { /* 準備ができなくても、最初の1コマで済む */ } }
  }
  const free = () => { live++; for (const k in figs) { figs[k].f.dispose(); delete figs[k]; } };

  // ---------- 姿勢 ----------
  // 両手で紙を持つ・紙を開く・片手を上げる。手の場所は、胸を基準にした立った姿勢の座標
  const HOLD = (y, open) => ({ L: { own: 1, at: [.058, y, .262], n: [-.86, .10, .50], f: [-.42, .62, .66], e: [.62, -.80, -.10], c: [.34, .40, .48, .56], t: .62 }, R: { own: 1, at: [-.058 - open * .010, y + open * .052, .262 + open * .012], n: [.86, .10 - open * .3, .50], f: [.42, .62, .66], e: [-.62, -.80, -.10], c: [.34, .40, .48, .56], t: .62 } });
  const CLASP = { L: { own: 1, at: [.020, .985, .182], n: [.10, .22, -.97], f: [-.80, -.52, .12], e: [.70, -.30, -.62], c: .30, t: .3 }, R: { own: 1, at: [-.010, .970, .152], n: [-.10, .22, -.97], f: [.80, -.52, .12], e: [-.70, -.30, -.62], c: .34, t: .3 } }, HANG = { L: { hang: 1, c: .30 }, R: { hang: 1, c: .30 } };
  const FIST = (s, k) => ({ own: 1, at: [s * lerp(.200, .335, k), lerp(1.230, 1.745, k), lerp(.250, .125, k)], n: [-s * .55, .05, -.84], f: [-s * .06, 1, .10], e: [s * 1, -.55, -.05], c: 1.0, t: 1.25 });

  let mine = null; const make = Base => class CareerCrew extends Base {
    constructor(r, o) { super(r, o); this.dress(); const F = o.teams.map(t => can() && figs[t.name] && figs[t.name].f); if (F.some(f => !f)) return; this.body(F); this.update(0); }
    // 抽選箱を、半透明のアクリルに見せる（形・置き場所と、白い台は、もとの部品のまま）
    dress() {
      const A = root.CareerArt, T = root.THREE; if (!A || !T) return; const L = this.own = [], tex = c => { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; L.push(t); return t; };
      try {
        const lab = g => { const F = getComputedStyle(document.body).fontFamily; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = .90; g.fillStyle = '#9c2119'; g.font = `900 74px ${F}`; g.fillText('AIドラフト', 256, 244, 430); g.globalAlpha = 1; }, m = (t, side) => { const q = new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, side, roughness: .32, emissive: '#8fa9b6', emissiveIntensity: .10 }); L.push(q); return q; };
        // 光は2色：壇の上のスポットの白と、客席のほうから回り込む暗い青
        this.s.traverse(e => { if (e.isHemisphereLight) { e.color.set('#a9b9d8'); e.groundColor.set('#4a2622'); e.intensity = .36; } else if (e.isSpotLight) { e.color.set('#fff6ea'); e.intensity = 1.72; } else if (e.isDirectionalLight && e.position.z > 0) { e.color.set('#8ea6d2'); e.intensity = .42; } });
        let box = null; this.s.traverse(e => { if (Array.isArray(e.material) && e.material.length === 6) box = e; });
        if (box) { const a = tex(A.acrylic(256, 230, 5)), b = tex(A.acrylic(256, 230, 11)), f = tex(A.acrylic(512, 460, 7, lab)), k = [a, b, b, a, f, a]; box.material.forEach(q => q.dispose()); box.material = k.map(t => m(t, T.FrontSide)); box.renderOrder = 4; const back = new T.Mesh(box.geometry, [a, b, b, a, a, a].map(t => m(t, T.BackSide))); back.renderOrder = 3; box.add(back); } // 奥の面も描いて、向こう側の縁が透けるようにする
      } catch (e) { /* 材質が作れなくても、もとの箱のまま進む */ }
    }
    body(F) { this.F = F; this.reps.forEach((q, i) => { q.root.children.forEach(m => { if (m !== q.slip) m.visible = false; }); q.root.scale.setScalar(1); q.root.add(F[i].group); F[i].group.traverse(m => { m.visible = true; }); q.now = null; q.clasp = q.R(23) > .34; }); this.s.updateMatrixWorld(true); }
    // 姿勢は、名前が変わったときに前の姿勢から移す。1つの姿勢の中の細かい動きは、毎コマ足す
    to(q, name, P, now, sec) { if (q.now !== name) { q.from = q.now ? q.last : null; q.now = name; q.t0 = now; q.sec = sec; } q.last = P; const k = q.from ? io(clamp((now - q.t0) / q.sec, 0, 1)) : 1; return [P, k < 1 ? q.from : undefined, k]; }
    update(t, now = t) {
      super.update(t, now); if (!this.F) return; const T = now / 1000, op = this.openAt === undefined ? -1 : t - this.openAt, rs = this.resAt === undefined ? -1 : t - this.resAt;
      this.reps.forEach((r, i) => {
        const R = r.R, f = this.F[i], br = Math.sin(T * (1.5 + R(20) * .5) + R(21) * 6), sway = Math.sin(T * .7 + R(22) * 6), dl = R(24) * 220, dl2 = 260 + R(26) * 320, win = i === this.win, un = io(seg(op, dl + 520, dl + 900)), s = r.side || 1, face = root.CareerPerson.FACE;
        let name = 'idle', sec = 420, P = { ...(r.clasp ? CLASP : HANG) }, h = [.03 + br * .006, sway * .05 - r.base * .3, sway * .015], bend = [.015 + br * .004, (R(28) - .5) * .05 + sway * .006, (R(27) - .5) * .14], g = { ...face[0] }, slip = null;
        if (op >= dl) { name = 'hold'; P = HOLD(1.180 + br * .002, un); h = [.40 + br * .008, -r.base * .4, 0]; bend = [.05, bend[1] * .5, 0]; g = { ...face[0], eye: .62 }; }
        if (rs >= 0 && win) { const k1 = out(seg(rs, 130, 370)), dip = Math.sin(seg(rs, 640, 1000) * Math.PI), a = FIST(1, k1 - dip * .22), b = HOLD(1.170, 0).R; name = 'win'; sec = 150; P = { L: a, R: { ...b, at: [-.120, 1.215 - dip * .015, .285], n: [.45, .10, -.88], f: [.42, .86, .28] } }; if (s < 0) P = flip2(P); h = [lerp(.24, -.12, k1) + dip * .08, -r.base * .6, -s * .05 * k1]; bend = [lerp(.09, -.055, k1) + dip * .05, s * .05 * k1, 0]; const j = face[2]; g = { eye: lerp(.6, j.eye, k1), mo: j.mo, br: j.br, joy: k1 }; }
        else if (rs >= dl2) { const near = R(25) > .42 || Math.abs(i - this.win) === 1, k = io(seg(rs, dl2, dl2 + 700)); name = 'lose'; sec = 460; P = HOLD(1.180 - .085 * k, 1); if (near) { h = [.06, r.d * .62 - r.base, r.d * -.04]; bend = [.05, 0, r.d * .10]; g = { ...face[0], eye: .86, mo: -.7, br: -.2 }; } else { h = [.46, -r.base * .4, 0]; bend = [.11, 0, 0]; g = { ...face[-1], eye: .46 }; } }
        const W = { sit: 0, hip: [0, 0, 0], bend, head: h, ...P, feet: [[.105, -.02, .16], [.105, -.02, .16]] }, [p, p0, k] = this.to(r, name, W, t, sec); f.pose(p, p0, k); f.face(g);
        // 紙は、両手の間（引き当てた人は、上げない側の手）に置く
        if (r.slip.visible) { const G = f.body.g, mid = K => G['hand' + K].p.clone().lerp(G['middle1' + K].p, .95), a = mid('L'), b = mid('R'), hand = win && rs >= 130 ? (s > 0 ? b : a) : null; if (hand) r.slip.position.set(hand.x + s * .010, hand.y + .030, hand.z + .022); else r.slip.position.set((a.x + b.x) / 2, Math.min(a.y, b.y) + .012, Math.max(a.z, b.z) + .006); if (!(win && rs >= 0)) r.slip.rotation.set(-.80, 0, 0); }
      });
    }
    destroy() { if (this.F) this.F.forEach(f => { if (f.group.parent) f.group.parent.remove(f.group); }); super.destroy(); if (this.own) this.own.forEach(t => t.dispose()); }
  };
  // 左右を入れ替える（向きも、鏡に映した形にする）
  const m3 = v => v && [-v[0], v[1], v[2]], one = q => ({ ...q, at: m3(q.at), n: m3(q.n), f: m3(q.f), e: m3(q.e) }), flip2 = p => ({ L: one(p.R), R: one(p.L) });
  // 抽選の部品が読めたあとに1回だけ、代表の体を差し替える形にする
  root.DraftLotFoot = 'AIドラフト会議'; // 抽選票の下の文字。20年続くので、年は入れない
  function hook() { if (mine || !root.DraftCrew) return; mine = make(root.DraftCrew); root.DraftCrew = mine; }
  root.CareerCrew = { hook, plan, free, look, figs };
})(window);
