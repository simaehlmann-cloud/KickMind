/* KickMind – Bühne: Jonglier-Ablauf, Silhouette (2D) und 3D-Figur (three.js) */
'use strict';

/* foot2, thigh2, knee2: dasselbe mit dem anderen Bein */
const zeroW = () => ({ foot: 0, thigh: 0, knee: 0, foot2: 0, thigh2: 0, knee2: 0, shoulder: 0, head: 0 });
function blendW(prev, next, s) { const w = zeroW(); w[prev] += 1 - smooth(0, 0.38, s); w[next] += smooth(0.45, 0.93, s); for (const k in w) w[k] = clamp(w[k], 0, 1); return w; }
/* Vorführung (Startseite, Kabine, Gestalten): ein bis drei Kontakte abwechselnd links und rechts, dann eine
   Einlage. Die Einlagen kommen aus einem gemischten Stapel, so ist jede dran, bevor sich eine wiederholt. */
const DEMO_EXTRAS = [['knee', 'knee'], ['head'], ['thigh', 'thigh'], ['head', 'head'], ['knee']];
class DemoPlan {
  constructor() { this.list = []; this.bag = []; this.second = false; }
  leg(part) { this.second = !this.second; return this.second ? part + '2' : part; }
  next() {
    if (!this.list.length) {
      if (!this.bag.length) { this.bag = DEMO_EXTRAS.slice(); for (let i = this.bag.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[k]] = [this.bag[k], this.bag[i]]; } }
      for (let n = 1 + Math.floor(Math.random() * 3); n > 0; n--) this.list.push('foot');
      this.list.push(...this.bag.pop());
    }
    const p = this.list.shift(); return p === 'head' ? p : this.leg(p);
  }
}

/* Tricks: Dauer und Höhe des Bogens */
const TRICK_ARC = { around: { dur: 1.0, H: 0.5 }, rainbow: { dur: 1.15, H: 1.55 }, neck: { dur: 1.7, H: 0.9 }, spin: { dur: 1.35, H: 1.75 } };
/* Pose beim Nackenstopp (3D) */
const NECK_POSE = { spX: 0.62, hdX: -0.55, lSh: 1.35, rSh: -1.35, lEl: -0.1, rEl: -0.1, kHip: 0, kKnee: 0.05, sKnee: 0.3, hipsY: -0.03 };
/* Hüllkurve: 0 am Rand, 1 in der Mitte */
const env = (s, a, b) => smooth(a, a + (b - a) * 0.25, s) * (1 - smooth(b - (b - a) * 0.25, b, s));
/* Jubel-Posen als Funktion der Zeit c (Sekunden); k blendet ein und am Ende wieder aus */
function celK(c, dur) { return smooth(0, 0.35, c) * (1 - smooth(dur - 0.35, dur, c)); }

/* critically/under-damped springs give follow-through and a loose, natural feel */
class Springs {
  constructor(spec) { this.s = {}; for (const k in spec) { const [kk, z] = spec[k]; this.s[k] = { x: 0, v: 0, k: kk, c: 2 * Math.sqrt(kk) * z }; } }
  step(tg, dt) {
    for (const k in this.s) {
      const p = this.s[k], g = tg[k] || 0; let rem = dt;
      while (rem > 1e-6) { const h = Math.min(rem, 1 / 120); p.v += (p.k * (g - p.x) - p.c * p.v) * h; p.x += p.v * h; rem -= h; }
    }
  }
  snap(tg) { for (const k in this.s) { this.s[k].x = tg[k] || 0; this.s[k].v = 0; } }
  kick(k, v) { if (this.s[k]) this.s[k].v += v; }
  get(k) { return this.s[k].x; }
}

/* shared juggling timeline: arcs between body-part contacts */
class Juggle {
  constructor(demo) { this.demo = demo; this.plan = demo ? new DemoPlan() : null; this.queue = []; this.mode = 'juggle'; this.sad = 0; this.t = 0; this.fall = null; this.start('foot'); }
  start(from) {
    let next = this.queue.shift();
    if (!next) next = this.demo ? { part: this.plan.next(), q: 0.55, idle: true } : { part: 'foot', q: 0, idle: true };
    if (next.trick) { /* Trick: eigener, längerer Bogen; die Renderer formen Weg und Pose */
      const T = TRICK_ARC[next.trick] || TRICK_ARC.around;
      this.arc = { from, next, t: 0, dur: T.dur, H: T.H, trick: next.trick }; return;
    }
    const H = next.idle && !this.demo ? 0.38 : 0.55 + (next.q || 0) * 0.45; // relative height, scaled by renderer
    let dur = 0.36 + H * 0.5; if (this.queue.length >= 2) dur *= 0.75;
    /* Vorführung: zum Kopf und zurück ein höherer Bogen, der in 3D vor dem Gesicht vorbeiführt (ballPos) */
    const face = this.demo && (from === 'head') !== (next.part === 'head') ? (from === 'head' ? next.part : from) : null;
    if (face) { const low = face.startsWith('foot'); this.arc = { from, next, t: 0, dur: low ? 1.08 : 0.96, H: low ? 1.6 : 1.25, face: true }; return; }
    /* von Knie zu Knie flacher, sonst stößt der Ball ans Kinn */
    if (this.demo && /^(knee|thigh)/.test(from) && /^(knee|thigh)/.test(next.part)) { this.arc = { from, next, t: 0, dur: 0.66, H: 0.6, chin: true }; return; }
    this.arc = { from, next, t: 0, dur, H };
  }
  reset() { this.queue.length = 0; this.mode = 'juggle'; this.sad = 0; this.fall = null; this.cel = null; this.start('foot'); }
  push(t) { if (this.mode !== 'juggle') return; this.queue.push(t); if (this.queue.length > 4) this.queue.splice(0, this.queue.length - 4); }
  /* Trick kommt als nächster Kontakt dran, der Ball landet danach wieder auf dem Fuß */
  trick(kind) { if (this.mode !== 'juggle') return; this.queue = this.queue.filter((q) => !q.trick); this.queue.unshift({ part: 'foot', q: 1, trick: kind }); }
  /* Jubel: Ball liegt am Boden, die Figur zeigt den Jubel */
  celebrate(kind) { this.queue.length = 0; this.mode = 'cheer'; this.fall = null; this.cel = { kind, t: 0, dur: 2.6 }; }
  rescue() { if (this.mode === 'juggle') this.queue.unshift({ part: 'foot', q: 0, rescue: true, label: 'Rettung!', color: '#ff9b4f' }); }
  s() { return clamp(this.arc.t / this.arc.dur, 0, 1); }
  /* man: von Hand gespielter Ball (jonglieren.js) mit eigener Lage und eigener Pose */
  weights() { return this.man && this.mode === 'juggle' ? this.man.w : this.mode === 'juggle' ? blendW(this.arc.from, this.arc.next.part, this.s()) : zeroW(); }
  /* advances time; returns the touch that just landed, if any */
  step(dt) {
    this.t += dt;
    if (this.man && this.mode === 'juggle') { const h = this.man.hit; this.man.hit = null; this.sad = Math.max(0, this.sad - dt * 2); return h; }
    if (this.mode === 'cheer') { this.sad = Math.max(0, this.sad - dt * 3); this.cel.t += dt; if (this.demo && this.cel.t > this.cel.dur + 0.4) this.reset(); return null; }
    if (this.mode !== 'juggle') { this.sad = Math.min(1, this.sad + dt * 3); return null; }
    this.sad = Math.max(0, this.sad - dt * 2);
    const a = this.arc; a.t += dt;
    if (a.t >= a.dur) { const n = a.next; this.start(n.part); return n; }
    return null;
  }
}

