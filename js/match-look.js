// 試合の立体表示：球場の質感を足す（確認用ページ match-3d.html だけで読む）
// ・js/match-stadium.js が作った材質の計算に、汚れ・雨だれ・すり傷・砂の粒を書き足す。形・動き・光はそのまま
// ・球場は最初に一度だけ焼き込むので、毎回描く重さは変わらない（増えるのは焼き込みの時間だけ）
(function (root) {
  'use strict';
  const MS = root.MatchStadium; if (!MS || MS.look) return; MS.look = 1;
  const put = (s, a, b) => { if (!s.includes(a)) { MS.miss = (MS.miss || 0) + 1; return s; } return s.replace(a, () => b); };
  // ---------- フェンス・壁・屋根・通路 ----------
  const WEAR = `
float crk(vec2 p, float fp){ float w=noise(p*3.1+7.)-.5, c=abs(noise(p*.9+w*.8)+(noise(p*11.)-.5)*.08-.5), k=fp*1.4; return smoothstep(k*1.3+.004,k*.3,c)*clamp(.010/(k+.002),0.,1.)*smoothstep(.55,.72,noise(p*.37+19.)); }
vec3 wear(vec3 p, vec3 n, vec3 c, out float gl){ gl=0.; float fp=length(fwidth(p)); float u=abs(atan(p.x,-(p.z+45.)))*60.+p.x*.31, lum=dot(c,vec3(.3,.6,.1)); bool side=abs(n.y)<.3, top=n.y>.6, pad=c.b>c.r*1.6&&c.b<.12;
  if(side){ float a=noise(vec2(u*1.9,floor(p.y*.09)*7.)), s=smoothstep(.50,.84,a*.6+noise(vec2(u*7.3,p.y*.16))*.4);
    if(pad&&p.y<4.3){ // ラバーフェンス：土はね・打球の跡・日焼け
      float mud=(1. - smoothstep(.0, .42,p.y+(noise(vec2(u*1.3,3.))-.5)*.28)); c=mix(c,vec3(.105,.062,.036),mud*.20*(.5+noise(vec2(u*9.,p.y*9.)))); vec2 g=vec2(u*.62,p.y*.9), id=floor(g), f=fract(g)-.5; float r=h21(id+3.), b=(1. - smoothstep(.045, .10,length((f-vec2(r-.5,h21(id+9.)-.5)*.6)*vec2(1.,.9+r))))*step(.84,r); c=mix(c,vec3(.14,.145,.15),b*.34*(.5+noise(p.xy*23.))); c*=.86+.24*noise(vec2(u*.31,p.y*.7)); c*=1.-s*.18; c*=1.+.22*smoothstep(3.0,4.1,p.y); gl=.07; }
    else { c=mix(c,c*vec3(.48,.47,.44),s*.60*smoothstep(.02,.10,lum)); c=mix(c,c*vec3(.72,.70,.62),smoothstep(.55,.80,fbm(vec2(u*.35,p.y*.5)))*.5); c*=1.-.35*crk(vec2(u,p.y),fp); } }
  else if(top){ vec2 q=p.xz; float f=fbm(q*.55+3.), d=noise(q*5.3); if(p.y>1.85&&p.y<2.4&&lum>.03&&lum<.20&&p.z>-20.){ // ベンチの屋根：靴の跡・たまった土・乾いた水の輪
        c*=.84+.28*f; c=mix(c,vec3(.13,.098,.07),smoothstep(.52,.80,fbm(q*.45+31.))*.34); float rg=abs(noise(q*1.1+11.)-.60); c=mix(c,c*1.28+.005,(1. - smoothstep(.006, .03,rg))*.35); c*=1.-.16*smoothstep(.60,.80,noise(q*vec2(3.1,2.3)+5.)); gl=.22*smoothstep(.62,.72,noise(q*.8+47.)); }
    else { c*=.80+.36*f; c=mix(c,c*vec3(.55,.53,.50),smoothstep(.56,.76,noise(q*1.7+21.))*.45); c*=1.-.40*crk(q,fp); c*=.94+.12*d; } }
  return c; }
`;
  function stand(s) {
    s = put(s, 'in vec3 vP; in vec3 vN; in vec4 vC; out vec4 o; void main(){', 'in vec3 vP; in vec3 vN; in vec4 vC; out vec4 o;' + WEAR + 'void main(){ float gl=0.;');
    s = put(s, 'vec3 l=vC.a>1.5?', 'if(vC.a<=1.5) c=wear(vP,n,c,gl); vec3 l=vC.a>1.5?');
    return put(s, 'o=vec4(tone(haze(c*l,vP)),1.); }', 'vec3 k=c*l; if(gl>.01){ vec3 v=normalize(uCam-vP), nn=normalize(n+vec3(noise(vP.xz*3.+vP.y*5.)-.5,noise(vP.zy*4.)-.5,noise(vP.yx*4.)-.5)*.16); if(uDay>.5) k+=uSunCol*pow(max(dot(nn,normalize(uSun+v)),0.),40.)*gl*.10*shade(vP,n); else for(int i=0;i<6;i++){ vec3 h=normalize(normalize(uLamp[i]-vP)+v); k+=uLampCol*pow(max(dot(nn,h),0.),46.)*gl*.16; } } o=vec4(tone(haze(k,vP)),1.); }');
  }
  // ---------- 土と芝 ----------
  // ・内野の土：スパイクの跡（塁のまわりと走路に多い）・とんぼの筋・まいた水の乾きむら・砂の粒
  // ・芝：葉のかたまり・踏まれて色の抜けた所・塁間の外のすり切れ
  const DIRT = `
  { float nr=min(min(length(p),dm),min(min(length(q-vec2(B,0.)),length(q-vec2(0.,B))),length(q-vec2(B,B)))), lane=min(max(abs(v)-1.3,-u),max(abs(u)-1.3,-v)), ply=min(length(p-vec2(12.5,36.5)),min(length(p-vec2(-12.5,36.5)),min(length(p-vec2(24.,27.)),length(p-vec2(-24.,27.))))); float busy=max(max(exp(-nr*nr*.045),exp(-max(lane,0.)*1.3)*.75),exp(-ply*ply*.10)*.8);
    float near=clamp(1.-px*9.,0.,1.); vec2 g=p*3.3, id=floor(g), f=fract(g)-.5; float r=h21(id), an=r*6.283; vec2 e=mat2(cos(an),-sin(an),sin(an),cos(an))*(f-vec2(h21(id+5.)-.5,h21(id+8.)-.5)*.5); float ft=(1. - smoothstep(.07, .16,length(e*vec2(1.,.42))))*step(1.-busy*.85,h21(id+2.)); vec3 k=dr; k*=1.-ft*.34*near; k+=dr*.20*near*(1. - smoothstep(.0, .05,abs(length(e*vec2(1.,.42))-.17)))*step(1.-busy*.85,h21(id+2.));
    k*=1.-.16*busy*fbm(p*3.7+5.); float drg=noise(vec2(atan(mc.x,mc.y)*6.,dm*9.)); k*=1.+(drg-.5)*.16*clamp(1.-px*7.,0.,1.)*(1.-busy*.7)*step(3.2,dm); float wet=smoothstep(.50,.70,fbm(p*.19+71.)); k=mix(k,k*vec3(.66,.62,.60),wet*.42*(1.-busy*.5)); k*=1.+(noise(p*58.)-.5)*.34*clamp(1.-px*34.,0.,1.); dr=k;
    float cl=noise(p*3.3)*.5+noise(p*13.)*.5; gr*=1.+(cl-.5)*.26*clamp(1.-px*11.,0.,1.); float tr2=exp(-abs(max(-1.35-min(u,v),0.)-1.2)*1.1)*step(-4.5,min(u,v))*step(6.,length(p)); gr=mix(gr,vec3(.150,.140,.052)*(.7+.6*n2),tr2*.20); gr=mix(gr,gr*vec3(1.25,1.06,.74),smoothstep(.55,.80,fbm(p*.13+5.))*.30); }
`;
  const field = s => put(s, 'vec3 c=mix(gr,dr,kd);', DIRT + 'vec3 c=mix(gr,dr,kd);');
  const build = MS.build; MS.build = function (T, o) { const st = build(T, o); if (o.look !== false) st.group.traverse(m => { const k = m.material; if (!k || !k.fragmentShader || k.userData.look) return; const s = k.fragmentShader; if (s.includes('standK(vP.y); o=')) k.fragmentShader = stand(s); else if (s.includes('vec3 c=mix(gr,dr,kd);')) k.fragmentShader = field(s); else return; k.userData.look = 1; k.needsUpdate = true; }); return st; };
})(window);
