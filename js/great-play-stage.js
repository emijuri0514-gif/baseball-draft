// 「あの神プレーを体験しよう」の立体の舞台：球場・選手・手元・球・飛び散る物。場面の進み方は知らない（js/great-play-app.js が毎コマ、置く場所を渡す）
// ・色は少ない数にしぼり、面ごとの明るさの差だけで形を見せる（画像・外部モデル・光るにじみは使わない）
// ・座標は x=一塁側、y=高さ、z=本塁の後ろがプラス（js/match-figure.js と同じ）
(function (root) {
  'use strict';
  const M = root.GreatPlayModels, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), TAU = Math.PI * 2;
  const CZ = -52, R0 = 70; // 球場は、[0, CZ] を中心にした丸。フェンスまで R0

  const LOOKS = {
    domeLight: { key: [0.25, 0.9, 0.35], light: [1.06, 1.04, 1.0], shade: [0.60, 0.61, 0.58], haze: '#c9c8bb', fog: 0.0012, grass: ['#456a43', '#4e764c'], dirt: '#a06e47', wall: '#1f4233', seat: '#4a5a50', roof: ['#e9e4d5', '#dcd6c6', '#b7b1a0'], sky: ['#cfcbbd', '#cfcbbd'], dome: 1 },
    night: { key: [-0.35, 0.85, 0.3], light: [1.05, 1.03, 0.98], shade: [0.42, 0.47, 0.58], haze: '#1d2a36', fog: 0.0016, grass: ['#33573a', '#3b6242'], dirt: '#8f5f3d', wall: '#1b3a2d', seat: '#27333a', roof: null, sky: ['#0f1a26', '#2b3c48'], dome: 0 },
    domeDark: { key: [0.1, 0.92, -0.3], light: [1.05, 1.02, 0.95], shade: [0.47, 0.49, 0.54], haze: '#3a3a36', fog: 0.0015, grass: ['#3a5c3a', '#426642'], dirt: '#97653f', wall: '#24443a', seat: '#3b3f3d', roof: ['#37352f', '#2b2a26', '#4a463c'], sky: ['#2b2a26', '#2b2a26'], dome: 1 }
  };

  const LIGHT = `
uniform vec3 uKey, uLight, uShade, uHaze; uniform float uFog;
vec3 lit(vec3 c, vec3 n){ float k=clamp(dot(n,uKey)*.62+.42,0.,1.); return c*mix(uShade,uLight,k); }
vec3 far(vec3 c, float d){ return mix(c,uHaze,1.-exp(-d*uFog)); }
`;
  const VS = `precision highp float; in vec3 position; in vec3 color; uniform mat4 modelViewMatrix, projectionMatrix; out vec3 vV; out vec3 vC; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vV=p.xyz; vC=color; gl_Position=projectionMatrix*p; }`;
  const FS = `precision highp float; in vec3 vV; in vec3 vC; out vec4 o; uniform mat4 viewMatrix; ${LIGHT}
void main(){ vec3 n=normalize(cross(dFdx(vV),dFdy(vV)))*mat3(viewMatrix); o=vec4(far(lit(vC,n),length(vV)),1.); }`;

  const GROUND_VS = `precision highp float; in vec3 position; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
  const GROUND_FS = `precision highp float; in vec3 vP; out vec4 o; uniform vec3 cameraPosition; ${LIGHT}
uniform vec3 uG0,uG1,uDirt; uniform float uAll; uniform vec4 uBlob[20]; uniform vec4 uMark; uniform vec3 uMarkC;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float tri(vec2 p, float s){ p/=s; vec2 a=vec2(p.x+p.y*.57735,p.y*1.1547); vec2 i=floor(a),f=fract(a); return h(i+(f.x+f.y>1.?vec2(71.3,19.7):vec2(0.))); }
float e(float d, float px){ return clamp(.5-d/px,0.,1.); }
float ln(float d, float w, float px){ return clamp((max(w,px*.9)*.5-abs(d))/px+.5,0.,1.)*min(1.,w/(px*.45)); }
void main(){
  vec2 p=vec2(vP.x,-vP.z); float d=length(vP-cameraPosition); vec2 fw=fwidth(p); float px=max(length(fw)*.75,.0015);
  float S=.70710678, u=(p.x+p.y)*S, v=(p.y-p.x)*S, B=27.43; vec2 q=vec2(u,v);
  float up=(1. - smoothstep(.02, .08,-0.));
  // 芝：帯ごとに2色。三角の面の濃淡と、足もとの細かい目
  vec2 c0=p-vec2(0.,52.); float R=length(c0);
  float w=uAll>.5?5.2:6.4, st=(uAll>.5?p.y:u)/w, sq=clamp(sin(st*3.14159)*w*.35/max(px,.02),-1.,1.); if(uAll<.5){ float s2=clamp(sin(v/w*3.14159)*w*.35/max(px,.02),-1.,1.); sq=sq*s2; }
  vec3 c=mix(uG0,uG1,sq*.5+.5); c*=1.+(tri(p,3.4)-.5)*.075*clamp(1.6-px*.6,0.,1.);
  float n1=clamp(1.-px*3.2,0.,1.), n2=clamp(1.-px*22.,0.,1.), n3=clamp(1.-px*70.,0.,1.);
  c*=1.+(tri(p*1.,.42)-.5)*.10*n1+(tri(p+3.7,.075)-.5)*.20*n2+(tri(p*1.+1.3,.021)-.5)*.26*n3;
  // 土
  float bd=min(min(length(q),length(q-vec2(B,0.))),min(length(q-vec2(B)),length(q-vec2(0.,B)))), dm=length(p-vec2(0.,18.44)), dh=length(p-vec2(0.,.3)); vec2 a2=abs(q-vec2(B*.5));
  float inn=max(a2.x,a2.y)-(B*.5-.95), skin=max(dm-28.96,max(-1.4-u,-1.4-v)); float cut=max(bd-3.96,max(max(-u-1.5,-v-1.5),max(u,v)-B-1.7));
  float dirt=uAll>.5?cut:max(skin,-max(inn,3.96-bd)); dirt=min(dirt,min(dh-3.96,dm-2.74)); dirt=min(dirt,R<69.9?65.2-R:1.);
  float jag=(tri(p,.5)-.5)*.10*n1; float kd=e(dirt+jag,px);
  vec3 g=uDirt*(1.+(tri(p,1.3)-.5)*.11*clamp(1.4-px,0.,1.)+(tri(p+9.,.16)-.5)*.14*n2+(tri(p+2.1,.026)-.5)*.18*n3); g*=1.-.12*e(dm-2.74,px)*0.;
  c=mix(c,g,kd); c*=1.-.13*exp(-pow((dirt+jag)/.10,2.))*n1;
  // 白線
  float fair=min(u,v), ch=0.; ch=max(ch,ln(v,.1,px)*step(.6,u)*step(R,70.)); ch=max(ch,ln(u,.1,px)*step(.6,v)*step(R,70.));
  vec2 b=vec2(abs(p.x)-1.12,p.y-.22); float bx=max(abs(b.x)-.61,abs(b.y)-.91); ch=max(ch,ln(bx,.09,px)*step(.46,abs(p.x)));
  ch*=.55+.45*step(.10,h(floor(p*24.))*n2+(1.-n2)); c=mix(c,vec3(.93,.91,.85),ch*.92);
  vec3 k=lit(c,vec3(0.,1.,0.));
  // 足もとの影（丸）と、捕る所の印
  float s=0.; for(int i=0;i<20;i++){ vec4 B4=uBlob[i]; if(B4.w>0.){ float r=length((p-vec2(B4.x,-B4.y))/B4.z); s=max(s,B4.w*(1. - smoothstep(.45, 1.,r))); } } k*=mix(vec3(1.),uShade*.72,s);
  if(uMark.w>0.){ float r=length(p-vec2(uMark.x,-uMark.y)); float a=ln(r-uMark.z,.055,px); a=max(a,ln(r-uMark.z*.28,.03,px)); k=mix(k,uMarkC,a*uMark.w); }
  o=vec4(far(k,d),1.);
}`;

  // 観客席：段の上に、上半身の形を並べる。遠くは色をならす
  const CROWD_VS = `precision highp float; in vec3 position; in vec3 aS; uniform mat4 viewMatrix, projectionMatrix; out vec3 vV; out vec3 vS; void main(){ vec4 p=viewMatrix*vec4(position,1.); vV=p.xyz; vS=aS; gl_Position=projectionMatrix*p; }`;
  const CROWD_FS = `precision highp float; in vec3 vV; in vec3 vS; out vec4 o; uniform float uT, uUp; uniform vec3 uSeat; ${LIGHT}
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 pal(float r){ return r<.30?vec3(.86,.82,.72):r<.48?vec3(.20,.22,.24):r<.62?vec3(.48,.35,.25):r<.76?vec3(.24,.40,.32):r<.84?vec3(.66,.24,.20):r<.93?vec3(.55,.55,.52):vec3(.70,.60,.46); }
void main(){
  float tz=floor(vS.z+.5); vec2 g=vec2(vS.x/.62,vS.y); vec2 fw=fwidth(g); float px=max(fw.x,fw.y); vec2 id=floor(g), f=fract(g); float r=h(id+tz*91.), r2=h(id.yx+tz*37.+5.);
  float ais=step(fract(g.x/26.),.075); float on=step(.10,r)*(1.-ais);
  float up=uUp*step(.35,r2)*(.5+.5*sin(uT*7.+r*40.)); float y=f.y-.10-up*.16;
  float aa=max(px*1.1,.03); float body=smoothstep(aa,-aa,max(abs(f.x-.5)-.36+max(y-.38,0.)*.7,abs(y-.18)-.34)); float head=smoothstep(aa,-aa,length(vec2((f.x-.5)*.95,(y-.66)))-.185);
  vec3 bg=uSeat*(.72+.28*step(.12,f.y)); bg=mix(bg,uSeat*1.35,ais); vec3 c=mix(bg,pal(fract(r*7.3)),body*on); c=mix(c,mix(vec3(.74,.55,.43),vec3(.17,.15,.14),step(.62,r2)),head*on);
  vec3 avg=mix(uSeat,vec3(.47,.42,.37),.60*(1.-ais)); c=mix(avg,c,.72); avg*=1.+(h(floor(g/vec2(3.,2.)))-.5)*.16; float k=smoothstep(.35,.95,px); c=mix(c,avg,k);
  vec3 n=normalize(vec3(0.,.8,.4)); o=vec4(far(lit(c,n)*(vS.z>1.5?.72:.84),length(vV)),1.);
}`;

  const FIG_VS = `precision highp float; precision highp int; precision highp sampler2D; in vec3 position; in vec4 aB; in float aF; uniform mat4 viewMatrix, projectionMatrix; uniform sampler2D uBone, uPal; out vec3 vV; out vec3 vC; out vec3 vB; out float vZ;
mat3x4 bone(int b,int f){ return mat3x4(texelFetch(uBone,ivec2(b*3,f),0),texelFetch(uBone,ivec2(b*3+1,f),0),texelFetch(uBone,ivec2(b*3+2,f),0)); }
void main(){ int f=int(aF+.5); mat3x4 m=bone(int(aB.x+.5),f)*(1.-aB.z)+bone(int(aB.y+.5),f)*aB.z; vec4 c=texelFetch(uPal,ivec2(int(aB.w+.5),f),0); vec3 q=position; if(aB.w>12.5&&c.a<.5) q=vec3(0.,1.68,0.); vec4 p=viewMatrix*vec4(vec4(q,1.)*m,1.); vV=p.xyz; vC=c.rgb; vB=position; vZ=aB.w; gl_Position=projectionMatrix*p; }`;
  // 顔は、目とまゆの位置が分かるだけの形にする（だれかに似せない）
  const FIG_FS = `precision highp float; in vec3 vV; in vec3 vC; in vec3 vB; in float vZ; out vec4 o; uniform mat4 viewMatrix; ${LIGHT}
float box(vec2 p, vec2 c, vec2 h){ vec2 d=abs(p-c)-h; return max(d.x,d.y); }
void main(){ vec3 n=normalize(cross(dFdx(vV),dFdy(vV)))*mat3(viewMatrix); vec3 c=vC; if(vZ>11.5&&vZ<12.5&&vB.z>.03){ vec2 q=vec2(abs(vB.x),vB.y); float e=min(box(q,vec2(.031,1.652),vec2(.0125,.0062)),box(q,vec2(.032,1.6695),vec2(.0175,.0032))); e=min(e,box(q,vec2(0.,1.583),vec2(.019,.0022))); float w=max(fwidth(vB.y),.0008); c=mix(c,vec3(.17,.12,.10),(1.-smoothstep(-w,w,e))*.86*clamp(1.4-w*160.,0.,1.)); }
  o=vec4(far(lit(c,n),length(vV)),1.); }`;

  // 球：縫い目つき。遠くでも見えるように、小さくなりすぎない大きさで描く（大きさは app が決める）
  const BALL_VS = `precision highp float; in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; out vec3 vL; out vec3 vV; void main(){ vL=normalize(position); vec4 p=modelViewMatrix*vec4(position,1.); vV=p.xyz; gl_Position=projectionMatrix*p; }`;
  const BALL_FS = `precision highp float; in vec3 vL; in vec3 vV; out vec4 o; uniform mat4 viewMatrix; ${LIGHT}
void main(){ vec3 n=normalize(cross(dFdx(vV),dFdy(vV)))*mat3(viewMatrix); vec3 q=normalize(vL); float a=atan(q.y,q.x); float s=q.z-.62*sin(2.*a)*(1.-.25*q.z*q.z); float w=max(fwidth(s),.02); float k=1.-smoothstep(.07,.07+w*1.5,abs(s)); vec3 c=mix(vec3(.97,.955,.91),vec3(.71,.22,.18),k*.9); o=vec4(lit(c,n)*1.02+.02,1.); }`;

  const PAL = {
    d: { jersey: '#e6dfcd', sleeve: '#2b2f36', pants: '#dad2bf', shin: '#dad2bf', cap: '#1f3f30', front: '#e6dfcd', trim: '#1f3f30', tool: '#8a5230' },
    o: { jersey: '#7d766a', sleeve: '#4a2a24', pants: '#8b8477', shin: '#4a2a24', cap: '#6a2a22', front: '#7d766a', trim: '#6a2a22', tool: '#c79a62' },
    u: { jersey: '#2a3038', sleeve: '#2a3038', pants: '#5a5851', shin: '#5a5851', cap: '#1b1f25', front: '#2a3038', trim: '#1b1f25', tool: '#8a5230' }
  };
  const SKIN = ['#c98f6b', '#b97d5a', '#d09a78', '#c08560', '#a86f4e'];

  class Stage {
    constructor(el, onLost) {
      const T = this.T = root.THREE; this.el = el; const cv = this.cv = document.createElement('canvas'); cv.className = 'gp-gl';
      const gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no-webgl2');
      this.r = new T.WebGLRenderer({ canvas: cv, context: gl, antialias: true }); this.r.autoClear = true; this.r.shadowMap.enabled = false; el.appendChild(cv);
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (onLost) onLost(); });
      this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(70, 0.5, 0.06, 420); this.cam.rotation.order = 'YXZ'; this.scene.add(this.cam); this.dpr = Math.min(root.devicePixelRatio || 1, 2); this.t = 0;
      const v = (a, b) => ({ value: new T.Vector3(...(a || [0, 0, 0])), ...b });
      this.u = { uKey: v(), uLight: v(), uShade: v(), uHaze: v(), uFog: { value: 0 } };
      this.gu = { uG0: v(), uG1: v(), uDirt: v(), uAll: { value: 1 }, uBlob: { value: Array.from({ length: 20 }, () => new T.Vector4()) }, uMark: { value: new T.Vector4() }, uMarkC: v([0.96, 0.94, 0.87]) };
      this.cu = { uT: { value: 0 }, uUp: { value: 0 }, uSeat: v() };
      this.flat = this.mat(VS, FS); this.build(); this.resize();
    }
    mat(vs, fs, u, o) { const T = this.T; return new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...this.u, ...(u || {}) }, side: T.DoubleSide, ...(o || {}) }); }
    mesh(P, parent) { const m = new this.T.Mesh(P.geo ? P.geo(this.T) : P, this.flat); m.frustumCulled = false; (parent || this.scene).add(m); return m; }
    resize() { const w = Math.max(120, this.el.clientWidth), h = Math.max(160, this.el.clientHeight); if (w === this.w && h === this.h && this.pd === this.dpr) return; this.w = w; this.h = h; this.pd = this.dpr; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.liftDirty = true; this.cam.updateProjectionMatrix(); }

    // ---------- 動かないもの ----------
    build() {
      const T = this.T, hex = M.hex, N = 120;
      // 地面：遠くまで1枚。マウンドは別に盛る
      { const P = [], add = (a, b, c) => P.push(...a, ...b, ...c), rr = [0, 3, 8, 16, 30, 48, R0 + 0.4]; for (let j = 0; j < rr.length - 1; j++) for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1) / N * TAU, q = (r, t) => [Math.sin(t) * r, 0, CZ - Math.cos(t) * r]; add(q(rr[j], a), q(rr[j + 1], a), q(rr[j + 1], b)); add(q(rr[j], a), q(rr[j + 1], b), q(rr[j], b)); }
        const mh = r => 0.25 * clamp((2.74 - r) / 1.9, 0, 1); for (let j = 0; j < 3; j++) for (let i = 0; i < 28; i++) { const e = [0, 0.84, 1.8, 2.74], a = i / 28 * TAU, b = (i + 1) / 28 * TAU, q = (r, t) => [Math.sin(t) * r, mh(r) + 0.004, -18.44 - Math.cos(t) * r]; add(q(e[j], a), q(e[j + 1], a), q(e[j + 1], b)); add(q(e[j], a), q(e[j + 1], b), q(e[j], b)); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); const m = new T.Mesh(g, this.mat(GROUND_VS, GROUND_FS, this.gu)); m.frustumCulled = false; this.scene.add(m); }
      // 塁・本塁・投手板
      { const P = new M.Poly(3, 0.03), w = [0.93, 0.915, 0.86], box = (x, z, a, h, t) => { const c = Math.cos(t), s = Math.sin(t), q = (i, j, y) => [x + (i * c + j * s) * a, y, z + (-i * s + j * c) * a], k = [[-1, -1], [1, -1], [1, 1], [-1, 1]], i2 = 0.86; for (let i = 0; i < 4; i++) { const A = k[i], B = k[(i + 1) % 4]; P.quad(q(A[0], A[1], 0), q(B[0], B[1], 0), q(B[0] * i2, B[1] * i2, h), q(A[0] * i2, A[1] * i2, h), w); } P.quad(...k.map(c2 => q(c2[0] * i2, c2[1] * i2, h)), w); };
        for (const [x, z] of [[19.28, -19.53], [0, -38.8], [-19.28, -19.53]]) box(x, z, 0.19, 0.085, Math.PI / 4); P.quad([-0.305, 0.266, -18.47], [0.305, 0.266, -18.47], [0.305, 0.266, -18.33], [-0.305, 0.266, -18.33], w); P.quad([-0.215, 0.012, -0.43], [0.215, 0.012, -0.43], [0.215, 0.012, -0.21], [-0.215, 0.012, -0.21], w); P.tri([-0.215, 0.012, -0.21], [0.215, 0.012, -0.21], [0, 0.012, 0], w); this.mesh(P); }
      this.looks = {}; for (const k in LOOKS) { const g = this.looks[k] = new T.Group(); g.visible = false; this.scene.add(g); }
      this.stands = new T.Group(); this.scene.add(this.stands); this.buildStand(); this.figs(); this.hands(); this.extras();
    }
    ringQ(P, r0, y0, r1, y1, col, a0 = 0, a1 = TAU, n = 96) { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, q = (r, y, t) => [Math.sin(t) * r, y, CZ - Math.cos(t) * r]; P.quad(q(r0, y0, a), q(r0, y0, b), q(r1, y1, b), q(r1, y1, a), typeof col === 'function' ? col(i) : col); } }
    buildStand() {
      const T = this.T, pos = [], aS = [], n = 120, tier = (r0, y0, r1, y1, rows, id) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, q = (r, y, t) => [Math.sin(t) * r, y, CZ - Math.cos(t) * r], rm = (r0 + r1) / 2; const v = [[r0, y0, a, 0], [r0, y0, b, 0], [r1, y1, b, rows], [r0, y0, a, 0], [r1, y1, b, rows], [r1, y1, a, rows]]; for (const [r, y, t, s] of v) { pos.push(...q(r, y, t)); aS.push(t * rm, s, id); } } };
      tier(71, 3.5, 88, 13.5, 17, 1); tier(86.5, 17.2, 106, 31, 20, 2); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aS', new T.BufferAttribute(new Float32Array(aS), 3)); const m = new T.Mesh(g, this.mat(CROWD_VS, CROWD_FS, this.cu)); m.frustumCulled = false; this.stands.add(m);
    }
    // 球場の見た目ごとに違うもの：フェンス・空または屋根・照明・得点板
    buildLook(key) {
      const g = this.looks[key]; if (g.children.length) return; const L = LOOKS[key], h = M.hex, P = new M.Poly(41, 0.05), wall = h(L.wall), dk = wall.map(v => v * 0.7), cream = [0.86, 0.83, 0.74];
      this.ringQ(P, R0, 0, R0, 3.2, i => (i % 8 === 7 ? wall.map(v => v * 0.9) : wall)); this.ringQ(P, R0 - 0.06, 3.2, R0 - 0.06, 3.42, cream); this.ringQ(P, R0 - 0.06, 3.42, 71.2, 3.42, cream); const fac = L.dome && key === 'domeLight' ? h('#8e8b7e') : h('#2c332f'); this.ringQ(P, 88, 13.5, 88, 15.4, fac.map(v => v * 0.6)); this.ringQ(P, 86.4, 15.2, 86.4, 17.3, i => (i % 6 ? fac : fac.map(v => v * 0.86))); this.ringQ(P, 86.4, 15.2, 88, 15.2, fac.map(v => v * 0.5)); this.ringQ(P, 106, 31, 106, 36, fac.map(v => v * 0.8));
      // ファウルのポール
      for (const s of [1, -1]) { const a = s * 1.0 * 0, x = s * 68.1, z = -68.1; P.tube([[x, 0, z, 0.16, 0.16], [x, 15, z, 0.13, 0.13]], h('#c9a94a'), 6, [1, 0, 0]); }
      // 得点板（中は無地の板と、マス目の線だけ）
      { const z = CZ - 91, y0 = 17.6, y1 = 30, w = 15, q = (x, y, k = 0) => [x, y, z + k]; P.quad(q(-w, y0), q(w, y0), q(w, y1), q(-w, y1), h('#1a211e')); for (const [a, b] of [[y0 - 0.5, y0], [y1, y1 + 0.5]]) P.quad(q(-w - 0.5, a, 0.1), q(w + 0.5, a, 0.1), q(w + 0.5, b, 0.1), q(-w - 0.5, b, 0.1), h('#5a5d55')); for (const x of [-w - 0.25, w + 0.25]) P.quad(q(x - 0.25, y0, 0.1), q(x + 0.25, y0, 0.1), q(x + 0.25, y1, 0.1), q(x - 0.25, y1, 0.1), h('#5a5d55')); for (let i = 1; i < 12; i++) P.quad(q(-w + i * 2.5 - 0.04, y0 + 1, 0.12), q(-w + i * 2.5 + 0.04, y0 + 1, 0.12), q(-w + i * 2.5 + 0.04, y0 + 6.4, 0.12), q(-w + i * 2.5 - 0.04, y0 + 6.4, 0.12), h('#46504b')); for (const y of [y0 + 1, y0 + 3.7, y0 + 6.4]) P.quad(q(-w + 0.6, y - 0.04, 0.12), q(w - 0.6, y - 0.04, 0.12), q(w - 0.6, y + 0.04, 0.12), q(-w + 0.6, y + 0.04, 0.12), h('#46504b')); }
      if (L.dome) {
        const n = 48, rs = [[107, 35], [96, 45], [78, 54.5], [54, 61.5], [28, 65.5], [0.01, 67]], C = L.roof.map(c => h(c).map(v => v / 0.66)); for (let j = 0; j < rs.length - 1; j++) this.ringQ(P, rs[j][0], rs[j][1], rs[j + 1][0], rs[j + 1][1], i => M.mix(C[0], C[1], ((i + j) % 2) * 0.55 + (key === 'domeDark' ? 0 : j * 0.05)), 0, TAU, n);
        const beam = (a, r0, y0, r1, y1, w) => { const q = (r, y, t) => [Math.sin(t) * r, y - 0.5, CZ - Math.cos(t) * r]; P.quad(q(r0, y0, a - w / Math.max(r0, 6)), q(r0, y0, a + w / Math.max(r0, 6)), q(r1, y1, a + w / Math.max(r1, 6)), q(r1, y1, a - w / Math.max(r1, 6)), C[2]); }; for (let i = 0; i < 24; i++) for (let j = 0; j < 4; j++) beam(i / 24 * TAU, rs[j][0], rs[j][1], rs[j + 1][0], rs[j + 1][1], 0.42); for (let j = 1; j < 5; j++) this.ringQ(P, rs[j][0] + 0.6, rs[j][1] - 0.7, rs[j][0] - 0.6, rs[j][1] - 0.5, C[2], 0, TAU, n);
        const lamp = [1.0, 0.985, 0.93]; for (const [r, y, m] of [[84, 50.2, 30], [60, 58.6, 20]]) for (let i = 0; i < m; i++) { const a = (i + 0.5) / m * TAU, q = (dr, dt) => [Math.sin(a + dt / r) * (r + dr), y - 0.9 - dr * 0.35, CZ - Math.cos(a + dt / r) * (r + dr)]; P.quad(q(-0.9, -2.1), q(-0.9, 2.1), q(0.9, 2.1), q(0.9, -2.1), lamp.map(v => v * 1.6)); }
      } else {
        const s0 = h(L.sky[0]), s1 = h(L.sky[1]), S2 = new M.Poly(5, 0), f = (r, y, t) => [Math.sin(t) * r, y, CZ - Math.cos(t) * r]; const el = [[250, 0], [246, 40], [215, 125], [140, 205], [0.1, 250]]; for (let j = 0; j < 4; j++) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, b = (i + 1) / 24 * TAU; S2.quad(f(...el[j], a), f(...el[j], b), f(...el[j + 1], b), f(...el[j + 1], a), M.mix(s1, s0, Math.min(1, j / 2.4))); }
        const sky = new this.T.Mesh(S2.geo(this.T), this.mat(VS, `precision highp float; in vec3 vV; in vec3 vC; out vec4 o; void main(){ o=vec4(vC,1.); }`)); sky.frustumCulled = false; g.add(sky);
        const steel = h('#4b555b'), lamp = [1.0, 0.98, 0.92]; for (const a of [0.42, 1.22, 2.1, -0.42, -1.22, -2.1]) { const r = 110, b = [Math.sin(a) * r, 0, CZ - Math.cos(a) * r], up = [0, 1, 0], sd = [Math.cos(a), 0, Math.sin(a)], inn = [-Math.sin(a), -0.30, Math.cos(a)]; for (const k of [-3.4, 3.4]) P.tube([[b[0] + sd[0] * k, 24, b[2] + sd[2] * k, 0.45, 0.45], [b[0] + sd[0] * k, 60, b[2] + sd[2] * k, 0.32, 0.32]], steel, 5, [1, 0, 0]); const c = [b[0], 60, b[2]], at = (x, y, k = 0) => [c[0] + sd[0] * x + inn[0] * k, c[1] + y, c[2] + sd[2] * x + inn[2] * k]; P.quad(at(-8, -4.6), at(8, -4.6), at(8, 4.6), at(-8, 4.6), steel.map(v => v * 0.6)); for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { const x = -6.6 + i * 2.2, y = -3.3 + j * 2.2; P.quad(at(x - 0.82, y - 0.82, 0.3), at(x + 0.82, y - 0.82, 0.3), at(x + 0.82, y + 0.82, 0.3), at(x - 0.82, y + 0.82, 0.3), lamp.map(v => v * 1.9)); } }
      }
      this.mesh(P, g);
    }
    setLook(key, ground) {
      const L = LOOKS[key], h = M.hex, s = (u, a) => u.value.set(...a); this.buildLook(key); for (const k in this.looks) this.looks[k].visible = k === key; s(this.u.uKey, M.nrm(L.key)); s(this.u.uLight, L.light); s(this.u.uShade, L.shade); s(this.u.uHaze, h(L.haze)); this.u.uFog.value = L.fog;
      s(this.gu.uG0, h(L.grass[0])); s(this.gu.uG1, h(L.grass[1])); s(this.gu.uDirt, h(L.dirt)); this.gu.uAll.value = ground === 'turf' ? 1 : 0; s(this.cu.uSeat, h(L.seat)); this.look = L; this.blades.material.uniforms.uA.value.set(...h(L.grass[1])); this.night = key === 'night';
    }

    // ---------- 選手 ----------
    figs() {
      const T = this.T, F = root.MatchFigure, g = this.figG = F.bodyGeometry(T, 0.62); this.bone = new Float32Array(F.BONES * 12 * F.MAX); this.boneT = new T.DataTexture(this.bone, F.BONES * 3, F.MAX, T.RGBAFormat, T.FloatType); this.pal = new Float32Array(F.ZONES * F.MAX * 4); this.palT = new T.DataTexture(this.pal, F.ZONES, F.MAX, T.RGBAFormat, T.FloatType);
      const m = this.fig = new T.Mesh(g, this.mat(FIG_VS, FIG_FS, { uBone: { value: this.boneT }, uPal: { value: this.palT } })); m.frustumCulled = false; this.scene.add(m);
    }
    dress(list) { // 色を決める。list：[{ side, gear }]
      const F = root.MatchFigure, Z = F.Z; list.forEach((a, row) => { const p = PAL[a.side], set = (z, c, al = 1) => { const k = (row * F.ZONES + Z[z]) * 4; this.pal.set([...c, al], k); }, skin = M.hex(SKIN[(row * 3 + 1) % SKIN.length]); for (const z of ['jersey', 'sleeve', 'pants', 'shin', 'cap', 'front', 'trim', 'tool']) set(z, M.hex(p[z])); set('shoe', [0.10, 0.10, 0.11]); set('hair', [0.11, 0.09, 0.08]); set('brim', M.hex(p.cap).map(v => v * 0.8)); set('skin', skin); set('face', skin); set('flap', M.hex(p.cap), 0); if (a.gear) { set('front', M.hex('#1f3f30')); set('shin', M.hex('#1f3f30')); } if (a.side === 'u') set('front', M.hex('#1d2229')); }); this.palT.needsUpdate = true;
    }
    drawFigs(list) { // list：[{ pose, x, y, z, yaw, glove, bat, cap }]
      const F = root.MatchFigure; list.forEach((f, i) => { const c = Math.cos(f.yaw), s = Math.sin(f.yaw); F.solve(f.pose, [c, 0, s, f.x, 0, 1, 0, f.y || 0, -s, 0, c, f.z], this.bone, i * F.BONES * 12, { glove: f.glove, bat: f.bat, capScale: f.bat || f.helmet ? 1.06 : 1, mitt: f.mitt }); }); this.figG.instanceCount = list.length; this.boneT.needsUpdate = true;
    }

    // ---------- 手元 ----------
    hands() {
      const T = this.T, mk = g => { const m = new T.Mesh(g, this.flat); m.frustumCulled = false; m.matrixAutoUpdate = false; this.scene.add(m); return m; };
      this.gloves = {}; this.armL = [mk(M.arm(T, 'up')), mk(M.arm(T, 'fore'))]; this.armR = [mk(M.arm(T, 'up')), mk(M.arm(T, 'fore'))]; this.handG = { open: M.hand(T, 0.22, 1), ball: M.hand(T, [0.62, 0.62, 0.64, 0.80, 1], 0.7), fist: M.hand(T, 1.5, 0.3) }; this.hand = mk(this.handG.open); this.mk = mk; this.leg = [mk(M.leg(T, 'thigh')), mk(M.leg(T, 'shin'))]; this.shoe = mk(M.leg(T, 'shoe')); this.showLeg(false);
      const bg = new T.IcosahedronGeometry(1, 3); bg.deleteAttribute('uv'); this.ball = new T.Mesh(bg, this.mat(BALL_VS, BALL_FS)); this.ball.frustumCulled = false; this.ball.rotation.set(0.5, 0.3, 0.2); this.scene.add(this.ball);
      // 球のふち（背景と混ざらないように）
      this.rim = new T.Mesh(bg, new T.RawShaderMaterial({ glslVersion: T.GLSL3, side: T.BackSide, vertexShader: 'precision highp float; in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; out vec4 o; void main(){ o=vec4(.09,.10,.10,1.); }' })); this.rim.frustumCulled = false; this.scene.add(this.rim);
    }
    setGlove(color) { for (const k in this.gloves) this.gloves[k].visible = false; const m = this.gloves[color] || (this.gloves[color] = this.mk(M.glove(this.T, color))); this.glove = m; m.visible = true; }
    // 行列：位置と、手のひらの向き（pocket）・指先の向き（finger）から
    basis(p, pocket, finger, out) { const z = M.nrm(pocket).map(v => -v), f = M.sub(finger, z.map(v => v * (finger[0] * z[0] + finger[1] * z[1] + finger[2] * z[2]))), y = M.nrm(f), x = M.crs(y, z); out.set(x[0], y[0], z[0], p[0], x[1], y[1], z[1], p[1], x[2], y[2], z[2], p[2], 0, 0, 0, 1); return out; }
    showLeg(v) { for (const m of [...this.leg, this.shoe]) m.visible = v; }
    // 踏む足：腰 H から足首 A まで。dir はつま先の向き
    step(H, A, dir) { this.showLeg(true); this.limb(this.leg, H, A, [dir[0], 0.12, dir[2]], this.eyeM || (this.eyeM = new this.T.Matrix4()), 0.44, 0.43); this.basis(A, [-dir[0], -dir[1], -dir[2]], [0, 1, 0], this.shoe.matrix); }
    limb(ms, S, W, pole, mw, l1 = 0.29, l2 = 0.27) { // 肩 S から手首 W まで（目から見た座標）。ひじは pole の側へ
      const T = this.T; let d = M.sub(W, S), L = M.len(d), a, h; if (L >= (l1 + l2) * 0.995) { a = L * l1 / (l1 + l2); h = 0; } else { a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); } const u = M.nrm(d); let p = M.sub(pole, u.map(v => v * (pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2]))); p = M.nrm(p); const E = M.add(M.add(S, u, a), p, h);
      const put = (m, A, B, up) => { const y = M.sub(B, A), l = M.len(y), yn = M.nrm(y); let z = M.sub(up, yn.map(v => v * (up[0] * yn[0] + up[1] * yn[1] + up[2] * yn[2]))); z = M.nrm(z); const x = M.crs(yn, z); m.matrix.set(x[0], yn[0] * l, z[0], A[0], x[1], yn[1] * l, z[1], A[1], x[2], yn[2] * l, z[2], A[2], 0, 0, 0, 1).premultiply(mw); }; put(ms[0], S, E, p); put(ms[1], E, W, p); return E;
    }

    // ---------- 足もとの芝・飛び散る物・球の跡 ----------
    extras() {
      const T = this.T, R = M.rng(77), n = 9000, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 0, 1, 0]), 3)); const a = new Float32Array(n * 4), b = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a.set([(R() - 0.5), (R() - 0.5), R() * TAU, R()], i * 4); b.set([(R() - 0.5) * 0.9, R()], i * 2); } g.setAttribute('aI', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('aJ', new T.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
      // 目の近くだけに芝を立てる。見ている場所に合わせて、同じ芝を敷き直す
      this.blades = new T.Mesh(g, this.mat(`precision highp float; in vec3 position; in vec4 aI; in vec2 aJ; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform vec3 uA; uniform float uH, uAll; out vec3 vV; out vec3 vC;
float soil(vec2 p){ vec2 a=abs(p); float d=min(min(length(p-vec2(0.,38.8)),length(p)),min(length(p-vec2(19.4)),length(p-vec2(-19.4,19.4)))), m=length(p-vec2(0.,18.44)); return min(min(d-3.96,m-2.74),uAll>.5?9.:m-28.96); }
void main(){ float W=3.2; vec2 c=cameraPosition.xz, q=aI.xy*W; q=c+mod(q-c+W*.5,W)-W*.5; float d=length(q-c); float k=(1. - smoothstep(1.1, 1.6,d))*uH*smoothstep(.02,.14,soil(vec2(q.x,-q.y))); float h=(.018+.018*aI.w)*k; vec2 s=vec2(cos(aI.z),sin(aI.z))*(.0045+.0035*aJ.y)*step(.05,k); vec3 p=vec3(q.x+s.x*position.x+aJ.x*h*.7*position.y,h*position.y,q.y+s.y*position.x+aJ.y*h*.4*position.y); vC=uA*(.72+.42*position.y)*(.82+.36*aI.w); vec4 v=viewMatrix*vec4(p,1.); vV=v.xyz; gl_Position=projectionMatrix*v; }`, `precision highp float; in vec3 vV; in vec3 vC; out vec4 o; ${LIGHT} void main(){ o=vec4(lit(vC,vec3(0.,1.,0.)),1.); }`, { uA: { value: new T.Vector3() }, uH: { value: 1 }, uAll: this.gu.uAll })); this.blades.frustumCulled = false; this.blades.visible = false; this.scene.add(this.blades);
      // 粒
      const pn = this.pn = 90, pg = new T.InstancedBufferGeometry(), tet = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]], pp = []; for (const f of [[0, 1, 2], [0, 3, 1], [0, 2, 3], [1, 3, 2]]) for (const i of f) pp.push(...tet[i]); pg.setAttribute('position', new T.BufferAttribute(new Float32Array(pp), 3)); this.pA = new T.InstancedBufferAttribute(new Float32Array(pn * 4), 4); this.pC = new T.InstancedBufferAttribute(new Float32Array(pn * 3), 3); this.pA.usage = this.pC.usage = T.DynamicDrawUsage; pg.setAttribute('aP', this.pA); pg.setAttribute('aC', this.pC); pg.instanceCount = pn; this.parts = Array.from({ length: pn }, () => ({ l: 0, p: [0, 0, 0], v: [0, 0, 0], s: 0 })); this.pi = 0;
      this.bits = new T.Mesh(pg, this.mat(`precision highp float; in vec3 position; in vec4 aP; in vec3 aC; uniform mat4 viewMatrix, projectionMatrix; out vec3 vV; out vec3 vC; void main(){ float a=aP.x*31.+aP.y*23.; float c=cos(a),s=sin(a); vec3 q=position; q.xy=mat2(c,s,-s,c)*q.xy; q.yz=mat2(c,-s,s,c)*q.yz; vec4 c4=viewMatrix*vec4(aP.xyz,1.); vec4 p=viewMatrix*vec4(aP.xyz+q*aP.w*smoothstep(.35,.95,-c4.z),1.); vV=p.xyz; vC=aC; gl_Position=projectionMatrix*p; }`, FS)); this.bits.frustumCulled = false; this.scene.add(this.bits);
      // 球の跡：細い帯
      const tn = this.tn = 46, tg = new T.BufferGeometry(); this.tP = new T.BufferAttribute(new Float32Array(tn * 6 * 3), 3); this.tP.usage = T.DynamicDrawUsage; tg.setAttribute('position', this.tP); this.trail = new T.Mesh(tg, new T.RawShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, vertexShader: 'precision highp float; in vec3 position; uniform mat4 viewMatrix, projectionMatrix; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; out vec4 o; void main(){ o=vec4(.93,.90,.82,1.); }' })); this.trail.frustumCulled = false; this.scene.add(this.trail); this.tq = [];
    }
    burst(p, n, dir, col, sp = 1) { const C = M.hex(col), R = Math.random; for (let i = 0; i < n; i++) { const q = this.parts[this.pi], k = this.pi; this.pi = (this.pi + 1) % this.pn; q.l = 0.55 + R() * 0.5; q.p = [p[0] + (R() - 0.5) * 0.35, 0.02 + R() * 0.05, p[2] + (R() - 0.5) * 0.35]; q.v = [dir[0] * (0.5 + R()) * sp + (R() - 0.5) * 1.5, 0.7 + R() * 2.0 * sp, dir[2] * (0.5 + R()) * sp + (R() - 0.5) * 1.5]; q.s = 0.005 + R() * 0.010; const j = 0.75 + R() * 0.45; this.pC.setXYZ(k, C[0] * j, C[1] * j, C[2] * j); } this.pC.needsUpdate = true; }
    // 球の跡を描く。w：太さ
    drawTrail(on, p, w, long = 0.5) {
      if (!on) { this.tq.length = 0; this.trail.visible = false; return; } this.tq.unshift(p.slice()); const lim = Math.round(this.tn * long) + 1; if (this.tq.length > lim) this.tq.length = lim; const q = this.tq, c = this.cam.position, A = this.tP.array; A.fill(0); if (q.length < 3) { this.trail.visible = false; return; }
      const side = i => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], d = M.sub(a, b), v = [q[i][0] - c.x, q[i][1] - c.y, q[i][2] - c.z], s = M.crs(d, v), l = M.len(s); return l < 1e-7 ? [0, 0, 0] : s.map(k => k / l * w * (1 - i / (q.length - 1)) * 0.8); }; let o = 0; for (let i = 0; i < q.length - 1; i++) { const s = side(i), t = side(i + 1), a = M.add(q[i], s), b = M.sub(q[i], s), e = M.add(q[i + 1], t), f = M.sub(q[i + 1], t); for (const v of [a, b, f, a, f, e]) { A[o++] = v[0]; A[o++] = v[1]; A[o++] = v[2]; } } for (; o < A.length; o += 3) { A[o] = q[0][0]; A[o + 1] = q[0][1]; A[o + 2] = q[0][2]; } this.tP.needsUpdate = true; this.trail.visible = true;
    }
    putBall(p, on, minPx, k = 1) { // 球。画面の上で小さくなりすぎないようにする
      this.ball.visible = this.rim.visible = on; if (!on) return; const c = this.cam, d = Math.hypot(p[0] - c.position.x, p[1] - c.position.y, p[2] - c.position.z), pxm = this.h / (2 * Math.tan(c.fov * Math.PI / 360) * Math.max(d, 0.1)), r = Math.max(0.0375 * k, (minPx || 0) / pxm); this.ball.position.set(...p); this.ball.scale.setScalar(r); this.rim.position.set(...p); this.rim.scale.setScalar(r + Math.max(0.0012 * k, 1.1 / pxm)); this.ballR = r; return r;
    }
    shadows(list) { const B = this.gu.uBlob.value; for (let i = 0; i < 20; i++) { const s = list[i]; if (s) B[i].set(...s); else B[i].set(0, 0, 1, 0); } }
    mark(x, z, r, a) { this.gu.uMark.value.set(x, z, r, a); }
    project(p) { const v = this.pv || (this.pv = new this.T.Vector3()); v.set(...p).applyMatrix4(this.cam.matrixWorldInverse); const z = -v.z; v.applyMatrix4(this.cam.projectionMatrix); return [(v.x * 0.5 + 0.5) * this.w, (0.5 - v.y * 0.5) * this.h, z]; }
    // 画面の点 (px, py) の、目から d メートル先の場所
    unproject(x, y, d) { const v = new this.T.Vector3(x / this.w * 2 - 1, 1 - y / this.h * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize(); return [this.cam.position.x + v.x * d, this.cam.position.y + v.y * d, this.cam.position.z + v.z * d]; }
    toWorld(v) { const q = this.qv || (this.qv = new this.T.Vector3()); q.set(...v).applyMatrix4(this.cam.matrixWorld); return [q.x, q.y, q.z]; }
    dirWorld(v) { const q = this.qv || (this.qv = new this.T.Vector3()); q.set(...v).applyQuaternion(this.cam.quaternion); return [q.x, q.y, q.z]; }
    setCam(pos, look, roll, fov) { const c = this.cam; c.position.set(...pos); const d = M.nrm(M.sub(look, pos)); c.rotation.set(Math.asin(clamp(d[1], -0.999, 0.999)), Math.atan2(-d[0], -d[2]), roll); if (Math.abs(c.fov - fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(true); }
    // 下に札が出ているあいだ、映像を上へずらす（見せたい所が札に隠れないように）。px：ずらす量
    raise(dt) { const g = this.liftTo || 0, a = this.lift || 0, v = Math.abs(g - a) < 0.5 ? g : a + (g - a) * (1 - Math.exp(-dt * 7)); if (v === a && !this.liftDirty) return; this.lift = v; this.liftDirty = false; if (v) this.cam.setViewOffset(this.w, this.h, 0, v, this.w, this.h); else this.cam.clearViewOffset(); }
    render(dt) {
      this.t += dt; this.cu.uT.value = this.t; const A = this.pA; let any = false; this.parts.forEach((q, i) => { if (q.l > 0) { any = true; q.l -= dt; q.v[1] -= 7.5 * dt; q.p = M.add(q.p, q.v, dt); if (q.p[1] < 0.006) { q.p[1] = 0.006; q.v = [q.v[0] * 0.4, 0, q.v[2] * 0.4]; } } A.setXYZW(i, q.p[0], q.p[1], q.p[2], q.l > 0 ? q.s * Math.min(1, q.l * 4) : 0); }); A.needsUpdate = true; this.bits.visible = any;
      this.blades.visible = this.cam.position.y < 1.15; this.blades.material.uniforms.uH.value = clamp((1.15 - this.cam.position.y) / 0.3, 0, 1); this.r.render(this.scene, this.cam);
    }
    dispose() { this.r.dispose(); const x = this.r.getContext().getExtension('WEBGL_lose_context'); if (x) x.loseContext(); this.cv.remove(); }
  }
  root.GreatPlayStage = { Stage, LOOKS, supported() { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return false; const e = g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); return true; } catch (e) { return false; } } };
})(window);
