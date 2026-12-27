/* KickMind – die 23 Mini-Spiele (Spieltage, Kopftraining, Tages-Challenge) */
'use strict';

/* Ball in den Farben aus der Kabine (für die Mini-Spiele ohne Leinwand) */
function ballSvg() {
  const B = figureOf(null).ball, col = (i) => (B.multi ? B.multi[i % B.multi.length] : B.patch), ink = '#1b1b1b';
  const glow = B.glow ? ` style="filter:drop-shadow(0 0 5px ${rgba(B.glow, 0.8)})"` : '';
  const rim = [['M20 1.5l6 3.6-6 4-6-4z', 1], ['M38 14.5l-.2 7.4-5.6-2.6-.9-5.2z', 2], ['M31.4 34.6l-6.6 2.8.8-6.4 4.6-2.6z', 3], ['M8.6 34.6l6.6 2.8-.8-6.4-4.6-2.6z', 4], ['M2 14.5l.2 7.4 5.6-2.6.9-5.2z', 5]].map(([d, i]) => `<path d="${d}" fill="${col(i)}"/>`).join('');
  return `<svg viewBox="0 0 40 40" aria-hidden="true"${glow}><circle cx="20" cy="20" r="18.5" fill="${B.base}" stroke="${ink}" stroke-width="1.5"/>${rim}<path d="M20 12.5l6.5 4.7-2.5 7.6h-8l-2.5-7.6z" fill="${col(0)}"/><path d="M20 12.5V9M26.5 17.2l4.9-2.6M24 24.8l3.6 4.8M16 24.8l-3.6 4.8M13.5 17.2l-4.9-2.6" stroke="${ink}" stroke-opacity=".55" stroke-width="1.2" fill="none"/></svg>`;
}

/* 1) Zielschuss: tap balls before they vanish, avoid red cards */
function TargetGame(area, lvl, api) {
  const need = Math.min(8 + lvl, 18), dur = 15 + Math.min(lvl, 6) * 0.5;
  const life = Math.max(1.05, 2.0 - lvl * 0.11), every = Math.max(0.42, 0.85 - lvl * 0.05);
  const pBad = Math.min(0.3, 0.12 + lvl * 0.025), maxOn = lvl < 2 ? 2 : 3;
  let t = 0, nextSpawn = 0.25, got = 0, items = [], done = false;
  /* Zwei-Hand-Modus (Einstellungen): Bälle kommen paarweise, links und rechts gleichzeitig */
  const two = !!(S.settings && S.settings.twoHand);
  const status = el('div', 'status-line'); status.textContent = two ? 'Links mit links, rechts mit rechts tippen' : 'Bälle antippen, Rote Karten meiden'; area.appendChild(status);
  if (two) { const ln = el('div', 'half-line'); area.appendChild(ln); }
  const size = () => { const r = area.getBoundingClientRect(); return { w: r.width, h: r.height, d: clamp(Math.min(r.width, r.height) * (two ? 0.17 : 0.2), 46, 72) * VENUE_MOD.tap }; };
  function spawn(side) {
    if (items.length >= (two ? 4 : maxOn)) return;
    const { w, h, d } = size(); if (w < 10) return;
    const mx = (d * 0.75) / w, my = (d * 0.75) / h;
    let fx = 0.5, fy = 0.5;
    for (let i = 0; i < 14; i++) {
      fx = side === 0 ? rand(mx, 0.5 - mx) : side === 1 ? rand(0.5 + mx, 1 - mx) : rand(mx, 1 - mx); fy = rand(my, 1 - my - 22 / h);
      if (items.every((o) => Math.hypot((o.fx - fx) * w, (o.fy - fy) * h) > d * 1.5)) break;
    }
    const bad = got > 0 && Math.random() < pBad && !(two && side === 0);
    const e = bad ? el('div', 'redcard') : el('div', 'target', '<div class="ring"></div>' + ballSvg());
    e.style.setProperty('--d', d + 'px'); e.style.left = fx * 100 + '%'; e.style.top = fy * 100 + '%';
    area.appendChild(e);
    items.push({ e, fx, fy, born: t, bad, ring: bad ? null : e.firstChild });
  }
  function remove(o, cls) {
    items = items.filter((i) => i !== o);
    if (cls) { o.e.classList.add(cls); setTimeout(() => o.e.remove(), 240); } else o.e.remove();
  }
  function clearAll() { for (const o of items) o.e.remove(); items = []; nextSpawn = t + 0.7; }
  return {
    update(dt) {
      if (done) return;
      t += dt;
      if (t >= dur) { api.timeout(); return; }
      if (t >= nextSpawn) { if (two) { if (items.length <= 1) { spawn(0); spawn(1); } nextSpawn = t + every * 1.6 * rand(0.85, 1.15); } else { spawn(); nextSpawn = t + every * rand(0.8, 1.2); } }
      if (VENUE_MOD.wind) { /* Wind am Waldrand: Bälle treiben in Böen seitlich */
        const { w, d } = size(), push = VENUE_MOD.wind * Math.sin(t * 0.9) * dt / w, m = (d * 0.6) / w;
        for (const o of items) { o.fx = clamp(o.fx + push, m, 1 - m); o.e.style.left = o.fx * 100 + '%'; }
      }
      for (const o of items.slice()) {
        const age = (t - o.born) / life;
        if (o.ring) { o.ring.style.transform = `scale(${lerp(1.9, 1, Math.min(age, 1))})`; o.ring.style.opacity = String(lerp(0.25, 1, Math.min(age, 1))); }
        if (age >= 1) {
          remove(o);
          if (!o.bad) { if (api.error('Ball verpasst')) { clearAll(); break; } return; }
        }
      }
    },
    onDown(x, y) {
      if (done) return;
      const { w, h, d } = size(); let best = null, bd = Infinity;
      for (const o of items) { const dd = Math.hypot(o.fx * w - x, o.fy * h - y); if (dd < bd) { bd = dd; best = o; } }
      const reach = d / 2 + 16;
      if (!best || bd > reach) { const m = el('div', 'miss-dot'); m.style.left = x + 'px'; m.style.top = y + 'px'; area.appendChild(m); setTimeout(() => m.remove(), 400); return; }
      if (best.bad) { best.e.classList.add('hit'); remove(best, 'pop'); if (api.error('Rote Karte erwischt')) clearAll(); return; }
      const age = (t - best.born) / life;
      const q = clamp(0.62 * (1 - age) / 0.75 + 0.38 * (1 - bd / reach), 0, 1);
      remove(best, 'pop'); got++;
      api.hit(q);
      if (got >= need) api.complete();
    },
    timer: () => ({ left: dur - t, total: dur }),
    progress: () => `${got} / ${need}`,
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 2) Laufweg merken: remember the route, tap it back */
function MemoryGame(area, lvl, api) {
  const cols = lvl >= 5 ? 4 : 3, rows = 3, n = cols * rows;
  const L1 = Math.min(3 + Math.floor(lvl / 2), 7), lens = [L1, L1 + 1];
  const lit = Math.max(0.32, 0.58 - lvl * 0.03), gap = 0.17;
  const grid = el('div', 'grid'); grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`; grid.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
  const cells = []; for (let i = 0; i < n; i++) { const c = el('div', 'cell'); c.dataset.i = i; grid.appendChild(c); cells.push(c); }
  const status = el('div', 'status-line'); area.appendChild(grid); area.appendChild(status);
  let t = 0, phase = 'pause', phaseAt = 0, si = 0, seq = [], idx = 0, lastTap = 0, limit = 0, done = false, shown = -1;
  const makeSeq = (L) => { const s = []; while (s.length < L) { const c = Math.floor(Math.random() * n); if (c !== s[s.length - 1]) s.push(c); } return s; };
  function flash(i, cls, ms) { const c = cells[i]; c.classList.remove('ok', 'bad'); c.classList.add(cls); setTimeout(() => c.classList.remove(cls), ms); }
  function beginShow() { seq = makeSeq(lens[si]); idx = 0; phase = 'show'; phaseAt = t; shown = -1; grid.classList.add('showing'); status.textContent = `Merken: Laufweg ${si + 1} von 2`; }
  phaseAt = -0.4; // short breath before the first route
  return {
    update(dt) {
      if (done) return;
      t += dt;
      if (phase === 'pause') { if (t - phaseAt >= 0.6) beginShow(); return; }
      if (phase === 'show') {
        const ts = t - phaseAt, k = Math.floor(ts / (lit + gap)), on = ts - k * (lit + gap) < lit;
        const want = k < seq.length && on ? k : -1;
        if (want !== shown) { if (shown >= 0) cells[seq[shown]].classList.remove('lit'); if (want >= 0) cells[seq[want]].classList.add('lit'); shown = want; }
        if (k >= seq.length) { phase = 'input'; phaseAt = t; lastTap = t; limit = 2.5 + seq.length * 1.05; grid.classList.remove('showing'); status.textContent = 'Jetzt nachtippen!'; }
        return;
      }
      if (phase === 'input' && t - phaseAt >= limit) api.timeout();
    },
    onDown(x, y, e) {
      if (done || phase !== 'input') return;
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const c = hit && hit.closest ? hit.closest('.cell') : null; if (!c || !grid.contains(c)) return;
      const i = +c.dataset.i;
      cells.forEach((cc) => cc.classList.remove('hint'));
      if (i === seq[idx]) {
        const d = t - lastTap; lastTap = t;
        const q = d < 0.6 ? 0.9 : d < 1.0 ? 0.65 : d < 1.6 ? 0.38 : 0.15;
        flash(i, 'ok', 220); idx++;
        api.hit(q);
        if (done) return;
        if (idx >= seq.length) {
          if (si === 1) { api.complete(); return; }
          si++; phase = 'pause'; phaseAt = t; status.textContent = 'Stark! Nächster Laufweg…';
        }
      } else {
        flash(i, 'bad', 300);
        if (api.error('Falsches Feld')) { cells[seq[idx]].classList.add('hint'); limit += 2; lastTap = t; }
      }
    },
    timer: () => phase === 'input' ? { left: limit - (t - phaseAt), total: limit } : { left: 1, total: 1, idle: true },
    progress: () => `Weg ${si + 1}/2 · ${phase === 'input' ? idx : 0}/${lens[si]}`,
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 3) Ball führen: keep your finger on the wandering ball */
function TrackGame(area, lvl, api) {
  const dur = Math.min(14 + lvl * 0.6, 20), speed = 0.55 + lvl * 0.07, offLimit = 0.9, holdPer = 1.0;
  const p1 = rand(0, 6.28), p2 = rand(0, 6.28);
  const lead = el('div', 'lead', '<div class="halo"></div>' + ballSvg());
  const finger = el('div', 'finger'); finger.hidden = true;
  const status = el('div', 'status-line'); status.textContent = 'Finger auf den Ball legen';
  area.appendChild(lead); area.appendChild(finger); area.appendChild(status);
  let t = 0, tt = 0, down = false, pid = null, px = 0, py = 0, hold = 0, distAcc = 0, off = 0, graceUntil = 2.0, grabbed = false, done = false;
  const geo = () => { const r = area.getBoundingClientRect(); const d = clamp(Math.min(r.width, r.height) * 0.2, 54, 76) * VENUE_MOD.tap; return { w: r.width, h: r.height, d }; };
  function pos(g) {
    const mx = (g.d / 2 + 16) / g.w, my = (g.d / 2 + 16) / g.h;
    const fx = 0.5 + (0.5 - mx) * Math.sin(tt * 1.3 + p1) * Math.cos(tt * 0.37);
    const fy = 0.47 + (0.47 - my - 12 / g.h) * Math.sin(tt * 1.85 + p2);
    return { x: fx * g.w, y: fy * g.h };
  }
  return {
    update(dt) {
      if (done) return;
      t += dt;
      if (t >= dur) { api.complete(); return; }
      if (grabbed) tt += dt * speed * smooth(0, 1.2, t);
      const g = geo(), p = pos(g);
      lead.style.setProperty('--d', g.d + 'px'); lead.style.left = p.x + 'px'; lead.style.top = p.y + 'px';
      const dist = Math.hypot(px - p.x, py - p.y), reach = g.d / 2 + 14;
      const inside = down && dist <= reach;
      if (inside) {
        grabbed = true; off = 0; hold += dt; distAcc += (dist / reach) * dt;
        if (hold >= holdPer) {
          const prec = 1 - distAcc / hold; hold = 0; distAcc = 0;
          api.hit(clamp((prec - 0.2) / 0.6, 0, 1));
          if (done) return;
        }
        status.textContent = 'Dranbleiben!';
      } else {
        if (t > graceUntil) off += dt;
        status.textContent = down ? 'Zurück auf den Ball!' : 'Finger auf den Ball legen';
        if (off >= offLimit) {
          off = 0; hold = 0; distAcc = 0;
          if (!api.error('Ball verloren')) return;
          graceUntil = t + 1.6;
        }
      }
      lead.classList.toggle('held', inside);
      lead.classList.toggle('warn', !inside && off > 0.15);
    },
    onDown(x, y, e) { if (pid !== null && pid !== e.pointerId) return; pid = e.pointerId; down = true; px = x; py = y; finger.hidden = false; finger.style.left = x + 'px'; finger.style.top = y + 'px'; },
    onMove(x, y, e) { if (!down || e.pointerId !== pid) return; px = x; py = y; finger.style.left = x + 'px'; finger.style.top = y + 'px'; },
    onUp(e) { if (e.pointerId !== pid) return; down = false; pid = null; finger.hidden = true; },
    timer: () => ({ left: dur - t, total: dur }),
    progress: () => `${Math.max(0, Math.ceil(dur - t))} s`,
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 4) Mitspieler finden + 6) Kombi "Farbe merken": colored jerseys drift over the pitch */
/* Farbenblind-Hilfe: Jede Trikotfarbe außer der eigenen trägt ein eigenes Muster
   (Ringel, Streifen, Punkte, Schärpe, Brustring, Halb und halb). */
const SHIRT_D = 'M13 4L8 6 2 13l5 5 3-3v22h20V15l3 3 5-5-6-7-5-2q-7 5-14 0z';
const SHIRT_PAT = (() => {
  let dots = ''; for (let y = 11; y < 38; y += 6) for (let x = 11 + (y % 12 === 5 ? 3 : 0); x < 30; x += 6) dots += `M${x} ${y}h2.6v2.6h-2.6z`;
  return ['M0 10h40v3H0zM0 17h40v3H0zM0 24h40v3H0zM0 31h40v3H0z', 'M13 0h3v40h-3zM19 0h3v40h-3zM25 0h3v40h-3z', dots, 'M7 3h8l22 36h-8z', 'M0 15h40v7H0z', 'M20 0h20v40H20z'];
})();
const shirtPattern = (col) => { if (col === LOOKS.jersey.colors[player.jersey]) return -1; return LOOKS.jersey.colors.indexOf(col); };
const patInk = (col) => (luminance(col) > 0.62 ? 'rgba(20,16,32,0.32)' : 'rgba(255,255,255,0.4)');
const SHIRT = (col, num) => {
  const ink = luminance(col) > 0.62 ? '#1b1f33' : '#ffffff', pi = shirtPattern(col);
  const pat = pi >= 0 ? `<clipPath id="km-shirt-clip"><path d="${SHIRT_D}"/></clipPath><path d="${SHIRT_PAT[pi]}" fill="${patInk(col)}" clip-path="url(#km-shirt-clip)"/>` : '';
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${SHIRT_D}" fill="${col}"/>${pat}<path d="${SHIRT_D}" fill="none" stroke="#141020" stroke-width="2" stroke-linejoin="round"/><text x="20" y="30" text-anchor="middle" font-size="13" font-weight="900" font-family="Big Shoulders Display, Impact, sans-serif" fill="${ink}" stroke="${luminance(col) > 0.62 ? 'none' : 'rgba(0,0,0,0.35)'}" stroke-width="0.8" paint-order="stroke">${num}</text></svg>`;
};
function ColorTapGame(area, lvl, api, combo) {
  const palette = LOOKS.jersey.colors.map((c, i) => ({ c, name: LOOKS.jersey.names[i], i }));
  const mineIdx = player.jersey;
  const need = combo ? Math.min(10 + Math.floor(lvl / 2), 16) : Math.min(8 + Math.floor(lvl / 2), 16);
  const dur = combo ? 20 : 16 + Math.min(lvl, 6) * 0.4;
  const life = Math.max(1.25, 2.3 - lvl * 0.08), every = Math.max(0.38, 0.72 - lvl * 0.035), maxOn = lvl < 4 ? 3 : 4;
  const speed = 18 + Math.min(lvl, 10) * 5;
  let t = 0, nextSpawn = 0.3, got = 0, items = [], done = false, cueUntil = 0;
  let target = combo ? palette[Math.floor(Math.random() * palette.length)] : palette[mineIdx];
  const others = () => palette.filter((p) => p.i !== target.i);
  const status = el('div', 'status-line'); area.appendChild(status);
  const cue = el('div', 'cue'); cue.hidden = true; area.appendChild(cue);
  function setStatus() {
    status.innerHTML = combo ? 'Tippe nur die gemerkte Farbe' : `Nur dein Trikot antippen <span class="chip" style="background:${target.c}"></span>`;
  }
  function showCue() {
    if (combo) {
      const prev = target.i; let n; do { n = palette[Math.floor(Math.random() * palette.length)]; } while (n.i === prev);
      target = n;
    }
    cue.innerHTML = `<div class="cue-card"><span>Merke dir</span>${SHIRT(target.c, '?')}<b>${target.name}</b></div>`;
    cue.hidden = false; cueUntil = t + (got === 0 ? 1.6 : 1.2);
    for (const o of items) o.e.remove(); items = [];
  }
  const size = () => { const r = area.getBoundingClientRect(); return { w: r.width, h: r.height, d: clamp(Math.min(r.width, r.height) * 0.2, 52, 74) * VENUE_MOD.tap }; };
  function spawn() {
    if (items.length >= maxOn) return;
    const { w, h, d } = size(); if (w < 10) return;
    const own = Math.random() < (combo ? 0.5 : 0.55) || items.every((o) => !o.own) && Math.random() < 0.7;
    const pool = others(); const col = own ? target : pool[Math.floor(Math.random() * pool.length)];
    let x = 0, y = 0;
    for (let i = 0; i < 14; i++) { x = rand(d * 0.6, w - d * 0.6); y = rand(d * 0.6, h - d * 0.6 - 22); if (items.every((o) => Math.hypot(o.x - x, o.y - y) > d * 1.3)) break; }
    const a = rand(0, Math.PI * 2);
    const e = el('div', 'shirt', SHIRT(col.c, 1 + Math.floor(Math.random() * 23)));
    e.style.setProperty('--d', d + 'px'); area.appendChild(e);
    items.push({ e, x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, born: t, own: col.i === target.i });
  }
  function remove(o, cls) { items = items.filter((i) => i !== o); if (cls) { o.e.classList.add(cls); setTimeout(() => o.e.remove(), 240); } else o.e.remove(); }
  function clearAll() { for (const o of items) o.e.remove(); items = []; nextSpawn = t + 0.7; }
  setStatus();
  if (combo) showCue();
  return {
    update(dt) {
      if (done) return;
      t += dt;
      if (t >= dur) { api.timeout(); return; }
      if (cueUntil) { if (t < cueUntil) return; cueUntil = 0; cue.hidden = true; nextSpawn = t + 0.2; }
      if (t >= nextSpawn) { spawn(); nextSpawn = t + every * rand(0.8, 1.2); }
      const { w, h, d } = size();
      for (const o of items.slice()) {
        o.x += (o.vx + VENUE_MOD.wind * Math.sin(t * 0.9)) * dt; o.y += o.vy * dt;
        if (o.x < d / 2 || o.x > w - d / 2) { o.vx *= -1; o.x = clamp(o.x, d / 2, w - d / 2); }
        if (o.y < d / 2 || o.y > h - d / 2 - 22) { o.vy *= -1; o.y = clamp(o.y, d / 2, h - d / 2 - 22); }
        const age = (t - o.born) / life;
        o.e.style.left = o.x + 'px'; o.e.style.top = o.y + 'px';
        o.e.style.opacity = String(age > 0.75 ? 1 - (age - 0.75) * 3 : 1);
        if (age >= 1) {
          remove(o);
          if (o.own) { if (api.error(combo ? 'Richtige Farbe verpasst' : 'Mitspieler verpasst')) { clearAll(); break; } return; }
        }
      }
    },
    onDown(x, y) {
      if (done || cueUntil) return;
      const { d } = size(); let best = null, bd = Infinity;
      for (const o of items) { const dd = Math.hypot(o.x - x, o.y - y); if (dd < bd) { bd = dd; best = o; } }
      const reach = d / 2 + 14;
      if (!best || bd > reach) { const m = el('div', 'miss-dot'); m.style.left = x + 'px'; m.style.top = y + 'px'; area.appendChild(m); setTimeout(() => m.remove(), 400); return; }
      if (!best.own) { remove(best, 'pop'); if (api.error(combo ? 'Falsche Farbe' : 'Gegner angetippt')) clearAll(); return; }
      const age = (t - best.born) / life;
      const q = clamp(0.62 * (1 - age) / 0.75 + 0.38 * (1 - bd / reach), 0, 1);
      remove(best, 'pop'); got++;
      api.hit(q);
      if (done) return;
      if (got >= need) { api.complete(); return; }
      if (combo && got % 4 === 0) showCue();
    },
    timer: () => ({ left: dur - t, total: dur }),
    progress: () => `${got} / ${need}`,
    destroy() { done = true; area.innerHTML = ''; }
  };
}
const TeamGame = (area, lvl, api) => ColorTapGame(area, lvl, api, false);
const ComboGame = (area, lvl, api) => ColorTapGame(area, lvl, api, true);

/* 5) Nummern merken: a scoreboard flashes jersey numbers, tap them back in order */
function NumberGame(area, lvl, api) {
  const L1 = Math.min(3 + Math.floor(lvl / 3), 6), lens = [L1, L1 + 1];
  const showT = Math.max(0.42, 0.75 - lvl * 0.03), gap = 0.15;
  const board = el('div', 'board'); const pad = el('div', 'pad');
  const keys = []; for (let n = 1; n <= 9; n++) { const k = el('div', 'key'); k.dataset.n = n; k.textContent = n; pad.appendChild(k); keys[n] = k; }
  const status = el('div', 'status-line');
  area.appendChild(board); area.appendChild(pad); area.appendChild(status);
  let t = 0, phase = 'pause', phaseAt = -0.4, si = 0, seq = [], idx = 0, lastTap = 0, limit = 0, done = false, shown = -2;
  const makeSeq = (L) => { const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5); return pool.slice(0, L); };
  function flash(n, cls, ms) { const k = keys[n]; k.classList.remove('ok', 'bad'); k.classList.add(cls); setTimeout(() => k.classList.remove(cls), ms); }
  function beginShow() { seq = makeSeq(lens[si]); idx = 0; phase = 'show'; phaseAt = t; shown = -2; pad.classList.add('dim'); status.textContent = `Merken: Folge ${si + 1} von 2`; }
  return {
    update(dt) {
      if (done) return;
      t += dt;
      if (phase === 'pause') { if (t - phaseAt >= 0.6) beginShow(); return; }
      if (phase === 'show') {
        const ts = t - phaseAt, k = Math.floor(ts / (showT + gap)), on = ts - k * (showT + gap) < showT;
        const want = k < seq.length ? (on ? k : -1) : -3;
        if (want !== shown) { shown = want; board.textContent = want >= 0 ? String(seq[want]) : ''; board.classList.toggle('on', want >= 0); }
        if (k >= seq.length) { phase = 'input'; phaseAt = t; lastTap = t; limit = 2.5 + seq.length * 1.05; pad.classList.remove('dim'); board.textContent = '?'; board.classList.remove('on'); status.textContent = 'Jetzt in Reihenfolge tippen!'; }
        return;
      }
      if (phase === 'input' && t - phaseAt >= limit) api.timeout();
    },
    onDown(x, y, e) {
      if (done || phase !== 'input') return;
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const k = hit && hit.closest ? hit.closest('.key') : null; if (!k || !pad.contains(k)) return;
      const n = +k.dataset.n;
      keys.forEach((kk) => kk && kk.classList.remove('hint'));
      if (n === seq[idx]) {
        const d = t - lastTap; lastTap = t;
        const q = d < 0.6 ? 0.9 : d < 1.0 ? 0.65 : d < 1.6 ? 0.38 : 0.15;
        flash(n, 'ok', 220); idx++; board.textContent = seq.slice(0, idx).join(' ');
        api.hit(q);
        if (done) return;
        if (idx >= seq.length) {
          if (si === 1) { api.complete(); return; }
          si++; phase = 'pause'; phaseAt = t; status.textContent = 'Stark! Nächste Folge…';
        }
      } else {
        flash(n, 'bad', 300);
        if (api.error('Falsche Nummer')) { keys[seq[idx]].classList.add('hint'); limit += 2; lastTap = t; }
      }
    },
    timer: () => phase === 'input' ? { left: limit - (t - phaseAt), total: limit } : { left: 1, total: 1, idle: true },
    progress: () => `Folge ${si + 1}/2 · ${phase === 'input' ? idx : 0}/${lens[si]}`,
    destroy() { done = true; area.innerHTML = ''; }
  };
}


