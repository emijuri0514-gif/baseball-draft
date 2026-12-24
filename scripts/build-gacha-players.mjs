// 能力値ガチャの選手一覧（能力値つき）を、ゲーム本体の選手データ（index.html の initialDatabase・MLB_DATABASE・BATTER_EYE）から作る。手で書き写さない。
// usage: node scripts/build-gacha-players.mjs           … data/gacha-players.json を書き出す
//        node scripts/build-gacha-players.mjs --check   … 書き出し済みのファイルが最新か確かめる
// ・野手：ミート・パワー・走力・守備・選球眼。選球眼は本体の BATTER_EYE（四球の出やすさの倍率）を、
//   同じ野手たちのミートの並びに当てはめて 0〜100 の目盛りにしたもの（倍率の順位が同じなら値も同じ順位）。成績の計算には倍率をそのまま使う
// ・投手：球威・制球・スタミナ・最速と、本職（先発・中継・抑え）。最速は scripts/gacha-pitcher-velocity.json（Wikipedia にある、プロで計測した自己最速）の km/h（kmh）を、
//   同じ投手たちの球威の並びに当てはめて 0〜100 の目盛りにしたもの（vel。km/h の順位が同じなら値も同じ順位）。成績の計算には km/h をそのまま使う。
//   表に無い投手（プロでの数字が見つからない投手・スピードガンの無かった時代の OB）は、最速の枠には出ない（vel を付けない）
// ・OB（ゲームの OBモードの12人）も入る。チームは「OB（当時の球団）」。OB は選球眼の値が無いので、選球眼の枠には出ない
// ・realNames：名前の欄で止める実在の選手の名前（現役・MLB組・OB・ゲームから外した選手）
// ・選手名（n）は、外国人選手はゲームと同じく名字だけ（同じ名字がいれば頭文字つき）
// ・大谷のように投手と打者で2枚ある選手は、それぞれ別の1人として入る
import fs from 'fs';

const OUT = new URL('../data/gacha-players.json', import.meta.url);
const html = fs.readFileSync(new URL('../_src/index.html', import.meta.url), 'utf8');
function grab(startText, endText, ret) {
  const s = html.indexOf(startText);
  const e = s === -1 ? -1 : html.indexOf(endText, s);
  if (e === -1) { console.error(`index.html から ${ret} を見つけられませんでした`); process.exit(1); }
  return new Function(html.slice(s, e + endText.length) + `; return ${ret};`)();
}
const db = grab('const initialDatabase = [', '];', 'initialDatabase');
const mlb = grab('const MLB_DATABASE', '];', 'MLB_DATABASE');
const eye = grab('const BATTER_EYE = {', '};', 'BATTER_EYE');
const ob = grab('const OB_STAGE', '];', 'OB_DATABASE');
const left = grab('const LEFT_DATABASE', '];', 'LEFT_DATABASE');
const velo = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('./gacha-pitcher-velocity.json', import.meta.url), 'utf8')).pitchers.map(r => [r.id, r.kmh]));

const all = [...db.map(p => ({ ...p, mlb: false })), ...mlb.map(p => ({ ...p, mlb: true }))];
const bats = all.filter(p => p.fStats);
const pits = all.filter(p => p.pStats);

