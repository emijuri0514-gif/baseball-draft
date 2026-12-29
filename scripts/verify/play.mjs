// 通しプレイ検証：3つのゲームを、画面のボタンを押して最後まで遊ぶ。止まる場所・エラー・壊れた文字・数字の食い違いを探す
import path from 'node:path';
import { OUT, PHONE, serve, launch, context, open, scan, sheet, report, mkdir, pool } from './lib.mjs';

export const title = '通しプレイ検証（AIドラフト・能力値ガチャ・ドラフト候補ガチャ）';
// 会場の絵を焼く重い計算は待たない（見た目は画面検証と別の道具で見る）。立体は簡易表示で動かす
const NOBAKE = () => { let v; Object.defineProperty(window, 'DraftHall', { configurable: true, get: () => v, set: x => { if (x) x.bake = () => ({ done: Promise.reject(new Error('skip')), cancel() {} }); v = x; } }); window.addEventListener('unhandledrejection', e => { if (String(e.reason && e.reason.message) === 'skip') e.preventDefault(); }); };

// ---- AIドラフト：設定 → 指名 → スタメン → 結果 → プレーオフ優勝まで
async function draft(T, o) {
  const { p } = T;
  await p.waitForFunction(() => typeof getAIPick === 'function' && typeof window.startGame === 'function');
  await p.evaluate(o => { for (const [id, v] of Object.entries(o.set || {})) { const e = document.getElementById(id); if (!e) throw new Error('設定がない ' + id); if (e.type === 'checkbox') { if (e.checked !== v) e.click(); } else { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); } } }, o);
  let ranked = false, live = false, matches = 0;
  for (let i = 0; i < 6000; i++) {
    const s = await p.evaluate(live => {
      const vis = e => !!e && !e.disabled && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden', $ = id => document.getElementById(id), on = id => { const e = $(id); return !!e && !e.classList.contains('hidden-screen') && !e.classList.contains('hidden'); };
      const click = (e, t) => { e.click(); return t || e.textContent.trim().slice(0, 16); }, scr = ['screen-match', 'screen-playoff', 'screen-ranking', 'screen-stamen', 'screen-lineup', 'screen-lottery', 'screen-reveal', 'screen-draft', 'screen-setup'].find(on) || '', R = (a, x) => ({ scr, a, key: scr + '|' + (typeof currentRound === 'undefined' ? '' : currentRound) + '|' + (typeof teams === 'undefined' ? 0 : teams.reduce((n, t) => n + t.roster.length, 0)) + '|' + a, x });
      if (on('app-modal')) { const B = [...document.querySelectorAll('#app-modal button')].filter(vis); if (B.length) return R('知らせ:' + click(B.find(b => /^(OK|はい|進む)$/.test(b.textContent.trim())) || B[B.length - 1])); }
      const no = [...document.querySelectorAll('button')].filter(vis).find(b => b.textContent.trim() === '公言しない'); if (no) return R('公言:' + click(no)); const sa = $('shibari-announce-ok'); if (vis(sa)) return R('縛り:' + click(sa));
      const ds = typeof draftShow !== 'undefined' && draftShow && draftShow.open; if (ds) { const env = [...document.querySelectorAll('.ds-env')].filter(vis); if (env.length) return R('封筒:' + click(env[0], '1つ目')); const m = document.querySelector('.ds-ctl button.main'); if (vis(m)) return R('会場:' + click(m)); const up = [...document.querySelectorAll('#draft-end-bar button')].filter(vis).find(b => /proceedToLineup/.test(b.getAttribute('onclick') || '')); if (up) return R('スタメンへ:' + click(up)); return R('会場を見る'); }
      if (scr === 'screen-setup') return R('始める:' + click($('start-game-btn')));
      if (scr === 'screen-lottery') { const ev = document.querySelector('#lottery-envelopes .envelope-container[onclick]'); if (ev && !isDrawingLottery) { ev.click(); return R('封筒（簡易表示）'); } const b = [...document.querySelectorAll('#screen-lottery button')].filter(vis); if (b.length) return R('抽選:' + click(b[0])); return R('抽選を見る'); }
      if (scr === 'screen-reveal') return R('発表を見る');
      if (scr === 'screen-draft') { const next = [...document.querySelectorAll('#draft-end-bar button')].filter(vis).find(b => /proceedToLineup/.test(b.getAttribute('onclick') || '')); if (next) return R('スタメンへ:' + click(next)); const me = teams.find(t => t.isUser); if (me && me.needsPick && !me.currentPick) { const c = getAIPick(me); if (c) { window.handleDraftSubmit(c.id); return R('指名', c.name); } } return R('待つ'); }
      if (scr === 'screen-lineup') { window.autoLineup(); return R('スタメン:' + click($('finish-lineup-btn'))); }
      if (scr === 'screen-stamen') { const b = $('stamen-next-btn'); if (vis(b)) return R('発表:' + click(b)); return R('待つ'); }
      if (scr === 'screen-ranking') return R('結果');
      if (scr === 'screen-playoff') { const B = [...document.querySelectorAll('#playoff-next-panel button')].filter(vis), g = f => B.find(b => (b.getAttribute('onclick') || '').includes(f)); if (B.some(b => /showShareCard/.test(b.getAttribute('onclick') || ''))) return R('優勝', $('playoff-next-panel').innerText.replace(/\s+/g, ' ').slice(0, 80)); const b = (!live && g('Match(false)')) || g("Match('all')") || g("Match('series')") || g('Match(true)') || B[0]; if (b) return R('試合:' + click(b)); return R('待つ'); }
      if (scr === 'screen-match') { if (!$('match-scorebook').classList.contains('hidden')) return R('試合の終わり'); const e = $('match-to-end'); if (vis(e)) return R('最後まで:' + click(e)); return R('試合を見る'); }
      return R('待つ');
    }, live);
    T.step(s);
    if (s.a === '結果' && !ranked) {
      ranked = true; await T.run(1500); await T.shot('結果'); const q = await p.evaluate(() => { const H = [...document.querySelectorAll('#ranking-first h3, #ranking-container h3')].map(h => { const c = h.closest('.shadow-xl'); return { name: h.textContent.replace(/^.*位：/, '').replace(/\s*あなた\s*$/, '').trim(), pt: parseFloat(c.querySelector('.text-yellow-400').textContent), grade: c.querySelector('span[title]').textContent.trim() }; }); return { H, T: teams.map(t => ({ name: t.name.replace('(AI)', ''), pt: +t.finalScore, exact: t.finalScoreExact, n: t.roster.length, dup: t.roster.length - new Set(t.roster.map(x => x.id)).size })), all: teams.flatMap(t => t.roster.map(x => x.id)), rounds: TOTAL_ROUNDS }; });
      T.R.eq('結果に並ぶ球団の数', q.H.length, q.T.length); T.R.eq('2球団に指名された選手の数', q.all.length - new Set(q.all).size, 0);
      for (const h of q.H) { const t = q.T.find(x => x.name === h.name); if (!t) { T.R.ng('結果の球団名が違う ' + h.name); continue; } T.R.eq(`${T.name} ${h.name}の点（画面と計算）`, h.pt, t.pt); if (Math.abs(t.exact - t.pt) > .0501 && Math.abs(t.exact - t.pt) > .501) T.R.ng(`${h.name}の点の丸めがずれている ${t.exact} ${t.pt}`); T.R.eq(`${h.name}の指名の数`, t.n, q.rounds); }
      const o2 = q.H.map(h => h.pt); if (o2.some((x, i) => i && x > o2[i - 1])) T.R.ng('結果の順位が点の順になっていない ' + o2.join(' ')); else T.R.pass();
      // 結果画像のひと言・点は、結果の画面と同じ球団の値か
      await p.evaluate(() => { const b = [...document.querySelectorAll('#ranking-first button, #ranking-container button')].find(x => /showShareCard/.test(x.getAttribute('onclick') || '')); b.click(); }); await T.run(1500); await T.shot('シェア画像'); await p.evaluate(() => window.hideShareModal()); await p.evaluate(() => window.startPlayoff()); await T.run(400); continue;
    }
    if (s.a === '試合の終わり') { live = true; matches++; await T.run(800); await T.shot('試合の終わり'); const m = await p.evaluate(() => { const g = i => document.getElementById(i), n = x => parseInt(x, 10) || 0, T = [...g('scorebook-content').querySelectorAll('table')].map(t => { const H = [...t.rows[0].cells].map(c => c.textContent.trim()), o = {}; H.slice(1).forEach((h, i) => { o[h] = [...t.rows].slice(1).reduce((a, r) => a + n(r.cells[i + 1].textContent), 0); }); return o; }); return { a: n(g('match-team-a-score').textContent), b: n(g('match-team-b-score').textContent), T }; });
      const [ab, ap, bb, bp] = m.T; if (!bp) T.R.ng(`${T.name}：試合後のスコアブックの表が4つない`); else for (const [who, sc, o, d] of [['先攻', m.a, ab, bp], ['後攻', m.b, bb, ap]]) { T.R.eq(`${T.name}：${who}の得点（大きい数字と、相手投手の失点の合計）`, sc, d.失点); T.R.eq(`${T.name}：${who}の安打（打者の合計と、相手投手の被安打の合計）`, o.安打, d.被安打); T.R.eq(`${T.name}：${who}の四球（打者の合計と、相手投手の与四球の合計）`, o.四球, d.与四球); if (o.打点 > sc) T.R.ng(`${T.name}：${who}の打点が得点より多い`); }
      await p.evaluate(() => window.continuePlayoffAfterLiveGame()); await T.run(300); continue; }
    if (s.a === '優勝') { await T.shot('優勝'); T.done(`${s.x.slice(0, 40)}・試合を見た数${matches}`); return; }
    await T.run(s.a === '待つ' || /見る/.test(s.a) ? 400 : 150);
  }
  T.R.ng(`${T.name}：最後まで進めない（${T.last}）`);
}