/* ---------- gemeinsame Leinwand für die neuen Mini-Spiele ---------- */
function mgCanvas(area) {
  const cv = el('canvas', 'mg-cv'); area.appendChild(cv);
  const g = cv.getContext('2d'); let W = 0, H = 0, D = 1;
  return { g, size() { const r = area.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(r.width), h = Math.round(r.height); if (w !== W || h !== H || d !== D) { W = w; H = h; D = d; cv.width = Math.max(1, w * d); cv.height = Math.max(1, h * d); } g.setTransform(D, 0, 0, D, 0, 0); return { w: W, h: H }; } };
}
const SHIRT_PATH = typeof Path2D !== 'undefined' ? new Path2D(SHIRT_D) : null;
const SHIRT_PAT2D = typeof Path2D !== 'undefined' ? SHIRT_PAT.map((d) => new Path2D(d)) : [];
function drawShirt(g, x, y, d, col) {
  if (!SHIRT_PATH) { g.fillStyle = col; g.fillRect(x - d / 2, y - d / 2, d, d); return; }
  g.save(); g.translate(x - d / 2, y - d / 2); g.scale(d / 40, d / 40);
  g.shadowColor = 'rgba(0,0,0,0.32)'; g.shadowBlur = 4; g.shadowOffsetY = 2.5; // weicher Schatten auf dem Rasen
  g.fillStyle = col; g.fill(SHIRT_PATH); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
  const pi = shirtPattern(col);
  if (pi >= 0 && SHIRT_PAT2D[pi]) { g.save(); g.clip(SHIRT_PATH); g.fillStyle = patInk(col); g.fill(SHIRT_PAT2D[pi]); g.restore(); }
  g.lineWidth = 2.5; g.strokeStyle = '#141020'; g.lineJoin = 'round'; g.stroke(SHIRT_PATH); g.restore();
}
const mgBall = (g, x, y, r) => drawBall(g, x, y, r, 0); // Farben aus der Kabine, siehe highlights.js
const rivalColor = () => { const mine = LOOKS.jersey.colors[player.jersey]; return mine === '#e63946' ? '#1f6fd6' : '#e63946'; };

/* 7) Pass in die Lücke: Abwehrkette wandert, tippen, wenn die Lücke vor dem Mitspieler ist.
   Gewertet wird beim Tippen. Danach steht die Kette in Zeitlupe fast still, damit der Ball genau durch die Lücke rollt, die man gesehen hat. */
