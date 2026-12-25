/* Prototyp „Ein Angriff“ – Spielablauf: Umschauen, Pass durch die Lücke, Abschluss.
   Alle Regeln (Passweg, Reichweite des Torwarts) sind feste Rechnungen ohne Zufall im Moment
   der Aktion. Darum zeigt die Zeitlupe in Grün und Rot genau das an, was danach passiert. */
'use strict';
{
  const LEVELS = [
    { minute: '84.', scan: 5.4, press: 6.2, amp: 1.7, per: 3.0, keeper: 4.2, sway: 2.6, shot: 4.2 },
    { minute: '88.', scan: 4.4, press: 4.8, amp: 1.45, per: 2.4, keeper: 5.0, sway: 2.1, shot: 3.6 },
    { minute: '90.+2', scan: 3.7, press: 4.0, amp: 1.25, per: 2.0, keeper: 5.6, sway: 1.8, shot: 3.1 }
  ];
  const HOME = { x: 0, z: 27 }, MATE_POS = [[-4.3, 16.2], [0.3, 14.6], [4.3, 16.2]];
  const PASS_V = 16, SHOT_V = 21, LAG = 0.12, REACT = 0.17, SLOW = 0.2, SLOW_SEC = 2.8;
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = $('#game'), cv = $('#view');
  let B, us, opp, keeper;
  const G = { phase: 'start', t: 0, gt: 0, clock: 0, ts: 1, slow: false, charge: 0, n: 0, home: 0, away: 1, seen: [false, false, false], stat: { seen: 0, pass: 0, goal: 0 }, look: 0, paused: false, rec: [], drag: null };
  const L = () => LEVELS[G.n];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  /* ---------- Aufbau ---------- */
  function build() {
    B = new Buehne(cv);
    const kit = (pattern, c2) => Object.assign({}, ITEM[DEFAULT_EQUIP.kit], { pattern, c2 });
    const own = { jersey: '#2f7fe8', shorts: '#f4f1e6', kit: kit('plain') }, away = { jersey: '#e0394a', shorts: '#33203a', kit: kit('hoops', '#f7f3e6') };
    const P = (base, hair, hairCol, skin, number, gender) => new Kicker(B.scene, Object.assign({ hair, hairCol, skin, number, gender: gender || 'm' }, base));
    us = [P(own, 'zopf', '#6b3f22', '#e8b48c', 11, 'f'), P(own, 'locken', '#2a1a16', '#8d5a35', 9), P(own, 'kurz', '#d9a441', '#f3d2b3', 7), P(own, 'kurz', '#4a2c1c', '#e0ac84', 10)];
    opp = [P(away, 'buzz', '#2a1a16', '#c68654', 4), P(away, 'dutt', '#c9682c', '#f3d2b3', 5, 'f'), P(away, 'iro', '#1c1a22', '#e0ac84', 6), P(away, 'afro', '#1f1613', '#5f3a24', 8)];
    keeper = P({ jersey: '#ffd23f', shorts: '#1b1a2e', kit: kit('plain') }, 'kurz', '#1f1613', '#c68654', 1);
    for (const k of [...us, ...opp, keeper]) { k.goalX = 0; k.goalZ = 0; }
    size(); setup(0);
  }
  const everyone = () => [...us, ...opp, keeper];
  function size() { const r = box.getBoundingClientRect(); if (B && r.width > 1 && r.height > 1) B.resize(r.width, r.height); }

  /* ---------- Angriff vorbereiten ---------- */
  function setup(n) {
    G.n = n; G.t = 0; G.clock = 0; G.look = 0; G.lookV = 0; G.seen = [false, false, false]; G.charge = 0; setSlow(false); G.rec = []; G.drag = null; G.shot = null; G.pass = null; G.free3 = null; G.result = null; G.lostTo = null;
    let f; do { f = (Math.random() * 3) | 0; } while (f === G.lastFree); G.lastFree = f; G.freeMate = f;
    G.shuttlePh = rand(0, 6.28);
    G.hero = us[3]; us[3].place(HOME.x, HOME.z, Math.PI);
    MATE_POS.forEach(([x, z], i) => us[i].place(x, z, i === 1 ? 0 : (i ? -0.35 : 0.35)));
    G.marked = [0, 1, 2].filter((i) => i !== f); anchor();
    const c = [0, 1, 2].map((k) => defAt(k, 0)); [0, 1, 2].forEach((k) => opp[k].place(c[k].x, c[k].z, Math.PI * 0));
    G.side = f === 0 ? 1 : f === 2 ? -1 : (Math.random() < 0.5 ? 1 : -1); opp[3].place(G.side * 7.5, 20, 0);
    keeper.place(0, 0.9, 0); keeper.act = 'bereit';
    for (const k of everyone()) { k.ring.visible = false; k.root.visible = true; } us[3].ring.visible = true;
    B.ball.position.set(-2.5, BALL_R, HOME.z + 17); B.trPos.length = 0; B.ct = 0.01; B.netHit = null; B.stepNet(0);
    $('#minute').textContent = L().minute; $('#score').textContent = G.home + ':' + G.away; tags.forEach((t) => { t.hidden = true; });
  }
  /* Laufziel jedes Mitspielers und Passlinie: danach richtet sich, wo die Gegner stehen */
  function anchor() {
    const h = us[3].pos; G.lead = [0, 1, 2].map((i) => { const p = us[i].pos; return { x: p.x * 0.9, z: p.z - 3.2 }; });
    G.from = { x: h.x, z: h.z - 0.6 };
  }
  /* Gegner k in dt Sekunden: 0 und 1 stehen im Passweg ihrer Mitspieler, 2 pendelt vor dem freien */
  function defAt(k, dt) {
    const i = k < 2 ? G.marked[k] : G.freeMate, a = G.from, b = G.lead[i], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), t = G.clock + dt;
    const u = k < 2 ? 0.66 : 0.5, off = k < 2 ? Math.sin(t * 2.1 + k * 2) * 0.22 : Math.sin(t * Math.PI * 2 / L().per + G.shuttlePh) * L().amp;
    return { x: a.x + dx * u - dz / d * off, z: a.z + dz * u + dx / d * off };
  }
  /* Kommt ein Pass an, der jetzt gespielt wird? Liefert null oder den Gegner, der ihn abfängt */
  function blocker(to) {
    const a = G.from, d = Math.hypot(to.x - a.x, to.z - a.z);
    for (let s = 1.2; s < d; s += 0.12) { const x = a.x + (to.x - a.x) * s / d, z = a.z + (to.z - a.z) * s / d; for (let k = 0; k < 3; k++) { const q = defAt(k, LAG + s / PASS_V); if (Math.hypot(q.x - x, q.z - z) < 0.72) return { k, s: s / d }; } }
    return null;
  }
  const keeperX = (dt) => clamp(G.hero.pos.x * 0.32 + Math.sin((G.clock + dt) * Math.PI * 2 / L().sway) * 0.95, -1.7, 1.7);
  /* Schussausgang: feste Rechnung aus Ziel, Entfernung und Stellung des Torwarts */
  function judge(x, y) {
    const ax = Math.abs(x), W = GOAL_W / 2;
    if (y > GOAL_H + 0.14) return 'over'; if (ax > W + 0.17) return 'wide';
    if (ax > W - 0.1) return 'post'; if (y > GOAL_H - 0.08) return 'bar';
    const T = G.hero.pos.z / SHOT_V, reach = 0.7 + L().keeper * Math.max(0, T - REACT) - Math.max(0, y - 1.4) * 0.7;
    return Math.abs(x - keeperX(LAG)) < reach ? 'save' : 'goal';
  }
  const reachOf = () => 0.7 + L().keeper * Math.max(0, G.hero.pos.z / SHOT_V - REACT);

  /* ---------- Phasen ---------- */
  function say(t, s) { $('#task-t').textContent = t; $('#task-s').textContent = s || ''; $('#task-s').hidden = G.n > 0;   /* Erklärung nur beim ersten Angriff */ }
  function phase(p) {
    G.phase = p; G.t = 0; G.drag = null; hideMarks();
    $('#bar').hidden = !['scan', 'pass', 'run'].includes(p); $('#task').hidden = !['scan', 'pass', 'run'].includes(p); $('#replay').hidden = p !== 'replay';
    if (!['pass', 'run'].includes(p)) setSlow(false);
    if (p === 'scan') { say('Schau dich um', 'Wische nach links und rechts, bevor der Ball bei dir ist.'); G.snap = true; }
    if (p === 'pass') say('Pass durch die Lücke', 'Wische zum freien Mitspieler, wenn der Weg offen ist.');
    if (p === 'run') { say('Abschluss', 'Ziehen zum Zielen, loslassen zum Schießen.'); G.jx = rand(0, 6); }
    slowUi();
  }
  function shout(t, small) { const s = $('#shout'); s.hidden = true; void s.offsetWidth; s.textContent = t; s.className = small ? 'small' : ''; s.hidden = false; G.shoutT = 2; }
  function setSlow(on) { if (on === G.slow) return; G.slow = on; box.classList.toggle('slow', on); if (on) { audio.tone(420, 110, 0.5, 0.12); buzz(20); G.beat = 0; } else if (G.phase === 'pass' || G.phase === 'run') audio.tone(160, 380, 0.25, 0.08); }
  function slowUi() {
    const can = ['pass', 'run'].includes(G.phase) && G.charge > 0.02, b = $('#slow'); b.hidden = !['scan', 'pass', 'fly', 'run'].includes(G.phase); const key = (can ? 1 : 0) + (G.slow ? 2 : 0);
    if (b._k !== key) { b._k = key; b.disabled = !can; b.classList.toggle('ready', can && !G.slow); b.querySelector('span').textContent = G.slow ? 'Weiter' : 'Zeitlupe'; }
    const c = Math.round(G.charge * 100); if (b._c !== c) { b._c = c; $('#slow-ring').setAttribute('stroke-dasharray', c + ' 100'); }
  }
  function doPass(i, raw) {
    const to = i >= 0 ? G.lead[i] : raw, stop = blocker(to), d = Math.hypot(to.x - G.from.x, to.z - G.from.z);
    G.pass = { i, to, stop, d, T: d / PASS_V, t: -LAG, from: G.from }; us[3].yawT = Math.atan2(to.x - G.from.x, to.z - G.from.z); us[3].shoot();
    phase('fly'); buzz(15);
  }
  function doShot(x, y) {
    const r = judge(x, y), h = G.hero, kx = keeperX(LAG); G.shot = { x, y, r, T: h.pos.z / SHOT_V, t: -LAG, kx, gt: G.gt };
    h.yawT = Math.atan2(x - h.pos.x, -h.pos.z); h.shoot(); phase('shot'); buzz(25);
  }
  function lose(text) { G.result = 'lost'; phase('after'); shout(text, true); audio.tone(300, 170, 0.35, 0.08); buzz(130); for (const m of us) m.act = 'enttaeuscht'; }
  function endShot() {
    const s = G.shot, b = B.ball.position, sg = Math.sign(s.x - s.kx) || 1; G.result = s.r; G.goalGt = G.gt; phase('after');
    if (s.r === 'goal') {
      G.home++; G.stat.goal++; $('#score').textContent = G.home + ':' + G.away; shout('TOR!'); audio.thud(0.35, 420); audio.cheer(0.32); buzz([60, 40, 120]);
      B.hitNet(s.x, s.y); B.burst(); B.hype.value = 1.1; G.free3 = V((s.x - G.hero.pos.x) * 0.5, 1.2, -5);
      G.hero.act = 'flieger'; G.hero.face('cheer'); us.forEach((m) => { if (m !== G.hero) { m.act = 'lauf'; m.face('cheer'); } }); opp.forEach((o) => { o.act = 'enttaeuscht'; });
    } else {
      const out = { save: 'Gehalten', over: 'Drüber', wide: 'Vorbei', post: 'Pfosten', bar: 'Latte' }[s.r]; shout(out, true); buzz(130);
      if (s.r === 'save') { audio.save(); G.free3 = V(sg * 3.5, 2.6, 5); B.hype.value = 0.6; }
      else if (s.r === 'post' || s.r === 'bar') { audio.thud(0.5, 1500); audio.tone(980, 940, 0.4, 0.1); G.free3 = s.r === 'bar' ? V(0, 4, 6) : V(-Math.sign(s.x) * 3, 1, 6); B.hype.value = 0.7; }
      else G.free3 = V((s.x - G.hero.pos.x) * 1.2, 1, -SHOT_V * 0.8);
      audio.crowdSwell(0.5, 1); us.forEach((m) => { m.act = 'enttaeuscht'; });
    }
    b.z = Math.min(b.z, 0.2);
  }
  function next() {
    $('#shout').hidden = true;
    if (G.n < LEVELS.length - 1) { setup(G.n + 1); phase('scan'); return; }
    phase('end'); finale(); $('#hud').hidden = true; $('#tools').hidden = true; tags.forEach((t) => { t.hidden = true; });
    const h = G.home, s = G.stat; $('#end-t').textContent = h > 1 ? 'Gedreht!' : h ? 'Punkt gerettet' : 'Knapp verloren';
    $('#end-s').textContent = `Endstand ${G.home}:${G.away}. ` + (h > 1 ? 'Das Stadion singt noch.' : h ? 'Einer fehlt noch zum Sieg.' : 'Wer sich früher umschaut, hat mehr Zeitlupe.');
    $('#end-l').innerHTML = [['Blicke', `${s.seen} von 9 Mitspielern gesehen`], ['Pässe', `${s.pass} von 3 angekommen`], ['Tore', `${s.goal} aus 3 Angriffen`]].map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('');
    $('#end').hidden = false; $('#again').focus({ preventScroll: true });
  }
  /* Schlussbild: das Team vor der Kurve, je nach Ausgang jubelnd oder geknickt */
  function finale() {
    G.hero = us[3]; us.forEach((m, i) => { m.place([-1.5, 1.5, 0.75, -0.55][i], [15.4, 15.4, 14.6, 16][i], 0); m.ring.visible = false; m.act = G.home > 1 ? 'jubel' : G.home ? 'lauf' : 'enttaeuscht'; m.actT = i * 0.31; m.face(G.home > 1 ? 'cheer' : 'focus'); });
    opp.forEach((o, i) => { o.place(9 + i, 5, 0); }); keeper.place(3, 1, 0); B.ball.position.set(0.6, BALL_R, 17); B.trPos.length = 0; G.snap = true; if (G.home > 1) { B.burst(); B.hype.value = 1; audio.cheer(0.25); }
  }
  function begin() {
    audio.unlock(); G.home = 0; G.away = 1; G.stat = { seen: 0, pass: 0, goal: 0 }; G.paused = false;
    for (const s of ['#start', '#end', '#paused']) $(s).hidden = true; $('#hud').hidden = false; $('#tools').hidden = false;
    audio.crowdStart(0.9); audio.tone(2100, 2050, 0.28, 0.08); setup(0); phase('scan');
  }

  /* ---------- Ein Schritt; dt ist Spielzeit, rt echte Zeit ---------- */
  function step(rt) {
    const want = G.slow ? SLOW : 1; G.ts += (want - G.ts) * (1 - Math.exp(-rt * 14)); const dt = rt * G.ts, p = G.phase;
    if (G.slow) { G.charge -= rt / SLOW_SEC; G.beat -= rt; if (G.beat <= 0) { G.beat = 0.62; audio.thud(0.5, 95); setTimeout(() => { if (G.slow) audio.thud(0.32, 80); }, 170); } if (G.charge <= 0) { G.charge = 0; setSlow(false); } }
    G.t += dt; G.gt += dt; G.clock += dt; B.time.value += rt; B.hype.value += ((p === 'run' ? 0.4 : 0.22) - B.hype.value) * (1 - Math.exp(-rt * 0.35));
    if (G.shoutT > 0) { G.shoutT -= rt; if (G.shoutT <= 0) $('#shout').hidden = true; }
    if (p === 'replay') { replay(rt); return; }
    ({ start: idle, end: idle, scan, pass, fly, run, shot, after })[p](dt, rt);
    for (const k of everyone()) k.animate(dt);
    B.stepNet(dt); B.stepConf(dt); B.stepTrail(p === 'fly' || p === 'shot');
    if (['run', 'shot', 'after'].includes(p) && G.rec.length < 900) G.rec.push({ gt: G.gt, b: B.ball.position.toArray(), k: everyone().map((k) => k.snap()) });
    camera(rt); slowUi();
  }
  /* Alle ohne besondere Aufgabe: Gegner halten ihre Linie, Mitspieler bieten sich an */
  function shape(dt, jog) {
    for (let k = 0; k < 3; k++) { const q = defAt(k, 0), o = opp[k]; o.runTo(q.x, q.z, 9, dt, Math.atan2(us[3].pos.x - o.pos.x, us[3].pos.z - o.pos.z)); }
    for (let i = 0; i < 3; i++) { const m = us[i]; m.runTo(m.pos.x, m.pos.z - 1, jog, dt, Math.atan2(us[3].pos.x - m.pos.x, us[3].pos.z - m.pos.z)); }
    keeper.runTo(keeperX(0) * 0.6, 0.9, 3, dt, 0);
  }
  function idle(dt) { if (G.phase === 'end') { for (const k of everyone()) k.speed = 0; if (G.home > 1) B.hype.value = Math.max(B.hype.value, 0.6); return; } shape(dt, 0); us[3].runTo(us[3].pos.x, us[3].pos.z, 0, dt); opp[3].runTo(G.side * 7.5, 20, 1, dt, 0); if (G.phase === 'start') dribble(us[3], dt); }
  function dribble(h, dt) {
    const b = B.ball.position, f = 0.62 + 0.14 * Math.sin(h.phase) * clamp(h.speed / 3, 0, 1), tx = h.pos.x + Math.sin(h.yaw) * f, tz = h.pos.z + Math.cos(h.yaw) * f, k = 1 - Math.exp(-dt * 14), ox = b.x, oz = b.z;
    b.x += (tx - b.x) * k; b.z += (tz - b.z) * k; b.y += (BALL_R - b.y) * k; spin(b.x - ox, b.z - oz);
  }
  const ax = new THREE.Vector3(); function spin(dx, dz) { const d = Math.hypot(dx, dz); if (d < 1e-5) return; ax.set(dz / d, 0, -dx / d); B.ball.rotateOnWorldAxis(ax, d / BALL_R); }
  function bar(f) { $('#bar').firstElementChild.style.transform = `scaleX(${clamp(f, 0, 1)})`; $('#bar').classList.toggle('hot', f < 0.35); }

  function scan(dt, rt) {
    const T = L().scan, h = us[3], b = B.ball.position, s = clamp(G.t / T, 0, 1); shape(dt, 0); bar(1 - s);
    if (!G.drag) { G.look += G.lookV * rt; G.lookV *= Math.exp(-rt * 5); } G.look = clamp(G.look + G.key * rt * 1.6, -0.95, 0.95);
    h.runTo(h.pos.x, h.pos.z, 0, dt, Math.PI - G.look * 0.35); h.look = -G.look * 0.8;
    const e = 1 - (1 - s) * (1 - s) * 0.4 - (1 - s) * 0.6, ox = b.x, oz = b.z; b.x = lerp(-2.5, h.pos.x, e); b.z = lerp(HOME.z + 17, h.pos.z - 0.55, e); b.y = BALL_R + Math.abs(Math.sin(e * 16)) * 0.25 * (1 - e); spin(b.x - ox, b.z - oz);
    opp[3].runTo(G.side * 7.5, 20.5, 1, dt, Math.atan2(h.pos.x - opp[3].pos.x, h.pos.z - opp[3].pos.z));
    for (let i = 0; i < 3; i++) {
      const m = us[i], a = Math.atan2(m.pos.x - B.camera.position.x, -(m.pos.z - B.camera.position.z)), near = Math.abs(a - camYaw()) < 0.17;
      G.dwell[i] = near ? G.dwell[i] + rt : 0;
      if (!G.seen[i] && G.dwell[i] > 0.18 && G.t > 0.35) { G.seen[i] = true; G.stat.seen++; G.charge = Math.min(1, G.charge + 1 / 3 + 0.001); audio.tone(620 + i * 130, 780 + i * 130, 0.12, 0.09); buzz(12); if (G.seen.every(Boolean)) audio.tone(1046, 1050, 0.3, 0.08); }
      tag(i, G.seen[i] && near);
    }
    if (s >= 1) { h.look = null; audio.kick(0.2); anchor(); tags.forEach((t) => { t.hidden = true; }); phase('pass'); }
  }
  G.dwell = [0, 0, 0]; G.key = 0;
  const camYaw = () => { const d = B.camera.getWorldDirection(new THREE.Vector3()); return Math.atan2(d.x, -d.z); };
  const tags = [0, 1, 2].map(() => { const t = el('div', 'tag'); t.hidden = true; $('#tags').append(t); return t; });
  function tag(i, on) {
    const t = tags[i], m = us[i]; if (!on) { t.hidden = true; return; }
    const free = i === G.freeMate, p = B.toScreen(m.pos.x, 2.25, m.pos.z), txt = free ? 'Frei' : 'Gedeckt'; if (t.textContent !== txt) { t.textContent = txt; t.className = 'tag ' + (free ? 'free' : 'marked'); }
    t.hidden = !p.front; t.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`;
  }
  function pass(dt) {
    const T = L().press, h = us[3], o = opp[3]; h.runTo(h.pos.x, h.pos.z - 1, 0.55, dt, Math.PI); anchor(); shape(dt, 0.55); dribble(h, dt); bar(1 - G.t / T);
    const left = Math.max(0.05, T - G.t), d = Math.hypot(h.pos.x - o.pos.x, h.pos.z - o.pos.z); o.runTo(h.pos.x + G.side * 0.5, h.pos.z - 0.35, Math.max(0, d - 0.55) / left, dt);
    const c = (i) => (blocker(G.lead[i]) ? '#ff4d5e' : '#4fe08a');
    for (let i = 0; i < 3; i++) { const sel = G.drag && G.drag.sel === i; if (G.slow) { B.lane(i, h.pos, G.lead[i], c(i), sel ? 1 : 0.6); tag(i, true); } else { B.lane(i, sel ? h.pos : null, G.lead[i], '#ffffff', 0.9); tag(i, false); } }
    if (G.drag && G.drag.raw && G.drag.sel < 0) B.lane(1, h.pos, G.drag.raw, '#ffffff', 0.45);
    if (G.t >= T) { tags.forEach((t) => { t.hidden = true; }); o.shoot(); B.ball.position.x += G.side * 0.1; G.free3 = V(-G.side * 4, 1.4, 3); audio.kick(0.6); lose('Ball weg'); }
  }
  function fly(dt) {
    const q = G.pass, b = B.ball.position; q.t += dt; shapeFly(dt);
    if (q.t < 0) { dribble(us[3], dt); return; }
    if (!q.go) { q.go = true; q.bx = b.x; q.bz = b.z; audio.kick(0.9); audio.crowdSwell(0.25, 1); }
    const s = Math.min(1, q.t / q.T), ox = b.x, oz = b.z; b.x = lerp(q.bx, q.to.x, s); b.z = lerp(q.bz, q.to.z, s); b.y = BALL_R + 0.12 * Math.sin(Math.PI * s); spin(b.x - ox, b.z - oz);
    if (q.stop && s >= q.stop.s) { const o = opp[q.stop.k]; G.lostTo = o; audio.kick(0.4); lose('Abgefangen'); return; }
    if (s >= 1) {
      if (q.i < 0) { G.free3 = V((q.to.x - q.from.x) / q.d * 9, 0, (q.to.z - q.from.z) / q.d * 9); lose('Fehlpass'); return; }
      G.stat.pass++; G.hero = us[q.i]; us[3].ring.visible = false; G.hero.ring.visible = true; G.runZ = G.hero.pos.z; G.chase = opp[2]; audio.kick(0.3); phase('run');
    }
  }
  function shapeFly(dt) {
    for (let k = 0; k < 3; k++) { const q = defAt(k, 0), o = opp[k]; o.runTo(q.x, q.z, 9, dt, Math.atan2(us[3].pos.x - o.pos.x, us[3].pos.z - o.pos.z)); }
    us[3].speed *= Math.exp(-dt * 5); opp[3].runTo(us[3].pos.x + G.side, us[3].pos.z - 0.6, 3, dt); keeper.runTo(keeperX(0) * 0.6, 0.9, 3, dt, 0);
    const q = G.pass, left = Math.max(0.02, q.T - q.t); for (let i = 0; i < 3; i++) { const m = us[i]; if (i === q.i) { const d = Math.hypot(q.to.x - m.pos.x, q.to.z - m.pos.z); m.runTo(q.to.x, q.to.z, d / left, dt, Math.PI); } else m.runTo(m.pos.x, m.pos.z - 1, 2.4, dt); }
  }
  function runners(dt) { /* Nebenrollen beim Abschluss */
    const h = G.hero; for (const m of us) if (m !== h) { if (m === us[3]) m.runTo(m.pos.x, 17, 3, dt); else m.runTo(m.pos.x * 1.02, Math.max(9.5, h.pos.z - 0.5), 3, dt); }
    for (const o of opp) if (o !== G.chase) o.runTo(o.pos.x, 13.5, 2.6, dt);
  }
  function run(dt) {
    const T = L().shot, h = G.hero, s = G.t / T; bar(1 - s); runners(dt);
    h.runTo(h.pos.x * 0.995, 7, Math.max(0.6, (G.runZ - 9.2) / T), dt, Math.atan2(-h.pos.x * 0.4, -h.pos.z)); dribble(h, dt);
    const sd = h.pos.x > 0 ? -1 : 1, gap = lerp(4.6, 0.75, clamp(s, 0, 1)); G.chase.runTo(h.pos.x + sd * 0.75, h.pos.z + gap, 8, dt, Math.PI);
    keeper.runTo(keeperX(0), 0.9, 6, dt, 0);
    const d = G.drag; if (d && d.aim) { const a = aimPoint(d); d.x = a.x; d.y = a.y; B.cross.visible = true; B.cross.position.set(a.x, a.y, 0.12); B.cross.material.color.set(!G.slow ? '#ffffff' : judge(a.x, a.y) === 'goal' ? '#4fe08a' : '#ff4d5e'); } else B.cross.visible = false;
    if (s >= 1) { G.free3 = V(sd * -3.5, 1.2, 2.5); G.chase.shoot(); audio.kick(0.6); lose('Abgegrätscht'); }
  }
  /* Zielpunkt aus dem Fingerweg, mit leichtem Zittern, das mit der Zeit wächst */
  function aimPoint(d) {
    let p = B.onPlane(d.ax, d.ay, 'z', 0); if (!p) p = V(0, 1, 0);
    const j = (0.05 + 0.13 * clamp(G.t / L().shot, 0, 1)) * (G.slow ? 0.25 : 1), t = B.time.value + G.jx;
    return { x: clamp(p.x + Math.sin(t * 5.3) * j, -7, 7), y: clamp(p.y + Math.cos(t * 6.7) * j, BALL_R, 6) };
  }
  function shot(dt) {
    const s = G.shot, b = B.ball.position, h = G.hero; s.t += dt; runners(dt); h.speed *= Math.exp(-dt * 6); G.chase.runTo(G.chase.pos.x, h.pos.z + 0.9, 4, dt, Math.PI);
    if (s.t < 0) { dribble(h, dt); keeper.runTo(s.kx, 0.9, 6, dt, 0); return; }
    if (!s.go) { s.go = true; s.b = b.clone(); audio.kick(1); audio.crowdSwell(0.6, 1.4); }
    const T = s.r === 'save' ? s.T * 0.93 : s.T, u = Math.min(1, s.t / T), z1 = s.r === 'save' ? 0.75 : 0;
    b.set(lerp(s.b.x, s.x, u), lerp(s.b.y, s.y, u) + 4 * u * (1 - u) * (0.18 + 0.12 * s.y), lerp(s.b.z, z1, u)); B.ball.rotation.x -= dt * 26; B.ball.rotation.y += dt * 8;
    dive(s.t); if (u >= 1) endShot();
  }
  function dive(t) {
    const s = G.shot, dx = s.x - s.kx, sg = Math.sign(dx) || 1, d = Math.min(Math.abs(dx), reachOf()), k = smooth(0, Math.max(0.12, s.T - REACT), t - REACT);
    if (t < REACT * 0.6) return; keeper.act = 'hecht'; const hi = clamp(s.y, 0.35, 2.0), full = Math.abs(dx) < 0.75 ? 0.25 : Math.acos(clamp(hi / 2.15, 0.12, 0.97)), late = smooth(s.T + 0.1, s.T + 0.55, t);
    keeper.roll = -sg * lerp(full, Math.abs(dx) < 0.75 ? 0.25 : 1.42, late) * k; keeper.pos.x = lerp(s.kx, s.kx + sg * (d - Math.sin(full) * 1.9), k); keeper.lift = late > 0 ? 0.12 * late : 0;
  }
  function after(dt, rt) {
    const b = B.ball.position, h = G.hero;
    if (G.shot) { G.shot.t += dt; dive(G.shot.t); }
    if (G.free3) {
      const v = G.free3; v.y -= 9.8 * dt; const ox = b.x, oz = b.z; b.addScaledVector(v, dt); spin(b.x - ox, b.z - oz);
      if (b.y < BALL_R) { b.y = BALL_R; v.y = Math.abs(v.y) > 0.9 ? -v.y * 0.5 : 0; const f = Math.exp(-dt * 6); v.x *= f; v.z *= f; }
      const f = Math.exp(-dt * 0.6); v.x *= f; v.z *= f;
      if (G.result === 'goal') { const back = -1.75 + 0.75 * clamp(b.y / GOAL_H, 0, 1); if (b.z < back) { b.z = back; v.z *= -0.12; v.x *= 0.3; } b.x = clamp(b.x, -GOAL_W / 2 + BALL_R, GOAL_W / 2 - BALL_R); b.y = Math.min(b.y, GOAL_H - 0.2); if (b.z > -0.4 && v.z > 0) v.z = 0; }
      else if (b.z < -4.9) { b.z = -4.9; v.z *= -0.35; }
    } else if (G.lostTo) dribble(G.lostTo, dt);
    if (G.result === 'goal') {
      const sd = h.pos.x > 0 ? 1 : -1; h.runTo(h.pos.x + sd * 2, h.pos.z + 5, G.t < 2 ? 4 : 0, dt, sd * 0.38);
      if (G.t > 2 && h.act !== 'jubel') { h.act = 'jubel'; h.actT = 0; }
      us.forEach((m, i) => { if (m === h) return; const a = i * 2.1, left = m.runTo(h.pos.x + Math.sin(a) * 1.3 - sd * 0.4, h.pos.z - 0.9 - Math.abs(Math.cos(a)) * 0.6, 7, dt); if (left < 0.6 && G.t > 1.6 && m.act !== 'jubel') { m.act = 'jubel'; m.yawT = 0; } });
      for (const o of opp) { o.speed *= Math.exp(-dt * 4); o.root.visible = o.pos.distanceTo(B.camera.position) > 4.4; }   /* niemand läuft dem Jubel ins Bild */
      if (G.t > 4) startReplay();
    } else {
      for (const k of [...us, ...opp]) k.speed *= Math.exp(-dt * 4);
      if (G.lostTo) { G.lostTo.act = 'lauf'; G.lostTo.runTo(G.lostTo.pos.x, G.lostTo.pos.z + 5, 4, dt); }
      if (!G.shot) keeper.runTo(keeper.pos.x, 0.9, 0, dt, 0);
      if (G.t > 2.3) next();
    }
  }

  /* ---------- Wiederholung ---------- */
  function startReplay() {
    const a = G.shot.gt - 0.9, z = G.goalGt + 0.95; G.rp = G.rec.filter((f) => f.gt >= a && f.gt <= z); if (G.rp.length < 8) { next(); return; }
    G.rt = 0; G.ri = 0; G.rnet = false; $('#shout').hidden = true; for (const o of opp) o.root.visible = true; phase('replay'); G.cam = G.n % 2 ? 'side' : 'net'; B.ct = 0.01; B.stepConf(0.02); G.hero.ring.visible = false;
  }
  function replay(rt) {
    const R = G.rp, t0 = R[0].gt; G.rt += rt * 0.42; const now = t0 + G.rt; while (G.ri < R.length - 2 && R[G.ri + 1].gt <= now) G.ri++;
    const a = R[G.ri], b = R[G.ri + 1], f = clamp((now - a.gt) / Math.max(1e-4, b.gt - a.gt), 0, 1), bp = B.ball.position;
    everyone().forEach((k, i) => k.load(a.k[i], b.k[i], f)); const ox = bp.x, oz = bp.z; bp.set(lerp(a.b[0], b.b[0], f), lerp(a.b[1], b.b[1], f), lerp(a.b[2], b.b[2], f)); spin(bp.x - ox, bp.z - oz);
    if (!G.rnet && now >= G.goalGt) { G.rnet = true; B.hitNet(G.shot.x, G.shot.y); audio.thud(0.25, 420); audio.crowdSwell(0.7, 1.6); B.hype.value = 1; }
    B.stepNet(rt * 0.42); B.stepTrail(now > G.shot.gt + LAG && now < G.goalGt);
    const c = B.camera, s = Math.sign(G.shot.x) || 1;
    if (G.cam === 'net') { c.position.set(G.shot.x * 0.55, 1.9 + G.rt * 0.12, -4.4); c.lookAt(lerp(bp.x, G.shot.x * 0.55, 0.45), clamp(bp.y, 0.7, 1.4), Math.max(bp.z, 1) * 0.8 + 1); fov(40); }
    else { c.position.set(s * (6.8 - G.rt * 0.5), 1.5, 4.2); c.lookAt(bp.x, clamp(bp.y, 0.6, 1.4) + 0.2, bp.z); fov(38); }
    B.light(bp.x, bp.z); if (now >= R[R.length - 1].gt) next();
  }

  /* ---------- Kamera ---------- */
  const cp = new THREE.Vector3(), cl = new THREE.Vector3(), curL = new THREE.Vector3(0, 0, 10); let curF = 50;
  function fov(h) { const c = B.camera, v = 2 * Math.atan(Math.tan(h * DEG / 2) / c.aspect) / DEG; curF = clamp(v, 38, 74); if (Math.abs(c.fov - curF) > 0.01) { c.fov = curF; c.updateProjectionMatrix(); } }
  function camera(rt) {
    const c = B.camera, p = G.phase, h = G.hero, b = B.ball.position; let hf = 26, k = 5;
    if (p === 'start') { const s = calm ? 0.35 : Math.sin(B.time.value * 0.09 + 0.35) * 0.75; cp.set(us[3].pos.x + Math.sin(s) * 5.4, 1.5, us[3].pos.z + Math.cos(s) * 5.4); cl.set(us[3].pos.x, 0.3, us[3].pos.z); hf = 26; k = 50; }
    else if (p === 'end') { const s = calm ? 0 : Math.sin(G.t * 0.25) * 0.3; cp.set(Math.sin(s) * 8.5, 1.8, 15.4 + Math.cos(s) * 8.5); cl.set(0, 0.1, 15.4); hf = 28; k = 50; }
    else if (p === 'scan') { const dx = Math.sin(G.look), dz = -Math.cos(G.look); cp.set(h.pos.x - dx * 3.3 - dz * 0.62, 2.5, h.pos.z - dz * 3.3 + dx * 0.62); cl.set(h.pos.x + dx * 9, 0.9, h.pos.z + dz * 9); hf = 30; k = 22; }
    else if (p === 'pass') { cp.set(us[3].pos.x * 0.6, 7.6, us[3].pos.z + 7.6); cl.set(0, 0, us[3].pos.z - 7.4); hf = 37; k = 4.5; }
    else if (p === 'fly') { cp.set(b.x * 0.75, 5.4, b.z + 7.2); cl.set(b.x * 0.8, 0.6, b.z - 6); hf = 32; k = 5; }
    else if (p === 'run' || p === 'shot') { const n = Math.hypot(h.pos.x, h.pos.z), z = p === 'shot' ? lerp(h.pos.z, b.z, 0.25) : h.pos.z; cp.set(h.pos.x + h.pos.x / n * 4.4, 2.55, z + 4.6); cl.set(p === 'shot' ? G.shot.x * 0.35 : h.pos.x * 0.12, 1.0, 0); hf = 28; k = 5.5; }
    else if (G.result === 'goal') { cp.set(h.pos.x * 0.8, 1.55, h.pos.z + 4.9); cl.set(h.pos.x, 1.25, h.pos.z); hf = 27; k = 3.2; }
    else { cp.copy(c.position); cl.set(b.x, 0.8, b.z); hf = 30; k = 2.5; }
    if (G.slow) hf *= 0.93;
    if (G.snap) { G.snap = false; k = 1e4; }
    const f = 1 - Math.exp(-rt * k); c.position.lerp(cp, f); curL.lerp(cl, f); c.lookAt(curL);
    if (p === 'after' && G.result === 'goal' && G.t < 0.5 && !calm) { const a = (0.5 - G.t) * 0.06; c.rotateX(Math.sin(G.t * 70) * a); c.rotateY(Math.cos(G.t * 57) * a); }
    curF += (clamp(2 * Math.atan(Math.tan(hf * DEG / 2) / c.aspect) / DEG, 38, 74) - curF) * f; c.fov = curF; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const q = p === 'pass' ? { x: 0, z: us[3].pos.z - 6 } : p === 'run' || p === 'shot' ? { x: h.pos.x * 0.5, z: 7 } : p === 'scan' ? { x: h.pos.x + Math.sin(G.look) * 7, z: h.pos.z - 6 } : p === 'after' && G.result === 'goal' ? h.pos : { x: b.x, z: b.z };
    G.lx = G.lx == null || k > 100 ? q.x : lerp(G.lx, q.x, f); G.lz = G.lz == null || k > 100 ? q.z : lerp(G.lz, q.z, f); B.light(G.lx, G.lz);
  }
  function hideMarks() { if (!B) return; for (let i = 0; i < 3; i++) B.lane(i, null); B.cross.visible = false; if (G.phase !== 'scan') tags.forEach((t) => { t.hidden = true; }); }

  /* ---------- Eingabe ---------- */
  const at = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('pointerdown', (e) => {
    if (G.paused || G.drag) return; const p = at(e);
    if (G.phase === 'replay') { if (G.rt > 0.15) next(); return; }
    if (!['scan', 'pass', 'run'].includes(G.phase)) return;
    try { cv.setPointerCapture(e.pointerId); } catch (x) { /* künstliche Zeiger */ }
    G.drag = { id: e.pointerId, x0: p.x, y0: p.y, lx: p.x, lt: performance.now(), sel: -1, raw: null, aim: false }; G.lookV = 0;
  });
  cv.addEventListener('pointermove', (e) => {
    const d = G.drag; if (!d || d.id !== e.pointerId || G.paused) return; const p = at(e), dx = p.x - d.x0, dy = p.y - d.y0, far = Math.hypot(dx, dy) > 14;
    if (G.phase === 'scan') { const now = performance.now(), m = (p.x - d.lx) / Math.min(B.w, 460) * 1.9, el = Math.max(8, now - d.lt) / 1000; G.look = clamp(G.look - m, -0.95, 0.95); G.lookV = clamp(-m / el, -4, 4) * 0.5; d.lx = p.x; d.lt = now; }
    else if (G.phase === 'pass') { d.sel = -1; d.raw = null; if (far) pick(d, dx, dy); }
    else if (G.phase === 'run') { if (far) d.aim = true; if (d.aim) { const b = B.ball.position, o = B.toScreen(b.x, b.y, b.z); d.ax = o.x + dx * 1.5; d.ay = o.y + dy * 1.7; } }
  });
  /* Wischrichtung einem Mitspieler zuordnen (auf dem Bildschirm, vom Ball aus gemessen) */
  function pick(d, dx, dy) {
    const b = us[3].pos, o = B.toScreen(b.x, 0.1, b.z), a = Math.atan2(dx, -dy); let best = 0.42;
    for (let i = 0; i < 3; i++) { const q = B.toScreen(G.lead[i].x, 0.1, G.lead[i].z); let w = Math.atan2(q.x - o.x, o.y - q.y) - a; w = Math.abs(Math.atan2(Math.sin(w), Math.cos(w))); if (w < best) { best = w; d.sel = i; } }
    if (d.sel < 0) { const n = Math.hypot(dx, dy), g = B.onPlane(o.x + dx / n * 160, o.y + dy / n * 160, 'y', 0); if (g) { const vx = g.x - G.from.x, vz = g.z - G.from.z, l = Math.hypot(vx, vz) || 1; d.raw = { x: G.from.x + vx / l * 13, z: G.from.z + vz / l * 13 }; } }
  }
  function up(e) {
    const d = G.drag; if (!d || d.id !== e.pointerId) return; G.drag = null; if (G.paused || e.type === 'pointercancel') { hideMarks(); return; }
    const p = at(e), tap = Math.hypot(p.x - d.x0, p.y - d.y0) <= 14;
    if (G.phase === 'pass') {
      if (tap) { let n = 80, s = -1; for (let i = 0; i < 3; i++) for (const q of [us[i].pos, G.lead[i]]) { const o = B.toScreen(q.x, 0.8, q.z), w = Math.hypot(o.x - p.x, o.y - p.y); if (w < n) { n = w; s = i; } } if (s >= 0) doPass(s); }
      else if (d.sel >= 0) doPass(d.sel); else if (d.raw) doPass(-1, d.raw);
    } else if (G.phase === 'run') {
      if (d.aim && d.x != null) { if (d.ay < B.toScreen(B.ball.position.x, 0, B.ball.position.z).y - 24) doShot(d.x, d.y); }
      else if (tap) { d.ax = p.x; d.ay = p.y; const a = aimPoint(d); if (Math.abs(a.x) < 5 && a.y < 4 && a.y > BALL_R) doShot(a.x, a.y); }
    }
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const toggleSlow = () => { if (G.paused || !['pass', 'run'].includes(G.phase) || G.charge <= 0.02) return; setSlow(!G.slow); slowUi(); };
  $('#slow').addEventListener('pointerdown', (e) => { e.preventDefault(); toggleSlow(); });
  $('#slow').addEventListener('click', (e) => { if (e.detail === 0) toggleSlow(); });   /* Tastatur */
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') G.key = -1; else if (e.key === 'ArrowRight') G.key = 1;
    else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (!e.repeat) toggleSlow(); }
    else if (e.key === 'Escape' && !$('#hud').hidden) pause(!G.paused);
    else if (!G.paused && G.phase === 'pass' && '123'.includes(e.key)) doPass(+e.key - 1);
  });
  addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') G.key = 0; });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  function pause(on) {
    if (on === G.paused || $('#hud').hidden) return; G.paused = on; G.drag = null; $('#paused').hidden = !on; $('#tools').hidden = on;
    if (on) { audio.crowdStop(); $('#resume').focus({ preventScroll: true }); } else { audio.unlock(); audio.crowdStart(0.9); }
  }
  $('#play').onclick = begin; $('#again').onclick = begin; $('#restart').onclick = begin; $('#resume').onclick = () => pause(false); $('#pause').onclick = () => pause(true);
  $('#snd').onclick = () => { audio.on = !audio.on; if (audio.on) { audio.unlock(); audio.crowdStart(0.9); } else audio.crowdStop(); $('#snd').setAttribute('aria-label', audio.on ? 'Ton aus' : 'Ton an'); $('#snd-on').style.display = audio.on ? '' : 'none'; $('#snd-off').style.display = audio.on ? 'none' : ''; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!$('#hud').hidden) pause(true); } });
  addEventListener('resize', size); if (window.ResizeObserver) new ResizeObserver(size).observe(box);

  /* ---------- Start und Schleife ---------- */
  let last = 0, manual = false;
  function loop(now) {
    requestAnimationFrame(loop); const ms = now - last; last = now; if (manual || document.hidden || G.lostGl) return;
    if (!G.paused) step(Math.min(0.05, Math.max(0.001, ms / 1000)));
    B.render(); if (ms < 250) B.watch(ms);
  }
  function ready() {
    if (B) return;
    try { build(); } catch (e) { console.error(e); $('#play').textContent = '3D läuft auf diesem Gerät nicht'; return; }
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); G.lostGl = true; });
    cv.addEventListener('webglcontextrestored', () => { G.lostGl = false; size(); });
    window.ANGRIFF = { G, B, us, opp, keeper, step, judge, blocker, keeperX, doPass, doShot, begin, stop: () => { manual = true; } };
    $('#play').disabled = false; $('#play').textContent = 'Anpfiff'; G.snap = true; last = performance.now(); requestAnimationFrame(loop);
  }
  const fonts = document.fonts ? Promise.race([Promise.all(['900 50px "Big Shoulders Display"', '600 16px Barlow'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]) : Promise.resolve();
  const models = new Promise((r) => { if (window.KM_MODELS && KM_MODELS.ready) r(); else { addEventListener('km-models', r, { once: true }); setTimeout(r, 6000); } });
  Promise.all([fonts.catch(() => {}), models]).then(() => setTimeout(ready, 30));
}
