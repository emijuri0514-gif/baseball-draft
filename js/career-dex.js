// スカウト20年記：継承DNA発掘図鑑。何度遊んでも残る記録で、20年の保存とは別の場所（この端末の localStorage）に置く
// ・一覧は data/gacha-players.json の選手（今の12球団・MLB組・OB）。教え子がその素質を受け継いでいたら「発掘済」になる
(function (root) {
  'use strict';
  const KEY = 'dt9_scout_dna_dex_v1', D = root.CareerData || require('./career-data.js');
  const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); if (!(o && o.v === 1 && o.p && typeof o.p === 'object' && !Array.isArray(o.p))) return { v: 1, p: {} }; const MD = root.CareerMend; if (MD) o.p = Object.fromEntries(MD.only('dex', KEY, Object.entries(o.p))); return o; } catch (e) { return { v: 1, p: {} }; } }, save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { return false; } };
  const id = (m, n) => `${m}:${n}`, group = p => (p.ob || /^OB/.test(p.t) ? 'OB' : /MLB/.test(p.t) ? 'MLB組' : p.t), GROUPS = [...D.TEAMS.map(t => t.name), 'MLB組', 'OB'];
  // 教え子（または新助っ人）を記録する。返す：初めて見つけた素質の名前
  function add(a, info) {
    const o = load(), nw = []; (a.from || []).forEach(n => { const k = id(a.m, n), e = o.p[k], w = info.w || 0; if (!e) { o.p[k] = { k: a.nm, t: info.team, y: info.year, n: 1, w, l: info.line || '' }; nw.push(n); return; } if (info.first) e.n++; if (w > e.w) { e.w = w; e.l = info.line || e.l; e.b = a.nm; } }); save(o); return nw;
  }
  // 1年が終わったとき：それぞれの、いちばんいい年の成績を入れる
  function season(L, team, year) { L.forEach(a => { if (a.best) add(a, { team, year: a.y || year, w: a.best.war, line: a.best.line }); }); }
  const all = db => [...db.batters.map(p => ({ m: 'b', n: p.n, g: group(p), t: p.t })), ...db.pitchers.map(p => ({ m: 'p', n: p.n, g: group(p), t: p.t }))];
  function table(db) { const o = load(), L = all(db).map(p => ({ ...p, e: o.p[id(p.m, p.n)] || null })); return { L, got: L.filter(x => x.e).length, all: L.length, groups: GROUPS.map(g => { const q = L.filter(x => x.g === g); return { g, all: q.length, got: q.filter(x => x.e).length }; }) }; }
  root.CareerDex = { KEY, load, add, season, table };
})(typeof window !== 'undefined' ? window : globalThis);