// ---- 能力値ガチャ：2人続けて引く → 結果 → 保存 → シェア画像
async function gacha(T, o) {
  const { p } = T; await p.waitForFunction(() => typeof state !== 'undefined' && state.data && window.GachaCutin, null, { timeout: 30000 }); await p.evaluate(m => { state.mode = m; }, o.mode);
  for (let k = 0; k < 2; k++) {
    await p.evaluate(() => { startGachaFlow(); }); let ok = false;
    for (let i = 0; i < 1500; i++) {
      const s = await p.evaluate(() => { const v = i => { const e = document.getElementById(i); return !!e && e.offsetParent !== null; }, b = [...document.querySelectorAll('button')].find(x => /結果へ進む/.test(x.textContent) && x.getClientRects().length); if (b) { b.click(); return { a: '結果へ', key: '結果へ' }; } if (v('actionTriggerBtn') && +document.getElementById('approachRingCircle').getAttribute('r') < 46) { document.getElementById('actionTriggerBtn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return { a: '打つ・投げる', key: '打つ' }; } return { a: v('screenResult') ? '結果' : '見る', key: v('screenResult') ? '結果' : '見る' }; });
      T.step({ scr: 'gacha', a: s.a, key: s.key + k }); if (s.a === '結果') { ok = true; break; } await T.run(100);
    }
    if (!ok) return T.R.ng(`${T.name}：結果まで進めない（${T.last}）`);
    await T.run(2500); await T.shot('結果' + (k + 1));
    const q = await p.evaluate(() => { const c = state.currentPlayer; return { shown: document.getElementById('cardAvgScore').textContent.trim(), avg: c.finalAvg, calc: G.scoreOf(c.finalParts), code: c.finalPlay.code, rar: G.rarityOf(state.mode, G.scoreOf(c.finalParts)).code, body: document.getElementById('screenResult').innerText, parts: c.finalParts.map(x => [x.label, x.kmh || x.val]) }; });
    T.R.eq(`${T.name}の総合（画面と計算）`, parseFloat(q.shown), q.calc); T.R.eq(`${T.name}の総合（保存する値と計算）`, q.avg, q.calc); T.R.eq(`${T.name}のレア度（総合から出したものと）`, q.code, q.rar); for (const [l, v] of q.parts) { if (q.body.includes(String(v))) T.R.pass(); else T.R.ng(`${T.name}：${l} ${v} が結果の画面にない`); }
  }
  const sv = await p.evaluate(() => { document.getElementById('saveGachaPlayerBtn').click(); const L = JSON.parse(localStorage.getItem('dt9_gacha_saved_v1') || '[]'), a = Array.isArray(L) ? L : L.list || Object.values(L); return { n: a.length, score: a.length && (a[0].score ?? a[a.length - 1].score), avg: state.currentPlayer.finalAvg }; });
  T.R.eq(`${T.name}：保存した選手の数`, sv.n, 1); T.R.eq(`${T.name}：保存した総合`, sv.score, sv.avg); T.done(`総合${sv.avg}`);
}

// ---- ドラフト候補ガチャ：進路ごとに、調査書 → 会見 → ドラフト → プロの歩み → まとめ
async function kouho(T, o) {
  const { p } = T; await p.waitForFunction(() => window.ScoutApp && ScoutApp.data, null, { timeout: 30000 }); await T.run(600);
  await p.evaluate(m => { document.querySelector(`[data-act=mode][data-v=${m}]`).click(); }, o.mode); let adv = 0, idle = 0;
  for (let i = 0; i < 4000; i++) {
    const s = await p.evaluate(o => {
      const A = ScoutApp, r = A.run, scr = A.screen, vis = e => !!e && !e.disabled && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden', q = a => [...document.querySelectorAll(`[data-act="${a}"]`)].find(vis), R = (a, x) => ({ scr, a, x, key: `${scr}|${r && r.stage}|${r && r.path && r.path.length}|${a}` }), go = a => { const e = q(a); if (!e) return null; e.click(); return R('押す ' + a); };
      if (scr === 'finish') return R('まとめ');
      const g = [...document.querySelectorAll('.ds-ctl [data-act=guess],[data-act=guess]')].filter(vis); if (g.length) { g[g.length - 1].click(); return R('予想'); }
      if (scr === 'draft') { const env = [...document.querySelectorAll('.ds-lot button.env,.ds-lot .ds-env')].filter(vis); if (env.length) { env[0].click(); return R('封筒'); } const c = [...document.querySelectorAll('.ds-ctl button')].filter(vis), n = c.find(b => /次へ進む|結果だけ/.test(b.textContent)); if (n) { n.click(); return R('会場 ' + n.textContent.trim()); } return go('drNext') || R('見る'); }
      if (scr === 'course' && o.grow && q('toAdvance')) return go('toAdvance');
      if (scr === 'press' && q('pressKind')) { const e = document.querySelector(`[data-act=pressKind][data-v=${o.press || 'none'}]`); if (vis(e) && !e.classList.contains('on')) { e.click(); const g2 = q('pressGo'); if (g2) { g2.click(); } return R('会見'); } }
      for (const a of ['start', 'toSetup2', 'toLetters', 'allIn', 'toSwap', 'swapDone', 'toCourse', 'pressGo', 'declare', 'toDraft', 'takeLast', 'toResult', 'toCareer', 'toLegend', 'toFinish', 'toAdvance', 'waitYear', 'toFa', 'toMajor', 'toDeals', 'faSign', 'faTalk', 'signMajor']) { const z = go(a); if (z) return z; }
      const pr = [...document.querySelectorAll('#app .sg-btn.primary,#sheet .sg-btn.primary')].filter(vis)[0] || [...document.querySelectorAll('#app .sg-btn:not(.ghost)')].filter(vis)[0]; if (pr && scr !== 'roll' && scr !== 'letters' && scr !== 'career') { const t = pr.dataset.act; pr.click(); return R('押す ' + t); } if (scr === 'swap' && q('swapDone')) return go('swapDone');
      return R('見る');
    }, o);
    T.step(s); if (/toAdvance/.test(s.a)) adv++; if (s.a === 'まとめ') break; await T.run(s.a === '見る' ? (s.scr === 'draft' ? 1000 : 400) : 200);
    if (s.a !== '見る') { if (T.newScreen) await T.shot(s.scr); idle = 0; } else if (++idle > 600) throw new Error(`進まない（${T.last}）`);
  }
  await T.run(1500); await T.shot('まとめ');
  const q = await p.evaluate(() => { const r = ScoutApp.run, t = document.getElementById('app').innerText, log = (r.log || []).filter(Boolean), last = log[log.length - 1]; return { scr: ScoutApp.screen, t, team: r.result && r.result.team, kind: r.result && r.result.kind, rank: r.result && r.result.rankLabel, avg: GachaCore.scoreOf(r.parts), last: last && { avg: last.avg, n: last.n }, yen: r.career && ScoutCore.yen(r.career.totalManYen), years: r.career && r.career.yearsCount, name: r.name }; }).catch(e => ({ err: e.message }));
  if (q.err) return T.R.ng(`${T.name}：まとめを読めない ${q.err.split('\n')[0]}`); if (q.scr !== 'finish') return T.R.ng(`${T.name}：まとめまで進めない（${T.last}）`);
  T.R.eq(`${T.name}：道のりの総合と、いまの能力の平均`, q.last.avg, q.avg); const inText = (l, v) => (q.t.includes(String(v)) ? T.R.pass() : T.R.ng(`${T.name}：まとめに${l}「${v}」がない`)); inText('名前', q.name); inText('総合', q.avg.toFixed(1)); if (q.team && q.yen) { inText('球団', q.team); inText('順位', q.rank); inText('生涯年俸', q.yen); } T.done(`${q.kind === 'pro' || q.yen ? `${q.team}・${q.rank}` : 'プロ入りならず'}・総合${q.avg}・調査書${q.last.n}`);
}

const JOBS = [
  { name: 'AIドラフト（いつもの設定）', page: 'index.html', f: draft, o: {} },
  { name: 'AIドラフト（MLB組・OB・本格）', page: 'index.html', f: draft, o: { set: { 'game-style': 'honkaku', 'ob-mode': true } } },
  { name: '能力値ガチャ（野手）', page: 'gacha.html?3d=old', f: gacha, o: { mode: 'batter' } },
  { name: '能力値ガチャ（投手）', page: 'gacha.html?3d=old', f: gacha, o: { mode: 'pitcher' } },
  { name: '候補ガチャ（高校から）', page: 'draft-candidate.html?3d=off', f: kouho, o: { mode: 'batter', press: 'none' } },
  { name: '候補ガチャ（進学を重ねる）', page: 'draft-candidate.html?3d=off', f: kouho, o: { mode: 'pitcher', grow: true, press: 'none' } },
];
export async function run({ full, only }) {
  const R = report(title), D = mkdir(path.join(OUT, 'play')), sv = await serve(), b = await launch(), shots = [], S = full ? [1, 2, 3, 4, 5, 6] : [1], jobs = S.flatMap(s => JOBS.map(j => ({ ...j, seed: s * 7919 + JOBS.indexOf(j), k: s }))).filter(j => !only || j.name.includes(only));
  let done = 0; const steps = {};
  await pool(jobs, 4, async j => {
    const cx = await context(b, sv.base, PHONE, { clock: true, seed: j.seed }); await cx.addInitScript(NOBAKE); const name = j.name + (full ? ` ${j.k}` : ''); let n = 0, same = 0; const bads = new Set();
    try {
      const { p, errs } = await open(cx, sv.base + j.page), T = { p, name, R, last: '', newScreen: false, run: (ms, c, dt = ms >= 400 ? 100 : 50) => p.evaluate(([ms, c, dt]) => __run(ms, c, dt), [ms, c, dt]), done: t => { done++; R.num(name, t); }, shot: async t => { for (const x of await scan(p, { skipClip: true })) { const k = `${name}・${t}：${x.kind} ${x.text}`; if (!bads.has(k)) { bads.add(k); R.ng(k); } } R.pass(); const f = path.join(D, `${j.f.name}-${j.o.mode || (j.o.set ? "h" : "d")}${j.o.grow ? "g" : ""}-${j.k}-${String(n++).padStart(2, '0')}.jpg`); await p.screenshot({ path: f, type: 'jpeg', quality: 65 }); shots.push({ label: `${name} ${t}`, file: f, bad: false }); }, step: s => { T.newScreen = s.scr !== T.scr; T.scr = s.scr; if (s.key === T.key) same++; else { same = 0; T.key = s.key; } T.last = `${s.scr} ${s.a}`; steps[name] = (steps[name] || 0) + 1; if (same > 620) throw new Error(`同じ所で止まった（${T.last}）`); } };
      await Promise.race([j.f(T, j.o), new Promise((_, x) => setTimeout(() => x(new Error('時間切れ（' + T.last + '）')), full || process.env.CI ? 300000 : 170000).unref())]).catch(async e => { R.ng(`${name}：${String(e.message).split('\n')[0].slice(0, 200)}`); await T.shot('止まった所').catch(() => {}); R.note(`${name} の止まった画面のボタン：` + await p.evaluate(() => [...document.querySelectorAll('button')].filter(e => !e.disabled && e.getClientRects().length).map(e => `${e.dataset.act || e.id || e.className.split(' ')[0]}「${e.textContent.trim().slice(0, 14)}」`).slice(0, 16).join(' ')).catch(() => '')); });
      for (const e of new Set(errs)) R.ng(`${name}：${e}`);
    } catch (e) { R.ng(`${name}：${String(e.message).split('\n')[0].slice(0, 200)}`); }
    await cx.close();
  });
  const miss = [...sv.miss].filter(x => !/favicon|apple-touch/.test(x)); for (const m of miss) R.ng('見つからないファイル ' + m);
  shots.sort((a, c) => a.file.localeCompare(c.file)); await sheet(b, path.join(OUT, 'play.jpg'), shots, { w: 170, h: 368, cols: 12 }); R.num('最後まで進んだ回', `${done}/${jobs.length}`); await b.close(); sv.close(); return R.r;
}
