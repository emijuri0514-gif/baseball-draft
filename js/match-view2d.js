// 試合の立体表示の「簡易表示」：古い端末・WebGL2 が使えない端末のための、上から見た平らな絵（canvas だけ。ライブラリなし）
// 動きは 3D とまったく同じ js/match-director.js を使う
(function (root) {
  'use strict';
  class View2D {
    constructor(el, o) { this.el = el; this.o = o; this.dir = o.director; this.c = document.createElement('canvas'); this.c.className = 'mv-canvas'; el.appendChild(this.c); this.x = this.c.getContext('2d'); this.shot = 'high'; this.resize(); }
    resize() { const w = Math.max(200, this.el.clientWidth), h = Math.max(140, this.el.clientHeight), d = Math.min(window.devicePixelRatio || 1, 2); if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.d = d; this.c.width = w * d; this.c.height = h * d; const s = this.s = Math.min((w - 4) / 172, (h - 4) / 168); this.ox = w / 2; this.oy = h - 3 - 31 * s; this.bg = null; }
    P(x, y, z = 0) { return [this.ox + x * this.s, this.oy - y * this.s - z * this.s * 0.75]; }
    drawBg() {
      const MF = root.MatchField, c = this.bg = document.createElement('canvas'); c.width = this.c.width; c.height = this.c.height; const x = c.getContext('2d'); x.scale(this.d, this.d); const n = this.o.night, P = (a, b) => this.P(a, b), S = this.s, path = pts => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...P(...p)) : x.moveTo(...P(...p)))); x.closePath(); }, B = MF.BASE;
      x.fillStyle = n ? '#0a1020' : '#c3d2df'; x.fillRect(0, 0, this.w, this.h); const cx = 0, cy = 48, grow = k => MF.WALL.map(p => { const d = Math.hypot(p[0] - cx, p[1] - cy); return [cx + (p[0] - cx) * (d + k) / d, cy + (p[1] - cy) * (d + k) / d]; });
      path(grow(15)); x.fillStyle = n ? '#0e1730' : '#5d6674'; x.fill(); const R = root.MatchStadium ? root.MatchStadium.rng(3) : Math.random; x.save(); path(grow(14)); x.clip(); for (let k = 0; k < 2600; k++) { const a = R() * 6.2832, r0 = 3 + R() * 11, i = Math.floor(R() * MF.WALL.length), w = MF.WALL[i], dd = Math.hypot(w[0], w[1] - 48), q = P(w[0] + w[0] / dd * r0 + (R() - 0.5) * 3, w[1] + (w[1] - 48) / dd * r0 + (R() - 0.5) * 3); x.fillStyle = R() < 0.42 ? (w[0] > 0 ? this.o.home.color : this.o.away.color) : ['#e9e8e4', '#c4c9d2', '#39435a', '#8a93a3'][Math.floor(R() * 4)]; x.globalAlpha = n ? 0.62 : 0.85; x.fillRect(q[0], q[1], 1.5, 1.7); } x.globalAlpha = 1; x.restore(); path(grow(1.4)); x.fillStyle = '#101b36'; x.fill(); path(MF.WALL); x.fillStyle = '#7d5a3d'; x.fill(); const g = n ? ['#2f6a35', '#2a6130'] : ['#4c8a3a', '#458034']; path(grow(-4.6)); x.fillStyle = g[0]; x.fill();
      x.save(); path(grow(-4.6)); x.clip(); x.fillStyle = g[1]; for (let k = -12; k < 14; k += 2) x.fillRect(this.ox + k * 7.5 * S, 0, 7.5 * S, this.h); x.restore();
      const dirt = n ? '#855c3e' : '#a3754f'; x.save(); x.beginPath(); const o = P(0, -1.8), a = P(60, 58.2), b = P(-60, 58.2); x.moveTo(...o); x.lineTo(...a); x.lineTo(...b); x.closePath(); x.clip(); x.beginPath(); x.arc(...P(0, 18.44), 28.96 * S, 0, 7); x.fillStyle = dirt; x.fill(); x.restore();
      path([[0, 1.4], [B - 1.4, B], [0, B * 2 - 1.4], [-(B - 1.4), B]]); x.fillStyle = g[0]; x.fill(); for (const p of [[0, 0, 3.96], [0, 18.44, 2.74], [B, B, 3.2], [-B, B, 3.2], [0, B * 2, 3.2]]) { x.beginPath(); x.arc(...P(p[0], p[1]), p[2] * S, 0, 7); x.fillStyle = dirt; x.fill(); }
      x.strokeStyle = 'rgba(244,243,238,.9)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(...P(0, 0)); x.lineTo(...P(70.7, 70.7)); x.moveTo(...P(0, 0)); x.lineTo(...P(-70.7, 70.7)); x.stroke(); x.fillStyle = '#fbfaf5'; for (const p of MF.BASES) { x.save(); x.translate(...P(...p)); x.rotate(Math.PI / 4); const k = Math.max(4, 1.9 * S); x.fillRect(-k / 2, -k / 2, k, k); x.restore(); }
    }
    setSides(o) { this.sides = o; }
    drawBoard() {}
    render(f, o) {
      if (!this.bg) this.drawBg(); const x = this.x, d = this.d; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(this.bg, 0, 0); x.scale(d, d); const D = this.dir; this.tops = [];
      for (const s of D.ball) { if (f.t < s.t0 || s.kind === 'pitch' || f.t - s.t1 > 620) continue; const u1 = Math.min(1, (f.t - s.t0) / (s.t1 - s.t0)); x.beginPath(); for (let i = 0; i <= 24; i++) { const p = D.ballOn(s, u1 * i / 24); const q = this.P(p.x, p.y, p.z); i ? x.lineTo(...q) : x.moveTo(...q); } x.strokeStyle = `rgba(255,253,244,${(s.kind === 'throw' ? 0.4 : 0.9) * (1 - Math.max(0, f.t - s.t1) / 620)})`; x.lineWidth = s.kind === 'throw' ? 1.2 : 2; x.stroke(); }
      const m = f.marks.filter(q => !q.soft).slice(-1)[0]; if (m) { x.beginPath(); x.arc(...this.P(m.x, m.y), 5, 0, 7); x.strokeStyle = '#fffdf4'; x.lineWidth = 1.6; x.stroke(); }
      const R = Math.max(3, 1.5 * this.s); for (const s of f.actors) { const A = s.a; if (o && o.veil < 1) s.fade *= o.veil; if (A.side === 2 || A.role === 'コーチ' || A.role === '次' || s.fade < 0.02) continue; const q = this.P(s.x, s.y), atk = A.side === 0; x.globalAlpha = s.fade; x.beginPath(); x.arc(q[0], q[1], atk ? R * 1.45 : R, 0, 7); x.fillStyle = atk ? this.sides.atk.color : '#f4f3ee'; x.fill(); x.lineWidth = atk ? 1.8 : 1.4; x.strokeStyle = atk ? '#ffffff' : this.sides.def.color; x.stroke(); x.globalAlpha = 1; if (atk) this.tops.push({ A, x: s.x, y: s.y, z: 3, fade: s.fade, role: A.role }); }
      if (f.ball) { const b = f.ball, g = this.P(b.x, b.y), q = this.P(b.x, b.y, b.z); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(g[0], g[1], 2.6, 1.6, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(q[0], q[1], 2.8 + Math.min(2.4, b.z * 0.07), 0, 7); x.fill(); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 0.6; x.stroke(); }
    }
    project(x, y, z) { const p = this.P(x, y, 0); return [p[0], p[1] - 9, 0]; }
    dispose() { this.c.remove(); }
  }
  root.MatchView2D = View2D;
})(typeof window !== 'undefined' ? window : globalThis);