function PassGame(area, lvl, api) {
  const need = Math.min(5 + Math.floor(lvl / 2), 10), dur = 20 + Math.min(lvl, 8) * 0.5;
  const C = mgCanvas(area), status = el('div', 'status-line'); status.textContent = _t('Tippe, wenn die Lücke vor dem Ball steht'); area.appendChild(status);
  const help = lvl < 3; // erste Stufen: Passlinie leuchtet grün, solange der Pass gelingt
  let t = 0, got = 0, done = false, gx = 0.2, v = 0, lane = 0.5, fly = null, flash = 0, flashOk = true;
  const PASS_T = 0.75, CUT_T = 0.45, HOLD_T = 0.35; // Flug zum Mitspieler, Flug bis zum Abwehrspieler, kurzer Halt danach
  /* Ball startet schnell, rollt an der Kette langsam und wird danach wieder schnell */
  const slowMid = (k) => k - 0.6 * Math.sin(Math.PI * 2 * (k - 0.5)) / (Math.PI * 2);
  const speed = () => 0.32 + Math.min(lvl, 10) * 0.035 + got * 0.012;
  const geo = () => { const { w, h } = C.size(), d = clamp(Math.min(w, h) * 0.13, 30, 72), gap = d * Math.max(1.55, 2.3 - lvl * 0.06) * VENUE_MOD.tap; return { w, h, d, gap, ok: gap / 2 - d * 0.28 * 0.6 }; };
  function newLane() { lane = rand(0.22, 0.78); const s = speed(); v = Math.random() < 0.5 ? -s : s; gx = clamp(lane + (v > 0 ? -0.35 : 0.35), 0.1, 0.9); }
  newLane();
  /* Mitte des n-ten Trikots links (side -1) oder rechts (side 1) der Lücke */
  const shirtX = (gxp, side, n, d, gap) => gxp + side * (gap / 2 + d / 2 + n * d * 1.05);
  /* Abwehrspieler, der dem Ball am nächsten steht: er fängt den Fehlpass ab */
  function nearest(gxp, lx, d, gap) {
    const side = lx < gxp ? -1 : 1, n = Math.max(0, Math.round((Math.abs(lx - gxp) - gap / 2 - d / 2) / (d * 1.05)));
    return { side, n };
  }
  /* Ende des Passes: erst jetzt zählen Fehler und Rundenende, vorher soll man den Ball ankommen sehen */
  function land(ok) {
    fly = null;
    if (ok) { if (got >= need) { api.complete(); return; } } else if (!api.error(_t('Pass abgefangen'))) return;
    if (!done) newLane();
  }
  return {
    update(dt) {
      if (done) return;
      if (!fly) { t += dt; if (t >= dur) { api.timeout(); return; } } // in der Zeitlupe steht die Uhr
      const { w, h, d, gap, ok } = geo(), g = C.g;
      const m = (gap / 2) / w;
      if (fly) { fly.t += dt; gx += (fly.gx - gx) * (1 - Math.exp(-dt * 14)); }
      else {
        gx += v * dt * (1 + 0.25 * Math.sin(t * 1.7)); if (gx < m) { gx = m; v = Math.abs(v); } if (gx > 1 - m) { gx = 1 - m; v = -Math.abs(v); }
        if (VENUE_MOD.wind) gx = clamp(gx + VENUE_MOD.wind * Math.sin(t * 0.9) * dt / w * 0.4, m, 1 - m);
      }
      g.clearRect(0, 0, w, h);
      const ly = h * 0.5, mateY = h * 0.16, ballY = h * 0.84, lx = lane * w;
      const open = fly ? fly.ok : help && Math.abs(gx - lane) * w < ok;
      g.strokeStyle = open ? 'rgba(63,209,106,0.95)' : 'rgba(255,255,255,0.12)'; g.setLineDash([6, 8]); g.lineWidth = open ? 4 : 2; g.beginPath(); g.moveTo(lx, ballY); g.lineTo(lx, mateY); g.stroke(); g.setLineDash([]);
      drawShirt(g, lx, mateY, d * 1.15, LOOKS.jersey.colors[player.jersey]);
      const rc = rivalColor(), gxp = gx * w, cut = fly && fly.cut; let cutX = 0;
      for (const side of [-1, 1]) for (let n = 0, x; (x = shirtX(gxp, side, n, d, gap)) > -d && x < w + d; n++) {
        if (cut && cut.side === side && cut.n === n) cutX = x; else drawShirt(g, x, ly, d, rc);
      }
      if (cut) { const k = clamp(fly.t / CUT_T, 0, 1); drawShirt(g, lerp(cutX, lx, k * k * (3 - 2 * k)), ly, d, rc); } // macht den Schritt zum Ball
      if (fly) {
        const at = (s) => (fly.ok ? lerp(ballY, mateY, slowMid(clamp(s / PASS_T, 0, 1))) : lerp(ballY, ly + d * 0.42, clamp(s / CUT_T, 0, 1)));
        if (fly.ok || fly.t < CUT_T) for (let i = 3; i > 0; i--) { g.fillStyle = `rgba(255,255,255,${0.3 - i * 0.07})`; g.beginPath(); g.arc(lx, at(fly.t - i * 0.035), d * 0.28 * (1 - i * 0.13), 0, Math.PI * 2); g.fill(); } // Schweif
        mgBall(g, lx, at(fly.t), d * 0.28);
        if (!fly.ok && !fly.thud && fly.t >= CUT_T) { fly.thud = true; flash = 0.6; flashOk = false; audio.thud(0.5, 95); }
      } else mgBall(g, lx, ballY, d * 0.28);
      if (flash > 0) { flash -= dt; g.fillStyle = flashOk ? `rgba(63,209,106,${flash})` : `rgba(230,57,70,${flash})`; g.fillRect(0, 0, w, 4); }
      if (fly && fly.t >= (fly.ok ? PASS_T : CUT_T + HOLD_T)) land(fly.ok);
    },
    onDown() {
      if (done || fly) return;
      /* zählt, sobald der Ball sichtbar durch die Lücke passt (Lückenrand minus halber Ball) */
      const { w, d, gap, ok: tol } = geo(), off = (gx - lane) * w, dx = Math.abs(off), ok = dx < tol;
      /* Bremsweg der Kette. Beim guten Pass endet er so, dass der Ball kein Trikot berührt (auch ganz am Rand der Lücke) */
      const free = Math.max(0, gap / 2 - d * 0.3), roll = off + v * w * 0.03;
      fly = { t: 0, ok, gx: ok ? lane + clamp(roll, -free, free) / w : gx, cut: ok ? null : nearest(gx * w, lane * w, d, gap) };
      audio.tone(420, 160, 0.4, 0.06);
      if (ok) { flash = 0.6; flashOk = true; got++; api.hit(clamp(1 - dx / tol, 0, 1) * 0.75 + 0.25); }
    },
    timer: () => ({ left: dur - t, total: dur }),
    progress: () => `${got} / ${need}`,
    probe: () => ({ dx: Math.abs(gx - lane) * geo().w, ok: geo().ok, fly: !!fly }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 8) Torwart lesen: der Torwart springt in eine Ecke, schieß schnell in die andere */
function KeeperReadGame(area, lvl, api) {
  const need = Math.min(6 + Math.floor(lvl / 3), 10), win = Math.max(0.55, 1.15 - lvl * 0.05), feints = lvl >= 3;
  const C = mgCanvas(area), status = el('div', 'status-line'); area.appendChild(status);
  let t = 0, got = 0, done = false, phase = 'wait', phaseT = 0, waitFor = 0, side = 0, feint = 0, shot = null, limit = 0;
  function nextTry() { phase = 'wait'; phaseT = 0; waitFor = rand(0.7, 1.9); side = 0; feint = feints && Math.random() < 0.35 ? rand(0.25, waitFor - 0.25) : 0; shot = null; status.textContent = _t('Warte, bis der Torwart springt …'); }
  nextTry();
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt;
      if (phase === 'wait' && phaseT >= waitFor) { phase = 'dive'; phaseT = 0; side = Math.random() < 0.5 ? -1 : 1; limit = win; status.textContent = _t('Jetzt in die freie Ecke tippen!'); }
      if (phase === 'dive' && phaseT >= limit) { phase = 'out'; phaseT = 0; if (!api.error(_t('Zu langsam'))) return; nextTry(); }
      if (phase === 'shot' && phaseT >= 0.6) { if (got >= need) { api.complete(); return; } nextTry(); }
      const { w, h } = C.size(), g = C.g; g.clearRect(0, 0, w, h);
      const gw = Math.min(w * 0.86, 420), gh = gw * 0.42, x0 = (w - gw) / 2, y0 = h * 0.12;
      g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x0, y0, gw, gh);
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1; for (let x = x0; x < x0 + gw; x += 14) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + gh); g.stroke(); } for (let y = y0; y < y0 + gh; y += 14) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + gw, y); g.stroke(); }
      g.strokeStyle = '#f4f2ea'; g.lineWidth = 6; g.beginPath(); g.moveTo(x0, y0 + gh); g.lineTo(x0, y0); g.lineTo(x0 + gw, y0); g.lineTo(x0 + gw, y0 + gh); g.stroke();
      // Torwart: Wackeln beim Warten, Täuschung, Sprung
      let kx = w / 2, lean = Math.sin(t * 9) * 0.04;
      if (phase === 'wait' && feint && phaseT > feint && phaseT < feint + 0.22) lean = 0.28 * Math.sin((phaseT - feint) / 0.22 * Math.PI) * (feint * 10 % 2 > 1 ? 1 : -1);
      if (phase === 'dive' || phase === 'out' || phase === 'shot') { const k = Math.min(1, (phase === 'dive' ? phaseT : 1) / 0.22); kx = w / 2 + side * k * gw * 0.28; lean = side * k * 0.9; }
      const ks = gh * 0.9, ky = y0 + gh;
      g.save(); g.translate(kx, ky); g.rotate(lean);
      g.fillStyle = '#ffb347'; g.fillRect(-ks * 0.13, -ks * 0.62, ks * 0.26, ks * 0.4);
      g.fillStyle = '#1b1f33'; g.fillRect(-ks * 0.12, -ks * 0.24, ks * 0.1, ks * 0.24); g.fillRect(ks * 0.02, -ks * 0.24, ks * 0.1, ks * 0.24);
      g.strokeStyle = '#ffb347'; g.lineWidth = ks * 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(-ks * 0.12, -ks * 0.58); g.lineTo(-ks * 0.32, -ks * 0.82); g.moveTo(ks * 0.12, -ks * 0.58); g.lineTo(ks * 0.32, -ks * 0.82); g.stroke();
      g.fillStyle = '#f4f2ea'; g.beginPath(); g.arc(-ks * 0.33, -ks * 0.84, ks * 0.06, 0, 7); g.arc(ks * 0.33, -ks * 0.84, ks * 0.06, 0, 7); g.fill();
      g.fillStyle = '#e0ac84'; g.beginPath(); g.arc(0, -ks * 0.74, ks * 0.11, 0, 7); g.fill();
      g.restore();
      // Hälften-Hinweise
      g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, y0 + gh + 10, w / 2 - 3, h - y0 - gh - 40); g.fillRect(w / 2 + 3, y0 + gh + 10, w / 2 - 3, h - y0 - gh - 40);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.font = `800 ${Math.round(Math.min(w, h) * 0.07)}px "Big Shoulders Display", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('◀', w * 0.25, y0 + gh + (h - y0 - gh - 30) / 2); g.fillText('▶', w * 0.75, y0 + gh + (h - y0 - gh - 30) / 2);
      // Ball
      let bx = w / 2, by = h * 0.8, br = Math.min(w, h) * 0.04;
      if (shot) { const k = Math.min(1, phaseT / 0.3); bx = lerp(w / 2, w / 2 + shot.dir * gw * 0.36, k); by = lerp(h * 0.8, y0 + gh * 0.45, k); br *= 1 - 0.4 * k; }
      mgBall(g, bx, by, br);
    },
    onDown(x) {
      if (done || phase === 'shot') return;
      const { w } = C.size(), dir = x < w / 2 ? -1 : 1;
      if (phase === 'wait') { phase = 'out'; if (!api.error(_t('Zu früh geschossen'))) return; nextTry(); return; }
      if (phase !== 'dive') return;
      if (dir === side) { phase = 'out'; if (!api.error(_t('Torwart gehalten'))) return; nextTry(); return; }
      const rt = phaseT; phase = 'shot'; phaseT = 0; shot = { dir }; got++;
      status.textContent = _t('Tor!'); api.hit(clamp(1 - rt / limit, 0, 1) * 0.8 + 0.2);
    },
    timer: () => phase === 'dive' ? { left: limit - phaseT, total: limit } : { left: 1, total: 1, idle: true },
    progress: () => `${got} / ${need}`,
    probe: () => ({ phase, side, phaseT }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* Gedächtnis-Gerüst für Folgen: zeigen, dann in Reihenfolge nachtippen (Taktiktafel, Echo) */
function SeqGame(area, lvl, api, cfg) {
  const lens = cfg.lens, showT = cfg.showT, gap = 0.18;
  const board = cfg.board ? el('div', 'board') : null, pad = el('div', 'pad ' + (cfg.padCls || ''));
  pad.style.gridTemplateColumns = `repeat(${cfg.cols}, 1fr)`; pad.style.gridTemplateRows = `repeat(${Math.ceil((cfg.layout || cfg.keys).length / cfg.cols)}, 1fr)`;
  if (!board) pad.style.top = '10px';
  const keys = cfg.keys.map((k, i) => { const e = el('div', 'key ' + (k.cls || ''), k.html); e.dataset.i = i; if (k.label) e.setAttribute('aria-label', k.label); return e; });
  (cfg.layout || keys.map((k, i) => i)).forEach((i) => pad.appendChild(i == null ? el('div', 'key-gap') : keys[i]));
  const status = el('div', 'status-line');
  if (board) area.appendChild(board); area.appendChild(pad); area.appendChild(status);
  let t = 0, phase = 'pause', phaseAt = -0.4, si = 0, seq = [], idx = 0, lastTap = 0, limit = 0, done = false, shown = -2;
  const makeSeq = (n) => { const s = []; while (s.length < n) { const c = Math.floor(Math.random() * keys.length); if (c !== s[s.length - 1]) s.push(c); } return s; };
  function flash(i, cls, ms) { const k = keys[i]; k.classList.remove('ok', 'bad', 'lit'); k.classList.add(cls); setTimeout(() => k.classList.remove(cls), ms); }
  function beginShow() { seq = makeSeq(lens[si]); idx = 0; phase = 'show'; phaseAt = t; shown = -2; if (board) pad.classList.add('dim'); status.textContent = _t(cfg.showText, { n: si + 1 }); }
  return {
    update(dt) {
      if (done) return;
      t += dt;
      if (phase === 'pause') { if (t - phaseAt >= 0.7) beginShow(); return; }
      if (phase === 'show') {
        const ts = t - phaseAt, k = Math.floor(ts / (showT + gap)), on = ts - k * (showT + gap) < showT;
        const want = k < seq.length ? (on ? k : -1) : -3;
        if (want !== shown) {
          if (shown >= 0 && !board) keys[seq[shown]].classList.remove('lit');
          shown = want;
          if (want >= 0) { if (board) { board.innerHTML = cfg.keys[seq[want]].html; board.classList.add('on'); } else keys[seq[want]].classList.add('lit'); if (cfg.onShow) cfg.onShow(seq[want]); }
          else if (board) { board.innerHTML = ''; board.classList.remove('on'); }
        }
        if (k >= seq.length) { phase = 'input'; phaseAt = t; lastTap = t; limit = 3 + seq.length * 1.1; pad.classList.remove('dim'); if (board) { board.textContent = '?'; board.classList.remove('on'); } status.textContent = _t('Jetzt in Reihenfolge tippen!'); }
        return;
      }
      if (phase === 'input' && t - phaseAt >= limit) api.timeout();
    },
    onDown(x, y, e) {
      if (done || phase !== 'input') return;
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const k = hit && hit.closest ? hit.closest('.key') : null; if (!k || !pad.contains(k)) return;
      const i = +k.dataset.i;
      keys.forEach((kk) => kk.classList.remove('hint'));
      if (cfg.onShow) cfg.onShow(i);
      if (i === seq[idx]) {
        const d = t - lastTap; lastTap = t;
        const q = d < 0.6 ? 0.9 : d < 1.0 ? 0.65 : d < 1.6 ? 0.38 : 0.15;
        flash(i, 'ok', 220); idx++;
        if (board) board.innerHTML = seq.slice(Math.max(0, idx - 4), idx).map((n) => cfg.keys[n].html).join(' ');
        api.hit(q);
        if (done) return;
        if (idx >= seq.length) {
          if (si === lens.length - 1) { api.complete(); return; }
          si++; phase = 'pause'; phaseAt = t; status.textContent = _t('Stark! Gleich kommt die nächste Folge …');
        }
      } else {
        flash(i, 'bad', 300);
        if (api.error(_t(cfg.errText))) { keys[seq[idx]].classList.add('hint'); limit += 2; lastTap = t; }
      }
    },
    timer: () => phase === 'input' ? { left: limit - (t - phaseAt), total: limit } : { left: 1, total: 1, idle: true },
    progress: () => _t('Folge {a}/{b} · {c}/{d}', { a: si + 1, b: lens.length, c: phase === 'input' ? idx : 0, d: lens[si] }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}
const ARROWS = [['↑', 'Nach vorn'], ['→', 'Nach rechts'], ['↓', 'Zurück'], ['←', 'Nach links'], ['↗', 'Vorn rechts'], ['↘', 'Hinten rechts'], ['↙', 'Hinten links'], ['↖', 'Vorn links']];
/* 9) Taktiktafel: Laufwege als Pfeile merken */
function TacticsGame(area, lvl, api) {
  const n = lvl >= 5 ? 8 : 4, L1 = Math.min(3 + Math.floor(lvl / 3), 6);
  /* Pfeile wie auf einem Kompass, Mitte frei */
  const grid = n === 8 ? [7, 0, 4, 3, null, 1, 6, 2, 5] : [null, 0, null, 3, null, 1, null, 2, null];
  const order = grid.filter((i) => i != null);
  const keys = order.map((i) => ({ html: `<span class="arrow">${ARROWS[i][0]}</span>`, label: _t(ARROWS[i][1]) }));
  const layout = grid.map((i) => (i == null ? null : order.indexOf(i)));
  return SeqGame(area, lvl, api, { keys, layout, cols: 3, lens: [L1, L1 + 1], showT: Math.max(0.45, 0.8 - lvl * 0.03), board: true, padCls: 'tactics', showText: 'Merken: Spielzug {n} von 2', errText: 'Falscher Laufweg' });
}
/* 10) Echo: Tonfolge merken (Töne mit Farbe und Zahl, auch ohne Ton spielbar) */
const ECHO = [{ c: '#e63946', f: 392 }, { c: '#1f6fd6', f: 494 }, { c: '#f2c230', f: 587 }, { c: '#25975a', f: 784 }];
/* Farbe abschwächen (Fläche) bzw. aufhellen (Rand), ohne CSS color-mix() */
function hexMix(hex, to, k, alpha) { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * k)); return alpha == null ? `rgb(${c.join(',')})` : `rgba(${c.join(',')},${alpha})`; }
function EchoGame(area, lvl, api) {
  const L1 = Math.min(3 + Math.floor(lvl / 3), 7);
  const keys = ECHO.map((e, i) => ({ html: `<b>${i + 1}</b>`, cls: 'echo', label: _t('Ton {n}', { n: i + 1 }) }));
  const g = SeqGame(area, lvl, api, { keys, cols: 2, lens: [L1, L1 + 1], showT: Math.max(0.42, 0.7 - lvl * 0.025), board: false, padCls: 'echo-pad', showText: 'Hör zu: Folge {n} von 2', errText: 'Falscher Ton', onShow: (i) => audio.tone(ECHO[i].f, ECHO[i].f * 1.01, 0.32, 0.12) });
  area.querySelectorAll('.key.echo').forEach((k, i) => { k.style.setProperty('--c', ECHO[i].c); k.style.setProperty('--cs', hexMix(ECHO[i].c, 0, 0, 0.3)); k.style.setProperty('--cb', hexMix(ECHO[i].c, 255, 0.3)); });
  return g;
}

/* ---------- Bausteine für die Kopftraining-Spiele (Leinwand) ---------- */
const FONT_D = '"Big Shoulders Display", Impact, sans-serif', FONT_B = '"Barlow", "Helvetica Neue", Arial, sans-serif';
function cvText(g, s, x, y, px, col, weight, font) { g.fillStyle = col || '#f4f1e6'; g.font = `${weight || 800} ${Math.round(px)}px ${font || FONT_D}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
/* Knopf auf der Leinwand: b = { x, y, w, h, label, state: '' | 'ok' | 'bad' } */
function cvBtn(g, b) {
  const bg = b.state === 'ok' ? '#2f8f52' : b.state === 'bad' ? '#a8323c' : '#232a52';
  rrect(g, b.x, b.y, b.w, b.h, 14); g.fillStyle = bg; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(244,241,230,0.22)'; g.stroke();
  cvText(g, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, Math.min(b.h * 0.42, 30), '#f4f1e6', 800);
}
const inBtn = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
/* Rückmeldung am oberen Rand (grün/rot), wie bei „Pass in die Lücke“ */
function cvFlash(g, w, f) { if (f.t > 0) { g.fillStyle = f.ok ? `rgba(63,209,106,${f.t})` : `rgba(230,57,70,${f.t})`; g.fillRect(0, 0, w, 4); } }
const myColor = () => LOOKS.jersey.colors[player.jersey];

/* 11) Spieler verfolgen: markierte Mitspieler im Gewusel im Blick behalten */
function TrackPlayersGame(area, lvl, api) {
  const k = lvl < 3 ? 2 : lvl < 7 ? 3 : 4, n = Math.min(6 + Math.floor(lvl / 2), 10), trials = 2;
  const moveT = 3.6 + Math.min(lvl, 8) * 0.25, cueT = 1.6, speed = 70 + Math.min(lvl, 12) * 9;
  const C = mgCanvas(area), status = el('div', 'status-line'); area.appendChild(status);
  let t = 0, done = false, phase = 'pause', phaseT = 0, trial = 0, ps = [], picked = 0, limit = 0, lastPick = 0;
  const fl = { t: 0, ok: true };
  const geo = () => { const { w, h } = C.size(); return { w, h, d: clamp(Math.min(w, h) * 0.13, 36, 52) * VENUE_MOD.tap }; };
  function setup() {
    const { w, h, d } = geo(); ps = [];
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0;
      for (let j = 0; j < 30; j++) { x = rand(d, w - d); y = rand(d, h - d - 26); if (ps.every((p) => Math.hypot(p.x - x, p.y - y) > d * 1.4)) break; }
      const a = rand(0, Math.PI * 2); ps.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, tgt: i < k, pick: '' });
    }
    picked = 0; phase = 'cue'; phaseT = 0;
    status.textContent = _t('Merk dir die markierten Mitspieler ({n})', { n: k });
  }
  function move(dt) {
    const { w, h, d } = geo();
    for (const p of ps) {
      if (Math.random() < dt * 0.8) { const a = Math.atan2(p.vy, p.vx) + rand(-0.9, 0.9); p.vx = Math.cos(a) * speed; p.vy = Math.sin(a) * speed; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < d / 2) { p.x = d / 2; p.vx = Math.abs(p.vx); } if (p.x > w - d / 2) { p.x = w - d / 2; p.vx = -Math.abs(p.vx); }
      if (p.y < d / 2) { p.y = d / 2; p.vy = Math.abs(p.vy); } if (p.y > h - d / 2 - 26) { p.y = h - d / 2 - 26; p.vy = -Math.abs(p.vy); }
    }
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { // nicht übereinander laufen
      const a = ps[i], b = ps[j], dx = b.x - a.x, dy = b.y - a.y, dd = Math.hypot(dx, dy) || 1, min = d * 0.95;
      if (dd < min) { const push = (min - dd) / 2, ux = dx / dd, uy = dy / dd; a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; }
    }
  }
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt; if (fl.t > 0) fl.t -= dt;
      if (phase === 'pause' && phaseT >= 0.5) setup();
      else if (phase === 'cue' && phaseT >= cueT) { phase = 'move'; phaseT = 0; status.textContent = _t('Behalte sie im Blick …'); }
      else if (phase === 'move') { move(dt); if (phaseT >= moveT) { phase = 'pick'; phaseT = 0; limit = 3 + k * 1.2; lastPick = 0; status.textContent = _t('Tippe deine {n} Mitspieler an!', { n: k }); } }
      else if (phase === 'pick' && phaseT >= limit) { api.timeout(); return; }
      else if (phase === 'next' && phaseT >= 0.9) { trial++; if (trial >= trials) { api.complete(); return; } phase = 'pause'; phaseT = 0; }
      const { w, h, d } = geo(), g = C.g; g.clearRect(0, 0, w, h);
      for (const p of ps) {
        const show = phase === 'cue' || phase === 'next';
        if ((show && p.tgt) || p.pick) {
          g.fillStyle = p.pick === 'bad' ? 'rgba(230,57,70,0.35)' : p.pick === 'ok' ? 'rgba(76,184,111,0.4)' : 'rgba(255,210,63,0.3)';
          g.beginPath(); g.arc(p.x, p.y, d * 0.72, 0, 7); g.fill();
          g.strokeStyle = p.pick === 'bad' ? '#e63946' : p.pick === 'ok' ? '#4cb86f' : '#ffd23f'; g.lineWidth = 3; g.stroke();
        }
        drawShirt(g, p.x, p.y, d, myColor());
      }
      cvFlash(g, w, fl);
    },
    onDown(x, y) {
      if (done || phase !== 'pick') return;
      const { d } = geo(); let best = null, bd = Infinity;
      for (const p of ps) { if (p.pick) continue; const dd = Math.hypot(p.x - x, p.y - y); if (dd < bd) { bd = dd; best = p; } }
      if (!best || bd > d * 0.75) return;
      if (best.tgt) {
        best.pick = 'ok'; picked++; fl.t = 0.5; fl.ok = true;
        const dtp = phaseT - lastPick; lastPick = phaseT;
        api.hit(dtp < 1.2 ? 0.9 : dtp < 2.2 ? 0.6 : 0.3);
        if (done) return;
        if (picked >= k) { phase = 'next'; phaseT = 0; status.textContent = _t('Alle gefunden!'); }
      } else {
        best.pick = 'bad'; fl.t = 0.6; fl.ok = false;
        if (!api.error(_t('Falscher Spieler'))) return;
        limit += 1.5;
      }
    },
    timer: () => phase === 'pick' ? { left: limit - phaseT, total: limit } : { left: 1, total: 1, idle: true },
    progress: () => _t('Durchgang {a}/{b}', { a: Math.min(trial + 1, trials), b: trials }),
    probe: () => ({ phase, ps: ps.map((p) => ({ x: p.x, y: p.y, tgt: p.tgt, pick: p.pick })) }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 12) Schiri-Pfiff: bei grüner Fahne sofort tippen, bei Gelb und Rot nicht */
function WhistleGame(area, lvl, api) {
  const need = Math.min(7 + Math.floor(lvl / 3), 11), win = Math.max(0.5, 1.0 - lvl * 0.04), pGo = 0.7;
  const C = mgCanvas(area), status = el('div', 'status-line'); status.textContent = _t('Grün: tippen. Gelb und Rot: nicht tippen!'); area.appendChild(status);
  let t = 0, done = false, got = 0, phase = 'blank', phaseT = 0, wait = 0.9, flag = null, wave = 0;
  const fl = { t: 0, ok: true };
  const FL = { go: '#2fbf5a', yellow: '#f2c230', red: '#e63946' };
  function next() { phase = 'blank'; phaseT = 0; wait = rand(0.55, 1.35); flag = null; }
  function show() { phase = 'flag'; phaseT = 0; const go = Math.random() < pGo; flag = go ? 'go' : Math.random() < 0.5 ? 'yellow' : 'red'; if (go) audio.tone(1900, 1700, 0.12, 0.05); }
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt; wave += dt; if (fl.t > 0) fl.t -= dt;
      if (phase === 'blank' && phaseT >= wait) show();
      else if (phase === 'flag' && phaseT >= win) {
        if (flag === 'go') { fl.t = 0.6; fl.ok = false; if (!api.error(_t('Zu langsam'))) return; }
        else { fl.t = 0.4; fl.ok = true; }
        next();
      } else if (phase === 'done' && phaseT >= 0.25) { if (got >= need) { api.complete(); return; } next(); }
      const { w, h } = C.size(), g = C.g; g.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h * 0.46, s = Math.min(w, h * 1.1) * 0.42;
      g.strokeStyle = '#d9d4c4'; g.lineWidth = Math.max(4, s * 0.04); g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx - s * 0.35, cy + s * 0.6); g.lineTo(cx - s * 0.35, cy - s * 0.55); g.stroke();
      if (flag && phase === 'flag') {
        g.fillStyle = FL[flag]; g.beginPath(); g.moveTo(cx - s * 0.35, cy - s * 0.55);
        for (let i = 0; i <= 10; i++) { const u = i / 10; g.lineTo(cx - s * 0.35 + u * s * 0.85, cy - s * 0.55 + Math.sin(u * 4 + wave * 9) * s * 0.04); }
        for (let i = 10; i >= 0; i--) { const u = i / 10; g.lineTo(cx - s * 0.35 + u * s * 0.85, cy - s * 0.05 + Math.sin(u * 4 + wave * 9) * s * 0.04); }
        g.closePath(); g.fill(); g.lineWidth = 3; g.strokeStyle = '#141020'; g.stroke();
        /* Farbenblind-Hilfe: Haken auf Grün, Kreuz auf Gelb und Rot */
        const mx = cx + s * 0.075, my = cy - s * 0.3 + Math.sin(2 + wave * 9) * s * 0.04, k = s * 0.13;
        g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
        if (flag === 'go') { g.moveTo(mx - k, my); g.lineTo(mx - k * 0.25, my + k * 0.75); g.lineTo(mx + k, my - k * 0.7); }
        else { g.moveTo(mx - k * 0.8, my - k * 0.8); g.lineTo(mx + k * 0.8, my + k * 0.8); g.moveTo(mx + k * 0.8, my - k * 0.8); g.lineTo(mx - k * 0.8, my + k * 0.8); }
        g.strokeStyle = '#141020'; g.lineWidth = Math.max(7, s * 0.075); g.stroke();
        g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(4, s * 0.042); g.stroke();
      } else {
        g.fillStyle = 'rgba(244,241,230,0.12)'; rrect(g, cx - s * 0.35, cy - s * 0.55, s * 0.85, s * 0.5, 6); g.fill();
        cvText(g, '?', cx + s * 0.07, cy - s * 0.3, s * 0.3, 'rgba(244,241,230,0.35)');
      }
      cvFlash(g, w, fl);
    },
    onDown() {
      if (done) return;
      if (phase === 'blank') { fl.t = 0.6; fl.ok = false; if (!api.error(_t('Zu früh getippt'))) return; next(); wait += 0.4; return; }
      if (phase !== 'flag') return;
      if (flag !== 'go') { fl.t = 0.6; fl.ok = false; if (!api.error(flag === 'red' ? _t('Rote Fahne: nicht tippen') : _t('Gelbe Fahne: nicht tippen'))) return; next(); return; }
      const rt = phaseT; got++; fl.t = 0.5; fl.ok = true; phase = 'done'; phaseT = 0;
      if (api.rt) api.rt(rt * 1000);
      api.hit(clamp(1 - (rt - 0.22) / (win - 0.22), 0, 1) * 0.85 + 0.15);
    },
    timer: () => phase === 'flag' ? { left: win - phaseT, total: win } : { left: 1, total: 1, idle: true },
    progress: () => `${got} / ${need}`,
    probe: () => ({ phase, flag, phaseT }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 13) Flugbahn: Wo landet der Ball? Er verschwindet unterwegs. */
