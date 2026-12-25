// トップ（index.html）を、元のファイル _src/index.html から作る。注釈（コメント）と行頭の空白を外して、読み込む量を減らすだけで、動きは変えない。
//   npm run build:index            index.html を作る
//   npm run check:index            index.html が最新かどうかだけを確かめる（PR の「Top page is built from _src」）
// ★ 直すのは _src/index.html のほう。index.html を直しても、次に作ったときに消える。
// ★ 外す前と後の JavaScript を構文の木にして比べ、1か所でも違えば書き込まずに止まる。
// ・文字列とテンプレート文字列（`…`）の中は触らない。HTML の属性（title など）の中の改行の後の空白も、そのまま残す
// ・エラーに出る行は index.html の行。調べるときは、同じ文を _src/index.html で探す
import fs from 'fs';
import { parse } from 'acorn';

const SRC = new URL('../_src/index.html', import.meta.url), OUT = new URL('../index.html', import.meta.url);
const NOTE = '<!-- このファイルは _src/index.html から npm run build:index で作る。直すのは _src/index.html のほう -->';
const fail = m => { console.error('✗ ' + m); process.exit(1); };

// 行頭・行末の空白と空行を外す。keep（位置の範囲）の中の改行は触らない
function squeeze(s, keep) {
  let out = '', i = 0, k = 0;
  const lines = /[ \t]*(?:\r?\n[ \t]*)+/g;
  for (let m; (m = lines.exec(s));) {
    while (k < keep.length && keep[k][1] <= m.index) k++;
    if (k < keep.length && keep[k][0] < m.index + m[0].length) { lines.lastIndex = Math.max(keep[k][1], m.index + 1); continue; }
    out += s.slice(i, m.index) + '\n'; i = m.index + m[0].length;
  }
  return out + s.slice(i);
}

// 構文の木を、位置を除いて文字にする（比べるため）
const shape = code => { try { return JSON.stringify(parse(code.text, { ecmaVersion: 'latest', sourceType: code.module ? 'module' : 'script' }), (k, v) => (k === 'start' || k === 'end' ? undefined : typeof v === 'bigint' ? String(v) : v)); } catch (e) { return fail(`JavaScript を読めません：${e.message}`); } };

function js(text, module) {
  const cut = [], keep = [];
  parse(text, {
    ecmaVersion: 'latest', sourceType: module ? 'module' : 'script',
    onComment: (block, t, a, b) => cut.push([a, b, block && /\n/.test(t) ? '\n' : ' ']),
    onToken: t => { if (t.type.label === 'template' || t.type.label === 'string') keep.push([t.start, t.end]); }
  });
  // コメントを外しながら、文字列の位置をずらす
  let out = '', i = 0; const moved = []; let c = 0;
  for (const [a, b] of keep) {
    while (c < cut.length && cut[c][0] < a) { out += text.slice(i, cut[c][0]) + cut[c][2]; i = cut[c][1]; c++; }
    out += text.slice(i, a); i = a; moved.push([out.length, out.length + b - a]); out += text.slice(a, b); i = b;
  }
  for (; c < cut.length; c++) { out += text.slice(i, cut[c][0]) + cut[c][2]; i = cut[c][1]; }
  out += text.slice(i);
  const r = squeeze(out, moved);
  if (shape({ text, module }) !== shape({ text: r, module })) fail('注釈を外す前と後で、JavaScript の中身が変わってしまいました');
  return r;
}

const css = t => squeeze(t.replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\/\*[\s\S]*?\*\//g, (m, str) => str || ' '), []);

function buildIndex(html) {
  let out = '', i = 0;
  // 注釈・script・style・タグ・そのほかの文字、の順に切り分ける
  const re = /<!--[\s\S]*?-->|<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>|<[a-zA-Z/!](?:"[^"]*"|'[^']*'|[^"'>])*>/g;
  // 注釈を外した所で改行が続いたら1つにまとめる。タグの外の文字だけなので、画面の空き方は変わらない
  const text = s => { const t = s.replace(/[ \t]*(?:\r?\n[ \t]*)+/g, '\n'); return out.endsWith('\n') && t.startsWith('\n') ? t.slice(1) : t; };
  for (let m; (m = re.exec(html));) {
    out += text(html.slice(i, m.index)); i = m.index + m[0].length;
    if (m[0].startsWith('<!--')) continue;
    if (!m[1]) { out += m[0]; continue; }
    const attr = m[2], body = m[3], type = (/type="([^"]*)"/.exec(attr) || [])[1] || '';
    const inner = !body.trim() ? body : m[1] === 'style' ? css(body) : type === 'application/ld+json' ? squeeze(body, []) : /^(module|text\/javascript|)$/.test(type) ? js(body, type === 'module') : body;
    out += `<${m[1]}${attr}>${inner}</${m[1]}>`;
  }
  return (out + text(html.slice(i))).replace(/^(<!DOCTYPE html>)/i, `$1\n${NOTE}`);
}

const made = buildIndex(fs.readFileSync(SRC, 'utf8'));
if (process.argv.includes('--check')) {
  if (made !== fs.readFileSync(OUT, 'utf8')) { console.log((process.env.GITHUB_ACTIONS ? '::error file=index.html::' : '✗ ') + 'index.html が _src/index.html から作った形と違います。直すのは _src/index.html で、そのあと npm run build:index を動かして、2つともコミットしてください。'); process.exit(1); }
  console.log('✓ index.html は _src/index.html から作った最新の形です');
} else { fs.writeFileSync(OUT, made); console.log(`✓ index.html を作りました（${Math.round(fs.statSync(SRC).size / 1024)}KB → ${Math.round(made.length / 1024)}K文字）`); }
