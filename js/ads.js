// ★ 自分で置く広告の枠（2026-12-14）
//   ・最初はゲームのページ（トップの読み物の一覧と、区切りの画面3か所）だけ。ボタンのすぐ下には置かない
// ・★ 2026-12-14 夜 置いてから数字を見て、続けるか外すかを決める：記事の終わり・長い記事の途中・名鑑・
//     計算ツール・なんでもドラフト・指名カードメーカー・トップの2か所目・友達対戦（待つ画面・結果）にも置く。12/28 の振り返りで残すか外すかを決める
//   ・本番（dreamteam9.com）でだけ出す。確認用ページ（*preview*）・ほかのホストでは出さない。ドラフト中・試合中・入力欄やボタンのすぐ近くには置かない
//   ・枠の高さは先に取る（下の CSS）。枠が画面に近づいてから adsbygoogle.js を1回だけ読み込む
//   ・adsbygoogle.js は ?client= を付けずに読む（自動広告はゲームのページに出さない決まり。管理画面の除外と二重にしておく）
(function () {
  'use strict';
  var ADS_ON = true; // 全体のオン・オフ
  var CLIENT = 'ca-pub-8902892637129231';
  var SLOTS = {
    top_reading: '8649808210', // トップの読み物
    ranking: '2912451712',     // ドラフトの後（AI採点の結果）。友達対戦でも同じ。12/18 順位の一覧の直後に移した
    stamen: '2912451712',      // スタメン発表（12/18。見出しの下。カードが並ぶ間に届くように）
    match: '9438652417',       // 試合の結果。友達対戦でも同じ
    playoff: '6291238185',     // プレーオフの結果。友達対戦でも同じ
    // ★ 2026-12-14 夜に足した場所。場所ごとの広告ユニットができるまで、近い役割のものを仮に使う（ページごとの数字は GA4 で分けて見られる）。
    // 場所ごとのユニットを作ったら、ここの番号を差し替えるだけでよい
    top_second: '8649808210',  // トップの2か所目（「こんな人におすすめ」の後）
    article_end: '8649808210', // 文章のページの記事の終わり
    article_mid: '8649808210', // 長い記事の途中（見出しの間に1か所）
    list_mid: '8649808210',    // 選手名鑑（12球団の一覧の後）
    anything: '8649808210',    // なんでもドラフト（遊ぶ前の説明の節の間）
    pickcard: '8649808210',    // 指名カードメーカー（説明の節の間）
    mp_lobby: '2912451712',    // 友達対戦の待つ画面（カードの外の下）
    // 能力値ガチャ（gacha.html）。アンカー広告は出さず、この4か所だけ。演出・タップの最中は出さない。
    // 「もう一度ガチャを回す」はページを読み直すので、最初の画面の2か所はそのたびに新しく出る
    gacha_top: '8649808210',    // 最初の画面の上（見出しの上）
    gacha_setup: '8649808210',  // 最初の画面の下（プレイボールのボタンから間を空ける）
    gacha_result: '2912451712', // 結果の画面の成績とボタンの間（12/17 いちばん下から移した）
    gacha_board: '2912451712',  // 抽選の画面のスコアボードの下（12/18。抽選を見ている間に届くように）
    gacha_about: '8649808210'   // ページ下の説明（能力と成績の出し方の後）
  };
  var SCRIPT_SRC = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';
  // アンカー広告（画面の下に張りつく、Google の自動広告の形）を出してよいページは <meta name="dt-ads-anchor" content="1"> を持つ。
  // そのページでは adsbygoogle.js を ?client= 付きで読む（付けないと自動広告の形は動かない）。どの形を出すかは AdSense の管理画面の設定で決まる
  var ANCHOR_PAGE = !!document.querySelector('meta[name="dt-ads-anchor"][content="1"]');

  var css = '' +
    '.ad-break{display:block;box-sizing:border-box;width:100%;max-width:28rem;margin:48px auto !important;}' + // 周りの space-y-* に余白を上書きさせない
    '.ad-break[hidden]{display:none;}' +
    '.ad-break-label{margin:0 0 6px;font-size:11px;line-height:1.4;letter-spacing:.08em;color:#9ca3af;text-align:left;}' +
    '.ad-break-box{min-height:280px;border-top:1px solid rgba(156,163,175,.35);}' +
    '.ad-break-box ins.adsbygoogle{display:block;width:100%;height:280px;}' +
    '.ad-break:has(ins[data-ad-status="unfilled"]){display:none;}';

  var scriptLoaded = false, scriptFailed = false;
  var observer = null;

  // ★ 2026-12-14 広告が届かなかったとき（枠が空のまま）は、「広告」の見出しごと枠を隠す：
  // ①AdSense が「埋まらなかった」（data-ad-status="unfilled"）と書いたら隠す（:has が使えない古いブラウザのために JS でも見る）
  //   ②adsbygoogle.js が読めなかった（広告を止める設定・通信の失敗）ら、出した枠を全部隠す
  // ③15秒たっても AdSense が枠を処理していない（data-adsbygoogle-status がない）ときも隠す
  function collapse(el) {
    el.setAttribute('data-ad-empty', '1');
    el.hidden = true;
  }
  function watch(el) {
    var ins = el.querySelector('ins.adsbygoogle');
    if (!ins) return;
    var check = function () { if (ins.getAttribute('data-ad-status') === 'unfilled') collapse(el); };
    if ('MutationObserver' in window) new MutationObserver(check).observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    setTimeout(function () {
      check();
      if (!dryRun() && (scriptFailed || !ins.getAttribute('data-adsbygoogle-status'))) collapse(el);
    }, 15000);
  }

  function dryRun() { return !!window.__adsDryRun; }

  function allowed() {
    if (!ADS_ON || window.__dtNoAds) return false;
    if (dryRun()) return true;
    var host = location.hostname;
    var path = location.pathname;
    if (host !== 'dreamteam9.com' && host !== 'www.dreamteam9.com') return false;
    return path.indexOf('preview') === -1 && path.indexOf('404') === -1;
  }

  function injectCss() {
    if (document.getElementById('ad-break-style')) return;
    var s = document.createElement('style');
    s.id = 'ad-break-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  function loadScript() {
    if (scriptLoaded || dryRun()) return;
    scriptLoaded = true;
    // 文章のページは、自動広告のために adsbygoogle.js をもう読み込んでいる。2回読み込まない
    if (document.querySelector('script[src*="adsbygoogle.js"]')) return;
    var s = document.createElement('script');
    s.async = true;
    s.src = ANCHOR_PAGE ? SCRIPT_SRC + '?client=' + CLIENT : SCRIPT_SRC;
    s.crossOrigin = 'anonymous';
    s.onerror = function () {
      scriptFailed = true;
      var list = document.querySelectorAll('.ad-break[data-ad-filled]');
      for (var i = 0; i < list.length; i++) collapse(list[i]);
    };
    document.head.appendChild(s);
  }

  function fill(el) {
    if (el.getAttribute('data-ad-filled')) return;
    el.setAttribute('data-ad-filled', '1');
    if (dryRun()) { // 見た目の確かめ用：広告は読み込まず、取っておく場所だけ見せる
      var ph = el.querySelector('.ad-break-box');
      ph.style.outline = '1px dashed #9ca3af';
      ph.style.display = 'flex'; ph.style.alignItems = 'center'; ph.style.justifyContent = 'center';
      ph.style.color = '#9ca3af'; ph.style.fontSize = '12px';
      ph.querySelector('ins').style.display = 'none';
      ph.insertAdjacentText('afterbegin', '（確かめ用）ここに広告が入る（高さ280pxを先に取る）');
      if (window.__adsDryUnfilled) setTimeout(function () { ph.querySelector('ins').setAttribute('data-ad-status', 'unfilled'); }, 300);
      watch(el);
      return;
    }
    if (scriptFailed) { collapse(el); return; }
    watch(el);
    loadScript();
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { /* 広告が出なくてもゲームは止めない */ }
  }

  function getObserver() {
    if (observer || !('IntersectionObserver' in window)) return observer;
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        // 幅0（隠れた画面の中）では読み込まない
        if (en.isIntersecting && en.boundingClientRect.width > 0) {
          observer.unobserve(en.target);
          fill(en.target);
        }
      });
    }, { rootMargin: '200px 0px' });
    return observer;
  }

  function build(el, place) {
    if (el.getAttribute('data-ad-built')) return;
    el.setAttribute('data-ad-built', '1');
    el.setAttribute('aria-label', '広告');
    var label = document.createElement('p');
    label.className = 'ad-break-label';
    label.textContent = '広告';
    var box = document.createElement('div');
    box.className = 'ad-break-box';
    var ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.setAttribute('data-ad-client', CLIENT);
    ins.setAttribute('data-ad-slot', SLOTS[place]);
    // ★ 2026-12-14 画面がずれないように：高さを 280px に決めて出す（Google の「レスポンシブ広告の高さを CSS で決める」書き方。
    //   data-ad-format・data-full-width-responsive を付けると高さを決められないので付けない）。届いた広告が枠より高くて、下の文が押し下がるのを防ぐ
    ins.style.height = '280px';
    box.appendChild(ins);
    el.appendChild(label);
    el.appendChild(box);
  }

  function find(place) { return document.querySelector('.ad-break[data-ad-place="' + place + '"]'); }

  function show(place) {
    var el = find(place);
    if (!el || !SLOTS[place] || !allowed() || el.getAttribute('data-ad-empty')) return;
    injectCss();
    build(el, place);
    el.hidden = false;
    var ob = getObserver();
    if (ob) ob.observe(el); else fill(el);
  }

  // ★ 2026-12-17 画面に近づくのを待たずに、すぐ読み込みを始める（ガチャの「もう一度」で読み直したときの、最初の画面の下の枠）。
  //   枠が出ていて幅があるときだけ。出せないページ・空だった枠では何もしない
  function fillNow(place) {
    var el = find(place);
    if (!el || el.hidden || !el.getAttribute('data-ad-built') || el.getAttribute('data-ad-filled')) return;
    if (el.getBoundingClientRect().width <= 0) return;
    if (observer) observer.unobserve(el);
    fill(el);
  }
  function hide(place) {
    var el = find(place);
    if (el) el.hidden = true;
  }

  // ★ アンカー広告が出ている間は、その高さを --dt-anchor-h に入れて <html data-dt-anchor> を付ける。
  //   画面いっぱいの画面（.fixed.inset-0）と、下に固定した帯（data-dt-anchor-lift）は、その高さの分だけ下を空ける。
  //   ドラフトの画面（data-dt-anchor-pad）は、スマホの下の帯（高さ 3rem）の分に足して空ける。上に出る形のアンカーは見ない
  var anchorCss = '' +
    'html[data-dt-anchor] .fixed.inset-0,html[data-dt-anchor] [data-dt-anchor-lift]{bottom:var(--dt-anchor-h,0px) !important;}' +
    'html[data-dt-anchor] [data-dt-anchor-pad]{padding-bottom:calc(3rem + var(--dt-anchor-h,0px)) !important;}' +
    '@media (min-width:768px){html[data-dt-anchor] [data-dt-anchor-pad]{padding-bottom:var(--dt-anchor-h,0px) !important;}}';
  var anchorH = -1;
  function anchorHeight() {
    var list = document.querySelectorAll('ins.adsbygoogle[data-anchor-status],ins.adsbygoogle[data-anchor-shown]');
    var vh = window.innerHeight, h = 0;
    for (var i = 0; i < list.length; i++) {
      var cs = window.getComputedStyle(list[i]);
      if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') continue;
      var r = list[i].getBoundingClientRect();
      if (r.height <= 0 || r.top < vh / 2 || r.top >= vh) continue;
      h = Math.max(h, vh - r.top);
    }
    return Math.min(Math.round(h), Math.round(vh * 0.4));
  }
  function applyAnchor() {
    var h = anchorHeight();
    if (h === anchorH) return;
    anchorH = h;
    var root = document.documentElement;
    if (h > 0) { root.style.setProperty('--dt-anchor-h', h + 'px'); root.setAttribute('data-dt-anchor', ''); }
    else { root.style.removeProperty('--dt-anchor-h'); root.removeAttribute('data-dt-anchor'); }
  }
  function initAnchor() {
    if (!ANCHOR_PAGE || !allowed()) return;
    var st = document.createElement('style');
    st.id = 'ad-anchor-style';
    st.textContent = anchorCss;
    document.head.appendChild(st);
    // 出る・閉じる・たたむの変化は Google の側で起きるので、0.5秒ごとに高さを見直す（要素を探すだけの軽い処理）
    setInterval(applyAnchor, 500);
    window.addEventListener('resize', applyAnchor);
    // 読み込みは最初の表示が終わってから（ゲームの立ち上がりを遅らせない）
    var go = function () { setTimeout(loadScript, 2500); };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
  }

  window.dtAds = { show: show, hide: hide, fillNow: fillNow };

  // トップの読み物の枠は、ページを開いたときに枠だけ作る（読み込みは近づいてから）
  // ★ 2026-12-17 開いてすぐ見える枠があるページでは、広告の通信の相手に先につないでおく（つなぐだけで、広告は読み込まない）。
  //   ガチャの「もう一度」で読み直した直後にすぐプレイボールを押すと、広告が届く前に最初の画面が閉じていたため、届くまでの時間を縮める
  function preconnect() {
    if (dryRun()) return;
    ['https://pagead2.googlesyndication.com', 'https://googleads.g.doubleclick.net', 'https://tpc.googlesyndication.com'].forEach(function (href) {
      if (document.querySelector('link[rel="preconnect"][href="' + href + '"]')) return;
      var l = document.createElement('link');
      l.rel = 'preconnect';
      l.href = href;
      l.crossOrigin = 'anonymous';
      document.head.appendChild(l);
    });
  }
  function initAuto() {
    var list = document.querySelectorAll('.ad-break[data-ad-auto]');
    if (list.length && allowed()) preconnect();
    for (var i = 0; i < list.length; i++) show(list[i].getAttribute('data-ad-place'));
  }
  function init() { initAuto(); initAnchor(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