function FlightGame(area, lvl, api) {
  const need = Math.min(5 + Math.floor(lvl / 3), 8), seen = Math.max(0.3, 0.55 - lvl * 0.02);
  const C = mgCanvas(area), status = el('div', 'status-line'); area.appendChild(status);
  let t = 0, done = false, got = 0, phase = 'pause', phaseT = 0, sh = null, guess = null;
  const fl = { t: 0, ok: true };
  const geo = () => { const { w, h } = C.size(); return { w, h, gy: h * 0.8, r: clamp(Math.min(w, h) * 0.035, 9, 16), tol: clamp(w * 0.11, 34, 60) * Math.max(0.7, 1.25 - lvl * 0.05) * VENUE_MOD.tap }; };
  function launch() {
    const { w, h, gy } = geo(), left = Math.random() < 0.5, x0 = left ? w * 0.08 : w * 0.92, y0 = gy - 4;
    const land = left ? rand(w * 0.42, w * 0.92) : rand(w * 0.08, w * 0.58), T = rand(1.15, 1.6) - Math.min(lvl, 10) * 0.025;
    const peak = rand(h * 0.12, h * 0.35), grav = 8 * (y0 - peak) / (T * T), vy = -grav * T / 2;
    sh = { x0, y0, vx: (land - x0) / T, vy, grav, T, land }; guess = null;
    phase = 'fly'; phaseT = 0; status.textContent = _t('Wo landet der Ball? Tippe auf die Stelle am Boden.');
  }
  const at = (u) => ({ x: sh.x0 + sh.vx * u, y: sh.y0 + sh.vy * u + 0.5 * sh.grav * u * u });
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt; if (fl.t > 0) fl.t -= dt;
      if (phase === 'pause' && phaseT >= 0.6) launch();
      else if (phase === 'fly' && phaseT >= sh.T + 1.2) { phase = 'show'; phaseT = 0; fl.t = 0.6; fl.ok = false; if (!api.error(_t('Zu spät getippt'))) return; }
      else if (phase === 'show' && phaseT >= 1.1) { if (got >= need) { api.complete(); return; } phase = 'pause'; phaseT = 0; }
      const { w, h, gy, r, tol } = geo(), g = C.g; g.clearRect(0, 0, w, h);
      g.fillStyle = 'rgba(76,184,111,0.18)'; g.fillRect(0, gy, w, h - gy - 30);
      g.strokeStyle = 'rgba(244,241,230,0.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, gy); g.lineTo(w, gy); g.stroke();
      if (!sh) return;
      const vis = phase === 'fly' ? Math.min(phaseT, sh.T * seen) : sh.T;
      g.strokeStyle = 'rgba(255,210,63,0.35)'; g.setLineDash([4, 7]); g.lineWidth = 2; g.beginPath();
      for (let u = 0; u <= vis; u += sh.T / 40) { const p = at(u); u ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); } g.stroke(); g.setLineDash([]);
      if (phase === 'fly' && phaseT < sh.T * seen) { const p = at(phaseT); mgBall(g, p.x, p.y, r); }
      if (phase === 'show') {
        const p = at(Math.min(sh.T, sh.T * (seen + (1 - seen) * Math.min(1, phaseT / 0.5)))); mgBall(g, p.x, Math.min(p.y, gy - r), r);
        g.fillStyle = 'rgba(255,210,63,0.25)'; g.fillRect(sh.land - tol, gy, tol * 2, 8);
      }
      if (guess != null) { g.strokeStyle = guess.ok ? '#4cb86f' : '#e63946'; g.lineWidth = 4; g.beginPath(); g.moveTo(guess.x - 12, gy + 12); g.lineTo(guess.x, gy); g.lineTo(guess.x + 12, gy + 12); g.stroke(); }
      cvFlash(g, w, fl);
    },
    onDown(x) {
      if (done || phase !== 'fly') return;
      const { tol } = geo(), dx = Math.abs(x - sh.land), ok = dx <= tol;
      guess = { x, ok }; phase = 'show'; phaseT = 0; fl.t = 0.6; fl.ok = ok;
      if (ok) { got++; api.hit(clamp(1 - dx / tol, 0, 1) * 0.8 + 0.2); }
      else if (!api.error(_t('Daneben geschätzt'))) return;
    },
    timer: () => phase === 'fly' ? { left: sh.T + 1.2 - phaseT, total: sh.T + 1.2 } : { left: 1, total: 1, idle: true },
    progress: () => `${got} / ${need}`,
    probe: () => ({ phase, land: sh ? sh.land : null }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 14) Rundumblick: in die Mitte schauen und den Mitspieler am Rand erkennen */
function GlanceGame(area, lvl, api) {
  const trials = Math.min(6 + Math.floor(lvl / 3), 9), flashT = Math.max(0.16, 0.6 - lvl * 0.04), dual = lvl >= 2, decoys = lvl >= 5 ? Math.min(2 + Math.floor((lvl - 5) / 2), 5) : 0;
  const C = mgCanvas(area), status = el('div', 'status-line'); area.appendChild(status);
  let t = 0, done = false, trial = 0, phase = 'pause', phaseT = 0, pos = 0, center = 0, step = 0, limit = 0, others = [], mark = null;
  const fl = { t: 0, ok: true };
  const SYM = ['⚽', '👟'], SYMN = ['Ball', 'Schuh'];
  const spots = () => { const { w, h } = C.size(), rx = w * 0.38, ry = (h - 30) * 0.4, cx = w / 2, cy = (h - 30) / 2; return [...Array(8)].map((_, i) => { const a = -Math.PI / 2 + i * Math.PI / 4; return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry }; }); };
  const btns = () => { const { w, h } = C.size(), bw = Math.min(110, w * 0.26), bh = 52, cy = (h - 30) / 2; return [0, 1].map((i) => ({ x: w / 2 + (i ? 8 : -bw - 8), y: cy - bh / 2, w: bw, h: bh, label: `${SYM[i]} ${_t(SYMN[i])}`, i })); };
  function begin() {
    pos = Math.floor(Math.random() * 8); center = Math.floor(Math.random() * 2); others = [];
    const pool = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => i !== pos).sort(() => Math.random() - 0.5); others = pool.slice(0, decoys);
    phase = 'fix'; phaseT = 0; mark = null; step = 0; status.textContent = _t('Schau auf die Mitte');
  }
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt; if (fl.t > 0) fl.t -= dt;
      if (phase === 'pause' && phaseT >= 0.5) begin();
      else if (phase === 'fix' && phaseT >= 0.7) { phase = 'flash'; phaseT = 0; }
      else if (phase === 'flash' && phaseT >= flashT) { phase = 'mask'; phaseT = 0; }
      else if (phase === 'mask' && phaseT >= 0.18) { phase = 'answer'; phaseT = 0; limit = dual ? 6 : 4; status.textContent = _t('Wo war dein Mitspieler?'); }
      else if (phase === 'answer' && phaseT >= limit) { api.timeout(); return; }
      else if (phase === 'next' && phaseT >= 0.7) { trial++; if (trial >= trials) { api.complete(); return; } phase = 'pause'; phaseT = 0; }
      const { w, h } = C.size(), g = C.g, S = spots(), d = clamp(Math.min(w, h) * 0.12, 32, 48), cx = w / 2, cy = (h - 30) / 2; g.clearRect(0, 0, w, h);
      for (const p of S) { g.strokeStyle = 'rgba(244,241,230,0.16)'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, d * 0.62, 0, 7); g.stroke(); }
      if (phase !== 'answer' || step === 0) { g.fillStyle = 'rgba(244,241,230,0.08)'; g.beginPath(); g.arc(cx, cy, d * 0.9, 0, 7); g.fill(); }
      if (phase === 'fix') cvText(g, '+', cx, cy, d * 0.9, 'rgba(244,241,230,0.7)');
      if (phase === 'flash') {
        cvText(g, SYM[center], cx, cy + 2, d * 0.95, '#fff', 400, 'sans-serif');
        drawShirt(g, S[pos].x, S[pos].y, d, myColor());
        for (const o of others) drawShirt(g, S[o].x, S[o].y, d, rivalColor());
      }
      if (phase === 'mask') for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(244,241,230,${rand(0.05, 0.25)})`; g.fillRect(rand(0, w), rand(0, h - 30), rand(6, 18), rand(6, 18)); }
      if (phase === 'answer' && step === 1) for (const b of btns()) cvBtn(g, b);
      if (mark) { g.strokeStyle = mark.ok ? '#4cb86f' : '#e63946'; g.lineWidth = 4; g.beginPath(); g.arc(S[mark.i].x, S[mark.i].y, d * 0.62, 0, 7); g.stroke(); }
      if (phase === 'next' || (phase === 'answer' && mark && !mark.ok)) drawShirt(g, S[pos].x, S[pos].y, d * 0.8, myColor());
      cvFlash(g, w, fl);
    },
    onDown(x, y) {
      if (done || phase !== 'answer') return;
      const { w, h } = C.size(), S = spots(), d = clamp(Math.min(w, h) * 0.12, 32, 48);
      if (step === 0) {
        let bi = -1, bd = Infinity; S.forEach((p, i) => { const dd = Math.hypot(p.x - x, p.y - y); if (dd < bd) { bd = dd; bi = i; } });
        if (bd > d * 1.1) return;
        const ok = bi === pos; mark = { i: bi, ok }; fl.t = 0.5; fl.ok = ok;
        if (ok) api.hit(phaseT < 1.2 ? 0.9 : phaseT < 2.2 ? 0.6 : 0.3);
        else if (!api.error(_t('Falsche Stelle'))) return;
        if (done) return;
        if (dual) { step = 1; status.textContent = _t('Und was war in der Mitte?'); } else { phase = 'next'; phaseT = 0; }
        return;
      }
      const b = btns().find((bb) => inBtn(bb, x, y)); if (!b) return;
      const ok = b.i === center; fl.t = 0.5; fl.ok = ok;
      if (ok) api.hit(0.8); else if (!api.error(_t('Mitte falsch erkannt'))) return;
      if (done) return;
      phase = 'next'; phaseT = 0;
    },
    timer: () => phase === 'answer' ? { left: limit - phaseT, total: limit } : { left: 1, total: 1, idle: true },
    progress: () => _t('Blick {a}/{b}', { a: Math.min(trial + 1, trials), b: trials }),
    probe: () => { const S = spots(); return { phase, step, pos: S[pos], center, btn: btns()[center] }; },
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 15) Regelwechsel: Trikots nach Team oder nach Nummer sortieren – der Schiri sagt, wonach */
function SwitchGame(area, lvl, api) {
  const need = Math.min(10 + Math.floor(lvl / 2), 16), per = Math.max(1.6, 3.4 - lvl * 0.13), keepMax = lvl < 3 ? 4 : lvl < 6 ? 3 : 2;
  const C = mgCanvas(area), status = el('div', 'status-line'); area.appendChild(status);
  let t = 0, done = false, got = 0, phase = 'pause', phaseT = 0, rule = 0, keep = 0, item = null, answered = -1, ruleShow = 0;
  const fl = { t: 0, ok: true };
  const RULES = [{ name: 'TEAM', col: '#1f6fd6', a: 'Unser Team', b: 'Gegner' }, { name: 'NUMMER', col: '#7a4fd4', a: 'Unter 5', b: 'Über 5' }];
  const btns = () => { const { w, h } = C.size(), bh = 58, y = h - 30 - bh - 8, bw = (w - 30) / 2; return [{ x: 10, y, w: bw, h: bh, i: 0 }, { x: 20 + bw, y, w: bw, h: bh, i: 1 }]; };
  function nextItem() {
    if (keep <= 0) { const nr = got === 0 ? 0 : Math.random() < 0.75 ? 1 - rule : rule; if (nr !== rule || got === 0) ruleShow = 0.6; rule = nr; keep = 1 + Math.floor(Math.random() * keepMax); }
    keep--;
    let num; do { num = 1 + Math.floor(Math.random() * 9); } while (num === 5);
    item = { own: Math.random() < 0.5, num }; answered = -1; phase = 'item'; phaseT = 0;
    status.textContent = _t('Sortiere nach der Regel oben');
  }
  const correct = () => (rule === 0 ? (item.own ? 0 : 1) : (item.num < 5 ? 0 : 1));
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt; if (fl.t > 0) fl.t -= dt; if (ruleShow > 0) ruleShow -= dt;
      if (phase === 'pause' && phaseT >= 0.5) nextItem();
      else if (phase === 'item' && phaseT >= per + (ruleShow > 0 ? 0.6 : 0)) { fl.t = 0.6; fl.ok = false; phase = 'gap'; phaseT = 0; if (!api.error(_t('Zu langsam'))) return; }
      else if (phase === 'gap' && phaseT >= 0.35) { if (got >= need) { api.complete(); return; } nextItem(); }
      const { w, h } = C.size(), g = C.g; g.clearRect(0, 0, w, h);
      const R = RULES[rule], pulse = ruleShow > 0 ? 1 + ruleShow * 0.25 : 1, rw = Math.min(w * 0.6, 220) * pulse, rh = 44 * pulse;
      rrect(g, w / 2 - rw / 2, 12, rw, rh, 12); g.fillStyle = R.col; g.fill();
      cvText(g, _t('Regel: {r}', { r: _t(R.name) }), w / 2, 12 + rh / 2 + 1, 24 * pulse, '#fff');
      if (item && (phase === 'item' || phase === 'gap')) {
        const s = Math.min(w * 0.36, (h - 200) * 0.9, 150), cy = 12 + 44 + (h - 30 - 58 - 8 - 56) / 2 + 4;
        drawShirt(g, w / 2, cy, s, item.own ? myColor() : rivalColor());
        const ink = luminance(item.own ? myColor() : rivalColor()) > 0.62 ? '#1b1f33' : '#ffffff';
        cvText(g, String(item.num), w / 2, cy + s * 0.13, s * 0.38, ink, 900);
      }
      btns().forEach((b) => cvBtn(g, Object.assign(b, { label: _t(b.i ? R.b : R.a), state: answered === b.i ? (fl.ok ? 'ok' : 'bad') : '' })));
      cvFlash(g, w, fl);
    },
    onDown(x, y) {
      if (done || phase !== 'item') return;
      const b = btns().find((bb) => inBtn(bb, x, y)); if (!b) return;
      answered = b.i; const ok = b.i === correct(); fl.t = 0.5; fl.ok = ok; const rtt = phaseT;
      phase = 'gap'; phaseT = 0;
      if (ok) { got++; api.hit(rtt < per * 0.4 ? 0.9 : rtt < per * 0.7 ? 0.6 : 0.3); }
      else if (!api.error(rule === 0 ? _t('Falsches Team') : _t('Falsche Nummer'))) return;
    },
    timer: () => phase === 'item' ? { left: per - phaseT, total: per } : { left: 1, total: 1, idle: true },
    progress: () => `${got} / ${need}`,
    probe: () => ({ phase, ans: item ? correct() : -1, btns: btns() }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 16) Anzeigetafel rechnen: kurze Rechenaufgaben rund ums Spiel */
function mathTask(lvl) {
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const kinds = lvl < 3 ? ['sum', 'extra'] : lvl < 6 ? ['sum', 'extra', 'diff', 'add'] : ['diff', 'add', 'half2', 'points', 'shots'];
  const k = kinds[Math.floor(Math.random() * kinds.length)];
  let a, b, top, q, ans;
  switch (k) {
    case 'sum': a = R(0, lvl < 2 ? 4 : 6); b = R(0, lvl < 2 ? 4 : 6); top = `${a} : ${b}`; q = 'Wie viele Tore insgesamt?'; ans = a + b; break;
    case 'extra': a = R(lvl < 2 ? 40 : 80, lvl < 2 ? 45 : 90); b = R(2, 7); top = `${a}' + ${b}`; q = 'Nachspielzeit: Welche Minute am Ende?'; ans = a + b; break;
    case 'diff': a = R(3, 9); b = R(0, a - 1); top = `${a} : ${b}`; q = 'Wie viele Tore Vorsprung?'; ans = a - b; break;
    case 'add': a = R(11, 49); b = R(12, 39); top = `${a}' + ${b}`; q = 'In welcher Minute ist das?'; ans = a + b; break;
    case 'half2': a = R(52, 89); top = `${a}'`; q = 'Wie viele Minuten der 2. Halbzeit sind gespielt?'; ans = a - 45; break;
    case 'points': a = R(2, 7); b = R(0, 4); top = LANG === 'en' ? `${a} W · ${b} D` : `${a} S · ${b} U`; q = 'Sieg 3 Punkte, Unentschieden 1: Wie viele Punkte?'; ans = a * 3 + b; break;
    default: a = R(3, 8); b = R(3, 9); top = `${a} × ${b}`; q = 'Spieler mal Schüsse: Wie viele Schüsse insgesamt?'; ans = a * b;
  }
  const opts = new Set([ans]); const near = [1, -1, 2, -2, 10, -10, 3];
  while (opts.size < 4) { const o = ans + near[Math.floor(Math.random() * near.length)] * (Math.random() < 0.8 ? 1 : 2); if (o >= 0) opts.add(o); }
  return { top, q, ans, opts: [...opts].sort(() => Math.random() - 0.5) };
}
function MathGame(area, lvl, api) {
  const need = Math.min(6 + Math.floor(lvl / 3), 10), per = Math.max(4.5, 9 - lvl * 0.35);
  const C = mgCanvas(area), status = el('div', 'status-line'); status.textContent = _t('Tippe das richtige Ergebnis'); area.appendChild(status);
  let t = 0, done = false, got = 0, phase = 'pause', phaseT = 0, task = null, answered = -1;
  const fl = { t: 0, ok: true };
  const btns = () => { const { w, h } = C.size(), bh = 56, bw = (w - 30) / 2, y2 = h - 30 - bh - 6, y1 = y2 - bh - 10; return [0, 1, 2, 3].map((i) => ({ x: i % 2 ? 20 + bw : 10, y: i < 2 ? y1 : y2, w: bw, h: bh, i })); };
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt; if (fl.t > 0) fl.t -= dt;
      if (phase === 'pause' && phaseT >= 0.4) { task = mathTask(lvl); answered = -1; phase = 'ask'; phaseT = 0; }
      else if (phase === 'ask' && phaseT >= per) { phase = 'gap'; phaseT = 0; fl.t = 0.6; fl.ok = false; if (!api.error(_t('Zu langsam'))) return; }
      else if (phase === 'gap' && phaseT >= 0.7) { if (got >= need) { api.complete(); return; } phase = 'pause'; phaseT = 0; }
      const { w, h } = C.size(), g = C.g; g.clearRect(0, 0, w, h);
      if (!task) return;
      const bt = btns(), by = bt[0].y, bw = Math.min(w - 20, 360), bh = Math.min(96, (by - 20) * 0.55);
      rrect(g, w / 2 - bw / 2, 10, bw, bh, 12); g.fillStyle = '#0b0d1a'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#ffd23f'; g.stroke();
      cvText(g, task.top, w / 2, 10 + bh / 2 + 2, bh * 0.55, '#ffd23f', 900);
      g.font = `700 ${Math.round(clamp(w * 0.045, 14, 19))}px ${FONT_B}`; g.fillStyle = '#f4f1e6'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const qtxt = _t(task.q), words = qtxt.split(' '), lines = []; let cur = '';
      for (const wd of words) { const tryS = cur ? cur + ' ' + wd : wd; if (g.measureText(tryS).width > w - 30 && cur) { lines.push(cur); cur = wd; } else cur = tryS; } lines.push(cur);
      const qy = 10 + bh + (by - 10 - bh) / 2 - (lines.length - 1) * 11; lines.forEach((l, i) => g.fillText(l, w / 2, qy + i * 22));
      bt.forEach((b) => cvBtn(g, Object.assign(b, { label: String(task.opts[b.i]), state: phase === 'gap' && (task.opts[b.i] === task.ans ? 'ok' : answered === b.i ? 'bad' : '') || '' })));
      cvFlash(g, w, fl);
    },
    onDown(x, y) {
      if (done || phase !== 'ask') return;
      const b = btns().find((bb) => inBtn(bb, x, y)); if (!b) return;
      answered = b.i; const ok = task.opts[b.i] === task.ans, rtt = phaseT; fl.t = 0.5; fl.ok = ok; phase = 'gap'; phaseT = 0;
      if (ok) { got++; api.hit(rtt < per * 0.35 ? 0.9 : rtt < per * 0.65 ? 0.6 : 0.3); }
      else if (!api.error(_t('Falsch gerechnet'))) return;
    },
    timer: () => phase === 'ask' ? { left: per - phaseT, total: per } : { left: 1, total: 1, idle: true },
    progress: () => `${got} / ${need}`,
    probe: () => ({ phase, btn: task ? btns()[task.opts.indexOf(task.ans)] : null }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 17) Eins gegen Eins: Kick von oben gegen den Computer, drei Gegner-Stufen */