// 選球眼の目盛り：倍率の順位を、ミートの値の並びに当てはめる
const meets = bats.map(p => p.fStats.meet).sort((a, b) => a - b);
const mults = bats.map(p => eye[p.id] ?? 1).sort((a, b) => a - b);
function eyeValue(m) {
  let lo = 0, hi = 0;
  while (lo < mults.length && mults[lo] < m) lo++;
  hi = lo; while (hi < mults.length && mults[hi] === m) hi++;
  const rank = (lo + Math.max(lo, hi - 1)) / 2 / Math.max(1, mults.length - 1);
  return meets[Math.round(rank * (meets.length - 1))];
}
// 最速の目盛り：km/h の順位を、最速のある投手たちの球威の値の並びに当てはめる（選球眼と同じ作り方）
const velPits = [...pits, ...ob.filter(p => p.pStats)].filter(p => velo[p.id] != null);
const pows = velPits.map(p => p.pStats.pow).sort((a, b) => a - b);
const kmhs = velPits.map(p => velo[p.id]).sort((a, b) => a - b);
function velValue(k) {
  let lo = 0, hi = 0;
  while (lo < kmhs.length && kmhs[lo] < k) lo++;
  hi = lo; while (hi < kmhs.length && kmhs[hi] === k) hi++;
  const rank = (lo + Math.max(lo, hi - 1)) / 2 / Math.max(1, kmhs.length - 1);
  return pows[Math.round(rank * (pows.length - 1))];
}
const withVel = (o, id) => (velo[id] != null ? { ...o, vel: velValue(velo[id]), kmh: velo[id] } : o);
const short = n => n.replace(/（[^）]*）$/, '');
// 外国人選手の表示名はゲームと同じ決まり（index.html の shortenForeignName）：名字だけ。同じ名字が2人以上いれば名前の頭文字を付ける
const KANA_INITIAL = grab('const KANA_INITIAL', '})();', 'KANA_INITIAL');
const FOREIGN_INITIAL_OVERRIDE = grab('const FOREIGN_INITIAL_OVERRIDE', '};', 'FOREIGN_INITIAL_OVERRIDE');
const surCount = {};
[...db, ...mlb].forEach(p => { const i = p.name.lastIndexOf('・'); if (i !== -1) { const k = p.name.slice(i + 1); surCount[k] = (surCount[k] || 0) + 1; } });
function display(name) {
  name = short(name);
  const idx = name.lastIndexOf('・');
  if (idx === -1) return name;
  const surname = name.slice(idx + 1);
  if (!(surCount[surname] > 1)) return surname;
  const given = name.slice(0, name.indexOf('・'));
  return `${FOREIGN_INITIAL_OVERRIDE[given] || KANA_INITIAL[given[0]] || given[0]}.${surname}`;
}
const batters = bats.map(p => {
  const em = eye[p.id] ?? 1;
  return { n: display(p.name), t: p.mlb ? 'MLB組' : p.team, meet: p.fStats.meet, pow: p.fStats.pow, run: p.fStats.run, def: p.fStats.def, eye: eyeValue(em), em };
});
const pitchers = pits.map(p => withVel({ n: display(p.name), t: p.mlb ? 'MLB組' : p.team, r: (Array.isArray(p.bestPos) ? p.bestPos[0] : p.bestPos) || '先発', pow: p.pStats.pow, con: p.pStats.con, sta: p.pStats.sta }, p.id));
// OB（ゲームの OBモードと同じ値）。チームは当時の球団名。選球眼の値（四球の出やすさ）は OB には無いので、選球眼の枠には出さない（eye を付けない）
for (const p of ob) {
  const t = `OB（${p.ob.team}）`;
  if (p.fStats) batters.push({ n: display(p.name), t, meet: p.fStats.meet, pow: p.fStats.pow, run: p.fStats.run, def: p.fStats.def, ob: 1, from: p.ob.from });
  if (p.pStats) pitchers.push(withVel({ n: display(p.name), t, r: (Array.isArray(p.bestPos) ? p.bestPos[0] : p.bestPos) || '先発', pow: p.pStats.pow, con: p.pStats.con, sta: p.pStats.sta, ob: 1, from: p.ob.from }, p.id));
}
const bad = [...batters, ...pitchers].filter(p => !p.n || Object.entries(p).some(([k, v]) => typeof v === 'number' && !(v > 0 && v < (k === 'kmh' ? 175 : 130))));
if (bad.length || batters.length < 100 || pitchers.length < 100) { console.error(`形がおかしい（野手${batters.length}・投手${pitchers.length}・不正${bad.length}）`); process.exit(1); }

// 名前の欄で止める実在の選手の名前（現役・MLB組・OB・ゲームから外した選手）。止め方は指名カードメーカーと同じ（js/pick-card-safety.js）
const realNames = [...new Set([...db, ...mlb, ...ob, ...left].map(p => short(p.name)))];
const json = JSON.stringify({ about: '能力値ガチャ用。index.html の選手データから node scripts/build-gacha-players.mjs で作る。手で直さない', batters, pitchers, realNames })
  .replace(/},{/g, '},\n{') + '\n';
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur !== json) { console.error('data/gacha-players.json が最新ではありません。node scripts/build-gacha-players.mjs を実行してコミットしてください'); process.exit(1); }
  console.log(`✓ data/gacha-players.json は最新です（野手${batters.length}・投手${pitchers.length}）`);
} else {
  fs.writeFileSync(OUT, json);
  console.log(`data/gacha-players.json を書き出しました（野手${batters.length}・投手${pitchers.length}）`);
}
