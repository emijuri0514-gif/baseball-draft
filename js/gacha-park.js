// 能力値ガチャの最初の映像（打席・マウンド）。試合の立体表示（js/match-stadium.js・match-figure.js・match-view3d.js）の球場・選手・光を使って描く
// ・カメラは決まった場所に置き、首を振る・寄るだけ（中継の据え置きカメラと同じ）。球場は場所ごとに広めに焼き込んでおき、毎コマはその絵の一部を映す
//   → 動くカメラでも、球場はきれいなまま軽い。毎コマ描くのは、選手・球・影・飛び散る物だけ
// ・抽選・確率・判定には触らない。呼び出しは、前の DualStadium3D と同じ名前
(function (root) {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const V = (x, y, z) => [x, y, z], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  // 時間帯ごとの光。sun は太陽の向き
  const TIMES = {
    day: { night: 0, exp: 0.94, sun: [-0.66, 0.74, 0.26], sunCol: [3.1, 2.68, 2.10], sky: [0.42, 0.56, 0.82], gnd: [0.24, 0.26, 0.20], haze: [0.62, 0.74, 0.90], hill: '#8196a6', board: 0.95 },
    sunset: { night: 0, exp: 1.02, sun: [-0.80, 0.42, 0.34], cast: [-0.60, 0.78, 0.26], sunCol: [4.7, 2.45, 1.12], sky: [0.42, 0.38, 0.58], gnd: [0.24, 0.17, 0.14], haze: [0.86, 0.50, 0.36], hill: '#5b4a5e', board: 1.05 },
    night: { night: 1, exp: 1.0, sun: [-0.56, 0.70, 0.44], sunCol: [3.0, 2.62, 2.08], sky: [0.085, 0.11, 0.19], gnd: [0.06, 0.07, 0.07], haze: [0.012, 0.018, 0.038], hill: '#070c18', board: 1.12 }
  };
  const BOARDS = { LF: { a: -0.44, r: 143, y: 22.6, w: 26, h: 12, t: 'AIドラフト' }, RF: { a: 0.44, r: 143, y: 22.6, w: 26, h: 12, t: 'PLAY BALL' }, CF: { a: 0, t: 'DREAMTEAM9.COM' } };
  const SAMPLES = 24;

  const make = () => class GachaPark extends root.MatchView3D {
    constructor(el, hooks) {
      super(el, { night: true, home: { name: '', color: '#b3281d' }, away: { name: '', color: '#b3281d' }, seed: 5, dpr: 2, onlost: () => { if (this.bail) this.bail(); } });
      this.hooks = hooks || {}; this.ok = true; this.inited = true; this.shots = {}; this.cur = { pos: [0, 2, 8], aim: [0, 1, 0], fov: 30, roll: 0 }; this.figs = []; this.sides = { atk: this.o.away, def: this.o.home };
      this.lastPos = [0, 2, 8]; this.lastFov = 30; this.trailP = []; this.cheer = 0; this.cheerTo = 0.12; this.confT = -1; this.buildExtras(); this.buildGround(); this.buildPano(); this.buildFX(); this.setTimeOfDay('day'); this.setBall(null); this.near();
    }
    buildStadium() { const S = root.MatchStadium, b = S.build; S.build = (T, o) => b(T, { ...o, flags: false }); try { super.buildStadium(); } finally { S.build = b; } } // 旗は看板に重なるので立てない
    init() { this.resize(); }
    // 近くに映る選手の細かい体（js/gacha-hero.js）。形のデータが届いてから使う
    near() { if (!this.hero && root.GachaHero && root.GachaHero.ready()) this.hero = new root.GachaHero.Hero(this); return this.hero; }
    // 親のクラスの決まったカメラは使わない
    cam() { const T = this.T, c = new T.PerspectiveCamera(30, this.w / this.h, 0.3, 2600); c.userData = {}; return c; }
    resize() {
      const w = Math.max(200, Math.round(this.el.clientWidth)), h = Math.max(200, Math.round(this.el.clientHeight)), dpr = Math.min(root.devicePixelRatio || 1, this.dprMax) * this.q; if (this.w === w && this.h === h && this.dpr === dpr) return; const same = this.w === w && this.h === h; this.w = w; this.h = h; this.dpr = dpr; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.r.domElement.style.cssText = 'display:block;width:100%;height:100%'; this.W = this.r.domElement.width; this.H = this.r.domElement.height; this.camera = this.cam(); if (!same) this.dropShots(); // 細かさだけを変えたときは、焼き込んだ絵をそのまま使う
    }
    dropShots(keep) { for (const k in this.shots || {}) { if (k === keep) continue; const s = this.shots[k]; ['acc', 'out', 'smp'].forEach(n => { if (s[n]) { if (s[n].depthTexture) s[n].depthTexture.dispose(); s[n].dispose(); } }); delete this.shots[k]; } this.shots = this.shots || {}; }

    // ---------- 時間帯 ----------
    setTimeOfDay(mode) {
      if (this.time0 === mode) return; this.time0 = mode; const t = TIMES[mode] || TIMES.day, U = this.U, T = this.T, set = (k, v) => U[k].value.set(...v); this.tod = t; this.night = !!t.night; U.uDay.value = t.night ? 0 : 1; U.uExp.value = t.exp; const s = new T.Vector3(...t.sun).normalize(); U.uSun.value.copy(s); this.sunF = s.clone(); this.sun0 = t.cast ? new T.Vector3(...t.cast).normalize() : s.clone(); this.sunKept = false; set('uSunCol', t.sunCol); set('uSky', t.sky); set('uGnd', t.gnd); set('uHaze', t.haze);
      this.st.group.children.forEach(m => { if (m.renderOrder === 5) m.visible = mode !== 'day'; if (m.renderOrder === -10) m.visible = m === this.skySun ? mode === 'sunset' : mode !== 'sunset'; });
      const hill = this.st.group.children[1].geometry.attributes.color, c = root.MatchStadium.lin(t.hill); for (let i = 0; i < hill.count; i++) hill.setXYZ(i, c[0], c[1], c[2]); hill.needsUpdate = true; for (const k in this.faces) this.faces[k].material.uniforms.uB.value = t.board; this.board.material.uniforms.uB.value = t.board; this.dropShots();
    }

    // ---------- 看板（左右）と夕空 ----------
    buildExtras() {
      const T = this.T, st = this.st, S = root.MatchStadium, lin = S.lin, G = new S.Geo(); this.faces = {}; this.boardAt = { CF: { p: [0, st.SB.y, st.SB.z], yaw: 0, w: st.SB.w, h: st.SB.h } };
      for (const k of ['LF', 'RF']) { const b = BOARDS[k], x = Math.sin(b.a) * b.r, z = -Math.cos(b.a) * b.r, yaw = -b.a, d = [Math.sin(yaw), Math.cos(yaw)], at = (o, y, f) => [x + Math.cos(yaw) * o + d[0] * f, y, z - Math.sin(yaw) * o + d[1] * f]; G.box(at(0, b.y, -1.2), [b.w / 2 + 0.9, b.h / 2 + 0.9, 0.9], lin('#11151e'), yaw); G.box(at(0, b.y + b.h / 2 + 1.0, -1.1), [b.w / 2 + 1.2, 0.2, 1.2], lin('#2a3140'), yaw); for (const s of [-9, 0, 9]) G.box(at(s, 8, -1.6), [0.7, 9, 0.6], lin('#252b36'), yaw); this.boardAt[k] = { p: [x, b.y, z], yaw, w: b.w, h: b.h }; }
      const VS = 'precision highp float; precision highp int; in vec3 position; in vec3 normal; in vec4 color; uniform mat4 projectionMatrix, viewMatrix; out vec3 vP; out vec3 vN; out vec4 vC; void main(){ vP=position; vN=normal; vC=color; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }';
      const m = new T.Mesh(G.build(T), st.mat(VS, S.COMMON + 'in vec3 vP; in vec3 vN; in vec4 vC; out vec4 o; void main(){ o=vec4(tone(haze(vC.rgb*light(vP,normalize(vN),vC.a),vP)),1.); }', { side: T.DoubleSide })); m.frustumCulled = false; st.group.add(m);
      this.skySun = new T.Mesh(new T.SphereBufferGeometry(1100, 32, 20), st.mat('precision highp float; precision highp int; in vec3 position; uniform mat4 projectionMatrix, viewMatrix; uniform vec3 uCam; out vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(uCam.x,0.,uCam.z),1.); }', S.COMMON + 'in vec3 vD; out vec4 o; void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec3 c=mix(vec3(1.05,.50,.22),vec3(.80,.32,.30),smoothstep(.0,.13,h)); c=mix(c,vec3(.30,.20,.42),smoothstep(.10,.34,h)); c=mix(c,vec3(.085,.10,.27),smoothstep(.30,.75,h)); c+=vec3(1.3,.55,.18)*pow(max(dot(d,normalize(vec3(uSun.x,.10,uSun.z))),0.),7.)*.8; vec2 q=d.xz/(h+.13); float n=fbm(q*1.1+vec2(3.,8.)), m=fbm(q*3.0+n*2.); float cl=smoothstep(.46,.74,n*.72+m*.34); vec3 cc=mix(vec3(.42,.20,.27),vec3(1.35,.62,.34),smoothstep(.40,.72,m)); c=mix(c,cc,cl*.85*smoothstep(.0,.10,h)); o=vec4(tone(c*.92),1.); }', { side: T.BackSide, depthWrite: false })); this.skySun.frustumCulled = false; this.skySun.renderOrder = -10; st.group.add(this.skySun);
      const mk = k => { const b = this.boardAt[k], c = document.createElement('canvas'); c.width = 832; c.height = Math.round(832 * b.h / b.w); const tx = new T.CanvasTexture(c); tx.minFilter = T.LinearMipmapLinearFilter; tx.anisotropy = 4; const f = new T.Mesh(new T.PlaneBufferGeometry(b.w, b.h), this.board.material.clone()); f.material.uniforms = { uM: { value: tx }, uB: { value: 1 } }; f.position.set(b.p[0], b.p[1], b.p[2] + (k === 'CF' ? -0.1 : 0)); f.rotation.y = b.yaw; f.renderOrder = 1; f.frustumCulled = false; f.userData = { c, tx }; this.scene.add(f); this.faces[k] = f; };
      this.board.visible = false; ['LF', 'CF', 'RF'].forEach(k => { mk(k); this.drawFace(k, false); });
    }
    // 足もとの細かさ：土の粒・足あと、芝の毛並み。焼き込むときだけ描く
    buildGround() {
      const T = this.T, st = this.st, MH = root.MatchField.moundH, nx = 88, nz = 128, P = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = (i / nx - 0.5) * 44, z = 10 - j / nz * 64; P.push(x, 0.012 + MH(x, -z), z); if (i < nx && j < nz) { const a = j * (nx + 1) + i; I.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I);
      const m = new T.Mesh(g, st.mat('precision highp float; precision highp int; in vec3 position; uniform mat4 projectionMatrix, viewMatrix; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', root.MatchStadium.COMMON + `in vec3 vP; out vec4 o;
float step1(vec2 p, float s, float r){ vec2 q=p/s, i=floor(q); float m=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y); float a=h21(c+3.7)*6.283; vec2 d=q-c-vec2(h21(c),h21(c+9.1)); d=mat2(cos(a),-sin(a),sin(a),cos(a))*d; float e=length(d*vec2(3.3,1.25)/r); m=max(m,step(.45,h21(c+5.3))*(1. - smoothstep(.55, 1.,e))*(.5+.5*smoothstep(-.5,.5,d.y*3.))); } return m; }
void main(){ vec2 p=vec2(vP.x,-vP.z); float px=max(length(fwidth(p)),1e-4), r0=length(p), r1=length(p-vec2(0.,18.44)); float en=(noise(p*2.1)-.5)*.16; float dirt=max(1.-smoothstep(3.85,3.95,r0+en),1.-smoothstep(2.62,2.72,r1+en)); float base=max(dirt,1.-smoothstep(-.1,.1,0.)); 
 float f1=1.-smoothstep(.25,.9,px*30.), f2=1.-smoothstep(.25,.9,px*85.), f3=1.-smoothstep(.25,.9,px*7.);
 float v=((noise(p*33.)-.5)*.30*f1+(noise(p*91.)-.5)*.34*f2+(fbm(p*3.3)-.47)*.34*f3+(fbm(p*1.1+7.)-.47)*.22);
 float busy=max((1. - smoothstep(.3, 1.5,length((p-vec2(sign(p.x)*.86,-.02))*vec2(1.,.8)))),max((1. - smoothstep(.3, 1.5,length(p-vec2(0.,-1.35)))),(1. - smoothstep(.2, 1.4,length(p-vec2(0.,17.4)))))); v-=(step1(p,.30,1.)*.20+step1(p+4.4,.21,1.)*.14)*(.25+.85*busy)*f3; v+=step(.90,noise(p*57.+3.))*.30*f2;
 float gr=((noise(vec2(p.x*46.,p.y*15.))-.5)*.34*(1.-smoothstep(.2,.8,px*30.))+(noise(vec2(p.x*17.,p.y*6.)+5.)-.5)*.26*(1.-smoothstep(.2,.8,px*12.))+(fbm(p*1.7)-.47)*.20);
 float w=mix(gr,v,dirt); vec3 c=w>0.?mix(vec3(.93,1.,.62),vec3(1.,.90,.74),dirt):vec3(.02,.015,.01); float a=clamp(abs(w)*(w>0.?.52:1.05),0.,.55);
 // 白線のかすれ：打席の中は、土がかぶる
 float sc=dirt*smoothstep(.50,.72,fbm(p*5.+2.))*(.18+.55*busy)*step(r1,99.); vec3 lit=tone(vec3(.36,.215,.12)*light(vP,vec3(0.,1.,0.),1.)); o=vec4(mix(c,lit,sc/(sc+a+.001)),max(a,sc*.8)); }`, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); m.frustumCulled = false; m.renderOrder = 3; st.group.add(m);
    }
    drawBoard() { /* 得点は出さない */ }
    drawFace(k, broken) {
      const { c, tx } = this.faces[k].userData, x = c.getContext('2d'), W = c.width, H = c.height, F = '"Hiragino Sans","Noto Sans CJK JP","Yu Gothic Medium",sans-serif'; x.fillStyle = broken ? '#0a0506' : '#071026'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle';
      if (!broken) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0f2350'); g.addColorStop(1, '#060d20'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#ffd766'; x.font = `800 ${k === 'CF' ? 92 : 132}px ${F}`; x.fillText(BOARDS[k].t, W / 2, H * 0.44, W * 0.9); x.fillStyle = '#dfe6f4'; x.font = `700 44px ${F}`; x.fillText('能力値ガチャ', W / 2, H * 0.80); }
      // LED の粒
      x.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < W; i += 6) x.fillRect(i, 0, 1.6, H); for (let j = 0; j < H; j += 6) x.fillRect(0, j, W, 1.6); tx.needsUpdate = true;
    }

    // ---------- 焼き込みと、その絵を映す部分 ----------
    buildPano() {
      const T = this.T, raw = (fs, u, x) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'precision highp float; in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: fs, uniforms: u, ...x }), tri = this.copyScene.children[0].geometry, one = m => { const s = new T.Scene(), q = new T.Mesh(tri, m); q.frustumCulled = false; s.add(q); return s; };
      this.panoM = raw(`precision highp float; uniform sampler2D uT, uD; uniform vec2 uRes, uTan, uTanB, uClip, uClipB; uniform mat3 uC, uPrev, uB; uniform float uBlur, uVig; out vec4 o;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 at(mat3 m, vec3 d){ vec3 b=uB*(m*d); return b.xy/-b.z/uTanB*.5+.5; }
void main(){ vec2 s=gl_FragCoord.xy/uRes*2.-1.; vec3 d=vec3(s*uTan,-1.); vec2 a=at(uC,d), b=at(uPrev,d); vec3 c=vec3(0.); float j=h(gl_FragCoord.xy); if(uBlur>.001&&length(a-b)>.0004){ for(int i=0;i<7;i++) c+=texture(uT,mix(a,b,((float(i)+j)/7.-.5)*uBlur)).rgb; c/=7.; } else c=texture(uT,a).rgb;
 vec3 bd=uB*(uC*d); float z=texture(uD,a).r, L=uClipB.x*uClipB.y/(uClipB.y-z*(uClipB.y-uClipB.x)), t=L/-bd.z; gl_FragDepth=clamp(uClip.y*(t-uClip.x)/(t*(uClip.y-uClip.x)),0.,1.); o=vec4(c+(h(gl_FragCoord.xy+7.)-.5)/255.,1.); }`,
        { uT: { value: null }, uD: { value: null }, uRes: { value: new T.Vector2() }, uTan: { value: new T.Vector2() }, uTanB: { value: new T.Vector2() }, uClip: { value: new T.Vector2() }, uClipB: { value: new T.Vector2() }, uC: { value: new T.Matrix3() }, uPrev: { value: new T.Matrix3() }, uB: { value: new T.Matrix3() }, uBlur: { value: 0 }, uVig: { value: 0 } }, { depthTest: true, depthFunc: T.AlwaysDepth, depthWrite: true }); this.panoScene = one(this.panoM);
      this.resM = raw(`precision highp float; uniform sampler2D uT, uD; uniform vec2 uR, uClipB, uF; out vec4 o; float D(vec2 u){ float z=texture(uD,u).r; return uClipB.x*uClipB.y/(uClipB.y-z*(uClipB.y-uClipB.x)); }
void main(){ vec2 u=gl_FragCoord.xy/uR; vec3 c=texture(uT,u).rgb; if(uF.y>0.){ float d=D(u), r=uF.y*clamp((1./uF.x-1./d)*uF.x*2.4,0.,1.); if(r>.0004){ vec3 s=c; float w=1.; for(int i=1;i<64;i++){ float a=float(i)*2.39996, q=sqrt(float(i)/64.)*r; vec2 t=u+vec2(cos(a)*uR.y/uR.x,sin(a))*q; if(D(t)>uF.x){ vec3 e=texture(uT,t).rgb; float k=1.+2.5*dot(e,e); s+=e*k; w+=k; } } c=s/w; } } o=vec4(c,1.); }`, { uT: { value: null }, uD: { value: null }, uR: { value: new T.Vector2() }, uClipB: { value: new T.Vector2() }, uF: { value: new T.Vector2() } }, { depthTest: false, depthWrite: false }); this.resScene = one(this.resM);
    }
    // 焼き込む場所を決める。aim＝見る点、tan＝上下の広さ（中心からの傾き）、asp＝横÷縦、k＝細かさ、ap＝ぼけの大きさ（レンズ）、focus＝合わせる距離
    area(key, o) {
      let s = this.shots[key]; if (s) return s; const T = this.T, H = Math.min(2048, Math.round(this.H * (o.k || 1))), W = Math.min(3072, Math.round(H * o.asp)), cam = new T.PerspectiveCamera(2 * Math.atan(o.tan) * 180 / Math.PI, o.asp, o.near || 1, 2600);
      cam.position.set(...o.pos); cam.lookAt(...o.aim); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); s = this.shots[key] = { ...o, cam, W, H, n: 0, N: o.N || SAMPLES, q: cam.quaternion.clone(), acc: new T.WebGLRenderTarget(W, H, { type: this.hf ? T.HalfFloatType : T.UnsignedByteType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }), out: new T.WebGLRenderTarget(W, H, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false }), smp: new T.WebGLRenderTarget(W, H, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }) }; s.out.texture.anisotropy = 4; s.smp.depthTexture = new T.DepthTexture(W, H, T.UnsignedIntType); return s;
    }
    bake(s, n) {
      if (s.done) return true; const T = this.T, r = this.r, U = this.U, cam = s.cam, vis = this.st.liveCrowd; U.uCam.value.set(...s.pos); const old = [U.uHash.value, U.uSeed.value];
      for (let i = 0; i < n && s.n < s.N; i++) {
        const k = s.n; this.castShadow(k); U.uLampOne.value = this.night ? k % 6 : -1; U.uBig.value = 1; U.uHash.value = 1; U.uSeed.value = k + 1;
        if (s.ap) { const a = k * 2.39996, q = s.ap * Math.sqrt((k + 0.5) / s.N), e = cam.matrixWorld.elements, o = [Math.cos(a) * q, Math.sin(a) * q]; cam.position.set(s.pos[0] + e[0] * o[0] + e[4] * o[1], s.pos[1] + e[1] * o[0] + e[5] * o[1], s.pos[2] + e[2] * o[0] + e[6] * o[1]); cam.updateMatrixWorld(); const f = s.focus, sh = [o[0] / f / (s.tan * s.asp) * s.W / 2, o[1] / f / s.tan * s.H / 2]; cam.setViewOffset(s.W, s.H, halton(k + 1, 2) - 0.5 - sh[0], halton(k + 1, 3) - 0.5 + sh[1], s.W, s.H); }
        else cam.setViewOffset(s.W, s.H, halton(k + 1, 2) - 0.5, halton(k + 1, 3) - 0.5, s.W, s.H);
        r.setRenderTarget(s.smp); r.clear(true, true, true); r.render(this.stScene, cam); cam.clearViewOffset(); cam.position.set(...s.pos); cam.updateMatrixWorld();
        this.copy.uniforms.uT.value = s.smp.texture; this.copy.uniforms.uA.value = 1 / (k + 1); r.setRenderTarget(s.acc); r.render(this.copyScene, this.flat); s.n++;
      }
      U.uHash.value = 0; U.uSeed.value = 0; r.setRenderTarget(s.smp); r.clear(true, true, true); r.render(this.stScene, cam); // 奥行き（ずらさずに）
      this.resM.uniforms.uT.value = s.acc.texture; this.resM.uniforms.uR.value.set(s.W, s.H); this.resM.uniforms.uD.value = s.smp.depthTexture; this.resM.uniforms.uClipB.value.set(cam.near, cam.far); this.resM.uniforms.uF.value.set(...(s.far || [1, 0])); r.setRenderTarget(s.out); r.render(this.resScene, this.flat); r.setRenderTarget(null); U.uLampOne.value = -1; U.uHash.value = old[0]; U.uSeed.value = old[1]; this.sunKept = false; if (s.n >= s.N) { s.done = true; s.acc.dispose(); } return s.done;
    }

    // ---------- 選手 ----------
    // f：{ id, side（0 攻撃・1 守備・2 審判）, role, hand, x, y（奥が正）, h（向き）, p（姿勢）, bat, glove, mitt, on }
    drawFigs(list) {
      const F = root.MatchFigure, N = F.BONES * 12, B = this.boneData, MH = root.MatchField.moundH, H = this.hero, on = list.filter(f => f.on !== false).slice(0, F.MAX), near = H ? on.filter(f => f.near).slice(0, 4) : [], far = on.filter(f => !near.includes(f)); let n = 0;
      for (const f of [...far, ...near]) {
        const c = Math.cos(f.h), sn = Math.sin(f.h), q = this.tmpP || (this.tmpP = new Float32Array(F.K.N)); q.set(f.p);
        const onM = Math.hypot(f.x, f.y - 18.44) < 4.5, hAt = (lx, lz) => MH(f.x + c * lx + sn * lz, f.y + sn * lx - c * lz), gy = onM ? hAt(q[0], q[2]) : 0; if (onM) for (const j of [F.K.fL, F.K.fR]) q[j + 1] += hAt(q[j], q[j + 2]) - gy; f.gy = gy;
        const solve = (p, out, off) => F.solve(p, [c, 0, sn, f.x, 0, 1, 0, gy, -sn, 0, c, -f.y], out, off, { glove: f.glove || null, mitt: f.mitt || null, bat: !!f.bat, lefty: f.hand === 'L', capScale: f.side === 0 || f.role === '捕' || f.role === '球審' ? 1.09 : 1 }); f.keepBat = f.gripAt = null; f.row = n; if (f.bat && near.includes(f)) H.grip(q, f, solve);
        solve(q, B, n * N); this.palette(n, { a: f, fade: 1 }); const i = n * 4; this.blob.array[i] = B[n * N + 3] + B[n * N + 1] * 0.95; this.blob.array[i + 1] = B[n * N + 11] + B[n * N + 9] * 0.95; this.blob.array[i + 2] = 0.72; this.blob.array[i + 3] = this.night ? 0.52 : 0.42; n++;
      }
      if (H) { near.forEach(f => { f.kit = f.side === 0 ? this.kitA : this.kitD; }); H.rows(near); H.mesh.visible = near.length > 0; H.shadow(this.lastPos); }
      this.bodyG.instanceCount = far.length; this.bodyM.instanceCount = this.bodyL.instanceCount = n; this.blobG.instanceCount = n; this.blob.needsUpdate = this.boneT.needsUpdate = this.palT.needsUpdate = true; this.body.geometry = this.bodyG; this.shadows.forEach(m => { m.geometry = this.bodyM; });
      const S = this.shadows; if (this.night) [4, 5, 2, 3].forEach((l, i) => { const p = this.st.LAMPS[l]; S[i].visible = true; S[i].material.uniforms.uL.value.set(p[0], p[1], p[2], 1); S[i].material.uniforms.uAl.value = 0.125; }); else { S.forEach((m, i) => { m.visible = i === 0; }); const s = this.sunF; S[0].material.uniforms.uL.value.set(s.x, s.y, s.z, 0); S[0].material.uniforms.uAl.value = 0.5; }
    }

    // ---------- 1コマ ----------
    // c：{ pos, aim, fov, at（aim を画面のどこに置くか。-1〜1） }。s：映す焼き込み
    draw(s, c, o = {}) {
      if (this.lost) return; const T = this.T, r = this.r, U = this.U, cam = this.camera; const half = Math.atan(s.tan), fMax = half * 2 * 180 / Math.PI * 0.97; c.fov = Math.min(c.fov, fMax); cam.fov = c.fov; cam.aspect = this.w / this.h; cam.position.set(...s.pos); const ty = Math.tan(c.fov * Math.PI / 360), v = this.look(s, c), yaw = v.yaw, e0 = Math.atan2(s.aim[1] - s.pos[1], Math.hypot(s.aim[0] - s.pos[0], s.aim[2] - s.pos[2])), room = Math.max(0, half * 0.985 - c.fov * Math.PI / 360), pit = clamp(v.pit, e0 - room, e0 + room); cam.rotation.set(pit, yaw, c.roll || 0, 'YXZ'); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      if (!this.sunKept && !this.night) { this.castShadow(0); this.sunKept = true; } U.uShadowOn.value = this.night ? 0 : 1; U.uCam.value.set(...s.pos); U.uHash.value = 0; U.uSeed.value = 0; U.uTime.value = this.time; this.fu.uFold.value = 1;
      this.lastPos = s.pos; this.lastFov = c.fov; const u = this.panoM.uniforms, M = q => new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(q)); u.uT.value = s.out.texture; u.uD.value = s.smp.depthTexture; u.uRes.value.set(this.W, this.H); u.uTan.value.set(ty * cam.aspect, ty); u.uTanB.value.set(s.tan * s.asp, s.tan); u.uClip.value.set(cam.near, cam.far); u.uClipB.value.set(s.cam.near, s.cam.far); const now = M(cam.quaternion); u.uC.value.copy(now); u.uPrev.value.copy(this.prevC && (this.prevS === s || (this.prevS && this.prevS.pos === s.pos)) && !o.cut ? this.prevC : now); u.uB.value.copy(M(s.q)).transpose(); u.uBlur.value = o.blur === undefined ? 0.6 : o.blur; this.prevC = now; this.prevS = s;
      r.setRenderTarget(null); r.clear(true, true, true); r.render(this.panoScene, this.flat); r.render(this.scene, cam);
    }

    // ---------- 球・軌跡・飛び散る物 ----------
    buildFX() {
      const T = this.T, C = root.MatchStadium.COMMON, raw = (vs, fs, x, u) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: u || {}, ...x });
      // 縫い目のある球
      const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#f4f1e8'; x.fillRect(0, 0, 512, 256); const seam = v => 128 + Math.sin(v / 512 * Math.PI * 4) * 58; x.strokeStyle = '#b5261c'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 512; i += 4) x.lineTo(i, seam(i)); x.stroke(); x.lineWidth = 2.6; for (let i = 0; i < 512; i += 9) { const y = seam(i), d = Math.cos(i / 512 * Math.PI * 4); x.beginPath(); x.moveTo(i - 7 * d - 3, y - 8); x.lineTo(i, y); x.lineTo(i + 7 * d - 3, y + 8); x.stroke(); }
      const tx = new T.CanvasTexture(c); tx.anisotropy = 4; this.ball.geometry = new T.SphereBufferGeometry(1, 28, 20); this.ball.material = raw('precision highp float; in vec3 position; in vec3 normal; in vec2 uv; uniform mat4 projectionMatrix, modelViewMatrix, modelMatrix; out vec3 vN; out vec3 vP; out vec2 vU; void main(){ vN=normalize(mat3(modelMatrix)*normal); vU=uv; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', C + 'in vec3 vN; in vec3 vP; in vec2 vU; out vec4 o; uniform sampler2D uTx; void main(){ vec3 n=normalize(vN); vec3 l=light(vP,n,.75+.25*n.y); vec3 a=pow(texture(uTx,vU).rgb,vec3(2.2)); vec3 v=normalize(uCam-vP); float f=pow(1.-max(dot(n,v),0.),3.); o=vec4(max(tone(a*l*1.12+f*uSky*.25),a*.52),1.); }', {}, { ...this.U, uTx: { value: tx } });
      // 破片（木片・看板のかけら）
      const N = this.NB = 190, bx = new T.BoxBufferGeometry(1, 1, 1), g = new T.InstancedBufferGeometry(); g.index = bx.index; g.setAttribute('position', bx.attributes.position); g.setAttribute('normal', bx.attributes.normal); const at = (n, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(N * k), k); a.usage = T.DynamicDrawUsage; g.setAttribute(n, a); return a; }; this.bP = at('iP', 3); this.bQ = at('iQ', 4); this.bS = at('iS', 3); this.bC = at('iC', 4); g.instanceCount = 0; this.bitG = g; this.bits = [];
      const bm = new T.Mesh(g, raw('precision highp float; in vec3 position, normal, iP, iS; in vec4 iQ, iC; uniform mat4 projectionMatrix, viewMatrix; out vec3 vP; out vec3 vN; out vec4 vC; vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); } void main(){ vec3 w=iP+rot(iQ,position*iS); vP=w; vN=rot(iQ,normal); vC=iC; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', C + 'in vec3 vP; in vec3 vN; in vec4 vC; out vec4 o; void main(){ o=vec4(tone(haze(vC.rgb*light(vP,normalize(vN),1.)+vC.rgb*vC.a,vP)),1.); }', {}, this.U)); bm.frustumCulled = false; bm.renderOrder = 12; this.scene.add(bm);
      // 煙・土ぼこり・火花（やわらかい円。a が 0 に近いほど、光として足す）
      const M = this.NF = 150, q = new T.InstancedBufferGeometry(); q.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); const fa = (n, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(M * k), k); a.usage = T.DynamicDrawUsage; q.setAttribute(n, a); return a; }; this.fP = fa('iP', 4); this.fC = fa('iC', 4); this.fV = fa('iV', 4); q.instanceCount = 0; this.pufG = q; this.pufs = [];
      const pm = new T.Mesh(q, raw('precision highp float; in vec3 position; in vec4 iP, iC, iV; uniform mat4 projectionMatrix, viewMatrix; out vec2 vQ; out vec4 vC; out float vK; void main(){ vec4 v=viewMatrix*vec4(iP.xyz,1.); vec3 e=(viewMatrix*vec4(iV.xyz,0.)).xyz; float l=length(e.xy); vec2 d=l>1e-4?e.xy/l:vec2(0.,1.), s=vec2(-d.y,d.x); vec2 p=position.xy; v.xy+=s*p.x*iP.w+d*p.y*(iP.w+l); vQ=p; vC=iC; vK=iV.w; gl_Position=projectionMatrix*v; }', 'precision highp float; in vec2 vQ; in vec4 vC; in float vK; out vec4 o; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } void main(){ float r=length(vQ); float a=pow(max(1.-r,0.),mix(2.2,1.2,step(.5,vK))); if(vK>.5) a*=smoothstep(.15,.75,n(vQ*2.3+vK*17.)*.65+n(vQ*5.1+vK*9.)*.35+.25*(1.-r)); o=vec4(vC.rgb*a,vC.a*a); }', { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }, {})); pm.frustumCulled = false; pm.renderOrder = 13; this.scene.add(pm);
      // バットの振り跡
      const L = this.NW = 18, wg = new T.BufferGeometry(); this.wP = new T.BufferAttribute(new Float32Array(L * 2 * 4), 4); this.wP.usage = T.DynamicDrawUsage; wg.setAttribute('position', this.wP); const wi = []; for (let i = 0; i < L - 1; i++) wi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); wg.setIndex(wi); this.swoosh = new T.Mesh(wg, raw('precision highp float; in vec4 position; uniform mat4 projectionMatrix, viewMatrix; out float vA; void main(){ vA=position.w; gl_Position=projectionMatrix*viewMatrix*vec4(position.xyz,1.); }', 'precision highp float; in float vA; uniform vec3 uC; out vec4 o; void main(){ o=vec4(uC,vA); }', { transparent: true, depthWrite: false, side: T.DoubleSide }, { uC: { value: new T.Vector3(0.86, 0.72, 0.5) } })); this.swoosh.frustumCulled = false; this.swoosh.renderOrder = 11; this.swoosh.visible = false; this.scene.add(this.swoosh); this.bats = [];
      // 折れたバット：手元と先
      const S = root.MatchStadium, wood = S.lin('#c79a62'), part = (a, b, jag) => { const G = new S.Geo(), pr = y => y < 0.03 ? 0.022 : y < 0.3 ? 0.0135 : y < 0.6 ? lerp(0.0135, 0.029, (y - 0.3) / 0.3) : y < 0.78 ? lerp(0.029, 0.0335, (y - 0.6) / 0.18) : lerp(0.0335, 0.022, (y - 0.78) / 0.085); for (let i = 0; i < 12; i++) { const y0 = lerp(a, b, i / 12), y1 = lerp(a, b, (i + 1) / 12); G.cyl([0, y0, 0], [0, y1, 0], pr(y0), pr(y1), wood, 10); } const e = jag > 0 ? b : a; for (let i = 0; i < 6; i++) { const w = i / 6 * 6.28; G.cyl([Math.cos(w) * 0.009, e - jag * 0.02, Math.sin(w) * 0.009], [Math.cos(w + 0.5) * 0.013, e + jag * (0.05 + 0.05 * (i % 3)), Math.sin(w + 0.5) * 0.013], 0.006, 0.001, S.lin('#e8cf9e'), 4); } const m = new T.Mesh(G.build(T), raw('precision highp float; in vec3 position, normal; in vec4 color; uniform mat4 projectionMatrix, viewMatrix, modelMatrix; out vec3 vP; out vec3 vN; out vec4 vC; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; vC=color; gl_Position=projectionMatrix*viewMatrix*w; }', C + 'in vec3 vP; in vec3 vN; in vec4 vC; out vec4 o; void main(){ o=vec4(tone(vC.rgb*light(vP,normalize(vN),1.)),1.); }', { side: T.DoubleSide }, this.U)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 11; this.scene.add(m); return m; }; this.batLow = part(0, 0.40, 1); this.batTop = part(0.40, 0.865, -1);
    }
    clearFX() { this.bits.length = this.pufs.length = 0; this.trailP = []; this.bats.length = 0; this.swoosh.visible = this.batLow.visible = this.batTop.visible = false; this.confT = -1; this.conf.visible = false; this.cheerTo = 0.12; this.pop.v = 0; for (const k in this.faces) if (this.faces[k].broken) { this.faces[k].broken = false; this.drawFace(k, false); } }
    bit(o) { if (this.bits.length < this.NB) this.bits.push({ q: [0, 0, 0, 1], w: [(Math.random() - 0.5) * 22, (Math.random() - 0.5) * 22, (Math.random() - 0.5) * 22], g: 9.8, e: 0, life: 3, t: 0, ...o }); }
    puff(o) { if (this.pufs.length < this.NF) this.pufs.push({ v: [0, 0, 0], g: 0, drag: 2, grow: 1, life: 0.6, t: 0, len: 0, kind: 0, ...o }); }
    // 火花：光の粒が散る
    sparks(p, col, n, spd, size, life = 0.42, g = 7) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, z = Math.random() * 2 - 0.6, k = Math.sqrt(Math.max(0, 1 - z * z * 0.7)), s = spd * (0.35 + Math.random() * 0.65); this.puff({ p: p.slice(), v: [Math.cos(a) * k * s, z * s, Math.sin(a) * k * s], g, drag: 2.4, r: size * (0.6 + Math.random() * 0.8), grow: 0.1, len: 0.03, life: life * (0.6 + Math.random() * 0.7), col, a: 0 }); } }
    dust(p, col, n, spd, size, life = 0.8) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = spd * (0.3 + Math.random() * 0.7); this.puff({ p: [p[0] + (Math.random() - 0.5) * size, p[1] + Math.random() * size * 0.4, p[2] + (Math.random() - 0.5) * size], v: [Math.cos(a) * s, 0.25 * s + Math.random() * s * 0.5, Math.sin(a) * s], g: 0.4, drag: 3.2, r: size * (0.5 + Math.random() * 0.6), grow: 2.2, life: life * (0.7 + Math.random() * 0.6), col, a: 0.5, kind: 0.55 + Math.random() * 0.4 }); } }
    stepFX(dt) {
      let n = 0; const P = this.bP.array, Q = this.bQ.array, S = this.bS.array, C = this.bC.array; this.bits = this.bits.filter(b => (b.t += dt) < b.life && b.p[1] > -1);
      for (const b of this.bits) { b.v[1] -= b.g * dt; b.p = add(b.p, b.v, dt); if (b.floor !== undefined && b.p[1] < b.floor) { b.p[1] = b.floor; b.v = [b.v[0] * 0.5, -b.v[1] * 0.35, b.v[2] * 0.5]; b.w = b.w.map(v => v * 0.5); } const w = b.w, q = b.q, h = dt * 0.5, r = [q[0] + h * (w[0] * q[3] + w[1] * q[2] - w[2] * q[1]), q[1] + h * (w[1] * q[3] + w[2] * q[0] - w[0] * q[2]), q[2] + h * (w[2] * q[3] + w[0] * q[1] - w[1] * q[0]), q[3] - h * (w[0] * q[0] + w[1] * q[1] + w[2] * q[2])], l = Math.hypot(...r); b.q = r.map(v => v / l); const f = clamp((b.life - b.t) / 0.4, 0, 1); for (let k = 0; k < 3; k++) { P[n * 3 + k] = b.p[k]; S[n * 3 + k] = b.s[k] * f; C[n * 4 + k] = b.c[k]; } for (let k = 0; k < 4; k++) Q[n * 4 + k] = b.q[k]; C[n * 4 + 3] = b.e * clamp(1 - b.t / b.life * 1.4, 0, 1); n++; }
      this.bitG.instanceCount = n; this.bP.needsUpdate = this.bQ.needsUpdate = this.bS.needsUpdate = this.bC.needsUpdate = true;
      n = 0; const A = this.fP.array, B = this.fC.array, D = this.fV.array; this.pufs = this.pufs.filter(b => (b.t += dt) < b.life);
      for (const b of this.pufs) { const u = b.t / b.life, dr = Math.exp(-b.drag * dt); b.v = [b.v[0] * dr, b.v[1] * dr - b.g * dt, b.v[2] * dr]; b.p = add(b.p, b.v, dt); const f = b.kind ? sm(0, 0.12, u) * (1 - u) * (1 - u) : (1 - u) * (1 - u), i = n * 4; A[i] = b.p[0]; A[i + 1] = b.p[1]; A[i + 2] = b.p[2]; A[i + 3] = b.r * (1 + b.grow * u); B[i] = b.col[0] * f; B[i + 1] = b.col[1] * f; B[i + 2] = b.col[2] * f; B[i + 3] = b.a * f; if (b.a > 0) for (let k = 0; k < 3; k++) B[i + k] *= b.a; for (let k = 0; k < 3; k++) D[i + k] = b.v[k] * b.len; D[i + 3] = b.kind; n++; }
      this.pufG.instanceCount = n; this.fP.needsUpdate = this.fC.needsUpdate = this.fV.needsUpdate = true;
      if (this.confT >= 0) { this.confT += dt; this.conf.visible = this.confT < 2.9; this.conf.material.uniforms.uT.value = this.confT; }
      this.cheer += ((this.cheerTo || 0) - this.cheer) * (1 - Math.exp(-dt * 3.4)); this.pop.v = Math.max(0, this.pop.v - dt * 0.35); const U = this.U; U.uPop.value.set(this.pop.x, this.pop.y, this.pop.z, clamp(this.pop.v * 1.6, 0, 1)); U.uCheer.value = this.cheer; U.uSide.value = this.cheerSide || 1;
    }
    // 球を置く。跡は、直前の位置を細い帯でつなぐ
    setBall(p, o = {}) {
      const b = this.ball; b.visible = this.bsh.visible = !!p; if (!p) { this.trail.visible = false; return; } const d = Math.hypot(p[0] - this.lastPos[0], p[1] - this.lastPos[1], p[2] - this.lastPos[2]), px = 2 * Math.tan(this.lastFov * Math.PI / 360) / this.h, r = Math.max(0.037 * (o.k || 1), px * d * (o.min || 2.2)); b.position.set(...p); b.scale.setScalar(r); if (o.spin) { b.rotation.x += o.spin * 0.9; b.rotation.y += o.spin * 0.25; }
      const g = Math.hypot(p[0], p[2] + 18.44) < 2.74 ? root.MatchField.moundH(p[0], -p[2]) : 0; this.bsh.position.set(p[0] + (this.night ? 0 : p[1] * 0.8), 0.04 + g, p[2] - (this.night ? 0 : p[1] * 0.63)); const s = r * (1.4 + p[1] * 0.05); this.bsh.scale.set(s, 1, s); this.bsh.material.uniforms.uA.value = o.shadow === false ? 0 : clamp(0.55 - p[1] * 0.02, 0.12, 0.55);
      const L = this.trailP; if (o.trail === 0) { L.length = 0; this.trail.visible = false; return; } L.push({ p: p.slice(), t: this.time }); const w = o.trail || 0.16; while (L.length && this.time - L[0].t > w) L.shift(); this.trail.visible = L.length > 1; if (L.length < 2) return;
      const P = this.trP.array, Q = this.trN.array, NT = this.NT, al = o.alpha || 0.5; for (let i = 0; i < NT; i++) { const f = i / (NT - 1) * (L.length - 1), a = Math.min(L.length - 2, Math.floor(f)), q = mix3(L[a].p, L[a + 1].p, f - a), dd = add(L[a + 1].p, L[a].p, -1), l = Math.hypot(...dd) || 1, e = i / (NT - 1); for (const s2 of [0, 1]) { const j = (i * 2 + s2) * 4; for (let c = 0; c < 3; c++) { P[j + c] = q[c]; Q[j + c] = q[c] + dd[c] / l * 0.2; } P[j + 3] = al * e * e; Q[j + 3] = s2 ? -1 : 1; } } this.trP.needsUpdate = this.trN.needsUpdate = true; const u = this.trail.material.uniforms; u.uPx.value.set(this.w / 2, this.h / 2); u.uW.value = r / (px * d) * 0.95 * (o.wide || 1) / clamp(78 / d, 0.62, 1.25); u.uC.value.set(...(o.col || [0.97, 0.96, 0.92]));
    }
    // バットの先の位置から、振り跡を作る
    batOf(f, y) { const m = this.boneData, k = f.row * 16 * 12 + 14 * 12; return [m[k + 1] * y + m[k + 3], m[k + 5] * y + m[k + 7], m[k + 9] * y + m[k + 11]]; }
    drawSwoosh(f, on) {
      const L = this.bats; if (on) L.push({ a: this.batOf(f, 0.42), b: this.batOf(f, 0.86), t: this.time }); while (L.length && this.time - L[0].t > 0.075) L.shift(); this.swoosh.visible = L.length > 1; if (L.length < 2) return; const P = this.wP.array, N = this.NW; for (let i = 0; i < N; i++) { const q = i / (N - 1) * (L.length - 1), a = Math.min(L.length - 2, Math.floor(q)), A = mix3(L[a].a, L[a + 1].a, q - a), B = mix3(L[a].b, L[a + 1].b, q - a), e = i / (N - 1), al = 0.42 * e * e; P.set([...A, al * 0.45, ...B, al], i * 8); } this.wP.needsUpdate = true;
    }

    // ================= 進行 =================
    get F() { return root.MatchFigure; }
    kits(hero) { // 主役（作る選手）は白と赤、相手は灰と紺
      const H = { name: '', color: '#b3281d', home: true }, R = { name: '', color: '#1f3a78', home: false }; this.sides = hero === 'atk' ? { atk: H, def: R } : { atk: R, def: H }; this.kitA = hero === 'atk' ? 'H' : 'V'; this.kitD = hero === 'atk' ? 'V' : 'H'; this.near();
    }
    man(id, side, role, x, y, h, p, o = {}) { return { id, side, role, hand: 'R', x, y, h, p, glove: side === 1 ? 'L' : null, bat: role === '打', near: '投打捕球審'.includes(role), ...o }; }
    poseOf(kind, p, lefty) { const q = this.F.MOVES[kind](p); return lefty ? this.F.mirror(q) : q; }
    // 投手の手（球の場所）。姿勢の手の位置から
    handPos(f) { const K = this.F.K, k = f.hand === 'L' ? K.L : K.R, c = Math.cos(f.h), s = Math.sin(f.h), q = f.p; return [f.x + c * q[k] + s * q[k + 2], (f.gy || 0) + q[k + 1] + 0.02, -f.y - s * q[k] + c * q[k + 2] + 0.05]; }

    // 毎コマ：いまの場面（this.act）に、進めた時間を渡す。画面から消えたら止まる
    wake() { if (this.raf) return; this.last = performance.now(); const f = now => { this.raf = 0; if (this.lost) return; if (this.el.offsetParent === null) { this.asleep = true; return; } const dt = clamp((now - this.last) / 1000, 0, 0.1); this.watch(now - this.last); this.last = now; this.baked = false; this.step(dt); this.raf = requestAnimationFrame(f); }; this.asleep = false; this.raf = requestAnimationFrame(f); }
    // 遅い端末：細かさを落とす → それでも遅ければ、次からは軽い絵（前の描き方）にする
    watch(ms) { if (this.baked || ms > 400 || ms <= 0) return; const s = this.stat || (this.stat = { n: 0, sum: 0 }); if (++s.n < 6) return; s.sum += ms; if (s.n < 36) return; const avg = s.sum / 30; s.n = 0; s.sum = 0; this.ms = avg; if (avg > 37) { if (this.q > 0.8) { this.q = 0.68; s.n = -10; } else if (avg > 44) this.tooSlow = true; } }
    step(dt) { if (!this.act) return; this.resize(); this.time += dt; this.act(dt); }
    // t 秒のあいだ f(0〜t) を回す。飛ばされたら、すぐ終わる
    run(sec, f) { if (this.lost) return Promise.resolve(); return new Promise(ok => { let t = 0, end = false; const res = () => { if (!end) { end = true; clearTimeout(safe); ok(); } }, safe = setTimeout(res, sec * 4000 + 2500); this.bail = res; this.act = dt => { t += dt; const u = Math.min(t, sec); f(u, dt); if (t >= sec || (this.hooks.skipped && this.hooks.skipped())) { let x = 0; if (this.act) this.act = d => { x += d; if (x > 2.6) this.act = null; else f(sec, d); }; res(); } }; this.wake(); }); }
    // 焼き込みは、少しずつ進める（1コマに1枚。いちばん最初だけ、まとめて）
    ready(s, n = 1) { if (s.n < 4) { this.bake(s, 4 - s.n); this.baked = true; } else if (!s.done) { if (this.last && performance.now() - this.last > 26 && (this.skipB = !this.skipB)) return s; this.bake(s, n); this.baked = true; } return s; }
    // 最初の画面にいるあいだに、球場を組み立てて、描く準備（シェーダー）まで済ませておく
    warm() { try { this.setupBatterScene('R'); this.frameB(0.3, 0.016, 0); this.frameB(0.8, 0.016, 0.3); } catch (e) { this.lost = true; } this.act = null; this.dropShots(); }

    // ---------- 打席 ----------
    viewB() { const L = this.lefty ? -1 : 1; return this.ready(this.area('b' + L, { pos: [-0.12 * L, 1.55, 6.6], aim: [0, 0.0, -18], tan: Math.tan(19.5 * Math.PI / 180), asp: Math.max(0.95, this.w / this.h * 1.12), k: 1.15, ap: 0.03, focus: 24 })); }
    fielders(live) { const M = this.F.MOVES, H = root.MatchField.HOME; return ['一', '二', '三', '遊', '左', '中', '右'].map((r, i) => { const [x, y] = H[r]; return this.man(10 + i, 1, r, x, y, Math.atan2(-x, y), live ? M.ready() : M.ease()); }); }
    setupBatterScene(side) {
      this.resize(); this.clearFX(); this.lefty = side === 'L'; this.dropShots('b' + (this.lefty ? -1 : 1)); this.kits('atk'); const s = this.lefty ? -1 : 1; this.prog = 0; this.held = false; this.fld = this.fielders(true); this.bat = this.man(1, 0, '打', -0.81 * s, 0.12, Math.PI / 2 * s, null, { hand: side }); this.pit = this.man(2, 1, '投', 0, 18.3, 0, null); this.cut = true; this.seen = performance.now(); this.act = dt => this.stepB(dt); this.step(0.001); this.wake();
    }
    pitchAt(p) { return p < 0.62 ? lerp(0.07, 0.605, Math.pow(clamp(p / 0.62, 0, 1), 1.12)) : Math.min(1, 0.605 + (p - 0.62) * 0.92); }
    crossB() { return [0.02 * (this.lefty ? -1 : 1), 0.96, -0.32]; }
    ballB(p) { const a = this.rel || [-0.4, 1.78, -16.8], b = this.crossB(), s = (p - 0.62) / 0.38; return [lerp(a[0], b[0], s) + Math.sin(clamp(s, 0, 1) * Math.PI) * 0.05, lerp(a[1], b[1], s) + 0.42 * s * (1 - s), lerp(a[2], b[2], s)]; }
    stepB(dt) { // タップするまで。this.prog は renderApproach から。タップのあとは、時が止まったようにゆっくり進む
      if (performance.now() - this.seen > 60 && this.prog > 0.02) { this.held = true; this.prog += dt * 0.035; } this.frameB(this.prog, dt, clamp((this.prog - 0.6) / 0.4, 0, 1) * 0.17); }
    frameB(p, dt, sw, o = {}) {
      const s = this.viewB(), pp = this.pitchAt(p); this.pit.p = this.poseOf('pitch', { p: pp, rel: 0.605 }); this.bat.p = sw > 0.004 ? this.poseOf('swing', { p: sw }, this.lefty) : this.poseOf('stance', { t: this.time * 1000 }, this.lefty); this.drawFigs([this.bat, this.pit, ...this.fld]);
      if (!o.ball) { if (p < 0.62) { if (pp > 0.38) { const h = this.handPos(this.pit); this.setBall(h, { trail: 0, shadow: false, min: 1.6 }); if (pp > 0.59) this.rel = h; } else this.setBall(null); } else this.setBall(this.ballB(p), { k: 1.35, min: 2.4, spin: dt * 60, trail: this.held ? 0.5 : 0.10, alpha: 0.34 }); }
      this.stepFX(dt); const k = sm(0.2, 1, p); this.draw(s, { aim: this.crossB(), at: [0, 0.088], fov: (o.fov || 32 - 1.6 * k), roll: o.roll || 0 }, { blur: 0, cut: this.cut }); this.cut = false;
    }
    renderApproach(isBatter, progress) { this.prog = clamp(progress, 0, 1.4); this.seen = performance.now(); this.held = false; if (!this.raf) this.wake(); }

    // ---------- 打球 ----------
    // 着く場所と高さ。u＝0〜1
    path(tier, dir) {
      const MF = root.MatchField, a0 = tier === 4 ? BOARDS[dir.board].a : dir.angle, W = MF.fenceR(a0), S = Math.sin(a0), C = Math.cos(a0), at = (d, y) => [S * d, y, -C * d], arc = (y0, y1, A, s) => lerp(y0, y1, s) + 4 * A * s * (1 - s) * (1 + 0.25 * (1 - 2 * s)); this.ang = a0;
      if (tier === 1) return u => { const s = clamp(u / 0.5, 0, 1); if (u < 0.5) return at(64 * Math.pow(s, 0.92), arc(1, 0.05, 4.2, s)); const v = (u - 0.5) / 0.5, d = 64 + 17 * (1 - (1 - v) * (1 - v)); return at(d, 0.05 + Math.abs(Math.sin(v * Math.PI * 2.4)) * 1.5 * Math.pow(1 - v, 1.6)); };
      if (tier === 2) return u => { const s = clamp(u / 0.72, 0, 1); if (u < 0.72) return at((W - 0.3) * Math.pow(s, 0.9), arc(1, 2.9, 13, s)); const v = (u - 0.72) / 0.28; return at(W - 0.3 - 8 * v, Math.max(0.05, 2.9 - 3.4 * v * v * 1.4 + Math.max(0, Math.sin((v - 0.75) * 9)) * 0.5)); };
      if (tier === 3) return u => { const s = clamp(u / 0.94, 0, 1); return at((W + 13) * Math.pow(s, 0.9), arc(1, 9.4, 15.5, s)); };
      const b = this.boardAt[dir.board].p; this.hitW = this.boardAt[dir.board].w; return u => { const s = clamp(u / 0.76, 0, 1); if (u < 0.76) { const k = Math.pow(s, 0.9); return [b[0] * k, arc(1, b[1] + 0.6, 8.5, s), b[2] * k + 0.4]; } const v = (u - 0.76) / 0.24, n = [-Math.sin(a0), Math.cos(a0)]; return [b[0] + n[0] * v * 16, b[1] + 0.6 + 3 * v - 16 * v * v, b[2] + n[1] * v * 16]; };
    }
    viewF(a, tier, end) {
      const pos = [Math.sin(-a) * 3, 8.6, 25], w = Math.max(1.0, this.w / this.h * 1.18), d = Math.hypot(end[0] - pos[0], end[2] - pos[2]), t = Math.tan((this.zoomF(tier, 1, d) / 2 + 1.7) * Math.PI / 180); return [this.area('f', { pos, aim: [Math.sin(a) * 100, 11, -Math.cos(a) * 100], tan: 0.30, asp: Math.max(1.35, w), k: 1.2, N: 16 }), this.area('g', { pos, aim: [end[0], end[1] - d * Math.tan(this.zoomF(tier, 1, d) * Math.PI / 360) * (tier >= 3 ? 0.28 : 0.22), end[2]], tan: t, asp: w, k: 1.1, N: 16 })];
    }
    zoomF(tier, u, d) { return clamp(2 * Math.atan(lerp(12, tier === 4 ? Math.max(21, this.hitW * 0.57 * this.h / this.w) : tier === 3 ? 16 : 9.5, u) / d) * 180 / Math.PI, 10, 32); }
    // c の向き・広さが、焼き込み s に収まるか
    fits(s, c) { if (s.n < s.N) return false; const v = this.look(s, c), h = Math.atan(s.tan), e = Math.atan2(s.aim[1] - s.pos[1], Math.hypot(s.aim[0] - s.pos[0], s.aim[2] - s.pos[2])), y = Math.atan2(-(s.aim[0] - s.pos[0]), -(s.aim[2] - s.pos[2])), f = c.fov * Math.PI / 360; return Math.abs(v.pit - e) + f < h * 0.985 && Math.abs(v.yaw - y) + Math.atan(Math.tan(f) * this.w / this.h) < Math.atan(s.tan * s.asp) * 0.985; }
    look(s, c) { const ty = Math.tan(c.fov * Math.PI / 360), at = c.at || [0, 0], d = [c.aim[0] - s.pos[0], c.aim[1] - s.pos[1], c.aim[2] - s.pos[2]]; return { yaw: Math.atan2(-d[0], -d[2]) + Math.atan(at[0] * ty * this.w / this.h), pit: Math.atan2(d[1], Math.hypot(d[0], d[2])) - Math.atan(at[1] * ty) }; }
    async playBatterFlight(tier, dir, onTelop) {
      const hk = this.hooks, col = tier === 4 ? [1, 0.36, 0.16] : tier === 3 ? [1, 0.78, 0.30] : [0.97, 0.96, 0.92], path = this.path(tier, dir), a = this.ang, big = tier >= 3, p0 = this.prog, cross = this.crossB(), from = p0 > 0.62 ? this.ballB(p0) : cross, L = this.lefty ? -1 : 1, sw0 = clamp((p0 - 0.6) / 0.4, 0, 1) * 0.17, evU = tier === 2 ? 0.72 : tier === 3 ? 0.80 : tier === 4 ? 0.76 : 9, [fs, fz] = this.viewF(a, tier, path(tier === 3 ? 0.94 : tier === 1 ? 1 : evU));
      // 1. 振る → 当たる（一瞬止まる）→ 飛び出す
      const tc = 0.10, stop = big ? 0.08 : 0.045, out = 0.23, hit = [0.10 * L, 0.90, -0.46]; let done = false;
      await this.run(tc + stop + out, (t, dt) => {
        const s = t < tc ? lerp(sw0, 0.385, sm(0, 1, t / tc) * 0.4 + 0.6 * t / tc) : t < tc + stop ? 0.385 : lerp(0.385, 0.66, (t - tc - stop) / out); this.bat.swing = s;
        if (t >= tc && !done) { done = true; if (hk.hit) hk.hit(); this.sparks(hit, big ? [2.4, 1.6, 0.7] : [1.7, 1.5, 1.1], big ? 46 : 20, big ? 9 : 6, 0.017, 0.34); this.puff({ p: hit, r: big ? 0.30 : 0.18, grow: 1.3, life: 0.13, col: big ? [1.6, 1.25, 0.7] : [1, 0.9, 0.7], a: 0 }); this.dust([hit[0], 0.9, hit[2]], [0.86, 0.82, 0.74], big ? 9 : 5, 1.4, 0.10, 0.5); if (big && hk.shake) hk.shake(false); }
        this.bakeF(fs, fz);
        const k = t - tc - stop, v = 46, e = [Math.sin(a), big ? 0.30 : 0.16, -Math.cos(a)]; const bp = t < tc ? mix3(from, hit, t / tc) : k < 0 ? hit : add(hit, e, v * k); this.setBall(bp, { k: 1.35, min: 2.2, spin: dt * 90, trail: 0.12, alpha: 0.7, col });
        const j = t >= tc && t < tc + 0.2 ? (1 - (t - tc) / 0.2) * (big ? 0.012 : 0.006) : 0; this.frameB(Math.min(1.35, p0 + t * 0.35), dt, s, { ball: true, fov: 30.4 - (big ? 1.4 : 0.6) * sm(tc, tc + 0.05, t), roll: Math.sin(t * 190) * j }); this.drawSwoosh(this.bat, s > 0.2 && s < 0.6);
      });
      if (hk.skipped && hk.skipped()) return; if (this.lost) { if (onTelop) onTelop(); return; } while (fs.n < 6) this.bake(fs, 2);
      // 2. 球を追う
      this.swoosh.visible = false; this.trailP = []; const dur = big ? 2.0 : 1.6, W = root.MatchField.fenceR(a), side = a < -0.12 ? '左' : a > 0.12 ? '右' : '中', of = this.fld.find(f => f.role === side), of0 = [of.x, of.y], _n = this.fld.slice().sort((p, q) => Math.abs(Math.atan2(p.x, p.y) - a) - Math.abs(Math.atan2(q.x, q.y) - a)).forEach((f, i) => { f.near = i < 3 || f === of; }), goal = tier === 1 ? [Math.sin(a) * 76, Math.cos(a) * 76] : [Math.sin(a) * (W - 2.2), Math.cos(a) * (W - 2.2)]; const land = path(evU > 1 ? 1 : evU); let aim = path(0.06), told = false, ev = false, fov = 34; this.cut = true; this.cheerSide = 1; let fT = 0;
      await this.run(dur, (t, dt) => {
        const u = 0.05 + 0.95 * t / dur, b = path(u); if (t >= dur * 0.5 && !told) { told = true; if (onTelop) onTelop(); }
        if (big) this.cheerTo = u > 0.45 ? 1 : 0.35; else this.cheerTo = tier === 2 ? 0.45 : 0.25;
        if (u >= evU && !ev) { ev = true; this.onLand(tier, dir, path(evU), a); }
        // 外野手：落ちる所へ走る。本塁打は、途中で見上げて止まる
        const g = sm(0, tier === 3 || tier === 4 ? 0.62 : 0.92, u) , x = lerp(of0[0], goal[0], g), y = lerp(of0[1], goal[1], g), sp = Math.hypot(goal[0] - of0[0], goal[1] - of0[1]); of.x = x; of.y = y; const mv = g < 0.985 && sp > 3; of.h = mv ? Math.atan2(goal[0] - of0[0], -(goal[1] - of0[1])) : Math.atan2(b[0] - x, b[2] + y); of.p = mv ? this.F.runPose(g * sp / 2.3, 1) : this.F.MOVES[tier === 1 ? 'scoop' : big ? 'lookup' : 'high'](); this.fld.forEach(f => { if (f !== of) { f.h = Math.atan2(b[0] - f.x, b[2] + f.y); f.p = this.F.MOVES.ease(); } });
        this.drawFigs(this.fld); const d = Math.hypot(b[0], b[2] - 25), k = 1 - Math.exp(-dt * (t < 0.12 ? 60 : 9)); aim = mix3(aim, tier === 4 && u > evU ? add(land, add(b, land, -1), 0.12) : b, k); const want = this.zoomF(tier, u, d); fov += (want - fov) * (1 - Math.exp(-dt * 5)); if (t < 0.03) fov = want;
        const gone = tier === 3 && u > 0.94; this.setBall(gone ? null : b, { k: 1.2, min: big ? 3.8 : 3.2, wide: big ? 1.5 : 1.1, spin: dt * 70, trail: big ? 0.46 : 0.28, alpha: big ? 0.92 : 0.6, col, shadow: !(big && u > 0.8) }); this.stepFX(dt); fT = Math.max(0, fT - dt); const q = this.kick ? (this.kick = Math.max(0, this.kick - dt * 2.2)) : 0; this.bakeF(fs, fz); const cam = { aim, at: [0, lerp(0.06, big ? 0.28 : 0.22, sm(0.05, 0.4, u))], fov: fov * (1 - q * 0.06), roll: Math.sin(this.time * 70) * 0.010 * q }; this.draw(this.fits(fz, cam) ? fz : fs, cam, { blur: 0.7, cut: this.cut }); this.cut = false;
      });
      if (!told && onTelop) onTelop();
    }
    bakeF(a, b) { const s = a.done ? b : a; if (!s.done) { this.bake(s, 1); this.baked = true; } }
    onLand(tier, dir, p, a) {
      const hk = this.hooks, s = hk.sfx; if (tier === 2) { if (s) s.fenceClang(); if (hk.shake) hk.shake(false); this.kick = 0.5; this.dust([p[0], p[1], p[2] + 0.2], [0.74, 0.76, 0.80], 14, 3.2, 0.6, 0.7); }
      if (tier === 3) { if (s) s.firework(); this.pop = { x: p[0] * 1.1, y: 10, z: p[2] * 1.1, v: 1 }; const c = this.confC.array; for (let i = 0; i < c.length / 3; i++) { const w = i % 3 === 0 ? [0.96, 0.95, 0.92] : i % 3 === 1 ? [0.80, 0.16, 0.11] : [0.98, 0.76, 0.25]; c[i * 3] = w[0]; c[i * 3 + 1] = w[1]; c[i * 3 + 2] = w[2]; } this.confC.needsUpdate = true; this.conf.material.uniforms.uO.value.set(p[0] * 1.08, 9.5, p[2] * 1.08, 0); this.confT = 0; }
      if (tier === 4) { if (s) { s.boardSmash(); s.firework(); } if (hk.shake) hk.shake(true); this.kick = 1; const B = this.boardAt[dir.board], f = this.faces[dir.board], n = [Math.sin(B.yaw), Math.cos(B.yaw)], r = [Math.cos(B.yaw), -Math.sin(B.yaw)]; f.broken = true; this.breakFace(dir.board); this.pop = { x: p[0], y: 14, z: p[2] + 6, v: 1 };
        for (let i = 0; i < 110; i++) { const u = (Math.random() - 0.5), v = (Math.random() - 0.5), k = 5 + Math.random() * 13, w = 0.25 + Math.random() * 0.9; this.bit({ p: [p[0] + r[0] * u * 8, p[1] + v * 7, p[2] + r[1] * u * 8], v: [n[0] * k + r[0] * u * 22, v * 16 + 5 + Math.random() * 6, n[1] * k + r[1] * u * 22], s: [w, w * (0.5 + Math.random() * 0.5), 0.09], c: i % 4 === 0 ? [0.9, 0.62, 0.16] : i % 4 === 1 ? [0.05, 0.10, 0.24] : [0.03, 0.045, 0.09], e: i % 4 === 0 ? 2.2 : 0.3, g: 13, life: 2.2 }); }
        this.sparks(p, [3.2, 2.0, 0.8], 70, 26, 0.16, 0.9, 12); this.puff({ p: [p[0], p[1], p[2] + 1], r: 5, grow: 0.8, life: 0.2, col: [1.7, 1.2, 0.6], a: 0 }); this.dust([p[0], p[1], p[2] + 1], [0.32, 0.33, 0.36], 16, 7, 2.6, 1.5); }
    }
    // 看板が割れた絵：ひび・消えた LED・大きな「直撃」
    breakFace(k) {
      this.drawFace(k, false); const { c, tx } = this.faces[k].userData, x = c.getContext('2d'), W = c.width, H = c.height, F = '"Hiragino Sans","Noto Sans CJK JP",sans-serif', R = root.MatchStadium.rng(7); x.fillStyle = 'rgba(4,6,12,.93)'; x.fillRect(0, 0, W, H); const cx = W / 2, cy = H * 0.46; for (let i = 0; i < 46; i++) { const a = R() * 6.283, r0 = 30 + R() * 160, w = 20 + R() * 90; x.fillStyle = ['#01020a', '#050a18', '#0f2350', '#000'][i % 4]; x.save(); x.translate(cx + Math.cos(a) * r0 * 1.5, cy + Math.sin(a) * r0 * 0.8); x.rotate(R() * 0.5 - 0.25); x.fillRect(-w / 2, -w / 4, w, w / 2); x.restore(); }
      x.strokeStyle = 'rgba(190,215,255,.75)'; for (let i = 0; i < 15; i++) { let a = i / 15 * 6.283 + R() * 0.3, px = cx, py = cy; x.lineWidth = 3.4; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 6; j++) { a += (R() - 0.5) * 0.6; const l = 26 + R() * 46; px += Math.cos(a) * l * 1.35; py += Math.sin(a) * l * 0.8; x.lineTo(px, py); } x.stroke(); }
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${k === 'CF' ? 120 : 150}px ${F}`; x.lineWidth = 22; x.strokeStyle = '#1a0402'; x.strokeText('看板直撃！', cx, H * 0.5, W * 0.92); x.fillStyle = '#ffb52e'; x.fillText('看板直撃！', cx, H * 0.5, W * 0.92); tx.needsUpdate = true;
    }
    async playFoul3D(isBatter, sign) {
      if (!isBatter) return this.foulP(sign); const p0 = this.prog, from = p0 > 0.62 ? this.ballB(p0) : this.crossB(), hit = [0.12 * (this.lefty ? -1 : 1), 1.0, -0.2], e = [sign * 0.72, 0.62, -0.46]; let done = false, tm = this.time;
      await this.run(0.95, (t, dt) => { const s = t < 0.12 ? lerp(0.12, 0.385, t / 0.12) : Math.min(1, 0.385 + (t - 0.12) * 0.95); if (t >= 0.12 && !done) { done = true; this.sparks(hit, [1.5, 1.3, 1], 14, 5, 0.015, 0.3); } this.setBall(t < 0.12 ? mix3(from, hit, t / 0.12) : add(hit, e, 34 * (t - 0.12)), { k: 1.35, min: 2.2, spin: dt * 80, trail: 0.12, alpha: 0.6 }); this.frameB(Math.min(1.35, p0 + t * 0.35), dt, s, { ball: true, fov: 30.4 + t * 0.8 }); this.drawSwoosh(this.bat, s > 0.2 && s < 0.6); });
    }

    // ---------- マウンド ----------
    viewP() { const L = this.lefty ? -1 : 1; return this.ready(this.area('p' + L, { pos: [1.25 * L, 2.35, -30.2], aim: [0.1 * L, 1.05, 0], tan: Math.tan(10.6 * Math.PI / 180), asp: Math.max(0.92, this.w / this.h * 1.1), k: 1.55, ap: 0.05, focus: 24, far: [36, 0.016] })); }
    setupPitcherScene(hand) {
      this.resize(); this.clearFX(); this.lefty = hand === 'L'; this.dropShots('p' + (this.lefty ? -1 : 1)); this.kits('def'); this.prog = 0; this.held = false; this.pit = this.man(2, 1, '投', 0, 18.3, 0, null, { hand, glove: hand === 'L' ? 'R' : 'L' }); this.bat = this.man(1, 0, '打', -0.81, 0.12, Math.PI / 2, null); this.cat = this.man(3, 1, '捕', 0, -1.25, Math.PI, this.F.MOVES.squat(), { mitt: [0.92, 1.12, 1.36] }); this.ump = this.man(4, 2, '球審', 0.32, -2.15, Math.PI, this.F.MOVES.crouch(), { glove: null }); this.mitt = [0.05, 0.72, 0.65]; this.fovP = 17; this.cut = true; this.seen = performance.now(); this.act = dt => this.stepP(dt); this.step(0.001); this.wake();
    }
    windP(p) { return p <= 1 ? lerp(0.05, 0.545, Math.pow(p, 1.25)) : Math.min(0.585, 0.545 + (p - 1) * 0.11); }
    stepP(dt) { if (performance.now() - this.seen > 60 && this.prog > 0.02) { this.held = true; this.prog += dt * 0.03; } this.frameP(this.windP(this.prog), dt, { fov: 17 - 1.1 * sm(0.1, 1, this.prog) }); if (this.held) return; }
    aimMitt(m) { this.cat.p = this.F.MOVES.squatCatch({ aim: [-(m[0] - this.cat.x), m[1] + 0.1] }); }
    frameP(pp, dt, o) {
      const s = this.viewP(); this.pit.p = this.poseOf('pitch', { p: pp, rel: 0.605 }, this.lefty); if (!o.keep) { this.bat.p = this.poseOf('stance', { t: this.time * 1000 }); this.aimMitt(this.mitt); } const L = [this.pit, this.bat, this.cat, this.ump]; if (o.more) L.push(...o.more); this.drawFigs(L);
      if (!o.ball) { if (pp > 0.36) this.setBall(this.handPos(this.pit), { trail: 0, shadow: false, min: 1.5 }); else this.setBall(null); }
      this.stepFX(dt); const q = this.kick ? (this.kick = Math.max(0, this.kick - dt * 2.4)) : 0; this.draw(s, { aim: o.aim || [0.02, 0.86, 0.3], at: o.at || [0, 0.088], fov: o.fov * (1 - q * 0.05), roll: Math.sin(this.time * 80) * 0.008 * q }, { blur: o.blur || 0, cut: this.cut }); this.cut = false;
    }
    async playPitcherDelivery(tier, course, onTelop) {
      const hk = this.hooks, s = hk.sfx, m = [course.x, course.y, 0.63], col = tier === 4 ? [1, 0.36, 0.16] : tier === 3 ? [1, 0.78, 0.30] : [0.97, 0.96, 0.92], w0 = this.windP(this.prog), f0 = 17 - 1.1 * sm(0.1, 1, this.prog), tr = 0.10, fly = tier === 4 ? 0.44 : tier === 3 ? 0.48 : 0.54, hand = this.lefty ? -1 : 1, contact = tier === 1 || tier === 4, tb = contact ? fly * 0.955 : fly; let from = null, mitt0 = this.mitt, broke = false; if (s) s.whoosh(tier >= 3);
      // 1. 離す → 球が捕手へ
      const flyAt = u => { const p = mix3(from, m, u); p[1] += 0.46 * u * (1 - u); p[0] += (tier === 2 ? 0.34 : tier === 4 ? 0.10 : 0.05) * -hand * Math.sin(u * Math.PI) * (0.4 + 0.6 * u); return p; };
      await this.run(tr + tb, (t, dt) => {
        const pp = t < tr ? lerp(w0, 0.605, t / tr) : 0.605 + (t - tr) * 0.42; let b = null; if (t >= tr && !from) { from = this.handPos(this.pit); this.trailP = []; }
        const u = clamp((t - tr) / fly, 0, 1); if (from) { b = flyAt(u); this.setBall(b, { k: 1.35, min: 2.5, spin: dt * 90, trail: 0.15, alpha: tier >= 3 ? 0.8 : 0.55, col }); } this.mitt = mix3(mitt0, m, sm(0.1, 0.8, u)); this.aimMitt(this.mitt);
        const sw = tier === 3 ? sm(0.2, 0.9, u) * 0.13 : tier === 2 ? (u < 0.45 ? u / 0.45 * 0.2 : lerp(0.2, 0.44, (u - 0.45) / 0.55)) : (u < 0.5 ? u / 0.5 * 0.2 : lerp(0.2, 0.385, (u - 0.5) / 0.455)); this.bat.p = this.poseOf('swing', { p: Math.max(0.001, sw) }); this.bat.sw = sw;
        const k = sm(0.05, 1, u); this.frameP(pp, dt, { ball: !!from, keep: true, fov: lerp(f0, 8.8, k * k * 0.6 + k * 0.4), aim: mix3([0.02, 0.86, 0.3], [m[0] * 0.5 - 0.16, 0.98, 0.3], k), at: [0, lerp(0.088, 0.10, k)], blur: 0.5 }); this.drawSwoosh(this.bat, sw > 0.24);
      });
      if (hk.skipped && hk.skipped()) return; if (this.lost) { if (onTelop) onTelop(); return; }
      // 2. 捕る・打つ・折れる
      const pp1 = 0.605 + tb * 0.42, A = [m[0] * 0.5 - 0.16, 0.98, 0.3], hit = [-0.02, 0.92, -0.35];
      if (tier === 1) { if (s) s.batHit('MISS', 1); if (onTelop) onTelop(); this.sparks(hit, [1.5, 1.3, 1], 12, 5, 0.014, 0.3); this.trailP = [];
        await this.run(1.2, (t, dt) => { const d = 15 * t * (1 - t * 0.22), y = 0.05 + Math.abs(Math.cos(Math.min(t, 1) * 11)) * 0.62 * Math.pow(1 - t / 1.25, 1.4) * (t < 0.06 ? 1 : 1), b = [hit[0] + d * 0.24, t < 0.07 ? lerp(hit[1], 0.1, t / 0.07) : y, hit[2] - d]; this.setBall(b, { k: 1.35, min: 2.6, spin: dt * 60, trail: 0.12, alpha: 0.4 }); if (Math.abs(y - 0.05) < 0.05 && Math.random() < 0.5) this.dust([b[0], 0.03, b[2]], [0.55, 0.40, 0.28], 2, 0.7, 0.10, 0.5); const g = Math.min(1, 0.385 + t * 0.9); this.bat.p = this.poseOf('swing', { p: g }); this.bat.sw = g; this.frameP(Math.min(1, pp1 + t * 0.42), dt, { ball: true, keep: true, fov: lerp(8.8, 15.5, sm(0, 0.8, t)), aim: mix3(A, [b[0] * 0.6, 0.5, b[2]], sm(0, 0.7, t) * 0.7), at: [0, 0.10], blur: 0.4 }); this.drawSwoosh(this.bat, g < 0.6); }); return; }
      const strike = () => { if (tier === 2) { if (s) { s.whiff(); setTimeout(() => s.mittPop(2), 50); } if (hk.shake) hk.shake(false); } else if (tier === 3) { if (s) { s.mittPop(3); s.firework(); } if (hk.shake) hk.shake(false); } else { if (s) { s.batShatter(); s.firework(); } if (hk.shake) hk.shake(true); }
        const n = tier === 2 ? 8 : 14; this.dust([m[0], m[1], m[2] - 0.05], [0.88, 0.80, 0.68], n, tier >= 3 ? 1.9 : 1.2, 0.10, 0.7); if (tier >= 3) { this.sparks([m[0], m[1], m[2] - 0.08], [2.6, 1.7, 0.6], 34, 5.5, 0.012, 0.4, 5); this.puff({ p: [m[0], m[1], m[2] - 0.1], r: 0.26, grow: 1.2, life: 0.14, col: [1.5, 1.1, 0.5], a: 0 }); } this.kick = tier >= 3 ? 1 : 0.5; };
      if (tier === 4) { // 芯を外した球で、バットが折れる：手元は手に残り、先は飛んでいく
        broke = true; this.bat.broken = true; strike(); const M = this.boneData, k = this.bat.row * 16 * 12 + 14 * 12, c0 = this.batOf(this.bat, 0.62), h = this.batOf(this.bat, 0.42), dirB = add(this.batOf(this.bat, 0.8), h, -1); this.top = { t: 0, p: c0, v: [-1.9, 4.3, -5.6], m: new this.T.Matrix4().set(M[k], M[k + 1], M[k + 2], 0, M[k + 4], M[k + 5], M[k + 6], 0, M[k + 8], M[k + 9], M[k + 10], 0, 0, 0, 0, 1), ax: new this.T.Vector3(0.35, 0.8, 0.48).normalize() };
        for (let i = 0; i < 54; i++) { const l = 0.02 + Math.random() * 0.13; this.bit({ p: add(h, dirB, Math.random() * 0.35), v: [(Math.random() - 0.5) * 5.5, Math.random() * 4.8, -Math.random() * 5.5 + 1], s: [0.005 + Math.random() * 0.012, l, 0.004 + Math.random() * 0.007], c: i % 3 ? [0.62, 0.40, 0.17] : [0.86, 0.68, 0.40], g: 7.5, floor: 0.02, life: 1.6 }); } }
      else strike(); if (onTelop) onTelop();
      const OUT = this.F.MOVES.outcall, sw1 = this.bat.sw || 0;
      await this.run(1.38, (t, dt) => {
        const sl = tier === 4 ? 0.55 : 1, g = tier === 3 ? lerp(0.13, 0, sm(0.1, 0.7, t)) : Math.min(1, sw1 + t * (tier === 4 ? 0.55 : 0.95)); this.bat.p = tier === 3 && t > 0.7 ? this.F.lerpP(this.poseOf('swing', { p: 0.001 }), this.F.MOVES.stand(), sm(0.7, 1.3, t) * 0.45) : this.poseOf('swing', { p: Math.max(0.001, g) }); this.bat.sw = g; const uo = tier === 4 ? 0.62 : 0.18; this.ump.p = t > uo ? OUT({ p: clamp((t - uo) / 1.5, 0, 1) }) : this.F.MOVES.crouch(); if (tier === 4 && t < 1.1) { const y = 0.05 + Math.abs(Math.cos(Math.min(1, t * 1.15) * 5.4)) * 0.85 * Math.pow(1 - t / 1.25, 1.5), d = 9.5 * t * (1 - t * 0.34); this.setBall([hit[0] - d * 0.20, y, hit[2] - d], { k: 1.35, min: 2.3, spin: dt * 40, trail: 0.10, alpha: 0.3 }); } else this.setBall(null);
        if (broke) this.drawBroken(dt * sl); this.frameP(Math.min(1, pp1 + t * 0.42), dt * sl, { ball: true, keep: true, fov: 8.8 - 0.5 * sm(0, 0.3, t) + (tier === 4 ? 1.6 * sm(0.05, 0.6, t) : 0), aim: mix3(A, [A[0], tier === 4 ? 1.12 : 1.04, 0.3], sm(0, 0.4, t)), at: [0, 0.10] }); this.drawSwoosh(this.bat, false);
      });
    }
    drawBroken(dt) {
      const T = this.T, o = this.top, M = this.boneData, k = this.bat.row * 16 * 12 + 14 * 12; if (!o) return; this.batLow.visible = this.batTop.visible = true; this.batLow.matrix.set(M[k], M[k + 1], M[k + 2], M[k + 3], M[k + 4], M[k + 5], M[k + 6], M[k + 7], M[k + 8], M[k + 9], M[k + 10], M[k + 11], 0, 0, 0, 1); this.batLow.matrixWorldNeedsUpdate = true;
      o.t += dt; o.v[1] -= 9.0 * dt; o.p = add(o.p, o.v, dt); if (o.p[1] < 0.04) { o.p[1] = 0.04; o.v = [o.v[0] * 0.5, -o.v[1] * 0.3, o.v[2] * 0.5]; } this.batTop.matrix.copy(new T.Matrix4().makeTranslation(...o.p).multiply(new T.Matrix4().makeRotationAxis(o.ax, o.t * 15)).multiply(o.m).multiply(new T.Matrix4().makeTranslation(0, -0.62, 0))); this.batTop.matrixWorldNeedsUpdate = true;
    }
    foulP(sign) { return this.playPitcherFoul(sign); }
    async playPitcherFoul(sign) {
      const m = [sign * 0.16, 1.0, 0.63], w0 = this.windP(this.prog), hit = [sign * 0.1, 1.0, -0.3]; let from = null, done = false; await this.run(0.10 + 0.5 + 0.55, (t, dt) => { const pp = t < 0.1 ? lerp(w0, 0.605, t / 0.1) : 0.605 + (t - 0.1) * 0.42; if (t >= 0.1 && !from) { from = this.handPos(this.pit); this.trailP = []; } const u = clamp((t - 0.1) / 0.5, 0, 1), k = t - 0.6; if (from) { const b = k < 0 ? add(mix3(from, hit, u), [0, 0.42 * u * (1 - u), 0]) : add(hit, [sign * 0.75, 0.62, 0.5], 24 * k); this.setBall(b, { k: 1.35, min: 2.4, spin: dt * 80, trail: 0.12, alpha: 0.55 }); if (k >= 0 && !done) { done = true; this.sparks(hit, [1.5, 1.3, 1], 14, 5, 0.014, 0.3); } } const sw = u < 0.5 ? u * 0.4 : k < 0 ? lerp(0.2, 0.385, (u - 0.5) / 0.5) : Math.min(1, 0.385 + k * 0.95); this.bat.p = this.poseOf('swing', { p: Math.max(0.001, sw) }); this.bat.sw = sw; this.frameP(Math.min(1, pp), dt, { ball: !!from, keep: true, fov: lerp(16, 11.5, sm(0.1, 0.6, t)), at: [0, 0.05] }); this.drawSwoosh(this.bat, sw > 0.24 && sw < 0.6); });
    }
  };
  root.GachaPark = { make, TIMES };
})(window);
