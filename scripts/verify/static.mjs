// データと作り物の検証：作り直し忘れ（トップ・CSS・基準表・名鑑・ガチャ・なんでもドラフト）と、既存の単体テスト
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { ROOT, report, pool } from './lib.mjs';

export const title = 'データと作り物の検証（作り直し忘れ・単体テスト）';
const sh = (c, a) => new Promise(k => { const p = spawn(c, a, { cwd: ROOT, env: { ...process.env, NODE_NO_WARNINGS: '1' } }); let o = ''; p.stdout.on('data', d => { o += d; }); p.stderr.on('data', d => { o += d; }); p.on('error', e => k([1, e.message])); p.on('close', code => k([code, o])); });
export async function run() {
  const R = report(title), css = path.join(os.tmpdir(), `verify-${process.pid}.css`);
  const L = [['トップ（_src から作った形か）', 'node', ['scripts/build-index.mjs', '--check']], ['ポジション残数の基準表', 'node', ['scripts/position-thresholds/check.mjs']], ['選手名鑑・ランキング', 'node', ['scripts/build-player-pages.mjs', '--check']], ['ガチャの選手データ', 'node', ['scripts/build-gacha-players.mjs', '--check']], ['なんでもドラフトの選手データ', 'node', ['scripts/build-anything-draft-players.mjs', '--check']], ['選手データの形', 'node', ['scripts/check-player-data.mjs']], ['なんでもドラフトの単体テスト', 'node', ['--test', 'tests/anything-draft/core.test.mjs']], ['Tailwind の CSS', 'node_modules/.bin/tailwindcss', ['-c', 'tailwind.config.js', '-i', 'css/tailwind.src.css', '-o', css, '--postcss', '--minify']]];
  await pool(L, 4, async ([what, c, a]) => { let [code, o] = await sh(c, a); if (!code && /CSS/.test(what)) { const same = fs.readFileSync(css, 'utf8') === fs.readFileSync(path.join(ROOT, 'css/tailwind.css'), 'utf8'); fs.rmSync(css, { force: true }); if (!same) { code = 1; o = 'css/tailwind.css が古い（npm run build:css）'; } } if (code) R.ng(`${what}：${o.trim().split('\n').filter(Boolean).slice(-2).join(' / ').slice(0, 300)}`); else { if (/::warning|⚠/.test(o)) R.note(`${what}：${o.trim().split('\n').find(x => /::warning|⚠/.test(x)).slice(0, 200)}`); R.pass(); } });
  // 出してはいけないものが混ざっていないか：確認用のページは、検索に出さない・広告と計測を入れない
  const pv = fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).filter(f => /<meta[^>]+robots[^>]+noindex/i.test(fs.readFileSync(path.join(ROOT, f), 'utf8'))), map = fs.existsSync(path.join(ROOT, 'sitemap.xml')) ? fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8') : '';
  for (const f of pv) { const h = fs.readFileSync(path.join(ROOT, f), 'utf8'); if (map.includes('/' + f)) R.ng(`${f}：noindex なのに sitemap.xml に入っている`); else R.pass(); if (/確認(用|ページ)|preview/i.test(f + (h.match(/<title>(.*?)<\/title>/) || [])[1])) { if (/googletagmanager\.com\/gtag|adsbygoogle\.js/.test(h)) R.ng(`${f}：確認用のページに、計測か広告が入っている`); else R.pass(); } }
  R.num('noindex のページ', pv.length); return R.r;
}
