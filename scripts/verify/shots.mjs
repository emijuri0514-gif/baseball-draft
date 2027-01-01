// 画面検証：全ページをスマホ幅とPC幅で開き、黒い空白・文字切れ・はみ出し・画像の欠け・壊れた文字・エラー・切れたリンクを探す
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, OUT, PHONE, PC, serve, launch, context, open, scan, black, sheet, report, mkdir, pool } from './lib.mjs';

export const title = '画面検証（全ページ・スマホ幅とPC幅）';
export async function run({ full, pages }) {
  const R = report(title), D = mkdir(path.join(OUT, 'shots')), sv = await serve(), b = await launch(), judge = await b.newPage();
  const all = fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).filter(f => !pages || pages.includes(f)).sort(), links = new Map(), S = { phone: [], pc: [] };
  const jobs = [PHONE, PC].flatMap(v => all.map(f => [v, f]));
  await pool(jobs, 4, async ([v, f]) => {
    const cx = await context(b, sv.base, v), bad = []; let p;
    if (/<meta[^>]+http-equiv=["']refresh/i.test(fs.readFileSync(path.join(ROOT, f), 'utf8'))) { if (v.name === 'phone') R.note(`${f} は別のページへ飛ばすだけのページなので、写真を撮らない`); await cx.close(); return; }
    try {
      const g = await open(cx, sv.base + f); p = g.p; await p.waitForTimeout(500);
      const H = await p.evaluate(() => document.documentElement.scrollHeight), step = v.height, N = Math.min(full ? 60 : 12, Math.ceil(H / step)); let worst = { share: 0 };
      // 下まで少しずつ動かす（遅れて読む画像も出す）。軽い回は、長いページを等間隔に12か所
      for (let i = 0; i < N; i++) { await p.evaluate(y => scrollTo(0, y), Math.round((H - step) * (N < 2 ? 0 : i / (N - 1)))); await p.waitForTimeout(60); const q = await black(judge, await p.screenshot({ timeout: 30000 })); if (q.share > worst.share) worst = { ...q, i }; }
      await p.waitForTimeout(150); for (const x of await scan(p)) bad.push(`${x.kind} ${x.text}`);
      if (worst.share > .30) bad.push(`黒い空白 画面の${Math.round(worst.share * 100)}%（${worst.at}・${worst.i + 1}画面目）`);
      bad.push(...g.errs.slice(0, 3)); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(60);
      if (v.name === 'phone') links.set(f, await p.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => !/^(https?:|mailto:|tel:|javascript:|data:|blob:)/.test(h))));
      const file = path.join(D, `${v.name}-${f.replace('.html', '')}.jpg`); await p.screenshot({ path: file, type: 'jpeg', quality: 70 }); S[v.name].push({ label: f + (bad.length ? ' ' + bad[0] : ''), file, bad: bad.length > 0 });
    } catch (e) { bad.push('開けない ' + e.message.split('\n')[0].slice(0, 160)); }
    R.pass(); for (const x of bad) R.ng(`${f}（${v.name === 'phone' ? 'スマホ' : 'PC'}幅）：${x}`); await cx.close();
  });
  // ページどうしのリンクと、ページの中の飛び先
  let nl = 0; const ids = {}; const has = f => (ids[f] ??= new Set([...fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/\b(?:id|name)=["']([^"']+)["']/g)].map(m => m[1])));
  for (const [f, L] of links) for (const h of new Set(L)) { nl++; const [u, frag] = h.split('#'), file = (u.split('?')[0] || f).replace(/^\.?\//, '') || 'index.html'; if (!fs.existsSync(path.join(ROOT, file))) R.ng(`${f}：リンク先がない ${h}`); else if (frag && file.endsWith('.html') && !u.includes('?') && !has(file).has(decodeURIComponent(frag)) && !/[=&]/.test(frag)) R.note(`${f}：飛び先の印が元のHTMLにない ${h}（JSで作る所なら問題なし）`); }
  R.pass(nl); const miss = [...sv.miss].filter(x => !/favicon|apple-touch/.test(x)); for (const m of miss) R.ng('見つからないファイル ' + m);
  for (const k of ['phone', 'pc']) { S[k].sort((a, c) => a.label.localeCompare(c.label)); await sheet(b, path.join(OUT, `shots-${k}.jpg`), S[k], k === 'pc' ? { w: 300, h: 188, cols: 7 } : { w: 150, h: 325, cols: 12 }); }
  R.num('ページ', all.length); R.num('写真', S.phone.length + S.pc.length); R.num('ページ内のリンク', nl); await b.close(); sv.close(); return R.r;
}