const KICK_TIERS = [
  { name: 'Kreisliga', spd: 0.4, think: 0.45, aim: 0.6, shot: 0.8, press: 0.2, sloppy: 0.5 },
  { name: 'Profiliga', spd: 0.56, think: 0.26, aim: 0.35, shot: 0.95, press: 0.5, sloppy: 0.28 },
  { name: 'Weltklasse', spd: 0.72, think: 0.13, aim: 0.15, shot: 1.1, press: 0.8, sloppy: 0.1 }
];
const kickTier = (lvl) => (lvl < 5 ? 0 : lvl < 10 ? 1 : 2);
function KickGame(area, lvl, api) {
  const tier = KICK_TIERS[kickTier(lvl)], fine = 1 + (lvl % 5) * 0.03, need = lvl < 3 ? 1 : 2, total = 22 + need * 8;
  const C = mgCanvas(area), status = el('div', 'status-line'); area.appendChild(status);
  status.textContent = _t('Gegner: {n} · Lauf in den Ball!', { n: _t(tier.name) });
  let t = 0, done = false, goals = 0, against = 0, phase = 'ready', phaseT = 0, lastGoal = 0, tgt = null, lastFor = null, lastTouch = 0;
  const net = { t: 0, top: true }; // zitterndes Netz nach einem Tor
  const fl = { t: 0, ok: true };
  const me = { x: 0, y: 0, vx: 0, vy: 0 }, ai = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, think: 0, side: 1 }, ball = { x: 0, y: 0, vx: 0, vy: 0 };
  const geo = () => {
    const { w, h } = C.size(), u = Math.min(w, h);
    const top = Math.max(18, h * 0.06), bot = h - Math.max(30, h * 0.09), left = Math.max(10, w * 0.03), right = w - Math.max(10, w * 0.03);
    return { w, h, u, top, bot, left, right, pr: clamp(u * 0.055, 13, 30), br: clamp(u * 0.03, 8, 15), gw: clamp((right - left) * 0.44, 90, 300), vmax: u * 1.15, cx: (left + right) / 2 };
  };
  function kickoff() {
    const { cx, top, bot } = geo(), mid = (top + bot) / 2;
    Object.assign(me, { x: cx, y: lerp(mid, bot, 0.55), vx: 0, vy: 0 });
    Object.assign(ai, { x: cx, y: lerp(mid, top, 0.55), vx: 0, vy: 0, tx: cx, ty: lerp(mid, top, 0.55), think: 0, side: Math.random() < 0.5 ? -1 : 1 });
    /* Anstoß: wer das Gegentor bekam, bekommt den Ball leicht zugespielt */
    Object.assign(ball, { x: cx, y: mid, vx: 0, vy: lastFor === 'me' ? -1 : lastFor === 'ai' ? 1 : 0 });
    tgt = null; phase = 'ready'; phaseT = 0;
  }
  function aiPlan() {
    const { cx, top, bot, gw, pr, br } = geo();
    const aimX = cx + rand(-1, 1) * gw * 0.5 * tier.aim, aimY = bot + 40;
    let dx = aimX - ball.x, dy = aimY - ball.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    const mid = (top + bot) / 2, ballMine = ball.y > mid + (bot - top) * 0.12 * (1 - tier.press);
    if (ballMine && Math.hypot(ball.x - ai.x, ball.y - ai.y) > pr * 5) {
      /* zurück vors eigene Tor, zwischen Ball und Tor */
      ai.tx = lerp(cx, ball.x, 0.55) + rand(-1, 1) * gw * tier.sloppy; ai.ty = top + (ball.y - top) * 0.3; return;
    }
    const behind = (ai.x - ball.x) * dx + (ai.y - ball.y) * dy; // > 0: der Computer steht zwischen Ball und Ziel
    if (behind > -pr * 0.3) { ai.tx = ball.x - dx * pr * 2.4 + (-dy) * pr * 1.6 * ai.side; ai.ty = ball.y - dy * pr * 2.4 + dx * pr * 1.6 * ai.side; }
    else { ai.tx = ball.x + dx * (pr + br) * 0.6; ai.ty = ball.y + dy * (pr + br) * 0.6; }
  }
  function steer(p, tx, ty, vmax, dt) {
    let dx = tx - p.x, dy = ty - p.y; const d = Math.hypot(dx, dy);
    const sp = Math.min(vmax, d * 7); const wx = d > 0.5 ? dx / d * sp : 0, wy = d > 0.5 ? dy / d * sp : 0, k = Math.min(1, dt * 11);
    p.vx += (wx - p.vx) * k; p.vy += (wy - p.vy) * k;
  }
  function bump(p, power) {
    const { pr, br } = geo(); const dx = ball.x - p.x, dy = ball.y - p.y, d = Math.hypot(dx, dy), min = pr + br;
    if (d >= min || d === 0) return false;
    const nx = dx / d, ny = dy / d; ball.x = p.x + nx * min; ball.y = p.y + ny * min;
    const vn = (ball.vx - p.vx) * nx + (ball.vy - p.vy) * ny;
    if (vn < 0) { ball.vx -= 1.6 * vn * nx; ball.vy -= 1.6 * vn * ny; }
    const sp = Math.hypot(p.vx, p.vy); ball.vx += nx * sp * 0.35 * power; ball.vy += ny * sp * 0.35 * power;
    return true;
  }
  function goal(forMe) {
    lastFor = forMe ? 'ai' : 'me'; // wer das Tor kassiert, stößt an
    if (forMe) {
      goals++; fl.t = 0.6; fl.ok = true; net.t = 1; net.top = true; audio.cheer(); buzz([30, 40, 60]);
      const took = t - lastGoal; lastGoal = t;
      api.hit(took < 6 ? 0.95 : took < 12 ? 0.65 : 0.35);
      if (done) return;
      if (goals >= need) { phase = 'won'; phaseT = 0; return; }
      kickoff();
    } else {
      against++; fl.t = 0.7; fl.ok = false; net.t = 1; net.top = false; audio.conceded(); buzz(140);
      if (!api.error(_t('Gegentor'))) return;
      kickoff();
    }
  }
  function step(dt) {
    const g = geo(), { left, right, top, bot, pr, br, gw, cx, vmax } = g;
    if (tgt) steer(me, tgt.x, tgt.y, vmax, dt); else { me.vx *= Math.pow(0.02, dt); me.vy *= Math.pow(0.02, dt); }
    ai.think -= dt; if (ai.think <= 0) { ai.think = tier.think * rand(0.8, 1.2); aiPlan(); }
    steer(ai, ai.tx, ai.ty, vmax * tier.spd * fine, dt);
    for (const p of [me, ai]) {
      p.x = clamp(p.x + p.vx * dt, left + pr, right - pr); p.y = clamp(p.y + p.vy * dt, top + pr, bot - pr);
    }
    const dx = ai.x - me.x, dy = ai.y - me.y, dd = Math.hypot(dx, dy) || 1, mn = pr * 2;
    if (dd < mn) { const push = (mn - dd) / 2, ux = dx / dd, uy = dy / dd; me.x -= ux * push; me.y -= uy * push; ai.x += ux * push; ai.y += uy * push; }
    if (bump(me, 1.4) && t - lastTouch > 0.18) { lastTouch = t; audio.kick(0.5); } if (bump(ai, tier.shot) && t - lastTouch > 0.18) { lastTouch = t; audio.kick(0.2); }
    const fr = Math.pow(0.5, dt); ball.vx *= fr; ball.vy *= fr;
    const vb = Math.hypot(ball.vx, ball.vy), cap = vmax * 2.2; if (vb > cap) { ball.vx *= cap / vb; ball.vy *= cap / vb; }
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    if (ball.x < left + br) { ball.x = left + br; ball.vx = Math.abs(ball.vx) * 0.8; }
    if (ball.x > right - br) { ball.x = right - br; ball.vx = -Math.abs(ball.vx) * 0.8; }
    const inMouth = Math.abs(ball.x - cx) < gw / 2 - br * 0.3;
    if (ball.y < top + br && !inMouth) { ball.y = top + br; ball.vy = Math.abs(ball.vy) * 0.8; }
    if (ball.y > bot - br && !inMouth) { ball.y = bot - br; ball.vy = -Math.abs(ball.vy) * 0.8; }
    if (inMouth && ball.y < top - br * 0.2) { goal(true); return; }
    if (inMouth && ball.y > bot + br * 0.2) { goal(false); }
  }
  function draw() {
    const { w, h, left, right, top, bot, pr, br, gw, cx } = geo(), gr = C.g; gr.clearRect(0, 0, w, h);
    const mid = (top + bot) / 2;
    gr.strokeStyle = 'rgba(255,255,255,0.55)'; gr.lineWidth = 2;
    gr.strokeRect(left, top, right - left, bot - top);
    gr.beginPath(); gr.moveTo(left, mid); gr.lineTo(right, mid); gr.stroke();
    gr.beginPath(); gr.arc(cx, mid, Math.min(right - left, bot - top) * 0.13, 0, Math.PI * 2); gr.stroke();
    const bw = gw * 1.7, bh = (bot - top) * 0.12;
    gr.strokeRect(cx - bw / 2, top, bw, bh); gr.strokeRect(cx - bw / 2, bot - bh, bw, bh);
    for (const [y0, dir, col] of [[top, -1, 'rgba(255,210,63,0.9)'], [bot, 1, 'rgba(244,241,230,0.9)']]) {
      const depth = Math.min(16, (dir < 0 ? top : h - bot) - 4);
      gr.fillStyle = 'rgba(11,13,26,0.45)'; gr.fillRect(cx - gw / 2, dir < 0 ? y0 - depth : y0, gw, depth);
      gr.strokeStyle = 'rgba(255,255,255,0.25)'; gr.lineWidth = 1;
      const shake = net.t > 0 && net.top === (dir < 0) ? net.t : 0; // Netz zittert nach einem Tor
      for (let x = cx - gw / 2; x <= cx + gw / 2; x += 8) { const o = shake ? Math.sin(x * 0.6 + t * 45) * shake * 3 : 0; gr.beginPath(); gr.moveTo(x, y0); gr.quadraticCurveTo(x + o, y0 + dir * depth * 0.6, x + o * 0.5, y0 + dir * depth); gr.stroke(); }
      gr.strokeStyle = col; gr.lineWidth = 4; gr.beginPath(); gr.moveTo(cx - gw / 2, y0); gr.lineTo(cx + gw / 2, y0); gr.stroke();
    }
    const disc = (p, col, label) => {
      gr.fillStyle = 'rgba(0,0,0,0.25)'; gr.beginPath(); gr.ellipse(p.x + 2, p.y + 4, pr, pr * 0.92, 0, 0, Math.PI * 2); gr.fill();
      gr.fillStyle = col; gr.beginPath(); gr.arc(p.x, p.y, pr, 0, Math.PI * 2); gr.fill();
      gr.lineWidth = 3; gr.strokeStyle = '#f4f1e6'; gr.stroke();
      cvText(gr, label, p.x, p.y + 1, pr * 0.9, luminance(col) > 0.6 ? '#141020' : '#f4f1e6', 900);
    };
    if (tgt && phase === 'play') { gr.strokeStyle = 'rgba(255,210,63,0.5)'; gr.lineWidth = 2; gr.beginPath(); gr.arc(tgt.x, tgt.y, 8, 0, Math.PI * 2); gr.stroke(); }
    disc(ai, rivalColor(), _t('KI')); disc(me, myColor(), String(player.number));
    mgBall(gr, ball.x, ball.y, br);
    const fs = Math.round(clamp(w * 0.04, 12, 16)), score = `${_t('Du')} ${goals} : ${against} ${_t(tier.name)}`;
    gr.font = `800 ${fs}px ${FONT_B}`; gr.textAlign = 'left'; gr.textBaseline = 'middle';
    const sw = gr.measureText(score).width + 16, sy = (top + bot) / 2 - fs * 0.9 - Math.min(right - left, bot - top) * 0.13 - 8;
    gr.fillStyle = 'rgba(11,13,26,0.7)'; rrect(gr, left + 6, sy - fs * 0.8, sw, fs * 1.6, fs * 0.8); gr.fill();
    gr.fillStyle = '#f4f1e6'; gr.fillText(score, left + 14, sy);
    if (phase === 'ready') cvText(gr, _t('Anstoß'), cx, mid - pr * 2.2, clamp(w * 0.07, 20, 34), '#ffd23f', 900);
    if (phase === 'won') cvText(gr, _t('Tor!'), cx, mid, clamp(w * 0.1, 26, 48), '#ffd23f', 900);
    cvFlash(gr, w, fl);
  }
  kickoff();
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt; if (fl.t > 0) fl.t -= dt; if (net.t > 0) net.t = Math.max(0, net.t - dt * 1.4);
      if (phase === 'ready' && phaseT >= 0.7) { phase = 'play'; phaseT = 0; }
      else if (phase === 'play') {
        const n = Math.max(1, Math.ceil(dt / 0.01)); for (let i = 0; i < n && phase === 'play' && !done; i++) step(dt / n);
        if (done) return;
      } else if (phase === 'won' && phaseT >= 0.8) { api.complete(); return; }
      if (phase !== 'won' && t >= total) { api.timeout(); return; }
      draw();
    },
    onDown(x, y) { if (!done) tgt = { x, y }; },
    onMove(x, y) { if (!done && tgt) tgt = { x, y }; },
    onUp() {},
    timer: () => ({ left: total - t, total }),
    progress: () => `${goals} / ${need}`,
    probe: () => ({ phase, me: { x: me.x, y: me.y }, ai: { x: ai.x, y: ai.y }, ball: { x: ball.x, y: ball.y }, g: geo(), tier: tier.name }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 18) Torwart-Reflex: Handschuhe wehren Bälle ab, wie Pong, immer schneller und mit Effet */
