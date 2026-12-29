// 高校野球パック：全国ランキングの送受信。つながらないときは、この端末の自己ベストだけで動く
// ・開けるパックの番号（シード）は、サーバーから署名つきで受け取る。署名のある番号で引いたパックだけを登録できる
// ・送るのは「登録」を押したときだけ。中身は、ニックネーム・種類・日付・シードと署名・5校の番号・合計・端末ごとのランダムな番号だけで、ほかの情報は付けない
(function (root) {
  'use strict';
  const API = String(root.PACK_API || '').replace(/\/$/, ''), WAIT = 60e3, KEEP = 5 * 60e3, mem = {}, going = {}, C = root.PackCore;
  const req = async (path, o = {}) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 7000); try { const r = await fetch(API + path, { ...o, signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); const d = await r.json().catch(() => null); if (!r.ok || !d) throw Object.assign(new Error('http'), { code: r.status, why: (d && d.error) || '' }); return d; } finally { clearTimeout(t); } };
  let sent = 0;
  root.PackRank = {
    ready: !!API, left: () => Math.max(0, Math.ceil((sent + WAIT - Date.now()) / 1000)),
    nick(s, names) { const t = String(s || '').trim(), F = root.PickCardSafety; if (!t) return 'ニックネームを入れてください'; if ([...t].length > 10) return '10文字までで入れてください'; if (!F) return 'いまは登録できません'; const r = F.check(t, names || new Set()); return r === 'real_name' ? '実在の選手名は使えません' : r ? '使えない言葉が含まれています' : /[<>@#/\\]|https?/i.test(t) ? '使えない記号が含まれています' : ''; },
    // 次に開けるパックの番号と署名。同じ種類を同時に2つ取らない。取れなければ null
    ticket(kind) { if (!API) return Promise.resolve(null); return going[kind] = going[kind] || req(`/v1/ticket?kind=${kind}`, { cache: 'no-store' }).then(d => (d.kind === kind && Number.isInteger(d.seed) && /^[0-9a-f]{32}$/.test(d.sig) ? d : null)).catch(() => null).then(d => { going[kind] = null; return d; }); },
    pid: () => [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join(''),
    async send(P, nick, day, sig, pid) { if (!API) throw new Error('off'); if (this.left()) throw new Error('wait'); const r = await req('/v1/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...C.payload(P, nick, day), sig, pid }) }); sent = Date.now(); mem[P.kind] = null; return r; },
    // 送れなかった理由を、画面に出す文にする
    why: e => (e && e.why === 'nick' ? 'この名前は使えません。別の名前にしてください' : e && e.why === 'limit' ? '今日は、もう登録できません。明日もう一度お試しください' : e && e.why ? 'このパックは登録できません。ページを開き直して、もう一度お試しください' : '送れませんでした。自己ベストは、この端末に残っています'),
    // TOP100。5分は取り直さない
    async top(kind) { if (!API) return null; const m = mem[kind]; if (m && Date.now() - m.t < KEEP) return m.d; try { const d = await req(`/v1/top?kind=${kind}`, m === null ? { cache: 'no-store' } : {}); mem[kind] = { t: Date.now(), d }; return d; } catch (e) { return m ? m.d : null; } }
  };
})(window);