/* ---------- Look 1: silhouette in the evening light ---------- */
class SilRenderer {
  constructor(cv, demo, figFn) {
    this.cv = cv; this.ctx = cv.getContext('2d'); this.demo = demo; this.figFn = figFn; this.F = figFn(); this.V = STAGES[0].sil; this.scene = 0; this.fx = 'none'; this.parts = [];
    this.fig = document.createElement('canvas'); this.tint = document.createElement('canvas'); this.bg = document.createElement('canvas');
    this.w = 0; this.h = 0; this.dpr = 1; this.trail = []; this.sparks = []; this.rings = [];
    this.J = new Juggle(demo);
    this.sp = new Springs({ a1: [520, 0.7], a2: [420, 0.62], b1: [520, 0.7], b2: [420, 0.62], lean: [150, 0.55], shUp: [180, 0.6], tilt: [120, 0.5], armL: [95, 0.42], armR: [95, 0.42], elL: [110, 0.45], elR: [110, 0.45], knee: [260, 0.6], bob: [240, 0.5], hair: [60, 0.3] });
    this.BALL = 7.4; this.HEAD = 9;
  }
  resize(w, h, dpr) {
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w; this.h = h; this.dpr = dpr;
    for (const c of [this.cv, this.fig, this.tint, this.bg]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    this.gy = h * 0.9; this.u = Math.min(h * 0.86 / 182, w / 90); this.cx = w * 0.45;
    this.paintBg(); this.sp.snap(this.target(zeroW(), 0, null));
  }
  rebuild() { this.F = this.figFn(); }
  setVenue(i) { this.V = STAGES[i].sil; this.scene = STAGES[i].scene; this.fx = STAGES[i].fx; this.parts = []; this.seeded = false; this.fans = null; if (this.w) this.paintBg(); }
  reset() { this.J.reset(); this.trail.length = 0; }
  push(t) { this.J.push(t); } rescue() { this.J.rescue(); }
  drop(cb) { const p = this.ballPos(); const u = this.u; this.J.mode = 'fall'; this.J.queue.length = 0; this.J.fall = { x: p.x, y: p.y, vx: (Math.random() < 0.5 ? -1 : 1) * rand(45, 70) * u, vy: -rand(10, 30) * u, t: 0, cb }; }
  paintBg() {
    const { w, h, dpr } = this; const g = this.bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const V = this.V, hz = h * 0.7; let gr = g.createLinearGradient(0, 0, 0, hz);
    [0, 0.35, 0.7, 0.9, 1].forEach((o, i) => gr.addColorStop(o, V.sky[i]));
    g.fillStyle = gr; g.fillRect(0, 0, w, hz + 1);
    const rnd = seeded(5);
    for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.6})`; g.fillRect(rnd() * w, rnd() * hz * 0.45, 1.2, 1.2); }
    const sx = w * 0.64, sr = h * 0.2;
    gr = g.createRadialGradient(sx, hz, sr * 0.6, sx, hz, sr * 3); gr.addColorStop(0, `rgba(${V.glow},0.5)`); gr.addColorStop(1, `rgba(${V.glow},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, w, hz);
    g.fillStyle = V.sun; g.beginPath(); g.arc(sx, hz, sr, Math.PI, 0); g.fill();
    const goal = () => { g.strokeStyle = '#140b24'; g.lineWidth = 4; const gx = w * 0.73, gw = Math.min(w * 0.2, 130), gh = h * 0.14; g.beginPath(); g.moveTo(gx, hz + 4); g.lineTo(gx, hz + 4 - gh); g.lineTo(gx + gw, hz + 4 - gh); g.lineTo(gx + gw, hz + 4); g.stroke(); };
    const mast = (tx, top, bright) => {
      g.fillStyle = '#100a20'; g.fillRect(tx - 2.5, hz - top, 5, top); g.fillRect(tx - 18, hz - top - 4, 36, 13);
      gr = g.createRadialGradient(tx, hz - top, 2, tx, hz - top, h * 0.34 * bright); gr.addColorStop(0, `rgba(255,250,225,${0.55 * bright})`); gr.addColorStop(1, 'rgba(255,250,225,0)');
      g.fillStyle = gr; g.fillRect(tx - h * 0.4, hz - top - h * 0.4, h * 0.8, h * 0.8);
      g.fillStyle = '#fff8dc'; for (let k = -1; k <= 1; k++) for (let r = 0; r < 2; r++) g.fillRect(tx + k * 10 - 4, hz - top - 2 + r * 6, 8, 4);
    };
    /* Publikum: viele kleine Farbpunkte in einer Fläche */
    const crowd = (clip, rows, top, bottom, alpha) => {
      g.save(); clip(); g.clip(); const cols = ['#e63946', '#1f6fd6', '#f2c230', '#f1efe8', '#25975a', '#ff8a4f'];
      for (let r = 0; r < rows; r++) { const y = lerp(top, bottom, r / rows), sz = lerp(1.6, 2.6, r / rows); for (let xx = rnd() * 4; xx < w; xx += sz * 2.1) { g.fillStyle = rgba(cols[(rnd() * cols.length) | 0], alpha * (0.5 + rnd() * 0.5)); g.fillRect(xx, y, sz, sz); } }
      g.restore();
    };
    const bowl = (rise, tiers, trim) => {
      const top = hz - h * rise, path = (k) => { g.beginPath(); g.moveTo(-20, hz - h * 0.08 * k); g.quadraticCurveTo(w / 2, top, w + 20, hz - h * 0.08 * k); g.lineTo(w + 20, hz + 1); g.lineTo(-20, hz + 1); g.closePath(); };
      g.fillStyle = V.skyline; path(1); g.fill();
      crowd(() => path(1), 38, top + h * 0.03, hz - h * 0.02, 0.55);
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2; for (let t = 1; t < tiers; t++) { const f = t / tiers; g.beginPath(); g.moveTo(-20, hz - h * 0.08 * (1 - f)); g.quadraticCurveTo(w / 2, lerp(top, hz, f) - h * 0.04 * (1 - f), w + 20, hz - h * 0.08 * (1 - f)); g.stroke(); }
      g.strokeStyle = trim || '#0a0618'; g.lineWidth = trim ? 4 : 7; g.beginPath(); g.moveTo(-20, hz - h * 0.08); g.quadraticCurveTo(w / 2, top, w + 20, hz - h * 0.08); g.stroke();
      g.fillStyle = 'rgba(255,248,220,0.9)'; for (let k = 0; k <= 16; k++) { const f = k / 16, x = lerp(-20, w + 20, f), y = (1 - f) * (1 - f) * (hz - h * 0.08) + 2 * f * (1 - f) * top + f * f * (hz - h * 0.08); g.fillRect(x - 2, y - 6, 4, 3); }
    };
    const boards = (cols) => { const bh = h * 0.028, y = hz - bh; for (let x = 0, i = 0; x < w; x += 60, i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(x, y, 59, bh); } g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, y, w, 1.5); };
    switch (this.scene) {
      case 1: { /* Waldrand: Hügel, Tannen, Holzgeländer, kleine Tribüne */
        g.fillStyle = rgba(V.skyline, 0.55); g.beginPath(); g.moveTo(0, hz); for (let x = 0; x <= w; x += 20) g.lineTo(x, hz - h * (0.12 + 0.05 * Math.sin(x * 0.012) + 0.03 * Math.sin(x * 0.031))); g.lineTo(w, hz); g.fill();
        for (const [al, sc, step] of [[0.75, 0.75, 16], [1, 1.15, 24]]) {
          g.fillStyle = rgba(V.skyline, al);
          for (let x = -10 + rnd() * 8; x < w + 20; x += step * (0.7 + rnd() * 0.6)) { const th = h * (0.1 + rnd() * 0.08) * sc, tw = th * 0.42; for (let k = 0; k < 3; k++) { const yb = hz - th * k * 0.28; g.beginPath(); g.moveTo(x - tw * (1 - k * 0.22), yb); g.lineTo(x, yb - th * 0.55); g.lineTo(x + tw * (1 - k * 0.22), yb); g.fill(); } g.fillRect(x - 1.5, hz - 4, 3, 5); }
        }
        g.fillStyle = '#1b130e'; const sx0 = w * 0.04, sw = Math.min(w * 0.34, 210);
        for (let k = 0; k < 3; k++) { const y = hz - h * 0.02 - k * h * 0.025; g.fillRect(sx0 + k * 8, y, sw - k * 16, h * 0.025 + 1); for (let x = sx0 + k * 8 + 6; x < sx0 + sw - k * 8 - 4; x += 9 + rnd() * 9) { g.beginPath(); g.arc(x, y - 3, 3, 0, Math.PI * 2); g.fill(); g.fillRect(x - 3, y - 2, 6, 3); } }
        g.strokeStyle = '#2a1b12'; g.lineWidth = 2.5; for (const y of [hz - h * 0.05, hz - h * 0.028]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        g.fillStyle = '#2a1b12'; for (let p = 12; p < w; p += 46) g.fillRect(p, hz - h * 0.058, 3, h * 0.058);
        goal(); break;
      }
      case 2: { /* Stadion: Tribüne mit Dach, Flutlichtmasten, Werbebande */
        const tt = hz - h * 0.25, tribune = () => { g.beginPath(); g.moveTo(0, tt); g.lineTo(w, tt); g.lineTo(w, hz); g.lineTo(0, hz); g.closePath(); };
        g.fillStyle = V.skyline; tribune(); g.fill();
        crowd(tribune, 30, tt + h * 0.03, hz - h * 0.03, 0.5);
        g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; for (let y = tt + h * 0.03; y < hz; y += h * 0.022) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        g.fillStyle = '#070512'; g.fillRect(0, tt - h * 0.035, w, h * 0.035); g.beginPath(); g.moveTo(0, tt - h * 0.035); g.lineTo(w, tt - h * 0.035); g.lineTo(w, tt - h * 0.05); g.lineTo(0, tt - h * 0.042); g.fill();
        for (let p = w * 0.12; p < w; p += w * 0.25) g.fillRect(p - 2, tt - h * 0.035, 4, h * 0.05);
        mast(w * 0.05, h * 0.55, 1.2); mast(w * 0.95, h * 0.55, 1.2);
        boards(['#1f6fd6', '#f1efe8', '#e63946', '#25975a']); goal(); break;
      }
      case 3: bowl(0.42, 3); boards(['#7a4fd4', '#ff8a4f', '#f1efe8']); goal(); break;
      case 4: { /* Final-Arena: zweistöckige Schüssel, Goldkante, Anzeigetafel, Fahnen */
        bowl(0.48, 4, '#e8b931');
        const sw = Math.min(w * 0.3, 170), shh = sw * 0.36, sxx = w * 0.5 - sw / 2, syy = hz - h * 0.48 - shh * 0.4;
        g.fillStyle = '#05040c'; g.fillRect(sxx - 4, syy - 4, sw + 8, shh + 8);
        gr = g.createLinearGradient(0, syy, 0, syy + shh); gr.addColorStop(0, '#2b2050'); gr.addColorStop(1, '#4b2f1a'); g.fillStyle = gr; g.fillRect(sxx, syy, sw, shh);
        g.fillStyle = '#ffd98a'; g.font = `900 ${Math.round(shh * 0.62)}px "Big Shoulders Display", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FINALE', w / 2, syy + shh * 0.55);
        const fl = ['#e63946', '#f2c230', '#1f6fd6', '#25975a', '#f1efe8'];
        for (let k = 0; k < 9; k++) { const x = w * (0.06 + k * 0.11), y = hz - h * (0.2 + 0.18 * Math.sin((k / 8) * Math.PI)); g.fillStyle = fl[k % fl.length]; g.globalAlpha = 0.75; g.fillRect(x, y, 7, h * 0.08); g.beginPath(); g.moveTo(x, y + h * 0.08); g.lineTo(x + 3.5, y + h * 0.095); g.lineTo(x + 7, y + h * 0.08); g.fill(); g.globalAlpha = 1; }
        boards(['#e8b931', '#1b1f33', '#e8b931', '#e63946']); goal(); break;
      }
      default: {
        g.fillStyle = V.skyline; let x = 0;
        while (x < w) { const bw = 18 + rnd() * 40, bh = h * (0.04 + rnd() * 0.12); g.fillRect(x, hz - bh, bw, bh + 1); x += bw + 1; }
        for (const tx of V.lights ? [w * 0.08, w * 0.93] : []) {
          g.fillStyle = '#1e1233'; g.fillRect(tx - 2, hz - h * 0.5, 4, h * 0.5); g.fillRect(tx - 14, hz - h * 0.52, 28, 10);
          gr = g.createRadialGradient(tx, hz - h * 0.52, 2, tx, hz - h * 0.52, h * 0.3); gr.addColorStop(0, 'rgba(255,250,220,0.5)'); gr.addColorStop(1, 'rgba(255,250,220,0)');
          g.fillStyle = gr; g.fillRect(tx - h * 0.3, hz - h * 0.82, h * 0.6, h * 0.6);
          g.fillStyle = '#fff7d8'; for (let k = -1; k <= 1; k++) g.fillRect(tx + k * 8 - 3, hz - h * 0.52 + 2, 6, 5);
        }
        const ft = hz - h * 0.12; g.strokeStyle = 'rgba(20,10,35,0.55)'; g.lineWidth = 1;
        for (let i = -h; i < w + h; i += 9) { g.beginPath(); g.moveTo(i, ft); g.lineTo(i + h * 0.12, hz); g.moveTo(i + h * 0.12, ft); g.lineTo(i, hz); g.stroke(); }
        g.fillStyle = '#1a0f2c'; for (let p = 20; p < w; p += 70) g.fillRect(p, ft - 4, 3, h * 0.12 + 4); g.fillRect(0, ft - 4, w, 3);
        g.strokeStyle = '#140b24'; g.lineWidth = 4; const gx = w * 0.73, gw = Math.min(w * 0.2, 130), gh = h * 0.14;
        g.beginPath(); g.moveTo(gx, hz + 4); g.lineTo(gx, hz + 4 - gh); g.lineTo(gx + gw, hz + 4 - gh); g.lineTo(gx + gw, hz + 4); g.stroke();
      }
    }
    gr = g.createLinearGradient(0, hz, 0, h); gr.addColorStop(0, V.ground[0]); gr.addColorStop(1, V.ground[1]);
    g.fillStyle = gr; g.fillRect(0, hz, w, h - hz);
    if (this.scene >= 2) { /* gemähte Streifen und Mittellinie */
      for (let k = 0, y = hz; y < h; k++) { const bh = 6 + k * k * 1.6; if (k % 2) { g.fillStyle = 'rgba(255,255,255,0.045)'; g.fillRect(0, y, w, bh); } y += bh; }
      g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, hz + h * 0.05); g.lineTo(w, hz + h * 0.05); g.stroke();
      g.beginPath(); g.ellipse(w * 0.2, hz + h * 0.05, w * 0.22, h * 0.035, 0, 0, Math.PI); g.stroke();
    }
    gr = g.createRadialGradient(sx, hz + 4, 2, sx, hz + 4, w * 0.6); gr.addColorStop(0, `rgba(${V.glow},0.35)`); gr.addColorStop(1, `rgba(${V.glow},0)`);
    g.save(); g.translate(sx, hz); g.scale(1, 0.18); g.translate(-sx, -hz); g.fillStyle = gr; g.fillRect(0, hz - w, w, w * 2); g.restore();
  }
  /* pose targets in degrees / u-units */
  target(w, sad, ball) {
    const t = this.J.t, act1 = w.foot + w.thigh + w.knee, act2 = w.foot2 + w.thigh2 + w.knee2, act = act1 + act2;
    let look = 0;
    if (ball) { const hy = this.gy - 92 * this.u; look = clamp((hy - ball.y) / (70 * this.u), -0.6, 1) * 0.28; }
    const o = {
      a1: w.foot * 36 + w.thigh * 82 + w.knee * 100,
      a2: w.foot * 14 + w.knee * 4 - w.thigh * 8,
      b1: w.foot2 * 36 + w.thigh2 * 82 + w.knee2 * 100, b2: w.foot2 * 14 + w.knee2 * 4 - w.thigh2 * 8, /* anderes Bein */
      lean: -w.head * 7 + w.shoulder * 5 + (act1 - act2) * 3 + sad * 16 + Math.sin(t * 1.7) * 1.2,
      shUp: w.shoulder * 5,
      tilt: (-w.head * 0.3 + w.shoulder * 0.25 + sad * 0.5 - look * (1 - sad)) * 57,
      armL: lerp(30, 10, sad) + (w.head + w.shoulder) * 24 + act * 16 + Math.sin(t * 2.3) * 3,
      armR: lerp(30, 10, sad) + (w.head) * 24 - w.shoulder * 8 + act * 10 + Math.cos(t * 2.1) * 3,
      elL: 16 + act * 22 + w.head * 10, elR: 20 + w.head * 18 + act * 8,
      knee: 10 + act * 12 + sad * 6 + w.head * 4,
      bob: 0, hair: Math.sin(t * 5.5) * 8
    };
    return this.overlay(o);
  }
  /* Trick- und Jubel-Posen über die Grundpose legen */
  overlay(o) {
    const J = this.J, mix = (k, p) => { for (const key in p) o[key] = lerp(o[key], p[key], k); };
    if (J.mode === 'juggle' && J.arc && J.arc.trick) {
      const s = J.s(), tr = J.arc.trick;
      if (tr === 'around') { const e = env(s, 0.05, 0.75), ph = smooth(0.1, 0.7, s) * Math.PI * 2; o.a1 += e * (30 + Math.sin(ph) * 35); o.a2 += e * Math.cos(ph) * 40; o.armL += e * 30; o.armR += e * 30; }
      else if (tr === 'rainbow') { const e = env(s, 0, 0.35); mix(e, { a1: -22, a2: -115, lean: 14 }); o.tilt -= smooth(0.25, 0.6, s) * 25; }
      else if (tr === 'neck') { const e = env(s, 0.25, 0.85); mix(e, { lean: 42, tilt: -38, armL: 95, armR: 95, elL: 5, elR: 5, a1: 0, a2: 0, knee: 18 }); }
      else if (tr === 'spin') { const e = env(s, 0.15, 0.85); mix(e, { armL: 70, armR: 70, a1: 25, a2: 30 }); }
    }
    if (J.mode === 'cheer' && J.cel) {
      const c = J.cel.t, k = celK(c, J.cel.dur);
      switch (J.cel.kind) {
        case 'fist': mix(k, { armR: 172 + Math.sin(c * 11) * 9, elR: 12, armL: 35, elL: 30, bob: -7 * Math.abs(Math.sin(c * 5.5)), knee: 14, tilt: -14, a1: 18, a2: 10 }); break;
        case 'plane': mix(k, { armL: 92, armR: 92, elL: 0, elR: 0, lean: 14 + Math.sin(c * 2.6) * 10, tilt: -8, a1: 30, a2: 10, knee: 18 }); break;
        case 'bow': { const b = smooth(0.3, 0.8, c) * (1 - smooth(1.6, 2.1, c)); mix(k, { lean: 58 * b, tilt: 18 * b, armR: 50 + 20 * b, elR: 85, armL: 70 - 30 * b, elL: 30, a1: 0, a2: 0 }); break; }
        case 'cup': { const u = Math.abs(Math.sin(c * 4)); mix(k, { armL: 158 + 14 * u, armR: 158 + 14 * u, elL: 26 - 18 * u, elR: 26 - 18 * u, tilt: -12, a1: 6, a2: 4, bob: -6 * u, knee: 10 * (1 - u) }); break; }
        case 'heart': mix(k, { armL: 160, armR: 160, elL: 62, elR: 62, tilt: -10, a1: 8, a2: 4, bob: -2 * Math.abs(Math.sin(c * 3)) }); break;
        case 'dance': { const sw = Math.sin(c * 8); mix(k, { bob: 2.5 * Math.abs(sw), lean: Math.sin(c * 4) * 11, armL: 90 + sw * 60, armR: 90 - sw * 60, elL: 40, elR: 40, a1: 22 + Math.sin(c * 4) * 22, a2: 12, tilt: Math.sin(c * 4) * 10 }); break; }
        case 'slide': mix(k, { bob: 17, knee: 70, a1: 85, a2: 4, lean: -18, tilt: -22, armL: 125, armR: 125, elL: 10, elR: 10 }); break;
      }
    }
    return o;
  }
  joints() {
    const sp = this.sp, u = this.u, cx = this.cx, gy = this.gy, fem = this.F.gender === 'f';
    const P = (x, y) => ({ x: cx + x * u, y: gy + y * u });
    const kr = sp.get('knee') * DEG;
    const hip = P(0, -44 * Math.cos(kr / 2) - 2 + sp.get('bob'));
    const lean = sp.get('lean') * DEG;
    const rot = (dx, dy) => ({ x: hip.x + (dx * Math.cos(lean) - dy * Math.sin(lean)) * u, y: hip.y + (dx * Math.sin(lean) + dy * Math.cos(lean)) * u });
    const sw = fem ? 9.2 : 10.5, shUp = sp.get('shUp');
    const j = { hip, rot, fem };
    j.waistL = rot(fem ? -7 : -8.5, -8); j.waistR = rot(fem ? 7 : 8.5, -8);
    j.hipL = rot(fem ? -10 : -9, 2); j.hipR = rot(fem ? 10 : 9, 2);
    j.lSh = rot(-sw, -31); j.rSh = rot(sw, -31 - shUp); j.neck = rot(0, -33);
    j.head = rot(0, -43.5); j.tilt = sp.get('tilt') * DEG;
    j.rHip = { x: hip.x + 4.2 * u, y: hip.y + 2 * u }; j.lHip = { x: hip.x - 4.2 * u, y: hip.y + 2 * u };
    const a1 = sp.get('a1') * DEG, a2 = sp.get('a2') * DEG;
    j.rKnee = { x: j.rHip.x + Math.sin(a1) * 22 * u, y: j.rHip.y + Math.cos(a1) * 22 * u };
    j.rAnkle = { x: j.rKnee.x + Math.sin(a2) * 22 * u, y: j.rKnee.y + Math.cos(a2) * 22 * u };
    // standing leg: 2-bone IK, knee bends forward
    j.lAnkle = P(-5, 0);
    const dx = j.lAnkle.x - j.lHip.x, dy = j.lAnkle.y - j.lHip.y, d = Math.min(Math.hypot(dx, dy), 43.9 * u);
    const mx = j.lHip.x + dx / 2, my = j.lHip.y + dy / 2, off = Math.sqrt(Math.max(0, (22 * u) ** 2 - (d / 2) ** 2));
    const nx = -dy / (Math.hypot(dx, dy) || 1), ny = dx / (Math.hypot(dx, dy) || 1);
    j.lKnee = { x: mx - nx * off, y: my - ny * off };
    /* angehoben: spiegelbildlich zum rechten Bein, sonst bleibt es Standbein */
    const b1 = sp.get('b1') * DEG, b2 = sp.get('b2') * DEG, up = smooth(0, 14 * DEG, b1);
    if (up > 0) {
      const kn = { x: j.lHip.x - Math.sin(b1) * 22 * u, y: j.lHip.y + Math.cos(b1) * 22 * u }, an = { x: kn.x - Math.sin(b2) * 22 * u, y: kn.y + Math.cos(b2) * 22 * u };
      j.lKnee = { x: lerp(j.lKnee.x, kn.x, up), y: lerp(j.lKnee.y, kn.y, up) }; j.lAnkle = { x: lerp(j.lAnkle.x, an.x, up), y: lerp(j.lAnkle.y, an.y, up) };
    }
    j.armL = sp.get('armL') * DEG; j.armR = sp.get('armR') * DEG; j.elL = sp.get('elL') * DEG; j.elR = sp.get('elR') * DEG;
    return j;
  }
  contactPos(part) {
    const saved = {}; for (const k in this.sp.s) saved[k] = [this.sp.s[k].x, this.sp.s[k].v];
    if (part === 'neck') this.sp.snap(Object.assign(this.target(zeroW(), 0, null), { lean: 42, tilt: -38 }));
    else this.sp.snap(this.target(Object.assign(zeroW(), { [part]: 1 }), 0, null));
    const j = this.joints(), u = this.u;
    for (const k in saved) { this.sp.s[k].x = saved[k][0]; this.sp.s[k].v = saved[k][1]; }
    let s;
    if (part === 'foot') s = { x: j.rAnkle.x + 4.5 * u, y: j.rAnkle.y - 3 * u };
    else if (part === 'thigh') s = { x: lerp(j.rHip.x, j.rKnee.x, 0.55), y: lerp(j.rHip.y, j.rKnee.y, 0.55) - 4 * u };
    else if (part === 'knee') s = { x: j.rKnee.x, y: j.rKnee.y - 3.6 * u };
    else if (part === 'foot2') s = { x: j.lAnkle.x - 4.5 * u, y: j.lAnkle.y - 3 * u };
    else if (part === 'thigh2') s = { x: lerp(j.lHip.x, j.lKnee.x, 0.55), y: lerp(j.lHip.y, j.lKnee.y, 0.55) - 4 * u };
    else if (part === 'knee2') s = { x: j.lKnee.x, y: j.lKnee.y - 3.6 * u };
    else if (part === 'shoulder') s = { x: j.rSh.x + 1.5 * u, y: j.rSh.y - 3.4 * u };
    else if (part === 'neck') { const p = j.rot(-5, -36); s = { x: p.x, y: p.y - 1 * u }; }
    else { const extra = { afro: 6, iro: 6, dutt: 3, locken: 2 }[this.F.hair] || 1; s = { x: j.head.x, y: j.head.y - (this.HEAD + extra) * u }; }
    return { x: s.x, y: s.y - this.BALL * u };
  }
  ballPos() {
    const J = this.J, u = this.u;
    if (J.mode === 'fall') return { x: J.fall.x, y: J.fall.y };
    if (J.mode === 'cheer') return { x: this.cx + 17 * u, y: this.gy - this.BALL * u };
    const a = J.arc, s = J.s(), A = this.contactPos(a.from), B = this.contactPos(a.next.part);
    const wob = a.next.rescue ? Math.sin(s * 30) * 2 * u * s : 0;
    const arcH = (p) => a.H * 62 * u * 4 * p * (1 - p);
    if (a.trick === 'rainbow') { const sx = A.x - 16 * u; return { x: lerp(sx, B.x, s), y: lerp(A.y + 4 * u, B.y, s) - arcH(s) }; }
    if (a.trick === 'neck') {
      const N = this.contactPos('neck');
      if (s < 0.32) { const p = s / 0.32; return { x: lerp(A.x, N.x, p), y: lerp(A.y, N.y, p) - 40 * u * 4 * p * (1 - p) * 0.6 }; }
      if (s < 0.72) return { x: N.x, y: N.y };
      const p = (s - 0.72) / 0.28; return { x: lerp(N.x, B.x, p), y: lerp(N.y, B.y, p) - 18 * u * 4 * p * (1 - p) };
    }
    const wind = this.fx === 'leaves' ? Math.sin(J.t * 0.9) * 7 * u * 4 * s * (1 - s) : 0;
    return { x: lerp(A.x, B.x, s) + wob + wind, y: lerp(A.y, B.y, s) - arcH(s) };
  }
  frame(dt, onTouch) {
    if (!this.w) return;
    const J = this.J, u = this.u;
    const n = J.step(dt);
    if (n) {
      const p = this.contactPos(n.part); onTouch(n, p);
      const q = n.q || 0.3; this.sp.kick('bob', 22 * (0.5 + q)); this.sp.kick('armL', 90 * q); this.sp.kick('armR', -70 * q); this.sp.kick('hair', 120); this.sp.kick('lean', n.part === 'head' ? -40 : 20);
      const cnt = n.idle ? 4 : q > 0.8 ? 26 : 12;
      for (let i = 0; i < cnt; i++) { const a = rand(0, Math.PI * 2), spd = rand(40, q > 0.8 ? 190 : 110); this.sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 40, t: 0, life: rand(0.3, 0.75) }); }
      if (!n.idle && q > 0.8) this.rings.push({ x: p.x, y: p.y, t: 0 });
    }
    if (J.mode === 'fall') {
      const f = J.fall, floor = this.gy - this.BALL * u; f.t += dt;
      f.vy += 520 * u * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.y > floor) { f.y = floor; if (Math.abs(f.vy) > 14 * u) { f.vy = -f.vy * 0.45; f.vx *= 0.78; } else f.vy = 0; }
      if (f.vy === 0) f.vx *= Math.pow(0.2, dt);
      if (f.t > 1.3 && f.cb) { const cb = f.cb; f.cb = null; cb(); }
      if (this.demo && f.t > 2.2) this.reset();
    }
    const b0 = this.ballPos();
    this.sp.step(this.target(J.weights(), J.sad, b0), dt);
    this.draw(b0, dt);
  }
  hairPath(g, kind, r, sw) {
    const R = (v) => v * r;
    const cap = (mid) => { g.moveTo(R(-1.05), R(0.1)); g.bezierCurveTo(R(-1.16), R(-1.36), R(1.16), R(-1.36), R(1.05), R(0.1)); g.bezierCurveTo(R(0.95), R(-0.45), R(0.45), R(-0.62), R(mid ? 0 : 0.15), R(-0.72)); g.bezierCurveTo(R(-0.25), R(-0.42), R(-0.8), R(-0.45), R(-1.05), R(0.1)); g.closePath(); };
    const circ = (x, y, rr) => { g.moveTo(R(x) + R(rr), R(y)); g.arc(R(x), R(y), R(rr), 0, Math.PI * 2); };
    switch (kind) {
      case 'kurz': g.moveTo(R(-1.05), R(0.05)); g.bezierCurveTo(R(-1.14), R(-1.32), R(1.14), R(-1.32), R(1.05), R(0.05)); g.lineTo(R(0.82), R(-0.34)); g.lineTo(R(0.58), R(-0.2)); g.lineTo(R(0.36), R(-0.5)); g.lineTo(R(0.06), R(-0.3)); g.lineTo(R(-0.24), R(-0.54)); g.lineTo(R(-0.5), R(-0.3)); g.lineTo(R(-0.78), R(-0.46)); g.lineTo(R(-0.93), R(-0.08)); g.closePath(); break;
      case 'buzz': g.moveTo(R(-1.01), R(-0.1)); g.bezierCurveTo(R(-1.05), R(-1.2), R(1.05), R(-1.2), R(1.01), R(-0.1)); g.closePath(); break;
      case 'locken': cap(true); for (let a = 180; a <= 360; a += 18) { const rad = a * DEG; circ(Math.cos(rad) * 0.98, Math.sin(rad) * 0.98 - 0.05, 0.3); } break;
      case 'afro': circ(0, -0.3, 1.3); for (let a = 0; a < 360; a += 24) { const rad = a * DEG; circ(Math.cos(rad) * 1.28, Math.sin(rad) * 1.15 - 0.3, 0.32); } break;
      case 'zopf': { cap(false); g.save(); g.translate(R(0.72), R(-0.75)); g.rotate(sw); g.moveTo(R(-0.2), R(-0.15)); g.bezierCurveTo(R(0.9), R(-0.35), R(1.2), R(0.85), R(0.75), R(1.75)); g.bezierCurveTo(R(0.6), R(1.1), R(0.35), R(0.45), 0, R(0.35)); g.closePath(); g.restore(); break; }
      case 'dutt': cap(true); circ(0, -1.12, 0.46); break;
      case 'zoepfe': { cap(true); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const x = s * (1.0 + k * 0.03) + sw * 0.4 * k, y = 0.2 + k * 0.3; g.moveTo(R(x) + R(0.21), R(y)); g.ellipse(R(x), R(y), R(0.21), R(0.18), 0, 0, Math.PI * 2); } break; }
      case 'iro': g.moveTo(R(-0.99), R(-0.1)); g.bezierCurveTo(R(-1.03), R(-1.15), R(1.03), R(-1.15), R(0.99), R(-0.1)); g.closePath(); g.moveTo(R(-0.34), R(-0.8)); g.lineTo(R(-0.55), R(-1.45)); g.lineTo(R(-0.16), R(-1.08)); g.lineTo(0, R(-1.7)); g.lineTo(R(0.16), R(-1.08)); g.lineTo(R(0.55), R(-1.45)); g.lineTo(R(0.34), R(-0.8)); g.closePath(); break;
    }
  }
  drawFigure(g, j) {
    const u = this.u;
    // tapered limb: two circles joined by tangent quad
    const taper = (a, b, r1, r2) => {
      r1 *= u; r2 *= u; const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      g.beginPath(); g.moveTo(a.x + nx * r1, a.y + ny * r1); g.lineTo(b.x + nx * r2, b.y + ny * r2); g.lineTo(b.x - nx * r2, b.y - ny * r2); g.lineTo(a.x - nx * r1, a.y - ny * r1); g.closePath(); g.fill();
      g.beginPath(); g.arc(a.x, a.y, r1, 0, Math.PI * 2); g.arc(b.x, b.y, r2, 0, Math.PI * 2); g.fill();
    };
    const at = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
    /* Blender-Umrisse: Breitenprofil entlang des Glieds, Enden rund */
    const SP = window.KM_SIL;
    const bandCol = rgba(this.F.jersey, 0.55);
    const limb = (a, b, pr, bands) => {
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      const pt = (t, w) => ({ x: a.x + ux * t * L + nx * w * u, y: a.y + uy * t * L + ny * w * u });
      g.beginPath(); pr.forEach(([t, w], i) => { const q = pt(t, w); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); });
      for (let i = pr.length - 1; i >= 0; i--) { const q = pt(pr[i][0], -pr[i][1]); g.lineTo(q.x, q.y); } g.closePath(); g.fill();
      for (const k of [0, pr.length - 1]) { const q = pt(pr[k][0], 0); g.beginPath(); g.arc(q.x, q.y, pr[k][1] * u, 0, Math.PI * 2); g.fill(); }
      if (bands) {   /* Säume (Bündchen, Shorts, Stutzen) als feine Lichtkante */
        const wAt = (t) => { for (let i = 1; i < pr.length; i++) if (pr[i][0] >= t) { const [t0, w0] = pr[i - 1], [t1, w1] = pr[i]; return lerp(w0, w1, (t - t0) / ((t1 - t0) || 1)); } return pr[pr.length - 1][1]; };
        g.save(); g.strokeStyle = bandCol; g.lineWidth = 0.9 * u; g.lineCap = 'round';
        for (const t of bands) { const w = wAt(t) * 0.92, q0 = pt(t, w), q1 = pt(t, -w); g.beginPath(); g.moveTo(q0.x, q0.y); g.lineTo(q1.x, q1.y); g.stroke(); }
        g.restore();
      }
    };
    g.fillStyle = '#07050d';
    /* Schuhe: dunkle Schuhe bleiben Silhouette, farbige leuchten gedämpft */
    const sc = this.F.shoe.c, shoe = luminance(sc) < 0.2 ? '#07050d' : rgba(sc, 0.92);
    const leg = (hip, knee, ank, dir) => {
      if (SP) { limb(hip, knee, SP.thigh, [0.545]); limb(knee, ank, SP.shin, [0.2]); }
      else {
        taper(hip, at(hip, knee, 0.45), 5.2, 4.6); // shorts
        taper(hip, knee, 4.1, 3.1);
        const calf = at(knee, ank, 0.35);
        taper(knee, calf, 3.0, 3.3); taper(calf, ank, 3.3, 1.9);
      }
      const dx = ank.x - knee.x, dy = ank.y - knee.y, L = Math.hypot(dx, dy) || 1, d = { x: dx / L, y: dy / L };
      const f = dir > 0 ? { x: d.y, y: -d.x } : { x: -d.y, y: d.x };
      g.fillStyle = shoe;
      /* Von vorn gesehen zeigen die Füße zum Betrachter (kurzes Oval unter dem Knöchel).
         Erst wenn das Bein angehoben ist, sieht man den Schuh von der Seite. */
      const lift = smooth(0.25, 0.7, Math.abs(Math.atan2(dx, dy)));
      if (SP) {
        /* Schuh aus Blender: Frontumriss, beim Anheben wächst die Seitenansicht nach vorn heraus */
        const n = { x: -d.y, y: d.x }, P = (x, y, ax) => ({ x: ank.x + ax.x * x * u + d.x * y * u, y: ank.y + ax.y * x * u + d.y * y * u });
        g.beginPath(); SP.bootFront.forEach(([x, y], i) => { const q = P(x, y, n); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); });
        for (let i = SP.bootFront.length - 1; i >= 0; i--) { const q = P(-SP.bootFront[i][0], SP.bootFront[i][1], n); g.lineTo(q.x, q.y); } g.closePath(); g.fill();
        const k = 0.3 + 0.7 * lift; g.beginPath(); SP.bootSide.forEach(([z, y], i) => { const q = P(z * k, y, f); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }); g.closePath(); g.fill();
        g.fillStyle = '#07050d'; return;
      }
      g.beginPath(); g.ellipse(ank.x + d.x * 1.4 * u + dir * 0.6 * u, ank.y + d.y * 1.4 * u, 2.9 * u, 1.9 * u, -Math.atan2(dx, dy), 0, Math.PI * 2); g.fill();
      if (lift > 0.01) { const len = 1 + 5.8 * lift; taper({ x: ank.x + d.x * 0.8 * u, y: ank.y + d.y * 0.8 * u }, { x: ank.x + f.x * len * u + d.x * 1.2 * u, y: ank.y + f.y * len * u + d.y * 1.2 * u }, 2.4, 1.7); }
      g.fillStyle = '#07050d';
    };
    leg(j.lHip, j.lKnee, j.lAnkle, -1); leg(j.rHip, j.rKnee, j.rAnkle, 1);
    g.beginPath(); g.moveTo(j.waistL.x, j.waistL.y); g.lineTo(j.waistR.x, j.waistR.y); g.lineTo(j.hipR.x, j.hipR.y); g.lineTo(j.hipL.x, j.hipL.y); g.closePath(); g.fill();
    // torso with a slightly flared shirt
    const hemL = j.rot(j.fem ? -8.5 : -9.5, -2), hemR = j.rot(j.fem ? 8.5 : 9.5, -2);
    g.beginPath(); this.torsoPath(g, j, hemL, hemR); g.fill();
    if (!SP) taper(j.lSh, j.rSh, 3.6, 3.6);
    else { const fs = j.fem ? 0.88 : 0.98, a = j.rot(-9.4 * fs, -0.6), b = j.rot(9.4 * fs, -0.6), c0 = j.rot(-3.2, -34), c1 = j.rot(3.2, -34), cm = j.rot(0, -31.5);
      g.save(); g.strokeStyle = bandCol; g.lineWidth = 0.9 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.moveTo(c0.x, c0.y); g.quadraticCurveTo(cm.x, cm.y, c1.x, c1.y); g.stroke(); g.restore(); }
    this.kitOverlay(g, j, hemL, hemR); g.fillStyle = '#07050d';
    const arm = (sh, ang, el, side) => {
      const e = { x: sh.x + side * Math.sin(ang) * 13 * u, y: sh.y + Math.cos(ang) * 13 * u };
      const a2 = ang + el; const hd = { x: e.x + side * Math.sin(a2) * 12 * u, y: e.y + Math.cos(a2) * 12 * u };
      if (SP) { limb(sh, e, SP.uarm, [0.5]); limb(e, hd, SP.farm); }
      else { taper(sh, e, 3.1, 2.3); taper(e, hd, 2.3, 1.8); g.beginPath(); g.arc(hd.x, hd.y, 2.3 * u, 0, Math.PI * 2); g.fill(); }
      return { sh, e, hd };
    };
    const aL = arm(j.lSh, j.armL, j.elL, -1), aR = arm(j.rSh, j.armR, j.elR, 1);

    taper(j.neck, j.head, 2.6, 2.6);
    const H = this.HEAD * u;
    g.save(); g.translate(j.head.x, j.head.y); g.rotate(j.tilt);
    g.beginPath(); g.ellipse(0, -H * 0.05, H * 0.95, H, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(-H * 0.6, H * 0.4); g.quadraticCurveTo(0, H * 1.18, H * 0.62, H * 0.4); g.fill(); // jaw
    g.beginPath(); g.moveTo(H * 0.7, H * 0.05); g.lineTo(H * 1.08, H * 0.3); g.lineTo(H * 0.72, H * 0.5); g.fill(); // nose
    g.beginPath(); this.hairPath(g, this.F.hair, H, this.sp.get('hair') * DEG); g.fill('nonzero');
    if (this.F.dyed) { g.fillStyle = rgba(this.F.hairCol, 0.62); g.fill('nonzero'); }
    const A = this.F.acc;
    if (A.kind === 'band') { g.strokeStyle = A.c; g.lineWidth = 1.9 * u; g.beginPath(); g.moveTo(-H * 0.98, -H * 0.28); g.quadraticCurveTo(0, -H * 0.62, H * 0.98, -H * 0.3); g.stroke(); }
    g.restore();
    if (A.kind === 'wrist') { g.strokeStyle = A.c; g.lineWidth = 2.6 * u; g.lineCap = 'butt'; for (const a of [aL, aR]) { const p = { x: lerp(a.e.x, a.hd.x, 0.72), y: lerp(a.e.y, a.hd.y, 0.72) }, d = Math.atan2(a.hd.y - a.e.y, a.hd.x - a.e.x) + Math.PI / 2; g.beginPath(); g.moveTo(p.x - Math.cos(d) * 2.4 * u, p.y - Math.sin(d) * 2.4 * u); g.lineTo(p.x + Math.cos(d) * 2.4 * u, p.y + Math.sin(d) * 2.4 * u); g.stroke(); } }
    if (A.kind === 'medal') { const p = { x: lerp(j.neck.x, j.hip.x, 0.42), y: lerp(j.neck.y, j.hip.y, 0.42) }; g.strokeStyle = '#e63946'; g.lineWidth = 1.2 * u; g.beginPath(); g.moveTo(lerp(j.neck.x, j.lSh.x, 0.5), lerp(j.neck.y, j.lSh.y, 0.5)); g.lineTo(p.x, p.y); g.lineTo(lerp(j.neck.x, j.rSh.x, 0.5), lerp(j.neck.y, j.rSh.y, 0.5)); g.stroke(); g.fillStyle = A.c; g.beginPath(); g.arc(p.x, p.y, 2.6 * u, 0, Math.PI * 2); g.fill(); }
    if (A.kind === 'captain') { const a = aL, p = { x: lerp(a.sh.x, a.e.x, 0.55), y: lerp(a.sh.y, a.e.y, 0.55) }, d = Math.atan2(a.e.y - a.sh.y, a.e.x - a.sh.x) + Math.PI / 2; g.strokeStyle = A.c; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(p.x - Math.cos(d) * 3 * u, p.y - Math.sin(d) * 3 * u); g.lineTo(p.x + Math.cos(d) * 3 * u, p.y + Math.sin(d) * 3 * u); g.stroke(); }
  }
  /* Oberkörper-Umriss: aus der Blender-Figur, sonst der alte Bogen */
  torsoPath(g, j, hemL, hemR) {
    const SP = window.KM_SIL;
    if (SP) { const fs = j.fem ? 0.9 : 1, pr = SP.torso; pr.forEach(([y, w], i) => { const q = j.rot(-w * fs, y); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }); for (let i = pr.length - 1; i >= 0; i--) { const q = j.rot(pr[i][1] * fs, pr[i][0]); g.lineTo(q.x, q.y); } g.closePath(); return; }
    g.moveTo(hemL.x, hemL.y); g.quadraticCurveTo(j.waistL.x, j.waistL.y, j.lSh.x, j.lSh.y); g.lineTo(j.neck.x, j.neck.y); g.lineTo(j.rSh.x, j.rSh.y); g.quadraticCurveTo(j.waistR.x, j.waistR.y, hemR.x, hemR.y); g.closePath();
  }
  /* Trikot-Muster schimmert in Teamfarbe auf dem dunklen Oberkörper */
  kitOverlay(g, j, hemL, hemR) {
    const K = this.F.kit; if (!K || K.pattern === 'plain') return;
    const col = K.pattern === 'gold' ? '#e8b931' : this.F.jersey, u = this.u;
    g.save();
    g.beginPath(); this.torsoPath(g, j, hemL, hemR); g.clip();
    const x0 = j.hip.x - 14 * u, y0 = j.neck.y - 4 * u, W = 28 * u, Hh = j.hip.y - y0 + 4 * u;
    g.fillStyle = rgba(col, 0.55);
    switch (K.pattern) {
      case 'stripes': for (let x = x0; x < x0 + W; x += 4.4 * u) g.fillRect(x, y0, 1.8 * u, Hh); break;
      case 'hoops': for (let y = y0; y < y0 + Hh; y += 4.4 * u) g.fillRect(x0, y, W, 1.8 * u); break;
      case 'sash': g.beginPath(); g.moveTo(j.lSh.x, j.lSh.y); g.lineTo(j.lSh.x + 4 * u, j.lSh.y); g.lineTo(hemR.x, hemR.y); g.lineTo(hemR.x - 4 * u, hemR.y); g.closePath(); g.fill(); break;
      case 'half': g.fillRect(j.hip.x, y0, W, Hh); break;
      case 'fade': { const gr = g.createLinearGradient(0, y0, 0, y0 + Hh); gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(1, rgba(col, 0.6)); g.fillStyle = gr; g.fillRect(x0, y0, W, Hh); break; }
      case 'stars': { const r = seeded(9); for (let k = 0; k < 14; k++) g.fillRect(x0 + r() * W, y0 + r() * Hh, 1.2 * u, 1.2 * u); break; }
      case 'blitz': g.strokeStyle = '#ffd23f'; g.lineWidth = 2 * u; g.beginPath(); for (let k = 0; k < 12; k++) g.lineTo(x0 + k * 2.6 * u, y0 + Hh * (k % 2 ? 0.34 : 0.5)); g.stroke(); break;
      case 'karo': for (let a = 0; a < 8; a++) for (let b = a % 2; b < 12; b += 2) g.fillRect(x0 + a * 3.6 * u, y0 + b * 3.6 * u, 3.6 * u, 3.6 * u); break;
      case 'gold': for (const f of [0.25, 0.7]) g.fillRect(x0, y0 + Hh * f, W, 1.6 * u); break;
    }
    g.restore();
  }
  draw(b, dt) {
    const { w, h, dpr, u } = this, c = this.ctx, fc = this.fig.getContext('2d'), tc = this.tint.getContext('2d');
    const j = this.joints();
    fc.setTransform(1, 0, 0, 1, 0, 0); fc.clearRect(0, 0, this.fig.width, this.fig.height);
    const J = this.J, spin = J.mode === 'juggle' && J.arc && J.arc.trick === 'spin' ? Math.cos(smooth(0.2, 0.8, J.s()) * Math.PI * 2) : 1;
    const sx = Math.sign(spin) * Math.max(0.12, Math.abs(spin));
    fc.setTransform(dpr * sx, 0, 0, dpr, (this.cx - this.cx * sx) * dpr, 0);
    this.drawFigure(fc, j);
    tc.setTransform(1, 0, 0, 1, 0, 0); tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, this.tint.width, this.tint.height);
    tc.drawImage(this.fig, 0, 0); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = this.V.rim; tc.fillRect(0, 0, this.tint.width, this.tint.height);
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.bg, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawLive(c, dt);
    if (this.scene === 4) { /* Lichtkegel schwenken über die Arena */
      c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) { const a = Math.sin(this.J.t * 0.5 + k * 2.1) * 0.5, x0 = w * (0.2 + k * 0.3), y0 = h * 0.12; c.save(); c.translate(x0, y0); c.rotate(a); const lg = c.createLinearGradient(0, 0, 0, h * 0.8); lg.addColorStop(0, 'rgba(255,230,160,0.16)'); lg.addColorStop(1, 'rgba(255,230,160,0)'); c.fillStyle = lg; c.beginPath(); c.moveTo(-4, 0); c.lineTo(4, 0); c.lineTo(h * 0.14, h * 0.8); c.lineTo(-h * 0.14, h * 0.8); c.fill(); c.restore(); }
      c.globalCompositeOperation = 'source-over';
    }
    const F = this.F, team = F.jersey, gy = this.gy, B = F.ball, tr = B.trail || B.glow || team;
    const hgt = clamp((gy - b.y) / (150 * u), 0, 1);
    let gr = c.createRadialGradient(b.x, gy, 1, b.x, gy, 34 * u); gr.addColorStop(0, rgba(team, 0.5 * (1 - hgt * 0.7))); gr.addColorStop(1, rgba(team, 0));
    c.save(); c.translate(b.x, gy); c.scale(1, 0.22); c.translate(-b.x, -gy); c.fillStyle = gr; c.fillRect(b.x - 40 * u, gy - 40 * u, 80 * u, 80 * u); c.restore();
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.ellipse(this.cx + 2 * u, gy + 1, 18 * u, 2.6 * u, 0, 0, Math.PI * 2); c.fill();
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.tint, 1.7 * dpr, -1.2 * dpr); c.drawImage(this.fig, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.trail.push({ x: b.x, y: b.y }); if (this.trail.length > 16) this.trail.shift();
    c.globalCompositeOperation = 'lighter';
    this.trail.forEach((p, i) => { const k = i / this.trail.length; c.fillStyle = rgba(tr, (B.trail ? 0.45 : 0.2) * k); c.beginPath(); c.arc(p.x, p.y, this.BALL * u * (0.4 + 0.6 * k), 0, Math.PI * 2); c.fill(); });
    this.sparks = this.sparks.filter((p) => (p.t += dt) < p.life);
    for (const p of this.sparks) { p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; const k = 1 - p.t / p.life; c.fillStyle = F.shoe.glow ? `rgba(255,${110 + 90 * k | 0},40,${k})` : `rgba(255,${200 + 55 * k | 0},150,${k})`; c.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); }
    gr = c.createRadialGradient(b.x, b.y, 1, b.x, b.y, this.BALL * u * 3); gr.addColorStop(0, rgba(B.glow || team, B.glow ? 0.9 : 0.7)); gr.addColorStop(1, rgba(B.glow || team, 0));
    c.fillStyle = gr; c.beginPath(); c.arc(b.x, b.y, this.BALL * u * 3, 0, Math.PI * 2); c.fill();
    c.globalCompositeOperation = 'source-over';
    // ball: bright with faint panel seams
    const R = this.BALL * u;
    c.fillStyle = B.base; c.beginPath(); c.arc(b.x, b.y, R, 0, Math.PI * 2); c.fill();
    c.save(); c.beginPath(); c.arc(b.x, b.y, R, 0, Math.PI * 2); c.clip(); c.translate(b.x, b.y); c.rotate(this.J.t * 8);
    c.fillStyle = rgba(B.patch, 0.4); pent(c, 0, 0, R * 0.36); for (let i = 0; i < 5; i++) { const a = i * 72 * DEG - Math.PI / 2; if (B.multi) c.fillStyle = rgba(B.multi[i % B.multi.length], 0.6); pent(c, Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95, R * 0.3); }
    c.restore();
    this.rings = this.rings.filter((p) => (p.t += dt) < 0.8);
    for (const p of this.rings) { c.strokeStyle = `rgba(255,230,170,${1 - p.t / 0.8})`; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, 8 + p.t * 70, 0, Math.PI * 2); c.stroke(); }
    this.weather(c, dt);
  }
  /* Lebendiges Publikum: springende Fans und wehende Fahnen, je nach Stimmung (hype) */
  makeFans() {
    const { w, h } = this, hz = h * 0.7, sc = this.scene, r = seeded(11 + sc), fans = [], flags = [];
    const cols = ['#e63946', '#1f6fd6', '#f2c230', '#f1efe8', '#25975a', '#ff8a4f'];
    this.fansW = w; this.fansH = h; this.fans = fans; this.flags = flags;
    if (sc === 1) {
      const sx0 = w * 0.04, sw = Math.min(w * 0.34, 210);
      for (let i = 0; i < 9; i++) { const k = (r() * 3) | 0; fans.push({ x: sx0 + k * 8 + 8 + r() * (sw - 16 - k * 16), y: hz - h * 0.02 - k * h * 0.025 - 1, s: 5, amp: 2.5, sp: rand(5, 8), ph: r() * 6, col: '#1b130e', round: true }); }
      flags.push({ x: sx0 + sw * 0.5, y: hz - h * 0.08, L: h * 0.07, fw: 16, fh: 10, col: '#e63946', ph: 0 });
      return;
    }
    if (sc < 2) return;
    let band;
    if (sc === 2) { const tt = hz - h * 0.25; band = () => [tt + h * 0.03, hz - h * 0.03]; }
    else { const top = hz - h * (sc === 3 ? 0.42 : 0.48), e = hz - h * 0.08; band = (x) => { const f = clamp((x + 20) / (w + 40), 0, 1); return [(1 - f) * (1 - f) * e + 2 * f * (1 - f) * top + f * f * e + h * 0.025, hz - h * 0.03]; }; }
    const n = sc === 2 ? 60 : sc === 3 ? 80 : 100;
    for (let i = 0; i < n; i++) { const x = r() * w, [y0, y1] = band(x); if (y1 - y0 < 6) continue; fans.push({ x, y: lerp(y0, y1, r()), s: rand(2.2, 3.2), amp: rand(1.5, 3.2), sp: rand(6, 10), ph: r() * 6, col: rgba(cols[(r() * cols.length) | 0], 0.9) }); }
    const nf = sc === 2 ? 4 : 6;
    for (let i = 0; i < nf; i++) { const x = w * (0.08 + (i + r() * 0.5) * (0.84 / nf)), [y0] = band(x); flags.push({ x, y: y0 + h * 0.03, L: h * 0.06, fw: h * 0.05, fh: h * 0.032, col: cols[i % cols.length], col2: cols[(i + 2) % cols.length], ph: r() * 6 }); }
  }
  drawLive(c, dt) {
    if (this.scene < 1) return;
    this.hype = Math.max(0, (this.hype || 0) - dt * 0.5);
    if (!this.fans || this.fansW !== this.w || this.fansH !== this.h) this.makeFans();
    const t = this.J.t, H = 0.25 + Math.min(1.5, this.hype);
    for (const f of this.fans) {
      const jump = Math.max(0, Math.sin(t * f.sp + f.ph)) * f.amp * H; c.fillStyle = f.col;
      if (f.round) { c.beginPath(); c.arc(f.x, f.y - 3 - jump, 3, 0, Math.PI * 2); c.fill(); } else c.fillRect(f.x - f.s / 2, f.y - f.s - jump, f.s, f.s);
    }
    for (const fl of this.flags) {
      const top = fl.y - fl.L, sp = 5 + H * 3, amp = fl.fh * (0.12 + 0.12 * H);
      c.strokeStyle = 'rgba(20,14,30,0.85)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(fl.x, fl.y); c.lineTo(fl.x, top); c.stroke();
      c.fillStyle = fl.col; c.beginPath(); c.moveTo(fl.x, top);
      for (let i = 1; i <= 8; i++) { const u = i / 8; c.lineTo(fl.x + u * fl.fw, top + Math.sin(u * 3 - t * sp + fl.ph) * amp * u); }
      for (let i = 8; i >= 0; i--) { const u = i / 8; c.lineTo(fl.x + u * fl.fw, top + fl.fh + Math.sin(u * 3 - t * sp + fl.ph) * amp * u); }
      c.closePath(); c.fill();
      if (fl.col2) { c.fillStyle = fl.col2; c.globalAlpha = 0.9; c.beginPath(); for (let i = 0; i <= 8; i++) { const u = i / 8; c[i ? 'lineTo' : 'moveTo'](fl.x + u * fl.fw, top + fl.fh * 0.36 + Math.sin(u * 3 - t * sp + fl.ph) * amp * u); } for (let i = 8; i >= 0; i--) { const u = i / 8; c.lineTo(fl.x + u * fl.fw, top + fl.fh * 0.64 + Math.sin(u * 3 - t * sp + fl.ph) * amp * u); } c.closePath(); c.fill(); c.globalAlpha = 1; }
    }
  }
  /* Wetter und Effekte der Kulisse: Blätter, Regen, Konfetti */
  burst(n) { this.boost = Math.max(this.boost || 0, n); }
  weather(c, dt) {
    const { w, h } = this, fx = this.fx, P = this.parts;
    if (fx === 'none' || fx === 'flood') return;
    const want = fx === 'rain' ? 90 : fx === 'leaves' ? 14 : 26 + (this.boost > 0 ? 70 : 0);
    if (this.boost > 0) this.boost -= dt;
    const cols = ['#ffd23f', '#e63946', '#1f6fd6', '#f1efe8', '#3fd16a', '#ff8ad8'];
    while (P.length < want) {
      const p = { x: rand(-20, w + 20), y: P.length < want * 0.5 && !this.seeded ? rand(0, h) : rand(-40, -5), r: rand(0, 6.28), vr: rand(-4, 4), z: rand(0.6, 1.2) };
      if (fx === 'rain') { p.vx = -60; p.vy = rand(520, 700); p.y = rand(-h, 0); }
      else if (fx === 'leaves') { p.vx = rand(20, 50); p.vy = rand(22, 40); p.col = ['#c96b2c', '#d9a441', '#8a5a2b', '#6f8a3a'][(Math.random() * 4) | 0]; }
      else { p.vx = rand(-15, 15); p.vy = rand(40, 80); p.col = cols[(Math.random() * cols.length) | 0]; }
      P.push(p);
    }
    this.seeded = true;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.x += (p.vx + (fx === 'leaves' ? Math.sin(this.J.t * 0.9) * 40 : 0)) * dt; p.y += p.vy * dt * p.z; p.r += p.vr * dt;
      if (p.y > h + 10 || p.x > w + 40 || p.x < -40) { P.splice(i, 1); continue; }
      if (fx === 'rain') { c.strokeStyle = 'rgba(190,210,255,0.32)'; c.lineWidth = 1; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - 1.2, p.y + 11 * p.z); c.stroke(); }
      else { c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.col; if (fx === 'leaves') { c.beginPath(); c.ellipse(0, 0, 4 * p.z, 2 * p.z, 0, 0, Math.PI * 2); c.fill(); } else c.fillRect(-3 * p.z, -1.5 * p.z, 6 * p.z, 3 * p.z * Math.abs(Math.cos(p.r * 2))); c.restore(); }
    }
    if (P.length > want + 30) P.length = want + 30;
  }
}

/* Sparautomatik: misst die Zeit zwischen den Bildern und senkt bei Ruckeln die Stufe st um eins.
   Der Stand gilt bis zum Neustart der App, damit nicht jedes Match wieder ruckelnd beginnt. */
const SPAR = { match: { st: 0 }, stage: { st: 0 } };
class Spar {
  constructor(merk, max) { this.m = merk; this.max = max; this.neu(60); }
  /* n Bilder nicht mitzählen: Laden und Umschalten ruckeln immer kurz */
  neu(n) { this.warte = n; this.a = []; this.zaeh = 0; }
  /* true: die Stufe hat sich geändert */
  watch(ms) {
    const M = this.m; if (M.fest || !(ms > 0)) return false;
    if (ms >= 250) { this.neu(20); return false; }
    if (this.warte > 0) { this.warte--; return false; }
    this.a.push(ms); if (this.a.length < 40) return false;
    const a = this.a.sort((x, y) => x - y), mitte = a[20], schnitt = a.reduce((s, x) => s + x, 0) / 40, spaet = a.filter((x) => x > 25).length; this.a = [];
    /* unter etwa 48 Bildern je Sekunde, oder fast jedes dritte Bild kommt zu spät */
    if (mitte <= 21 && spaet < 12) { this.zaeh = 0; return false; }
    if (mitte <= 26 && ++this.zaeh < 2) return false;
    M.leer = M.st && schnitt > M.vor * 0.93 ? (M.leer || 0) + 1 : 0; M.vor = schnitt; this.neu(20);
    if (M.st < this.max) { M.st++; return true; }
    /* Hat keine Stufe geholfen, bremst nicht die Grafik (Stromsparmodus: fest 30 Bilder): dann lieber schön */
    M.fest = true; if (M.leer < this.max) return false; M.st = 1; return true;
  }
}

/* ---------- Look 2: 3D figure (three.js) ---------- */
class ThreeRenderer {
  constructor(cv, demo, figFn) {
    const T = THREE; this.T = T; this.demo = demo; this.cv = cv; this.figFn = figFn; this.lost = false; this.onLost = null;
    /* Kontextverlust (älteres Android beim App-Wechsel): nicht schwarz bleiben, sondern auf Silhouette wechseln */
    this.lostFn = (e) => { e.preventDefault(); if (this.lost) return; this.lost = true; if (this.onLost) this.onLost(); };
    cv.addEventListener('webglcontextlost', this.lostFn, false);
    this.renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'default' });
    const r = this.renderer;
    if (T.ColorManagement) T.ColorManagement.legacyMode = false;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(35, 1.5, 0.1, 100);
    this.J = new Juggle(demo); this.BALL_R = 0.15; this.yaw = 0.15; this.w = 0; this.st = SPAR.stage.st;
    this.sp = new Springs({ kHip: [520, 0.7], kKnee: [420, 0.62], kAnk: [300, 0.6], sHip: [520, 0.7], sKnee: [420, 0.62], sAnk: [300, 0.6], hipsY: [240, 0.5], spX: [150, 0.55], spZ: [150, 0.55], hdX: [120, 0.5], hdZ: [120, 0.5], lSh: [95, 0.42], rSh: [95, 0.42], lEl: [110, 0.45], rEl: [110, 0.45], lShX: [95, 0.45], rShX: [95, 0.45], hair: [60, 0.3] });
    this.fanT = { value: 0 }; this.fanH = { value: 0.2 }; this.mood = new FanMood(); /* Publikum, siehe zuschauer.js */
    this.buildWorld(); this.rebuild();
    let drag = null;
    cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, yaw: this.yaw }; });
    this.pmFn = (e) => { if (drag) this.yaw = clamp(drag.yaw - (e.clientX - drag.x) * 0.008, -1.1, 1.3); };
    this.puFn = () => { drag = null; };
    window.addEventListener('pointermove', this.pmFn); window.addEventListener('pointerup', this.puFn);
  }
  /* Alles freigeben (Kabine und Gestalten beim Verlassen): schont den Grafikspeicher alter iPads */
  dispose() {
    this.cv.removeEventListener('webglcontextlost', this.lostFn, false);
    window.removeEventListener('pointermove', this.pmFn); window.removeEventListener('pointerup', this.puFn);
    const seen = new Set();
    this.scene.traverse((o) => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if (!seen.has(m)) { seen.add(m); if (m.map) m.map.dispose(); m.dispose(); } });
    if (this.scene.background && this.scene.background.dispose) this.scene.background.dispose();
    this.renderer.dispose();
    try { this.renderer.forceContextLoss(); } catch (e) { /* egal */ }
    this.lost = true;
  }
  mat(color, o) { return new this.T.MeshStandardMaterial(Object.assign({ color, roughness: 0.62, metalness: 0 }, o || {})); }
  add(parent, geo, material, pos, rot, scl) {
    const m = new this.T.Mesh(geo, material); m.castShadow = true; m.receiveShadow = true;
    if (pos) m.position.set(pos[0], pos[1], pos[2]); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); if (scl) m.scale.set(scl[0], scl[1], scl[2]);
    parent.add(m); return m;
  }
  grp(parent, pos) { const g = new this.T.Group(); if (pos) g.position.set(pos[0], pos[1], pos[2]); parent.add(g); return g; }
  tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new this.T.CanvasTexture(c); t.encoding = this.T.sRGBEncoding; return t; }
  buildWorld() {
    const T = this.T, scene = this.scene, add = this.add.bind(this), mat = this.mat.bind(this);
    scene.fog = new T.Fog('#e8b796', 14, 34);
    this.hemi = new T.HemisphereLight('#cfe0ff', '#8a6646', 0.85); scene.add(this.hemi);
    const sun = new T.DirectionalLight('#ffd7a3', 1.55); sun.position.set(4.5, 6, 3.5); sun.castShadow = true; this.sun = sun;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
    scene.add(sun);
    const rim = new T.DirectionalLight('#9ec0ff', 0.7); rim.position.set(-4, 3, -4); scene.add(rim);
    /* Aufhellung von vorn unten: ohne sie wird das Kinn im Flutlicht fast schwarz und sieht wie ein Bart aus */
    this.fill = new T.DirectionalLight('#ffffff', 0); this.fill.position.set(0.8, 0.2, 4); scene.add(this.fill);
    this.groundMat = mat('#ffffff', { roughness: 0.95 });
    const ground = new T.Mesh(new T.PlaneGeometry(60, 60), this.groundMat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const ring = new T.Mesh(new T.RingGeometry(2.6, 2.7, 64, 1, 0.4, 2.3), new T.MeshBasicMaterial({ color: '#f3ead8', transparent: true, opacity: 0.35 })); ring.rotation.x = -Math.PI / 2; ring.position.set(-0.5, 0.005, 0.6); scene.add(ring);
    this.ball = null; this.ballId = '';
  }
  /* Kulissen-Bau: alles außer Licht und Boden; wird beim Wechsel komplett ersetzt */
  disposeGroup(grp) {
    const seen = new Set();
    grp.traverse((o) => { if (o.userData.shared) return; if (o.isInstancedMesh) o.dispose(); if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if (!seen.has(m)) { seen.add(m); if (m.map) m.map.dispose(); m.dispose(); } });
  }
  buildProps(sc) {
    const T = this.T, mat = this.mat.bind(this), rnd = seeded(3 + sc);
    if (this.props) { this.scene.remove(this.props); this.disposeGroup(this.props); }
    if (this.fxObj) { this.scene.remove(this.fxObj); this.fxObj.geometry.dispose(); this.fxObj.material.dispose(); this.fxObj = null; }
    this.beams = [];
    const P = this.grp(this.scene); this.props = P;
    const add = (parent, geo, material, pos, rot, scl) => { const m = this.add(parent, geo, material, pos, rot, scl); if (sc >= 2) { m.castShadow = false; } return m; };
    const flat = (col, o) => mat(col, Object.assign({ flatShading: true }, o || {}));
    /* Blender-Modelle (js/models.js); solange sie noch nicht bereit sind, gilt der alte Bau und die Kulisse wird danach neu gebaut */
    const model = (k, parent, pos, ry, scl) => {
      const MM = window.KM_MODELS, o = MM && MM.get(k);
      if (!o) {
        if (MM && !MM.ready && !this.waitModels) { this.waitModels = true; window.addEventListener('km-models', () => { this.waitModels = false; if (!this.lost && this.props) this.buildProps(this.propScene); }, { once: true }); }
        return null;
      }
      o.position.set(pos[0], pos[1], pos[2]); o.rotation.y = ry || 0; if (scl) o.scale.setScalar(scl);
      if (k === 'tor') {   /* Netz: Flächen aus Blender, Maschen als Textur (klein und scharf) */
        if (!this.netMat) { const nt = this.tex(32, 32, (g, w, h) => { g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }); nt.wrapS = nt.wrapT = T.RepeatWrapping; this.netMat = new T.MeshStandardMaterial({ map: nt, transparent: true, alphaTest: 0.25, side: T.DoubleSide, roughness: 0.8 }); this.netMat.userData.keep = true; }
        o.traverse((m) => { if (m.isMesh && m.material.name === 'netz') { m.material = this.netMat; m.castShadow = false; } });
      }
      if (sc >= 2) o.traverse((m) => { if (m.isMesh) m.castShadow = false; });
      parent.add(o); return o;
    };
    const goal = () => {
      if (model('tor', P, [2.6, 0, -2.4], -0.35)) return;
      const G = this.grp(P, [2.6, 0, -2.4]); G.rotation.y = -0.35; const white = mat('#f4f2ea', { roughness: 0.4 });
      add(G, new T.CylinderGeometry(0.05, 0.05, 1.2, 10), white, [-1, 0.6, 0]); add(G, new T.CylinderGeometry(0.05, 0.05, 1.2, 10), white, [1, 0.6, 0]); add(G, new T.CylinderGeometry(0.05, 0.05, 2.1, 10), white, [0, 1.2, 0], [0, 0, Math.PI / 2]);
      const netTex = this.tex(32, 32, (g, w, h) => { g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.5; g.strokeRect(0, 0, w, h); }); netTex.wrapS = netTex.wrapT = T.RepeatWrapping; netTex.repeat.set(14, 8);
      const net = new T.Mesh(new T.PlaneGeometry(2, 1.2), new T.MeshStandardMaterial({ map: netTex, transparent: true, alphaTest: 0.2, side: T.DoubleSide })); net.position.set(0, 0.6, -0.55); net.rotation.x = -0.35; G.add(net);
    };
    const line = (x, z, lx, lz) => { const m = new T.Mesh(new T.PlaneGeometry(lx, lz), new T.MeshBasicMaterial({ color: '#f4f2ea', transparent: true, opacity: 0.7 })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.006, z); P.add(m); };
    /* Tribüne als Stufen, ausgerichtet auf die Mitte; die Plätze sammelt sie für die Zuschauer (zuschauer.js) */
    const sr = seeded(40 + sc), seats = [], stand = (parent, width, steps, stepH, stepD) => {
      const conc = flat('#5d6070'), dir = new T.Vector3(); parent.updateWorldMatrix(true, false); parent.getWorldDirection(dir); const yaw = Math.atan2(dir.x, dir.z);
      for (let k = 0; k < steps; k++) {
        const y = stepH * (k + 1), z = -k * stepD, w = typeof width === 'function' ? width(k) : width, n = Math.floor((w - 0.1) / 0.72);
        const b = new T.Mesh(new T.BoxGeometry(w, y, stepD), conc); b.position.set(0, y / 2, z); parent.add(b);
        for (let i = 0; i < n; i++) if (sr() < 0.92) seats.push([new T.Vector3((i - (n - 1) / 2) * 0.72 + (sr() - 0.5) * 0.16, y, z + 0.05).applyMatrix4(parent.matrixWorld), yaw, sr() < 0.8, false]);
      }
    };
    const mast = (x, z, hgt) => {
      const m = flat('#3a3d4a', { metalness: 0.5, roughness: 0.4 }); add(P, new T.CylinderGeometry(0.12, 0.18, hgt, 8), m, [x, hgt / 2, z]);
      const head = new T.Mesh(new T.BoxGeometry(1.6, 0.9, 0.2), new T.MeshStandardMaterial({ color: '#fffbe8', emissive: '#fff6d0', emissiveIntensity: 1.6 })); head.position.set(x, hgt + 0.3, z); head.lookAt(0, 0, 0); P.add(head);
      const beam = new T.Mesh(new T.ConeGeometry(2.4, hgt * 1.3, 24, 1, true), new T.MeshBasicMaterial({ color: '#fff3c8', transparent: true, opacity: 0.06, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }));
      beam.position.set(x * 0.55, hgt * 0.55, z * 0.55); beam.lookAt(x, hgt + 0.3, z); beam.rotateX(Math.PI / 2); P.add(beam);
    };
    const boards = (cols, z) => { for (let k = -7; k <= 7; k++) { const col = cols[(k + 7) % cols.length]; const t = this.tex(128, 32, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = luminance(col) > 0.6 ? '#1b1f33' : '#ffffff'; g.font = '900 20px "Big Shoulders Display", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('KICKMIND', w / 2, h / 2 + 1); }); const b = new T.Mesh(new T.BoxGeometry(1.98, 0.5, 0.08), new T.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.25 })); b.position.set(k * 2, 0.25, z); P.add(b); } };
    const bowl = (r0, segs, tiers, stepsPer, trim) => {
      for (let i = 0; i < segs; i++) {
        const a = -Math.PI * 0.92 + (i / (segs - 1)) * Math.PI * 0.84, seg = this.grp(P, [Math.cos(a) * r0, 0, Math.sin(a) * r0]);
        seg.lookAt(0, 0, 0);
        const width = 2 * r0 * Math.sin(Math.PI * 0.84 / (segs - 1) / 2) + 0.15;
        for (let t = 0; t < tiers; t++) { const tg = this.grp(seg, [0, t * 2.6, -t * 3.2]); stand(tg, (k) => 2 * (r0 + t * 3.2 + k * 0.75) * Math.sin(Math.PI * 0.84 / (segs - 1) / 2) + 0.15, stepsPer, 0.5, 0.75); }
        const roof = new T.Mesh(new T.BoxGeometry(width, 0.25, 3), flat(trim || '#2c2f3a', { metalness: trim ? 0.6 : 0.2, roughness: 0.4 })); roof.position.set(0, tiers * 2.6 + 1.8, -tiers * 3.2 - 0.5); seg.add(roof);
        for (let k = -1; k <= 1; k += 2) { const l = new T.Mesh(new T.BoxGeometry(0.35, 0.2, 0.1), new T.MeshBasicMaterial({ color: '#fff8dc' })); l.position.set(k * width * 0.25, tiers * 2.6 + 1.62, -tiers * 3.2 + 1.0); seg.add(l); }
      }
    };
    switch (sc) {
      case 1: { /* Waldrand */
        const wood = flat('#7a5636');
        for (let x = -12; x <= 12; x += 1.5) add(P, new T.BoxGeometry(0.1, 1.0, 0.1), wood, [x, 0.5, -4]);
        for (const y of [0.45, 0.92]) add(P, new T.BoxGeometry(24, 0.07, 0.05), wood, [0, y, -4]);
        const st = this.grp(P, [-4.5, 0, -6.2]); stand(st, 5, 3, 0.35, 0.7);
        const pine = flat('#2f5d3a'), pine2 = flat('#3d7046'), trunk = flat('#5b3d28');
        for (let i = 0; i < 34; i++) { const x = -16 + rnd() * 32, z = -8 - rnd() * 8, s = 0.9 + rnd() * 0.9; if (Math.abs(x + 4.5) < 3.2 && z > -9) continue; add(P, new T.CylinderGeometry(0.08 * s, 0.12 * s, 0.6 * s, 6), trunk, [x, 0.3 * s, z]); for (let k = 0; k < 3; k++) add(P, new T.ConeGeometry((0.9 - k * 0.22) * s, 1.1 * s, 7), i % 2 ? pine : pine2, [x, (0.9 + k * 0.6) * s, z]); }
        const hill = flat('#3f6b3f'); for (let i = 0; i < 5; i++) { const m = add(P, new T.SphereGeometry(6, 14, 8), hill, [-20 + i * 10, -2.5, -24 - (i % 2) * 3]); m.scale.set(1.4, 0.7, 1); }
        line(0, -3.3, 24, 0.06); goal();
        model('requisiten/Bank', P, [-1.6, 0, -3.55]); model('requisiten/Huetchen', P, [-2.6, 0, -1.2]); model('requisiten/Huetchen', P, [-3.3, 0, -0.4]); model('requisiten/Eckfahne', P, [-7.5, 0, -3.3]);
        break;
      }
      case 2: { /* Stadion */
        boards(['#1f6fd6', '#f1efe8', '#e63946', '#25975a'], -3.7);
        const tr = this.grp(P, [0, 0, -5]); stand(tr, 34, 8, 0.45, 0.8);
        add(P, new T.BoxGeometry(36, 0.18, 4.5), flat('#2c2f3a'), [0, 4.9, -9.6]);
        for (let x = -15; x <= 15; x += 6) add(P, new T.CylinderGeometry(0.08, 0.08, 4.9, 6), flat('#3a3d4a'), [x, 2.45, -11.5]);
        mast(-10, -10, 9); mast(10, -10, 9);
        line(0, -3.1, 30, 0.07); line(-0.5, 0.6, 0.07, 9); goal();
        model('requisiten/Bank', P, [-4.2, 0, -3.35]); model('requisiten/Eckfahne', P, [-7.5, 0, -3.1]); model('requisiten/Eckfahne', P, [7.5, 0, -3.1]);
        break;
      }
      case 3: bowl(9, 13, 2, 4); boards(['#7a4fd4', '#ff8a4f', '#f1efe8'], -3.7); line(0, -3.1, 30, 0.07); goal(); model('requisiten/Eckfahne', P, [-7.5, 0, -3.1]); model('requisiten/Eckfahne', P, [7.5, 0, -3.1]); model('requisiten/Bank', P, [-4.2, 0, -3.35]); break;
      case 4: {
        bowl(9.5, 13, 3, 3, '#d4a63a'); boards(['#e8b931', '#1b1f33', '#e63946'], -3.7);
        const scr = this.tex(256, 96, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2b2050'); gr.addColorStop(1, '#4b2f1a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd98a'; g.font = '900 64px "Big Shoulders Display", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FINALE', w / 2, h / 2 + 4); });
        const screen = new T.Mesh(new T.PlaneGeometry(5, 1.9), new T.MeshBasicMaterial({ map: scr })); screen.position.set(0, 7.2, -16); P.add(screen);
        add(P, new T.BoxGeometry(5.3, 2.2, 0.2), flat('#0d0b18'), [0, 7.2, -16.12]);
        for (let k = 0; k < 3; k++) { const b = new T.Mesh(new T.ConeGeometry(1.6, 16, 20, 1, true), new T.MeshBasicMaterial({ color: '#ffe6a0', transparent: true, opacity: 0.07, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); b.geometry.translate(0, -8, 0); b.position.set(-6 + k * 6, 12, -12); P.add(b); this.beams.push({ m: b, ph: k * 2.1 }); }
        line(0, -3.1, 30, 0.07); goal(); model('requisiten/Eckfahne', P, [-7.5, 0, -3.1]); model('requisiten/Eckfahne', P, [7.5, 0, -3.1]); break;
      }
      default: {
        const fenceTex = this.tex(64, 64, (g, w, h) => { g.strokeStyle = 'rgba(210,216,228,0.9)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); });
        fenceTex.wrapS = fenceTex.wrapT = T.RepeatWrapping; fenceTex.repeat.set(60, 9);
        const fence = new T.Mesh(new T.PlaneGeometry(24, 2.6), new T.MeshStandardMaterial({ map: fenceTex, transparent: true, alphaTest: 0.3, side: T.DoubleSide, roughness: 0.5, metalness: 0.3 })); fence.position.set(0, 1.3, -4.2); P.add(fence);
        const postMat = mat('#7c8496', { metalness: 0.4, roughness: 0.4 });
        for (let x = -12; x <= 12; x += 2) add(P, new T.CylinderGeometry(0.04, 0.04, 2.7, 8), postMat, [x, 1.35, -4.2]);
        add(P, new T.CylinderGeometry(0.035, 0.035, 24, 8), postMat, [0, 2.62, -4.2], [0, 0, Math.PI / 2]);
        goal();
        const leaf = [mat('#4f8a4a', { flatShading: true }), mat('#3f7a45', { flatShading: true }), mat('#6a9c4c', { flatShading: true })], trunk = mat('#6b4a32', { flatShading: true });
        for (let i = 0; i < 14; i++) { const x = -13 + i * 2 + (rnd() - 0.5) * 1.2, z = -6.5 - rnd() * 3, s = 0.8 + rnd() * 0.6, r1 = rnd(), r2 = rnd(); if (model(i % 2 ? 'baum_b' : 'baum_a', P, [x, 0, z], r1 * 6.3, s * 1.05)) continue; add(P, new T.CylinderGeometry(0.1 * s, 0.14 * s, 0.9 * s, 6), trunk, [x, 0.45 * s, z]); add(P, new T.IcosahedronGeometry(0.85 * s, 0), leaf[i % 3], [x, 1.35 * s, z], [r1 * 3, r2 * 3, 0]); }
        const houseCols = ['#c97b5a', '#d9a36b', '#9aa3b8', '#b86a6a'];
        for (let i = 0; i < 7; i++) { const hgt = 2.2 + rnd() * 1.4, x = -16 + i * 5.2; add(P, new T.BoxGeometry(3, hgt, 3), mat(houseCols[i % 4], { flatShading: true }), [x, hgt / 2, -19]); add(P, new T.ConeGeometry(2.3, 1.3, 4), mat('#6d5560', { flatShading: true }), [x, hgt + 0.65, -19], [0, Math.PI / 4, 0]); }
        model('requisiten/Huetchen', P, [-2.7, 0, -1.3]); model('requisiten/Huetchen', P, [-3.4, 0, -0.5]); model('requisiten/Huetchen', P, [3.6, 0, -0.6]);
        const rock = mat('#8d8a86', { flatShading: true });
        for (let i = 0; i < 18; i++) add(P, new T.DodecahedronGeometry(0.03 + rnd() * 0.06, 0), rock, [rnd() * 8 - 4, 0.02, rnd() * 5.5 - 3], [rnd() * 3, rnd() * 3, 0]);
      }
    }
    this.fanCol = seats.length ? this.figFn().jersey : null;
    this.umriss = !seats.length ? [] : fanCrowd({ parent: P, time: this.fanT, hype: this.fanH, mood: this.mood, col: this.fanCol, gast: '#8a8fa8', rim: '#9ec0ff', glimm: sc >= 2 ? 0.16 : 0, nah: 30, mitte: 120, fern: FAN_FERN, rang: (p) => Math.hypot(p.x * 1.5, p.z - 4) + p.y * 0.5 }, seats, sr);
    for (const u of this.umriss) u.visible = this.st < 3;
    this.buildFx(STAGES.find((x) => x.scene === sc).fx);
  }
  /* Teilchen: Blätter, Regen, Konfetti */
  buildFx(fx) {
    const T = this.T; this.fx = fx; if (fx === 'none' || fx === 'flood') return;
    const n = fx === 'rain' ? 700 : fx === 'leaves' ? 40 : 260, pos = new Float32Array(n * (fx === 'rain' ? 6 : 3)), col = new Float32Array(n * 3), vel = [];
    const cols = ['#ffd23f', '#e63946', '#1f6fd6', '#f1efe8', '#3fd16a', '#ff8ad8'].map((c) => new T.Color(c)), leaf = ['#c96b2c', '#d9a441', '#8a5a2b', '#6f8a3a'].map((c) => new T.Color(c));
    for (let i = 0; i < n; i++) {
      const x = rand(-6, 6), y = rand(0, 7), z = rand(-5, 3);
      if (fx === 'rain') { pos.set([x, y, z, x - 0.02, y - 0.25, z], i * 6); vel.push(rand(9, 12)); }
      else { pos.set([x, y, z], i * 3); vel.push(fx === 'leaves' ? rand(0.4, 0.8) : rand(0.6, 1.2)); const c = (fx === 'leaves' ? leaf : cols)[i % (fx === 'leaves' ? 4 : 6)]; col.set([c.r, c.g, c.b], i * 3); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    if (fx === 'rain') this.fxObj = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#c8d8ff', transparent: true, opacity: 0.35 }));
    else { g.setAttribute('color', new T.BufferAttribute(col, 3)); this.fxObj = new T.Points(g, new T.PointsMaterial({ size: fx === 'leaves' ? 0.09 : 0.06, vertexColors: true })); }
    this.fxObj.frustumCulled = false; this.fxVel = vel; this.scene.add(this.fxObj);
  }
  stepFx(dt, t) {
    /* Publikum geht mit der Stimmung mit */
    this.hype = Math.max(0, (this.hype || 0) - dt * 0.5);
    const H = 0.2 + Math.min(1.5, this.hype);
    this.fanT.value += dt; this.fanH.value = Math.min(1.1, H); this.mood.step(dt);
    for (const b of this.beams || []) { b.m.rotation.z = Math.sin(t * 0.5 + b.ph) * 0.45; b.m.rotation.x = 0.35 + Math.cos(t * 0.4 + b.ph) * 0.2; }
    const o = this.fxObj; if (!o) return;
    const p = o.geometry.attributes.position, a = p.array, fx = this.fx, wind = fx === 'leaves' ? 0.7 + Math.sin(t * 0.9) * 0.6 : 0, boost = this.boost > 0 ? 1.6 : 1;
    if (this.boost > 0) this.boost -= dt;
    if (fx === 'rain') { for (let i = 0; i < this.fxVel.length; i++) { const k = i * 6, d = this.fxVel[i] * dt; a[k + 1] -= d; a[k + 4] -= d; if (a[k + 4] < 0) { const x = rand(-6, 6), z = rand(-5, 3), y = rand(6, 8); a.set([x, y, z, x - 0.02, y - 0.25, z], k); } } }
    else for (let i = 0; i < this.fxVel.length; i++) { const k = i * 3; a[k + 1] -= this.fxVel[i] * dt * boost; a[k] += (wind + Math.sin(t * 2 + i) * 0.2) * dt; if (a[k + 1] < 0 || a[k] > 7) { a[k] = rand(-6, 6); a[k + 1] = rand(5, 8); a[k + 2] = rand(-5, 3); } }
    p.needsUpdate = true;
  }
  burst(n) { this.boost = Math.max(this.boost || 0, n); }
  /* Lichtstimmung der Kulisse */
  setVenue(i) {
    const T = this.T, V = STAGES[i].three, scene = this.scene;
    if (this.venue === i) return; this.venue = i;
    if (scene.background) scene.background.dispose();
    scene.background = this.tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); [0, 0.45, 0.72, 1].forEach((o, k) => gr.addColorStop(o, V.sky[k])); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    scene.fog.color.set(V.fog); scene.fog.near = V.near; scene.fog.far = V.far;
    this.hemi.color.set(V.hemi[0]); this.hemi.groundColor.set(V.hemi[1]); this.hemi.intensity = V.hemi[2];
    this.sun.color.set(V.sun[0]); this.sun.intensity = V.sun[1]; this.fill.intensity = STAGES[i].scene >= 2 ? 0.55 : 0.2; this.renderer.toneMappingExposure = V.exp;
    const rnd = seeded(3 + i);
    const old = this.groundMat.map;
    const gt = this.tex(256, 256, (g, w, h) => { g.fillStyle = V.ground; g.fillRect(0, 0, w, h); if (STAGES[i].scene >= 2) { g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, 0, w, h / 2); } for (let k = 0; k < 2600; k++) { g.fillStyle = rnd() < 0.5 ? V.speck[0] : V.speck[1]; const s = rnd() * 2.2 + 0.6; g.fillRect(rnd() * w, rnd() * h, s, s); } });
    gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(10, 10);
    this.groundMat.map = gt; this.groundMat.needsUpdate = true; if (old) old.dispose();
    if (this.propScene !== STAGES[i].scene) { this.propScene = STAGES[i].scene; this.buildProps(this.propScene); }
  }
  /* Ball aus der Kabine: Grundfarbe, Flecken, Leuchten */
  makeBall(B) {
    const T = this.T;
    if (this.ball) { this.scene.remove(this.ball); this.ball.geometry.dispose(); this.ball.material.dispose(); }
    const g = new T.IcosahedronGeometry(this.BALL_R, 1), pos = g.attributes.position, colors = [];
    const ico = new T.IcosahedronGeometry(1, 0), verts = [];
    for (let i = 0; i < ico.attributes.position.count; i++) { const v = new T.Vector3().fromBufferAttribute(ico.attributes.position, i).normalize(); if (!verts.some((q) => q.distanceTo(v) < 0.01)) verts.push(v); }
    ico.dispose();
    const base = new T.Color(B.base), patch = new T.Color(B.patch), multi = (B.multi || []).map((c) => new T.Color(c));
    for (let i = 0; i < pos.count; i += 3) {
      const c = new T.Vector3(); for (let k = 0; k < 3; k++) c.add(new T.Vector3().fromBufferAttribute(pos, i + k)); c.normalize();
      const vi = verts.findIndex((v) => v.dot(c) > 0.93);
      const col = vi < 0 ? base : multi.length ? multi[vi % multi.length] : patch;
      for (let k = 0; k < 3; k++) colors.push(col.r, col.g, col.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3)); g.computeVertexNormals();
    const m = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45 });
    if (B.glow) { m.emissive = new T.Color(B.glow); m.emissiveIntensity = 0.45; }
    this.ball = this.add(this.scene, g, m); this.ballId = B.id;
  }
  /* Trikot-Muster als Textur auf dem Oberkörper */
  kitTex(F) {
    const K = F.kit, base = F.jersey, c2 = K.c2 || (luminance(base) > 0.6 ? '#1b1f33' : '#ffffff');
    return this.tex(128, 128, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = c2;
      switch (K.pattern) {
        case 'stripes': for (let x = 0; x < w; x += 22) g.fillRect(x, 0, 9, h); break;
        case 'hoops': for (let y = 6; y < h; y += 22) g.fillRect(0, y, w, 9); break;
        case 'sash': for (let k = 0; k < 2; k++) { const o = k * 64; g.beginPath(); g.moveTo(o, 18); g.lineTo(o + 18, 18); g.lineTo(o + 64, 116); g.lineTo(o + 46, 116); g.closePath(); g.fill(); } break;
        case 'half': g.fillRect(0, 0, w / 4, h); g.fillRect(w / 2, 0, w / 4, h); break;
        case 'fade': { const gr = g.createLinearGradient(0, 14, 0, h - 10); gr.addColorStop(0, base); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, w, h); break; }
        case 'stars': { g.fillStyle = '#1b1f33'; g.fillRect(0, 0, w, h); const r = seeded(9); g.fillStyle = base; for (let k = 0; k < 46; k++) { const s = 1 + r() * 2.5; g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 6); g.fillRect(-s, -s / 3, s * 2, s * 0.66); g.fillRect(-s / 3, -s, s * 0.66, s * 2); g.restore(); } break; }
        case 'blitz': g.strokeStyle = c2; g.lineWidth = 9; g.lineJoin = 'miter'; g.beginPath(); for (let k = -1; k < 10; k++) g.lineTo(k * 16, k % 2 ? 44 : 70); g.stroke(); g.lineWidth = 3; g.beginPath(); for (let k = -1; k < 10; k++) g.lineTo(k * 16, k % 2 ? 60 : 86); g.stroke(); break;
        case 'karo': for (let a = 0; a < 8; a++) for (let b = a % 2; b < 8; b += 2) g.fillRect(a * 16, b * 16, 16, 16); break;
        case 'gold': for (const y of [18, 30, 98, 110]) g.fillRect(0, y, w, 4); g.fillRect(0, 60, w, 7); break;
      }
    });
  }
  /* hair(...): Frisuren stehen in haare.js */
  rebuild() {
    const T = this.T, add = this.add.bind(this), mat = this.mat.bind(this), F = this.figFn(), fem = F.gender === 'f';
    if (this.fanCol && F.jersey !== this.fanCol) this.buildProps(this.propScene); /* Fans tragen deine Trikotfarbe */
    if (this.ch) {
      this.scene.remove(this.ch.root);
      const seen = new Set();
      this.ch.root.traverse((o) => { if (o.geometry && !seen.has(o.geometry) && !o.userData.shared) { seen.add(o.geometry); o.geometry.dispose(); } if (o.material && !seen.has(o.material)) { seen.add(o.material); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    }
    if (this.ballId !== F.ball.id) this.makeBall(F.ball);
    const skinM = mat(F.skin), jerM = mat(F.jersey), hairM = mat(F.hairCol, { roughness: 0.75 }), shortsM = mat(F.shorts);
    const torsoM = F.kit.pattern === 'plain' ? jerM : mat('#ffffff', { map: this.kitTex(F) });
    const SH = F.shoe, bootM = mat(SH.c, { roughness: SH.shine ? 0.22 : 0.35, metalness: SH.shine ? 0.55 : 0 });
    if (SH.glow) { bootM.emissive = new T.Color(SH.glow); bootM.emissiveIntensity = 0.35; }
    const stripeM = SH.a ? mat(SH.a) : jerM, inkM = mat('#17131f', { roughness: 0.25 }), tieM = mat(F.jersey);
    const root = this.grp(this.scene); root.rotation.y = 0.35;
    /* Körperteile aus Blender (js/models.js, Figur-Segmente in Gelenk-Koordinaten). Fehlen sie noch, gilt der alte Bau
       und die Figur wird neu gebaut, sobald die Modelle bereit sind. */
    const KM = window.KM_MODELS, FG = KM && KM.ready ? KM.tpl.figur : null;
    if (!FG && KM && !KM.ready && !this.waitFig) { this.waitFig = true; window.addEventListener('km-models', () => { this.waitFig = false; if (!this.lost && this.ch) { this.rebuild(); } }, { once: true }); }
    const trimM = mat(luminance(F.jersey) > 0.7 ? '#1f6fd6' : '#ffffff'), soleM = mat('#26232e', { roughness: 0.8 }), sockMt = mat(F.jersey);
    const seg = (name, parent, map, mirror, scl) => {
      const src = FG.getObjectByName(name); if (!src) return null;
      const o = src.clone(true); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set((mirror ? -1 : 1) * (scl ? scl[0] : 1), 1, 1);
      o.traverse((m) => { if (m.isMesh) { m.material = map[m.material.name] || skinM; m.castShadow = true; m.receiveShadow = true; m.userData.km = true; } });
      parent.add(o); return o;
    };
    const J = {};
    J.hips = this.grp(root, [0, 0.8, 0]);
    if (FG) seg('seg_pelvis', J.hips, { shorts: shortsM, trim: shortsM }, false, fem ? [1.06] : null);
    else add(J.hips, new T.SphereGeometry(0.17, 18, 12), shortsM, [0, 0.02, 0], null, [fem ? 1.12 : 1.05, 0.62, 0.78]);
    // slim, tapered limbs with round joints
    const leg = (side) => {
      const hip = this.grp(J.hips, [side * 0.095, -0.02, 0]);
      if (FG) {
        seg('seg_thigh', hip, { shorts: shortsM, trim: trimM, skin: skinM }, side < 0);
        const knee = this.grp(hip, [0, -0.37, 0]); seg('seg_shin', knee, { skin: skinM, sock: sockMt, trim: trimM }, side < 0);
        const ank = this.grp(knee, [0, -0.36, 0]); seg('seg_boot', ank, { boot: bootM, sole: soleM, stripe: stripeM }, side < 0);
        return { hip, knee, ank };
      }
      add(hip, new T.CylinderGeometry(0.088, 0.08, 0.2, 16), shortsM, [0, -0.08, 0]);
      add(hip, new T.CylinderGeometry(0.06, 0.047, 0.3, 14), skinM, [0, -0.21, 0]);
      const knee = this.grp(hip, [0, -0.37, 0]);
      add(knee, new T.SphereGeometry(0.048, 14, 10), skinM);
      add(knee, new T.CylinderGeometry(0.047, 0.05, 0.1, 14), skinM, [0, -0.06, 0]);
      add(knee, new T.CylinderGeometry(0.052, 0.034, 0.24, 14), sockM(F.jersey), [0, -0.23, 0]);
      const ank = this.grp(knee, [0, -0.36, 0]);
      add(ank, new T.CapsuleGeometry(0.046, 0.12, 6, 10), bootM, [0, -0.015, 0.045], [Math.PI / 2, 0, 0], [1, 1, 0.75]);
      add(ank, new T.BoxGeometry(0.012, 0.03, 0.09), stripeM, [side * 0.046, -0.005, 0.04]);
      return { hip, knee, ank };
    };
    function sockM(col) { return mat(col); }
    const Lg = leg(1), Rg = leg(-1);
    J.spine = this.grp(J.hips, [0, 0.06, 0]);
    if (FG) seg('seg_torso', J.spine, { jersey: torsoM, trim: trimM, skin: skinM }, false, fem ? [0.9] : null);
    else add(J.spine, new T.CapsuleGeometry(0.16, 0.24, 8, 18), torsoM, [0, 0.25, 0], null, [fem ? 0.98 : 1.1, 1, 0.72]);
    if (!FG) add(J.spine, new T.TorusGeometry(0.06, 0.015, 8, 20), mat(luminance(F.jersey) > 0.7 ? '#1f6fd6' : '#ffffff'), [0, 0.45, 0.02], [Math.PI / 2 - 0.25, 0, 0]);
    const numTex = this.tex(128, 128, (g, w, h) => { g.font = '900 96px "Big Shoulders Display", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = luminance(F.jersey) > 0.62 ? '#1b1f33' : '#ffffff'; g.fillText(String(F.number), w / 2, h / 2 + 6); });
    const num = new T.Mesh(new T.PlaneGeometry(0.15, 0.15), new T.MeshStandardMaterial({ map: numTex, transparent: true, roughness: 0.6 })); num.position.set(0, 0.25, FG ? 0.131 : 0.118); J.spine.add(num);
    if (!FG) add(J.spine, new T.CylinderGeometry(0.045, 0.052, 0.12, 10), skinM, [0, 0.5, 0]);
    const arm = (side) => {
      const sh = this.grp(J.spine, [side * (fem ? 0.19 : 0.205), 0.39, 0]);
      if (FG) {
        seg('seg_uarm', sh, { jersey: jerM, trim: trimM, skin: skinM }, side < 0);
        const el = this.grp(sh, [0, -0.27, 0]); seg('seg_farm', el, { skin: skinM }, side < 0);
        return { sh, el };
      }
      add(sh, new T.SphereGeometry(0.065, 14, 10), jerM);
      add(sh, new T.CylinderGeometry(0.064, 0.052, 0.13, 14), jerM, [0, -0.06, 0]);
      add(sh, new T.CylinderGeometry(0.045, 0.038, 0.22, 12), skinM, [0, -0.16, 0]);
      const el = this.grp(sh, [0, -0.27, 0]);
      add(el, new T.SphereGeometry(0.039, 10, 8), skinM);
      add(el, new T.CylinderGeometry(0.038, 0.03, 0.21, 12), skinM, [0, -0.105, 0]);
      add(el, new T.SphereGeometry(0.04, 12, 10), skinM, [0, -0.235, 0.005], null, [0.85, 1.15, 0.7]);
      return { sh, el };
    };
    const La = arm(1), Ra = arm(-1);
    const r = 0.25;
    J.head = this.grp(J.spine, [0, 0.54, 0]);
    const head = this.grp(J.head, [0, 0.23, 0]);
    if (FG && FG.getObjectByName('seg_head')) seg('seg_head', head, { skin: skinM, skinShade: mat(new T.Color(F.skin).multiplyScalar(0.78)) });
    else {
      add(head, new T.SphereGeometry(r, 32, 24), skinM, null, null, [1.02, 1, 1]);
      for (const s of [-1, 1]) add(head, new T.SphereGeometry(0.05, 12, 10), skinM, [s * r, -0.01, -0.01], null, [0.6, 1, 1]);
      add(head, new T.SphereGeometry(0.03, 12, 10), skinM, [0, -0.03, r * 0.99]);
    }
    const face = { eyes: [], brows: [] };
    for (const s of [-1, 1]) {
      const e = this.grp(head, [s * 0.09, 0.035, r * 0.9]);
      add(e, new T.SphereGeometry(0.041, 16, 12), inkM, null, null, [0.85, 1.15, 0.5]);
      add(e, new T.SphereGeometry(0.012, 8, 8), new T.MeshBasicMaterial({ color: '#ffffff' }), [-0.011, 0.018, 0.02]);
      face.eyes.push(e);
      face.brows.push(add(head, new T.CapsuleGeometry(0.011, 0.055, 4, 6), mat(F.hairCol), [s * 0.092, 0.115, r * 0.92], [0, 0, Math.PI / 2 + s * 0.15]));
      if (fem) for (let k = 0; k < 2; k++) add(head, new T.BoxGeometry(0.032, 0.008, 0.01), inkM, [s * (0.128 + k * 0.006), 0.072 - k * 0.02, r * 0.86], [0, -s * 0.5, s * (0.5 - k * 0.35)]);
      add(head, new T.SphereGeometry(0.042, 12, 8), new T.MeshStandardMaterial({ color: '#ff7b8c', transparent: true, opacity: 0.4 }), [s * 0.152, -0.055, r * 0.83], null, [1, 0.6, 0.3]);
    }
    face.smile = add(head, new T.TorusGeometry(0.042, 0.01, 6, 16, Math.PI), inkM, [0, -0.08, r * 0.95], [0.2, 0, Math.PI]);
    face.open = add(head, new T.SphereGeometry(0.05, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#7a1f2b'), [0, -0.07, r * 0.93], [0.25, 0, 0], [1.1, 0.9, 0.5]);
    face.o = add(head, new T.TorusGeometry(0.02, 0.01, 8, 14), inkM, [0, -0.095, r * 0.95], [0.2, 0, 0]);
    const hair = this.hair(F.hair, head, hairM, tieM, r, F);
    /* Zubehör aus der Kabine */
    const A = F.acc;
    if (A.kind === 'band') add(head, new T.TorusGeometry(r * 1.0, 0.026, 8, 36), mat(A.c), [0, r * 0.3, 0], [Math.PI / 2 - 0.12, 0, 0]);
    if (A.kind === 'wrist') for (const a of [La, Ra]) add(a.el, new T.CylinderGeometry(0.037, 0.037, 0.055, 14), mat(A.c), [0, -0.19, 0]);
    if (A.kind === 'captain') add(La.sh, new T.CylinderGeometry(0.069, 0.066, 0.05, 16), mat(A.c, { roughness: 0.5 }), [0, -0.09, 0]);
    if (A.kind === 'medal') {
      const fz = FG ? 0.142 : 0.128, red = mat('#e63946');
      for (const d of [-1, 1]) add(J.spine, new T.BoxGeometry(0.02, 0.25, 0.008), red, [d * 0.046, 0.262, fz - 0.012], [-0.12, 0, -d * 0.37]);
      add(J.spine, new T.CylinderGeometry(0.043, 0.043, 0.016, 24), mat(A.c, { metalness: 0.55, roughness: 0.3 }), [0, 0.125, fz + 0.006], [Math.PI / 2, 0, 0]);
    }
    // outline (inverted hull) for a crisp, game-like read
    const hull = new T.MeshBasicMaterial({ color: '#1a1424', side: T.BackSide }), list = [];
    root.traverse((o) => { if (o.isMesh && !o.material.transparent && o.material !== inkM && o.material.type !== 'MeshBasicMaterial' && !o.userData.noHull) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius > 0.035) list.push(o); } });
    for (const o of list) {
      if (o.userData.km) {
        const g0 = o.geometry; let hg = g0.userData.hull;
        if (!hg) { hg = g0.clone(); const ps = hg.attributes.position, ns = hg.attributes.normal; for (let i = 0; i < ps.count; i++) ps.setXYZ(i, ps.getX(i) + ns.getX(i) * 0.0095, ps.getY(i) + ns.getY(i) * 0.0095, ps.getZ(i) + ns.getZ(i) * 0.0095); g0.userData.hull = hg; }
        const hl = new T.Mesh(hg, hull); hl.userData.shared = true; o.add(hl); continue;
      }
      const p = o.geometry.parameters || {}; const rad = p.radiusTop ? Math.max(p.radiusTop, p.radiusBottom) : p.radius || o.geometry.boundingSphere.radius;
      const kx = 1 + 0.011 / rad, ky = p.height ? 1 + 0.004 / (p.height / 2) : p.length ? 1 + 0.011 / (p.length / 2 + rad) : kx;
      const hl = new T.Mesh(o.geometry, hull); hl.scale.set(kx, ky, kx); o.add(hl);
    }
    const mark = (parent, p) => { const o = new T.Object3D(); o.position.set(p[0], p[1], p[2]); parent.add(o); return o; };
    const M = { foot: mark(Lg.ank, [0, 0.045, 0.09]), thigh: mark(Lg.hip, [0, -0.2, 0.06]), knee: mark(Lg.knee, [0, 0.01, 0.05]), foot2: mark(Rg.ank, [0, 0.045, 0.09]), thigh2: mark(Rg.hip, [0, -0.2, 0.06]), knee2: mark(Rg.knee, [0, 0.01, 0.05]), shoulder: mark(La.sh, [0, 0.065, 0]), head: mark(head, [0, hair.top, 0]) };
    this.ch = { root, J, Lg, Rg, La, Ra, head, face, hair, M, contacts: {} };
    this.extra = null;
    for (const p of PARTS) {
      this.sp.snap(this.target(Object.assign(zeroW(), { [p]: 1 }), 0, null, true)); this.applyPose(0);
      root.updateMatrixWorld(true);
      this.ch.contacts[p] = M[p].getWorldPosition(new T.Vector3()).add(new T.Vector3(0, this.BALL_R + 0.005, 0));
    }
    /* Nackenstopp: Ball liegt hinten zwischen den Schultern */
    const neck = mark(J.spine, [0, 0.47, -0.17]);
    this.sp.snap(Object.assign(this.target(zeroW(), 0, null, true), NECK_POSE)); this.applyPose(0); root.updateMatrixWorld(true);
    this.ch.contacts.neck = neck.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, this.BALL_R * 0.7, 0));
    this.sp.snap(this.target(zeroW(), 0, null, true)); this.setFace('focus');
  }
  target(w, sad, ball, raw) {
    const t = this.J.t, act1 = w.foot + w.thigh + w.knee, act2 = w.foot2 + w.thigh2 + w.knee2, act = act1 + act2, st = 1 - Math.min(1, act2);
    let look = 0; if (ball) look = clamp((ball.y - 1.6) / 0.8, -0.5, 1) * 0.3;
    const o = {
      kHip: -(w.foot * 0.62 + w.thigh * 1.45 + w.knee * 1.72) - 0.12 * act2, kKnee: w.foot * 0.35 + w.thigh * 1.45 + w.knee * 1.9 + 0.2 * act2 + 0.05, kAnk: -w.foot * 0.45 + w.knee * 0.3 - 0.08 * act2,
      sHip: -(w.foot2 * 0.62 + w.thigh2 * 1.45 + w.knee2 * 1.72) - 0.12 * act1 - 0.08 * st - sad * 0.05, sKnee: w.foot2 * 0.35 + w.thigh2 * 1.45 + w.knee2 * 1.9 + 0.2 * act1 + 0.05 + 0.09 * st + sad * 0.1, sAnk: 0, hipsY: -0.014 * act - sad * 0.03 - 0.006,
      spX: -0.14 * w.head + 0.12 * (w.thigh + w.knee + w.thigh2 + w.knee2) + sad * 0.4 + Math.sin(t * 1.7) * 0.015, spZ: 0.24 * w.shoulder,
      hdX: -0.5 * w.head + 0.15 * act + sad * 0.45 - look * (1 - sad), hdZ: -0.3 * w.shoulder,
      lSh: 0.3 + (1 - sad) * (0.3 * act + 0.5 * (w.head + w.shoulder)) + 0.25 * w.shoulder - sad * 0.2 + Math.sin(t * 2.3) * 0.04,
      rSh: -(0.3 + (1 - sad) * (0.3 * act + 0.5 * w.head)) + 0.06 + Math.cos(t * 2.1) * 0.04,
      lEl: -0.35 - 0.3 * act1, rEl: -0.4 - 0.25 * w.head - 0.3 * act2, lShX: -0.15, rShX: -0.15, hair: Math.sin(t * 6) * 0.12
    };
    /* Standbein: Sohle bleibt flach (applyPose). Angehoben: Fußhaltung wie beim ersten Bein */
    o.sAnk = (1 - st) * (o.sHip + o.sKnee) - w.foot2 * 0.45 + w.knee2 * 0.3;
    return raw ? o : this.overlay(o);
  }
  /* Trick- und Jubel-Posen; liefert zusätzlich Drehung und Versatz der ganzen Figur */
  overlay(o) {
    const J = this.J, mix = (k, p) => { for (const key in p) o[key] = lerp(o[key], p[key], k); };
    this.extra = { yaw: 0, z: 0, y: 0 };
    if (J.mode === 'juggle' && J.arc && J.arc.trick) {
      const s = J.s(), tr = J.arc.trick;
      if (tr === 'around') { const e = env(s, 0.05, 0.75), ph = smooth(0.1, 0.7, s) * Math.PI * 2; o.kHip += e * (-0.5 - Math.sin(ph) * 0.45); o.kKnee += e * (0.4 + Math.cos(ph) * 0.5); o.lSh += e * 0.5; o.rSh -= e * 0.5; }
      else if (tr === 'rainbow') { const e = env(s, 0, 0.35); mix(e, { kHip: 0.45, kKnee: 1.9, spX: 0.2 }); o.hdX -= smooth(0.25, 0.6, s) * 0.5; }
      else if (tr === 'neck') { const e = env(s, 0.25, 0.85); mix(e, NECK_POSE); }
      else if (tr === 'spin') { const e = env(s, 0.15, 0.85); mix(e, { lSh: 1.1, rSh: -1.1, kHip: -0.3, kKnee: 0.4 }); this.extra.yaw = smooth(0.2, 0.8, s) * Math.PI * 2; }
    }
    if (J.mode === 'cheer' && J.cel) {
      const c = J.cel.t, k = celK(c, J.cel.dur);
      switch (J.cel.kind) {
        case 'fist': mix(k, { lSh: 2.75 + Math.sin(c * 11) * 0.12, lEl: -0.25, rSh: -0.5, rEl: -0.9, hdX: -0.25, kHip: -0.35, kKnee: 0.5 }); this.extra.y = k * 0.07 * Math.abs(Math.sin(c * 5.5)); break;
        case 'plane': mix(k, { lSh: 1.55, rSh: -1.55, lEl: 0, rEl: 0, spZ: Math.sin(c * 2.6) * 0.3, spX: 0.25, kHip: -0.5, kKnee: 0.3 }); this.extra.yaw = k * Math.sin(c * 1.3) * 0.45; break;
        case 'bow': { const b = smooth(0.3, 0.8, c) * (1 - smooth(1.6, 2.1, c)); mix(k, { spX: 0.95 * b, hdX: 0.35 * b, rSh: -0.35, rEl: -1.5 * b - 0.2, lSh: 0.55 + 0.3 * b, kHip: 0, kKnee: 0.05 }); break; }
        case 'cup': { const u = Math.abs(Math.sin(c * 4)); mix(k, { lShX: -2.55 - 0.4 * u, rShX: -2.55 - 0.4 * u, lSh: 0.22, rSh: -0.22, lEl: -0.9 + 0.7 * u, rEl: -0.9 + 0.7 * u, hdX: -0.3, kHip: -0.2 * (1 - u), kKnee: 0.35 * (1 - u) }); this.extra.y = k * 0.06 * u; break; }
        case 'heart': mix(k, { lShX: -2.65, rShX: -2.65, lSh: 0.32, rSh: -0.32, lEl: -1.25, rEl: -1.25, hdX: -0.2, kHip: -0.1 }); this.extra.y = k * 0.03 * Math.abs(Math.sin(c * 3)); break;
        case 'dance': { const sw = Math.sin(c * 8); mix(k, { lSh: 1.2 + sw * 0.9, rSh: -1.2 + sw * 0.9, lEl: -0.8, rEl: -0.8, spZ: Math.sin(c * 4) * 0.18, kHip: -0.35 - 0.3 * Math.sin(c * 4), kKnee: 0.5, hdZ: Math.sin(c * 4) * 0.2 }); this.extra.y = k * 0.025 * Math.abs(sw); this.extra.yaw = k * Math.sin(c * 2) * 0.5; break; }
        case 'slide': mix(k, { hipsY: -0.37, kHip: -1.45, kKnee: 1.5, kAnk: 0, sHip: 0.35, sKnee: 1.75, spX: -0.25, hdX: -0.35, lSh: 2.2, rSh: -2.2, lEl: 0, rEl: 0 }); this.extra.z = k * 0.7 * (1 - smooth(0, 0.6, c)); break;
      }
    }
    return o;
  }
  applyPose(t) {
    const { J, Lg, Rg, La, Ra } = this.ch, g = (k) => this.sp.get(k);
    Lg.hip.rotation.set(g('kHip'), 0, 0.04); Lg.knee.rotation.x = g('kKnee'); Lg.ank.rotation.x = g('kAnk');
    Rg.hip.rotation.set(g('sHip'), 0, -0.03); Rg.knee.rotation.x = g('sKnee'); Rg.ank.rotation.x = g('sAnk') - g('sKnee') - g('sHip');
    J.hips.position.y = 0.8 + g('hipsY');
    J.spine.rotation.set(g('spX'), 0, g('spZ')); J.head.rotation.set(g('hdX'), 0, g('hdZ'));
    La.sh.rotation.set(g('lShX'), 0, g('lSh')); Ra.sh.rotation.set(g('rShX'), 0, g('rSh'));
    const X = this.extra || { yaw: 0, z: 0, y: 0 }; this.ch.root.rotation.y = 0.35 + X.yaw; this.ch.root.position.set(0, X.y, X.z);
    La.el.rotation.set(g('lEl'), 0, 0.1); Ra.el.rotation.set(g('rEl'), 0, -0.1);
    for (const s of this.ch.hair.sway) { s.rotation.x = 0.25 + g('hair'); s.rotation.z = g('hair') * 0.6; }
  }
  setFace(m) { const f = this.ch.face; f.smile.visible = m === 'focus'; f.open.visible = m === 'cheer'; f.o.visible = m === 'shock'; for (const e of f.eyes) e.scale.set(1, m === 'cheer' ? 0.32 : m === 'shock' ? 1.25 : 1, 1); f.brows.forEach((b) => { b.position.y = m === 'shock' ? 0.14 : 0.115; }); this.face = m; }
  resize(w, h, dpr) { if (w === this.w && h === this.h && dpr === this.dpr) return; this.w = w; this.h = h; this.dpr = dpr; this.renderer.setPixelRatio(Math.min(dpr, [2, 1.5, 1][Math.min(this.st, 2)])); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /* Sparstufe: 1 und 2 senken die Auflösung, 3 lässt die Umrisse der Fans weg */
  stufe(n) { if (n === this.st) return; this.st = n; for (const u of this.umriss || []) u.visible = n < 3; if (this.w) { const d = this.dpr; this.dpr = 0; this.resize(this.w, this.h, d); this.renderer.render(this.scene, this.camera); } }
  reset() { this.J.reset(); this.setFace('focus'); this.mood.clear(); }
  push(t) { this.J.push(t); } rescue() { this.J.rescue(); }
  drop(cb) { const p = this.ballPos(); this.J.mode = 'fall'; this.J.queue.length = 0; this.J.fall = { p, v: new this.T.Vector3(rand(-1.2, 1.2), 0.6, rand(0.8, 1.6)), t: 0, cb }; this.setFace('shock'); this.mood.react('knapp', 1.2); }
  ballPos() {
    const J = this.J, V3 = this.T.Vector3; if (J.mode === 'fall') return J.fall.p.clone();
    if (J.mode === 'cheer') return new V3(0.45, this.BALL_R, 0.45);
    if (J.man) return J.man.p.clone();
    const a = J.arc, s = J.s(), A = this.ch.contacts[a.from], B = this.ch.contacts[a.next.part];
    const arc = (p, H) => H * 0.62 * 4 * p * (1 - p);
    if (a.trick === 'rainbow') { const back = (1 - smooth(0, 0.55, s)) * 0.42; return new V3(lerp(A.x, B.x, s) - back * 0.34, lerp(A.y, B.y, s) + arc(s, a.H), lerp(A.z, B.z, s) - back); }
    if (a.trick === 'neck') {
      const N = this.ch.contacts.neck;
      if (s < 0.32) { const p = s / 0.32; return new V3(lerp(A.x, N.x, p), lerp(A.y, N.y, p) + arc(p, 0.7), lerp(A.z, N.z, p)); }
      if (s < 0.72) return N.clone();
      const p = (s - 0.72) / 0.28; return new V3(lerp(N.x, B.x, p), lerp(N.y, B.y, p) + arc(p, 0.3), lerp(N.z, B.z, p));
    }
    const wind = this.fx === 'leaves' ? Math.sin(J.t * 0.9) * 0.12 * 4 * s * (1 - s) : 0;
    if (a.face) { /* p läuft immer vom Bein zum Kopf: erst vor dem Körper hoch, über dem Scheitel nach hinten */
      const up = a.next.part === 'head', p = up ? s : 1 - s, L = up ? A : B, K = up ? B : A, e = smooth(0.3, 1, p);
      return new V3(lerp(L.x, K.x, e) + wind, lerp(A.y, B.y, s) + arc(s, a.H), lerp(L.z, K.z, e) + 0.3 * smooth(0, 0.22, p) * (1 - smooth(0.3, 0.85, p)));
    }
    return new V3(lerp(A.x, B.x, s) + wind, lerp(A.y, B.y, s) + arc(s, a.H), lerp(A.z, B.z, s) + (a.chin ? 0.75 * s * (1 - s) : 0));
  }
  toScreen(v) { const p = v.clone().project(this.camera); return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h }; }
  frame(dt, onTouch) {
    if (!this.w || this.lost) return;
    const J = this.J; const n = J.step(dt);
    if (n) {
      const p = this.ch.contacts[n.part]; onTouch(n, this.toScreen(p));
      const q = n.q || 0.3; this.sp.kick('hipsY', -0.25 * (0.5 + q)); this.sp.kick('lSh', 2.5 * q); this.sp.kick('rSh', -2 * q); this.sp.kick('hair', 3);
      if (!n.idle && q >= 0.72) { this.setFace('cheer'); this.cheer = 0.7; }
    }
    if (this.cheer > 0) { this.cheer -= dt; if (this.cheer <= 0 && J.mode === 'juggle') this.setFace('focus'); }
    if (J.mode === 'cheer' && this.face !== 'cheer') this.setFace('cheer');
    if (J.mode === 'juggle' && this.face === 'cheer' && !(this.cheer > 0)) this.setFace('focus');
    this.stepFx(dt, J.t);
    if (J.mode === 'fall') {
      const f = J.fall, R = this.BALL_R; f.t += dt; f.v.y -= 9 * dt; f.p.addScaledVector(f.v, dt);
      if (f.p.y < R) { f.p.y = R; if (Math.abs(f.v.y) > 0.8) { f.v.y *= -0.5; f.v.x *= 0.8; f.v.z *= 0.8; } else { f.v.y = 0; f.v.x *= 0.96; f.v.z *= 0.96; } }
      if (f.t > 1.3 && f.cb) { const cb = f.cb; f.cb = null; cb(); }
      if (this.demo && f.t > 2.2) this.reset();
    }
    const b = this.ballPos(); this.ball.position.copy(b);
    this.ball.rotation.x += dt * 7; this.ball.rotation.z += dt * 3;
    this.sp.step(this.target(J.weights(), J.sad, b), dt); this.applyPose(J.t);
    const wide = this.w > this.h * 1.2, ang = this.yaw + Math.sin(J.t * 0.25) * 0.08, dist = (wide ? 4.7 : 4.6) * (this.zoom || 1);
    this.camera.position.set(Math.sin(ang) * dist, 1.6, Math.cos(ang) * dist + 0.2); this.camera.lookAt(0.12, (wide ? 1.32 : 1.28) + ((this.zoom || 1) - 1) * 0.9, 0);
    this.renderer.render(this.scene, this.camera);
  }
}

/* WebGL vorhanden? Der Prüf-Kontext wird gleich wieder freigegeben. */
const HAS_3D = (() => {
  try {
    if (typeof THREE === 'undefined') return false;
    const c = document.createElement('canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
    return true;
  } catch (e) { return false; }
})();
let gl3dBroken = false;            // nach einem Kontextverlust bis zum Neustart Silhouette
const STAGE_LIST = [];
function onGLLost() {
  if (gl3dBroken) return;
  gl3dBroken = true;
  for (const st of STAGE_LIST) st.setLook();
  if (typeof onLookFallback === 'function') onLookFallback();
}
const want3d = () => player.look === '3d' && HAS_3D && !gl3dBroken;

/* Fassade: wählt den Look, zeigt Kontakt-Beschriftungen */
class Stage {
  constructor(canvas, demo, figFn) {
    this.demo = demo; this.figFn = figFn; this.wrap = canvas.parentElement; this.cv2 = canvas; this.labels = []; this.venue = 0; this.spar = new Spar(SPAR.stage, 3);
    const abs = (c) => { c.style.position = 'absolute'; c.style.inset = '0'; c.style.width = '100%'; c.style.height = '100%'; };
    abs(canvas);
    this.cv3 = document.createElement('canvas'); abs(this.cv3); this.cv3.style.touchAction = 'pan-y'; this.cv3.hidden = true; this.cv3.style.transformOrigin = '50% 60%';
    this.ov = document.createElement('canvas'); abs(this.ov); this.ov.style.pointerEvents = 'none';
    canvas.after(this.cv3, this.ov);
    this.sil = new SilRenderer(canvas, demo, figFn); this.three = null;
    this.onTouch = (n, p) => {
      if (!this.demo) audio.kick(n.idle ? -0.6 : n.q || 0);
      if (n.label) this.labels.push({ text: tr(n.label), x: p.x, y: p.y - 26, t: 0, color: n.color || '#fff' });
      if (!n.idle && (n.q || 0) >= 0.72) this.hype(0.8);
    };
    this.wrap.style.overflow = 'hidden'; canvas.style.transformOrigin = '45% 70%';
    this.resizeFn = () => this.resize();
    if (window.ResizeObserver) { this.ro = new ResizeObserver(this.resizeFn); this.ro.observe(this.wrap); } else window.addEventListener('resize', this.resizeFn);
    STAGE_LIST.push(this);
    this.setLook();
  }
  get r() { return this.mode === '3d' ? this.three : this.sil; }
  /* Stimmung im Publikum anheizen (Trick, Jubel, perfekter Kontakt) */
  hype(v) { for (const r of [this.sil, this.three]) if (r) r.hype = Math.max(r.hype || 0, v); }
  /* Kameraschwenk: bei Tricks und beim Jubel kurz näher ran */
  camera() {
    const J = this.r.J; let z = 1, px = 0;
    if (J.mode === 'juggle' && J.arc && J.arc.trick) { const s = J.s(); z = 1 + 0.085 * Math.sin(Math.PI * s); px = Math.sin(Math.PI * 2 * s) * 8; }
    else if (J.mode === 'cheer' && J.cel) { const k = smooth(0, 0.6, J.cel.t) * (1 - smooth(J.cel.dur - 0.2, J.cel.dur + 0.5, J.cel.t)); z = 1 + 0.07 * k; }
    const tf = z === 1 ? '' : `translateX(${px.toFixed(1)}px) scale(${z.toFixed(3)})`;
    if (tf !== this.tf) { this.tf = tf; this.cv2.style.transform = tf; this.cv3.style.transform = tf; }
  }
  dispose() {
    if (this.ro) this.ro.disconnect(); else window.removeEventListener('resize', this.resizeFn);
    if (this.three) { try { this.three.dispose(); } catch (e) { /* egal */ } this.three = null; }
    this.cv3.remove(); this.ov.remove(); this.cv2.hidden = false; this.cv2.style.transform = '';
    const i = STAGE_LIST.indexOf(this); if (i >= 0) STAGE_LIST.splice(i, 1);
  }
  setLook() {
    let want = want3d() ? '3d' : 'sil';
    if (want === '3d' && !this.three) {
      try { this.three = new ThreeRenderer(this.cv3, this.demo, this.figFn); this.three.onLost = onGLLost; this.three.setVenue(this.venue); }
      catch (e) { this.three = null; want = 'sil'; }
    }
    if (want === '3d' && this.three && this.three.lost) want = 'sil';
    this.mode = want; this.cv3.hidden = want !== '3d'; this.cv2.hidden = want === '3d';
    this.resize(true); this.reset();
  }
  setVenue(i) { this.venue = i; this.sil.setVenue(i); if (this.three && !this.three.lost) this.three.setVenue(i); }
  rebuild() { this.sil.rebuild(); if (this.three && !this.three.lost) this.three.rebuild(); this.setLook(); }
  resize() {
    const r = this.wrap.getBoundingClientRect(); const w = Math.round(r.width), h = Math.round(r.height), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (w < 2 || h < 2) return;
    if (this.ow !== w || this.oh !== h || this.od !== dpr) { this.ow = w; this.oh = h; this.od = dpr; this.ov.width = Math.round(w * dpr); this.ov.height = Math.round(h * dpr); }
    this.r.resize(w, h, dpr);
  }
  reset() { this.labels.length = 0; this.sil.reset(); if (this.three) this.three.reset(); }
  push(t) { this.r.push(t); }
  rescue() { this.r.rescue(); }
  drop(cb) { this.r.drop(cb); }
  update(dt) { this.r.frame(dt, this.onTouch); this.camera(); for (const l of this.labels) l.t += dt; this.labels = this.labels.filter((l) => l.t < 1); }
  /* Trick als nächster Kontakt, Name als großer Schriftzug */
  trick(kind, label, color) { this.r.J.trick(kind); this.hype(1.6); if (label) this.shout(label, color); }
  /* Jubel: Ball ruht, die Figur jubelt, Konfetti legt zu */
  celebrate(kind) { this.r.J.celebrate(kind); this.hype(2.2); if (this.three) this.three.mood.react('heim', 2.6); if (this.r.burst) this.r.burst(2.5); }
  /* kurzer Jubel-Text über dem Spieler (Highlights) */
  shout(text, color) { const w = this.ow || 300, h = this.oh || 200; this.labels.push({ text: tr(text), x: w * 0.5, y: h * 0.3, t: 0, color: color || '#ffd23f' }); }
  /* ms: Abstand zum letzten Bild, siehe Spar */
  watch(ms) { if (this.mode !== '3d') return; this.spar.watch(ms); this.three.stufe(SPAR.stage.st); }
  draw() {
    if (!this.labels.length && this.leer) return; this.leer = !this.labels.length; /* leere Schrift-Ebene nicht jedes Bild neu wischen */
    const c = this.ov.getContext('2d'), dpr = this.od || 1, w = this.ow || 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.ov.width, this.ov.height); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const l of this.labels) {
      c.globalAlpha = 1 - smooth(0.6, 1, l.t);
      c.font = '900 20px "Big Shoulders Display", Impact, sans-serif';
      const y = l.y - l.t * 28, x = clamp(l.x, 80, w - 80);
      c.lineWidth = 4; c.strokeStyle = 'rgba(10,12,28,0.85)'; c.strokeText(l.text, x, y); c.fillStyle = l.color; c.fillText(l.text, x, y);
    }
    c.globalAlpha = 1;
  }
}