function drawGloves(g, x, y, gw, col) {
  const hw = gw / 2, s = hw / 46;
  for (const side of [-1, 1]) {
    g.save(); g.translate(x + side * hw * 0.5, y); g.scale(side * s, s);
    /* Handschuh von oben: Stulpe, Handfläche, vier Finger, Daumen nach innen */
    const grd = g.createLinearGradient(0, -30, 0, 26); grd.addColorStop(0, '#fbfaf5'); grd.addColorStop(1, '#d6d2c4');
    g.fillStyle = col; rrect(g, -18, 8, 36, 16, 6); g.fill();
    g.fillStyle = '#ffd23f'; g.fillRect(-18, 13, 36, 4);
    g.fillStyle = grd; rrect(g, -20, -12, 40, 24, 9); g.fill();
    for (let i = 0; i < 4; i++) { rrect(g, -19 + i * 10, -32 + Math.abs(i - 1.5) * 3, 9, 24, 4.5); g.fill(); }
    g.save(); g.translate(-21, 0); g.rotate(-0.7); rrect(g, -5, -16, 10, 22, 5); g.fill(); g.restore();
    g.strokeStyle = col; g.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-14.5 + i * 10, -26 + Math.abs(i - 1.5) * 3); g.lineTo(-14.5 + i * 10, -14); g.stroke(); }
    g.strokeStyle = 'rgba(20,16,32,0.55)'; g.lineWidth = 1.5; rrect(g, -20, -12, 40, 24, 9); g.stroke();
    g.restore();
  }
}
function KeeperGame(area, lvl, api) {
  const need = Math.min(6 + Math.floor(lvl / 2), 12), total = need * 3.4 + 6;
  const C = mgCanvas(area), status = el('div', 'status-line'); status.textContent = _t('Wische, um die Handschuhe zu bewegen'); area.appendChild(status);
  let t = 0, done = false, saves = 0, phase = 'serve', phaseT = 0, hand = null, glow = 0;
  const fl = { t: 0, ok: true }, trail = [];
  const b = { x: 0, y: 0, vx: 0, vy: 0, spin: 0, sp: 0 };
  const geo = () => {
    const { w, h } = C.size(), u = Math.min(w, h);
    return { w, h, gy: h - Math.max(48, h * 0.16), top: Math.max(26, h * 0.1), gw: clamp(w * (0.3 - Math.min(lvl, 14) * 0.006), 86, 210), br: clamp(u * 0.032, 9, 16), base: h * (0.62 + Math.min(lvl, 14) * 0.05) };
  };
  function serve() {
    const { w, top, base } = geo();
    const spinMax = Math.min(lvl, 14) * 0.045 + 0.12;
    b.x = rand(w * 0.2, w * 0.8); b.y = top; b.sp = base * (1 + saves * 0.05);
    const ang = rand(-0.45, 0.45); b.vx = Math.sin(ang) * b.sp; b.vy = Math.cos(ang) * b.sp;
    b.spin = rand(-1, 1) * spinMax * b.sp; trail.length = 0; phase = 'fly'; phaseT = 0;
  }
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt; glow = Math.max(0, glow - dt * 3); if (fl.t > 0) fl.t -= dt;
      const { w, h, gy, top, gw, br } = geo();
      if (!hand) hand = { x: w / 2, tx: w / 2 };
      hand.x += (hand.tx - hand.x) * Math.min(1, dt * 22); hand.x = clamp(hand.x, gw / 2, w - gw / 2);
      if (phase === 'serve' && phaseT >= 0.6) serve();
      else if (phase === 'fly') {
        const n = Math.max(1, Math.ceil(dt / 0.01));
        for (let i = 0; i < n; i++) {
          const d = dt / n;
          b.vx += b.spin * d * (b.vy > 0 ? 1 : -0.5); b.x += b.vx * d; b.y += b.vy * d;
          if (b.x < br) { b.x = br; b.vx = Math.abs(b.vx); b.spin *= -0.6; }
          if (b.x > w - br) { b.x = w - br; b.vx = -Math.abs(b.vx); b.spin *= -0.6; }
          if (b.vy < 0 && b.y < top) { /* der Stürmer schießt sofort zurück */
            b.y = top; const sp = Math.hypot(b.vx, b.vy); b.vy = Math.abs(b.vy); b.spin = rand(-1, 1) * (Math.min(lvl, 14) * 0.045 + 0.12) * sp; b.vx = clamp(b.vx + rand(-0.3, 0.3) * sp, -sp * 0.6, sp * 0.6);
          }
          if (b.vy > 0 && b.y >= gy - br && b.y < gy + br * 0.6) {
            const off = (b.x - hand.x) / (gw / 2 + br * 0.6);
            if (Math.abs(off) <= 1) {
              saves++; glow = 1; fl.t = 0.5; fl.ok = true; b.y = gy - br;
              const sp = Math.hypot(b.vx, b.vy) * 1.06; const ang = off * 0.9;
              b.vx = Math.sin(ang) * sp; b.vy = -Math.cos(ang) * sp; b.spin *= 0.3;
              audio.save(); buzz(25);
              api.hit(clamp(1 - Math.abs(off), 0, 1) * 0.8 + 0.2);
              if (done) return;
              if (saves >= need) { phase = 'won'; phaseT = 0; break; }
            }
          }
          if (b.y > h + br) { fl.t = 0.7; fl.ok = false; phase = 'serve'; phaseT = 0; audio.conceded(); buzz(140); if (!api.error(_t('Ball im Tor'))) return; break; }
        }
        trail.push([b.x, b.y]); if (trail.length > 14) trail.shift();
      } else if (phase === 'won' && phaseT >= 0.5) { api.complete(); return; }
      if (phase !== 'won' && t >= total) { api.timeout(); return; }
      const g = C.g; g.clearRect(0, 0, w, h);
      /* Strafraum und Tor */
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2;
      g.strokeRect(w * 0.12, gy - (gy - top) * 0.55, w * 0.76, (h - gy) + (gy - top) * 0.55 + 4);
      g.fillStyle = 'rgba(11,13,26,0.35)'; g.fillRect(w * 0.08, gy + 14, w * 0.84, h - gy - 14);
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1;
      for (let x = w * 0.08; x <= w * 0.92; x += 10) { g.beginPath(); g.moveTo(x, gy + 14); g.lineTo(x, h); g.stroke(); }
      g.strokeStyle = '#f4f1e6'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.08, h); g.lineTo(w * 0.08, gy + 14); g.lineTo(w * 0.92, gy + 14); g.lineTo(w * 0.92, h); g.stroke();
      /* Stürmer oben */
      g.fillStyle = rgba(rivalColor(), 0.9); g.beginPath(); g.arc(clamp(b.x, 20, w - 20), top - 10, 9, 0, Math.PI * 2); g.fill();
      if (phase === 'fly' || phase === 'won') {
        trail.forEach(([x, y], i) => { g.fillStyle = `rgba(255,210,63,${(i / trail.length) * 0.35})`; g.beginPath(); g.arc(x, y, br * (0.4 + i / trail.length * 0.5), 0, Math.PI * 2); g.fill(); });
        mgBall(g, b.x, b.y, br);
      }
      if (glow > 0) { g.fillStyle = `rgba(255,210,63,${glow * 0.35})`; g.beginPath(); g.ellipse(hand.x, gy, gw * 0.7, 30, 0, 0, Math.PI * 2); g.fill(); }
      drawGloves(g, hand.x, gy + 6, gw, myColor());
      cvFlash(g, w, fl);
    },
    onDown(x) { if (!done && hand) hand.tx = x; },
    onMove(x) { if (!done && hand) hand.tx = x; },
    onUp() {},
    timer: () => ({ left: total - t, total }),
    progress: () => `${saves} / ${need}`,
    probe: () => ({ phase, b: { x: b.x, y: b.y, vx: b.vx, vy: b.vy }, hand: hand && hand.x, g: geo() }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* Torwart-Trikot: neutrales Grau, damit es weder Mitspieler noch Gegner ist */
const KEEPER_COL = '#3a3f4b';
/* Kleiner Grasspritzer auf der Leinwand (Treffer, Schuss) */
function grassBurst(list, x, y, n) { for (let i = 0; i < (n || 8); i++) { const a = rand(0, Math.PI * 2), s = rand(40, 120); list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, t: 0, life: rand(0.35, 0.6), r: rand(1.5, 3) }); } }
function drawBursts(g, list, dt) {
  for (const p of list) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].t >= list[i].life) list.splice(i, 1);
  for (const p of list) { g.fillStyle = `rgba(120,200,110,${1 - p.t / p.life})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill(); }
}

/* 19) Abseitsfalle: Standbild beim Pass. Steht der markierte Stürmer im Abseits? */
function OffsideGame(area, lvl, api) {
  const need = Math.min(6 + Math.floor(lvl / 3), 10), win = Math.max(1.4, 2.6 - lvl * 0.08);
  const nDef = lvl < 3 ? 2 : lvl < 7 ? 3 : 4, nDecoy = lvl < 4 ? 0 : 1;
  const C = mgCanvas(area), status = el('div', 'status-line'); status.textContent = _t('Steht der markierte Stürmer im Abseits?'); area.appendChild(status);
  let t = 0, done = false, got = 0, phase = 'run', phaseT = 0, sc = null, pick = null, total = 0;
  const fl = { t: 0, ok: true };
  const geo = () => {
    const { w, h } = C.size(), bh = clamp(h * 0.12, 44, 58), by = h - bh - 34, top = 10, bot = by - 12;
    const d = clamp(Math.min(w, bot - top) * 0.1, 22, 64);
    const X = (fx) => ((fx - 0.3) / 0.7) * (w - 12) + 6, Y = (fy) => top + d * 0.6 + fy * (bot - top - d * 1.2);
    const bw = (w - 36) / 2;
    return { w, h, top, bot, d, X, Y, btn: [{ x: 12, y: by, w: bw, h: bh, label: _t('Abseits'), v: true }, { x: 24 + bw, y: by, w: bw, h: bh, label: _t('Kein Abseits'), v: false }] };
  };
  function scene() {
    const off = Math.random() < 0.5, gapMin = lerp(0.06, 0.018, Math.min(lvl, 12) / 12), gap = rand(gapMin, gapMin + 0.05);
    const ys = []; const freeY = () => { let y = 0.5; for (let i = 0; i < 20; i++) { y = rand(0.08, 0.92); if (ys.every((o) => Math.abs(o - y) > 0.14)) break; } ys.push(y); return y; };
    const defs = []; for (let i = 0; i < nDef; i++) defs.push({ fx: rand(0.58, 0.86), fy: freeY() });
    const line = Math.max(...defs.map((p) => p.fx));
    const att = { fx: clamp(line + (off ? gap : -gap), 0.52, 0.92), fy: freeY(), mark: true };
    const decoys = []; for (let i = 0; i < nDecoy; i++) decoys.push({ fx: rand(0.5, 0.9), fy: freeY() });
    const passer = { fx: rand(0.32, 0.44), fy: freeY() };
    const all = [...defs, att, ...decoys, passer];
    for (const p of all) { p.sx = p.fx - rand(0.03, 0.1); p.sy = p.fy + rand(-0.06, 0.06); }
    sc = { off: att.fx > line, line, defs, att, decoys, passer, keeper: { fx: 0.965, fy: 0.5, sx: 0.965, sy: 0.5 } };
    phase = 'run'; phaseT = 0; pick = null;
  }
  function answer(v) {
    if (phase !== 'freeze') return;
    pick = v; phase = 'show'; phaseT = 0; total++;
    if (v === sc.off) { got++; fl.t = 0.5; fl.ok = true; api.hit(clamp(1 - (phaseT0() / win), 0, 1) * 0.7 + 0.3); if (!done && got >= need) { phase = 'end'; api.complete(); } }
    else { fl.t = 0.7; fl.ok = false; if (!api.error(sc.off ? _t('Das war Abseits') : _t('Das war kein Abseits'))) return; }
  }
  let freezeAt = 0; const phaseT0 = () => t - freezeAt;
  scene();
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt; if (fl.t > 0) fl.t -= dt;
      if (phase === 'run' && phaseT >= 0.75) { phase = 'freeze'; phaseT = 0; freezeAt = t; audio.whistle('short'); }
      else if (phase === 'freeze' && phaseT >= win) { phase = 'show'; phaseT = 0; pick = null; fl.t = 0.7; fl.ok = false; total++; if (!api.error(_t('Zu langsam'))) return; }
      else if (phase === 'show' && phaseT >= 1.1) scene();
      if (done) return;
      const G2 = geo(), { w, h, top, bot, d, X, Y } = G2, g = C.g; g.clearRect(0, 0, w, h);
      /* Feld: Mittellinie, Strafraum, Tor rechts */
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(X(0.5), top); g.lineTo(X(0.5), bot); g.stroke();
      g.strokeRect(X(0.84), Y(0.2), X(1) - X(0.84), Y(0.8) - Y(0.2));
      g.fillStyle = 'rgba(11,13,26,0.4)'; g.fillRect(X(1) - 2, Y(0.4), 8, Y(0.6) - Y(0.4));
      g.strokeStyle = '#f4f1e6'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(1) - 2, Y(0.4)); g.lineTo(X(1) - 2, Y(0.6)); g.stroke();
      const k = phase === 'run' ? smooth(0, 0.75, phaseT) : 1;
      const pos = (p) => ({ x: X(lerp(p.sx, p.fx, k)), y: Y(lerp(p.sy, p.fy, k)) });
      const shadow = (x, y) => { g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(x + 2, y + d * 0.46, d * 0.36, d * 0.12, 0, 0, Math.PI * 2); g.fill(); };
      const shirt = (p, col) => { const q = pos(p); shadow(q.x, q.y); drawShirt(g, q.x, q.y, d, col); return q; };
      if (phase === 'show') { /* Abseitslinie zeigen: so lernt man es */
        const lx = X(sc.line); g.strokeStyle = pick === sc.off ? 'rgba(63,209,106,0.9)' : 'rgba(255,210,63,0.95)'; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(lx, top); g.lineTo(lx, bot); g.stroke(); g.setLineDash([]);
        cvText(g, sc.off ? _t('Abseits') : _t('Kein Abseits'), clamp(lx, 60, w - 60), top + 14, 15, '#ffd23f', 900);
      }
      shirt(sc.keeper, KEEPER_COL);
      for (const p of sc.defs) shirt(p, rivalColor());
      for (const p of sc.decoys) shirt(p, myColor());
      const ps = shirt(sc.passer, myColor()); mgBall(g, ps.x + d * 0.55, ps.y + d * 0.35, d * 0.22);
      const a = shirt(sc.att, myColor());
      g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.beginPath(); g.arc(a.x, a.y, d * 0.72, 0, Math.PI * 2); g.stroke();
      if (phase === 'freeze' || phase === 'show') { g.fillStyle = 'rgba(11,13,26,0.18)'; g.fillRect(0, top - 10, w, bot - top + 20); cvText(g, _t('Standbild'), 50, bot - 10, 12, 'rgba(244,241,230,0.7)', 800, FONT_B); }
      for (const b of G2.btn) { b.state = phase === 'show' && pick === b.v ? (pick === sc.off ? 'ok' : 'bad') : phase === 'show' && b.v === sc.off ? 'ok' : ''; cvBtn(g, b); }
      cvFlash(g, w, fl);
    },
    onDown(x, y) { if (done || phase !== 'freeze') return; for (const b of geo().btn) if (inBtn(b, x, y)) { answer(b.v); return; } },
    timer: () => (phase === 'freeze' ? { left: win - phaseT, total: win } : { left: 1, total: 1, idle: true }),
    progress: () => `${got} / ${need}`,
    probe: () => ({ phase, off: sc.off, btn: geo().btn }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 20) Freistoß um die Mauer: Wische eine Kurve, der Ball folgt ihr. Später Wind, springende Mauer, kleinere Ecke */
function FreekickGame(area, lvl, api) {
  const need = Math.min(4 + Math.floor(lvl / 3), 8), dur = 24 + need * 3.5;
  const windOn = lvl >= 2, hopOn = lvl >= 4, nWall = lvl < 3 ? 3 : 4, FLY = 0.85;
  const C = mgCanvas(area), status = el('div', 'status-line'); status.textContent = _t('Wische eine Kurve um die Mauer in die helle Ecke'); area.appendChild(status);
  let t = 0, done = false, got = 0, phase = 'aim', phaseT = 0, sc = null, path = null, shot = null, res = '', net = 0;
  const fl = { t: 0, ok: true }, bursts = [];
  const geo = () => {
    const { w, h } = C.size(), gy = clamp(h * 0.13, 34, 70), gw = Math.min(w * 0.66, 560), d = clamp(Math.min(w, h) * 0.075, 22, 60);
    return { w, h, gy, gw, gx: w / 2, d, br: d * 0.3, by: h - Math.max(60, h * 0.16) };
  };
  function scene() {
    const { w, gw, gx, gy, by, d } = geo();
    const side = Math.random() < 0.5 ? -1 : 1; // Seite der freien Ecke
    const cz = gw * Math.max(0.17, 0.32 - lvl * 0.013);
    const post = gx + side * gw / 2, z0 = Math.min(post, post - side * cz), z1 = Math.max(post, post - side * cz);
    const bx = gx + rand(-0.2, 0.2) * Math.min(w, 420), wf = 0.45, wy = lerp(by, gy, wf), zc = (z0 + z1) / 2;
    const wx = bx + (zc - bx) * wf;
    sc = { side, z0, z1, bx, by, wy, wx, wf, hop: 0, hopFrom: 0, hopTo: 0, hopT: 1, nextHop: rand(1.2, 2.4), wind: windOn ? rand(0.6, 1) * (Math.random() < 0.5 ? -1 : 1) * (60 + Math.min(lvl, 10) * 12) : 0, keep: gx - side * gw * 0.12 };
    phase = 'aim'; phaseT = 0; path = null; shot = null; res = '';
  }
  const wallSpan = () => { const { d } = geo(), half = nWall * d * 0.95 / 2, c = sc.wx + sc.hop; return [c - half, c + half]; };
  function bez(s, u) { const v = 1 - u; return { x: v * v * s.p0.x + 2 * v * u * s.p1.x + u * u * s.p2.x, y: v * v * s.p0.y + 2 * v * u * s.p1.y + u * u * s.p2.y }; }
  function shoot(pts) {
    const { gy, br } = geo(), S0 = pts[0], E = pts[pts.length - 1];
    if (E.y - S0.y > -30) return false;
    const k = (gy - sc.by) / (E.y - S0.y);
    /* Punkt in der Mitte des Wischens (nach Weglänge) */
    let L = 0; const seg = [0]; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(L); }
    let mi = 0; while (mi < pts.length - 1 && seg[mi] < L / 2) mi++;
    const M = pts[mi];
    const p0 = { x: sc.bx, y: sc.by }, p2 = { x: sc.bx + (E.x - S0.x) * k, y: gy }, mid = { x: sc.bx + (M.x - S0.x) * k, y: sc.by + (M.y - S0.y) * k };
    const p1 = { x: 2 * mid.x - (p0.x + p2.x) / 2, y: 2 * mid.y - (p0.y + p2.y) / 2 };
    shot = { p0, p1, p2, u: 0, x: p0.x, y: p0.y, trail: [], br };
    phase = 'fly'; phaseT = 0; audio.kick(0.9); grassBurst(bursts, sc.bx, sc.by + br, 10);
    return true;
  }
  function finish(kind) {
    res = kind; phase = 'result'; phaseT = 0;
    if (kind === 'goal') { got++; net = 1; fl.t = 0.6; fl.ok = true; audio.cheer(0.16); buzz([20, 30, 40]); const off = Math.abs(shot.x - (sc.side > 0 ? sc.z1 : sc.z0)) / (sc.z1 - sc.z0); api.hit(clamp(1 - off, 0, 1) * 0.6 + 0.4); if (!done && got >= need) { phase = 'end'; api.complete(); } }
    else { fl.t = 0.7; fl.ok = false; if (kind === 'wall') audio.thud(0.3, 500); else if (kind === 'save') audio.save(); else audio.thud(0.2, 300); if (!api.error(kind === 'wall' ? _t('In die Mauer') : kind === 'save' ? _t('Gehalten') : _t('Vorbei'))) return; }
  }
  scene();
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt; if (fl.t > 0) fl.t -= dt; if (net > 0) net = Math.max(0, net - dt * 1.3);
      if (t >= dur && phase !== 'end') { api.timeout(); return; }
      const { w, h, gy, gw, gx, d, br } = geo(), g = C.g;
      /* springende Mauer: hüpft ab und zu einen Schritt zur Seite */
      if (hopOn && phase === 'aim') { sc.nextHop -= dt; if (sc.nextHop <= 0 && sc.hopT >= 1) { sc.hopFrom = sc.hop; sc.hopTo = clamp(sc.hop + (Math.random() < 0.5 ? -1 : 1) * d * 0.9, -d * 1.4, d * 1.4); sc.hopT = 0; sc.nextHop = rand(1.4, 2.6); } }
      let lift = 0; if (sc.hopT < 1) { sc.hopT = Math.min(1, sc.hopT + dt / 0.4); sc.hop = lerp(sc.hopFrom, sc.hopTo, smooth(0, 1, sc.hopT)); lift = Math.sin(sc.hopT * Math.PI) * d * 0.45; }
      if (phase === 'fly' && shot) {
        const u0 = shot.u; shot.u = Math.min(1, shot.u + dt / FLY);
        const p = bez(shot, shot.u), tf = shot.u * FLY; shot.x = p.x + 0.5 * sc.wind * tf * tf; shot.y = p.y;
        shot.trail.push([shot.x, shot.y]); if (shot.trail.length > 16) shot.trail.shift();
        const pa = bez(shot, u0);
        if (pa.y > sc.wy && p.y <= sc.wy) { const [a, b] = wallSpan(); if (shot.x > a - br && shot.x < b + br) { finish('wall'); if (done) return; } }
        if (phase === 'fly' && shot.u >= 1) {
          const inGoal = shot.x > gx - gw / 2 + br * 0.3 && shot.x < gx + gw / 2 - br * 0.3;
          finish(!inGoal ? 'miss' : shot.x >= sc.z0 && shot.x <= sc.z1 ? 'goal' : 'save'); if (done) return;
        }
      } else if (phase === 'result' && phaseT >= 1.0) scene();
      g.clearRect(0, 0, w, h);
      /* Strafraum, Tor mit Netz */
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; g.strokeRect(gx - gw * 0.85, gy, gw * 1.7, (sc.by - gy) * 0.55);
      g.fillStyle = 'rgba(11,13,26,0.45)'; g.fillRect(gx - gw / 2, gy - 22, gw, 22);
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1;
      for (let x = gx - gw / 2; x <= gx + gw / 2; x += 9) { const o = net ? Math.sin(x * 0.5 + t * 40) * net * 3 : 0; g.beginPath(); g.moveTo(x, gy); g.quadraticCurveTo(x + o, gy - 14, x + o * 0.4, gy - 22); g.stroke(); }
      g.fillStyle = 'rgba(255,210,63,0.28)'; g.fillRect(sc.z0, gy - 22, sc.z1 - sc.z0, 22);
      g.strokeStyle = '#f4f1e6'; g.lineWidth = 4; g.beginPath(); g.moveTo(gx - gw / 2, gy); g.lineTo(gx - gw / 2, gy - 22); g.lineTo(gx + gw / 2, gy - 22); g.lineTo(gx + gw / 2, gy); g.stroke();
      /* Torwart: steht vor der anderen Ecke, hechtet bei einem Schuss hin */
      let kx = sc.keep; if (res === 'save' && shot) kx = lerp(sc.keep, shot.x, smooth(0, 0.25, phaseT));
      drawShirt(g, kx, gy + d * 0.55, d, KEEPER_COL); drawGloves(g, kx, gy + d * 0.2, d * 1.5, '#f2c230');
      /* Mauer */
      const [a] = wallSpan();
      for (let i = 0; i < nWall; i++) { const x = a + d * 0.95 * (i + 0.5); g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x + 2, sc.wy + d * 0.5, d * 0.35, d * 0.1, 0, 0, Math.PI * 2); g.fill(); drawShirt(g, x, sc.wy - lift, d, rivalColor()); }
      /* Wind */
      if (sc.wind) { const s = Math.sign(sc.wind), n = Math.round(Math.abs(sc.wind) / 50); cvText(g, _t('Wind') + ' ' + (s > 0 ? '→'.repeat(n) : '←'.repeat(n)), 54, gy + 14, 14, 'rgba(244,241,230,0.85)', 800, FONT_B); }
      /* eigener Wisch-Strich */
      if (path && path.length > 1) { g.strokeStyle = 'rgba(255,210,63,0.75)'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); path.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); g.stroke(); }
      if (shot) { shot.trail.forEach(([x, y], i) => { g.fillStyle = `rgba(255,255,255,${(i / shot.trail.length) * 0.35})`; g.beginPath(); g.arc(x, y, br * 0.8, 0, Math.PI * 2); g.fill(); }); if (res !== 'wall' || phaseT < 0.15) mgBall(g, shot.x, shot.y, br); }
      else { g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(sc.bx + 2, sc.by + br * 0.8, br, br * 0.35, 0, 0, Math.PI * 2); g.fill(); mgBall(g, sc.bx, sc.by, br); }
      if (res === 'goal') cvText(g, _t('Tor!'), w / 2, h * 0.45, clamp(w * 0.09, 24, 44), '#ffd23f', 900);
      drawBursts(g, bursts, dt);
      cvFlash(g, w, fl);
    },
    onDown(x, y) { if (done || phase !== 'aim') return; path = [{ x, y }]; },
    onMove(x, y) { if (done || phase !== 'aim' || !path) return; const l = path[path.length - 1]; if (Math.hypot(x - l.x, y - l.y) > 4 && path.length < 200) path.push({ x, y }); },
    onUp() { if (done || phase !== 'aim' || !path) return; const p = path; if (p.length < 3 || !shoot(p)) { path = null; status.textContent = _t('Wische vom Ball nach oben, mit Kurve'); } },
    timer: () => ({ left: dur - t, total: dur }),
    progress: () => `${got} / ${need}`,
    probe: () => ({ phase, sc, wall: wallSpan(), g: geo() }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 21) Doppelpass: Der Mitspieler spielt zurück, tippe genau, wenn der Ball ankommt. Das Tempo wechselt. */
function RhythmGame(area, lvl, api) {
  const need = Math.min(10 + lvl, 20), win = Math.max(0.085, 0.17 - lvl * 0.007), dur = 14 + need * 1.6;
  const C = mgCanvas(area), status = el('div', 'status-line'); status.textContent = _t('Tippe, wenn der Ball bei dir ankommt'); area.appendChild(status);
  let t = 0, done = false, got = 0, beat = Math.max(0.58, 0.92 - lvl * 0.02), up = true, leave = 0, turn = 0.6, arr = Infinity, lob = false, shout = '', shoutT = 0, lastTap = -1, pulse = 0;
  const fl = { t: 0, ok: true }, bursts = [];
  const geo = () => { const { w, h } = C.size(), d = clamp(Math.min(w, h) * 0.14, 34, 90); return { w, h, d, mx: w / 2, top: h * 0.2, bot: h * 0.74 }; };
  function serve(from) { /* der Mitspieler spielt den Ball (wieder) zu dir */
    turn = from; lob = lvl >= 5 && Math.random() < 0.2; arr = turn + beat * (lob ? 1.5 : 1); pulse = 1; audio.kick(0.3);
  }
  function tempo() {
    if (lvl < 1 || got % 5 !== 0) return;
    const f = Math.random() < 0.5 ? 0.8 : 1.25, nb = clamp(beat * f, 0.42, 1.05);
    if (Math.abs(nb - beat) > 0.02) { shout = nb < beat ? _t('Schneller!') : _t('Langsamer!'); shoutT = 1.1; beat = nb; }
  }
  return {
    update(dt) {
      if (done) return;
      t += dt; if (fl.t > 0) fl.t -= dt; if (shoutT > 0) shoutT -= dt; pulse = Math.max(0, pulse - dt * 3);
      if (t >= dur) { api.timeout(); return; }
      if (!up && t > arr + win) { /* verpasst: neuer Ball vom Mitspieler */
        fl.t = 0.7; fl.ok = false; audio.conceded();
        if (!api.error(_t('Pass verpasst'))) return;
        up = true; leave = t; turn = t + 0.9; arr = Infinity;
      }
      if (up && t >= turn) { up = false; serve(turn); } // der Ball ist oben angekommen: sofort zurück
      const { w, h, d, mx, top, bot } = geo(), g = C.g; g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.14)'; g.setLineDash([6, 8]); g.lineWidth = 2; g.beginPath(); g.moveTo(mx, bot); g.lineTo(mx, top); g.stroke(); g.setLineDash([]);
      drawShirt(g, mx, top - d * 0.2, d * (1 + pulse * 0.08), myColor());
      cvText(g, _t('Mitspieler'), mx, top - d * 0.95, 12, 'rgba(244,241,230,0.7)', 800, FONT_B);
      /* Zeitring am eigenen Fuß: zieht sich zusammen, bis der Ball da ist */
      const left = arr - t, inWin = Math.abs(left) <= win;
      if (!up) { const k = clamp(left / beat, 0, 1); g.strokeStyle = inWin ? 'rgba(63,209,106,0.95)' : 'rgba(255,210,63,0.8)'; g.lineWidth = 4; g.beginPath(); g.arc(mx, bot, d * 0.42 + k * d * 1.2, 0, Math.PI * 2); g.stroke(); }
      g.strokeStyle = 'rgba(244,241,230,0.6)'; g.lineWidth = 2; g.beginPath(); g.arc(mx, bot, d * 0.42, 0, Math.PI * 2); g.stroke();
      /* Ball */
      let by, bx = mx, sc2 = 1;
      if (up) { const k = clamp((t - leave) / Math.max(0.01, turn - leave), 0, 1); by = lerp(bot, top + d * 0.4, k); }
      else { const k = clamp((t - turn) / (arr - turn), 0, 1.2); by = lerp(top + d * 0.4, bot, k); if (lob) sc2 = 1 + Math.sin(Math.min(1, k) * Math.PI) * 0.6; }
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(bx + 3 * sc2, by + d * 0.22, d * 0.2, d * 0.07, 0, 0, Math.PI * 2); g.fill();
      mgBall(g, bx, by - (sc2 - 1) * d * 0.6, d * 0.2 * sc2);
      if (shoutT > 0) cvText(g, shout, mx, h * 0.47, clamp(w * 0.07, 20, 32), '#ffd23f', 900);
      drawBursts(g, bursts, dt);
      cvFlash(g, w, fl);
    },
    onDown() {
      if (done || t - lastTap < 0.12) return;
      lastTap = t;
      if (up) return; // Ball ist noch unterwegs zum Mitspieler
      const off = t - arr;
      if (Math.abs(off) <= win) {
        got++; fl.t = 0.4; fl.ok = true; audio.kick(0.7); const { mx, bot } = geo(); grassBurst(bursts, mx, bot + 6, 6);
        api.hit(clamp(1 - Math.abs(off) / win, 0, 1) * 0.75 + 0.25);
        if (done) return;
        if (got >= need) { api.complete(); return; }
        tempo(); up = true; leave = t; turn = t + beat; arr = Infinity;
      } else if (off < -win && arr - t < beat * 0.85) {
        fl.t = 0.6; fl.ok = false;
        if (!api.error(_t('Zu früh getippt'))) return;
      }
    },
    timer: () => ({ left: dur - t, total: dur }),
    progress: () => `${got} / ${need}`,
    probe: () => ({ t, arr, up, win }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

/* 22) Trikot-Paare: Memory mit Trikots. Erst kurz alle zeigen, später werden Karten vertauscht. */
function PairsGame(area, lvl, api) {
  const cols = 4, rows = lvl < 4 ? 3 : 4, pairs = (cols * rows) / 2;
  const dur = pairs * 7 + 14 - Math.min(lvl, 8) * 0.7, free = Math.max(2, pairs - Math.floor(lvl / 2)), mixOn = lvl >= 3;
  const C = mgCanvas(area), status = el('div', 'status-line'); area.appendChild(status);
  const colors = LOOKS.jersey.colors;
  /* Paare: bei leichten Stufen verschiedene Farben, später gleiche Farbe mit anderer Nummer */
  const ids = []; const used = new Set();
  while (ids.length < pairs) { const c = lvl < 2 ? ids.length % colors.length : Math.floor(Math.random() * colors.length), n = 1 + Math.floor(Math.random() * 23), key = c + ':' + n; if (used.has(key)) continue; used.add(key); ids.push({ c, n }); }
  const cards = []; ids.forEach((id, i) => { cards.push({ p: i, ...id }, { p: i, ...id }); });
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  cards.forEach((c, i) => { c.slot = i; c.from = i; c.flip = 1; c.want = 1; c.gone = false; });
  let t = 0, done = false, found = 0, misses = 0, phase = 'preview', phaseT = 0, open = [], backAt = 0, mix = null, mixT = 0;
  const preview = 1.4 + pairs * 0.18;
  const fl = { t: 0, ok: true };
  const setStatus = () => { status.textContent = phase === 'preview' ? _t('Merken!') : misses < free ? _t('Fehlversuche frei: {n}', { n: free - misses }) : _t('Jetzt kostet jeder Fehlversuch'); };
  setStatus();
  const geo = () => {
    const { w, h } = C.size(), pad = 10, availH = h - 36 - pad, cw = Math.min((w - pad * (cols + 1)) / cols, ((availH - pad * rows) / rows) * 0.8), ch = cw * 1.25;
    const gw = cols * cw + (cols - 1) * pad, gh = rows * ch + (rows - 1) * pad, x0 = (w - gw) / 2, y0 = Math.max(pad, (availH - gh) / 2);
    const at = (s) => ({ x: x0 + (s % cols) * (cw + pad), y: y0 + Math.floor(s / cols) * (ch + pad) });
    return { w, h, cw, ch, at };
  };
  function startMix() {
    const down = cards.filter((c) => !c.gone && c.want === 0);
    if (down.length < 2) return;
    const n = lvl >= 7 ? 2 : 1; mix = [];
    for (let k = 0; k < n && down.length >= 2; k++) { const a = down.splice(Math.floor(Math.random() * down.length), 1)[0], b = down.splice(Math.floor(Math.random() * down.length), 1)[0]; a.from = a.slot; b.from = b.slot; const s = a.slot; a.slot = b.slot; b.slot = s; mix.push(a, b); }
    mixT = 0; phase = 'mix'; status.textContent = _t('Aufpassen: Karten werden getauscht!'); audio.tone(500, 700, 0.15, 0.05);
  }
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt; if (fl.t > 0) fl.t -= dt;
      if (t >= dur) { api.timeout(); return; }
      if (phase === 'preview' && phaseT >= preview) { for (const c of cards) c.want = 0; phase = 'play'; phaseT = 0; setStatus(); }
      if (phase === 'mix') { mixT += dt; if (mixT >= 0.9) { for (const c of mix) c.from = c.slot; mix = null; phase = 'play'; setStatus(); } }
      if (backAt && t >= backAt) { for (const c of open) c.want = 0; open = []; backAt = 0; }
      for (const c of cards) c.flip += clamp(c.want - c.flip, -dt * 5, dt * 5);
      const { w, h, cw, ch, at } = geo(), g = C.g; g.clearRect(0, 0, w, h);
      for (const c of cards) {
        const a = at(c.from), b = at(c.slot), k = mix && mix.includes(c) ? smooth(0.1, 0.9, mixT) : 1;
        const x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k) - (mix && mix.includes(c) ? Math.sin(k * Math.PI) * ch * 0.25 : 0);
        const face = c.flip > 0.5;
        const s2 = Math.max(0.04, Math.abs(c.flip * 2 - 1));
        g.save(); g.translate(x + cw / 2, y + ch / 2); g.scale(s2, 1); g.globalAlpha = c.gone ? 0.45 : 1;
        g.fillStyle = 'rgba(0,0,0,0.25)'; rrect(g, -cw / 2 + 2, -ch / 2 + 4, cw, ch, 10); g.fill();
        rrect(g, -cw / 2, -ch / 2, cw, ch, 10); g.fillStyle = face ? '#f4f1e6' : '#232a52'; g.fill(); g.lineWidth = 2; g.strokeStyle = face ? 'rgba(20,16,32,0.3)' : 'rgba(244,241,230,0.25)'; g.stroke();
        if (face) { drawShirtNum(g, 0, 0, Math.min(cw, ch) * 0.78, colors[c.c], c.n); if (c.gone) cvText(g, '✓', cw * 0.3, -ch * 0.34, cw * 0.22, '#2f8f52', 900, FONT_B); }
        else { g.fillStyle = 'rgba(244,241,230,0.18)'; pent(g, 0, 0, cw * 0.16); }
        g.restore();
      }
      cvFlash(g, w, fl);
    },
    onDown(x, y) {
      if (done || phase !== 'play' || backAt) return;
      const { cw, ch, at } = geo();
      const c = cards.find((k) => { const p = at(k.slot); return !k.gone && k.want === 0 && x >= p.x && x <= p.x + cw && y >= p.y && y <= p.y + ch; });
      if (!c) return;
      c.want = 1; open.push(c); audio.tone(900, 1000, 0.05, 0.04);
      if (open.length < 2) { c.seenAt = t; return; }
      const [a, b] = open;
      if (a.p === b.p) {
        a.gone = b.gone = true; open = []; found++; fl.t = 0.4; fl.ok = true;
        api.hit(clamp(1 - (t - (a.seenAt || t)) / 4, 0, 1) * 0.6 + 0.4);
        if (done) return;
        if (found >= pairs) { api.complete(); return; }
        if (mixOn && found % 2 === 0) setTimeout(() => { if (!done && phase === 'play' && !backAt) startMix(); }, 450);
      } else {
        backAt = t + 0.75; misses++; fl.t = 0.5; fl.ok = false;
        if (misses > free) { if (!api.error(_t('Falsches Paar'))) return; }
        setStatus();
      }
    },
    timer: () => ({ left: dur - t, total: dur }),
    progress: () => `${found} / ${pairs}`,
    probe: () => { const { cw, ch, at } = geo(); return { phase, busy: !!backAt, cards: cards.map((c) => { const p = at(c.slot); return { p: c.p, gone: c.gone, down: c.want === 0, x: p.x + cw / 2, y: p.y + ch / 2 }; }) }; },
    destroy() { done = true; area.innerHTML = ''; }
  };
}
/* Trikot mit Rückennummer auf der Leinwand (Trikot-Paare) */
function drawShirtNum(g, x, y, d, col, num) {
  drawShirt(g, x, y, d, col);
  const ink = luminance(col) > 0.62 ? '#1b1f33' : '#ffffff';
  g.save(); g.font = `900 ${Math.round(d * 0.32)}px ${FONT_D}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (ink === '#ffffff') { g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.strokeText(String(num), x, y + d * 0.16); }
  g.fillStyle = ink; g.fillText(String(num), x, y + d * 0.16); g.restore();
}

