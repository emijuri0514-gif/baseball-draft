// 選手名鑑（players.html）とポジション別ランキング（rankings.html）の中身を、ゲーム本体の選手データ
// （index.html の initialDatabase）から作って、HTML に直接書き込む。手で書き写さない。
// usage: npm run build:player-pages        … 2つのページの中身を書き直す
//        npm run check:player-pages        … 書き込み済みの中身が最新か確かめる（PRのチェックで使う）
// ★ 前は2つのページが開くたびに index.html を読み込んで表示していた。検索エンジンに中身を読んでもらえるよう、
//   一覧とランキングは HTML に書いておく形にした（2026-12-13）。選手データを変えたら、これを作り直すのを忘れない。
// ★ ランキングの点数は、index.html の getPosScore()（と、その中で使う defPosValue・expandBestPos）を
//   そのまま取り出して使う。ページ側に計算式を書き写さない（前は書き写していて、本体の直しに付いていけていなかった）。
import fs from 'fs';

const ROOT = new URL('../', import.meta.url);
const read = f => fs.readFileSync(new URL(f, ROOT), 'utf8');
const html = read('_src/index.html');

// ---- 本体から選手データと関数を取り出す ----
const start = html.indexOf('const initialDatabase');
const end = start === -1 ? -1 : html.indexOf('];', start);
if (end === -1) fail('index.html から initialDatabase を見つけられませんでした（本体の選手データの書き方が変わった？）');
const db = new Function(html.slice(start, end + 2) + '; return initialDatabase;')();
if (!Array.isArray(db) || db.length < 100) fail(`選手データの形がおかしい（${db && db.length}人）`);
// ★ 2026-12-13 MLB組とOBも名鑑に載せる（決定）。OB は OB_STAGE（追加の日）を使うので一緒に取り出す
function sliceArray(startToken) {
  const i = html.indexOf(startToken);
  if (i === -1) fail(`index.html から ${startToken} を見つけられませんでした`);
  const j = html.indexOf('\n    ];', i);
  if (j === -1) fail(`${startToken} の終わりが見つかりませんでした`);
  return html.slice(i, j + 7);
}
const mlbDb = new Function(sliceArray('const MLB_DATABASE = [') + ' return MLB_DATABASE;')();
const obStage = html.slice(html.indexOf('const OB_STAGE'), html.indexOf('\n', html.indexOf('const OB_STAGE')));
const obDb = new Function(obStage + '\n' + sliceArray('const OB_DATABASE = [') + ' return OB_DATABASE;')();
if (!mlbDb.every(p => p.mlb && p.mlb.from) || !obDb.every(p => p.ob && p.ob.from)) fail('MLB組・OB の選手に mlb.from / ob.from がない');

function fnSource(name) {
  const i = html.indexOf(`function ${name}(`);
  if (i === -1) fail(`index.html から ${name}() を見つけられませんでした`);
  let j = html.indexOf('{', i), depth = 0;
  for (; j < html.length; j++) {
    if (html[j] === '{') depth++;
    else if (html[j] === '}' && --depth === 0) return html.slice(i, j + 1);
  }
  fail(`${name}() の終わりが見つかりませんでした`);
}
const getPosScore = new Function(
  ['expandBestPos', 'defPosValue', 'getPosScore'].map(fnSource).join('\n') + '\nreturn getPosScore;'
)();

const TEAMS = ['巨人', '阪神', 'DeNA', '中日', 'ヤクルト', '広島', 'オリックス', 'ロッテ', 'ソフトバンク', '楽天', '日本ハム', '西武'];
const TEAM_STYLE = {
  '巨人': { bg: 'bg-[#f97316]', text: 'text-gray-900' },
  '阪神': { bg: 'bg-[#eab308]', text: 'text-gray-900' },
  'DeNA': { bg: 'bg-[#0ea5e9]', text: 'text-gray-900' },
  'ヤクルト': { bg: 'bg-[#22c55e]', text: 'text-gray-900' },
  '中日': { bg: 'bg-[#2563eb]', text: 'text-white' },
  '広島': { bg: 'bg-[#dc2626]', text: 'text-white' },
  'オリックス': { bg: 'bg-[#0f172a]', text: 'text-white' },
  'ロッテ': { bg: 'bg-[#6b7280]', text: 'text-white' },
  'ソフトバンク': { bg: 'bg-[#fde047]', text: 'text-gray-900' },
  '楽天': { bg: 'bg-[#9f1239]', text: 'text-white' },
  '日本ハム': { bg: 'bg-[#7dd3fc]', text: 'text-gray-900' },
  '西武': { bg: 'bg-[#06b6d4]', text: 'text-gray-900' },
};
const bad = db.filter(p => !TEAMS.includes(p.team) || !(p.fStats || p.pStats));
if (bad.length) fail(`球団か能力値のない選手がいます：${bad.map(p => p.name).join('、')}`);

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// 「外」（外野。左・中・右どこでも同じ）は中堅のランキングへ
const POS_SLUG = { '捕': 'catcher', '一': '1b', '二': '2b', '三': '3b', '遊': 'ss', '左': 'lf', '中': 'cf', '右': 'rf', '外': 'cf', 'DH': 'dh', '先発': 'sp', '中継': 'mid', '抑え': 'cl' };

