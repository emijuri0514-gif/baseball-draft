// 高校野球パック：1日に開けられる数と、広告を見て受け取った分（この端末にだけ保存する）
// ・無料は1日に、通常 10パック・復刻 5パック（別々に数える）。日付は日本時間の0時で変わる
// ・広告1本で、通常と復刻は選んでいる方が PLUS パック、名門は1パック増える。受け取った分は、日をまたいでも残る
// ・広告そのものは PackAd が出す：ready()＝いま出せる広告があるか、show()＝'done'（最後まで見た）|'closed'（途中で閉じた）|'none'（出せなかった）
(function (root) {
  'use strict';
  const KEY = 'dt9_pack_day_v1', FREE = { now: 10, old: 5, mei: 0 }, PLUS = { now: 3, old: 3, mei: 1 }, C = root.PackCore, zero = () => ({ now: 0, old: 0, mei: 0 }); let d = { day: '', used: zero(), plus: zero() };
  const num = v => Math.max(0, Math.min(999, Math.floor(Number(v)) || 0)), three = v => (v && typeof v === 'object' ? { now: num(v.now), old: num(v.old), mei: num(v.mei) } : { ...zero(), now: num(v) });
  // ほかのタブで開けた分も数えるので、使うたびに読み直す
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v) { d = { day: String(v.day || ''), used: three(v.used), plus: three(v.plus) }; if (v.mei) d.plus.mei = num(v.mei); } } catch (e) { /* 保存できない端末では、開いている間だけ数える */ } if (d.day !== C.dayOf()) { d.day = C.dayOf(); d.used = zero(); } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 同上 */ } };
  root.PackReward = {
    FREE, PLUS,
    left(kind) { load(); return kind === 'day' ? 1 : Math.max(0, FREE[kind] - d.used[kind]) + d.plus[kind]; },
    take(kind) { if (kind === 'day') return; load(); if (d.used[kind] < FREE[kind]) d.used[kind]++; else d.plus[kind] = num(d.plus[kind] - 1); save(); },
    grant(kind) { load(); d.plus[kind] = num(d.plus[kind] + PLUS[kind]); save(); },
    ad: () => !!(root.PackAd && root.PackAd.ready()),
    set(v) { load(); if (v.used) d.used = { ...d.used, ...v.used }; if (v.plus) d.plus = { ...d.plus, ...v.plus }; save(); }
  };
})(window);
