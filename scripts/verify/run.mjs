// 変更したら回す検証。 npm run verify（軽い回・約2分） / npm run verify:full（回数を増やした回）
//   --only shots,play   … 選んだものだけ（static・nums・sim・play・shots）
//   --pages a.html,b.html … 画面検証のページを絞る
// 結果は verify-out/（写真の一覧 shots-phone.jpg・shots-pc.jpg・play.jpg と summary.json）。1つでも失敗があれば終了コード1
// 分かっている問題は known.json に「文の一部」と「理由」を書くと、失敗ではなく「既知」として出す
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ROOT, OUT, mkdir } from './lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), A = process.argv.slice(2), opt = k => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : ''; }, full = A.includes('--full');
if (opt('--one')) { // 1つだけを、この中で動かす
  const M = await import(pathToFileURL(opt('--one'))), t = Date.now(); let r;
  try { r = await M.run({ full, pages: opt('--pages') ? opt('--pages').split(',') : null, only: opt('--name') }); } catch (e) { r = { title: M.title || opt('--one'), ok: false, checks: 0, ng: ['検証そのものが止まった：' + String(e.stack || e).split('\n').slice(0, 3).join(' ').slice(0, 400)], note: [], num: {} }; }
  fs.writeFileSync(opt('--out'), JSON.stringify({ ...r, sec: Math.round((Date.now() - t) / 1000) })); process.exit(0);
}
// 手元にだけある追加の検証（まだ公開していないもの）。フォルダがなければ飛ばす
const main = path.dirname((spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).stdout || '').trim() || ROOT), EX = [process.env.VERIFY_EXTRA, ...[ROOT, main].map(d => path.join(d, '../baseball-draft-internal/tools/verify'))].find(d => d && fs.existsSync(d));
const all = [...['static', 'nums', 'sim', 'play', 'shots'].map(n => [n, path.join(HERE, n + '.mjs')]), ...(EX ? fs.readdirSync(EX).filter(f => f.endsWith('.mjs') && !f.startsWith('_')).map(f => [f.replace('.mjs', ''), path.join(EX, f)]) : [])], want = opt('--only') ? opt('--only').split(',') : null, L = all.filter(([n]) => !want || want.includes(n));
if (!L.length) { console.error('そういう名前の検証はありません。使えるのは ' + all.map(x => x[0]).join('・')); process.exit(2); }
mkdir(OUT); const known = JSON.parse(fs.readFileSync(path.join(HERE, 'known.json'), 'utf8')), S = [], q = [...L], t0 = Date.now();
await Promise.all([0, 1].map(async () => { for (let e; (e = q.shift());) { const [n, f] = e, o = path.join(OUT, `_${n}.json`); fs.rmSync(o, { force: true }); await new Promise(k => spawn(process.execPath, [fileURLToPath(import.meta.url), '--one', f, '--out', o, ...(full ? ['--full'] : []), ...(opt('--pages') ? ['--pages', opt('--pages')] : []), ...(opt('--name') ? ['--name', opt('--name')] : [])], { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, VERIFY_LIB: path.join(HERE, 'lib.mjs') } }).on('close', k)); const r = fs.existsSync(o) ? JSON.parse(fs.readFileSync(o, 'utf8')) : { title: n, ok: false, checks: 0, ng: ['結果が出ていない'], note: [], num: {} }; fs.rmSync(o, { force: true }); r.key = n; r.known = []; r.ng = r.ng.filter(x => { const k = known.find(y => x.includes(y.match)); if (k) r.known.push(`${x}（既知：${k.why}）`); return !k; }); r.ok = !r.ng.length; S.push(r); print(r); } }));
function print(r) { const say = (m, x) => { console.log(`   ${m} ${x}`); }; console.log(`\n${r.ok ? '○' : '×'} ${r.title}　見た所 ${r.checks}・${r.sec ?? '-'}秒`); for (const [k, v] of Object.entries(r.num)) say('　', `${k}：${v}`); r.ng.slice(0, 40).forEach(x => say('×', x)); if (r.ng.length > 40) say('×', `ほか ${r.ng.length - 40}件`); r.known.forEach(x => say('△', x)); r.note.slice(0, 10).forEach(x => say('・', x)); if (process.env.GITHUB_ACTIONS) r.ng.slice(0, 10).forEach(x => console.log(`::error title=${r.key}::${x}`)); }
S.sort((a, b) => L.findIndex(x => x[0] === a.key) - L.findIndex(x => x[0] === b.key)); fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify({ at: new Date().toISOString(), full, results: S }, null, 1));
const bad = S.filter(r => !r.ok); console.log(`\n${bad.length ? `失敗 ${bad.length}件：${bad.map(r => r.key).join('・')}` : '全部通りました'}（${L.length}種類・見た所 ${S.reduce((a, r) => a + r.checks, 0)}・全部で${Math.round((Date.now() - t0) / 1000)}秒）　写真の一覧：${path.relative(process.cwd(), OUT)}/`); process.exit(bad.length ? 1 : 0);
