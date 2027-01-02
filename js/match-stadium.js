// 試合の立体表示：球場をコードだけで組み立てる（画像・外部モデルは使わない）
// ・座標は three.js の向き（x=一塁側、y=高さ、z=本塁の後ろが正）。MatchField の (x, y, z高さ) は (x, z高さ, -y) に対応
// ・動かない物は、ここの材質で描いて一度きれいに焼き込む（js/match-view3d.js）。毎回描くのは選手と球だけ
(function (root) {
  'use strict';
  const lin = h => { const n = typeof h === 'number' ? h : parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.pow(v / 255, 2.2)); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---------- 共通の光と色 ----------
  const COMMON = `
precision highp float; precision highp int; precision highp sampler2D;
uniform float uDay, uExp; uniform vec3 uSun, uSunCol, uSky, uGnd, uLampCol, uHaze; uniform vec3 uLamp[6]; uniform int uLampOne; uniform float uSeed;
uniform sampler2D uShadow; uniform mat4 uShadowM; uniform float uShadowOn; uniform vec3 uCam;
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s; }
vec3 tone(vec3 c){ c*=uExp; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
float shade(vec3 p, vec3 n){
  if(uShadowOn<.5) return 1.; vec4 q=uShadowM*vec4(p+n*.12,1.); vec3 s=q.xyz/q.w*.5+.5; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.) return 1.;
  float a=h21(gl_FragCoord.xy+uSeed*37.)*6.283, k=0.; vec2 r=vec2(cos(a),sin(a))/2048.*1.3;
  k+=step(s.z-.0006,texture(uShadow,s.xy).r); k+=step(s.z-.0006,texture(uShadow,s.xy+r).r); k+=step(s.z-.0006,texture(uShadow,s.xy-r).r); k+=step(s.z-.0006,texture(uShadow,s.xy+vec2(-r.y,r.x)).r); return k*.25; }
vec3 lampAt(int i, vec3 p, vec3 n){ vec3 d=uLamp[i]-p; float r2=dot(d,d); vec3 l=d*inversesqrt(r2); float aim=(1. - smoothstep(38., 155.,length(p.xz-vec2(0.,-44.)))); return uLampCol*(max(dot(n,l),0.)*.86+.14*max(l.y,0.))*(9500./(r2+3800.))*(.16+.84*aim); }
vec3 light(vec3 p, vec3 n, float ao){
  vec3 L=mix(uGnd,uSky,n.y*.5+.5)*ao; if(uDay>.5){ float d=max(dot(n,uSun),0.); if(d>0.) L+=uSunCol*d*shade(p,n); }
  else if(uLampOne>=0){ L+=6.*lampAt(uLampOne,p,n)*shade(p,n)*mix(1.,ao,.6); } else for(int i=0;i<6;i++) L+=lampAt(i,p,n)*mix(1.,ao,.6); return L; }
float standK(float y){ return uDay>.5?1.:mix(.92,.40,smoothstep(3.4,17.,y)); }
vec3 haze(vec3 c, vec3 p){ float d=length(p-uCam); return mix(c,uHaze,(1.-exp(-d*d*(uDay>.5?1.1e-6:7e-7)))); }
`;
  const VS = `precision highp float; precision highp int; in vec3 position; in vec3 normal; in vec4 color; uniform mat4 projectionMatrix, viewMatrix, modelMatrix; out vec3 vP; out vec3 vN; out vec4 vC; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; vC=color; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const FS = COMMON + `in vec3 vP; in vec3 vN; in vec4 vC; out vec4 o; void main(){ vec3 n=normalize(vN); float ao=vC.a>1.5?1.:vC.a; vec3 c=vC.rgb; float g=noise(vP.xz*1.7+vP.y*2.3)*.5+noise(vP.xz*.23+vP.y)*.5; c*=.88+.24*g; if(abs(n.y)<.2&&vP.y<4.3&&vC.b>vC.r*1.6&&vC.b<.12){ float a=atan(vP.x,-(vP.z+45.))*60.; float seam=(1. - smoothstep(.0, .06,abs(fract(a)-.5)*2.-.94)); vec2 q=vec2(a*3.,vP.y*2.2); c*=mix(.62,1.,1.-smoothstep(.93,.99,abs(fract(a)*2.-1.))); c*=.86+.28*noise(q)+.10*vP.y; c+=vec3(.05,.055,.065)*(1. - smoothstep(.0, .02,abs(vP.y-.98)-.012))*step(vP.z,20.)*step(-3.,vP.z); } vec3 l=vC.a>1.5?vec3(vC.a-1.):light(vP,n,ao)*standK(vP.y); o=vec4(tone(haze(c*l,vP)),1.); }`;

  // ---------- グラウンド ----------
  const FIELD_FS = COMMON + `
in vec3 vP; out vec4 o; uniform sampler2D uWall; uniform float uBig; const float S=.70710678;
float rect(vec2 q, vec2 a, vec2 b){ vec2 c=(a+b)*.5,h=(b-a)*.5,d=abs(q-c)-h; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float box(vec2 q, vec2 a, vec2 b){ return max(max(a.x-q.x,q.x-b.x),max(a.y-q.y,q.y-b.y)); }
float line(float d,float w,float px){ return clamp((max(w,px*1.05)*.5-abs(d))/px+.5,0.,1.); }
float edge(float d,float px){ return clamp(.5-d/px,0.,1.); }
void main(){
  vec2 p=vec2(vP.x,-vP.z); vec3 vw=vP-uCam; float dist=length(vw); vec2 fw=fwidth(p); float px=max(max(fw.x,fw.y)*.62,.004);
  float u=(p.x+p.y)*S, v=(-p.x+p.y)*S; vec2 q=vec2(u,v); vec2 mc=p-vec2(0.,18.44); float dm=length(mc);
  vec2 c0=p-vec2(0.,45.); float ph=atan(c0.x,c0.y)/6.2831853+.5; float wk=ph*1024.-.5; int wi=int(floor(wk)); float wr=mix(texelFetch(uWall,ivec2((wi+1024)%1024,0),0).r,texelFetch(uWall,ivec2((wi+1)%1024,0),0).r,fract(wk)); float dw=wr-length(c0);
  float en=(noise(p*2.1)-.5)*.16+(noise(p*9.)-.5)*.07; float B=27.43;
  float bd=min(min(length(q),length(q-vec2(B,0.))),min(length(q-vec2(B,B)),length(q-vec2(0.,B))));
  float gin=max(box(q,vec2(.95),vec2(B-.95)),3.96-bd); float skin=max(dm-28.96,max(-1.35-u,-1.35-v)); skin=max(skin,-length(p)+0.);
  float dirt=max(skin,-gin); dirt=min(dirt,length(p-vec2(0.,.1))-3.96); dirt=min(dirt,dm-2.74); float trk=dw-4.7; float onA=length(vec2(abs(p.x),p.y)-vec2(12.2,-6.6))-1.15;
  float kd=edge(dirt+en,px), kt=edge(trk+en*1.4,px);
  // 芝：刈った向きで、見る方向によって明るさが変わる
  vec2 V=normalize(vec2(vw.x,-vw.z)); float inn=edge(gin,px); float wd=mix(7.4,3.35,inn);
  float w1=wd/3.14159; float su=clamp(sin(u/w1)*w1/max(px,.05)*.35,-1.,1.), sv=clamp(sin(v/w1)*w1/max(px,.05)*.35,-1.,1.);
  float mow=su*dot(V,vec2(-S,S))*1.+sv*dot(V,vec2(S,S))*1.; float n1=fbm(p*.055), n2=fbm(p*.6+9.), n3=noise(p*7.), n4=noise(p*41.);
  float far=clamp(px*5.,0.,1.); vec3 gA=uDay>.5?vec3(.050,.084,.027):vec3(.047,.110,.041); vec3 gr=gA*(1.+.17*mow); gr*=.80+.34*n1; gr=mix(gr,gr*vec3(1.32,1.10,.86),smoothstep(.45,.78,n2)*.34);
  float bl=noise(vec2(u*1.1,v*5.))*.5+noise(vec2(u*5.,v*1.1))*.5; gr*=1.+(bl-.5)*.16; gr*=1.+(n3-.5)*.22*(1.-far)+(n4-.5)*.42*clamp(1.-px*26.,0.,1.); float wear=exp(-pow(max(length(p-vec2(0.,96.))-1.4,0.),2.)*.16)+exp(-pow(max(length(p-vec2(37.,80.))-1.4,0.),2.)*.16)+exp(-pow(max(length(p-vec2(-37.,80.))-1.4,0.),2.)*.16); gr=mix(gr,vec3(.15,.155,.05),wear*.26*(.5+n2));
  // 土：砂の濃淡・とんぼの跡・湿り
  vec3 dA=uDay>.5?vec3(.168,.086,.044):vec3(.212,.104,.053); float rk=sin((dm+noise(p*.8)*.35)*7.5)*.5+.5; float d1=fbm(p*.32+3.), d2=fbm(p*2.6), d3=noise(p*17.); vec3 dr=dA*(.76+.42*d1+.14*(d2-.5)+.10*(d3-.5)*(1.-far)); dr*=1.-.05*rk*(1.-far)*step(3.,dm);
  dr*=1.-.20*(1. - smoothstep(.4, 3.2,length(p-vec2(0.,.3))))-.13*(1. - smoothstep(.2, 1.5,dm))*(.6+.4*d2); dr=mix(dr,dr*vec3(1.22,1.24,1.28),smoothstep(.52,.72,fbm(p*.9+21.))*.45);
  vec3 tr=(uDay>.5?vec3(.140,.074,.040):vec3(.176,.091,.048))*(.80+.34*fbm(p*.5+40.)+.12*(d3-.5)*(1.-far));
  vec3 c=mix(gr,dr,kd); c=mix(c,tr,kt); c*=1.-.24*exp(-pow((dirt+en)/.16,2.))*(1.-far)*(1.-kt); c=mix(c,vec3(.030,.040,.036)*(.8+.4*n2),edge(onA,px)); c=mix(c,vec3(.5),line(onA+.12,.07,px)*.55);
  // 白線
  float w=0.; float home=rect(vec2(abs(p.x),p.y),vec2(.40,-.72),vec2(1.62,1.14)); float bx=line(home,.085,px); w=max(w,bx*.92*(.72+.28*noise(p*13.)));
  float f1=line(v,.10,px)*step(1.55,u)*step(-.4,dw), f3=line(u,.10,px)*step(1.55,v)*step(-.4,dw); w=max(w,max(f1,f3)*(.86+.14*noise(p*5.)));
  float cb=max(line(abs(p.x)-.61,.075,px)*step(-2.6,p.y)*step(p.y,-1.12),line(p.y+2.6,.075,px)*step(abs(p.x),.61)); w=max(w,cb*.85);
  float rl=max(line(v+.92,.09,px)*step(13.7,u)*step(u,B),max(line(u-13.7,.09,px)*step(-.92,v)*step(v,0.),0.)); w=max(w,rl*.8);
  vec2 m3=vec2(abs(p.x),p.y); vec2 co=vec2((m3.x+m3.y)*S,(-m3.x+m3.y)*S); float cc=max(line(co.y+4.4,.09,px)*step(21.3,co.x)*step(co.x,27.4),max(line(co.x-21.3,.09,px),line(co.x-27.4,.09,px))*step(-5.7,co.y)*step(co.y,-4.4)); w=max(w,cc*.7);
  c=mix(c,vec3(.80,.80,.77),w);
  vec2 pb=vec2(p.x,p.y-.2)/uBig+vec2(0.,.2); float pl=max(abs(pb.x)-.235,max(pb.y-.44,-(pb.y)+abs(pb.x)-.0))*uBig; c=mix(c,vec3(.86),edge(pl,px)); vec2 rq=vec2(p.x,p.y-18.44); float rb=box(rq,vec2(-.31,-.08)*uBig,vec2(.31,.08)*uBig); c=mix(c,vec3(.84),edge(rb,px));
  // マウンドのふくらみ
  float hs=(1. - smoothstep(.95, 2.74,dm)); vec3 n=normalize(vec3(mc.x/max(dm,.01)*.17*step(dm,2.74)*step(.9,dm),1.,-mc.y/max(dm,.01)*.17*step(dm,2.74)*step(.9,dm)));
  float ao=clamp(.42+dw*.42,0.,1.); vec3 l=light(vP,n,ao); o=vec4(tone(haze(c*l,vP)),1.); }`;

  // ---------- 観客：1人1枚の板。服・肌・髪の3色を塗り分ける ----------
  const CROWD_VS = `precision highp float; precision highp int; in vec2 position; in vec4 aPos; in vec4 aCol; in vec3 aMisc; uniform mat4 projectionMatrix, viewMatrix; uniform float uTime, uCheer, uSide; uniform vec4 uPop; uniform float uLive; out vec2 vUv; out vec3 vP; out vec3 vN; out vec4 vCol; out float vSkin;
uniform vec3 uCam; out float vHead;
void main(){ vec3 n=vec3(sin(aPos.w),0.,cos(aPos.w)); vec3 tc=uCam-aPos.xyz; vec2 vd=normalize(tc.xz); vec3 r=vec3(vd.y,0.,-vd.x); float el=atan(tc.y,length(tc.xz))*.62; vec3 uu=vec3(-vd.x*sin(el),cos(el),-vd.y*sin(el)); float back=step(dot(vd,n.xz),-.05); vHead=back*step(.12,position.y+.0); float s=aMisc.y; float cell=aMisc.x; vec3 b=aPos.xyz; float up=0.;
 if(uLive>.5){ float ph=aMisc.z*6.283; float pop=uPop.w*(1. - smoothstep(3., 15.,distance(b,uPop.xyz))); float th=.10+.82*fract(aMisc.z*7.3+abs(b.x)*.004); float mine=step(0.,b.x*uSide); float e=clamp(max(smoothstep(th,th+.10,uCheer*mix(.10,1.,mine)),smoothstep(th*.6,th*.6+.12,pop)),0.,1.); up=e*(.14+.13*abs(sin(uTime*(4.2+aMisc.z*1.4)+ph))); if(e>.5) cell=16.+floor(fract(aMisc.z*13.7)*8.); else if(cell>15.5) cell-=16.; s*=1.+.2*e; }
 vec3 w=b+r*(position.x*.70*s)+uu*((position.y+.5)*1.14*s)+vec3(0.,up,0.); vP=w; vN=normalize(n+vec3(0.,.55,0.)); vCol=aCol; vSkin=fract(aMisc.z*31.7); vUv=(vec2(mod(cell,8.),floor(cell/8.))+vec2(position.x+.5,.5-position.y))/vec2(8.,4.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
  const CROWD_FS = COMMON + `in vec2 vUv; in vec3 vP; in vec3 vN; in vec4 vCol; in float vSkin; in float vHead; out vec4 o; uniform sampler2D uAtlas; uniform float uHash; void main(){ vec4 t=texture(uAtlas,vUv); float th=uHash>.5?.12+.76*h21(gl_FragCoord.xy+uSeed*91.7):.42; if(t.a<th) discard; vec3 m=t.rgb/max(t.a,.001); vec3 skin=mix(vec3(.50,.29,.18),vec3(.62,.40,.27),vSkin); vec3 hair=mix(vec3(.018,.014,.012),vec3(.06,.035,.02),vSkin*vSkin); vec3 c=vCol.rgb*m.r+mix(skin,hair,smoothstep(.45,.55,vHead))*m.g+hair*m.b; vec3 l=light(vP,normalize(vN),vCol.a)*(uDay>.5?mix(1.,.80,smoothstep(20.,60.,-vP.z)):mix(.70,.34,smoothstep(3.,19.,vP.y))); o=vec4(tone(haze(c*l,vP)),1.); }`;

  // 観客の型紙（赤＝服、緑＝肌、青＝髪とズボン）
  function crowdAtlas(THREE) {
    const c = document.createElement('canvas'), Z = 96; c.width = Z * 8; c.height = Z * 4; const x = c.getContext('2d'), R = rng(5);
    const cell = (i, f) => { x.save(); x.beginPath(); x.rect(i % 8 * Z, Math.floor(i / 8) * Z, Z, Z); x.clip(); x.translate(i % 8 * Z + Z / 2, Math.floor(i / 8) * Z); x.scale(Z / 96, Z / 96); f(); x.restore(); };
    const rr = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.fill(); };
    const limb = (col, w, pts) => { x.strokeStyle = col; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); };
    for (let i = 0; i < 24; i++) cell(i, () => {
      const up = i >= 16, dx = (R() - 0.5) * 5, hw = 17 + R() * 5, sh = 30 + (up ? -2 : R() * 5), red = v => `rgb(${v},0,0)`, gre = v => `rgb(0,${v},0)`, blu = v => `rgb(0,0,${v})`;
      x.fillStyle = blu(150); if (!up) { rr(-17, 74, 15, 24, 6); rr(2, 74, 15, 24, 6); } else { rr(-13, 72, 11, 26, 4); rr(2, 72, 11, 26, 4); }
      const g = x.createLinearGradient(0, sh, 0, 80); g.addColorStop(0, red(255)); g.addColorStop(1, red(150)); x.fillStyle = g; rr(-hw + dx * 0.3, sh, hw * 2, 48, 11);
      x.fillStyle = gre(190); rr(-5 + dx, sh - 7, 10, 10, 4); x.fillStyle = gre(255); x.beginPath(); x.ellipse(dx, 19, 9.6, 11.6, 0, 0, 7); x.fill();
      const hat = R() < 0.42; x.fillStyle = hat ? red(225) : blu(255); x.beginPath(); x.ellipse(dx, 15, 10.8, 9.8, 0, Math.PI, Math.PI * 2); x.fill(); if (hat) rr(dx - 12, 14, 24, 4, 2); else { x.fillRect(dx - 10.8, 13, 3.4, R() < 0.4 ? 16 : 6); x.fillRect(dx + 7.4, 13, 3.4, R() < 0.4 ? 16 : 6); }
      const k = i % 8;
      if (up) { const h1 = [-22 - R() * 8, 6 + R() * 8], h2 = [22 + R() * 8, 6 + R() * 8]; limb(red(215), 9, [[-hw + 4, sh + 8], [-hw - 5, sh - 6]]); limb(red(215), 9, [[hw - 4, sh + 8], [hw + 5, sh - 6]]); limb(gre(240), 6.5, [[-hw - 5, sh - 6], h1]); limb(gre(240), 6.5, [[hw + 5, sh - 6], h2]); if (k < 4) { x.fillStyle = red(255); x.fillRect(h1[0], 1, h2[0] - h1[0], 9); } }
      else if (k % 3 === 0) { limb(red(190), 9, [[-hw + 3, sh + 9], [-hw - 1, sh + 26], [-5, sh + 34]]); limb(red(190), 9, [[hw - 3, sh + 9], [hw + 1, sh + 26], [5, sh + 34]]); x.fillStyle = gre(230); rr(-7, sh + 29, 14, 9, 4); }
      else if (k % 3 === 1) { limb(red(200), 9, [[-hw + 3, sh + 9], [-hw - 2, sh + 30]]); limb(gre(230), 7, [[-hw - 2, sh + 30], [-hw + 4, sh + 44]]); limb(red(200), 9, [[hw - 3, sh + 9], [hw + 3, sh + 22]]); limb(gre(235), 7, [[hw + 3, sh + 22], [9 + dx, 32]]); }
      else { limb(red(200), 9, [[-hw + 3, sh + 9], [-hw - 3, sh + 30], [-12, sh + 46]]); limb(red(200), 9, [[hw - 3, sh + 9], [hw + 3, sh + 30], [12, sh + 46]]); }
    });
    for (let i = 24; i < 32; i++) cell(i, () => { x.fillStyle = 'rgb(255,0,0)'; rr(-19, 46, 38, 30, 6); x.fillStyle = 'rgb(150,0,0)'; rr(-19, 74, 38, 9, 3); x.fillStyle = 'rgb(90,0,0)'; rr(-15, 83, 30, 13, 2); });
    const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.flipY = false; return t;
  }

  class Geo { // 面を足していく入れ物。色の a は、1以下なら隅の暗さ、1.5より上なら自分で光る強さ+1
    constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
    v(p, n, c, a) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2], a); return this.p.length / 3 - 1; }
    quad(a, b, c, d, col, ao = [1, 1, 1, 1], nn) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = nn || [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); if (typeof ao === 'number') ao = [ao, ao, ao, ao]; const k = this.v(a, n, col, ao[0]); this.v(b, n, col, ao[1]); this.v(c, n, col, ao[2]); this.v(d, n, col, ao[3]); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    // 中心・半分の大きさ・向き（y軸まわり）と傾き（x軸まわり）
    box(c, h, col, yaw = 0, tilt = 0, ao = 1) { const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), P = (x, y, z) => { const y1 = y * ct - z * st, z1 = y * st + z * ct; return [c[0] + x * cy + z1 * sy, c[1] + y1, c[2] - x * sy + z1 * cy]; }, [a, b, d] = h, q = (A, B, C, D, k = 1) => this.quad(P(...A), P(...B), P(...C), P(...D), col, typeof ao === 'number' && ao <= 1 ? ao * k : ao); q([-a, -b, d], [a, -b, d], [a, b, d], [-a, b, d]); q([a, -b, -d], [-a, -b, -d], [-a, b, -d], [a, b, -d]); q([a, -b, d], [a, -b, -d], [a, b, -d], [a, b, d]); q([-a, -b, -d], [-a, -b, d], [-a, b, d], [-a, b, -d]); q([-a, b, d], [a, b, d], [a, b, -d], [-a, b, -d]); q([-a, -b, -d], [a, -b, -d], [a, -b, d], [-a, -b, d], 0.6); }
    cyl(a, b, r0, r1, col, n = 8, ao = 1) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), w = d.map(v => v / l), t = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; let u = cr(w, t); const ul = Math.hypot(...u); u = u.map(v => v / ul); const v = cr(w, u); for (let i = 0; i < n; i++) { const A = i / n * 6.2832, B = (i + 1) / n * 6.2832, f = q => u.map((x, j) => x * Math.cos(q) + v[j] * Math.sin(q)), n0 = f(A), n1 = f(B), pt = (o, m, r) => o.map((x, j) => x + m[j] * r); const k = this.v(pt(a, n0, r0), n0, col, ao); this.v(pt(a, n1, r0), n1, col, ao); this.v(pt(b, n1, r1), n1, col, ao); this.v(pt(b, n0, r1), n0, col, ao); this.i.push(k, k + 2, k + 1, k, k + 3, k + 2); } }
    build(THREE) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1)); return g; }
  }

  // 照明塔の場所（x, 高さ, z）
  const LAMPS = [[-60, 38, -143], [60, 38, -143], [-104, 40, -60], [104, 40, -60], [-66, 42, 30], [66, 42, 30]];

  function build(THREE, o) {
    const MF = root.MatchField, night = o.night, R = rng(o.seed || 11), G = new Geo(), GC = new Geo(), wall = MF.wallLine(8).map(p => [p[0], -p[1]]), N = wall.length; // [x, z]
    // 外向きの向きと、つなぎ目までの長さ
    const nor = wall.map((p, i) => { const a = wall[(i + N - 1) % N], b = wall[(i + 1) % N], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [-dz / l, dx / l]; });
    if (nor[0][1] < 0) nor.forEach(n => { n[0] *= -1; n[1] *= -1; });
    const off = (i, d) => { i = (i + N) % N; return [wall[i][0] + nor[i][0] * d, wall[i][1] + nor[i][1] * d]; };
    const depth = i => -wall[(i + N) % N][1], ofK = wall.map(p => sm(62, 76, -p[1])); // 0=内野側、1=外野側
    const ang = wall.map(p => Math.atan2(p[0], -p[1])), isEye = i => ofK[i] > 0.9 && Math.abs(ang[i]) < 0.112;
    const navy = lin('#101b36'), navyD = lin('#0a1226'), red = lin('#a5281f'), conc = lin('#8d9096'), concD = lin('#6a6d74'), steel = lin('#5b6470'), white = lin('#dfe1e2'), dark = lin('#14161b'), seat = lin('#1d3058'), floor = concD.map(v => v * 0.36), riser = concD.map(v => v * 0.5);
    const FH = 4.2, fh = i => 1.25 + (FH - 1.25) * ofK[(i + N) % N], base = i => 1.05 + 2.75 * ofK[(i + N) % N], ROWS = 27, TR = 0.84, rise = r => 0.36 + r * 0.0052, off0 = i => 0.75 + 1.0 * ofK[(i + N) % N];
    const rowY = (i, r) => { let y = base(i); for (let k = 0; k < r; k++) y += rise(k); return y; };
    const RY = wall.map((_, i) => Array.from({ length: ROWS + 1 }, (_, r) => rowY(i, r)));
    // 屋根の下の暗さ（内野の上の段にかぶる）
    const deck = i => 1 - sm(20, 46, depth(i)), under = (i, r) => 1 - 0.55 * deck((i + N) % N) * sm(12, 24, r);

    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, eye = isEye(i), P = (k, d, y) => { const p = off(k, d); return [p[0], y, p[1]]; };
      // フェンス（ラバー）と上の帯
      const y0 = fh(i), y1 = fh(j), pad = mix(lin(night ? '#1c2943' : '#263a63'), navy, ofK[i]).map(v => v * (i % 2 ? 1 : 0.9)); G.quad(P(i, 0, 0), P(i, 0, y0 - 0.16), P(j, 0, y1 - 0.16), P(j, 0, 0), pad, [0.5, 1, 1, 0.5]); G.quad(P(i, -0.02, y0 - 0.16), P(i, -0.02, y0), P(j, -0.02, y1), P(j, -0.02, y1 - 0.16), ofK[i] > 0.5 ? lin('#d8c04a') : red, 1); G.quad(P(i, -0.02, y0), P(i, off0(i), y0), P(j, off0(j), y1), P(j, -0.02, y1), concD, 1); G.quad(P(i, off0(i), y0), P(i, off0(i), RY[i][0]), P(j, off0(j), RY[j][0]), P(j, off0(j), y1), concD, 0.7);
      if (eye) { // バックスクリーン
        G.quad(P(i, 0.6, FH), P(i, 0.6, 12.6), P(j, 0.6, 12.6), P(j, 0.6, FH), lin('#0b1613'), [0.8, 1, 1, 0.8]); G.quad(P(i, 0.6, 12.6), P(i, 24, 12.6), P(j, 24, 12.6), P(j, 0.6, 12.6), lin('#15201d'), 1); continue;
      }
      if (isEye(j) || isEye((i + N - 1) % N)) { const s = isEye(j) ? j : i; G.quad(P(s, 0.6, FH), P(s, 0.6, 12.6), P(s, 24, 12.6), P(s, 24, FH), lin('#10191a'), 0.8); G.quad(P(s, 24, FH), P(s, 24, 12.6), P(s, 0.6, 12.6), P(s, 0.6, FH), lin('#10191a'), 0.8); }
      // 段々のスタンド
      for (let r = 0; r < ROWS; r++) {
        const a0 = off0(i) + r * TR, a1 = a0 + TR, b0 = off0(j) + r * TR, b1 = b0 + TR, u0 = under(i, r), u1 = under(j, r), col = r % 9 === 8 ? conc.map(v => v * 0.75) : floor;
        G.quad(P(i, a0, RY[i][r]), P(i, a1, RY[i][r]), P(j, b1, RY[j][r]), P(j, b0, RY[j][r]), col, [u0, 0.55 * u0, 0.55 * u1, u1]); G.quad(P(i, a1, RY[i][r]), P(i, a1, RY[i][r + 1]), P(j, b1, RY[j][r + 1]), P(j, b1, RY[j][r]), riser, [0.5 * u0, u0, u1, 0.5 * u1]); { const h = 0.44 - 0.26 * ofK[i], q = TR * 0.36, sc = seat.map(v => v * (0.86 + 0.28 * ((r * 7 + i * 3) % 5) / 4)); G.quad(P(i, a0 + q, RY[i][r]), P(i, a0 + q, RY[i][r] + h), P(j, b0 + q, RY[j][r] + h), P(j, b0 + q, RY[j][r]), sc, [0.45 * u0, u0, u1, 0.45 * u1]); G.quad(P(i, a0 + q, RY[i][r] + h), P(i, a0 + q + 0.34, RY[i][r] + h + 0.02), P(j, b0 + q + 0.34, RY[j][r] + h + 0.02), P(j, b0 + q, RY[j][r] + h), sc, [u0, 0.8 * u0, 0.8 * u1, u1]); }
      }
      const D0 = off0(i) + ROWS * TR, D1 = off0(j) + ROWS * TR, ti = RY[i][ROWS], tj = RY[j][ROWS], w0 = 1 - 0.5 * deck(i), w1 = 1 - 0.5 * deck(j); // 通路と外まわりの壁
      G.quad(P(i, D0, ti), P(i, D0 + 3.4, ti), P(j, D1 + 3.4, tj), P(j, D1, tj), conc, [w0, 0.6 * w0, 0.6 * w1, w1]); G.quad(P(i, D0 + 3.4, ti), P(i, D0 + 3.4, ti + 1.15), P(j, D1 + 3.4, tj + 1.15), P(j, D1 + 3.4, tj), white, [0.7, 1, 1, 0.7]); G.quad(P(j, D1 + 3.6, 0), P(j, D1 + 3.6, tj + 1.15), P(i, D0 + 3.6, ti + 1.15), P(i, D0 + 3.6, 0), concD, [0.6, 1, 1, 0.6]); G.quad(P(i, D0 + 3.4, ti + 1.15), P(i, D0 + 3.6, ti + 1.15), P(j, D1 + 3.6, tj + 1.15), P(j, D1 + 3.4, tj + 1.15), white, 1);
      // 内野の2階席と屋根
      if (deck(i) > 0.02 && deck(j) > 0.02 && depth(i) < 40) {
        const E0 = D0 - 4.6, yb = 16.6, UR = 15; G.quad(P(i, E0, yb - 1.5), P(i, E0, yb + 0.95), P(j, E0, yb + 0.95), P(j, E0, yb - 1.5), navyD, [0.8, 1, 1, 0.8]); G.quad(P(i, E0 - 0.03, yb + 0.7), P(i, E0 - 0.03, yb + 0.95), P(j, E0 - 0.03, yb + 0.95), P(j, E0 - 0.03, yb + 0.7), red, 1); G.quad(P(j, E0, yb - 1.5), P(j, E0 + 15, yb - 1.5), P(i, E0 + 15, yb - 1.5), P(i, E0, yb - 1.5), dark, 0.6);
        for (let r = 0; r < UR; r++) { const a = E0 + 0.6 + r * 0.82, y = yb + r * 0.56, k = 1 - 0.5 * sm(5, 14, r); G.quad(P(i, a, y), P(i, a + 0.82, y), P(j, a + 0.82, y), P(j, a, y), floor, [k, 0.55 * k, 0.55 * k, k]); G.quad(P(i, a + 0.82, y), P(i, a + 0.82, y + 0.56), P(j, a + 0.82, y + 0.56), P(j, a + 0.82, y), riser, [0.5 * k, k, k, 0.5 * k]); }
        const yt = yb + UR * 0.56, rr = E0 + 0.6 + UR * 0.82; if (Math.abs(wall[i][0]) < 30 && depth(i) < 0) { GC.quad(P(i, rr + 2, yt + 6.4), P(i, rr - 11.5, yt + 8.6), P(j, rr - 11.5, yt + 8.6), P(j, rr + 2, yt + 6.4), steel, 1); GC.quad(P(i, rr, 0), P(i, rr, yt + 7), P(j, rr, yt + 7), P(j, rr, 0), steel, 1); continue; } // 俯瞰のカメラの前は、屋根を描かない（影だけ落とす）
        G.quad(P(i, rr, yt), P(i, rr, yt + 7), P(j, rr, yt + 7), P(j, rr, yt), concD, 0.6); G.quad(P(i, rr + 2, yt + 6.4), P(i, rr - 11.5, yt + 8.6), P(j, rr - 11.5, yt + 8.6), P(j, rr + 2, yt + 6.4), steel, 0.5); G.quad(P(j, rr + 2, yt + 6.9), P(j, rr - 11.5, yt + 9.1), P(i, rr - 11.5, yt + 9.1), P(i, rr + 2, yt + 6.9), white, 1); G.quad(P(i, rr - 11.5, yt + 8.6), P(i, rr - 11.5, yt + 9.1), P(j, rr - 11.5, yt + 9.1), P(j, rr - 11.5, yt + 8.6), white, 1); G.quad(P(j, rr + 1, 0), P(j, rr + 1, yt + 7), P(i, rr + 1, yt + 7), P(i, rr + 1, 0), conc, [0.6, 1, 1, 0.6]);
      }
    }
    // ダッグアウト（フェンスの線に沿って、スタンドの前の数段をくりぬいた形）
    for (const sd of [1, -1]) {
      let i0 = 0, bd = 1e9; wall.forEach((p, i) => { const d = Math.hypot(p[0] - sd * 25.4, p[1] - 0.2); if (d < bd) { bd = d; i0 = i; } }); const c0 = off(i0, 0), nn = nor[i0], tx = [-nn[1], nn[0]], Q = (a, d, y) => [c0[0] + tx[0] * a + nn[0] * d, y, c0[1] + tx[1] * a + nn[1] * d], HL = 8.6, roof = lin('#4a5059'), q4 = (a, b, c, d, col, ao) => G.quad(a, b, c, d, col, ao);
      q4(Q(-HL, -0.55, 0), Q(HL, -0.55, 0), Q(HL, -0.55, 0.95), Q(-HL, -0.55, 0.95), navy, [0.55, 0.55, 1, 1]); q4(Q(-HL, -0.5, 0.95), Q(HL, -0.5, 0.95), Q(HL, -0.5, 2.05), Q(-HL, -0.5, 2.05), lin('#05070a'), 0.5);
      q4(Q(-HL - 0.2, -0.85, 2.2), Q(HL + 0.2, -0.85, 2.2), Q(HL + 0.2, 1.9, 2.26), Q(-HL - 0.2, 1.9, 2.26), roof, 1); for (let k = -3; k <= 3; k++) q4(Q(k * 2.5 - 0.03, -0.85, 2.215), Q(k * 2.5 + 0.03, -0.85, 2.215), Q(k * 2.5 + 0.03, 1.9, 2.275), Q(k * 2.5 - 0.03, 1.9, 2.275), concD, 0.6); q4(Q(-HL - 0.2, 1.9, 2.26), Q(HL + 0.2, 1.9, 2.26), Q(HL + 0.2, 1.9, 1.4), Q(-HL - 0.2, 1.9, 1.4), concD, 0.6); q4(Q(-HL - 0.2, -0.85, 1.98), Q(HL + 0.2, -0.85, 1.98), Q(HL + 0.2, -0.85, 2.2), Q(-HL - 0.2, -0.85, 2.2), red, 1); for (const e of [-1, 1]) q4(Q(e * (HL + 0.2), -0.85, 0), Q(e * (HL + 0.2), 1.9, 0), Q(e * (HL + 0.2), 1.9, 2.26), Q(e * (HL + 0.2), -0.85, 2.2), navyD, 0.8);
      for (let k = -4; k <= 4; k++) G.cyl(Q(k * 2.12, -0.7, 0.9), Q(k * 2.12, -0.7, 2.0), 0.05, 0.05, steel, 5);
    }
    // 通路の階段（席の切れ目に、明るい踏み板を並べる）・最前列の手すり
    { let arc = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N, seg = Math.hypot(wall[j][0] - wall[i][0], wall[j][1] - wall[i][1]); if (!isEye(i) && !isEye(j)) { for (let a = Math.ceil(arc / 10.4) * 10.4; a < arc + seg; a += 10.4) { const t0 = (a - arc) / seg, t1 = Math.min(1.4, (a + 0.95 - arc) / seg); for (let r = 0; r < ROWS; r++) { const P = (t, d, y) => { const p = off(i, d), q = off(j, d); return [p[0] + (q[0] - p[0]) * t, y, p[1] + (q[1] - p[1]) * t]; }, d = off0(i) + r * TR, y = RY[i][r]; for (let h = 0; h < 2; h++) { const y1 = y + rise(r) * h * 0.5 + 0.03, d0 = d + TR * 0.5 * h; G.quad(P(t0, d0, y1), P(t0, d0 + TR * 0.5, y1), P(t1, d0 + TR * 0.5, y1), P(t1, d0, y1), lin('#77756e'), under(i, r) * 0.95); } } } }
      if (!isEye(i)) { const a = off(i, off0(i) - 0.25), b = off(j, off0(j) - 0.25); for (const h of [0.55, 1.0]) G.cyl([a[0], RY[i][0] + h, a[1]], [b[0], RY[j][0] + h, b[1]], 0.035, 0.035, steel, 4); } arc += seg; } }
    // 外野の上に並ぶ旗
    if (o.flags !== false) for (let k = 0; k < 10; k++) { const a = (k < 5 ? -0.66 + k * 0.115 : 0.20 + (k - 5) * 0.115), i = ang.reduce((m, v, q) => (ofK[q] > 0.9 && Math.abs(v - a) < Math.abs(ang[m] - a) ? q : m), Math.floor(N / 2)), p = off(i, off0(i) + ROWS * TR + 3.5), y = RY[i][ROWS] + 1.1, c = lin(k < 5 ? o.away : o.home); G.cyl([p[0], y, p[1]], [p[0], y + 7.4, p[1]], 0.09, 0.06, white, 6); const w = 3.1, seg = 5; for (let q = 0; q < seg; q++) { const f = t => [p[0] + t * w, y + 7.2 - 0.16 * t + 0.1 * Math.sin(t * 5 + k), p[1] + 0.34 * Math.sin(t * 6.5 + k * 1.7)], A = f(q / seg), B = f((q + 1) / seg), H = 1.75; G.quad([A[0], A[1] - H, A[2]], [B[0], B[1] - H, B[2]], B, A, (k % 5) % 2 ? white : c, [0.75, 0.8, 1, 0.95]); } }
    // ポール
    for (const s of [1, -1]) { G.cyl([s * 70.9, 0, -70.9], [s * 70.9, 19, -70.9], 0.19, 0.16, lin('#e2b714'), 10); G.box([s * 70.5, 12, -71.3], [0.03, 6.6, 0.42], lin('#c8a21a'), s * 0.785); }
    // 照明塔
    const lampPos = []; for (const L of LAMPS) {
      const yaw = Math.atan2(-L[0], -48 - L[2]), dx = Math.cos(yaw), dz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw), top = L[1]; // 顔はグラウンドの真ん中を向く
      for (const s of [-1, 1]) { G.cyl([L[0] + dx * 2.5 * s, 0, L[2] + dz * 2.5 * s], [L[0] + dx * 1.9 * s, top + 3, L[2] + dz * 1.9 * s], 0.52, 0.3, steel, 10); }
      for (let y = 8; y < top - 5; y += 5.4) { const k = 2.5 - 0.6 * y / top; G.cyl([L[0] - dx * k, y, L[2] - dz * k], [L[0] + dx * k, y, L[2] + dz * k], 0.11, 0.11, steel, 5); G.cyl([L[0] - dx * k, y, L[2] - dz * k], [L[0] + dx * (k - 0.1), y + 5.4, L[2] + dz * (k - 0.1)], 0.07, 0.07, steel, 5); }
      const tilt = 0.42; G.box([L[0] - fx * 0.55, top, L[2] - fz * 0.55], [8.0, 4.7, 0.16], lin('#39404b'), yaw, tilt); for (let r = -2; r <= 2; r++) { const up = r * 1.95; G.box([L[0] - fx * 0.1 + fx * -up * Math.sin(tilt) * -1 * 0, top + up * Math.cos(tilt) - 0.98, L[2]], [8.1, 0.05, 0.5], steel, yaw, tilt); for (let q = -4; q <= 4; q++) lampPos.push({ x: L[0] + dx * q * 1.74 + fx * (0.42 - up * Math.sin(tilt) * 1) * 1, y: top + up * Math.cos(tilt), z: L[2] + dz * q * 1.74 + fz * (0.42 - up * Math.sin(tilt)), yaw, tilt }); }
    }
    // スコアボードの枠
    const SB = { x: 0, y: 21.4, z: -149.5, w: 45, h: 13.4 }; G.box([0, SB.y, SB.z - 1.6], [SB.w / 2 + 1.1, SB.h / 2 + 1.0, 1.4], lin('#11151e')); G.box([0, SB.y + SB.h / 2 + 1.1, SB.z - 1.5], [SB.w / 2 + 1.5, 0.25, 1.7], lin('#2a3140')); for (const s of [-15, 0, 15]) G.box([s, 7.2, SB.z - 1.8], [1.0, 7.4, 0.9], lin('#252b36'));
    // 塁
    MF.BASES.slice(0, 3).forEach((b, i) => G.box([b[0] - (i === 0 ? 0.22 : i === 2 ? -0.22 : 0), 0.06, -b[1]], [0.52, 0.07, 0.52], lin('#f2f2ee'), Math.PI / 4));
    // マウンドのふくらみ（輪を重ねた円すい台）は地面の材質で描くので、ここでは別の形として返す
    const out = { group: new THREE.Group(), casters: [], SB, LAMPS, wall, off, rowY: RY, isEye, base, ofK };

    // ---------- 観客席 ----------
    const teamH = lin(o.home), teamA = lin(o.away), shirts = ['#e9e9ea', '#d9dadd', '#f3f3f1', '#23262e', '#39404f', '#7b8290', '#b9bec8', '#27406e', '#8c2f2f', '#c9b48a', '#4d6b52', '#d8a7ad', '#6d86b4', '#e6d9b8', '#54412f'].map(lin), pos = [], col = [], mis = [], lp = [], lc = [], lm = [];
    let arc = 0; const arcs = wall.map((p, i) => { const q = wall[(i + 1) % N], a = arc; arc += Math.hypot(q[0] - p[0], q[1] - p[1]); return a; });
    const put = (px, y, pz, yaw, i, ao, of, seatCol) => {
      const empty = R() < (of ? 0.035 : 0.10) + 0.06 * Math.max(0, noiseJ(px * 0.05, pz * 0.05) - 0.4) * 4; let c, cell;
      if (empty) { c = seatCol; cell = 24 + Math.floor(R() * 8); } else { const mine = px > 0 ? teamH : teamA, k = of ? 0.72 : 0.24; c = R() < k ? mix(mine, white, R() < (of ? 0.10 : 0.2) ? 0.7 : R() * 0.14) : shirts[Math.floor(R() * shirts.length)]; const q = (of ? 0.84 + R() * 0.2 : 0.95 + R() * 0.36) * (0.88 + 0.24 * noiseJ(px * 0.028 + y * 0.05, pz * 0.031)); c = c.map(v => (of ? Math.min(v, 0.62) : v) * q); cell = R() < (of ? 0.22 : 0.05) ? 16 + Math.floor(R() * 8) : Math.floor(R() * 16); }
      const s = 0.9 + R() * 0.2, live = of && !empty && R() < 0.17; (live ? lp : pos).push(px, y, pz, yaw); (live ? lc : col).push(c[0], c[1], c[2], ao); (live ? lm : mis).push(cell, s, R());
    };
    function noiseJ(a, b) { return 0.5 + 0.5 * Math.sin(a * 3.1 + Math.sin(b * 2.3) * 1.7) * Math.cos(b * 2.7 + a); }
    for (let i = 0; i < N; i++) {
      if (isEye(i)) continue; const j = (i + 1) % N, of = ofK[i] > 0.5;
      const dug = Math.min(Math.hypot(wall[i][0] - 25.4, wall[i][1] - 0.2), Math.hypot(wall[i][0] + 25.4, wall[i][1] - 0.2)) < 8.8; const rowsOf = (n, f) => { for (let r = 0; r < n; r++) { const row = f(r); if (!row) continue; const [d, y0, y1, ao] = row, a = off(i, d), b = off(j, d), L = Math.hypot(b[0] - a[0], b[1] - a[1]), seg = Math.hypot(wall[j][0] - wall[i][0], wall[j][1] - wall[i][1]), cnt = Math.floor(L / (of ? 0.56 : 0.5) + R()); for (let k = 0; k < cnt; k++) { const t = (k + 0.5 + (R() - 0.5) * 0.2) / cnt, s = (arcs[i] + t * seg) % 10.4; if (s < 1.05) continue; put(a[0] + (b[0] - a[0]) * t, y0 + (y1 - y0) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(-nor[i][0], -nor[i][1]), i, ao, of, seat); } } };
      rowsOf(ROWS, r => dug && r < 2 ? null : [off0(i) + (r + 0.56) * TR, RY[i][r], RY[j][r], 0.92 * under(i, r) * (r % 9 === 8 ? 0 : 1) || 0.9]);
      if (deck(i) > 0.02 && deck(j) > 0.02 && depth(i) < 40) { const E0 = off0(i) + ROWS * TR - 4.6; rowsOf(15, r => [E0 + 0.6 + (r + 0.6) * 0.82, 16.6 + r * 0.56, 16.6 + r * 0.56, 1 - 0.5 * sm(5, 14, r)]); }
    }
    out.count = pos.length / 4 + lp.length / 4;

    // ---------- まわりの街と木 ----------
    const far = new Geo(), bl = [], hillN = 96; // 遠くの山
    for (let i = 0; i < hillN; i++) { const a = i / hillN * 6.2832, b = (i + 1) / hillN * 6.2832, h = q => 26 + 20 * (0.5 + 0.5 * Math.sin(q * 3 + 1)) + 13 * Math.sin(q * 7 + 2) + 6 * Math.sin(q * 17), r = 900, c = lin(night ? '#070c18' : '#8196a6'); far.quad([Math.sin(b) * r, -8, Math.cos(b) * r - 40], [Math.sin(b) * r, h(b), Math.cos(b) * r - 40], [Math.sin(a) * r, h(a), Math.cos(a) * r - 40], [Math.sin(a) * r, -8, Math.cos(a) * r - 40], c, 1); }
    for (let k = 0; k < 420; k++) { const a = R() * 6.2832, r = 255 + Math.pow(R(), 0.8) * 420, tall = R(), w = 9 + R() * 17, d = 9 + R() * 17, h0 = 9 + R() * 15 + (tall > 0.86 ? 22 + R() * 44 : 0), h = Math.abs(a - Math.PI) < 0.42 ? Math.min(h0, 15) : h0; bl.push([Math.sin(a) * r, Math.cos(a) * r - 45, w, h, d, R() * 0.6 - 0.3 + a, R()]); }

    // ---------- 材質 ----------
    const U = out.uniforms = {
      uDay: { value: night ? 0 : 1 }, uExp: { value: night ? 1.0 : 0.98 }, uSun: { value: new THREE.Vector3(-0.56, 0.70, 0.44).normalize() }, uSunCol: { value: new THREE.Vector3(3.0, 2.62, 2.08) }, uSky: { value: night ? new THREE.Vector3(0.085, 0.11, 0.19) : new THREE.Vector3(0.50, 0.68, 0.98) }, uGnd: { value: night ? new THREE.Vector3(0.06, 0.07, 0.07) : new THREE.Vector3(0.24, 0.26, 0.20) }, uLampCol: { value: new THREE.Vector3(1.06, 1.10, 1.14) }, uHaze: { value: new THREE.Vector3(...(night ? [0.012, 0.018, 0.038] : [0.62, 0.74, 0.90])) }, uLamp: { value: LAMPS.map(l => new THREE.Vector3(...l)) }, uLampOne: { value: -1 }, uSeed: { value: 0 }, uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uCam: { value: new THREE.Vector3() }, uHash: { value: 0 }, uTime: { value: 0 }, uCheer: { value: 0 }, uPop: { value: new THREE.Vector4(0, 0, 0, 0) }, uSide: { value: 1 }, uBig: { value: 1 }
    };
    const mat = (vs, fs, extra = {}, u = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...u }, ...extra }); out.mat = mat;
    const body = new THREE.Mesh(G.build(THREE), mat(VS, FS, { side: THREE.DoubleSide })); body.frustumCulled = false; out.group.add(body); out.casters.push(body); if (GC.p.length) out.casters.push(new THREE.Mesh(GC.build(THREE)));
    const hills = new THREE.Mesh(far.build(THREE), mat(VS, COMMON + `in vec3 vP; in vec4 vC; out vec4 o; void main(){ o=vec4(tone(mix(vC.rgb,uHaze,uDay>.5?.55:.35)),1.); }`, { side: THREE.DoubleSide })); hills.frustumCulled = false; out.group.add(hills);

    // 地面（遠くまで）とグラウンド
    const C0 = 45, wt = new Float32Array(1024 * 4); for (let k = 0; k < 1024; k++) { const a = ((k + 0.5) / 1024 - 0.5) * 6.2831853, dx = Math.sin(a), dy = Math.cos(a); let best = 60; for (let i = 0; i < N; i++) { const p = [wall[i][0], -wall[i][1] - C0], q = [wall[(i + 1) % N][0], -wall[(i + 1) % N][1] - C0], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const r = (p[0] * ey - p[1] * ex) / den, s = (p[0] * dy - p[1] * dx) / den; if (r > 0 && s >= -1e-6 && s <= 1 + 1e-6) best = r; } wt[k * 4] = best; }
    const wtex = new THREE.DataTexture(wt, 1024, 1, THREE.RGBAFormat, THREE.FloatType); wtex.wrapS = THREE.RepeatWrapping; wtex.needsUpdate = true;
    const shape = [], ix = []; shape.push(0, 0, -C0); wall.forEach(p => shape.push(p[0], 0, p[1])); for (let i = 0; i < N; i++) ix.push(0, 1 + i, 1 + (i + 1) % N); const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(shape), 3)); fg.setIndex(ix);
    const fmat = mat(`precision highp float; precision highp int; in vec3 position; uniform mat4 projectionMatrix, viewMatrix; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, FIELD_FS, { side: THREE.DoubleSide }, { uWall: { value: wtex }, uBig: U.uBig }); const field = new THREE.Mesh(fg, fmat); field.frustumCulled = false; out.group.add(field);
    const mp = [], mi = [], prof = [[0, 0.254], [0.9, 0.254], [1.5, 0.19], [2.1, 0.09], [2.74, 0.004]]; prof.forEach(([r, h]) => { for (let k = 0; k < 40; k++) { const a = k / 40 * 6.2832; mp.push(Math.sin(a) * r, h, -18.44 + Math.cos(a) * r); } }); for (let j = 0; j < prof.length - 1; j++) for (let k = 0; k < 40; k++) { const a = j * 40 + k, b = j * 40 + (k + 1) % 40; mi.push(a, a + 40, b, b, a + 40, b + 40); } const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(mp), 3)); mg.setIndex(mi); const mound = new THREE.Mesh(mg, fmat); mound.frustumCulled = false; out.group.add(mound);
    const ap = new THREE.Mesh(new THREE.PlaneBufferGeometry(2400, 2400).rotateX(-Math.PI / 2), mat(`precision highp float; precision highp int; in vec3 position; uniform mat4 projectionMatrix, viewMatrix; out vec3 vP; void main(){ vP=position+vec3(0.,-.4,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, COMMON + `in vec3 vP; out vec4 o; void main(){ float r=length(vP.xz-vec2(0.,-45.)); float t=fbm(vP.xz*.03); vec3 c=mix(vec3(.05,.052,.055),vec3(.035,.06,.03),smoothstep(.45,.6,t)); vec2 g=abs(fract(vP.xz/46.+.5)-.5)*46.; float road=1.-smoothstep(3.,4.2,min(g.x,g.y)); c=mix(c,vec3(.045,.047,.052),road); vec3 l=mix(uGnd,uSky,1.)+(uDay>.5?uSunCol*uSun.y:vec3(.02)); vec3 e=vec3(0.); if(uDay<.5){ vec2 lt=fract(vP.xz/11.5)-.5; e+=vec3(1.0,.66,.34)*(road*.012+road*.30*(1. - smoothstep(.02, .16,length(lt)))); } o=vec4(tone(haze(c*l+e,vP)),1.); }`)); ap.frustumCulled = false; out.group.add(ap);

    // フェンスの距離表示
    { const c = document.createElement('canvas'); c.width = 768; c.height = 128; const x = c.getContext('2d'); x.font = '800 118px "Hiragino Sans","Noto Sans CJK JP","Arial Narrow",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; ['100', '116', '122'].forEach((t, i) => x.fillText(t, 128 + 256 * i, 70)); const tx = new THREE.CanvasTexture(c); tx.anisotropy = 4; tx.minFilter = THREE.LinearMipmapLinearFilter; const P = [], UV = [], I = [], NN = [];
      [[-0.735, 0], [-0.4, 1], [0, 2], [0.4, 1], [0.735, 0]].forEach(([a, k]) => { const r = MF.fenceR(a) - 0.12, w = 2.9, cx = Math.sin(a) * r, cz = -Math.cos(a) * r; let bi = 0; ang.forEach((v, q) => { if (ofK[q] > 0.5 && Math.abs(v - a) < Math.abs(ang[bi] - a)) bi = q; }); const nn = nor[bi], ux = [-nn[1], nn[0]], s0 = ux[0] < 0 ? -1 : 1, b = P.length / 3; for (const [sx, y, u, v] of [[-1, 0.75, 0, 0], [1, 0.75, 1, 0], [1, 3.65, 1, 1], [-1, 3.65, 0, 1]]) { P.push(cx + ux[0] * s0 * w * sx, y, cz + ux[1] * s0 * w * sx); UV.push((k + u) / 3, v); NN.push(-nn[0], 0, -nn[1]); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NN), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(UV), 2)); g.setIndex(I); const m = new THREE.Mesh(g, mat('precision highp float; precision highp int; in vec3 position; in vec3 normal; in vec2 uv; uniform mat4 projectionMatrix, viewMatrix; out vec3 vP; out vec3 vN; out vec2 vU; void main(){ vP=position; vN=normal; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', COMMON + 'in vec3 vP; in vec3 vN; in vec2 vU; out vec4 o; uniform sampler2D uTx; void main(){ float a=texture(uTx,vU).a; o=vec4(tone(vec3(.78)*light(vP,normalize(vN),1.)),a*.92); }', { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, { uTx: { value: tx } })); m.frustumCulled = false; m.renderOrder = 4; out.group.add(m); }

    // 観客
    const quad = new THREE.InstancedBufferGeometry(); quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), 2)); quad.setIndex([0, 1, 2, 0, 2, 3]); const atlas = crowdAtlas(THREE);
    const crowd = (P, C, M, live) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad.attributes.position); g.setIndex(quad.index); g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(C), 4)); g.setAttribute('aMisc', new THREE.InstancedBufferAttribute(new Float32Array(M), 3)); g.instanceCount = P.length / 4; const m = new THREE.Mesh(g, mat(CROWD_VS, CROWD_FS, { side: THREE.DoubleSide }, { uAtlas: { value: atlas }, uLive: { value: live ? 1 : 0 } })); m.frustumCulled = false; return m; };
    out.group.add(crowd(pos, col, mis, false)); out.liveCrowd = crowd(lp, lc, lm, true);

    // 建物
    const bg = new THREE.InstancedBufferGeometry(), bx = new THREE.BoxBufferGeometry(1, 1, 1); bg.index = bx.index; bg.setAttribute('position', bx.attributes.position); bg.setAttribute('normal', bx.attributes.normal); bg.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(bl.flatMap(b => [b[0], b[1], b[5], b[6]])), 4)); bg.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(bl.flatMap(b => [b[2], b[3], b[4]])), 3)); bg.instanceCount = bl.length;
    const city = new THREE.Mesh(bg, mat(`precision highp float; precision highp int; in vec3 position; in vec3 normal; in vec4 aB; in vec3 aS; uniform mat4 projectionMatrix, viewMatrix; out vec3 vP; out vec3 vN; out vec3 vL; out float vR; void main(){ vec3 q=position*aS+vec3(0.,aS.y*.5,0.); float c=cos(aB.z),s=sin(aB.z); vec3 w=vec3(q.x*c+q.z*s,q.y-.4,-q.x*s+q.z*c)+vec3(aB.x,0.,aB.y); vP=w; vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c); vL=vec3(abs(normal.x)>.5?q.z:q.x,q.y,abs(normal.y)); vR=aB.w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, COMMON + `in vec3 vP; in vec3 vN; in vec3 vL; in float vR; out vec4 o; void main(){ vec3 n=normalize(vN); vec3 c=mix(vec3(.23,.235,.25),vec3(.30,.235,.18),h11(vR*91.)); c*=.55+.75*h11(vR*17.); vec2 g=vec2(vL.x/1.7,vL.y/2.7); vec2 f=fract(g); float win=step(.2,f.x)*step(f.x,.82)*step(.3,f.y)*step(f.y,.8)*step(vL.z,.5)*step(2.5,vL.y); float on=step(.62+.30*h11(vR*41.),h21(floor(g)+vR*113.)); vec3 l=mix(uGnd,uSky,n.y*.5+.5)*(uDay>.5?1.:.22)+(uDay>.5?uSunCol*max(dot(n,uSun),0.)*.9:vec3(0.)); vec3 e=vec3(0.); if(uDay>.5) c=mix(c,vec3(.075,.10,.14),win*.85); else { e=mix(vec3(1.0,.70,.36),vec3(.72,.86,1.0),step(.72,h21(floor(g)+vR*7.)))*win*on*.17*(.35+.65*h21(floor(g)*1.7+vR)); } vec3 q=c*l+e; o=vec4(tone(mix(haze(q,vP),uHaze,uDay>.5?.14:.10)),1.); }`)); city.frustumCulled = false; out.group.add(city);

    // 照明の灯具（丸）と、夜のにじみ
    const lg = new THREE.InstancedBufferGeometry(), cg = new THREE.CircleBufferGeometry(0.68, 14); lg.index = cg.index; lg.setAttribute('position', cg.attributes.position); lg.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(lampPos.flatMap(l => [l.x, l.y, l.z])), 3)); lg.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(lampPos.flatMap(l => [l.yaw, l.tilt])), 2)); lg.instanceCount = lampPos.length;
    const lamps = new THREE.Mesh(lg, mat(`precision highp float; precision highp int; in vec3 position; in vec3 aP; in vec2 aR; uniform mat4 projectionMatrix, viewMatrix; out vec3 vP; out vec2 vQ; void main(){ float t=aR.y,c=cos(aR.x),s=sin(aR.x); vec3 q=vec3(position.x,position.y*cos(t),position.y*sin(t)); vec3 w=aP+vec3(q.x*c+q.z*s,q.y,-q.x*s+q.z*c); vP=w; vQ=position.xy/.68; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, COMMON + `in vec3 vP; in vec2 vQ; out vec4 o; void main(){ float r=length(vQ); vec3 c=uDay>.5?mix(vec3(.62,.66,.70),vec3(.20,.22,.25),smoothstep(.55,1.,r)):mix(vec3(7.,7.2,7.4),vec3(2.2,2.4,2.7),smoothstep(.3,1.,r)); o=vec4(tone(c),1.); }`, { side: THREE.DoubleSide })); lamps.frustumCulled = false; out.group.add(lamps);
    if (night) { const hp = [], hi = []; LAMPS.forEach((l, k) => { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(c => hp.push(l[0], l[1], l[2], c[0], c[1])); hi.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); }); const hg = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(new Float32Array(hp), 5); hg.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); hg.setAttribute('aC', new THREE.InterleavedBufferAttribute(ib, 2, 3)); hg.setIndex(hi);
      const halo = new THREE.Mesh(hg, mat(`precision highp float; precision highp int; in vec3 position; in vec2 aC; uniform mat4 projectionMatrix, viewMatrix; out vec2 vC; void main(){ vC=aC; vec4 v=viewMatrix*vec4(position,1.); v.xy+=aC*vec2(27.,23.); gl_Position=projectionMatrix*v; }`, COMMON + `in vec2 vC; out vec4 o; void main(){ float r=length(vC); float a=pow(max(1.-r,0.),2.6)*.30+pow(max(1.-length(vC*vec2(1.6,2.5)),0.),1.6)*.42; o=vec4(vec3(.78,.86,1.)*a,1.); }`, { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor })); halo.frustumCulled = false; halo.renderOrder = 5; out.group.add(halo); }

    // 空
    const sky = new THREE.Mesh(new THREE.SphereBufferGeometry(1100, 32, 20), mat(`precision highp float; precision highp int; in vec3 position; uniform mat4 projectionMatrix, viewMatrix; uniform vec3 uCam; out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+vec3(uCam.x,0.,uCam.z),1.); gl_Position=p; }`, COMMON + `in vec3 vD; out vec4 o; void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec3 c; if(uDay>.5){ c=mix(vec3(.56,.73,.93),vec3(.085,.235,.62),pow(smoothstep(0.,.5,h),.55)); vec2 q=d.xz/(h+.13); float n=fbm(q*1.15+vec2(3.,8.)); float m=fbm(q*3.1+n*2.); float cl=smoothstep(.50,.74,n*.72+m*.34); vec3 cc=mix(vec3(.74,.79,.87),vec3(1.12,1.10,1.06),smoothstep(.35,.75,m)); c=mix(c,cc,cl*.86*smoothstep(.0,.10,h)); } else { c=mix(vec3(.014,.020,.044),vec3(.0030,.0055,.016),pow(smoothstep(0.,.5,h),.6)); c+=vec3(.030,.019,.017)*exp(-h*13.); vec2 q=d.xz/(h+.18); c+=vec3(.0065,.0075,.013)*smoothstep(.42,.8,fbm(q*1.3+5.))*smoothstep(0.,.2,h); vec2 s=floor(d.xz/(h+.4)*170.); float st=step(.9972,h21(s))*smoothstep(.12,.4,h); c+=st*.10*h21(s+3.); } c+=(h21(gl_FragCoord.xy+uSeed)-.5)*.0016; o=vec4(tone(c),1.); }`, { side: THREE.BackSide, depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = -10; out.group.add(sky);
    return out;
  }
  root.MatchStadium = { build, COMMON, LAMPS, lin, Geo, rng };
})(typeof window !== 'undefined' ? window : globalThis);