// ---- 名鑑のカード（並びは球団順、球団の中は元のデータの順） ----
function badge(label, value) {
  return `<span class="bg-gray-900 text-gray-200 text-[10px] font-bold px-2 py-0.5 rounded">${label} ${value}</span>`;
}
function card(p, opt = {}) {
  const st = TEAM_STYLE[p.team];
  const stats = p.fStats
    ? [badge('ミート', p.fStats.meet), badge('パワー', p.fStats.pow), badge('走力', p.fStats.run), badge('守備力', p.fStats.def)]
    : [badge('球威', p.pStats.pow), badge('制球', p.pStats.con), badge(`スタミナ（${p.eval === '先発' ? '先発' : p.eval === '抑え' ? '抑え' : '中継ぎ'}）`, p.pStats.sta)];
  const dp = p.fStats && p.fStats.defPos;
  const defPos = dp
    ? `<details class="mb-2 text-[11px] text-gray-300" ontoggle="if(this.open&&typeof gtag==='function')gtag('event','cta_click',{month:new Date().getMonth()+1,target:'defpos_players'})"><summary class="cursor-pointer text-blue-400">守備位置を見る</summary>${Object.entries(dp).map(([k, v]) => `${esc(k)} ${v}`).join(' ／ ')}</details>`
    : '';
  const slugPos = (p.bestPos || []).find(pos => POS_SLUG[pos]);
  const rankLink = slugPos ? `<a href="rankings.html#pos-${POS_SLUG[slugPos]}" class="text-[11px] text-blue-400 hover:underline">ランキングを見る</a>` : '';
  const from = opt.from ? ` data-from="${esc(opt.from)}"` : '';
  const note = opt.note ? `<p class="text-[11px] text-gray-400 mb-2">${esc(opt.note)}</p>` : '';
  return `<div class="bg-gray-800 rounded-lg overflow-hidden shadow" data-name="${esc(p.name)}" data-team="${esc(p.team)}" data-pos="${esc(p.pos)}"${from}>
<div class="${st.bg} ${st.text} text-xs font-black px-3 py-1 flex justify-between items-center"><span>${esc(opt.label || p.team)}</span><span>${esc(p.eval)}</span></div>
<div class="p-3">
<h3 class="font-black text-base mb-2 break-words">${esc(p.name)}</h3>
${note}<div class="flex flex-wrap gap-1 mb-2">${stats.join('')}</div>
${defPos}<div class="flex items-center justify-between gap-2 flex-wrap"><a href="https://sp.baseball.findfriends.jp/player/${p.ffId || p.id}/" target="_blank" rel="noopener noreferrer" class="text-[11px] text-blue-400 hover:underline">選手詳細を見る（週刊ベースボールONLINE）</a>${opt.noRank ? '' : rankLink}</div>
</div>
</div>`;
}
const sorted = TEAMS.flatMap(t => db.filter(p => p.team === t));
// 一覧の途中の広告の枠（中身は js/ads.js が作る）。カードではないので <aside> にして、絞り込みの対象から外す
const adBreak = place => `<aside class="ad-break col-span-full" data-ad-place="${place}" data-ad-auto hidden></aside>`;
const cardsHtml = TEAMS.flatMap((t, i) => [...sorted.filter(p => p.team === t).map(p => card(p)), ...(i === 0 ? [adBreak('list_top')] : [])]).join('\n');
// MLB組：出てきた日の順（同じ日は元の並び）。OB：追加の日の順
const byFrom = (a, b, k) => (a[k].from < b[k].from ? -1 : a[k].from > b[k].from ? 1 : 0);
const mlbHtml = [...mlbDb].sort((a, b) => byFrom(a, b, 'mlb')).map(p => card(p, { label: `${p.mlb.team}（元${p.team}）`, note: `能力値は日本時代（${p.mlb.years}年）の成績から`, from: p.mlb.from, noRank: true })).join('\n');
const obHtml = [...obDb].sort((a, b) => byFrom(a, b, 'ob')).map(p => card(p, { label: `OB（${p.ob.team}）`, note: `${p.ob.from.slice(5).replace('-', '/')}に追加`, from: p.ob.from, noRank: true })).join('\n');
const teamOptions = TEAMS.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
const nBat = db.filter(p => p.fStats).length, nPit = db.length - nBat;