/* 23) Dribbel-Parcours: Führe den Ball mit dem Finger durch die Hütchen-Tore, der Reihe nach */
function DribbleGame(area, lvl, api) {
  const nGates = Math.min(5 + Math.floor(lvl / 2), 9), courses = 2, dur = courses * (nGates * 2.6 + 4);
  const extra = lvl < 3 ? 0 : Math.min(1 + Math.floor((lvl - 3) / 3), 4);
  const C = mgCanvas(area), status = el('div', 'status-line'); status.textContent = _t('Zieh den Ball durch die Tore 1, 2, 3 …'); area.appendChild(status);
  let t = 0, done = false, got = 0, course = 0, gates = [], cones = [], next = 0, ball = null, tgt = null, held = false, hurt = 0, phase = 'play', phaseT = 0, last = null, nG = nGates;
  const fl = { t: 0, ok: true }, bursts = [];
  const geo = () => { const { w, h } = C.size(), m = Math.min(w, h), br = clamp(m * 0.032, 9, 24); return { w, h, br, cr: br * 0.75, gw: br * Math.max(4.4, 6.8 - lvl * 0.25), vmax: m * 1.5 }; };
  function build() {
    const { w, h, br, cr, gw } = geo();
    gates = []; cones = [];
    const yTop = h * 0.1, yBot = h * 0.72;
    nG = clamp(Math.floor((yBot - yTop) / (br * 5.5)) + 1, 3, nGates); // flache Felder (Handy quer): weniger Tore
    for (let i = 0; i < nG; i++) {
      const y = lerp(yBot, yTop, i / (nG - 1)), side = i % 2 ? 1 : -1;
      const x = clamp(w / 2 + side * rand(0.12, 0.3) * w, gw / 2 + cr + 6, w - gw / 2 - cr - 6);
      gates.push({ x, y, ok: false });
      cones.push({ x: x - gw / 2, y }, { x: x + gw / 2, y });
    }
    for (let i = 0; i < extra; i++) { /* einzelne Hütchen zwischen den Toren */
      const a = gates[1 + Math.floor(Math.random() * (nG - 1))], b = gates[gates.indexOf(a) - 1];
      const c = { x: lerp(a.x, b.x, 0.5) + rand(-1, 1) * br * 2, y: lerp(a.y, b.y, 0.5) };
      if (cones.every((o) => Math.hypot(o.x - c.x, o.y - c.y) > br * 4)) cones.push(c);
    }
    next = 0; ball = { x: w / 2, y: h - Math.max(48, h * 0.14) }; last = { x: ball.x, y: ball.y }; tgt = null;
  }
  build();
  return {
    update(dt) {
      if (done) return;
      t += dt; phaseT += dt; if (fl.t > 0) fl.t -= dt; if (hurt > 0) hurt -= dt;
      if (t >= dur) { api.timeout(); return; }
      const { w, h, br, cr, gw, vmax } = geo(), g = C.g;
      if (phase === 'next' && phaseT >= 0.7) { build(); phase = 'play'; phaseT = 0; }
      if (phase === 'play' && tgt && hurt < 0.45) {
        const dx = tgt.x - ball.x, dy = tgt.y - ball.y, d = Math.hypot(dx, dy), s = Math.min(d, vmax * dt);
        if (d > 0.5) { last = { x: ball.x, y: ball.y }; ball.x = clamp(ball.x + (dx / d) * s, br, w - br); ball.y = clamp(ball.y + (dy / d) * s, br, h - br); }
        /* Tor durchquert (von unten nach oben, zwischen den Hütchen) */
        const gt = gates[next];
        if (gt && last.y > gt.y && ball.y <= gt.y) {
          const k = (last.y - gt.y) / (last.y - ball.y), x = lerp(last.x, ball.x, k);
          if (Math.abs(x - gt.x) < gw / 2 - cr * 0.5) {
            gt.ok = true; next++; got++; fl.t = 0.35; fl.ok = true; audio.kick(0.5); grassBurst(bursts, gt.x, gt.y, 6);
            api.hit(0.55 + 0.45 * clamp(1 - Math.abs(x - gt.x) / (gw / 2), 0, 1));
            if (done) return;
            if (next >= gates.length) { course++; if (course >= courses) { api.complete(); return; } phase = 'next'; phaseT = 0; tgt = null; held = false; status.textContent = _t('Stark! Nächster Parcours …'); }
          }
        }
        /* Hütchen berührt */
        if (hurt <= 0) for (const c of cones) {
          const ddx = ball.x - c.x, ddy = ball.y - c.y, dd = Math.hypot(ddx, ddy);
          if (dd < br + cr) {
            hurt = 0.7; fl.t = 0.6; fl.ok = false; audio.thud(0.25, 700); buzz(50);
            const push = br + cr + 10 - dd, ux = dd ? ddx / dd : 0, uy = dd ? ddy / dd : 1; ball.x = clamp(ball.x + ux * push, br, w - br); ball.y = clamp(ball.y + uy * push, br, h - br);
            if (!api.error(_t('Hütchen berührt'))) return;
            break;
          }
        }
      }
      g.clearRect(0, 0, w, h);
      const fade = phase === 'next' ? 1 - smooth(0, 0.6, phaseT) : Math.min(1, phaseT / 0.3 + (course === 0 ? 1 : 0));
      g.globalAlpha = clamp(fade, 0, 1);
      gates.forEach((gt, i) => {
        const cur = i === next;
        g.strokeStyle = gt.ok ? 'rgba(63,209,106,0.6)' : cur ? 'rgba(255,210,63,0.9)' : 'rgba(255,255,255,0.22)'; g.lineWidth = cur ? 3 : 2; g.setLineDash([5, 5]);
        g.beginPath(); g.moveTo(gt.x - gw / 2, gt.y); g.lineTo(gt.x + gw / 2, gt.y); g.stroke(); g.setLineDash([]);
        cvText(g, String(i + 1), gt.x, gt.y - br * 1.7, 13, gt.ok ? 'rgba(63,209,106,0.9)' : cur ? '#ffd23f' : 'rgba(244,241,230,0.55)', 900, FONT_B);
      });
      for (const c of cones) { /* Hütchen mit Schatten */
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(c.x + 2, c.y + cr * 0.7, cr * 1.1, cr * 0.4, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ff7a1a'; g.beginPath(); g.moveTo(c.x, c.y - cr * 1.4); g.lineTo(c.x + cr, c.y + cr * 0.6); g.lineTo(c.x - cr, c.y + cr * 0.6); g.closePath(); g.fill();
        g.fillStyle = '#ffffff'; g.fillRect(c.x - cr * 0.45, c.y - cr * 0.35, cr * 0.9, cr * 0.28);
      }
      g.globalAlpha = 1;
      if (tgt && phase === 'play') { g.strokeStyle = 'rgba(255,210,63,0.45)'; g.lineWidth = 2; g.beginPath(); g.arc(tgt.x, tgt.y, br * 1.6, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(ball.x + 2, ball.y + br * 0.8, br, br * 0.35, 0, 0, Math.PI * 2); g.fill();
      if (!(hurt > 0 && Math.floor(hurt * 12) % 2)) mgBall(g, ball.x, ball.y, br);
      drawBursts(g, bursts, dt);
      cvFlash(g, w, fl);
    },
    onDown(x, y) { if (!done && phase === 'play') { tgt = { x, y }; held = true; } },
    onMove(x, y) { if (!done && held && phase === 'play') tgt = { x, y }; },
    onUp() { tgt = null; held = false; },
    timer: () => ({ left: dur - t, total: dur }),
    progress: () => `${got} / ${nG * courses}`,
    probe: () => ({ phase, ball, gate: gates[next], prev: gates[next - 1], g: geo(), cones }),
    destroy() { done = true; area.innerHTML = ''; }
  };
}

const GAMES = [
  { skill: 'augehand', name: 'Zielschuss', type: 'Auge-Hand', hint: 'Tippe die Bälle an, bevor der gelbe Ring sie erreicht. Je schneller und genauer, desto schöner der Trick. Rote Karten nicht berühren!', ex: [['⚽', 'Ein Ball erscheint, ein gelber Ring zieht sich um ihn zusammen.'], ['👆', 'Tippe den Ball an, solange der Ring noch weit ist.'], ['🟥', 'Rote Karten nie antippen.']], make: TargetGame },
  { skill: 'gedaechtnis', name: 'Laufweg merken', type: 'Gedächtnis', hint: 'Präge dir den Laufweg über das Feld ein und tippe ihn in derselben Reihenfolge nach. Zwei Wege pro Runde.', ex: [['👀', 'Punkte auf dem Feld leuchten nacheinander auf: 1, 2, 3.'], ['👆', 'Danach tippst du sie in derselben Reihenfolge: 1, 2, 3.']], make: MemoryGame },
  { skill: 'augehand', name: 'Ball führen', type: 'Auge-Hand', hint: 'Lege den Finger auf den Ball und folge ihm, bis die Zeit abläuft. Jede Sekunde am Ball zählt als Kontakt.', ex: [['👆', 'Leg den Finger auf den Ball.'], ['➰', 'Zieh mit, wohin er rollt, bis die Zeit abläuft. Nicht loslassen.']], make: TrackGame },
  { skill: 'reaktion', name: 'Mitspieler finden', type: 'Auge-Hand', hint: 'Trikots flitzen über den Platz. Tippe nur die in deiner Trikotfarbe an, bevor sie verblassen. Gegner nicht berühren!', ex: [['👕', 'Trikots in deiner Farbe sind deine Mitspieler.'], ['👆', 'Tippe nur die in deiner Farbe an.'], ['🚫', 'Trikots in anderen Farben: Finger weg.']], make: TeamGame },
  { skill: 'gedaechtnis', name: 'Nummern merken', type: 'Gedächtnis', hint: 'Die Anzeigetafel zeigt Rückennummern nacheinander. Tippe sie danach in derselben Reihenfolge. Zwei Folgen pro Runde.', ex: [['🔢', 'Die Tafel zeigt zum Beispiel 7, dann 3, dann 9.'], ['👆', 'Danach tippst du 7, 3, 9.']], make: NumberGame },
  { skill: 'konzentration', name: 'Farbwechsel', type: 'Kombi', hint: 'Merk dir die gezeigte Farbe und tippe nur Trikots in dieser Farbe. Die Farbe wechselt alle paar Treffer, dann wird sie kurz neu gezeigt.', ex: [['🎨', 'Oben wird eine Farbe gezeigt, zum Beispiel Blau.'], ['👆', 'Tippe nur blaue Trikots an.'], ['🔄', 'Wird eine neue Farbe gezeigt, gilt ab dann nur die.']], make: ComboGame },
  { skill: 'timing', name: 'Pass in die Lücke', type: 'Timing', hint: 'Die Abwehrkette wandert hin und her. Tippe, wenn die Lücke vor dem Ball steht und er durchpasst. Zu früh getippt: Der Pass wird abgefangen. Je mittiger, desto schöner.', ex: [['↔️', 'Die Abwehrkette wandert hin und her.'], ['👆', 'Tippe, wenn der Ball durch die Lücke passt. Auf den ersten Stufen leuchtet die Passlinie dann grün.'], ['✋', 'Zu früh getippt: Der Pass wird abgefangen.']], make: PassGame },
  { skill: 'reaktion', name: 'Torwart lesen', type: 'Reaktion', hint: 'Warte, bis der Torwart in eine Ecke springt, und tippe dann schnell auf die andere Seite. Vorsicht: Manchmal täuscht er an!', ex: [['🧤', 'Der Torwart springt nach links.'], ['👉', 'Tippe schnell auf die rechte Seite.'], ['✋', 'Springt er nicht richtig, sondern täuscht nur an: warten.']], make: KeeperReadGame },
  { skill: 'gedaechtnis', name: 'Taktiktafel', type: 'Gedächtnis', hint: 'Der Trainer zeigt einen Spielzug aus Pfeilen. Merk ihn dir und tippe die Pfeile in derselben Reihenfolge nach.', ex: [['➡️', 'Pfeile erscheinen nacheinander auf der Tafel.'], ['👆', 'Danach tippst du dieselben Pfeile in derselben Reihenfolge.']], make: TacticsGame },
  { skill: 'gedaechtnis', name: 'Echo', type: 'Gedächtnis', hint: 'Vier Felder spielen eine Tonfolge mit Farbe und Zahl. Tippe sie danach in derselben Reihenfolge nach. Klappt auch ohne Ton.', ex: [['🔊', 'Felder leuchten nacheinander auf, zum Beispiel 2, 4, 1.'], ['👆', 'Danach tippst du 2, 4, 1.']], make: EchoGame },
  { skill: 'konzentration', name: 'Spieler verfolgen', type: 'Konzentration', hint: 'Einige Mitspieler leuchten kurz auf. Dann laufen alle durcheinander. Behalte die markierten im Blick und tippe sie danach an.', ex: [['✨', 'Zwei Mitspieler leuchten kurz auf.'], ['🔀', 'Dann laufen alle durcheinander. Lass die zwei nicht aus den Augen.'], ['👆', 'Wenn alle stehen, tippst du die zwei an.']], make: TrackPlayersGame },
  { skill: 'reaktion', name: 'Schiri-Pfiff', type: 'Reaktion', hint: 'Der Schiri hebt eine Fahne. Bei Grün tippst du so schnell du kannst irgendwo aufs Feld. Bei Gelb und Rot tippst du nicht!', ex: [['🟩', 'Grüne Fahne mit Haken: sofort irgendwo aufs Feld tippen.'], ['🟨', 'Gelbe Fahne mit Kreuz: nicht tippen, abwarten.'], ['🟥', 'Rote Fahne mit Kreuz: nicht tippen, abwarten.']], make: WhistleGame },
  { skill: 'timing', name: 'Flugbahn', type: 'Timing', hint: 'Der Ball fliegt los und verschwindet unterwegs. Tippe auf die Stelle am Boden, an der er landen wird.', ex: [['⚽', 'Der Ball fliegt los und verschwindet mitten im Flug.'], ['👆', 'Tippe auf die Stelle am Boden, an der er landet.']], make: FlightGame },
  { skill: 'konzentration', name: 'Rundumblick', type: 'Konzentration', hint: 'Schau auf die Mitte. Kurz taucht am Rand dein Mitspieler auf. Tippe danach, wo er war. Später fragt der Trainer auch, was in der Mitte war.', ex: [['🎯', 'Schau auf die Mitte des Felds.'], ['👕', 'Am Rand blitzt kurz ein Mitspieler auf.'], ['👆', 'Danach tippst du die Stelle, an der er war.']], make: GlanceGame },
  { skill: 'denken', name: 'Regelwechsel', type: 'Denken', hint: 'Oben steht die Regel. TEAM: Sortiere nach unserem Team oder dem Gegner. NUMMER: Sortiere nach unter oder über 5. Die Regel wechselt immer wieder!', ex: [['📋', 'Regel TEAM: Trikot in deiner Farbe? Dann „Unser Team“ tippen.'], ['🔢', 'Regel NUMMER: Nummer 8? Dann „Über 5“ tippen.'], ['🔄', 'Die Regel oben wechselt. Schau vor jedem Tipp hin.']], make: SwitchGame },
  { skill: 'denken', name: 'Anzeigetafel rechnen', type: 'Denken', hint: 'Die Anzeigetafel zeigt eine kurze Aufgabe rund ums Spiel. Tippe das richtige Ergebnis, bevor die Zeit abläuft.', ex: [['🧮', 'Die Tafel zeigt zum Beispiel 12′ + 5.'], ['👆', 'Tippe das Ergebnis: 17′.']], make: MathGame },
  { skill: 'augehand', name: 'Eins gegen Eins', type: 'Auge-Hand', hint: 'Steuere deinen Spieler mit dem Finger und schieß den Ball ins Tor oben. Der Computer verteidigt und greift an. Ein Gegentor kostet dich den Ball.', ex: [['👆', 'Tippe oder wische aufs Feld: Dein Spieler läuft dorthin.'], ['⚽', 'Lauf in den Ball, dann fliegt er. Je schneller, desto fester.'], ['🥅', 'Triff das Tor oben und pass auf dein Tor unten auf.']], make: KickGame },
  { skill: 'reaktion', name: 'Torwart-Reflex', type: 'Reaktion', hint: 'Du bist der Torwart. Wische, um die Handschuhe zu bewegen, und halte jeden Ball. Die Schüsse werden schneller und haben immer mehr Effet.', ex: [['👆', 'Wische nach links und rechts: Die Handschuhe folgen.'], ['⚽', 'Halte jeden Ball. Er kommt immer schneller zurück.'], ['🌀', 'Bälle mit Effet ziehen zur Seite. Geh mit!']], make: KeeperGame },
  { skill: 'denken', name: 'Abseitsfalle', type: 'Denken', hint: 'Beim Pass friert das Bild ein. Steht der markierte Stürmer näher am Tor als der letzte Abwehrspieler? Dann ist es Abseits. Der Torwart zählt hier nicht mit. Entscheide schnell!', ex: [['⏸️', 'Das Bild bleibt stehen, sobald der Ball gespielt wird.'], ['🟡', 'Schau auf den Stürmer mit dem gelben Ring und den letzten Abwehrspieler.'], ['👆', 'Ist der Stürmer weiter vorn als der Abwehrspieler: „Abseits“ tippen, sonst „Kein Abseits“.']], make: OffsideGame },
  { skill: 'augehand', name: 'Freistoß', type: 'Auge-Hand', hint: 'Wische vom Ball nach oben und mach dabei eine Kurve. Der Ball fliegt genau diese Kurve, um die Mauer herum. Ziel ist die helle Ecke. Später kommen Wind, eine springende Mauer und kleinere Ecken dazu.', ex: [['👆', 'Leg den Finger auf den Ball.'], ['↪️', 'Wische nach oben in einem Bogen, an der Mauer vorbei.'], ['🥅', 'Triff die helle Ecke. Bei Wind ein Stück dagegen zielen.']], make: FreekickGame },
  { skill: 'timing', name: 'Doppelpass', type: 'Timing', hint: 'Dein Mitspieler spielt den Ball immer wieder zurück. Tippe genau, wenn er bei dir ankommt, dann ist der Ring grün. Achtung: Das Tempo wechselt!', ex: [['⚽', 'Der Ball kommt vom Mitspieler zu dir.'], ['🟢', 'Tippe, wenn der Ring an deinem Fuß klein und grün ist.'], ['⏩', 'Bei „Schneller!“ oder „Langsamer!“ ändert sich der Takt.']], make: RhythmGame },
  { skill: 'gedaechtnis', name: 'Trikot-Paare', type: 'Gedächtnis', hint: 'Am Anfang siehst du kurz alle Karten. Dann deckst du immer zwei auf und suchst gleiche Trikots mit gleicher Nummer. Später werden Karten vertauscht, also gut hinschauen!', ex: [['👀', 'Alle Karten werden kurz gezeigt. Merk dir, wo welches Trikot liegt.'], ['👆', 'Tippe zwei Karten an. Gleiches Trikot und gleiche Nummer: Paar gefunden.'], ['🔀', 'Werden Karten getauscht, folge ihnen mit den Augen.']], make: PairsGame },
  { skill: 'augehand', name: 'Dribbel-Parcours', type: 'Auge-Hand', hint: 'Zieh den Ball mit dem Finger durch die Hütchen-Tore, der Reihe nach von 1 an. Hütchen nicht berühren! Der Ball folgt deinem Finger mit etwas Verzögerung.', ex: [['👆', 'Leg den Finger aufs Feld, der Ball rollt hinterher.'], ['🔢', 'Fahre von unten durch Tor 1, dann Tor 2 und so weiter.'], ['🚧', 'Hütchen nicht berühren.']], make: DribbleGame }
];
