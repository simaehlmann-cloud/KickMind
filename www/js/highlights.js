/* KickMind – Highlights nach dem Pokalspiel jeder Kulisse:
   Torwandschießen, Lattenschießen, Slalomlauf, Elfmeter schießen, Elfmeter halten.
   Jedes Highlight zeichnet auf eine eigene Leinwand im Spielfeld und meldet
   jeden Versuch über api.hlShot(ok, text) und das Ende über api.hlDone(score). */
'use strict';

function hlCanvas(area) {
  const cv = el('canvas', 'hl-cv'); area.appendChild(cv);
  const g = cv.getContext('2d'); let W = 0, H = 0, D = 1;
  return {
    g,
    size() {
      const r = area.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(r.width), h = Math.round(r.height);
      if (w !== W || h !== H || d !== D) { W = w; H = h; D = d; cv.width = Math.max(1, w * d); cv.height = Math.max(1, h * d); }
      g.setTransform(D, 0, 0, D, 0, 0); return { w: W, h: H };
    }
  };
}
function hlStatus(area) { const s = el('div', 'status-line'); area.appendChild(s); return s; }
const ease = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 2);

/* Ball in den Farben aus der Kabine */
function drawBall(g, x, y, r, spin, a) {
  const B = figureOf().ball;
  g.save(); g.globalAlpha = a == null ? 1 : a;
  if (B.glow) { const gr = g.createRadialGradient(x, y, r * 0.5, x, y, r * 2.2); gr.addColorStop(0, rgba(B.glow, 0.55)); gr.addColorStop(1, rgba(B.glow, 0)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 2.2, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = B.base; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
  g.translate(x, y); g.rotate(spin || 0);
  g.fillStyle = B.patch; pent(g, 0, 0, r * 0.38);
  for (let i = 0; i < 5; i++) { const an = i * 72 * DEG - Math.PI / 2; if (B.multi) g.fillStyle = B.multi[i % B.multi.length]; pent(g, Math.cos(an) * r * 0.98, Math.sin(an) * r * 0.98, r * 0.32); }
  g.restore();
  g.save(); g.globalAlpha = a == null ? 1 : a; g.strokeStyle = 'rgba(10,12,28,0.6)'; g.lineWidth = Math.max(1, r * 0.08); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); g.restore();
}
function drawShadow(g, x, y, r, a) { g.fillStyle = `rgba(0,0,0,${0.3 * (a == null ? 1 : a)})`; g.beginPath(); g.ellipse(x, y, r * 1.1, r * 0.35, 0, 0, Math.PI * 2); g.fill(); }

/* Rasen mit Mähstreifen; top = Höhe des dunklen Hintergrunds (Tribüne) */
function drawPitch(g, w, h, top, offset) {
  g.fillStyle = '#0f1530'; g.fillRect(0, 0, w, top);
  const gr = g.createLinearGradient(0, top, 0, h); gr.addColorStop(0, '#2b7444'); gr.addColorStop(1, '#246539'); g.fillStyle = gr; g.fillRect(0, top, w, h - top);
  g.fillStyle = 'rgba(255,255,255,0.04)';
  const band = 34, o = (offset || 0) % (band * 2);
  for (let y = top - band * 2 + o; y < h; y += band * 2) g.fillRect(0, Math.max(top, y), w, Math.max(0, Math.min(band, y + band - Math.max(top, y))));
}
/* Tor von vorn: Netz, Pfosten, Latte */
function goalGeo(w, h, scale) {
  const gw = Math.min(w * (scale || 0.88), (h * 0.5) / 0.36), gh = gw * 0.36, x0 = (w - gw) / 2, y0 = Math.max(12, h * 0.1);
  return { gw, gh, x0, y0, gy: y0 + gh, pt: Math.max(4, gw * 0.022), bx: w / 2, by: Math.min(h - 30, y0 + gh + (h - y0 - gh) * 0.62), br: Math.max(10, gw * 0.048) };
}
function drawGoal(g, o) {
  const { gw, gh, x0, y0, pt } = o;
  g.fillStyle = 'rgba(8,10,22,0.55)'; g.fillRect(x0, y0, gw, gh);
  g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1;
  const st = Math.max(8, gw / 26);
  g.beginPath();
  for (let x = x0; x <= x0 + gw; x += st) { g.moveTo(x, y0); g.lineTo(x, y0 + gh); }
  for (let y = y0; y <= y0 + gh; y += st) { g.moveTo(x0, y); g.lineTo(x0 + gw, y); }
  g.stroke();
  g.fillStyle = '#f4f2ea'; g.fillRect(x0 - pt / 2, y0 - pt / 2, pt, gh + pt / 2); g.fillRect(x0 + gw - pt / 2, y0 - pt / 2, pt, gh + pt / 2); g.fillRect(x0 - pt / 2, y0 - pt / 2, gw + pt, pt);
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x0 - gw * 0.2, y0 + gh - 1, gw * 1.4, 2);
}
/* Torwart: Mittelpunkt Hüfte (x, y), Größe s, Neigung rot */
function drawKeeper(g, x, y, s, rot, shirt, skin) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.lineCap = 'round';
  g.strokeStyle = '#1b1f33'; g.lineWidth = s * 0.16;
  g.beginPath(); g.moveTo(-s * 0.12, 0); g.lineTo(-s * 0.22, s * 0.62); g.moveTo(s * 0.12, 0); g.lineTo(s * 0.22, s * 0.62); g.stroke();
  g.strokeStyle = shirt; g.lineWidth = s * 0.14;
  g.beginPath(); g.moveTo(-s * 0.2, -s * 0.62); g.lineTo(-s * 0.62, -s * 0.95); g.moveTo(s * 0.2, -s * 0.62); g.lineTo(s * 0.62, -s * 0.95); g.stroke();
  g.fillStyle = '#f4f2ea'; for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * s * 0.66, -s * 0.99, s * 0.1, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = shirt; g.beginPath(); g.roundRect ? g.roundRect(-s * 0.26, -s * 0.72, s * 0.52, s * 0.78, s * 0.12) : g.rect(-s * 0.26, -s * 0.72, s * 0.52, s * 0.78); g.fill();
  g.fillStyle = skin; g.beginPath(); g.arc(0, -s * 0.92, s * 0.17, 0, Math.PI * 2); g.fill();
  g.restore();
}

