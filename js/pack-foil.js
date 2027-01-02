// 高校野球パック：レアカードの箔（光らせ方）。カードの表に、傾きで変わる光を1点ずつ計算して重ねる
// 種類は、段と学校で決まる（同じ学校の同じ段は、いつも同じ光り方）。WebGL が使えない端末では、css/pack.css の .holo の帯に戻る
(function (root) {
  'use strict';
  const W = 630, H = 880, C = root.PackCore, NAME = ['ななめの光', '白球ミラー', '縦じま', '星くず', '氷のひび', '彫り金', '波紋', '虹の彫り', '黄金', '格子の光', '銀河の粒', 'いぶし金', '銀の波', '古い星'];
  const SET = { now: { 2: [0, 1, 2], 3: [3, 5], 4: [4, 6, 9], 5: [7, 10] }, old: { 2: [11, 12], 3: [12, 11], 4: [13], 5: [8] } };
  const VS = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 m;uniform float k,big;
const float U=6.2831853;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n*31.7+17.1));}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.6+ns(p*2.1+7.)*.28+ns(p*4.3+3.)*.12;}
vec3 rb(float x){return .5+.5*cos(U*(x+vec3(0.,.33,.67)));}
float w(float x,float n){return pow(.5+.5*cos(U*x),n);}
float sp(vec2 n,vec2 q,float s){vec2 d=n-q;return exp(-dot(d,d)*s);}
float box(vec2 p,vec2 a,vec2 b){vec2 s=smoothstep(a-1.5,a+1.5,p)*(1.-smoothstep(b-1.5,b+1.5,p));return s.x*s.y;}
void main(){
 vec2 p=v*vec2(${W}.,${H}.);vec2 q=m*1.05+(v-.5)*vec2(1.,1.25);vec4 c0=texture2D(t,v);vec3 c=c0.rgb,f=vec3(0.);float l=dot(c,vec3(.3,.59,.11));
 float ph=big>.5?box(p,vec2(22.,22.),vec2(608.,484.)):box(p,vec2(42.,94.),vec2(588.,466.)),ar=1.,dk=0.,d1=dot(p,vec2(.86,.5))/630.;
 if(k<.5){float x=d1*1.5-q.x*.9-q.y*.35;f=mix(rb(x*2.3),vec3(1.),.15)*w(x,4.)*.62+w(x+.12,30.)*.42;ar=ph;dk=.10;}
 else if(k<1.5){float s=54.;vec2 g=p/s;float r=floor(g.y);g.x+=mod(r,2.)*.5;vec2 i=floor(g),d=fract(g)-.5;float a=h1(i)*U,co=cos(a),si=sin(a);vec2 e=vec2(co*d.x-si*d.y,si*d.x+co*d.y);float rr=length(d),disc=1.-smoothstep(.41,.44,rr),sm=min(abs(length(e-vec2(.55,0.))-.40),abs(length(e+vec2(.55,0.))-.40)),se=1.-smoothstep(.012,.034,sm);
  float on=w(mod(i.x+i.y,2.)*.5+q.x*.62+q.y*.3+h1(i+3.)*.12,2.),st=se*step(.35,fract(atan(e.y,abs(e.x)-.55)*5.));f=mix(rb(h1(i)*.2+q.x*.8+q.y*.5+rr*.5),vec3(1.),.35)*disc*(1.-se)*(.10+.90*on);ar=(1.-ph)*.95;float ik=disc*ar*mix(.45,1.,1.-box(p,vec2(30.,26.),vec2(600.,846.)))*smoothstep(.35,.7,l);c*=1.-ik*smoothstep(.36,.41,rr)*.16;c=mix(c,vec3(.80,.20,.18),st*ik*.42);}
 else if(k<2.5){float i=floor(p.x/17.),u=fract(p.x/17.),r=h1(vec2(i,3.)),b=w(r*.55+q.x*.95+p.y/${H}.*.30,5.);f=rb(r*.5+p.y/900.+q.x*.8)*b*(.55+.45*smoothstep(0.,.25,u)*(1. - smoothstep(.75, 1.,u)))*.85+(1. - smoothstep(.0, .10,abs(u-.5)*1.4))*b*.30;ar=ph;dk=.12;}
 else if(k<3.5){for(int j=0;j<4;j++){float s=j==0?210.:j==1?112.:j==2?58.:27.,fj=float(j);vec2 g=p/s+fj*7.3,i=floor(g);for(int a=0;a<9;a++){vec2 o=i+vec2(mod(float(a),3.)-1.,floor(float(a)/3.)-1.),z=h2(o+fj*13.);if(z.x<.22)continue;float r=.12+.30*fract(z.y*7.7),d=length(g-o-.25-z*.5);
   if(d<r){float e=d/r,b=w(z.x*1.7+q.x*.7+q.y*.45,2.5);f=max(f,rb(z.y+q.x*.9+q.y*.4+e*.45)*(.10+.75*b)*(.45+.55*smoothstep(.55,1.,e))+vec3(1.)*smoothstep(.86,.96,e)*b*.35);}}}f+=rb(d1+q.x*.5)*w(d1*1.1-q.x*.8,2.)*.16;dk=.14;}
 else if(k<4.5){vec2 g=p/118.,i=floor(g);float a1=9.,a2=9.;vec2 id=vec2(0.);for(int a=0;a<9;a++){vec2 o=i+vec2(mod(float(a),3.)-1.,floor(float(a)/3.)-1.);float d=length(g-o-.08-h2(o)*.84);if(d<a1){a2=a1;a1=d;id=o;}else if(d<a2)a2=d;}
  vec2 n=(h2(id+5.)-.5)*2.3;float b=sp(n,q,1.5),e=a2-a1,an=h1(id)*U;f=rb(h1(id+9.)+dot(p,vec2(cos(an),sin(an)))/230.+q.x*.7)*(.06+.68*b)+vec3(.85,.95,1.)*(1.-smoothstep(.0,.035,e))*(.18+.6*b);dk=.12;}
 else if(k<5.5){vec2 g=p/165.;float e=.02,h=fb(g),x=fb(g+vec2(e,0.))-h,y=fb(g+vec2(0.,e))-h;vec2 n=normalize(vec2(x,y)+1e-5);float li=.5+.5*cos(h*U*31.),s=pow(abs(dot(n,normalize(q+vec2(.21,.13)))),3.),bd=w(d1*.9-q.x*.75-q.y*.3,2.);
  f=mix(vec3(.95,.66,.22),vec3(1.,.95,.76),li*s)*smoothstep(.25,.95,li)*(.12+.72*s)*(.38+.68*bd)+vec3(1.,.82,.45)*bd*.16;dk=.16;}
 else if(k<6.5){float a=length(p-vec2(70.,110.)),b=length(p-vec2(590.,300.)),d=length(p-vec2(230.,820.)),x=cos(a/7.5)+cos(b/7.5)+cos(d/7.5),y=.5+x/6.;f=rb(y*.55+q.x*.9+q.y*.5+d1*.5)*pow(y,2.2)*(.25+.80*w(d1*.8-q.x*.8-q.y*.35,1.8));dk=.14;}
 else if(k<7.5){vec2 o=p-vec2(315.,452.);float r=length(o),g=.5+.5*cos(r/2.7),an=pow(abs(dot(o/r,normalize(q+vec2(.17,.09)))),5.);vec3 z=rb(p.y/${H}.*2.3+p.x/${W}.*.9-q.x*.8-q.y*.6);f=mix(z,vec3(1.),.14)*(.15+.18*g+.62*g*an)+vec3(1.)*an*g*.12;dk=.06;}
 else if(k<8.5){vec2 o=p-vec2(315.,1010.);float r=length(o),a=atan(o.x,-o.y),fan=.5+.5*cos(a*150.),arc=.5+.5*cos(r/4.2),e=smoothstep(-.1,.1,sin(r/62.)*sin(a*15.)),g=mix(fan,arc,e),s=w(a*.8+r/900.-q.x*.85-q.y*.4+e*.18,3.);vec3 au=mix(vec3(.20,.10,.01),vec3(1.,.80,.34),pow(l,.8));au=mix(au,vec3(1.,.97,.82),smoothstep(.72,1.,l));c=mix(c,au,.30+.22*ph);f=mix(vec3(1.,.72,.22),vec3(1.,.97,.80),s)*(.06+.14*g+.66*g*s);dk=.02;}
 else if(k<9.5){vec2 g=vec2(p.x+p.y,p.x-p.y)/46.,i=floor(g),d=fract(g)-.5;vec2 n=abs(d.x)>abs(d.y)?vec2(sign(d.x),sign(d.x)):vec2(sign(d.y),-sign(d.y));n*=.52;n+=(h2(i)-.5)*.5;float b=sp(n,q,2.6),ed=1.-smoothstep(.0,.05,min(.5-abs(d.x),.5-abs(d.y)));f=rb((i.x*.13+i.y*.07)+q.x*.9+q.y*.4)*(.05+.66*b)+vec3(1.)*ed*(.06+.34*b);dk=.12;}
 else if(k<10.5){for(int j=0;j<3;j++){float s=j==0?6.5:j==1?11.:19.;vec2 g=p/s+float(j)*5.1,i=floor(g),z=h2(i),n=(h2(i+41.)-.5)*3.;float d=length(fract(g)-.2-z*.6),b=sp(n,q,j==2?16.:9.)*(1.-smoothstep(.22,.42,d));f+=mix(rb(z.x+q.x),vec3(1.),.45)*b*(j==2?1.3:.95);}float x=d1*1.2-q.x*.8-q.y*.4;f+=rb(x*2.+.2)*(.04+.26*w(x,3.));dk=.18;}
 else if(k<11.5){float u=dot(p,vec2(.42,-.91)),li=.5+.5*cos(u*U/6.5+ns(p/30.)*2.),x=d1*1.1-q.x*.85-q.y*.35,b=w(x,2.6);f=mix(vec3(.62,.38,.10),vec3(1.,.90,.62),b)*(.08+.34*li*(.3+b)+.52*b*(.55+.45*ns(p*vec2(.02,.4))));dk=.08;}
 else if(k<12.5){float a=length(p-vec2(-120.,300.)),b=length(p-vec2(760.,640.)),y=.5+.25*(cos(a/6.2)+cos(b/6.8)),x=d1*.9-q.x*.8-q.y*.4,s=w(x+y*.10,2.2);f=mix(vec3(.55,.50,.42),vec3(.98,.97,.92),s)*(.05+.55*pow(y,2.)*(.18+s));dk=.12;}
 else{for(int j=0;j<3;j++){float s=j==0?150.:j==1?84.:44.;vec2 g=p/s+float(j)*3.7,i=floor(g),z=h2(i+float(j)*11.),d=(fract(g)-.3-z*.4);if(z.x<.3)continue;float b=w(z.y*1.9+q.x*.75+q.y*.5,3.),r=length(d)*(2.6+z.x*2.),st=exp(-r*r*9.)+.9*exp(-abs(d.x)*70.)*exp(-abs(d.y)*9.)+.9*exp(-abs(d.y)*70.)*exp(-abs(d.x)*9.);f+=mix(vec3(1.,.70,.22),vec3(1.,.96,.80),st)*st*(.12+.95*b);}float x=d1*1.1-q.x*.8-q.y*.35;f+=vec3(1.,.76,.36)*(.05+.30*w(x,2.4))*(.7+.3*cos(dot(p,vec2(.42,.91))*U/7.));dk=.10;}
 // 文字のある所は弱く。暗いインクの上は光りにくい。写真の上は、強く傾けても写真が見えるように上限を下げる
 float tx=big>.5?mix(1.,.30,smoothstep(462.,520.,p.y))*mix(.55,1.,smoothstep(70.,120.,p.y)):mix(1.,.42,smoothstep(462.,520.,p.y));if(abs(k-1.)<.5)tx=.55;
 float fr=1.-box(p,vec2(22.,22.),vec2(608.,858.));tx=mix(tx,.9,fr);
 c*=1.-dk*ar*(1.-fr)*tx;f*=ar*tx*mix(mix(.42,.12,smoothstep(462.,520.,p.y)*(1.-fr)),1.,smoothstep(.02,.6,l));f=mix(f,f/(1.+f*(abs(k-5.)<.5||abs(k-6.)<.5||abs(k-12.)<.5?1.3:.5)),ph);c=1.-(1.-c)*(1.-clamp(f,0.,1.));
 vec2 gl=(v-.5-m*vec2(.55,.5)-vec2(0.,-.12))*vec2(.72,1.);c+=exp(-dot(gl,gl)*7.)*.13;
 gl_FragColor=vec4(clamp(c,0.,1.)*c0.a,c0.a);}`;
  let G = null, bad = false, gone = 0, now = null, raf = 0, idle = true, under = null; // under：大きく見る画面の下で、待っているカード
  const still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function gl() {
    if (G || bad) return G; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!g) { bad = true; return null; }
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); return o; }, p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) { bad = true; return null; }
    g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'a'); const a = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    g.bindTexture(g.TEXTURE_2D, g.createTexture()); [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]].forEach(([k, v]) => g.texParameteri(g.TEXTURE_2D, k, v)); g.viewport(0, 0, W, H);
    cv.addEventListener('webglcontextlost', () => { G = null; if (++gone > 3) bad = true; if (now) now.off(); }); return G = { cv, g, u: n => g.getUniformLocation(p, n), src: null };
  }
  const hash = s => { let h = 11; for (const c of String(s)) h = (h * 33 + c.codePointAt(0)) >>> 0; return h >>> 2; };
  // どの光り方か。優勝したことのある UR は、2校に1校が「黄金」
  function kindOf(c, r) { if (r < 2) return -1; const h = hash(c.id); if (!c.st && r === 5 && c.champ && h % 2) return 8; const L = SET[c.st ? 'old' : 'now'][r]; return L[(h >>> 1) % L.length]; }
  function draw(src, k, r, mx, my, fresh) {
    const o = gl(); if (!o) return null; const g = o.g; if (fresh || o.src !== src) { g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); o.src = src; }
    g.uniform2f(o.u('m'), mx, my); g.uniform1f(o.u('k'), k); g.uniform1f(o.u('big'), r >= 3 ? 1 : 0); g.drawArrays(g.TRIANGLES, 0, 3); return o.cv;
  }
  // 動かして見せる。out：重ねる canvas、src：カードの表
  function show(out, src, c, r) {
    const p = now; if (p) { p.off(); if (p.out !== out && p.out.isConnected) under = p; } const k = kindOf(c, r); if (k < 0 || !gl()) { out.style.display = 'none'; return false; } out.width = W; out.height = H; out.style.display = ''; const x = out.getContext('2d'), t0 = performance.now(); let mx = -1.1, my = -.6, tx = null, ty = 0, at = 0, dirty = true, last = 0, slow = 0;
    const S = now = { src, out, again: () => show(out, src, c, r), dirty() { dirty = true; }, to(a, b) { tx = a; ty = b; at = performance.now(); }, off() { if (now === S) now = null; cancelAnimationFrame(raf); } };
    const paint = () => { const g = draw(src, k, r, mx, my, dirty); dirty = false; if (!g) return; x.clearRect(0, 0, W, H); x.drawImage(g, 0, 0); };
    const loop = t => { if (now !== S) return; if (!out.isConnected) { const u = under; under = null; S.off(); if (u && u.out.isConnected) u.again(); return; } raf = requestAnimationFrame(loop); if (t - last < 30 || document.hidden) { if (document.hidden) last = t; return; } slow = last && t - last > 90 ? slow + 1 : 0; last = t; if (slow > 10) idle = false; if (!idle && !dirty && tx === null) return; if (!idle && t - at > 1600) tx = null; const s = (t - t0) / 1000; let gx, gy, e = .16;
      if (tx !== null && t - at < 1600) { gx = tx; gy = ty; } else if (s < 1.5) { const q = s / 1.5, z = q * q * (3 - 2 * q); gx = -1.1 + 2 * z; gy = -.6 + 1.1 * z; e = 1; } else { gx = Math.sin(s * .8 + .95) * .75; gy = Math.cos(s * .55) * .5; e = .05; } mx += (gx - mx) * e; my += (gy - my) * e; paint(); };
    if (still) { mx = -.22; my = -.18; paint(); S.to = (a, b) => { mx = a; my = b; paint(); }; S.dirty = () => { dirty = true; paint(); }; } else { paint(); raf = requestAnimationFrame(loop); } return true;
  }
  // 止まった絵に焼き込む（小さい一覧と、シェアの画像）
  function bake(cv, c, r) { const k = kindOf(c, r); if (k < 0) return; const g = draw(cv, k, r, -.2, -.16, true); if (!g) return; const x = cv.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(g, 0, 0, cv.width, cv.height); x.restore(); }
  root.PackFoil = { NAME, kindOf, name: (c, r) => NAME[kindOf(c, r)] || '', show, bake, draw, to: (x, y) => now && now.to(x, y), touch: cv => now && now.src === cv && now.dirty(), stop: () => now && now.off() };
})(window);
