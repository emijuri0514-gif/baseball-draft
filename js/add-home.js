// 「ホーム画面に追加」の案内。[data-add-home] の中に、端末に合ったやり方を出す
// ・Android や PC の Chrome などは、ブラウザが追加の用意をしたとき（beforeinstallprompt）だけボタンを出す
// ・iPhone・iPad には、ページから追加を始めるしくみがないので、手順を文で出す
// ・もうホーム画面から開いているときは、何も出さない
(function () {
  'use strict';
  var box = document.querySelector('[data-add-home]'), nav = window.navigator, inApp = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || nav.standalone === true;
  var send = function (t) { if (typeof gtag === 'function') gtag('event', 'cta_click', { target: t }); };
  if (inApp) { send('home_open'); return; }
  if (!box) return;
  var ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1), ask = null;
  var open = function (body, label) {
    box.innerHTML = '<details style="border:1px solid #475569;border-radius:8px;text-align:left"><summary style="min-height:48px;padding:12px 16px;font-size:14px;font-weight:700;color:#fde047;cursor:pointer">' + label + '</summary><div style="padding:0 16px 16px;font-size:13px;line-height:1.8;color:#e2e8f0">' + body + '</div></details>'; box.hidden = false;
    box.firstChild.addEventListener('toggle', function (e) { if (e.target.open) send('home_guide'); }, { once: true });
  };
  if (ios) {
    // LINE や X の中で開いているときは、共有の「ホーム画面に追加」が出ない
    var app = /Line\/|Twitter|Instagram|FBAN|FBAV/.test(nav.userAgent);
    open((app ? '<p style="margin-bottom:8px">いまはアプリの中で開いています。先に、メニューから「Safariで開く」を選んでください。</p>' : '') + '<ol style="padding-left:1.4em;list-style:decimal"><li>共有ボタン（四角から上向きの矢印）を押す</li><li>「ホーム画面に追加」を選ぶ</li><li>「追加」を押す</li></ol><p style="margin-top:8px;color:#94a3b8">追加した画面は、Safariとは別に記録します。いま保存してある選手やチームは、引き継がれません。</p>', 'アプリのように使う（ホーム画面に追加）');
    return;
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); ask = e;
    open('<p>アイコンを押すと、すぐ全画面で始められます。無料で、いま保存してある選手やチームもそのまま使えます。</p><button type="button" style="display:block;width:100%;min-height:48px;margin-top:12px;border-radius:8px;background:#facc15;color:#0f172a;font-size:15px;font-weight:800">ホーム画面に追加する</button>', 'アプリのように使う（ホーム画面に追加）');
    box.querySelector('button').addEventListener('click', function () { if (!ask) return; ask.prompt(); ask.userChoice.then(function (r) { send(r.outcome === 'accepted' ? 'home_added' : 'home_cancel'); }); ask = null; });
  });
  window.addEventListener('appinstalled', function () { box.hidden = true; });
})();
