// 端末に残す記録の検査。読む時も書く時も、型と範囲を1か所ずつ見る。
// 読む時：おかしい所だけ直す（少しはみ出した数は端に寄せ、それ以外は初期値。ほかは残す）。直す前の文字は「鍵.broken」に取っておく（最初の1つは消さず、次からは「鍵.broken2」）
// 書く時：おかしい所だけ、前に書けた値のままにする（異常な値で上書きしない）
(function (root) {
  'use strict';
  // 決まりは (値, 代わりの値, 記録) => 使う値。代わりの値が無ければ、その決まりの初期値
  const own = Object.prototype.hasOwnProperty, isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v), ng = (c, p) => { c.bad.push(p || '全体'); }, or = (d, z) => (d === undefined ? (typeof z === 'function' ? z() : z) : d);
  const edge = (v, lo, hi) => { const m = (hi - lo) * .25; return v > hi && v <= hi + m ? hi : v < lo && v >= lo - m ? lo : undefined; };
  const G = {
    num: (lo, hi, z = 0) => (v, d, c, p) => { const n = typeof v === 'number'; if (n && v >= lo && v <= hi) return v; if (v !== undefined) ng(c, p); const e = n ? edge(v, lo, hi) : undefined; return e === undefined ? or(d, z) : e; },
    int: (lo, hi, z = 0) => (v, d, c, p) => { const n = Number.isInteger(v); if (n && v >= lo && v <= hi) return v; if (v !== undefined) ng(c, p); const e = n ? edge(v, lo, hi) : undefined; return e === undefined ? or(d, z) : e; },
    str: (max, z = '', re) => (v, d, c, p) => { if (typeof v === 'string' && v.length <= max && (!re || re.test(v))) return v; if (v !== undefined) ng(c, p); return or(d, z); },
    bool: (z = false) => (v, d, c, p) => { if (typeof v === 'boolean') return v; if (v !== undefined) ng(c, p); return or(d, z); },
    one: (L, z) => (v, d, c, p) => { if (L.includes(v)) return v; if (v !== undefined) ng(c, p); return or(d, z === undefined ? L[0] : z); },
    // 空（null）でもよい
    nil: r => (v, d, c, p) => { if (v === null || v === undefined) return v === undefined && d !== undefined ? d : null; const n = c.bad.length, x = r(v, d === null ? undefined : d, c, p); return x === undefined || (c.bad.length > n && !isObj(v)) ? or(d, null) : x; },
    // 中身の決まった入れ物。決まりに無い項目は、そのまま通す。must の項目そのものが使えなければ、入れ物ごと捨てる（その中の一部を直せたなら捨てない）
    // strict：中の一部でも直したら捨てる（作り直しがきく、途中の場面など）
    obj: (R, must = [], strict = false) => (v, d, c, p) => {
      if (!isObj(v)) { if (v !== undefined) ng(c, p); v = undefined; } const o = v ? { ...v } : {}; let dead = false;
      for (const k in R) { const q = p ? p + '.' + k : k, n = c.bad.length, x = R[k](v ? v[k] : undefined, isObj(d) ? d[k] : undefined, c, q); if (v && must.includes(k) && v[k] === undefined) ng(c, q); if (must.includes(k) && (x === undefined || (strict ? c.bad.length > n : c.bad.indexOf(q, n) >= 0))) dead = true; if (x === undefined) delete o[k]; else o[k] = x; }
      return dead ? undefined : o;
    },
    // 同じ物の並び。壊れた1つだけを外す
    list: (r, max, z = () => []) => (v, d, c, p) => { if (!Array.isArray(v)) { if (v !== undefined) ng(c, p); return or(d, z); } const o = []; v.forEach((x, i) => { if (o.length >= max) return; const n = c.bad.length, y = r(x === undefined ? null : x, undefined, c, `${p}[${i}]`); if (y !== undefined && (c.bad.length === n || isObj(x))) o.push(y); }); return o; },
    // 名前で引く表。名前の形が違う物と、壊れた物だけを外す
    map: (r, re, max = 20000) => (v, d, c, p) => { if (!isObj(v)) { if (v !== undefined) ng(c, p); return or(d, () => ({})); } const o = {}; let n = 0; for (const k of Object.keys(v)) { const m = c.bad.length, was = isObj(d) && own.call(d, k) ? d[k] : undefined; if (n >= max || (re && !re.test(k))) { ng(c, p + '.' + k); continue; } const x = r(v[k], was, c, p + '.' + k); const y = x === undefined || (c.bad.length > m && !isObj(v[k])) ? was : x; if (y !== undefined) { o[k] = y; n++; } } return o; },
    // 長さの決まった並び（1つでも違えば、全体を代わりの値に）
    tuple: (r, n, z) => (v, d, c, p) => { const t = { bad: [] }; if (Array.isArray(v) && v.length === n) { const o = v.map((x, i) => r(x, undefined, t, `${p}[${i}]`)); if (!t.bad.length && o.every(x => x !== undefined)) return o; } if (v !== undefined) ng(c, p); return or(d, z); },
    // 自分で決めた調べ方
    test: (f, z) => (v, d, c, p) => { let ok = false; try { ok = !!f(v); } catch (e) { ok = false; } if (ok) return v; if (v !== undefined) ng(c, p); return or(d, z); }
  };
  const last = {}, copy = v => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  // 読む。返すもの：{ v 使う値, bad 直した所の名前, none まだ記録が無い }
  G.read = (key, rule) => {
    const c = { bad: [] }; let raw = null, j; try { raw = localStorage.getItem(key); } catch (e) { /* 使えない端末 */ } if (raw !== null) { try { j = JSON.parse(raw); } catch (e) { j = undefined; c.bad.push('全体'); } if (j === null) { c.bad.push('全体'); j = undefined; } }
    const v = rule(j, undefined, c, ''); if (c.bad.length) { try { const b = key + '.broken', was = localStorage.getItem(b); localStorage.setItem(was === null || was === raw ? b : b + '2', raw.slice(0, 200000)); } catch (e) { /* 置けなければ、あきらめる */ } } last[key] = copy(v); return { v, bad: c.bad, none: raw === null, raw: j };
  };
  // 書く。返すもの：{ ok 端末に書けた, bad 前の値のままにした所の名前 }
  G.write = (key, rule, val) => { const c = { bad: [] }; let ok = true; const v = rule(val, last[key], c, ''); if (v === undefined) return { ok: false, bad: c.bad }; const t = JSON.stringify(v); try { localStorage.setItem(key, t); } catch (e) { ok = false; } if (c.bad.length || ok) last[key] = JSON.parse(t); return { ok, bad: c.bad }; };
  root.SaveGuard = G;
})(typeof window === 'undefined' ? globalThis : window);
