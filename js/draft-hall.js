// ドラフト会議の会場（画像は使わず、その場で計算して描く）
// ・ホテルの宴会場：灰色の壁に大きなモニター、赤いじゅうたんのステージ、白い抽選台、白いクロスの球団席、手前に観客の椅子
// ・形を置いて、照明とモニターの光が当たる量を1画素ずつ計算し、2枚の絵に焼く
//   a：会場の照明だけの絵 ／ l：モニターが白く光ったときに当たる光の絵
// ・WebGL が使えない端末では、同じ配置を面とぼかしで描く
(function () {
  const VERT = 'attribute vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }';
  const FRAG = (S, bare) => `precision highp float;
uniform vec2 uRes; uniform vec2 uCss; uniform vec4 uCam; // 消失点x,y（CSSの画素） 焦点距離 目の高さ
uniform vec4 uLed; // モニター x0,x1,y0,y1（m）
uniform float uMode; uniform vec4 uLamp; // 天井の灯り：1列目と2列目の高さ、壁の幅、奥行き
const float ZW=18., ZB=24., S0=9.2, S1=14.8, SY=.46; // 壁、奥の壁、ステージの手前と奥、ステージの高さ
float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=h1(vec3(i,1.)),b=h1(vec3(i+vec2(1.,0.),1.)),c=h1(vec3(i+vec2(0.,1.),1.)),d=h1(vec3(i+1.,1.)); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
struct H{ float t; vec3 n; float m; vec2 q; };
void box(vec3 ro,vec3 rd,vec3 lo,vec3 hi,float m,inout H h){ vec3 a=(lo-ro)/rd,b=(hi-ro)/rd,mn=min(a,b),mx=max(a,b); float t0=max(max(mn.x,mn.y),mn.z),t1=min(min(mx.x,mx.y),mx.z); if(t0<t1&&t0>1e-3&&t0<h.t){ h.t=t0; h.m=m; h.n=t0==mn.x?vec3(-sign(rd.x),0.,0.):t0==mn.y?vec3(0.,-sign(rd.y),0.):vec3(0.,0.,-sign(rd.z)); vec3 p=ro+rd*t0; h.q=t0==mn.x?p.zy:t0==mn.y?p.xz:p.xy; } }
void ell(vec3 ro,vec3 rd,vec3 c,vec3 r,float m,inout H h){ vec3 o=(ro-c)/r,d=rd/r; float A=dot(d,d),B=dot(o,d),C=dot(o,o)-1.,D=B*B-A*C; if(D<0.)return; float t=(-B-sqrt(D))/A; if(t>1e-3&&t<h.t){ h.t=t; h.m=m; h.n=normalize((o+d*t)/r); h.q=vec2(0.); } }
// 抽選台：白い布を張った、上へ開く八角の台。面は平ら
void stand(vec3 ro,vec3 rd,vec3 c,float hh,float r0,float r1,float m,inout H h){ vec3 o=ro-c; float k=(r1-r0)/hh,a=-1e5,b=1e5; vec3 n=vec3(0.); vec2 q=vec2(0.);
  for(int i=0;i<10;i++){ vec3 N; float D; if(i<8){ float t=float(i)*.785398; N=vec3(sin(t),-k,-cos(t)); D=r0; } else if(i==8){ N=vec3(0.,1.,0.); D=hh; } else { N=vec3(0.,-1.,0.); D=0.; } float dn=dot(rd,N),s=(D-dot(o,N)); if(abs(dn)<1e-6){ if(s<0.) return; continue; } float t=s/dn; if(dn<0.){ if(t>a){ a=t; n=N; q=vec2(float(i),0.); } } else b=min(b,t); }
  if(a<b&&a>1e-3&&a<h.t){ h.t=a; h.m=m; h.n=normalize(n); h.q=q; } }
// 球団の席：白いクロスの机と、奥に座る人
void seat(vec3 ro,vec3 rd,vec3 c,float sid,inout H h){
  vec3 lo=c-vec3(1.25,0.,.95),hi=c+vec3(1.25,1.60,1.3); vec3 a=(lo-ro)/rd,b=(hi-ro)/rd,mn=min(a,b),mx=max(a,b); if(max(max(mn.x,mn.y),mn.z)>min(min(mx.x,mx.y),mx.z)) return;
  box(ro,rd,c-vec3(.95,0.,.5),c+vec3(.95,.74,.5),6.,h);
  for(int k=0;k<3;k++){ float i=float(k)-1.; float r=h1(vec3(i,sid,3.)),r2=h1(vec3(i,sid,7.)); vec3 p=c+vec3(i*.62+(r-.5)*.1,0.,.86+(r2-.5)*.1); float hy=1.24+(r-.5)*.06;
    ell(ro,rd,p+vec3(0.,hy+.02,.035),vec3(.088,.115,.10),4.,h); ell(ro,rd,p+vec3(0.,hy-.02,-.015),vec3(.078,.115,.092),7.,h); ell(ro,rd,p+vec3(0.,.80,0.),vec3(.215,.33,.135),5.,h); ell(ro,rd,p+vec3(0.,1.015,.005),vec3(.225,.075,.10),5.,h); ell(ro,rd,p+vec3(0.,1.00,-.085),vec3(.030,.085,.055),9.,h); box(ro,rd,p+vec3(-.23,.1,.20),p+vec3(.23,.98,.25),8.,h); }
  box(ro,rd,c+vec3(-.14,.74,-.40),c+vec3(.14,.98,-.38),9.,h); // 球団名の札
}
// 観客の椅子（黒い背もたれ・赤い座面）と、座っている人の後ろ姿
void chairs(vec3 ro,vec3 rd,float z,float ox,float sid,inout H h){
  // 椅子の高さと奥行きの範囲を通らない光線は、ここで省く（計算の大半が要らなくなる）
  float a0=(z-.02-ro.z)/rd.z,a1=(z+.52-ro.z)/rd.z,b0=-ro.y/rd.y,b1=(1.42-ro.y)/rd.y; float t0=max(max(min(a0,a1),min(b0,b1)),0.),t1=min(min(max(a0,a1),max(b0,b1)),h.t); if(t0>t1) return;
  float P=.60,x=ro.x+rd.x*(t0+min(t1,t0+.6))*.5-ox,ci=floor(x/P+.5);
  for(int k=-1;k<=1;k++){ float i=ci+float(k),cx=ox+i*P,r=h1(vec3(i,sid,11.)),r2=h1(vec3(i,sid,17.));
    box(ro,rd,vec3(cx-.225,.50,z),vec3(cx+.225,.93,z+.045),14.,h); box(ro,rd,vec3(cx-.20,.93,z+.004),vec3(cx+.20,.955,z+.041),14.,h); box(ro,rd,vec3(cx-.225,.42,z+.05),vec3(cx+.225,.49,z+.48),13.,h);
    box(ro,rd,vec3(cx-.215,0.,z+.01),vec3(cx-.19,.5,z+.035),11.,h); box(ro,rd,vec3(cx+.19,0.,z+.01),vec3(cx+.215,.5,z+.035),11.,h);
    if(r>.42){ float hy=1.21+(r2-.5)*.08,px=cx+(r2-.5)*.06,tl=(r-.7)*.06; ell(ro,rd,vec3(px+tl,hy,z+.16),vec3(.086,.118,.10),4.,h); ell(ro,rd,vec3(px+tl*.5,hy-.14,z+.15),vec3(.055,.08,.058),7.,h); ell(ro,rd,vec3(px,.82,z+.17),vec3(.215,.27,.12),r2>.5?5.:15.,h); } }
}
void scene(vec3 ro,vec3 rd,inout H h){
  float t=-ro.y/rd.y; if(rd.y<0.&&t<h.t){ h.t=t; h.n=vec3(0.,1.,0.); h.m=1.; h.q=(ro+rd*t).xz; }
  t=(ZB-ro.z)/rd.z; if(rd.z>0.&&t<h.t){ h.t=t; h.n=vec3(0.,0.,-1.); h.m=2.; h.q=(ro+rd*t).xy; }
  t=(sign(rd.x)*20.-ro.x)/rd.x; if(t>0.&&t<h.t){ h.t=t; h.n=vec3(-sign(rd.x),0.,0.); h.m=2.; h.q=(ro+rd*t).zy; }
  t=(26.-ro.y)/rd.y; if(rd.y>0.&&t<h.t){ h.t=t; h.n=vec3(0.,-1.,0.); h.m=10.; h.q=(ro+rd*t).xz; }
  float pw=uLed.y+1.5; box(ro,rd,vec3(-pw,0.,ZW),vec3(pw,uLed.w+9.,ZW+.5),3.,h); box(ro,rd,vec3(-12.5,0.,ZW+.12),vec3(12.5,3.7,ZW+.6),3.,h); // 壁（中央が高い）
  box(ro,rd,vec3(uLed.x-.07,uLed.z-.07,ZW-.10),vec3(uLed.y+.07,uLed.w+.07,ZW),16.,h); // モニターの枠
  box(ro,rd,vec3(-5.4,0.,S0),vec3(5.4,SY,S1),12.,h); box(ro,rd,vec3(-6.5,0.,11.),vec3(6.5,SY*.5,13.2),12.,h); // ステージと段
  ${bare ? '' : 'stand(ro,rd,vec3(0.,SY,12.),.86,.27,.38,18.,h); box(ro,rd,vec3(-.21,SY+.86,11.79),vec3(.21,SY+1.27,12.21),19.,h);'} // 抽選台と箱
  for(int k=0;k<5;k++){ float i=float(k); float x=i<1.?2.15:i<2.?4.75:i<3.?7.3:i<4.?8.6:10.2,z=i<2.?16.3:i<3.?15.6:i<4.?13.4:16.4; seat(ro,rd,vec3(x,0.,z),i+1.,h); seat(ro,rd,vec3(-x,0.,z),i+20.,h); }
  ${bare ? '' : `chairs(ro,rd,6.5,.12,1.,h); chairs(ro,rd,5.3,-.17,2.,h); chairs(ro,rd,4.2,.10,3.,h);
  float px=ro.x+rd.x*(8.1-ro.z)/rd.z,ci=floor(px/2.3+.5); box(ro,rd,vec3(ci*2.3-.026,0.,8.07),vec3(ci*2.3+.026,.98,8.12),20.,h); box(ro,rd,vec3(-20.,.86,8.085),vec3(20.,.915,8.095),13.,h);`} // 仕切りの赤い帯
}
float occ(vec3 p,vec3 l){ vec3 d=l-p; H h; h.t=.995; h.m=0.; scene(p,d,h); return h.m>0.5&&h.t<.995?0.:1.; }
vec3 albedo(H h,vec3 p){ float m=h.m;
  if(m<1.5){ vec2 q=vec2(h.q.x+h.q.y*.55,h.q.y-h.q.x*.18); vec2 g=abs(fract(q*vec2(.62,.9))-.5); float ln=smoothstep(.455,.485,max(g.x,g.y)); vec2 g2=abs(fract(q*vec2(.31,.45)+.25)-.5); float b=smoothstep(.40,.42,max(g2.x,g2.y)); vec3 c=mix(vec3(.020,.024,.034),vec3(.030,.050,.080),b*.8); return mix(c,vec3(.17,.125,.055),ln*.75)*(.8+.4*n2(h.q*22.)); }
  if(m<2.5) return vec3(.018,.017,.020); if(m<3.5){ float a=n2(h.q*7.)*.5+n2(h.q*31.)*.5; float s=smoothstep(.0,.03,abs(fract(h.q.x*.5)-.5)-.0)*.0; return vec3(.36,.335,.295)*(.84+.32*a)-s; }
  if(m<4.5) return vec3(.016,.013,.012); if(m<5.5) return vec3(.024,.026,.034); if(m<6.5) return vec3(.80,.79,.77); if(m<7.5) return vec3(.50,.34,.25); if(m<8.5) return vec3(.72,.70,.67); if(m<9.5) return vec3(.80,.80,.80);
  if(m<10.5){ vec2 g=abs(fract(vec2(h.q.x+h.q.y,h.q.x-h.q.y)*.42)-.5); return vec3(.030,.026,.027)*(1.-.5*smoothstep(.45,.49,max(g.x,g.y))); }
  if(m<11.5) return vec3(.05); if(m<12.5) return h.n.y>.5?vec3(.36,.014,.012)*(.86+.28*n2(h.q*46.)):vec3(.30,.012,.010); if(m<13.5) return vec3(.40,.022,.018); if(m<14.5) return vec3(.018,.017,.018); if(m<15.5) return vec3(.060,.050,.048); if(m<16.5) return vec3(.01); if(m<17.5) return vec3(.16,.075,.068);
  if(m<18.5) return vec3(.86,.855,.84); if(m<19.5) return vec3(.88); return vec3(.30); }
float rectE(vec3 p,vec3 n){ if(p.z>ZW-.12) return 0.; float z=ZW-.11; vec3 v0=normalize(vec3(uLed.x,uLed.z,z)-p),v1=normalize(vec3(uLed.x,uLed.w,z)-p),v2=normalize(vec3(uLed.y,uLed.w,z)-p),v3=normalize(vec3(uLed.y,uLed.z,z)-p); vec3 s=vec3(0.);
  s+=normalize(cross(v0,v1)+1e-6)*acos(clamp(dot(v0,v1),-.9999,.9999)); s+=normalize(cross(v1,v2)+1e-6)*acos(clamp(dot(v1,v2),-.9999,.9999)); s+=normalize(cross(v2,v3)+1e-6)*acos(clamp(dot(v2,v3),-.9999,.9999)); s+=normalize(cross(v3,v0)+1e-6)*acos(clamp(dot(v3,v0),-.9999,.9999)); if(s.z<0.) s=-s; float L=length(s)/6.2832,c=dot(normalize(s),n); return max(0.,L*(L+c)/(L+1.)); }
vec3 spot(vec3 p,vec3 n,vec3 l,vec3 at,float inr,float otr,vec3 col){ vec3 d=l-p; float r2=dot(d,d); d/=sqrt(r2); float k=smoothstep(otr,inr,dot(-d,normalize(at-l)))*max(0.,dot(n,d)); return k>.001?col*k/r2*occ(p+n*.004,l):vec3(0.); }
vec3 house(H h,vec3 p,vec3 n,vec3 rnd){ vec3 j=(rnd-.5)*.8; vec3 c=vec3(1.,.93,.86)*(.012+.012*max(0.,n.y));
  c+=spot(p,n,vec3(-3.2,15.5,6.)+j,vec3(-.3,SY,12.4),.985,.78,vec3(1.,.95,.88)*58.); c+=spot(p,n,vec3(3.4,15.5,6.4)+j.yzx,vec3(.3,SY,12.2),.985,.78,vec3(1.,.95,.88)*58.); // ステージ
  c+=spot(p,n,vec3(0.,16.,8.4)+j*.5,vec3(0.,SY+.8,12.),.9965,.9900,vec3(1.,.98,.95)*170.); if(h.m>17.5) c+=spot(p,n,vec3(-1.6,5.2,5.)+j*.4,vec3(0.,SY+.7,12.),.99,.95,vec3(1.,.98,.95)*30.); // 抽選台
  if(h.m>2.5&&h.m<3.5) c+=vec3(1.,.93,.83)*(.30+.10*smoothstep(5.,1.2,p.y))*(.90+.10*cos(p.x*.9))*(abs(p.x)>uLed.y+1.55?.72:1.); // 壁。むらなく照らす
  if(p.z<17.6&&(p.z>14.9||abs(p.x)>5.5)) c+=spot(p,n,vec3(p.x*.9+j.x,14.2,12.4+j.z),vec3(p.x,.7,15.6),.92,.72,vec3(1.,.95,.88)*24.); // 球団の席
  if(p.z<9.) c+=spot(p,n,vec3(j.x*2.,15.5,11.5),vec3(0.,.6,5.4),.92,.70,vec3(1.,.92,.86)*11.); // 観客の席
  if(h.m>1.5&&h.m<2.5&&p.y<14.) c+=vec3(1.,.97,.98)*(1.10+.55*sin(p.x*7.+sin(p.x*1.9)*2.2))*(.75+.25*smoothstep(12.,3.,p.y)); // 奥の幕のひだ
  // 赤いステージからの照り返し
  { vec3 d=vec3(clamp(p.x,-4.6,4.6),SY,clamp(p.z,S0+.4,S1-.4))-p; float r2=dot(d,d)+.8; d/=sqrt(r2); if(p.y>SY+.01||p.z<S0) c+=vec3(1.,.07,.04)*.24*max(0.,dot(n,d))*max(0.,-d.y+.15)/r2*4.; }
  return c; }
vec3 fold(vec3 x){ return x*(2.51*x+.03)/(x*(2.43*x+.59)+.14); }
vec3 lamps(vec3 ro,vec3 rd){ // 天井の小さな灯り（白い丸が2列。壁の上には出さない）
  vec3 c=vec3(0.); for(int r=0;r<2;r++){ float y=r==0?uLamp.x:uLamp.y,z=uLamp.w; float t=(z-ro.z)/rd.z; vec3 p=ro+rd*t; float P=r==0?.92:1.18,i=floor(p.x/P+.5); float on=h1(vec3(i,float(r),2.)),lx=i*P+(on-.6)*.3; if(on<.34||abs(lx)<uLamp.z+.14) continue; float d=length(vec2(p.x-lx,(p.y-y)*1.25)); c+=vec3(1.,.97,.92)*((1.-smoothstep(.085,.115,d))*1.7); } return c; }
vec3 shade(vec3 ro,vec3 rd,vec3 rnd){ H h; h.t=1e4; h.m=0.; scene(ro,rd,h); vec3 p=ro+rd*h.t; vec3 c=vec3(0.); if(h.m<.5) return c;
  if(h.m>15.5&&h.m<16.5&&h.n.z<-.5&&p.x>uLed.x&&p.x<uLed.y&&p.y>uLed.z&&p.y<uLed.w) return uMode>.5?vec3(1.):vec3(0.);
  vec3 n=h.n; if(h.m>5.5&&h.m<6.5&&h.n.y<.5){ float w=cos(h.q.x*19.+sin(h.q.x*5.)*2.)*.42*smoothstep(.74,.35,h.q.y); n=normalize(n+(abs(h.n.z)>.5?vec3(w,0.,0.):vec3(0.,0.,w))); } // クロスのひだ
  vec3 al=albedo(h,p),q=p+h.n*.004; if(uMode<.5){ c=al*house(h,q,n,rnd); if(h.m>17.5&&h.m<19.5) c+=al*.05; if(h.m>9.5&&h.m<10.5) c+=lamps(ro,rd); else if(p.z>uLamp.w+.5&&h.m>1.5&&h.m<2.5) c+=lamps(ro,rd); }
  else { float e=rectE(q,n); if(e>1e-4){ vec3 l=vec3(mix(uLed.x,uLed.y,rnd.x),mix(uLed.z,uLed.w,rnd.y),ZW-.13); c=al*e*occ(q,l)*(h.m>11.5&&h.m<12.5?.55:1.15); } if(h.m<3.5&&h.m>2.5) c+=al*.05*exp(-.55*length(max(vec2(0.),abs(p.xy-vec2(0.,(uLed.z+uLed.w)*.5))-vec2(uLed.y,(uLed.w-uLed.z)*.5)))); }
  return c; }
void main(){ vec3 sum=vec3(0.); vec2 fc=gl_FragCoord.xy;
  for(int i=0;i<${S};i++){ float fi=float(i); vec3 r=vec3(h1(vec3(fc,fi*1.7+.3)),h1(vec3(fc.yx,fi*2.3+7.1)),h1(vec3(fc+3.7,fi*3.1+2.9)));
    vec2 st=vec2((fi+.5)/float(${S}),fract(fi*.6180340)); vec2 u=fract(st+vec2(h1(vec3(fc,9.)),h1(vec3(fc,5.)))); vec3 rn=vec3(u,r.z);
    vec2 px=(fc+vec2(fract(fi*.7548777+r.x*.3),fract(fi*.5698403+r.y*.3)))/uRes; vec2 css=vec2(px.x,1.-px.y)*uCss;
    vec3 ro=vec3(0.,uCam.w,0.),rd=vec3((css.x-uCam.x)/uCam.z,-(css.y-uCam.y)/uCam.z,1.);
    float an=6.2832*u.x,ra=sqrt(u.y)*.030; vec3 lens=vec3(cos(an)*ra,sin(an)*ra,0.); vec3 F=ro+rd*14.; ro+=lens; rd=normalize(F-ro); sum+=min(shade(ro,rd,rn),vec3(3.)); }
  vec3 c=sum/float(${S}); c=fold(c*1.15); c=pow(c,vec3(1./2.2)); c+=(h1(vec3(fc,1.))-.5)/255.; gl_FragColor=vec4(c,1.); }`;

  // 画面の大きさから、会場のカメラを決める（モニターの四角がぴったり重なる位置）。返す値は CSS の画素と m
  function layout(w, h, mon) {
    const D = 17.9, eye = 2.35, MW = 8.2, f = mon.w / MW * D, cx = mon.x + mon.w / 2, cy = mon.y + mon.h + mon.w * .118, k = D / f;
    const lz = 14, ly = y => eye + (cy - y) * lz / f; return { f, k, eye, lamp: [ly(h * .10), ly(h * .155), (MW / 2 + 1.5) * lz / 18 + .5, lz], cam: [cx, cy, f, eye], led: [-MW / 2, MW / 2, eye + (cy - mon.y - mon.h) * k, eye + (cy - mon.y) * k], at: (x, y, z) => [cx + x * f / z, cy + (eye - y) * f / z] };
  }
  // 抽選のステージに寄った画角（js/draft-crew.js の背景）。モニターの大きさと高さは上と同じ
  function stage(v) { const f = v.lens.ppm * 12, y0 = 2.35 + 8.2 * .118; return { f, k: 17.9 / f, eye: v.eye, lamp: [99, 99, 99, 14], cam: [v.lens.x, v.lens.y, f, v.eye], led: [-4.1, 4.1, y0, y0 + 8.2 * .89], at: (x, y, z) => [v.lens.x + x * f / z, v.lens.y + (v.eye - y) * f / z] }; }
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // 焼く。少しずつ進め、操作のじゃまをしない。opts: {w,h,mon,scale,samples,busy}（busy()：会場を映している間は true。1コマに使う時間を短くする）
  // ・頼んだ分が描き終わったのを見てから、次を頼む（溜めると、最後にまとめて待たされて画面が止まる）。描き終わるまでの時間から、次の量を決める
  // ・残りに15秒より長くかかりそうな端末では、やめて err.message を 'slow' にする
  function bake(opts) {
    const { w, h, mon, scale = 1.5, samples = 20 } = opts, W = Math.round(w * scale), H = Math.round(h * scale), L = opts.stage ? stage(opts.stage) : layout(w, h, mon); let stop = false;
    const done = new Promise((ok, ng) => {
      const cv = mk(W, H), opt = { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'low-power' }, gl = cv.getContext('webgl2', opt) || cv.getContext('webgl', opt); if (!gl) { ng(new Error('webgl')); return; }
      const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT); if (!hp || hp.precision < 20) { ng(new Error('precision')); return; }
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram(); const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG(samples, !!opts.stage)); gl.attachShader(pr, vs); gl.attachShader(pr, fs); const par = gl.getExtension('KHR_parallel_shader_compile'); gl.linkProgram(pr); const born = performance.now();
      const free = () => { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); };
      const begin = () => {
      if (stop) { free(); ng(new Error('stop')); return; } if (par && !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR) && performance.now() - born < 8000) { setTimeout(begin, 30); return; } // 下ごしらえが済むまで、待たずに抜ける
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { ng(new Error('shader ' + (gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(pr) || '').slice(0, 300))); free(); return; }
      gl.useProgram(pr); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const ap = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
      const U = n => gl.getUniformLocation(pr, n); gl.viewport(0, 0, W, H); gl.uniform2f(U('uRes'), W, H); gl.uniform2f(U('uCss'), w, h); gl.uniform4f(U('uCam'), ...L.cam); gl.uniform4f(U('uLed'), ...L.led); gl.uniform4f(U('uLamp'), ...L.lamp); gl.enable(gl.SCISSOR_TEST);
      const T = opts.tile || 40, tiles = []; for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) tiles.push([x, y]); const outA = mk(W, H), outL = mk(W, H); let mode = 0, i = 0, n = 1, lap = 0; const dot = new Uint8Array(4); gl.uniform1f(U('uMode'), 0);
      let mark = null, t0 = 0, i0 = 0; const fence = !!gl.fenceSync, done1 = () => { if (!fence) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); return true; } if (gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED) return false; gl.deleteSync(mark); return true; };
      const step = () => { if (stop) { free(); ng(new Error('stop')); return; }
        if (i > i0) { if (!done1()) { if (performance.now() - t0 > 20000) { free(); ng(new Error('slow')); return; } requestAnimationFrame(step); return; }
          const ms = performance.now() - t0, one = ms / (i - i0), calm = !(opts.busy && opts.busy()); i0 = i; // 1コマ（約17ミリ秒）で戻ってきたら増やし、2コマより長ければ減らす。会場を映している間は、増やす量を抑える
          if (lap++) { n = ms < 25 ? Math.min(calm ? 60 : 24, n + Math.max(1, n >> 2)) : ms > 42 ? Math.max(1, n >> 1) : n; if (lap > 12 && one * (tiles.length * (2 - mode) - i) > 25000) { free(); ng(new Error('slow')); return; } } }
        if (i >= tiles.length) { (mode ? outL : outA).getContext('2d').drawImage(cv, 0, 0); if (mode) { free(); ok({ a: outA, l: outL, w: W, h: H }); return; } mode = 1; i = 0; i0 = 0; gl.uniform1f(U('uMode'), 1); }
        t0 = performance.now(); for (let k = 0; k < n && i < tiles.length; k++, i++) { gl.scissor(tiles[i][0], tiles[i][1], T, T); gl.drawArrays(gl.TRIANGLES, 0, 3); } if (fence) mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
        requestAnimationFrame(step); };
      requestAnimationFrame(step); };
      begin();
    });
    return { done, cancel: () => { stop = true; }, layout: L };
  }

  // WebGL が使えないとき・計算が終わるまでの間：同じ配置を面とぼかしで描く
  function plain(opts) {
    const { w, h, mon } = opts, a = mk(w, h), l = mk(w, h), A = a.getContext('2d'), q = l.getContext('2d'), L = opts.stage ? stage(opts.stage) : layout(w, h, mon), P = L.at; const lin = (y0, y1, s) => { const g = A.createLinearGradient(0, y0, 0, y1); s.forEach(([p, c]) => g.addColorStop(p, c)); return g; }, poly = (pts, c) => { A.fillStyle = c; A.beginPath(); pts.forEach((p, i) => i ? A.lineTo(...p) : A.moveTo(...p)); A.closePath(); A.fill(); };
    A.fillStyle = '#1b1a1d'; A.fillRect(0, 0, w, h); const [x0, y0] = P(-5.6, L.led[3] + 9, 18), [x1, y1] = P(5.6, 0, 18); A.fillStyle = lin(y0, y1, [[0, '#6d665b'], [1, '#7d7567']]); A.fillRect(x0, y0, x1 - x0, y1 - y0); const [v0, u0] = P(-12.5, 3.7, 18), [v1] = P(12.5, 0, 18); A.fillStyle = lin(y0, y1, [[0, '#6d665b'], [1, '#7d7567']]); A.fillRect(v0, u0, v1 - v0, y1 - u0);
    A.fillStyle = '#0d0f16'; A.fillRect(0, y1, w, h - y1); [2.15, 4.75].forEach(x => [-1, 1].forEach(s => { const p = P(s * x - .95, .74, 15.8), r = P(s * x + .95, 0, 15.8); A.fillStyle = '#b9b6b1'; A.fillRect(p[0], p[1], r[0] - p[0], r[1] - p[1]); }));
    poly([P(-5.4, .46, 14.8), P(5.4, .46, 14.8), P(5.4, .46, 9.2), P(-5.4, .46, 9.2)], lin(P(0, .46, 14.8)[1], P(0, .46, 9.2)[1], [[0, '#b3261b'], [1, '#8e1c14']])); poly([P(-5.4, .46, 9.2), P(5.4, .46, 9.2), P(5.4, 0, 9.2), P(-5.4, 0, 9.2)], '#3b0b09'); if (!opts.stage) { poly([P(-.38, 1.32, 12), P(.38, 1.32, 12), P(.27, .46, 12), P(-.27, .46, 12)], '#e4e0d8'); poly([P(-.21, 1.73, 11.8), P(.21, 1.73, 11.8), P(.21, 1.32, 11.8), P(-.21, 1.32, 11.8)], '#f6f4f0');
    [[6.5, .12], [5.3, -.17], [4.2, .1]].forEach(([z, o], r) => { for (let i = -9; i <= 9; i++) { const p = P(o + i * .6 - .225, .95, z), s = P(o + i * .6 + .225, .5, z); A.fillStyle = ['#121013', '#0d0c0e', '#080708'][r]; A.fillRect(p[0], p[1], s[0] - p[0], s[1] - p[1]); } }); }
    q.fillStyle = '#000'; q.fillRect(0, 0, w, h); q.fillStyle = '#fff'; { const m0 = P(L.led[0], L.led[3], 17.9), m1 = P(L.led[1], L.led[2], 17.9); q.fillRect(m0[0], m0[1], m1[0] - m0[0], m1[1] - m0[1]); } return { a, l, w, h };
  }
  window.DraftHall = { bake, plain, layout };
})();
