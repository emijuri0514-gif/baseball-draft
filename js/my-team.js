// マイチーム：ドラフトで組んだチームを、この端末に3つまで残す・リンクで友達に見せる・見せてもらったチームと同じ条件で遊んで比べる
// ・リンクは https://dreamteam9.com/#t=<コード>。# から後ろはサーバーに送られない。開いたら、すぐ URL から消す
// ・コードに入れるのは「担当球団・設定・選手の id・守備位置・役割」だけ。能力値と自由な文字は入れない（書き換えで強いチームを作る・悪い言葉を広げるのを防ぐ）
// ・点数は、開いたときの能力値で計算し直す（index.html の rateLineup）。読み込んだチームは、実績・ランクに数えない
(function (root) {
  'use strict';
  const KEY = 'dt9_my_teams_v1', RIVAL = 'dt9_rival_team_v1', MAX = 3, VER = 1, CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const POS = ['捕', '一', '二', '三', '遊', '左', '中', '右', 'DH'], ROLE = ['先発', '中継', '抑え'], MODE = ['npb', 'lottery', 'waiver'], MODE_T = { npb: 'NPB方式', lottery: '全巡同時指名', waiver: '完全ウェーバー' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  const ga = (n, p) => { if (typeof gtag === 'function') gtag('event', n, p); };

  // ---------- コード（ビットを詰めて、URL にそのまま使える64文字で書く） ----------
  const crc = bits => { let c = 0xfff; for (const b of bits) { const t = ((c >> 11) & 1) ^ b; c = (c << 1) & 0xfff; if (t) c ^= 0x80f; } return c; };
  function encode(t) {
    const b = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) b.push(Math.floor(v / 2 ** i) % 2); }, pl = id => { put(0, 1); put(id, 30); }; // 先頭の1ビットは「年が付くか」（年ごとの選手が入ったときのため）
    put(VER, 6); put(ALL_TEAMS.indexOf(t.base), 4); put(MODE.indexOf(t.mode), 2); put(t.n, 4); put(t.mlb ? 1 : 0, 1); put(t.ob ? 1 : 0, 1); put(t.hk ? 1 : 0, 1); put(t.shi ? 1 : 0, 1); put(0, 12);
    put(t.bats.length, 4); put(t.pits.length, 4); put(t.bench.length, 4); t.bats.forEach(x => { pl(x.id); put(POS.indexOf(x.pos), 4); }); t.pits.forEach(x => { pl(x.id); put(ROLE.indexOf(x.role), 2); }); t.bench.forEach(pl);
    put(crc(b), 12); while (b.length % 6) b.push(0); let s = ''; for (let i = 0; i < b.length; i += 6) s += CH[b[i] * 32 + b[i + 1] * 16 + b[i + 2] * 8 + b[i + 3] * 4 + b[i + 4] * 2 + b[i + 5]]; return s;
  }
  function decode(s) {
    s = String(s || '').trim(); if (!/^[A-Za-z0-9_-]{20,260}$/.test(s)) return null; const b = []; for (const c of s) { const v = CH.indexOf(c); for (let i = 5; i >= 0; i--) b.push((v >> i) & 1); }
    let p = 0, bad = false; const get = n => { let v = 0; for (let i = 0; i < n; i++) { if (p >= b.length) { bad = true; return 0; } v = v * 2 + b[p++]; } return v; }, pl = () => { const y = get(1), id = get(30); if (y) get(12); return id; };
    const ver = get(6); if (ver > VER) return { old: true, ver }; if (ver !== VER) return null; const t = { base: ALL_TEAMS[get(4)], mode: MODE[get(2)], n: get(4), mlb: !!get(1), ob: !!get(1), hk: !!get(1), shi: !!get(1) }; get(12); const nb = get(4), np = get(4), nx = get(4);
    t.bats = Array.from({ length: nb }, () => ({ id: pl(), pos: POS[get(4)] })); t.pits = Array.from({ length: np }, () => ({ id: pl(), role: ROLE[get(2)] })); t.bench = Array.from({ length: nx }, pl); const end = p, c = get(12);
    if (bad || !t.base || !t.mode || t.n < 2 || t.n > 12 || nb > 9 || np > 6 || !nb || t.bats.some(x => !x.pos) || t.pits.some(x => !x.role) || c !== crc(b.slice(0, end)) || b.length - p > 5 || b.slice(p).some(x => x)) return null; const ids = [...t.bats, ...t.pits].map(x => x.id).concat(t.bench); return new Set(ids).size === ids.length ? t : null;
  }

  // ---------- 選手と点数 ----------
  let index = null;
  const find = id => { if (!index) { index = new Map(); [LEFT_DATABASE, OB_DATABASE, MLB_DATABASE, initialDatabase].forEach(d => d.forEach(p => index.set(p.id, p))); } return index.get(id) || null; };
  const player = (t, id) => (t.own && t.own[id]) || find(id);
  const nameOf = p => (typeof shortenForeignName === 'function' ? shortenForeignName(p.name) : p.name);
  const tagOf = p => (p.gacha ? 'ガチャ' : p.mlb ? p.mlb.team : p.ob ? `OB・${p.ob.team}` : p.left ? `元${p.team}` : p.team);
  // いまの能力値での点数。読めない選手がいるときは null
  function rate(t) {
    const bats = t.bats.map((x, i) => ({ p: player(t, x.id), pos: x.pos, order: i + 1 })), pits = t.pits.map(x => ({ p: player(t, x.id), pos: x.role })); if ([...bats, ...pits].some(x => !x.p) || bats.some(x => !x.p.fStats) || pits.some(x => !x.p.pStats)) return null;
    const r = rateLineup(bats, pits), s = Math.round(r.exact); const ob = obModeOn; let g; try { obModeOn = !!t.ob; g = getGradeInfo(s, t.n); } finally { obModeOn = ob; } return { score: s, radar: r.radar, g }; // ランクの区切りは、そのチームを組んだときの設定で見る
  }
  // 結果の画面の自分のチーム（teams の1つ）から作る
  function fromResult(team) {
    const bats = []; for (let i = 1; i <= 9; i++) { const id = lineupAssignments[`slot-b${i}`]; if (id) bats.push({ id, pos: document.getElementById(`pos-b${i}`).value }); }
    const pits = pitcherSlotDefs().filter(d => lineupAssignments[d.slot]).map(d => ({ id: lineupAssignments[d.slot], role: d.role })), used = new Set([...bats, ...pits].map(x => x.id)), own = {}; team.roster.forEach(p => { if (p && p.gacha) own[p.id] = p; });
    const t = { base: team.baseName, mode: draftMode, n: teams.length, mlb: mlbModeOn, ob: obModeOn, hk: isHonkaku(), shi: shibariOn, bats, pits, bench: team.roster.filter(p => p && !used.has(p.id)).map(p => p.id), score: team.finalScore, rank: team.shareRank || 0, at: new Date().toISOString().slice(0, 10) }; if (Object.keys(own).length) t.own = own; return t;
  }
  // 壊れたチームは出さない（番号と守備位置・役割が読めるものだけ）
  const num = v => typeof v === 'number' && Number.isFinite(v), good = t => !!t && ALL_TEAMS.includes(t.base) && MODE.includes(t.mode) && num(t.n) && Array.isArray(t.bats) && t.bats.length > 0 && t.bats.every(x => x && num(x.id) && POS.includes(x.pos)) && Array.isArray(t.pits) && t.pits.every(x => x && num(x.id) && ROLE.includes(x.role)) && Array.isArray(t.bench) && t.bench.every(num) && (t.own === undefined || (!!t.own && typeof t.own === 'object' && Object.values(t.own).every(p => p && typeof p.name === 'string' && (p.fStats || p.pStats))));
  const list = () => { const L = store.get(KEY); return Array.isArray(L) ? L.filter(good).slice(0, MAX) : []; };
  const keyOf = t => [t.base, ...t.bats.map(x => x.id + x.pos), ...t.pits.map(x => x.id + x.role)].join();
  const link = t => `${root.__teamLinkBase || 'https://dreamteam9.com/'}#t=${encode(t)}`; // __teamLinkBase：確認ページ用
  const cond = t => [`${t.n}球団`, MODE_T[t.mode], t.hk ? '本格' : '', t.mlb ? 'MLB組' : '', t.ob ? 'OB' : '', t.shi ? '縛り' : ''].filter(Boolean).join('・');

  // ---------- 画面 ----------
  let box = null, back = null, cur = null;
  function close() { if (!box) return; box.remove(); box = null; document.body.style.overflow = ''; if (back) back.focus(); }
  function open(html, on) {
    close(); back = document.activeElement; box = document.createElement('div'); box.className = 'mt-wrap'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'mt-title'); box.innerHTML = `<div class="mt-bg"></div><div class="mt-panel" tabindex="-1">${html}</div>`; document.body.appendChild(box); document.body.style.overflow = 'hidden';
    box.addEventListener('click', e => { if (e.target.classList.contains('mt-bg')) { close(); return; } const b = e.target.closest('[data-mt]'); if (b && !b.disabled) on(b.dataset.mt, b); }); box.addEventListener('keydown', e => { if (e.key === 'Escape') close(); }); box.querySelector('.mt-panel').focus();
  }
  const say = s => { const e = box && box.querySelector('.mt-say'); if (e) e.textContent = s; };
  function sheet(t, now) {
    const row = (l, m, id) => { const p = player(t, id); return `<li><i>${l}</i><b>${p ? esc(nameOf(p)) : '今はゲームにいない選手'}</b><span>${esc(m)}</span><em>${p ? esc(tagOf(p)) : ''}</em></li>`; };
    let k = { 先発: 0, 中継: 0, 抑え: 0 }; const many = r => t.pits.filter(x => x.role === r).length > 1;
    return `<div class="mt-lists"><ol>${t.bats.map((x, i) => row(i + 1, x.pos, x.id)).join('')}</ol><ol>${t.pits.map(x => row(x.role[0], many(x.role) ? `${x.role}${++k[x.role]}` : x.role, x.id)).join('')}</ol></div>${now ? `<dl class="mt-radar">${['長打力', '確実性', '機動力', '守備力', '先発陣', '救援陣'].map((n, i) => `<div><dt>${n}</dt><dd>${now.radar[i]}</dd></div>`).join('')}</dl>` : ''}`;
  }
  const head = (t, now, sub) => `<div class="mt-head"><div><small>${esc(sub)}</small><h2 id="mt-title">${esc(t.base)}のチーム</h2><p>${esc(cond(t))}</p></div>${now ? `<div class="mt-score"><b>${now.score}</b><span style="background:${now.g.color};color:${now.g.textColor}">${now.g.grade}</span></div>` : ''}</div>`;
  const shareRow = t => (t.own ? '<p class="mt-note">ガチャの選手が入っているチームは、リンクにできません（この端末には残せます）。</p>' : `<div class="mt-share"><button type="button" data-mt="copy" class="main">リンクをコピー</button><button type="button" data-mt="x">Xで見せる</button><button type="button" data-mt="line">LINEで送る</button></div><p class="mt-note">開いた人には、このチームと点数が見えます。同じ条件で遊んで、点数を比べられます。</p>`);
  const text = (t, now) => `${t.base}で組んだチーム、AI採点は${now.score}点（${now.g.grade}ランク・${cond(t)}）。これより上を組める？`;
  async function share(kind, t, now) {
    const url = link(t); ga('share_click', { method: `team_link_${kind}`, content: 'my_team', mode: typeof gaModeValue === 'function' ? gaModeValue() : '' });
    if (kind === 'x') root.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text(t, now) + '\n#AIドラフト\n')}&url=${encodeURIComponent(url)}`, '_blank', 'noopener'); else if (kind === 'line') root.open(`https://line.me/R/msg/text/?${encodeURIComponent(text(t, now) + '\n' + url)}`, '_blank', 'noopener');
    else { try { await navigator.clipboard.writeText(url); say('リンクをコピーしました'); } catch (e) { const i = document.createElement('input'); i.value = url; i.readOnly = true; i.className = 'mt-url'; const n = box && box.querySelector('.mt-say'); if (n) { n.textContent = 'この文字を長押しでコピーしてください'; n.after(i); i.select(); } } }
  }
  const same = (now, t) => (t.score && now && now.score !== t.score ? `<p class="mt-note">保存したときは${t.score}点でした。能力値の見直しで、点数が変わることがあります。</p>` : '');

  // 結果の画面から：残す・見せる
  function mine(team) {
    const t = fromResult(team), now = rate(t); cur = t; const L = list(), had = L.some(x => keyOf(x) === keyOf(t));
    open(`${head(t, now, '今回のチーム')}${sheet(t, now)}<div class="mt-do"><button type="button" data-mt="save" class="main" ${had ? 'disabled' : ''}>${had ? '保存してあります' : 'この端末に保存する'}</button></div>${shareRow(t)}<p class="mt-say" aria-live="polite"></p><button type="button" data-mt="close" class="mt-close">閉じる</button>`, (k, b) => {
      if (k === 'close') close(); else if (k === 'save') save(t, b); else if (['copy', 'x', 'line'].includes(k)) share(k, t, now);
      else if (k === 'swap') { const A = list(); A.splice(+b.dataset.i, 1); store.set(KEY, [t, ...A].slice(0, MAX)); box.querySelector('.mt-swap').remove(); done(); }
    });
  }
  const done = () => { const b = box.querySelector('[data-mt=save]'); b.disabled = true; b.textContent = '保存しました'; say('最初の画面の「保存したチーム」から、いつでも見られます'); renderHome(); ga('cta_click', { month: new Date().getMonth() + 1, target: 'my_team_save' }); };
  function save(t, b) {
    const L = list(); if (L.length < MAX) { if (store.set(KEY, [t, ...L])) done(); else say('この端末には保存できませんでした'); return; }
    if (box.querySelector('.mt-swap')) return; b.insertAdjacentHTML('afterend', `<div class="mt-swap"><p>残せるのは${MAX}チームまでです。どれと入れ替えますか？</p>${L.map((x, i) => `<button type="button" data-mt="swap" data-i="${i}">${esc(x.base)}のチーム　${x.score}点　${esc(x.at || '')}</button>`).join('')}</div>`);
  }
  // 保存したチームを開く
  function saved(i) {
    const t = list()[i]; if (!t) return; const now = rate(t); let sure = false;
    open(`${head(t, now, `保存したチーム　${t.at || ''}`)}${same(now, t)}${sheet(t, now)}${now ? shareRow(t) : '<p class="mt-note">今はゲームにいない選手が入っているので、点数は出せません。</p>'}<p class="mt-say" aria-live="polite"></p><div class="mt-foot"><button type="button" data-mt="del">消す</button><button type="button" data-mt="close" class="mt-close">閉じる</button></div>`, (k, b) => {
      if (k === 'close') close(); else if (k === 'del') { if (!sure) { sure = true; b.textContent = 'もう一度押すと消えます'; return; } const L = list(); L.splice(i, 1); store.set(KEY, L); close(); renderHome(); } else share(k, t, now);
    });
  }
  // 友達のリンクを開いた
  function rival(t) {
    const now = rate(t), miss = !now; open(`${head(t, now, '友達が見せてくれたチーム')}${sheet(t, now)}${miss ? '<p class="mt-note">今はゲームにいない選手が入っているので、点数は出せません。</p>' : ''}<div class="mt-do"><button type="button" data-mt="go" class="main">同じ条件でドラフトして、比べる</button></div><p class="mt-note">結果の画面で、このチームと点数を比べられます。比べた結果は、実績には数えません。</p><button type="button" data-mt="close" class="mt-close">閉じる</button>`, k => { close(); if (k === 'go') challenge(t); });
    ga('cta_click', { month: new Date().getMonth() + 1, target: 'my_team_open' });
  }
  function challenge(t) {
    store.set(RIVAL, { t, at: Date.now() }); if (root.openSetupFields) root.openSetupFields(); const set = (id, v) => { const e = document.getElementById(id); if (e) { if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); } };
    set('ai-count', String(t.n - 1)); set('draft-mode', t.mode); set('game-style', t.hk ? 'honkaku' : 'casual'); set('mlb-mode', t.mlb); set('ob-mode', t.ob); set('shibari-mode', t.shi); renderHome(); const b = document.getElementById('start-game-btn'); if (b) { b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }); } ga('cta_click', { month: new Date().getMonth() + 1, target: 'my_team_challenge' });
  }
  const rivalNow = () => { const r = store.get(RIVAL); return r && good(r.t) && Date.now() - r.at < 7 * 864e5 ? r.t : null; };

  // 最初の画面の「保存したチーム」と、比べる相手
  function renderHome() {
    const e = document.getElementById('my-team-box'); if (!e) return; const L = list(), r = rivalNow(), rn = r && rate(r); e.classList.toggle('hidden', !L.length && !r); if (!L.length && !r) { e.innerHTML = ''; return; }
    e.innerHTML = `${r ? `<div class="mt-rv"><p><small>比べる相手</small><b>${esc(r.base)}のチーム${rn ? `　${rn.score}点` : ''}</b><span>${esc(cond(r))}</span></p><button type="button" data-h="see">見る</button><button type="button" data-h="stop">やめる</button></div>` : ''}${L.length ? `<p class="mt-ttl">保存したチーム</p><ul>${L.map((t, i) => { const n = rate(t); return `<li><button type="button" data-h="${i}"><b>${esc(t.base)}のチーム</b><span>${esc(cond(t))}</span><em>${n ? n.score : t.score}点</em></button></li>`; }).join('')}</ul>` : ''}`;
    e.onclick = ev => { const b = ev.target.closest('[data-h]'); if (!b) return; const k = b.dataset.h; if (k === 'see') rival(r); else if (k === 'stop') { store.del(RIVAL); renderHome(); } else saved(+k); };
  }
  // 結果の画面のいちばん上に出す、友達のチームとの比べ
  function versus(team) {
    const r = rivalNow(), n = r && rate(r); if (!n) return ''; const d = team.finalScore - n.score, same = r.n === teams.length && r.mode === draftMode && r.hk === isHonkaku() && r.mlb === mlbModeOn && r.ob === obModeOn;
    return `<div class="mt-vs"><p class="mt-vs-t">友達のチームと比べると</p><div><span><small>あなた（${esc(team.baseName)}）</small><b>${team.finalScore}</b></span><i>${d > 0 ? `${d}点 上` : d < 0 ? `${-d}点 下` : '同じ点'}</i><span><small>友達（${esc(r.base)}）</small><b>${n.score}</b></span></div>${same ? '' : '<p class="mt-vs-n">相手と設定が違います。球団の数や選手の範囲が違うと、点数の出方も変わります。</p>'}</div>`;
  }
  // 起動：リンクで来たら読んで、URL から消す
  function boot(hash) {
    renderHome(); const m = /^#t=(.+)$/.exec(hash || ''); if (!m) return; const t = decode(m[1]); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (t && !t.old) rival(t); else open(`<div class="mt-head"><div><h2 id="mt-title">チームを読み込めませんでした</h2></div></div><p class="mt-note">${t && t.old ? 'このリンクは、新しい形で作られています。ページを読み直してから、もう一度開いてください。' : 'リンクが途中で切れているか、文字が変わっています。送ってくれた人に、もう一度リンクをコピーしてもらってください。'}</p><button type="button" data-mt="close" class="mt-close">閉じる</button>`, close);
  }
  root.MyTeam = { boot, mine, versus, renderHome, encode, decode, rate, list };
})(window);
