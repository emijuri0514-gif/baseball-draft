// カメラの近くに映る選手（投手・打者・捕手・球審）を、細かい体と服で描く。能力値ガチャの最初の映像と、試合の寄りの画面で使う
// ・形は data/gacha-hero.json（体・ユニホーム・ヘルメット・グラブなどを部品ごとに計算して、点を減らしたもの）
// ・骨と姿勢は試合の立体表示（js/match-figure.js）と同じ。手だけ、バットを握る向きに合わせる骨を足している
// ・自分の体に落ちる影、布のしわ、背番号、ヘルメットの光沢は、ここの描き方で付ける
(function (root) {
  'use strict';
  const BONES = 18, ZONES = 18;
  const Z = { jersey: 0, under: 1, hand: 2, pants: 3, sock: 4, shoe: 5, cap: 6, belt: 7, hair: 8, mitt: 9, brim: 11, skin: 12, flap: 13, chest: 14, bat: 15, shin: 16, mask: 17 };
  const FLIP = { 3: 5, 4: 6, 7: 9, 8: 10, 11: 12, 16: 17 };
  let data = null, wait = null;

  // ---------- 形のデータを読む ----------
  function unpack(j) {
    const b = Uint8Array.from(atob(j.data), c => c.charCodeAt(0)); let o = 0; const P = [], N = [], B = [], I = [], uz = v => (v & 1 ? -(v + 1) / 2 : v / 2), pl = n => { const a = new Uint16Array(n); for (let i = 0; i < n; i++) a[i] = b[o + i] | (b[o + n + i] << 8); o += n * 2; return a; };
    for (const [, n, m, z, side] of j.parts) {
      const X = [0, 1, 2].map(() => { const a = pl(n), r = new Float32Array(n); let s = 0; for (let i = 0; i < n; i++) { s += uz(a[i]); r[i] = s / 8192; } return r; }), by = () => { const r = new Uint8Array(n); let s = 0; for (let i = 0; i < n; i++) { s = (s + b[o + i]) & 255; r[i] = s; } o += n; return r; };
      const u = by(), v = by(), ao = by(), bb = pl(n), w = b.subarray(o, o + n); o += n; const k = pl(m * 3), F = new Uint32Array(m * 3); let hi = -1; for (let i = 0; i < m * 3; i++) { const q = hi + 1 - k[i]; F[i] = q; if (q > hi) hi = q; }
      for (const s of side ? [1, -1] : [1]) {
        const base = P.length / 3; for (let i = 0; i < n; i++) {
          let x = u[i] / 255 * 2 - 1, y = v[i] / 255 * 2 - 1; const c = 1 - Math.abs(x) - Math.abs(y); if (c < 0) { const t = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(t)) * (y >= 0 ? 1 : -1); } const l = Math.hypot(x, y, c) || 1; const b1 = bb[i] >> 5, b2 = bb[i] & 31;
          P.push(X[0][i] * s, X[1][i], X[2][i]); N.push(x / l * s, y / l, c / l, ao[i] / 255); B.push(s < 0 ? FLIP[b1] || b1 : b1, s < 0 ? FLIP[b2] || b2 : b2, w[i] / 255, z);
        }
        for (let i = 0; i < F.length; i += 3) if (s > 0) I.push(base + F[i], base + F[i + 1], base + F[i + 2]); else I.push(base + F[i], base + F[i + 2], base + F[i + 1]);
      }
    }
    // バット（木を削った形。先は少しへこむ）
    const S = 22, R = [[0, 0.0001], [0.0005, 0.017], [0.006, 0.0228], [0.013, 0.0235], [0.020, 0.0205], [0.030, 0.0142], [0.05, 0.0126], [0.16, 0.0124], [0.28, 0.0134], [0.38, 0.0160], [0.48, 0.0212], [0.57, 0.0272], [0.66, 0.0316], [0.75, 0.0334], [0.81, 0.0333], [0.842, 0.0318], [0.857, 0.0282], [0.864, 0.0222], [0.8645, 0.0165], [0.856, 0.0110], [0.853, 0.0001]], b0 = P.length / 3;
    R.forEach(([y, r], i) => { const p = R[Math.max(0, i - 1)], q = R[Math.min(R.length - 1, i + 1)], t = [q[1] - p[1], q[0] - p[0]], l = Math.hypot(...t) || 1, nx = t[1] / l, ny = -t[0] / l; for (let k = 0; k <= S; k++) { const a = k / S * Math.PI * 2; P.push(Math.cos(a) * r, y, Math.sin(a) * r); N.push(Math.cos(a) * nx, ny, Math.sin(a) * nx, i > 17 ? 0.45 : 1); B.push(14, 14, 0, Z.bat); } });
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < S; k++) { const a = b0 + i * (S + 1) + k, c = a + S + 1; I.push(a, c, a + 1, a + 1, c, c + 1); }
    return { P: new Float32Array(P), N: new Float32Array(N), B: new Float32Array(B), I: P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I) };
  }
  const load = url => wait || (wait = fetch(url).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(j => { data = unpack(j); return true; }).catch(() => { wait = null; return false; }));

  // ---------- 色 ----------
  // 主役のチーム（白と赤）、相手（灰と紺）、球審
  const KIT = {
    H: { jersey: '#dcd9d1', under: '#8f1b15', glove: '#a02018', pants: '#dcd9d1', sock: '#8f1b15', shoe: '#1a1b1e', cap: '#a81f18', belt: '#8f1d16', chest: '#9c1f18', shin: '#9c1f18', mask: '#2a2c31', mitt: '#8a5226', ink: '#a81f18', ink2: '#2a0d0b', word: 'DREAMTEAM' },
    V: { jersey: '#959ca5', under: '#16294f', glove: '#d8d6cf', pants: '#959ca5', sock: '#16294f', shoe: '#17181c', cap: '#172b55', belt: '#132243', chest: '#172b55', shin: '#172b55', mask: '#22252c', mitt: '#6e3c1c', ink: '#172b55', ink2: '#f1efe9', word: 'RIVALS' },
    U: { jersey: '#33415a', under: '#33415a', glove: '#c99772', pants: '#4c5058', sock: '#1a1c20', shoe: '#101114', cap: '#171a20', belt: '#0f1013', chest: '#33415a', shin: '#4c5058', mask: '#17191d', mitt: '#000000' }
  };
  // 試合：球団の色から作る。背番号と文字は入れない（実在の選手の番号を間違えないように）。明るい色の球団は、帽子と袖を濃い色にする
  function teamKit(color, home) {
    const c = root.MatchStadium.lin(color), hex = v => '#' + v.map(q => Math.round(Math.max(0, Math.min(1, Math.pow(q, 1 / 2.2))) * 255).toString(16).padStart(2, '0')).join(''), light = c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1 > 0.45, dark = '#1b2430', main = light ? dark : hex(c.map(v => v * 0.80)), sub = light ? dark : hex(c.map(v => v * 0.62));
    return { jersey: home ? '#cdcac2' : '#868d97', under: sub, glove: light ? color : home ? main : '#d8d6cf', pants: home ? '#cdcac2' : '#868d97', sock: sub, shoe: '#1a1b1e', cap: main, belt: sub, chest: main, shin: main, mask: '#24272d', mitt: home ? '#8a5226' : '#6e3c1c', line: color };
  }
  function numbers(T, list) { // 背番号と胸の文字。1つの絵に、4人分をまとめる
    const c = document.createElement('canvas'); c.width = list.length ? 1024 : 4; c.height = 512 * list.length || 4; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    list.forEach(({ kit, no }, r) => {
      const k = KIT[kit], y = r * 512; x.save(); x.beginPath(); x.rect(0, y, 1024, 512); x.clip(); x.fillStyle = k.ink; x.strokeStyle = k.ink2; x.lineWidth = 10; x.font = '800 100px "Arial Narrow", Oswald, Arial, sans-serif'; if (k.word) { x.save(); x.translate(256, y + 58); x.fillStyle = k.ink; x.fillText(kit === 'H' ? 'DREAM' : 'RIVAL', 0, 0, 330); x.restore(); }
      x.save(); x.translate(256, y + 296); x.scale(1.12, 1); x.font = '900 372px "Arial Black", "Helvetica Neue", Arial, sans-serif'; x.lineWidth = 16; x.strokeText(no, 0, 10, 400); x.fillText(no, 0, 10, 400); x.restore();
      x.save(); x.translate(768, y + 190); x.rotate(-0.09); x.font = 'italic 900 112px Georgia, "Times New Roman", serif'; x.lineWidth = 9; x.strokeText(k.word, 0, 0, 470); x.fillText(k.word, 0, 0, 470); x.restore(); x.font = '900 120px "Arial Black", "Helvetica Neue", Arial, sans-serif'; x.lineWidth = 7; x.strokeText(no, 890, y + 370); x.fillText(no, 890, y + 370); x.restore();
    });
    const t = new T.CanvasTexture(c); t.flipY = false; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; return t;
  }

  // ---------- 描く ----------
  class Hero {
    // o：{ rows（同時に描く人数）, cols・tile（体の影の絵の、並べ方と1人分の大きさ）, plain（背番号と文字なし）, fade（うすくして出し入れする） }
    constructor(park, o = {}) {
      const T = this.T = park.T, C = root.MatchStadium.COMMON, ROWS = this.max = o.rows || 4, COLS = o.cols || 2, TILE = o.tile || 1024, LINES = Math.ceil(ROWS / COLS), each = f => Array.from({ length: ROWS }, f); this.park = park; this.plain = !!o.plain; const g = this.g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(data.P, 3)); g.setAttribute('aN', new T.BufferAttribute(data.N, 4)); g.setAttribute('aB', new T.BufferAttribute(data.B, 4)); g.setIndex(new T.BufferAttribute(data.I, 1)); g.setAttribute('aF', new T.InstancedBufferAttribute(new Float32Array(each((_, i) => i)), 1)); g.instanceCount = 0;
      this.bone = new Float32Array(BONES * 3 * ROWS * 4); this.boneT = new T.DataTexture(this.bone, BONES * 3, ROWS, T.RGBAFormat, T.FloatType); this.pal = new Float32Array(ZONES * ROWS * 4); this.palT = new T.DataTexture(this.pal, ZONES, ROWS, T.RGBAFormat, T.FloatType); this.info = each(() => new T.Vector4()); this.mats = each(() => new T.Matrix4()); this.key = each(() => new T.Vector4(0, 1, 0, 0));
      this.rt = new T.WebGLRenderTarget(TILE * COLS, TILE * LINES, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.rt.depthTexture = new T.DepthTexture(TILE * COLS, TILE * LINES, T.UnsignedIntType); this.num = numbers(T, o.plain ? [] : [{ kit: 'H', no: '9' }, { kit: 'H', no: '18' }, { kit: 'V', no: '18' }, { kit: 'V', no: '5' }]);
      const u = this.u = { ...park.U, uHB: { value: this.boneT }, uHP: { value: this.palT }, uHI: { value: this.info }, uHM: { value: this.mats }, uHK: { value: this.key }, uHS: { value: this.rt.depthTexture }, uNo: { value: this.num }, uWet: { value: 0 } };
      const vs = depth => `precision highp float; precision highp int; precision highp sampler2D; in vec3 position; in vec4 aN; in vec4 aB; in float aF; uniform mat4 projectionMatrix, viewMatrix; uniform sampler2D uHB, uHP; uniform vec4 uHI[${ROWS}]; uniform mat4 uHM[${ROWS}];
mat3x4 bone(int b, int f){ return mat3x4(texelFetch(uHB,ivec2(b*3,f),0),texelFetch(uHB,ivec2(b*3+1,f),0),texelFetch(uHB,ivec2(b*3+2,f),0)); }
${depth ? '' : 'out vec3 vP; out vec3 vN; out vec4 vC; out vec3 vB; out vec4 vS; flat out vec4 vI; flat out int vF; flat out float vZ; flat out vec4 vL;'}
void main(){ int f=int(aF+.5), z=int(aB.w+.5); mat3x4 m=bone(int(aB.x+.5),f)*(1.-aB.z)+bone(int(aB.y+.5),f)*aB.z; vec4 c=texelFetch(uHP,ivec2(z,f),0); bool hide=c.a<.5||(z==13&&uHI[f].x*position.x<=0.); vec3 w=vec4(position,1.)*m;
${depth ? `vec4 s=uHM[f]*vec4(w,1.); vec2 t=vec2(float(f%${COLS}),float(f/${COLS})); gl_Position=hide?vec4(2.,2.,2.,1.):vec4((s.xy*.5+.5+t)/vec2(${COLS}.,${LINES}.)*2.-1.,s.z,1.);` : 'vP=w; vL=texelFetch(uHP,ivec2(10,f),0); vN=vec4(aN.xyz,0.)*m; vC=vec4(c.rgb,aN.w); vB=position; vI=uHI[f]; vF=f; vZ=aB.w; vS=uHM[f]*vec4(w,1.); vS.w=(aB.x>2.5&&aB.x<6.5?1.-aB.z:0.)+(aB.y>2.5&&aB.y<6.5?aB.z:0.); gl_Position=hide?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);'} }`;
      const fs = C + `in vec3 vP; in vec3 vN; in vec4 vC; in vec3 vB; in vec4 vS; flat in vec4 vI; flat in int vF; flat in float vZ; flat in vec4 vL; out vec4 o; uniform sampler2D uHS, uNo; uniform vec4 uHK[${ROWS}]; uniform vec4 uHI[${ROWS}];
float n3(vec3 p){ return mix(noise(p.xy+floor(p.z)*17.3),noise(p.xy+floor(p.z+1.)*17.3),smoothstep(0.,1.,fract(p.z))); }
float fold(vec3 p){ float a=1.-abs(2.*n3(p)-1.), b=1.-abs(2.*n3(p*2.1+9.)-1.); return a*a*.72+b*b*.28; }
// 体に落ちる影：ひとりずつの、光から見た奥行き
float self(vec3 n, vec3 l){ vec2 t=vec2(float(vF%${COLS}),float(vF/${COLS})); vec3 s=vS.xyz*.5+.5; float b=.0007+.0022*(1.-max(dot(n,l),0.)); vec2 q=(s.xy+t)*float(${TILE})-.5; vec2 i=floor(q), f=q-i; float k=0.; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ float w=(x==-1?1.-f.x:x==2?f.x:1.)*(y==-1?1.-f.y:y==2?f.y:1.); k+=w*step(s.z-b,texelFetch(uHS,ivec2(i)+ivec2(x,y),0).r); } return k/9.; }
float shadeF(vec3 p){ if(uShadowOn<.5) return 1.; vec4 q=uShadowM*vec4(p+vec3(0.,.15,0.),1.); vec3 s=q.xyz/q.w*.5+.5; vec2 g=s.xy*2048.-.5, i=floor(g), f=g-i; float k=0.; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++) k+=(x==-1?1.-f.x:x==2?f.x:1.)*(y==-1?1.-f.y:y==2?f.y:1.)*step(s.z-.0008,texelFetch(uShadow,ivec2(i)+ivec2(x,y),0).r); return k/9.; }
vec3 env(vec3 r){ vec3 c=mix(uGnd*1.1,uSky*1.25,smoothstep(-.25,.35,r.y)); c=mix(c,c*.35,(1. - smoothstep(.0, .02,abs(r.y-.03)-.06))); return c; }
void main(){ int z=int(vZ+.5); vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 v=normalize(uCam-vP), a=vC.rgb; float ao=vC.a, px=max(length(fwidth(vB)),1e-5), rough=1., spec=0., sheen=0., wrap=.0, fine=1.-smoothstep(.0012,.006,px);
 vec3 B=vB; bool cloth=z==0||z==3||z==1||z==4;
 if(z==0){ // 上着：前立て・ボタン・袖口の線・背番号・胸の文字
  if(B.y>1.115&&abs(B.x)<.155&&B.y<1.45){ vec2 uv=B.z<0.?vec2(.25-B.x/.60,(1.452-B.y)/.345*.5):vec2(.75+B.x/.66,(1.455-B.y)/.36*.5); uv.y=uv.y*.5+vI.y*.25; if(vI.y>-.5&&abs(uv.x-(B.z<0.?.25:.75))<.245){ vec4 t=texture(uNo,uv); a=mix(a,pow(t.rgb,vec3(2.2)),t.a*step(fract(uv.y*4.-.004),.985)); } }
  if(B.z>.03&&B.y<1.47){ float l=abs(B.x-.0165); a*=1.-.45*smoothstep(.0011+px,.0004,l)*fine; float by=fract((B.y-1.05)/.078)-.5; float d=length(vec2(B.x,by*.078)); a=mix(a,vec3(.80,.79,.75)*.8,(1. - smoothstep(.0050, .0062,d))); a*=1.-.5*(1. - smoothstep(.0, .0016,abs(d-.0062)))*fine; }
  if(vL.a>.5){ float q=max(px*.6,.0006); a=mix(a,vL.rgb,smoothstep(.0125+q,.0125-q,abs(B.y-1.2015))*step(.6,vS.w)); a=mix(a,vL.rgb,smoothstep(.0045+q,.0045-q,abs(B.x-.0165))*step(.03,B.z)*step(B.y,1.47)); } // 試合：袖口と前立てに、球団の色の線
  sheen=.10; }
 if(z==3&&vL.a>.5){ float q=max(px*.6,.0006); a=mix(a,vL.rgb,smoothstep(.0105+q,.0105-q,abs(B.z+.004))*step(.12,abs(B.x))); }
 if(z==3){ float l=abs(B.x); a*=1.-.22*smoothstep(.0016+px,.0004,abs(B.z+.004))*step(.12,l)*fine; if(B.y<.99&&B.y>.955&&fract(atan(B.x,B.z)*1.6)<.02) a*=.8; if(B.z<-.05&&abs(B.y-.895)<.0011+px*.4&&abs(l-.082)<.052) a*=.62; sheen=.10; }
 vec3 g=n; if(cloth){ // 布の細かいしわと織り目
  float k=z==0||z==3?1.:.35; vec3 q=B*vec3(15.,30.,15.)+vec3(B.y*13.*sign(B.x),B.x*14.,B.y*7.); vec4 h=vec4(fold(q),fold(q+vec3(.16,0.,0.)),fold(q+vec3(0.,.16,0.)),fold(q+vec3(0.,0.,.16))); vec3 w=(h.x-h.yzw)*vec3(15.,30.,15.)/30.; g=normalize(n-(w-n*dot(w,n))*1.05*k); ao*=mix(1.,.80+.24*h.x,k); }
 if(z==12){ // 肌・目・眉・口
  vec3 lip=vec3(.40,.17,.13); float ex=abs(abs(B.x)-.031); a=mix(a,a*vec3(1.10,.80,.72),(1. - smoothstep(.0, .05,length(vec2(abs(B.x)-.045,B.y-1.618))))*.35*step(.0,B.z)); if(B.z>.05){ float ey=length(vec2(ex*.62,(B.y-1.6545)*1.7)); a=mix(a,vec3(.60,.57,.53),(1. - smoothstep(.0090, .0104,ey))); a=mix(a,vec3(.018,.012,.010),(1. - smoothstep(.0044, .0052,length(vec2(ex,B.y-1.6550))))); a=mix(a,vec3(.03,.02,.016),(1. - smoothstep(.0012, .0024,abs(B.y-1.6605+ex*ex*9.)))*step(ex,.0165)); a=mix(a,vec3(.035,.024,.018),(1. - smoothstep(.0030, .0050,abs(B.y-1.6735+ex*ex*5.-.0)))*step(ex,.0205)*.85); a=mix(a,lip,(1. - smoothstep(.0030, .0055,abs(B.y-1.5905)))*(1. - smoothstep(.020, .026,abs(B.x)))*.55); a*=1.-.5*(1. - smoothstep(.0004, .0012,abs(B.y-1.5912)))*step(abs(B.x),.024); } wrap=.25; rough=.55; spec=.05; }
 if(z==8){ rough=.5; spec=.10; }
 if(z==2){ if(vI.z>.5){ float k=(1. - smoothstep(.002, .004,abs(B.y-.862)-.010)); a=mix(a,a*.42,k); a*=.82+.3*noise(B.yz*160.); rough=.6; spec=.06; } else { wrap=.25; rough=.55; spec=.05; } }
 if(z==5){ float s=(1. - smoothstep(.019, .022,B.y)); a=mix(a,vec3(.030),s); float w=(1. - smoothstep(.0015, .0035,abs(abs(B.x)>.1?B.y-.050-.35*(B.z-.02):B.y-.050-.35*(B.z-.02)))); a=mix(a,vec3(.80,.79,.76),w*step(-.03,B.z)*step(B.z,.055)); if(B.y>.055&&B.z>-.01&&B.z<.085) a=mix(a,vec3(.75),step(.6,fract(B.z*52.))*(1. - smoothstep(.024, .030,abs(abs(B.x)-.1)))*.8); a=mix(a,vec3(.33,.20,.11),(1. - smoothstep(.005, .05,B.y))*.45*noise(B.xz*70.)); rough=.38; spec=.10; }
 if(z==4){ a*=.90+.10*sin(B.x*900.)*fine; }
 if(z==6||z==13||z==11){ rough=.10; spec=1.; if(vI.x==0.){ rough=.9; spec=.03; float s=abs(fract(atan(B.x,B.z)*3./3.14159)-.5)*2.; a*=1.-.35*smoothstep(.965,.99,s)*fine*step(float(z),6.5); a*=.92+.10*noise(B.xy*900.)*fine; if(z==11) a*=1.-.18*step(.75,fract(length(B.xz*vec2(1.,.8)-vec2(0.,.08))*150.))*fine; } if(z==6&&B.z>.075&&vI.y>-.5){ vec2 q=vec2(B.x/.052,(B.y-1.725)/.052); vec4 t=texture(uNo,vec2(.75,.0)+vec2(0.)); float r=length(q); float m=(1. - smoothstep(.46, .50,abs(r-.42)*2.6+.2))*step(q.y*.5+q.x*.9,.55); a=mix(a,vec3(.88,.87,.83),m*step(r,.62)); } }
 if(z==7){ rough=.35; spec=.12; if(B.z>.12&&abs(B.x)<.024){ a=vec3(.42,.42,.44); spec=.9; rough=.2; } }
 if(z==9){ float c=noise(B.yz*70.)*.5+noise(B.yz*190.+7.)*.5; a*=.72+.5*c; a*=1.-.5*(1. - smoothstep(.03, .10,abs(fract((B.y+B.z*.4)*38.)-.5)))*(1. - smoothstep(.178, .185,B.x))*fine; if(B.x>.13&&B.x<.200&&length(vec2((B.y-.775)/.062,(B.z-.034)/.056))<1.) a*=.62; rough=.42; spec=.10; }
 if(z==14||z==16){ rough=.30; spec=.20; a*=.9+.15*noise(B.xy*120.); }
 if(z==17){ rough=.3; spec=.5; }
 if(z==15){ float gr=noise(vec2(atan(B.x,B.z)*3.,B.y*5.)*vec2(4.,1.5)); a*=.74+.45*gr; a*=1.-.18*step(.72,noise(vec2(atan(B.x,B.z)*16.,B.y*7.))); a=mix(a,vec3(.12,.05,.025),(1. - smoothstep(.0, .012,abs(B.y-.03)-.0))*0.); if(B.y<.29) a=mix(a,vec3(.055,.045,.040),(1. - smoothstep(.285, .29,B.y))*.86); if(abs(B.y-.60)<.022&&B.z>.018) a=mix(a,vec3(.16,.03,.02),.7*(1. - smoothstep(.020, .022,abs(B.y-.60)))); rough=.22; spec=.35; }
 n=g; float nv=max(dot(n,v),0.); vec3 k=normalize(uHK[vF].xyz), L=mix(uGnd,uSky,n.y*.5+.5)*ao; float sf=uHK[vF].w>-.5?self(normalize(vN),k):1.; vec3 S=vec3(0.); float F=spec>0.?(.04+.96*pow(1.-nv,5.))*spec:0.; float pw=2./(rough*rough*rough*rough+.0004);
 if(uDay>.5){ float d=dot(n,uSun), dd=max((d+wrap)/(1.+wrap),0.)*sf; float sh=shadeF(vP); L+=uSunCol*dd*sh; if(z==12||z==2&&vI.z<.5) L+=uSunCol*vec3(.16,.035,.015)*smoothstep(-.35,.25,d)*(1.-smoothstep(.25,.6,d))*sf*sh; vec3 h=normalize(uSun+v); S+=uSunCol*sh*sf*max(d,0.)*spec*pow(max(dot(n,h),0.),min(pw,260.))*(min(pw,260.)+8.)*.0052; }
 else for(int i=0;i<6;i++){ float K=float(i)==uHK[vF].w?1.:0., s=mix(mix(.35,1.,ao)*.60,sf*1.75,K); vec3 e=lampAt(i,vP,n); L+=e*s*mix(1.,ao,.55); if(spec>.0){ vec3 l=normalize(uLamp[i]-vP), h=normalize(l+v); S+=lampAt(i,vP,l)*s*max(dot(n,l),0.)*spec*pow(max(dot(n,h),0.),min(pw,220.))*(min(pw,220.)+8.)*.0060; } }
 vec3 c=a*L; c+=env(reflect(-v,n))*F*(1.-rough)*ao*.62; c+=S; float rim=pow(1.-nv,3.); c+=a*rim*uSky*(.30+sheen*3.)*ao*(.4+.6*max(n.y,0.)); o=vec4(tone(haze(c,vP)),vI.w); }`;
      const raw = (v, f, x) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: u, side: T.DoubleSide, ...x });
      this.mesh = new T.Mesh(g, raw(vs(false), fs, { transparent: !!o.fade })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; park.scene.add(this.mesh); this.dep = new T.Mesh(g, raw(vs(true), 'precision mediump float; out vec4 o; void main(){ o=vec4(1.); }', { colorWrite: false })); this.dep.frustumCulled = false; this.depS = new T.Scene(); this.depS.add(this.dep);
    }
    // 1人分の色と、見せる部品
    paint(r, f) {
      const lin = root.MatchStadium.lin, K = f.side === 2 ? KIT.U : typeof f.kit === 'object' ? f.kit : KIT[f.kit || 'H'], d = this.pal, set = (z, c, on = true) => { const k = (r * ZONES + z) * 4, v = Array.isArray(c) ? c : lin(c); d[k] = v[0]; d[k + 1] = v[1]; d[k + 2] = v[2]; d[k + 3] = on ? 1 : 0; }, bat = f.role === '打' || !!f.helmet, cat = f.role === '捕', ump = f.side === 2, skin = f.skin || '#c08a64';
      set(Z.jersey, K.jersey); set(Z.under, K.under); set(Z.hand, bat ? K.glove : skin); set(Z.pants, K.pants); set(Z.sock, K.sock); set(Z.shoe, K.shoe); set(Z.cap, K.cap); set(Z.belt, K.belt); set(Z.hair, '#120d0a'); set(Z.mitt, K.mitt, !!f.glove); set(Z.brim, K.cap, !cat && !ump); set(Z.skin, skin); set(Z.flap, K.cap, bat); set(Z.chest, K.chest, cat); set(Z.bat, '#c89558', bat && f.bat !== false && !f.broken); set(Z.shin, K.shin, cat); set(Z.mask, K.mask, cat || ump); set(10, K.line || '#000000', !!K.line);
      this.info[r].set(bat ? (f.hand === 'L' ? -1 : 1) : cat || ump ? 0.5 : 0, ump || this.plain ? -1 : ((f.kit || 'H') === 'H' ? 0 : 2) + ((f.kit || 'H') === 'H' ? (f.role === '投' ? 1 : 0) : f.role === '投' ? 0 : 1), bat ? 1 : 0, f.fade === undefined ? 1 : f.fade);
    }
    // バットを両手で握る：手首を、バットの軸から同じ離れ方に置き直す（姿勢の表は、だいたいの位置だけ）
    // two：両手で握っている割合（0〜1）。片手で下げているときは、下の手だけを合わせる
    grip(q, f, solve, two = 1) {
      const F = root.MatchFigure, K = F.K, m = this.tmp || (this.tmp = new Float32Array(F.BONES * 12)), ap = (b, p) => { const k = b * 12; return [m[k] * p[0] + m[k + 1] * p[1] + m[k + 2] * p[2] + m[k + 3], m[k + 4] * p[0] + m[k + 5] * p[1] + m[k + 6] * p[2] + m[k + 7], m[k + 8] * p[0] + m[k + 9] * p[1] + m[k + 10] * p[2] + m[k + 11]]; }; solve(q, m, 0);
      const d = [m[14 * 12 + 1], m[14 * 12 + 5], m[14 * 12 + 9]], lefty = f.hand === 'L', c = Math.cos(f.h), s = Math.sin(f.h), W = {}; for (const [k, b, y, x] of [[K.L, 3, lefty ? 0.145 : 0.056, 0.2], [K.R, 5, lefty ? 0.056 : 0.145, -0.2]]) { const G = ap(14, [0, y, 0]), E = ap(b, [x, 1.14, 0]), e = [E[0] - G[0], E[1] - G[1], E[2] - G[2]], t = e[0] * d[0] + e[1] * d[1] + e[2] * d[2]; const u = e.map((v, i) => v - d[i] * t * 0.82), l = Math.hypot(...u) || 1, w = G.map((v, i) => v + u[i] / l * 0.098), X = w[0] - f.x, Y = w[1] - (f.gy || 0), Zz = w[2] + f.y, a = (b === 3) === !lefty ? 1 : two; [c * X - s * Zz, Y, s * X + c * Zz].forEach((v, i) => { q[k + i] += (v - q[k + i]) * a; }); W[b] = G; W[b + 'a'] = a; }
      f.keepBat = m.slice(14 * 12, 15 * 12); f.gripAt = W;
    }
    // 親の表（試合と同じ16本の骨）から写し、手の骨を足す
    rows(list) {
      const F = root.MatchFigure, src = this.park.boneData, N = F.BONES * 12, D = this.bone, M = BONES * 12; this.n = list.length;
      list.forEach((f, r) => {
        const a = f.row * N, b = r * M; if (f.keepBat && f.bat !== false) for (let i = 0; i < 12; i++) src[a + 14 * 12 + i] = f.keepBat[i]; for (let i = 0; i < N; i++) D[b + i] = src[a + i]; for (const q of [2, 15]) for (const i of [3, 7, 11]) D[b + q * 12 + i] -= D[b + 12 + i - 2] * 0.024; // 頭を少し下げて、首を短く
        for (const [bone, fore, s] of [[16, 4, 1], [17, 6, -1]]) {
          const k = b + bone * 12, m = b + fore * 12; for (let i = 0; i < 12; i++) D[k + i] = D[m + i]; const wr = [0, 4, 8].map(i => D[m + i] * 0.205 * s + D[m + i + 1] * 0.885 + D[m + i + 3]);
          if (f.gripAt && f.bat !== false) { const G = f.gripAt[fore === 4 ? 3 : 5], t = b + 14 * 12, z = [D[t + 1], D[t + 5], D[t + 9]]; let y = wr.map((v, i) => v - G[i]); const e = y[0] * z[0] + y[1] * z[1] + y[2] * z[2]; y = y.map((v, i) => v - z[i] * e); const l = Math.hypot(...y) || 1; y = y.map(v => v / l); const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]], c = [0.196 * s, 0.791, 0.001]; const A = f.gripAt[(fore === 4 ? 3 : 5) + 'a'], a = A * A * (3 - 2 * A); for (let i = 0; i < 3; i++) [x[i], y[i], z[i], G[i] - (x[i] * c[0] + y[i] * c[1] + z[i] * c[2])].forEach((v, j) => { D[k + i * 4 + j] += (v - D[k + i * 4 + j]) * a; }); }
          else if (f.glove === (s > 0 ? 'L' : 'R')) for (let i = 0; i < 3; i++) { D[k + i * 4] = D[k + i * 4 + 1] = D[k + i * 4 + 2] = 0; D[k + i * 4 + 3] = wr[i]; }
        }
        this.paint(r, f);
      });
      this.g.instanceCount = this.n; this.boneT.needsUpdate = this.palT.needsUpdate = true;
    }
    // 体に落ちる影のための、光から見た奥行き
    shadow(cam) {
      if (!this.n) return; const T = this.T, p = this.park, r = p.r, D = this.bone, A = new T.Vector3(), L = new T.Vector3(), V = new T.Matrix4(), O = new T.Matrix4(), up = new T.Vector3(0, 1, 0);
      for (let i = 0; i < this.n; i++) { const k = i * BONES * 12; A.set(D[k + 1] * 0.95 + D[k + 3], D[k + 5] * 0.95 + D[k + 7] + 0.02, D[k + 9] * 0.95 + D[k + 11]); let id = -1; if (!p.night) L.copy(p.sun0 || p.U.uSun.value); else { let best = -1; p.st.LAMPS.forEach((l, j) => { const d = [l[0] - A.x, l[1] - A.y, l[2] - A.z], q = Math.hypot(...d), c = [cam[0] - A.x, cam[1] - A.y, cam[2] - A.z], e = Math.hypot(...c), w = (9500 / (q * q + 3800)) * (0.75 + (d[0] * c[0] + d[2] * c[2]) / q / e); if (w > best) { best = w; id = j; L.set(...d).normalize(); } }); } this.key[i].set(L.x, L.y, L.z, id < 0 ? 0 : id); V.lookAt(L, new T.Vector3(), up); V.setPosition(A.x + L.x * 3, A.y + L.y * 3, A.z + L.z * 3); V.invert(); O.makeOrthographic(-1.45, 1.45, 1.45, -1.45, 0.5, 5.5); this.mats[i].multiplyMatrices(O, V); }
      r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(this.depS, p.flat); r.setRenderTarget(null);
    }
  }
  root.GachaHero = { load, ready: () => !!data, Hero, KIT, teamKit };
})(window);
