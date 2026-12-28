// 高校野球パック：1日に開けられる数と、広告を見て受け取った分（この端末にだけ保存する）
// ・通常と復刻は、合わせて1日 FREE パックまで無料。日付は日本時間の0時で変わる
// ・広告で受け取った分（plus・mei）は、日をまたいでも残る
// ・広告そのものは PackAd が出す：ready()＝いま出せる広告があるか、show()＝'done'（最後まで見た）|'closed'（途中で閉じた）|'none'（出せなかった）
(function (root) {
  'use strict';
  const KEY = 'dt9_pack_day_v1', FREE = 10, PLUS = 3, C = root.PackCore; let d = { day: '', used: 0, plus: 0, mei: 0 };
  const num = v => Math.max(0, Math.min(999, Math.floor(Number(v)) || 0));
  // ほかのタブで開けた分も数えるので、使うたびに読み直す
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v) d = { day: String(v.day || ''), used: num(v.used), plus: num(v.plus), mei: num(v.mei) }; } catch (e) { /* 保存できない端末では、開いている間だけ数える */ } if (d.day !== C.dayOf()) { d.day = C.dayOf(); d.used = 0; } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 同上 */ } };
  root.PackReward = {
    FREE, PLUS,
    left(kind) { load(); return kind === 'day' ? 1 : kind === 'mei' ? d.mei : Math.max(0, FREE - d.used) + d.plus; },
    take(kind) { load(); if (kind === 'mei') d.mei = num(d.mei - 1); else if (kind !== 'day') { if (d.used < FREE) d.used++; else d.plus = num(d.plus - 1); } save(); },
    grant(kind) { load(); if (kind === 'mei') d.mei++; else d.plus += PLUS; save(); },
    ad: () => !!(root.PackAd && root.PackAd.ready()),
    set(v) { load(); Object.assign(d, v); save(); }
  };
})(window);
