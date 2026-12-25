// シミュレーション検証：AIだけでドラフト → 採点 → 総当たりの試合を回し、偏りと記録の食い違いを見る。ゲームの関数をそのまま呼ぶ
import { PHONE, serve, launch, context, open, report, pool } from './lib.mjs';

export const title = 'シミュレーション検証（AIだけのドラフトと総当たり）';
// 見張る幅。200回のドラフト・約16万試合を回した値（相関0.24・平均順位5.4・得点7.4・引き分け2%・投手54%）を真ん中に、軽い回のばらつきで外れない広さにした。
// 外れたら、採点・AIの指名・試合の計算のどれかが動いている。わざと変えたときは、--full で測り直してここを合わせる
export const BAND = { 点と勝ち数の相関: [.05, .5], 点が1位の球団の平均順位: [3.2, 7.6], '1試合の得点（両チーム）': [6.4, 8.4], 引き分けの割合: [.004, .06], 投手の1位指名の割合: [.35, .75] };
// --full は200回ぶんの平均なので、狭い幅で見る。軽い回では見えない小さな動き（相関が 0.24 → 0.10 など）は、こちらで見つける
export const BAND_FULL = { 点と勝ち数の相関: [.16, .34], 点が1位の球団の平均順位: [4.5, 6.2], '1試合の得点（両チーム）': [7, 7.8], 引き分けの割合: [.012, .03], 投手の1位指名の割合: [.46, .62] };
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;

