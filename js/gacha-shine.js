// 能力値ガチャのカットイン（金・虹）の後ろで光る絵。画面いっぱいの1枚を GPU で描く（js/gacha-cutin.js が使う）。
// 虹：暗い中に7色の光の柱が1本ずつ落ちる → はじけて、選手の後ろから虹の光の筋が回り続ける。ふちを光が走る
// 金：扉の奥で、金の光の筋が回り、きらめく
// 画面全体を白く飛ばす点滅はしない。描けない端末・遅い端末では使わず、CSS の色だけになる
(function (root) {
  'use strict';
  const FS = `precision highp float; uniform vec2 R, C; uniform float T, M, Q;
  float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec3 hue(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
  vec3 rb(float h){ vec3 c = hue(h); return c * c * (3. - 2. * c); }
  // 十字に光る粒
  float spark(vec2 p, float n, float s){ vec2 g = p * n, i = floor(g), f = fract(g) - .5; float r = h1(i + s), k = h1(i + s + 7.7); if (r < .62) return 0.; vec2 d = f - (vec2(h1(i + 1.3 + s), h1(i + 5.1 + s)) - .5) * .6; float tw = pow(max(0., sin(T * (2.2 + 3.2 * k) + k * 40.)), 6.); float a = max(0., 1. - length(d) * 2.6); return tw * a * a * (.05 / (abs(d.x) * abs(d.y) * 60. + .05) + .35 * exp(-dot(d, d) * 90.)); }
  void main(){
    vec2 fc = gl_FragCoord.xy, uv = fc / R, p = (fc - C) / R.y; float r = length(p), a = atan(p.y, p.x), t = T; vec3 col = vec3(0.);
    float fine = .5 + .5 * sin(a * 34. - t * 1.5 + sin(a * 7.) * 1.4), wide = .5 + .5 * sin(a * 12. + t * 1.9 + sin(a * 3. + t * .5) * .9);
    float ray = pow(wide, 2.2) * .8 + pow(fine, 5.) * .55;
    if (M > .5) {
      // 7本の光の柱
      float pil = 1. - smoothstep(1.02, 1.3, t);
      if (pil > 0.) { for (int i = 0; i < 7; i++) { float fi = float(i), s = t - (.3 + fi * .06); if (s > 0.) { float x = (uv.x - (fi + .5) / 7.) * 7., fall = smoothstep(uv.y - .12, uv.y + .02, 1. - s / .22 + .0) ; fall = 1. - fall; float b = 1. + 1.4 * exp(-s * 9.); vec3 k = rb(fi / 7.8); col += pil * fall * b * (k * exp(-x * x * 2.6) * 1.05 + vec3(1.) * exp(-x * x * 42.) * .85); } } }
      // はじけたあと：虹の光の筋
      float on = smoothstep(1., 1.16, t); if (on > 0.) {
        float hh = a / 6.28318 * 2. + r * .55 - t * .42; vec3 base = rb(hh), next = rb(hh + .12);
        vec3 b = mix(base, next, .2) * (.2 + 1.25 * ray);
        b += (base * .5 + .5) * pow(wide * fine, 3.4) * .95;                                   // 白く光る筋
        b += rb(hh + .5) * pow(.5 + .5 * sin((p.x + p.y * .62) * 15. - t * 7.), 12.) * .3;      // 流れる照り
        b += vec3(1., .86, .5) * exp(-r * r * 16.) * .8;                                       // 選手の後ろの明かり
        float w = (t - 1.02) * 1.7; b += (rb(a / 6.28318 + .1) + .25) * exp(-pow((r - w) * 11., 2.)) * exp(-(t - 1.02) * 2.4) * 1.3;
        float w2 = (t - 2.1) * 1.9; if (t > 2.1) b += (rb(a / 6.28318 - .2) + .25) * exp(-pow((r - w2) * 12., 2.)) * exp(-(t - 2.1) * 2.6) * 1.3;
        if (Q > .5) { b += vec3(1., .98, .9) * (spark(p + t * vec2(.02, .05), 7., 1.) * 2.4 + spark(p + t * vec2(-.03, .09), 13., 4.) * 1.7); }
        col = mix(col, b, on);
      }
      // 画面のふちを走る光
      vec2 e = min(fc, R - fc); float m = min(e.x, e.y), w = R.x * .024; if (m < w * 2.4) { float per = e.x < e.y ? (fc.x < R.x * .5 ? fc.y : 2. * R.y - fc.y + R.x) : (fc.y < R.y * .5 ? 2. * R.y + R.x - fc.x + R.x : fc.x + R.y); float q = per / R.x; float lit = smoothstep(.28, .5, t); vec3 k = rb(q * .55 - t * 1.1); float bulb = .55 + .45 * smoothstep(-.2, .5, sin(q * 62.)); float run = .55 + .9 * pow(.5 + .5 * sin(q * 5. - t * 11.), 6.); float edge = exp(-pow((m - w * .9) / (w * .62), 2.)); col = mix(col, k * bulb * run * 1.5 + vec3(.5) * bulb * run * edge * .6, lit * smoothstep(w * 2.4, w * 1.5, m)); }
    } else {
      float s = max(0., t - .6); vec3 deep = vec3(.45, .17, .0), mid = vec3(1., .60, .02), hi = vec3(1., .90, .42);
      col = mix(deep, mid, clamp(.22 + .80 * ray + .30 * exp(-r * r * 5.), 0., 1.));
      col = mix(col, hi, clamp(pow(wide * fine, 2.4) * .9 + exp(-r * r * 9.) * .75, 0., 1.));
      col += hi * pow(.5 + .5 * sin((p.x + p.y * .62) * 11. - t * 5.), 14.) * .34;
      float w = s * 1.6; col += hi * exp(-pow((r - w) * 11., 2.)) * exp(-s * 2.2) * .9;
      if (Q > .5) col += vec3(1., .97, .82) * (spark(p + t * vec2(.02, .05), 8., 2.) * 1.9 + spark(p + t * vec2(-.02, .08), 15., 5.) * 1.2);
      col *= mix(vec3(1.), vec3(.58, .36, .22), smoothstep(.45, 1., uv.y));  // 上は数字が乗るので沈める
    }
    float mx = max(col.r, max(col.g, col.b)), ov = max(0., mx - 1.); col = col / max(1., mx); col = mix(col, vec3(1.), clamp(ov * .55, 0., .82)); // 明るすぎる所だけ、白に寄せる（色の濃さを残す）
    gl_FragColor = vec4(col, 1.);
  }`;
  let cv = null, gl = null, U = null, bad = false;
  function init() {
    if (gl || bad) return !bad;
    try {
      cv = document.createElement('canvas'); cv.className = 'gc-shine'; gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl');
      const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; };
      const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }')); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      U = {}; ['R', 'C', 'T', 'M', 'Q'].forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
      cv.addEventListener('webglcontextlost', () => { bad = true; });
      cv.width = cv.height = 8; draw(1.5, 1, 0, .5, .5); // 1回描いて、組み立てを先に済ませる
    } catch (e) { bad = true; if (root.console) console.warn('gacha-shine', e.message); }
    return !bad;
  }
  function draw(t, m, q, cx, cy) { gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.R, cv.width, cv.height); gl.uniform2f(U.C, cv.width * cx, cv.height * (1 - cy)); gl.uniform1f(U.T, t); gl.uniform1f(U.M, m); gl.uniform1f(U.Q, q); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  // host の先頭に光る絵を置いて動かす。遅いときは、途中で粗くする。copyTo は、止めて同じ絵をもう1枚に写す（板が2つに割れるとき用）
  function start(host, o) { // o：{ rainbow, x, y（光の中心。0〜1） }
    if (!init()) return null;
    let k = Math.min(root.devicePixelRatio || 1, 2) * .62, on = true, last = 0, slow = 0; const W = host.clientWidth, H = host.clientHeight, t0 = performance.now(), size = () => { cv.width = Math.max(8, Math.round(W * k)); cv.height = Math.max(8, Math.round(H * k)); }; size(); host.prepend(cv);
    const f = () => { if (!on || bad) return; const now = performance.now(); if (last && now - last > 26) { if (++slow > 5 && k > .4) { k *= .62; slow = 0; size(); } } last = now; draw((now - t0) / 1000, o.rainbow ? 1 : 0, k > .4 ? 1 : 0, o.x, o.y); requestAnimationFrame(f); };
    f(); return { stop() { on = false; }, copyTo(c) { on = false; if (bad) return; draw((performance.now() - t0) / 1000, o.rainbow ? 1 : 0, 1, o.x, o.y); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); } };
  }
  root.GachaShine = { init, start };
})(window);
