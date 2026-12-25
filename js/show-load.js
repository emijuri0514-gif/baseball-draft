// 放送風のドラフト会場（js/draft-show.js・draft-hall.js・draft-crew.js・draft-lot.js）を読み込む。ドラフト候補ガチャとスカウト20年記から使う
// ・無いと始められないのは、CSS・会場・モニターの3つだけ。抽選の立体（代表・封筒・three.js）は、読めなければ文字だけの抽選にする（canLot() が false になる）
// ・通信が切れたときは、少し待って読み直す（3回まで。圏外のときは、つながるのを待つ）
// ・端末のメモリが足りなくて会場の絵を描けないときは、無地の背景で続ける
// ・それでも始められないときは、投げるエラーの why に、うまくいかなかったものの名前を入れる
(function (root) {
  'use strict';
  const VER = '20261224e'; // _src/index.html の DRAFT_SHOW_VER と同じ値にする（読み込んだファイルを、本編と使い回すため）
  const wait = ms => new Promise(r => setTimeout(r, ms)), GAP = [500, 1500, 3500], LIMIT = 20000;
  const once = (tag, o) => new Promise((ok, ng) => { const e = document.createElement(tag), end = f => () => { clearTimeout(t); f(); }, bad = end(() => { e.onload = e.onerror = null; e.remove(); ng(new Error('load')); }), t = setTimeout(bad, LIMIT); Object.assign(e, o); e.onload = end(ok); e.onerror = bad; document.head.appendChild(e); });
  const online = () => (navigator.onLine === false ? Promise.race([new Promise(r => root.addEventListener('online', r, { once: true })), wait(15000)]) : null);
  async function get(name, url, css) {
    for (let i = 0; ; i++) {
      const u = i ? `${url}${/\?/.test(url) ? '&' : '?'}r=${i}` : url; // 読み直すときは、失敗した結果を使い回さないように、住所を少し変える
      try { return await (css ? once('link', { rel: 'stylesheet', href: u }) : once('script', { src: u })); } catch (e) { if (i >= GAP.length) { const x = new Error('show-load'); x.why = name; throw x; } await online(); await wait(GAP[i]); }
    }
  }
  const have = {}; // 読めたものは、次からそのまま使う
  const part = (k, f) => have[k] || (have[k] = f().catch(e => { have[k] = null; throw e; })), js = f => part(f, () => get(f, `js/${f}.js?v=${VER}`));

  // メモリが足りないときも、画面を止めない形にする
  const safe = B => class extends B {
    constructor(...a) { super(...a); if (!this.meas) { const m = this.meas = { font: '', measureText: t => ({ width: [...String(t)].length * (parseFloat((/([\d.]+)px/.exec(m.font) || [])[1]) || 16) }) }; } }
    bake() { try { super.bake(); } catch (e) { this.job = null; this.plainHall = true; this.scene.style.background = 'linear-gradient(180deg,#0d1118 0,#1a202c 58%,#3a2b25 100%)'; this.hallCv.style.display = 'none'; } }
    canLot() { return !this.plainHall && super.canLot(); }
  };

  // make：DraftShow を受け取って、そのページ用の形を返す。戻り値は、作った会場
  async function load(make, game) {
    const lot = Promise.all([js('draft-crew'), js('draft-lot')]).then(() => { if (!root.THREE && root.DraftLot.supported() && !(root.DraftShow && root.DraftShow.lite('lot'))) part('three', () => get('three', 'js/vendor/three-r128.min.js')).catch(() => {}); }).catch(() => {});
    await Promise.all([part('css', () => get('css', `css/draft-show.css?v=${VER}`, true)), js('draft-hall'), js('draft-show')]);
    await Promise.race([lot, wait(6000)]); // 抽選の立体は、6秒まで待つ。遅れて届いたら、そのあとの抽選から使う
    try { return new (make(safe(root.DraftShow)))(game); } catch (e) { const x = new Error('show-make'); x.why = `画面 ${String(e && e.message).slice(0, 60)}`; throw x; }
  }
  root.ShowLoad = { load };
})(window);