export async function run({ full }) {
  const R = report(title), DR = full ? 200 : 24, LOOP = full ? 6 : 3, PAR = 4, sv = await serve(), b = await launch(), res = [];
  await pool(Array.from({ length: PAR }, (_, i) => i), PAR, async k => {
    const cx = await context(b, sv.base, PHONE, { seed: 1000 + k }), { p, errs } = await open(cx, sv.base + 'index.html'); await p.waitForFunction(() => typeof localFinishLineup === 'function' && typeof runInstantGame === 'function');
    for (let d = 0; d < DR / PAR; d++) {
      const hk = (d + k) % 3 === 2, r = await p.evaluate(([seed, hk, LOOP]) => {
        __seed(seed); setGameStyle(hk ? 'honkaku' : 'casual'); mlbModeOn = seed % 2 === 0; obModeOn = false; draftMode = 'npb'; availablePlayers = [...initialDatabase, ...(mlbModeOn ? mlbPlayersOn(mlbTodayJst()) : [])];
        const names = shuffleArray([...ALL_TEAMS]); teams = names.map((n, i) => ({ id: i, name: i ? n + '(AI)' : n, baseName: n, isUser: !i, color: TEAM_STYLE[n], roster: [], needsPick: true, scouting: TEAM_SCOUTING[n] || DEFAULT_SCOUTING })); const order = shuffleArray(teams.map(t => t.id)), first = [];
        for (let q = 1; q <= TOTAL_ROUNDS; q++) (q % 2 ? order : [...order].reverse()).forEach(id => { const t = teams[id], x = getAIPick(t); if (x) { if (q === 1) first.push(x); t.roster.push(x); availablePlayers = availablePlayers.filter(y => y.id !== x.id); } });
        startLineupPhase(); window.autoLineup(); localFinishLineup(); const T = teams, W = T.map(() => [0, 0, 0]), runs = [], bad = []; let g = 0, tie = 0;
        for (let l = 0; l < LOOP; l++) for (let a = 0; a < T.length; a++) for (let c = 0; c < T.length; c++) { if (a === c) continue; const s = createMatchState(T[a], T[c], { gameNoA: g, gameNoB: g }); checkPitcherChange(s, null); let i = 0, z; for (; i < 600; i++) { z = gameTick(s, null); if (z.done) break; } g++; if (i >= 600) bad.push('試合が終わらない');
          const S = (L, f) => L.batters.reduce((n, x) => n + x.stats[f], 0), P = (L, f) => [...new Set([...(L.pitchers.seq || []), L.pitchers.sp, L.pitchers.rp, L.pitchers.cp].filter(Boolean))].reduce((n, x) => n + x.stats[f], 0);
          for (const [L, O, sc, who] of [[s.lineupA, s.lineupB, s.scoreA, '先攻'], [s.lineupB, s.lineupA, s.scoreB, '後攻']]) { if (S(L, 'hit') !== P(O, 'hit')) bad.push(`${who}の安打 ${S(L, 'hit')} と相手投手の被安打 ${P(O, 'hit')}`); if (S(L, 'bb') !== P(O, 'bb')) bad.push(`${who}の四球 ${S(L, 'bb')} と相手投手の与四球 ${P(O, 'bb')}`); if (sc !== P(O, 'run')) bad.push(`${who}の得点 ${sc} と相手投手の失点 ${P(O, 'run')}`); if (S(L, 'rbi') > sc) bad.push(`${who}の打点 ${S(L, 'rbi')} が得点 ${sc} より多い`); if (S(L, 'hr') > S(L, 'hit')) bad.push(`${who}の本塁打が安打より多い`); }
          runs.push(s.scoreA + s.scoreB); if (s.scoreA === s.scoreB) { tie++; W[a][2]++; W[c][2]++; } else if (s.scoreA > s.scoreB) { W[a][0]++; W[c][1]++; } else { W[c][0]++; W[a][1]++; } }
        return { hk, pt: T.map(t => t.finalScoreExact), W, runs: runs.reduce((x, y) => x + y, 0) / runs.length, tie: tie / g, g, bad: [...new Set(bad)].slice(0, 4), short: T.filter(t => t.roster.length !== TOTAL_ROUNDS).length, nan: T.filter(t => !Number.isFinite(t.finalScoreExact) || t.radarData.some(x => !Number.isFinite(x))).length, pit: first.filter(x => x.pStats).length / first.length, gr: T.map(t => getGradeInfo(t.finalScore, T.length).grade), cm: T.filter(t => !t.comment || /undefined|NaN/.test(t.comment)).length };
      }, [k * 1000 + d + 1, hk, LOOP]); res.push(r);
    }
    for (const e of new Set(errs)) R.ng(e); await cx.close();
  });
  const rank = a => a.map(x => 1 + a.filter(y => y > x).length + (a.filter(y => y === x).length - 1) / 2), corr = (x, y) => { const a = avg(x), c = avg(y); let n = 0, p = 0, q = 0; x.forEach((v, i) => { n += (v - a) * (y[i] - c); p += (v - a) ** 2; q += (y[i] - c) ** 2; }); return n / Math.sqrt(p * q || 1); };
  R.num('点と勝ち数の相関（ばらつき10〜90%）', (a => `${a[Math.floor(a.length * .1)].toFixed(2)}〜${a[Math.floor(a.length * .9)].toFixed(2)}`)(res.map(r => corr(r.pt, r.W.map(w => w[0] + w[2] / 2))).sort((x, y) => x - y)));
  const wins = r => r.W.map(w => w[0] + w[2] / 2), V = { 点と勝ち数の相関: avg(res.map(r => corr(r.pt, wins(r)))), 点が1位の球団の平均順位: avg(res.map(r => rank(wins(r))[r.pt.indexOf(Math.max(...r.pt))])), '1試合の得点（両チーム）': avg(res.map(r => r.runs)), 引き分けの割合: avg(res.map(r => r.tie)), 投手の1位指名の割合: avg(res.map(r => r.pit)) };
  for (const [k, [lo, hi]] of Object.entries(full ? BAND_FULL : BAND)) { if (V[k] >= lo && V[k] <= hi) R.pass(); else R.ng(`${k} ${V[k].toFixed(2)} が、いつもの幅 ${lo}〜${hi} の外`); R.num(k, V[k].toFixed(2)); }
  for (const r of res) { R.eq('12球団の指名の数がそろわない球団', r.short, 0); R.eq('点が数字でない球団', r.nan, 0); R.eq('採点コメントがおかしい球団', r.cm, 0); if (r.bad.length) r.bad.forEach(x => R.ng(`試合の記録：${x}`)); else R.pass(r.g * 10); }
  const G = {}; res.flatMap(r => r.gr).forEach(x => { G[x] = (G[x] || 0) + 1; }); const n = res.length * 12; R.num('ドラフト', res.length); R.num('試合', res.reduce((a, r) => a + r.g, 0)); R.num('ランクの出方', Object.keys(G).sort().map(k => `${k} ${(G[k] / n * 100).toFixed(1)}%`).join(' ')); if (!full) R.note('軽い回は回数が少ないので、ランクの出方は目安。細かく見るときは --full'); await b.close(); sv.close(); return R.r;
}