// ---- ランキング（守備位置ごとに上位10人） ----
const BATTER_POS = ['捕', '一', '二', '三', '遊', '左', '中', '右', 'DH'];
const PITCHER_POS = ['先発', '中継', '抑え'];
const POS_LABEL = { '捕': '捕手', '一': '一塁手', '二': '二塁手', '三': '三塁手', '遊': '遊撃手', '左': '左翼手', '中': '中堅手', '右': '右翼手', 'DH': '指名打者（DH）', '先発': '先発投手', '中継': '中継ぎ投手', '抑え': '抑え投手' };
const TOP = 10;
function statLine(p) {
  if (p.fStats) return `ミート${p.fStats.meet} パワー${p.fStats.pow} 走力${p.fStats.run} 守備${p.fStats.def}`;
  return `球威${p.pStats.pow} 制球${p.pStats.con} スタミナ${p.pStats.sta}`;
}
function posCard(pos, players) {
  // 点数が同じときは名前の順（毎回同じ並びにするため）
  const top = players.map(p => ({ p, score: getPosScore(p, pos) }))
    .sort((a, b) => b.score - a.score || (a.p.name < b.p.name ? -1 : 1)).slice(0, TOP);
  const rows = top.map((r, i) => `<li class="flex items-start gap-2 py-1.5 border-b border-gray-700 last:border-0">
<span class="w-6 text-yellow-400 font-black text-sm shrink-0">${i + 1}</span>
<div class="flex-1 min-w-0"><div class="flex items-baseline gap-2 flex-wrap"><span class="font-bold">${esc(r.p.name)}</span><span class="text-[10px] text-gray-400 whitespace-nowrap">${esc(r.p.team)}</span></div>
<div class="text-[10px] text-gray-400">${statLine(r.p)}</div></div>
</li>`).join('\n');
  return `<section id="pos-${POS_SLUG[pos]}" class="bg-gray-800 rounded-lg p-4 scroll-mt-20">
<h2 class="font-black text-yellow-400 mb-2">${POS_LABEL[pos]}</h2>
<ol>
${rows}
</ol>
</section>`;
}
const batters = db.filter(p => p.fStats), pitchers = db.filter(p => p.pStats);
const rankingHtml = [...BATTER_POS.map(pos => posCard(pos, batters)), ...PITCHER_POS.map(pos => posCard(pos, pitchers))]
  .flatMap((h, i) => i === 1 ? [h, adBreak('list_top')] : i === 7 ? [h, adBreak('list_mid')] : [h]).join('\n');

// ---- 書き込む ----
function put(src, name, content) {
  const re = new RegExp(`(<!-- build:player-pages ${name} -->)[\\s\\S]*?(<!-- /build:player-pages ${name} -->)`);
  if (!re.test(src)) fail(`目印 <!-- build:player-pages ${name} --> が見つかりません`);
  const nl = content.includes('\n') || content.startsWith('<div') || content.startsWith('<section') ? '\n' : '';
  return src.replace(re, (_, a, b) => `${a}${nl}${content}${nl}${b}`);
}
const targets = {
  'players.html': s => put(put(put(put(put(put(s, 'cards', cardsHtml), 'mlb-cards', mlbHtml), 'ob-cards', obHtml), 'team-options', teamOptions), 'count', `${db.length}`), 'count-detail', `野手${nBat}人・投手${nPit}人`),
  'rankings.html': s => put(put(s, 'ranking', rankingHtml), 'count', `${db.length}`),
};
const check = process.argv.includes('--check');
let stale = [];
for (const [f, fn] of Object.entries(targets)) {
  const cur = read(f), next = fn(cur);
  if (check) { if (cur !== next) stale.push(f); }
  else { fs.writeFileSync(new URL(f, ROOT), next); console.log(`${f} を書き直しました（${db.length}人）`); }
}
if (check) {
  if (stale.length) fail(`${stale.join('・')} の中身が選手データと合っていません。npm run build:player-pages を実行してコミットしてください`);
  console.log(`✓ players.html・rankings.html は最新です（${db.length}人）`);
}

function fail(msg) { console.error(msg); process.exit(1); }