/* ---------- 1) Torwandschießen ---------- */
function TorwandGame(area, hl, api) {
  const C = hlCanvas(area), status = hlStatus(area);
  const per = 1.7;
  let t = 0, phase = 'aimX', phaseT = 0, shot = 0, hits = 0, ax = 0.5, ay = 0.5, fly = null, done = false;
  const geo = (w, h) => {
    const ww = Math.min(w * 0.84, (h * 0.6) / 0.6), wh = ww * 0.6, x0 = (w - ww) / 2, y0 = Math.max(10, h * 0.07);
    return { ww, wh, x0, y0, hr: ww * 0.1, holes: [{ x: x0 + ww * 0.26, y: y0 + wh * 0.72 }, { x: x0 + ww * 0.74, y: y0 + wh * 0.3 }], bx: w / 2, by: Math.min(h - 30, y0 + wh + (h - y0 - wh) * 0.6), br: Math.max(10, ww * 0.06) };
  };
  const sweep = () => 0.5 - 0.5 * Math.cos(2 * Math.PI * (t - phaseT) / per);
  const setStatus = () => { status.textContent = phase === 'aimX' ? 'Tippe für die Richtung' : phase === 'aimY' ? 'Tippe für die Höhe' : ''; };
  setStatus();
  return {
    update(dt) {
      if (done) return;
      t += dt;
      const { w, h } = C.size(); if (w < 10) return;
      const o = geo(w, h), g = C.g;
      if (phase === 'aimX') ax = 0.06 + 0.88 * sweep();
      if (phase === 'aimY') ay = 0.08 + 0.84 * sweep();
      if (fly) {
        fly.t += dt;
        if (fly.t >= fly.dur && !fly.res) {
          const tx = o.x0 + ax * o.ww, ty = o.y0 + ay * o.wh, re = o.br * 0.5;
          const d = Math.min(...o.holes.map((p) => Math.hypot(tx - p.x, ty - p.y)));
          fly.res = d <= o.hr - re * 0.35 ? 'in' : 'wall';
          if (fly.res === 'in') { hits++; audio.thud(0.25, 300); api.hlShot(true, 'Treffer!'); }
          else { audio.thud(0.35, 1400); api.hlShot(false, d <= o.hr + re ? 'Knapp vorbei' : 'Gegen die Wand'); }
          phase = 'result'; phaseT = t;
        }
      }
      if (phase === 'result' && t - phaseT > 1.0) {
        fly = null; shot++;
        if (shot >= hl.shots) { done = true; api.hlDone(hits); return; }
        phase = 'aimX'; phaseT = t; setStatus();
      }
      /* zeichnen */
      drawPitch(g, w, h, o.y0 + o.wh * 0.85);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(o.x0 + 6, o.y0 + 8, o.ww, o.wh);
      g.fillStyle = '#2a63c9'; g.fillRect(o.x0 - 5, o.y0 - 5, o.ww + 10, o.wh + 10);
      g.fillStyle = '#ece7da'; g.fillRect(o.x0, o.y0, o.ww, o.wh);
      g.strokeStyle = 'rgba(42,99,201,0.25)'; g.lineWidth = 1; g.beginPath(); for (let k = 1; k < 6; k++) { g.moveTo(o.x0 + o.ww * k / 6, o.y0); g.lineTo(o.x0 + o.ww * k / 6, o.y0 + o.wh); } g.stroke();
      for (const p of o.holes) { g.fillStyle = '#0b0e1c'; g.beginPath(); g.arc(p.x, p.y, o.hr, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2a63c9'; g.lineWidth = 3; g.stroke(); }
      if (phase === 'aimX' || phase === 'aimY') {
        const mx = o.x0 + ax * o.ww, my = o.y0 + ay * o.wh;
        g.strokeStyle = '#ffd23f'; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath();
        g.moveTo(mx, o.y0); g.lineTo(mx, o.y0 + o.wh);
        if (phase === 'aimY') { g.moveTo(o.x0, my); g.lineTo(o.x0 + o.ww, my); }
        g.stroke(); g.setLineDash([]);
        if (phase === 'aimY') { g.beginPath(); g.arc(mx, my, o.br * 0.7, 0, Math.PI * 2); g.stroke(); }
      }
      let bx = o.bx, by = o.by, br = o.br, a = 1, spin = 0;
      if (fly) {
        const k = ease(fly.t / fly.dur), tx = o.x0 + ax * o.ww, ty = o.y0 + ay * o.wh;
        bx = lerp(o.bx, tx, k); by = lerp(o.by, ty, k) - Math.sin(Math.PI * clamp(fly.t / fly.dur, 0, 1)) * o.wh * 0.25; br = lerp(o.br, o.br * 0.5, k); spin = fly.t * 14;
        if (fly.res === 'in') a = clamp(1 - (t - phaseT) * 4, 0, 1);
        if (fly.res === 'wall') { by += (t - phaseT) * (t - phaseT) * 500; a = clamp(1 - (t - phaseT) * 1.4, 0, 1); }
      }
      if (!fly) drawShadow(g, bx, by + br * 0.9, br);
      drawBall(g, bx, by, br, spin, a);
    },
    onDown() {
      if (done) return;
      if (phase === 'aimX') { phase = 'aimY'; phaseT = t; setStatus(); audio.tone(660, 700, 0.06, 0.06); }
      else if (phase === 'aimY') { phase = 'fly'; fly = { t: 0, dur: 0.55 }; setStatus(); audio.kick(0.7); }
    },
    timer: () => ({ left: 1, total: 1, idle: true }),
    progress: () => `Schuss ${Math.min(shot + 1, hl.shots)}/${hl.shots}`,
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* ---------- 2) Lattenschießen ---------- */
function LatteGame(area, hl, api) {
  const C = hlCanvas(area), status = hlStatus(area);
  let t = 0, phase = 'ready', phaseT = 0, shot = 0, hits = 0, drag = null, fly = null, done = false;
  status.textContent = 'Wische vom Ball nach oben';
  const local = (e) => { const r = area.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  return {
    update(dt) {
      if (done) return;
      t += dt;
      const { w, h } = C.size(); if (w < 10) return;
      const o = goalGeo(w, h, 0.82), g = C.g;
      if (fly) {
        fly.t += dt;
        if (fly.t >= fly.dur && !fly.res) {
          const { tx, ty } = fly, re = o.br * 0.6, barC = o.y0;
          const inX = tx >= o.x0 - re * 0.3 && tx <= o.x0 + o.gw + re * 0.3;
          const nearPost = (Math.abs(tx - o.x0) < o.pt / 2 + re || Math.abs(tx - (o.x0 + o.gw)) < o.pt / 2 + re) && ty > o.y0 && ty < o.gy;
          if (inX && Math.abs(ty - barC) <= o.pt / 2 + re * 0.8) { fly.res = 'bar'; hits++; audio.thud(0.45, 2200); api.hlShot(true, 'Latte!'); }
          else if (nearPost) { fly.res = 'post'; audio.thud(0.4, 1800); api.hlShot(false, 'Pfosten'); }
          else if (ty > barC && tx > o.x0 && tx < o.x0 + o.gw) { fly.res = 'net'; audio.thud(0.2, 400); api.hlShot(false, 'Ins Tor, zu tief'); }
          else { fly.res = 'out'; api.hlShot(false, ty < barC ? 'Drüber' : 'Daneben'); }
          phase = 'result'; phaseT = t;
        }
      }
      if (phase === 'result' && t - phaseT > 1.1) {
        fly = null; shot++;
        if (shot >= hl.shots) { done = true; api.hlDone(hits); return; }
        phase = 'ready'; status.textContent = 'Wische vom Ball nach oben';
      }
      drawPitch(g, w, h, o.gy);
      drawGoal(g, o);
      let bx = o.bx, by = o.by, br = o.br, a = 1, spin = 0;
      if (fly) {
        const k = ease(fly.t / fly.dur);
        bx = lerp(o.bx, fly.tx, k); by = lerp(o.by, fly.ty, k) - Math.sin(Math.PI * clamp(fly.t / fly.dur, 0, 1)) * o.gh * 0.3; br = lerp(o.br, o.br * 0.6, k); spin = fly.t * 16;
        const s = t - phaseT;
        if (fly.res === 'bar') { by = fly.ty + s * s * 420; bx = fly.tx + s * 40; }
        else if (fly.res === 'post') { bx = fly.tx + (fly.tx < w / 2 ? -1 : 1) * s * 160; by = fly.ty + s * s * 300; }
        else if (fly.res === 'net') { br *= 1 - Math.min(0.2, s * 0.3); }
        if (fly.res) a = clamp(1 - s * 1.1, 0, 1);
      }
      if (!fly) drawShadow(g, bx, by + br * 0.9, br);
      if (drag) {
        const dx = drag.x - drag.sx, dy = drag.sy - drag.y;
        if (dy > 0) {
          const len = Math.min(dy, h * 0.5), ang = Math.atan2(dx * 1.4, dy);
          g.strokeStyle = 'rgba(255,210,63,0.85)'; g.lineWidth = 3; g.setLineDash([4, 6]);
          g.beginPath(); g.moveTo(o.bx, o.by); g.lineTo(o.bx + Math.sin(ang) * len, o.by - Math.cos(ang) * len); g.stroke(); g.setLineDash([]);
        }
      }
      drawBall(g, bx, by, br, spin, a);
    },
    onDown(x, y) { if (done || phase !== 'ready') return; drag = { sx: x, sy: y, x, y }; },
    onMove(x, y) { if (drag) { drag.x = x; drag.y = y; } },
    onUp(e) {
      if (!drag || done) return;
      const [x, y] = local(e); const d = drag; drag = null;
      if (phase !== 'ready') return;
      const { w, h } = C.size(); const o = goalGeo(w, h, 0.82);
      const dx = x - d.sx, dy = d.sy - y;
      if (dy < 25) { status.textContent = 'Wische weiter nach oben'; return; }
      const tx = o.bx + dx * 1.7 + rand(-1, 1) * o.gw * 0.02;
      const ty = o.gy - (dy / (h * 0.5)) * o.gh * 1.55 + rand(-1, 1) * o.gh * 0.07;
      fly = { t: 0, dur: 0.6, tx, ty }; phase = 'fly'; status.textContent = ''; audio.kick(0.8);
    },
    timer: () => ({ left: 1, total: 1, idle: true }),
    progress: () => `Versuch ${Math.min(shot + 1, hl.shots)}/${hl.shots}`,
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* ---------- 3) Slalomlauf ---------- */
function SlalomGame(area, hl, api) {
  const C = hlCanvas(area), status = hlStatus(area);
  const n = hl.gates, r = Math.random;
  const gates = []; let side = r() < 0.5 ? 0 : 1;
  for (let i = 0; i < n; i++) { gates.push({ cx: (side ? 0.68 : 0.32) + (r() - 0.5) * 0.1, gap: lerp(0.36, 0.25, i / (n - 1)), done: false }); side = 1 - side; }
  let t = 0, s = 0, px = 0.5, target = 0.5, slow = 0, passed = 0, done = false, endAt = 0, spin = 0;
  status.textContent = 'Finger aufs Feld und lenken';
  const spacing = (h) => h * 0.55;
  return {
    update(dt) {
      if (done) return;
      t += dt;
      const { w, h } = C.size(); if (w < 10) return;
      const g = C.g, sp = spacing(h), by = h * 0.8, br = Math.max(10, Math.min(w, h) * 0.045);
      const v = h * (0.42 + passed * 0.012) * (slow > 0 ? 0.4 : 1);
      slow = Math.max(0, slow - dt);
      const prev = s; s += v * dt; spin += v * dt / br;
      px += (target - px) * Math.min(1, dt * 12);
      gates.forEach((gt, i) => {
        const yw = (i + 1.6) * sp;
        if (!gt.done && prev < yw && s >= yw) {
          gt.done = true;
          const half = gt.gap / 2, dx = Math.abs(px - gt.cx) * w, pr = br * 0.55;
          if (dx <= half * w - br * 0.6) { passed++; gt.ok = true; audio.tone(700, 900, 0.08, 0.07); api.hlShot(true, 'Tor!'); }
          else if (Math.abs(dx - half * w) < br + pr) { slow = 0.7; gt.ok = false; audio.thud(0.35, 900); buzz(40); api.hlShot(false, 'Stange!'); }
          else { gt.ok = false; api.hlShot(false, 'Tor verpasst'); }
          if (i === n - 1) endAt = t + 0.8;
        }
      });
      if (endAt && t >= endAt) { done = true; api.hlDone(passed); return; }
      /* Rasen von oben */
      g.fillStyle = '#276a3c'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.05)';
      const band = 40, off = s % (band * 2);
      for (let y = -band * 2 + off; y < h; y += band * 2) g.fillRect(0, y, w, band);
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(6, 0, 3, h); g.fillRect(w - 9, 0, 3, h);
      gates.forEach((gt, i) => {
        const y = by - ((i + 1.6) * sp - s);
        if (y < -30 || y > h + 30) return;
        const l = (gt.cx - gt.gap / 2) * w, rr = (gt.cx + gt.gap / 2) * w, col = i % 2 ? '#1f6fd6' : '#e63946';
        g.strokeStyle = gt.done ? (gt.ok ? 'rgba(76,184,111,0.8)' : 'rgba(255,93,79,0.8)') : 'rgba(255,255,255,0.35)';
        g.setLineDash([5, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(l, y); g.lineTo(rr, y); g.stroke(); g.setLineDash([]);
        for (const x of [l, rr]) {
          g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(x + 4, y + 5, br * 0.55, br * 0.3, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = col; g.beginPath(); g.arc(x, y, br * 0.55, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, br * 0.22, 0, Math.PI * 2); g.fill();
        }
      });
      const bx = px * w;
      drawShadow(g, bx + 3, by + br * 0.6, br);
      drawBall(g, bx, by, br, spin, 1);
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(target * w, by + br * 2.4, 7, 0, Math.PI * 2); g.fill();
    },
    onDown(x) { const { w } = C.size(); if (w) target = clamp(x / w, 0.06, 0.94); status.textContent = ''; },
    onMove(x) { const { w } = C.size(); if (w) target = clamp(x / w, 0.06, 0.94); },
    timer() { const h = C.size().h || 1, total = (n + 1.6) * spacing(h); return { left: Math.max(0, total - s), total }; },
    progress: () => `${passed} von ${n} Toren`,
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* ---------- 4) Elfmeter schießen ---------- */
function ElferGame(area, hl, api) {
  const C = hlCanvas(area), status = hlStatus(area);
  let t = 0, phase = 'aim', phaseT = 0, shot = 0, goals = 0, fly = null, kp = null, done = false;
  status.textContent = 'Tippe ins Tor, wohin du schießt';
  const colOf = (o, x) => (x < o.x0 + o.gw / 3 ? 0 : x < o.x0 + (o.gw * 2) / 3 ? 1 : 2);
  const kx = (o, c) => o.x0 + o.gw * [0.24, 0.5, 0.76][c];
  return {
    update(dt) {
      if (done) return;
      t += dt;
      const { w, h } = C.size(); if (w < 10) return;
      const o = goalGeo(w, h, 0.9), g = C.g, ks = o.gh * 0.42;
      if (fly) {
        fly.t += dt;
        if (fly.t >= fly.dur && !fly.res) {
          const { tx, ty } = fly, re = o.br * 0.6;
          const outside = tx < o.x0 || tx > o.x0 + o.gw || ty < o.y0;
          const nearFrame = Math.abs(tx - o.x0) < o.pt / 2 + re || Math.abs(tx - (o.x0 + o.gw)) < o.pt / 2 + re || Math.abs(ty - o.y0) < o.pt / 2 + re;
          const saved = !outside && kp.col === fly.col && Math.hypot((tx - kx(o, kp.col)) / (o.gw * (kp.col === 1 ? 0.17 : 0.21)), (ty - (o.y0 + o.gh * 0.58)) / (o.gh * 0.62)) <= 1;
          if (outside || (nearFrame && ty <= o.gy)) {
            if (nearFrame) { fly.res = 'frame'; audio.thud(0.45, 2000); api.hlShot(false, Math.abs(ty - o.y0) < o.pt / 2 + re ? 'Latte!' : 'Pfosten!'); }
            else { fly.res = 'out'; api.hlShot(false, 'Vorbei'); }
          } else if (saved) { fly.res = 'saved'; audio.thud(0.35, 600); api.hlShot(false, 'Gehalten'); }
          else { fly.res = 'goal'; goals++; audio.thud(0.25, 350); api.hlShot(true, 'Tor!'); }
          phase = 'result'; phaseT = t;
        }
      }
      if (kp) kp.t += dt;
      if (phase === 'result' && t - phaseT > 1.2) {
        fly = null; kp = null; shot++;
        if (shot >= hl.shots) { done = true; api.hlDone(goals); return; }
        phase = 'aim'; status.textContent = 'Tippe ins Tor, wohin du schießt';
      }
      drawPitch(g, w, h, o.gy);
      drawGoal(g, o);
      /* Torwart: wartet und wippt, springt nach dem Schuss */
      let x = o.bx, y = o.gy - ks * 0.62, rot = Math.sin(t * 3) * 0.04;
      if (kp) { const k = ease((kp.t - 0.08) / 0.38), tx = kx(o, kp.col); x = lerp(o.bx, tx, k); rot = kp.col === 1 ? 0 : (kp.col === 0 ? -1 : 1) * 1.15 * k; y = o.gy - ks * 0.62 - (kp.col === 1 ? ks * 0.25 * Math.sin(Math.PI * clamp(kp.t / 0.5, 0, 1)) : 0); }
      else x += Math.sin(t * 1.7) * o.gw * 0.04;
      drawKeeper(g, x, y, ks, rot, '#ff9f1c', '#e0ac84');
      let bx = o.bx, by = o.by, br = o.br, a = 1, spin = 0;
      if (fly) {
        const k = ease(fly.t / fly.dur);
        bx = lerp(o.bx, fly.tx, k); by = lerp(o.by, fly.ty, k); br = lerp(o.br, o.br * 0.6, k); spin = fly.t * 18;
        const s = t - phaseT;
        if (fly.res === 'saved') { by += s * s * 300; bx += (bx < w / 2 ? -1 : 1) * s * 90; }
        if (fly.res === 'frame') { by += s * s * 320; bx += (bx < w / 2 ? -1 : 1) * s * 120; }
        if (fly.res) a = clamp(1 - s * 1.2, 0, 1);
      }
      if (!fly) drawShadow(g, bx, by + br * 0.9, br);
      drawBall(g, bx, by, br, spin, a);
    },
    onDown(x, y) {
      if (done || phase !== 'aim') return;
      const { w, h } = C.size(); const o = goalGeo(w, h, 0.9);
      if (y > o.gy + o.br) { status.textContent = 'Tippe höher, ins Tor'; return; }
      const sp = o.gw * 0.035, a = rand(0, Math.PI * 2), d = Math.sqrt(Math.random()) * sp;
      const tx = x + Math.cos(a) * d, ty = Math.min(o.gy - o.br * 0.5, y + Math.sin(a) * d);
      const col = colOf(o, tx);
      const guess = Math.random() < 0.4 ? col : [0, 1, 2].filter((c) => c !== col)[Math.random() < 0.5 ? 0 : 1];
      fly = { t: 0, dur: 0.45, tx, ty, col }; kp = { col: guess, t: 0 }; phase = 'fly'; status.textContent = ''; audio.kick(0.9);
    },
    timer: () => ({ left: 1, total: 1, idle: true }),
    progress: () => `Elfmeter ${Math.min(shot + 1, hl.shots)}/${hl.shots}`,
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* ---------- 5) Elfmeter halten ---------- */
function KeeperGame(area, hl, api) {
  const C = hlCanvas(area), status = hlStatus(area);
  let t = 0, phase = 'run', phaseT = 0, shot = 0, saves = 0, fly = null, kp = null, done = false, runFor = rand(1.1, 1.7), aim = null;
  const F = figureOf();
  const newAim = () => { const col = Math.random() < 0.2 ? 1 : Math.random() < 0.5 ? 0 : 2; return { col, fx: [rand(0.1, 0.26), rand(0.42, 0.58), rand(0.74, 0.9)][col], fy: rand(0.25, 0.85) }; };
  aim = newAim();
  status.textContent = 'Achte auf den Anlauf';
  const colOf = (o, x) => (x < o.x0 + o.gw / 3 ? 0 : x < o.x0 + (o.gw * 2) / 3 ? 1 : 2);
  return {
    update(dt) {
      if (done) return;
      t += dt;
      const { w, h } = C.size(); if (w < 10) return;
      const o = goalGeo(w, h, 0.9), g = C.g, ks = o.gh * 0.42, dur = 0.72;
      if (phase === 'run' && t - phaseT >= runFor) { phase = 'fly'; phaseT = t; fly = { t: 0 }; audio.kick(0.9); status.textContent = 'Jetzt tippen!'; }
      if (kp) kp.t += dt;
      if (fly) {
        fly.t += dt;
        if (fly.t >= dur && !fly.res) {
          const ok = kp ? kp.col === aim.col : aim.col === 1;
          if (ok) { saves++; fly.res = 'saved'; audio.thud(0.35, 600); buzz(30); api.hlShot(true, 'Gehalten!'); }
          else { fly.res = 'goal'; audio.thud(0.2, 350); api.hlShot(false, kp ? 'Falsche Ecke' : 'Zu spät'); }
          phase = 'result'; phaseT = t; status.textContent = '';
        }
      }
      if (phase === 'result' && t - phaseT > 1.2) {
        fly = null; kp = null; shot++;
        if (shot >= hl.shots) { done = true; api.hlDone(saves); return; }
        phase = 'run'; phaseT = t; runFor = rand(1.1, 1.7); aim = newAim(); status.textContent = 'Achte auf den Anlauf';
      }
      drawPitch(g, w, h, o.gy);
      drawGoal(g, o);
      const kxs = [0.24, 0.5, 0.76];
      let x = o.bx, y = o.gy - ks * 0.62, rot = Math.sin(t * 3) * 0.04;
      if (kp) { const k = ease(kp.t / 0.3), tx = o.x0 + o.gw * kxs[kp.col]; x = lerp(o.bx, tx, k); rot = kp.col === 1 ? 0 : (kp.col === 0 ? -1 : 1) * 1.15 * k; }
      drawKeeper(g, x, y, ks, rot, '#2ecc71', F.skin);
      const tx = o.x0 + o.gw * aim.fx, ty = o.y0 + o.gh * aim.fy;
      /* Schütze von hinten: läuft an, die Hüfte verrät kurz vor dem Schuss die Ecke */
      const runK = phase === 'run' ? clamp((t - phaseT) / runFor, 0, 1) : 1;
      const sx = o.bx - o.br * 3.2 + runK * o.br * 1.8, sy = o.by + o.br * 2.2 - runK * o.br * 0.8, ss = o.br * 2.1;
      const tell = phase === 'run' && runFor - (t - phaseT) < 0.32;
      const lean = tell || phase !== 'run' ? (aim.col - 1) * 0.35 : 0;
      g.save(); g.translate(sx, sy); g.rotate(lean);
      g.fillStyle = '#e63946'; g.beginPath(); g.ellipse(0, -ss * 0.5, ss * 0.34, ss * 0.5, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#21160f'; g.beginPath(); g.arc(0, -ss * 1.1, ss * 0.2, 0, Math.PI * 2); g.fill();
      g.restore();
      if (tell) { g.strokeStyle = 'rgba(255,210,63,0.8)'; g.lineWidth = 3; const ax = o.bx + (aim.col - 1) * o.br * 2.4; g.beginPath(); g.moveTo(o.bx, o.by - o.br * 1.6); g.lineTo(ax, o.by - o.br * 2.6); g.stroke(); }
      let bx = o.bx, by = o.by, br = o.br, a = 1, spin = 0;
      if (fly) {
        const k = ease(fly.t / dur);
        bx = lerp(o.bx, tx, k); by = lerp(o.by, ty, k); br = lerp(o.br, o.br * 0.6, k); spin = fly.t * 18;
        const s = t - phaseT;
        if (fly.res === 'saved') { by += s * s * 260; bx += (aim.col - 1 || 1) * s * 110; }
        if (fly.res) a = clamp(1 - s * 1.2, 0, 1);
      }
      if (!fly) drawShadow(g, bx, by + br * 0.9, br);
      drawBall(g, bx, by, br, spin, a);
    },
    onDown(x) {
      if (done || kp) return;
      if (phase === 'run') { status.textContent = 'Noch warten, erst der Schuss'; return; }
      if (phase !== 'fly' || fly.res) return;
      const { w, h } = C.size(); const o = goalGeo(w, h, 0.9);
      kp = { col: colOf(o, x), t: 0 };
    },
    timer: () => ({ left: 1, total: 1, idle: true }),
    progress: () => `Elfmeter ${Math.min(shot + 1, hl.shots)}/${hl.shots}`,
    destroy() { done = true; area.innerHTML = ''; }
  };
}

const HL_MAKE = { torwand: TorwandGame, latte: LatteGame, slalom: SlalomGame, elfer: ElferGame, keeper: KeeperGame };
