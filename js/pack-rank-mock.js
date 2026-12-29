// 確認用ページだけで使う、全国ランキングの見本。どこにも送らない。サーバーを置いたら、このファイルは読み込まない
(function (root) {
  'use strict';
  if (root.PackRank.ready) return; const C = root.PackCore, mine = {}, L = {};
  const list = k => L[k] || (L[k] = (() => { const B = C.BAND[k], r = C.rng(k.charCodeAt(0) * 977), top = B[0][1], low = B[3][1]; return Array.from({ length: 100 }, (_, i) => ({ nick: `見本${i + 1}`, total: Math.round((low + (top - low) * Math.pow(1 - i / 100, 5) + r() * 2.4) * 10) / 10 })).sort((a, b) => b.total - a.total); })());
  Object.assign(root.PackRank, { ready: true, mock: true, left: () => 0, async top(k) { return { list: list(k).concat(mine[k] || []).sort((a, b) => b.total - a.total).slice(0, 100) }; }, async send(P, nick) { mine[P.kind] = [{ nick, total: P.total, me: 1 }]; return { rank: list(P.kind).filter(x => x.total > P.total).length + 1 }; } });
})(window);
