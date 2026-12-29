// 数値の整合性検証：同じ選手・同じ数字が、どの画面・どのファイルでも同じかを突き合わせる
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, PHONE, serve, launch, context, open, report } from './lib.mjs';

export const title = '数値の整合性検証（画面どうし・データどうし）';
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
export async function run() {
  const R = report(title), sv = await serve(), b = await launch(), cx = await context(b, sv.base, PHONE, { clock: true, seed: 5 });
  const { p } = await open(cx, sv.base + 'index.html'); await p.waitForFunction(() => typeof getPosScore === 'function' && typeof renderDraftList !== 'undefined' || typeof generateStatsHtml === 'function');
  // もと：ゲーム本体の選手データ
  const G = await p.evaluate(() => { const f = x => ({ id: x.id, name: x.name, team: x.mlb ? x.mlb.team : x.team, s: x.fStats ? { ミート: x.fStats.meet, パワー: x.fStats.pow, 走力: x.fStats.run, 守備力: x.fStats.def } : { 球威: x.pStats.pow, 制球: x.pStats.con, スタミナ: x.pStats.sta }, bat: !!x.fStats, from: (x.ob || x.mlb || {}).from || '' }); return { cur: initialDatabase.map(f), mlb: MLB_DATABASE.map(f), ob: OB_DATABASE.map(f) }; });
  // 名鑑は、まだ出ていない選手（追加の日より前）を載せない
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), all = [...G.cur, ...G.mlb, ...G.ob], out = all.filter(x => !x.from || x.from <= today), bat = G.cur.filter(x => x.bat).length; R.num('選手（今・MLB組・OB）', `${G.cur.length}・${G.mlb.length}・${G.ob.length}`);
  R.eq('選手の番号の重なり', new Set(G.cur.map(x => x.id)).size, G.cur.length);

  // 1) 選手名鑑
  const q = await cx.newPage(); const cards = async f => { await q.goto(sv.base + f); return q.evaluate(() => [...document.querySelectorAll('[data-name][data-team]')].map(c => ({ name: c.dataset.name, team: c.dataset.team, t: [...c.querySelectorAll('span')].map(s => s.textContent.trim()) }))); };
  const M = await cards('players.html'); let hit = 0; for (const x of out) { const c = M.find(m => m.name === x.name && m.t.some(t => t.startsWith(Object.keys(x.s)[0] + ' ')) && Object.entries(x.s).every(([k, v]) => m.t.some(t => t.replace(/（.*?）/, '') === `${k} ${v}`))); if (c) hit++; else R.ng(`選手名鑑：${x.name} の能力値がゲームと違うか、載っていない（${Object.entries(x.s).map(e => e.join('')).join(' ')}）`); } R.pass(hit); R.num('名鑑と照らした選手', hit); R.eq('選手名鑑の人数', M.length, out.length); if (out.length < all.length) R.note(`まだ出していない選手 ${all.length - out.length}人は、名鑑に出ていないことを確かめた`);
  // 2) ポジション別ランキング：能力値と、並び順（ゲームの getPosScore の高い順）
  await q.goto(sv.base + 'rankings.html'); const RK = await q.evaluate(() => [...document.querySelectorAll('section[id^=pos-]')].map(s => ({ id: s.id, h: s.querySelector('h2').textContent.trim(), L: [...s.querySelectorAll('ol li')].map(li => ({ name: li.querySelector('.font-bold').textContent.trim(), t: li.textContent.replace(/\s+/g, ' ') })) }))); let rk = 0;
  for (const s of RK) for (const li of s.L) { const x = all.find(y => y.name === li.name && Object.entries(y.s).every(([k, v]) => li.t.includes((k === '守備力' ? '守備' : k) + v))); rk++; if (!x) R.ng(`ランキング ${s.h}：${li.name} の能力値がゲームと違う`); else R.pass(); } R.num('ランキングと照らした行', rk);
  // 3) 能力値ガチャ・候補ガチャのデータ、なんでもドラフトのデータ
  const J = JSON.parse(read('data/gacha-players.json')); const gj = [...J.batters, ...J.pitchers]; for (const g of gj) { const short = g.n.replace(/^[A-Z]\./, ''), same = all.filter(y => y.bat === ('meet' in g) && (y.name === g.n || y.name.replace(/（.*）/, '').endsWith(short))), vals = 'meet' in g ? [g.meet, g.pow, g.run, g.def] : [g.pow, g.con, g.sta], x = same.find(y => Object.values(y.s).join() === vals.join()) || same[0]; if (!x) { R.ng(`ガチャのデータ：${g.n} がゲームにいない`); continue; } const v = x.bat ? [g.meet, g.pow, g.run, g.def] : [g.pow, g.con, g.sta]; if (v.join() !== Object.values(x.s).join()) R.ng(`ガチャのデータ：${g.n} ${v.join('・')} がゲームの ${Object.values(x.s).join('・')} と違う`); else R.pass(); } R.num('ガチャのデータと照らした選手', gj.length);
  const an = JSON.parse(read('data/anything-draft-players.json')).players; R.eq('なんでもドラフトの選手の数', an.length, G.cur.length); for (const a of an) if (!G.cur.some(x => x.name === a.name && x.team === a.team)) R.ng(`なんでもドラフトのデータ：${a.name}（${a.team}）がゲームと違う`); else R.pass();
  // 4) 指名の一覧：画面に出る能力値
  const list = await p.evaluate(async () => { window.startGame(); for (let i = 0; i < 400; i++) { await __run(300); const no = [...document.querySelectorAll('button')].find(e => /公言しない/.test(e.textContent) && e.getClientRects().length); if (no) no.click(); const m = document.querySelector('.ds-ctl button.main'); if (m && m.getClientRects().length) m.click(); const me = teams.find(t => t.isUser); if (me && me.needsPick && !me.currentPick && document.querySelectorAll('.player-row-card').length > 20) break; } { const L = document.getElementById('player-list'); for (let i = 0, h = -1; i < 80 && h !== L.scrollHeight; i++) { h = L.scrollHeight; L.scrollTop = h; L.dispatchEvent(new Event('scroll')); await __run(60); } } /* 一覧は下へ送ると続きが足される */ return [...document.querySelectorAll('.player-row-card')].map(c => ({ id: +((c.querySelector('button[onclick*=handleDraftSubmit]') || { getAttribute: () => '' }).getAttribute('onclick').match(/\d+/) || [0])[0], v: [...c.querySelectorAll('.stat-val')].map(e => +e.textContent) })); });
  let ln = 0; for (const c of list) { if (!c.id) continue; const x = all.find(y => y.id === c.id); ln++; if (!x || Object.values(x.s).join() !== c.v.join()) R.ng(`指名の一覧：${x ? x.name : c.id} の能力値 ${c.v.join('・')} が選手データと違う`); else R.pass(); } R.num('指名の一覧と照らした選手', ln); if (ln < 100) R.ng(`指名の一覧を読めていない（${ln}人）`);
  // 5) 説明文に書いてある人数
  const src = read('index.html'), m1 = src.match(/選手(\d+)人の中から/); if (m1) R.eq('トップの説明文の人数（今の選手の数と）', m1[1], G.cur.length);
  const ab = read('ability-method.html').match(/選手は(\d+)人のうち(\d+)人/); if (ab) { R.eq('能力値の説明の人数（今の選手の数と）', ab[1], G.cur.length); if (+ab[2] > +ab[1]) R.ng('能力値の説明：内訳が全体より多い'); }
  const pl = read('players.html').replace(/<!--.*?-->/g, '').match(/収録している(\d+)人（野手(\d+)人・投手(\d+)人）/); if (pl) { R.eq('名鑑の説明の人数', pl[1], G.cur.length); R.eq('名鑑の説明の野手の数', pl[2], bat); R.eq('名鑑の説明の投手の数', pl[3], G.cur.length - bat); } else R.note('名鑑の説明の人数の書き方が変わったので、照らしていない');
  // 6) 候補ガチャ：同じ能力から出す「総合」が、画面ごとの計算で同じか（まとめ・シェア・保存は通しプレイ検証で照らす）
  await cx.close(); await b.close(); sv.close(); return R.r;
}
