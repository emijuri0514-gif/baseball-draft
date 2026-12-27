// 高校野球パック：全国ランキングの送受信。送り先（PACK_API）が決まっていないとき・つながらないときは、この端末の自己ベストだけで動く
// ・送るのは「登録」を押したときだけ。中身は RankingPayload（ニックネーム・種類・日付・シード・5校の番号・合計）だけで、ほかの情報は付けない
(function (root) {
  'use strict';
  const API = String(root.PACK_API || '').replace(/\/$/, ''), WAIT = 60e3, KEEP = 5 * 60e3, mem = {}, C = root.PackCore;
  const req = async (path, o = {}) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 7000); try { const r = await fetch(API + path, { ...o, signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw Object.assign(new Error('http'), { code: r.status }); return await r.json(); } finally { clearTimeout(t); } };
  let sent = 0;
  root.PackRank = {
    ready: !!API, left: () => Math.max(0, Math.ceil((sent + WAIT - Date.now()) / 1000)),
    nick(s, names) { const t = String(s || '').trim(), F = root.PickCardSafety; if (!t) return 'ニックネームを入れてください'; if ([...t].length > 10) return '10文字までで入れてください'; if (!F) return 'いまは登録できません'; const r = F.check(t, names || new Set()); return r === 'real_name' ? '実在の選手名は使えません' : r ? '使えない言葉が含まれています' : /[<>@#/\\]|https?/i.test(t) ? '使えない記号が含まれています' : ''; },
    async send(P, nick, day) { if (!API) throw new Error('off'); if (this.left()) throw new Error('wait'); sent = Date.now(); const r = await req('/v1/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(C.payload(P, nick, day)) }); delete mem[P.kind]; return r; },
    // TOP100。5分は取り直さない
    async top(kind) { if (!API) return null; const m = mem[kind]; if (m && Date.now() - m.t < KEEP) return m.d; try { const d = await req(`/v1/top?kind=${kind}`); mem[kind] = { t: Date.now(), d }; return d; } catch (e) { return m ? m.d : null; } }
  };
})(window);
