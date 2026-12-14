// ★ ゲームのページ（index.html）に自分で置く広告の枠（2026-12-14。運営者の決定は非公開リポジトリの ADSENSE_PLACEMENT_PLAN_2026-12-09.md）
//   ・置く場所はトップの読み物の一覧と、区切りの画面3か所（ドラフト結果・試合の結果・プレーオフの結果）だけ。ボタンのすぐ下には置かない
//   ・本番の index.html（dreamteam9.com の / と /index.html）でだけ出す。確認用ページ・ほかのホスト・友達対戦では出さない
//   ・枠の高さは先に取る（下の CSS）。枠が画面に近づいてから adsbygoogle.js を1回だけ読み込む
//   ・adsbygoogle.js は ?client= を付けずに読む（自動広告はゲームのページに出さない決まり。管理画面の除外と二重にしておく）
(function () {
  'use strict';
  var ADS_ON = true; // 全体のオン・オフ
  var CLIENT = 'ca-pub-8902892637129231';
  var SLOTS = {
    top_reading: '8649808210', // トップの読み物
    ranking: '2912451712',     // ドラフトの後（AI採点の結果）
    match: '9438652417',       // 試合の結果
    playoff: '6291238185'      // プレーオフの結果
  };
  var SCRIPT_SRC = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

  var css = '' +
    '.ad-break{display:block;box-sizing:border-box;width:100%;max-width:28rem;margin:48px auto !important;}' + // 周りの space-y-* に余白を上書きさせない
    '.ad-break[hidden]{display:none;}' +
    '.ad-break-label{margin:0 0 6px;font-size:11px;line-height:1.4;letter-spacing:.08em;color:#9ca3af;text-align:left;}' +
    '.ad-break-box{min-height:280px;border-top:1px solid rgba(156,163,175,.35);}' +
    '.ad-break-box ins.adsbygoogle{display:block;width:100%;height:280px;}' +
    '.ad-break:has(ins[data-ad-status="unfilled"]){display:none;}';

  var scriptLoaded = false, scriptFailed = false;
  var observer = null;

  // ★ 2026-12-14 運営者「広告が届かなかったとき（枠が空のまま）は、『広告』の見出しごと枠を隠す」：
  //   ①AdSense が「埋まらなかった」（data-ad-status="unfilled"）と書いたら隠す（:has が使えない古いブラウザのために JS でも見る）
  //   ②adsbygoogle.js が読めなかった（広告を止める設定・通信の失敗）ら、出した枠を全部隠す
  //   ③15秒たっても AdSense が枠を処理していない（data-adsbygoogle-status がない）ときも隠す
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
    return path === '/' || path === '/index.html';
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
    var s = document.createElement('script');
    s.async = true;
    s.src = SCRIPT_SRC;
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
    // ★ 2026-12-14 運営者「画面がガタッと動かないか」：高さを 280px に決めて出す（Google の「レスポンシブ広告の高さを CSS で決める」書き方。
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

  function hide(place) {
    var el = find(place);
    if (el) el.hidden = true;
  }

  window.dtAds = { show: show, hide: hide };

  // トップの読み物の枠は、ページを開いたときに枠だけ作る（読み込みは近づいてから）
  function initAuto() {
    var list = document.querySelectorAll('.ad-break[data-ad-auto]');
    for (var i = 0; i < list.length; i++) show(list[i].getAttribute('data-ad-place'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAuto);
  else initAuto();
})();
