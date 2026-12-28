// 確認用ページだけで使う、広告の代わり。本物の広告は読み込まない
(function (root) {
  'use strict';
  const SEC = 5, ZERO = { now: 0, old: 0, mei: 0 }; let on = true;
  function show() {
    return new Promise(done => {
      let n = SEC, t = 0; const o = document.createElement('div'); o.className = 'adm'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', '広告の代わりの画面');
      o.innerHTML = `<div class="adt"><span id="admT">ごほうびまで あと${n}秒</span><button type="button" id="admX">やめる</button></div><div class="adb"><b>ここで広告が流れます</b><p>確認用の仮の画面です。本番の広告の長さは、出る広告によって変わります</p></div>`;
      const end = r => { clearInterval(t); o.remove(); done(r); }; o.addEventListener('click', e => { e.stopPropagation(); if (e.target.id === 'admX') end(n > 0 ? 'closed' : 'done'); });
      document.body.appendChild(o); t = setInterval(() => { n--; if (n > 0) o.querySelector('#admT').textContent = `ごほうびまで あと${n}秒`; else { clearInterval(t); o.querySelector('#admT').textContent = 'ごほうびを受け取れます'; const b = o.querySelector('#admX'); b.textContent = '受け取る'; b.className = 'ok'; } }, 1000);
    });
  }
  // 確認用ページは、何回でも引ける。本番と同じ回数で試すときは、下のボタンか、アドレスの終わりの ?limit=1
  const R = root.PackReward, left = R.left, take = R.take; let free = !/[?&]limit=1\b/.test(location.search);
  R.left = k => (free ? Infinity : left(k)); R.take = k => { if (!free) take(k); }; Object.defineProperty(R, 'free', { get: () => free });
  // 広告の枠は、ふだんは出さない。場所を見るときだけ、アドレスの終わりに ?ads=1 を付ける
  const FRAME = /[?&]ads=1\b/.test(location.search), WHERE = { top: 'はじめの画面の上（スマホ）', side: 'はじめの画面の右（PC・縦長）', home: 'はじめの画面の下', result: '結果のいちばん下', book: '図鑑のいちばん下' };
  function slots(app) {
    if (FRAME) app.querySelectorAll('.adf').forEach(e => { e.innerHTML = `<small>広告</small><p>広告の枠：${WHERE[e.dataset.ad]}${e.classList.contains('top') ? '' : '<br>本番では、ここに広告が出ます'}</p>`; });
    const h = app.querySelector('.hm'); if (!h) return; const e = document.createElement('details'); e.className = 'tst'; e.innerHTML = `<summary>確認用のボタン（本番には出ません）</summary><button type="button" data-t="3">${free ? '本番と同じ回数にする（通常10・復刻5・名門は広告）' : '何回でも引けるようにする'}</button><button type="button" data-t="0">無料の残りを0にする</button><button type="button" data-t="1">無料の残りを元に戻す</button><button type="button" data-t="2">広告が${on ? 'ないとき' : 'あるとき'}の表示にする</button>`;
    e.addEventListener('click', q => { const v = q.target.dataset && q.target.dataset.t; if (!v) return; free = v === '3' ? !free : false; if (v === '0') root.PackReward.set({ used: root.PackReward.FREE, plus: ZERO }); else if (v === '1') root.PackReward.set({ used: ZERO, plus: ZERO }); else if (v === '2') on = !on; root.PackApp.act.home(); }); app.appendChild(e);
  }
  root.PackAd = { ready: () => on, show, slots };
})(window);
