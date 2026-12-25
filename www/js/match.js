/* KickMind – Match: ein Spieltag als durchgehende 3D-Szene statt einzelner Mini-Spiele.
   Szenen: Angriff (Umschauen, Pass, Abschluss), Doppelpass im Takt, Ecke mit gemerktem
   Laufweg, Gegenangriff mit dir im Tor. Braucht die Bühne aus buehne.js; ohne 3D läuft in
   der App der bisherige Spieltag mit Mini-Spielen.
   Passweg und Reichweite des Torwarts sind feste Rechnungen ohne Zufall im Moment der Aktion.
   Darum zeigt die Zeitlupe in Grün und Rot genau das an, was danach passiert. */
'use strict';

const MATCH = { on: true };
{
  const HOME = { x: 0, z: 27 }, MATE_POS = [[-4.3, 16.2], [0.3, 14.6], [4.3, 16.2]], SPOTS = [[-3.4, 9.4], [-1.9, 5.8], [0, 10.6], [1.9, 5.8], [3.4, 9.4]];
  const PASS_V = 16, SHOT_V = 21, LAG = 0.12, REACT = 0.17, SLOW = 0.2, SLOW_SEC = 2.8, OWN = 3, AWAY_KITS = ['#e0394a', '#2aa866', '#7a4fd4', '#ff8a3d', '#2f7fe8'];
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = $('#m-box'), ui3 = { task: $('#m-task'), t: $('#m-task-t'), s: $('#m-task-s'), bar: $('#m-bar'), slow: $('#m-slow'), ring: $('#m-slow-ring'), slowT: $('#m-slow-t'), score: $('#m-score'), min: $('#m-min'), shout: $('#m-shout'), replay: $('#m-replay'), pause: $('#m-pause'), hud: $('#m-hud'), rival: $('#m-rival'), btn: $('#m-btn-pause') };
  let B, us, opp, keeper, sig = '', opts = null, lv = null;
  const G = { phase: 'aus' }, V = (x, y, z) => new THREE.Vector3(x, y, z);
  MATCH.G = G;

  /* ---------- Aufbau ---------- */
  const dist = (a, b) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16); return Math.abs((p >> 16) - (q >> 16)) + Math.abs(((p >> 8) & 255) - ((q >> 8) & 255)) + Math.abs((p & 255) - (q & 255)); };
  function build() {
    G.mine = null; const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); box.prepend(cv);
    const me = figureOf(null), R = RIVALS[opts.st], kit = (pattern, c2) => Object.assign({}, ITEM[DEFAULT_EQUIP.kit], { pattern, c2 }), none = ITEM[DEFAULT_EQUIP.acc];
    B = new Buehne(cv, STAGES[opts.st].scene, me.ball);
    const own = { jersey: me.jersey, shorts: me.shorts, kit: me.kit, acc: none }, away = { jersey: AWAY_KITS.reduce((a, c) => (dist(c, me.jersey) > dist(a, me.jersey) + 60 ? c : a)), shorts: '#33203a', kit: me.kit.pattern === 'plain' ? kit('hoops', '#f7f3e6') : kit('plain'), acc: none };
    const P = (base, hair, hairCol, skin, number, gender) => new Kicker(B.scene, Object.assign({ hair, hairCol, skin, number, gender: gender || 'm' }, base));
    const nums = [11, 9, 7, 5, 3].filter((n) => n !== me.number);
    us = [P(own, 'zopf', '#6b3f22', '#e8b48c', nums[0], 'f'), P(own, 'locken', '#2a1a16', '#8d5a35', nums[1]), P(own, 'kurz', '#d9a441', '#f3d2b3', nums[2]), new Kicker(B.scene, me)];
    opp = [P(away, 'buzz', '#2a1a16', '#c68654', 4), P(away, 'dutt', '#c9682c', '#f3d2b3', 5, 'f'), P(away, 'iro', '#1c1a22', '#e0ac84', 6), P(Object.assign({}, away, { acc: Object.assign({}, none, R.look.acc) }), R.look.hair, R.look.hairCol, R.look.skin, R.num)];
    keeper = P({ jersey: '#ffd23f', shorts: '#1b1a2e', kit: kit('plain'), acc: none }, 'kurz', '#1f1613', '#c68654', 1);
    $('#m-home').style.background = me.jersey; $('#m-home').style.color = luminance(me.jersey) > 0.6 ? '#1b1a2e' : '#ffffff'; $('#m-away').style.background = away.jersey; $('#m-away').textContent = R.name.split(' ')[0];
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (B && B.renderer.domElement === cv && G.phase !== 'aus') { MATCH.on = false; const r = opts.onFail; drop(); G.phase = 'aus'; r(); } });
    if (window.KM_MODELS && KM_MODELS.ready) sig = signature(); else sig = ''; /* ohne Modelle gebaut: beim nächsten Mal neu */
  }
  const signature = () => opts.st + JSON.stringify(figureOf(null));
  function drop() { if (!B) return; const cv = B.renderer.domElement; const b = B; B = null; sig = ''; b.dispose(); cv.remove(); us = opp = keeper = null; }
  const everyone = () => [...us, ...opp, keeper], me = () => us[OWN];
  function size() { const r = box.getBoundingClientRect(); if (B && r.width > 1 && r.height > 1) B.resize(r.width, r.height); }

  /* Schwierigkeit: steigt mit dem Spieltag, der Rivale färbt sie ein */
  function level(m, st) {
    const q = clamp(m / 7, 0, 1), L = (a, b) => lerp(a, b, q), R = RIVALS[st];
    return { q, scan: L(5.4, 4.0), press: L(6.6, 4.8) * R.press, amp: L(1.75, 1.35), per: L(3.1, 2.2), keeper: L(3.9, 5.2), sway: L(2.8, 1.95), shot: L(4.5, 3.4), beat: L(0.98, 0.74), tol: L(0.27, 0.19), path: Math.round(L(3, 5)), fly: L(1.0, 0.72), feints: L(0, 2.4) };
  }

  /* ---------- Ablauf des Matches ---------- */
  function open(o) {
    opts = o; if (B && sig !== signature()) drop();
    if (!B) build();
    lv = level(o.m, o.st);
    Object.assign(G, { phase: 'rival', t: 0, gt: 0, clock: 0, ts: 1, slow: false, charge: 0, home: 0, away: 0, n: 0, plan: MATCH_PLAN[o.m].split(''), extra: false, paused: false, rec: [], drag: null, hits: 0, tries: 0, saves: 0, goals: 0, log: [], result: null, last: null, key: 0, shoutT: 0 });
    size(); score(); setSlow(false); ui3.pause.hidden = true; ui3.shout.hidden = true; ui3.replay.hidden = true; ui3.hud.hidden = true; ui3.rival.hidden = false; tagsOff();
    const R = RIVALS[o.st]; $('#m-r-day').textContent = _t('Spieltag {n}', { n: o.m + 1 }); $('#m-r-name').textContent = R.name; $('#m-r-team').textContent = _t(R.team) + '. ' + _t(R.style); $('#m-r-line').textContent = quote(R.lines[o.m]);
    $('#m-r-event').hidden = !o.derby; clear(); lineUp(); G.snap = true; step(0.001); B.render();
    $('#m-go').focus({ preventScroll: true });
  }
  function lineUp() { /* Anstoß-Bild: der Rivale vorn, sein Team dahinter */
    opp[3].place(0, 14, 0.12); opp[0].place(-1.7, 12.4, 0.2); opp[1].place(1.6, 12.2, -0.15); opp[2].place(3.1, 11.4, -0.2); keeper.place(-3.2, 11.2, 0.2);
    us.forEach((k, i) => k.place(-6 + i * 4, 30, Math.PI)); B.ball.position.set(0.55, BALL_R, 14.6);
  }
  function kickoff() {
    if (G.phase !== 'rival') return;
    audio.unlock(); audio.crowdStart(Math.max(0.35, STAGES[opts.st].crowd)); audio.tone(2100, 2050, 0.28, 0.08); ui3.rival.hidden = true; ui3.hud.hidden = false; scene(0);
  }
  function scene(n) {
    G.n = n; G.kind = G.plan[n]; ui3.min.textContent = G.extra ? '90.+3' : Math.round(88 * (n + 0.75) / G.plan.length) + '.';
    G.learn = !S.cnt.games.includes(SCENE_GAME[G.kind]); if (G.learn) S.cnt.games.push(SCENE_GAME[G.kind]);
    clear(); SETUP[G.kind](); G.snap = true;
  }
  function clear() {
    G.t = 0; G.clock = 0; G.look = 0; G.lookV = 0; G.seen = [false, false, false]; G.dwell = [0, 0, 0]; setSlow(false); G.rec = []; G.drag = null; G.shot = null; G.pass = null; G.free3 = null; G.result = null; G.lostTo = null; G.own = null; G.header = false;
    const k = us.findIndex((u) => u === G.mine); if (G.mine && k !== OWN) { [us[k], us[OWN]] = [us[OWN], us[k]]; } G.mine = us[OWN];
    for (const f of everyone()) { f.ring.visible = false; f.root.visible = true; } keeper.act = 'lauf'; B.net.visible = true;
    B.trPos.length = 0; B.ct = 0.01; B.stepConf(0.02); B.netHit = { x: 0, y: 0, t: 9 }; B.stepNet(0); B.clearSpots(); B.stepDust(9); hideMarks(); ui3.shout.hidden = true;
  }
  function score() { ui3.score.textContent = G.home + ':' + G.away; }
  /* Eine Szene ist vorbei: fürs Kopf-Profil merken, dann weiter */
  function next() {
    G.log.push({ gi: SCENE_GAME[G.kind], ok: G.kind === 'T' ? G.result === 'save' : G.result === 'goal' });
    ui3.shout.hidden = true; G.last = G.result;
    if (G.n + 1 < G.plan.length) { scene(G.n + 1); return; }
    if (G.home === G.away && !G.extra) { G.extra = true; G.plan.push('A'); scene(G.n + 1); shout(_t('Nachspielzeit'), true); return; }
    finish();
  }
  function finish() {
    phase('ende'); ui3.hud.hidden = true; ui3.btn.hidden = false; audio.tone(2100, 2050, 0.2, 0.08); setTimeout(() => { if (G.phase === 'ende') audio.tone(2100, 1900, 0.5, 0.08); }, 260);
    const won = G.home > G.away; clear(); G.phase = 'ende'; G.t = 0;
    us.forEach((m, i) => { m.place([-1.5, 1.5, 0.75, -0.55][i], [15.4, 15.4, 14.6, 16][i], 0); m.act = won ? 'jubel' : 'enttaeuscht'; m.actT = i * 0.31; m.face(won ? 'cheer' : 'focus'); });
    opp.forEach((o, i) => { o.place(9 + i, 5, 0); }); keeper.place(3, 1, 0); B.ball.position.set(0.6, BALL_R, 17); G.snap = true; if (won) { B.burst(); B.hype.value = 1; audio.cheer(0.28); }
    shout(G.home + ':' + G.away);
  }
  function done(quit) {
    const r = { home: G.home, away: G.away, won: !quit && G.home > G.away, quit: !!quit, hits: G.hits, tries: G.tries, saves: G.saves, goals: G.goals, log: G.log, rival: RIVALS[opts.st] };
    G.phase = 'aus'; setSlow(false); ui3.pause.hidden = true; opts.onDone(r);
  }

  /* ---------- Szenen vorbereiten ---------- */
  const TAKT = { x: 1.45, z0: 30, end: 13 }; /* Doppelpass: Abstand zur Mitte, Start und Ende des Laufs */
  function oppGoal() { keeper.place(0, 0.9, 0); keeper.act = 'bereit'; }
  const SETUP = {
    A() {
      let f; do { f = (Math.random() * 3) | 0; } while (f === G.lastFree); G.lastFree = f; G.freeMate = f; G.shuttlePh = rand(0, 6.28);
      /* Jeder zweite Angriff läuft auf dich zu: dann schließt du selbst ab */
      G.swap = !G.swap; const own = us[OWN]; if (G.swap) { [us[OWN], us[f]] = [us[f], us[OWN]]; }
      us[3].place(HOME.x, HOME.z, Math.PI); MATE_POS.forEach(([x, z], i) => us[i].place(x, z, i === 1 ? 0 : (i ? -0.35 : 0.35)));
      G.hero = us[3]; G.marked = [0, 1, 2].filter((i) => i !== f); anchor();
      [0, 1, 2].forEach((k) => { const c = defAt(k, 0); opp[k].place(c.x, c.z, 0); });
      G.side = f === 0 ? 1 : f === 2 ? -1 : (Math.random() < 0.5 ? 1 : -1); opp[3].place(G.side * 7.5, 20, 0); oppGoal(); own.ring.visible = true;
      B.ball.position.set(-2.5, BALL_R, HOME.z + 17); phase('scan');
    },
    D() {
      const z = TAKT.z0, own = us[OWN]; own.place(-TAKT.x, z, Math.PI); us[0].place(TAKT.x, z - 0.6, Math.PI); us[1].place(-3.9, z - 7, Math.PI); us[2].place(4, z - 8, Math.PI);
      opp[0].place(-0.5, 24, 0); opp[1].place(0.6, 19, 0); opp[2].place(-0.4, 14.5, 0); opp[3].place(2.6, z + 3.6, Math.PI); oppGoal(); G.hero = own;
      Object.assign(G, { hop: 0, hops: 6, hopT: -1.15, hopAt: 0, tapped: null, perfect: 0, wound: 0, arc: 0 }); B.ball.position.set(-TAKT.x * 0.8, BALL_R, z - 0.7); phase('takt');
    },
    E() {
      const own = us[OWN]; own.place(0, 14.5, Math.PI); us[0].place(-5.6, 12, Math.PI); us[1].place(5.4, 12.2, Math.PI); us[2].place(16.5, 1, -Math.PI / 2);
      opp[0].place(-2.8, 7.4, 0); opp[1].place(0.7, 8.2, 0); opp[2].place(2.9, 7.6, 0); opp[3].place(-0.8, 5, 0); oppGoal(); G.hero = own; own.ring.visible = true;
      const p = []; while (p.length < lv.path) { const k = (Math.random() * 5) | 0; if (k !== p[p.length - 1] && !(p.length === lv.path - 1 && k === p[0])) p.push(k); }
      Object.assign(G, { path: p, step: 0 }); B.ball.position.set(16, BALL_R, 0.4); phase('merken');
    },
    T() {
      const own = us[OWN]; own.place(0, 0.9, 0); own.act = 'bereit'; own.ring.visible = false; us[0].place(-2.6, 15, 0); us[1].place(3.2, 16, 0); us[2].place(0.4, 27, 0); keeper.place(0, 44, Math.PI); keeper.root.visible = false;
      const s = Math.random() < 0.5 ? -1 : 1, st = opp[3]; st.place(s * 2.4, 21, Math.PI); opp[0].place(-5, 20, Math.PI); opp[1].place(5.2, 21, Math.PI); opp[2].place(1, 27, Math.PI); G.hero = st; B.net.visible = false;
      const n = Math.floor(lv.feints + Math.random() * 0.99); G.own = { side: Math.random() < 0.5 ? -1 : 1, y: Math.random() < 0.55 ? 0.45 : 1.65, feints: n, next: 1.7, wind: -1, dive: null, fly: lv.fly * (G.last === 'lost' ? 0.92 : 1), kx: 0 };
      B.ball.position.set(s * 2.4, BALL_R, 20.4); phase('kontra');
    }
  };
  /* Laufziel jedes Mitspielers und Passlinie: danach richtet sich, wo die Gegner stehen */
  function anchor() { const h = us[3].pos; G.lead = [0, 1, 2].map((i) => { const p = us[i].pos; return { x: p.x * 0.9, z: p.z - 3.2 }; }); G.from = { x: h.x, z: h.z - 0.6 }; }
  /* Gegner k in dt Sekunden: 0 und 1 stehen im Passweg ihrer Mitspieler, 2 pendelt vor dem freien */
  function defAt(k, dt) {
    const i = k < 2 ? G.marked[k] : G.freeMate, a = G.from, b = G.lead[i], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), t = G.clock + dt;
    const u = k < 2 ? 0.66 : 0.5, off = k < 2 ? Math.sin(t * 2.1 + k * 2) * 0.22 : Math.sin(t * Math.PI * 2 / lv.per + G.shuttlePh) * lv.amp;
    return { x: a.x + dx * u - dz / d * off, z: a.z + dz * u + dx / d * off };
  }
  /* Kommt ein Pass an, der jetzt gespielt wird? Liefert null oder den Gegner, der ihn abfängt */
  function blocker(to) {
    const a = G.from, d = Math.hypot(to.x - a.x, to.z - a.z);
    for (let s = 1.2; s < d; s += 0.12) { const x = a.x + (to.x - a.x) * s / d, z = a.z + (to.z - a.z) * s / d; for (let k = 0; k < 3; k++) { const q = defAt(k, LAG + s / PASS_V); if (Math.hypot(q.x - x, q.z - z) < 0.72) return { k, s: s / d }; } }
    return null;
  }
  const keeperX = (dt) => clamp(G.hero.pos.x * 0.32 + Math.sin((G.clock + dt) * Math.PI * 2 / lv.sway) * 0.95, -1.7, 1.7);
  const reachOf = () => 0.7 + lv.keeper * Math.max(0, G.hero.pos.z / SHOT_V - REACT);
  /* Schussausgang: feste Rechnung aus Ziel, Entfernung und Stellung des Torwarts */
  function judge(x, y) {
    const ax = Math.abs(x), W = GOAL_W / 2;
    if (y > GOAL_H + 0.14) return 'over'; if (ax > W + 0.17) return 'wide'; if (ax > W - 0.1) return 'post'; if (y > GOAL_H - 0.08) return 'bar';
    return Math.abs(x - keeperX(LAG)) < reachOf() - Math.max(0, y - 1.4) * 0.7 ? 'save' : 'goal';
  }

  /* ---------- Phasen ---------- */
  const TASK = {
    scan: ['Schau dich um', 'Wische nach links und rechts. Wer frei steht, bekommt den Ball.'], pass: ['Pass durch die Lücke', 'Wische zum freien Mitspieler, wenn der Weg offen ist.'],
    run: ['Abschluss', 'Ziehen zum Zielen, loslassen zum Schießen.'], takt: ['Doppelpass', 'Tippe genau dann, wenn der Kreis sich schließt.'],
    merken: ['Ecke: Merk dir den Laufweg', 'Die Punkte leuchten nacheinander auf.'], laufen: ['Lauf dich frei', 'Tippe die Punkte in derselben Reihenfolge an.'],
    kontra: ['Du bist im Tor', 'Wische in die Ecke, in die der Schuss geht. Vorsicht, Finten!']
  }, TIMED = ['scan', 'pass', 'run', 'laufen'], SLOWABLE = ['pass', 'run', 'kontra', 'takt'];
  function phase(p) {
    G.phase = p; G.t = 0; G.drag = null; hideMarks(); const T = TASK[p];
    ui3.task.hidden = !T; ui3.bar.hidden = !TIMED.includes(p); ui3.replay.hidden = p !== 'replay';
    if (T) { ui3.t.textContent = _t(T[0]); ui3.s.textContent = _t(T[1]); ui3.s.hidden = !G.learn; }
    if (!SLOWABLE.includes(p)) setSlow(false);
    if (p === 'run') G.jx = rand(0, 6);
    slowUi();
  }
  function shout(t, small) { const s = ui3.shout; s.hidden = true; void s.offsetWidth; s.textContent = t; s.className = 'm-shout' + (small ? ' small' : ''); s.hidden = false; G.shoutT = 2; }
  function count(ok) { G.tries++; if (ok) G.hits++; }
  function setSlow(on) { if (on === G.slow) return; G.slow = on; box.classList.toggle('slow', on); if (on) { audio.tone(420, 110, 0.5, 0.12); buzz(20); G.beat = 0; } else if (SLOWABLE.includes(G.phase)) audio.tone(160, 380, 0.25, 0.08); }
  const charge = (n) => { G.charge = Math.min(1, G.charge + n); };
  let sk = -1, sc = -1;
  function slowUi() {
    const can = SLOWABLE.includes(G.phase) && G.charge > 0.02, key = (can ? 1 : 0) + (G.slow ? 2 : 0) + (TASK[G.phase] || G.phase === 'fly' ? 4 : 0);
    if (sk !== key) { sk = key; ui3.slow.hidden = !(key & 4); ui3.slow.disabled = !can; ui3.slow.classList.toggle('ready', can && !G.slow); ui3.slowT.textContent = _t(G.slow ? 'Normal' : 'Zeitlupe'); }
    const c = Math.round(G.charge * 100); if (sc !== c) { sc = c; ui3.ring.setAttribute('stroke-dasharray', c + ' 100'); }
  }
  function doPass(i, raw) {
    const to = i >= 0 ? G.lead[i] : raw, stop = blocker(to), d = Math.hypot(to.x - G.from.x, to.z - G.from.z); count(i >= 0 && !stop);
    for (const o of opp) o.tried = false; G.pass = { i, to, stop, d, T: d / PASS_V, t: -LAG, from: G.from }; us[3].yawT = Math.atan2(to.x - G.from.x, to.z - G.from.z); us[3].shoot(); phase('fly'); buzz(15);
  }
  function doShot(x, y) {
    const r = judge(x, y), h = G.hero, kx = keeperX(LAG); count(r === 'goal'); G.shot = { x, y, r, T: h.pos.z / SHOT_V, t: -LAG, kx, gt: G.gt, reach: reachOf() };
    h.yawT = Math.atan2(x - h.pos.x, -h.pos.z); h.shoot(); phase('shot'); buzz(25);
  }
  function lose(text) { for (const k of [...us, ...opp]) { k.pep = k.stance = k.call = 0; k.look = null; k.root.visible = true; } G.result = 'lost'; phase('after'); shout(_t(text), true); audio.tone(300, 170, 0.35, 0.08); buzz(130); for (const m of us) m.act = 'enttaeuscht'; }
  function endShot() {
    const s = G.shot, b = B.ball.position, sg = Math.sign(s.x - s.kx) || 1; G.result = s.r; G.goalGt = G.gt; phase('after');
    if (s.r === 'goal') {
      G.home++; G.goals++; score(); shout(_t('TOR!')); audio.thud(0.35, 420); audio.cheer(0.32); buzz([60, 40, 120]);
      B.hitNet(s.x, s.y); B.burst(); B.hype.value = 1.1; G.free3 = V((s.x - G.hero.pos.x) * 0.5, 1.2, -5);
      G.hero.act = 'flieger'; G.hero.face('cheer'); us.forEach((m) => { if (m !== G.hero) { m.act = 'lauf'; m.face('cheer'); } }); opp.forEach((o) => { o.act = 'enttaeuscht'; });
    } else {
      shout(_t({ save: 'Gehalten', over: 'Drüber', wide: 'Vorbei', post: 'Pfosten', bar: 'Latte' }[s.r]), true); buzz(130);
      if (s.r === 'save') { audio.save(); G.free3 = V(sg * 3.5, 2.6, 5); B.hype.value = 0.6; }
      else if (s.r === 'post' || s.r === 'bar') { audio.thud(0.5, 1500); audio.tone(980, 940, 0.4, 0.1); G.free3 = s.r === 'bar' ? V(0, 4, 6) : V(-Math.sign(s.x) * 3, 1, 6); B.hype.value = 0.7; }
      else G.free3 = V((s.x - G.hero.pos.x) * 1.2, 1, -SHOT_V * 0.8);
      audio.crowdSwell(0.5, 1); us.forEach((m) => { m.act = 'enttaeuscht'; });
    }
    b.z = Math.min(b.z, 0.2);
  }

  /* ---------- Ein Schritt; dt ist Spielzeit, rt echte Zeit ---------- */
  const STEP = { rival: stand, ende: stand, scan, pass, fly, run, shot, after, takt, merken, laufen, flanke, kontra };
  function step(rt) {
    if (G.phase === 'aus' || !B) return;
    const want = G.slow ? SLOW : 1; G.ts += (want - G.ts) * (1 - Math.exp(-rt * 14)); const dt = rt * G.ts, p = G.phase;
    if (G.slow) { G.charge -= rt / SLOW_SEC; G.beat -= rt; if (G.beat <= 0) { G.beat = 0.62; audio.thud(0.5, 95); setTimeout(() => { if (G.slow) audio.thud(0.32, 80); }, 170); } if (G.charge <= 0) { G.charge = 0; setSlow(false); } }
    G.t += dt; G.gt += dt; G.clock += dt; B.time.value += rt; B.hype.value += ((p === 'run' ? 0.4 : 0.22) - B.hype.value) * (1 - Math.exp(-rt * 0.35));
    if (G.shoutT > 0) { G.shoutT -= rt; if (G.shoutT <= 0) ui3.shout.hidden = true; }
    if (p === 'replay') { replay(rt); return; }
    STEP[p](dt, rt); if (G.phase === 'aus') return;
    for (const k of everyone()) k.animate(dt);
    B.stepNet(dt); B.stepConf(dt); B.stepDust(dt); B.stepTrail(p === 'fly' || p === 'shot' || p === 'flanke' || (p === 'kontra' && G.own && G.own.ft >= 0), p === 'fly' || p === 'flanke');
    if (['run', 'shot', 'after'].includes(p) && G.kind !== 'T' && G.rec.length < 900) G.rec.push({ gt: G.gt, b: B.ball.position.toArray(), k: everyone().map((k) => k.snap()) });
    camera(rt); slowUi();
  }
  function stand(dt) { for (const k of everyone()) k.speed = 0; if (G.phase === 'ende') { if (G.home > G.away) B.hype.value = Math.max(B.hype.value, 0.6); if (G.t > 2.6) done(); } }
  /* Alle ohne besondere Aufgabe beim Angriff: Gegner halten ihre Linie, Mitspieler bieten sich an */
  function shape(dt, jog) {
    for (let k = 0; k < 3; k++) { const q = defAt(k, 0), o = opp[k]; o.runTo(q.x, q.z, 9, dt, Math.atan2(us[3].pos.x - o.pos.x, us[3].pos.z - o.pos.z)); o.stance = 1; o.pep = 1.6; }
    for (let i = 0; i < 3; i++) { const m = us[i], w = Math.sin(G.clock * 1.7 + i * 2.1); m.pep = 2.4; m.call += ((w > 0.35 ? 1 : 0) - m.call) * (1 - Math.exp(-dt * 9)); m.runTo(m.pos.x, m.pos.z - 1, jog, dt, Math.atan2(us[3].pos.x - m.pos.x, us[3].pos.z - m.pos.z)); }
    keeper.runTo(keeperX(0) * 0.6, 0.9, 3, dt, 0);
  }
  function dribble(h, dt, side) {
    const b = B.ball.position, f = 0.62 + 0.14 * Math.sin(h.phase) * clamp(h.speed / 3, 0, 1), sd = side || 0, tx = h.pos.x + Math.sin(h.yaw) * f - Math.cos(h.yaw) * sd, tz = h.pos.z + Math.cos(h.yaw) * f + Math.sin(h.yaw) * sd, k = 1 - Math.exp(-dt * 14), ox = b.x, oz = b.z;
    b.x += (tx - b.x) * k; b.z += (tz - b.z) * k; b.y += (BALL_R - b.y) * k; spin(b.x - ox, b.z - oz);
  }
  const axis = new THREE.Vector3();
  function spin(dx, dz) { const d = Math.hypot(dx, dz); if (d < 1e-5) return; axis.set(dz / d, 0, -dx / d); B.ball.rotateOnWorldAxis(axis, d / BALL_R); }
  function bar(f) { ui3.bar.firstElementChild.style.transform = `scaleX(${clamp(f, 0, 1)})`; ui3.bar.classList.toggle('hot', f < 0.35); }

  function scan(dt, rt) {
    const T = lv.scan, h = us[3], b = B.ball.position, s = clamp(G.t / T, 0, 1); shape(dt, 0); bar(1 - s);
    if (!G.drag) { G.look += G.lookV * rt; G.lookV *= Math.exp(-rt * 5); } G.look = clamp(G.look + G.key * rt * 1.6, -0.95, 0.95);
    h.runTo(h.pos.x, h.pos.z, 0, dt, Math.PI - G.look * 0.35); h.look = -G.look * 0.8;
    const e = 1 - (1 - s) * (1 - s) * 0.4 - (1 - s) * 0.6, ox = b.x, oz = b.z; b.x = lerp(-2.5, h.pos.x, e); b.z = lerp(HOME.z + 17, h.pos.z - 0.55, e); b.y = BALL_R + Math.abs(Math.sin(e * 16)) * 0.25 * (1 - e); spin(b.x - ox, b.z - oz);
    opp[3].runTo(G.side * 7.5, 20.5, 1, dt, Math.atan2(h.pos.x - opp[3].pos.x, h.pos.z - opp[3].pos.z));
    for (let i = 0; i < 3; i++) {
      const m = us[i], a = Math.atan2(m.pos.x - B.camera.position.x, -(m.pos.z - B.camera.position.z)), near = Math.abs(a - camYaw()) < 0.17;
      G.dwell[i] = near ? G.dwell[i] + rt : 0;
      if (!G.seen[i] && G.dwell[i] > 0.18 && G.t > 0.35) { G.seen[i] = true; charge(1 / 3 + 0.001); audio.tone(620 + i * 130, 780 + i * 130, 0.12, 0.09); buzz(12); if (G.seen.every(Boolean)) audio.tone(1046, 1050, 0.3, 0.08); }
      tag(i, G.seen[i] && near);
    }
    if (s >= 1) { h.look = null; audio.kick(0.2); anchor(); tagsOff(); count(G.seen[G.freeMate]); phase('pass'); }
  }
  const camYaw = () => { const d = B.camera.getWorldDirection(new THREE.Vector3()); return Math.atan2(d.x, -d.z); };
  const tags = [0, 1, 2].map(() => { const t = el('div', 'm-tag'); t.hidden = true; $('#m-tags').append(t); return t; });
  function tagsOff() { tags.forEach((t) => { t.hidden = true; }); }
  function tag(i, on) {
    const t = tags[i], m = us[i]; if (!on) { t.hidden = true; return; }
    const free = i === G.freeMate, p = B.toScreen(m.pos.x, 2.25, m.pos.z), k = free ? 1 : 2; if (t._k !== k) { t._k = k; t.textContent = _t(free ? 'Frei' : 'Gedeckt'); t.className = 'm-tag ' + (free ? 'free' : 'marked'); }
    t.hidden = !p.front; t.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`;
  }
  function pass(dt) {
    const T = lv.press, h = us[3], o = opp[3]; h.runTo(h.pos.x, h.pos.z - 1, 0.55, dt, Math.PI); anchor(); shape(dt, 0.55); h.pep = 2.6; dribble(h, dt, 0.42); bar(1 - G.t / T);
    const left = Math.max(0.05, T - G.t), d = Math.hypot(h.pos.x - o.pos.x, h.pos.z - o.pos.z); o.runTo(h.pos.x + G.side * 0.5, h.pos.z - 0.35, Math.max(0, d - 0.55) / left, dt);
    const c = (i) => (blocker(G.lead[i]) ? '#ff4d5e' : '#4fe08a');
    for (let i = 0; i < 3; i++) { const sel = G.drag && G.drag.sel === i; if (G.slow) { B.lane(i, h.pos, G.lead[i], c(i), sel ? 1 : 0.6); tag(i, true); } else { B.lane(i, sel ? h.pos : null, G.lead[i], '#ffffff', 0.9); tag(i, false); } }
    if (G.drag && G.drag.raw && G.drag.sel < 0) B.lane(1, h.pos, G.drag.raw, '#ffffff', 0.45);
    if (G.t >= T) { tagsOff(); o.shoot(); G.free3 = V(-G.side * 4, 1.4, 3); audio.kick(0.6); count(false); lose('Ball weg'); }
  }
  function fly(dt) {
    const q = G.pass, b = B.ball.position; q.t += dt; shapeFly(dt);
    if (q.t < 0) { dribble(us[3], dt, 0.42); return; }
    if (!q.go) { q.go = true; q.bx = b.x; q.bz = b.z; B.puff(b.x, b.z, 7); audio.kick(0.9); audio.crowdSwell(0.25, 1); }
    const s = Math.min(1, q.t / q.T), ox = b.x, oz = b.z; b.x = lerp(q.bx, q.to.x, s); b.z = lerp(q.bz, q.to.z, s); b.y = BALL_R + 0.12 * Math.sin(Math.PI * s); spin(b.x - ox, b.z - oz);
    if (q.stop && s >= q.stop.s) { G.lostTo = opp[q.stop.k]; audio.kick(0.4); B.puff(b.x, b.z, 5); lose('Abgefangen'); return; }
    if (s >= 1) {
      if (q.i < 0) { G.free3 = V((q.to.x - q.from.x) / q.d * 9, 0, (q.to.z - q.from.z) / q.d * 9); lose('Fehlpass'); return; }
      G.hero = us[q.i]; startRun3(opp[2]);
    }
  }
  function startRun3(chase) { us.forEach((m) => { m.ring.visible = m === G.hero; }); G.runZ = G.hero.pos.z; G.chase = chase; for (const k of [...us, ...opp]) { k.pep = k.stance = k.call = 0; k.look = null; k.root.visible = true; } B.puff(B.ball.position.x, B.ball.position.z, 5); audio.kick(0.3); phase('run'); }
  function shapeFly(dt) {
    for (let k = 0; k < 3; k++) { const q = defAt(k, 0), o = opp[k]; o.runTo(q.x, q.z, 9, dt, Math.atan2(us[3].pos.x - o.pos.x, us[3].pos.z - o.pos.z)); const b = B.ball.position, near = Math.abs(b.x - o.pos.x);
      if (G.pass.t > 0 && !o.tried && b.z - o.pos.z < 2.4 && b.z > o.pos.z && near < 2.4) { o.tried = true; o.reach(b.x, o.pos.z); } /* wer nah dran ist, streckt sich nach dem Ball */
      o.root.visible = o.pos.distanceTo(B.camera.position) > 2.6; }
    us[3].speed *= Math.exp(-dt * 5); opp[3].runTo(us[3].pos.x + G.side, us[3].pos.z - 0.6, 3, dt); keeper.runTo(keeperX(0) * 0.6, 0.9, 3, dt, 0);
    const q = G.pass, left = Math.max(0.02, q.T - q.t); for (let i = 0; i < 3; i++) { const m = us[i]; if (i === q.i) { const d = Math.hypot(q.to.x - m.pos.x, q.to.z - m.pos.z); m.call = 0; m.look = left > 0.16 ? (m.pos.x > us[3].pos.x + 0.5 ? 1.1 : -1.1) : null; m.runTo(q.to.x, q.to.z, d / left, dt, Math.PI); } else m.runTo(m.pos.x, m.pos.z - 1, 2.4, dt); }
  }
  function runners(dt) { /* Nebenrollen beim Abschluss */
    const h = G.hero; for (const m of us) if (m !== h) m.runTo(clamp(m.pos.x * 1.02, -9, 9), Math.max(m === us[3] ? 17 : 9.5, h.pos.z - 0.5), 3, dt);
    for (const o of opp) if (o !== G.chase) o.runTo(o.pos.x, G.kind === 'E' ? o.pos.z : 13.5, 2.6, dt);
  }
  function run(dt) {
    const T = lv.shot * (G.kind === 'E' ? 0.8 : 1), h = G.hero, s = G.t / T; bar(1 - s); runners(dt);
    h.runTo(h.pos.x * 0.995, 6, G.kind === 'E' ? 0.25 : Math.max(0.6, (G.runZ - 9.2) / T), dt, Math.atan2(-h.pos.x * 0.4, -h.pos.z)); dribble(h, dt);
    const sd = h.pos.x > 0 ? -1 : 1, gap = lerp(4.6, 0.75, clamp(s, 0, 1)); G.chase.runTo(h.pos.x + sd * 0.75, h.pos.z + gap, 8, dt, Math.PI);
    keeper.runTo(keeperX(0), 0.9, 6, dt, 0);
    const d = G.drag; if (d && d.aim) { const a = aimPoint(d); d.x = a.x; d.y = a.y; B.cross.visible = true; B.cross.position.set(a.x, a.y, 0.12); B.cross.material.color.set(!G.slow ? '#ffffff' : judge(a.x, a.y) === 'goal' ? '#4fe08a' : '#ff4d5e'); } else B.cross.visible = false;
    if (s >= 1) { G.free3 = V(sd * -3.5, 1.2, 2.5); G.chase.shoot(); audio.kick(0.6); count(false); lose('Abgegrätscht'); }
  }
  /* Zielpunkt aus dem Fingerweg, mit leichtem Zittern, das mit der Zeit wächst */
  function aimPoint(d) {
    let p = B.onPlane(d.ax, d.ay, 'z', 0); if (!p) p = V(0, 1, 0);
    const j = (0.05 + 0.13 * clamp(G.t / lv.shot, 0, 1)) * (G.slow ? 0.25 : 1), t = B.time.value + G.jx;
    return { x: clamp(p.x + Math.sin(t * 5.3) * j, -7, 7), y: clamp(p.y + Math.cos(t * 6.7) * j, BALL_R, 6) };
  }
  function shot(dt) {
    const s = G.shot, b = B.ball.position, h = G.hero; s.t += dt; runners(dt); h.speed *= Math.exp(-dt * 6); G.chase.runTo(G.chase.pos.x, h.pos.z + 0.9, 4, dt, Math.PI);
    if (s.t < 0) { dribble(h, dt); keeper.runTo(s.kx, 0.9, 6, dt, 0); return; }
    if (!s.go) { s.go = true; s.b = b.clone(); audio.kick(1); audio.crowdSwell(0.6, 1.4); }
    const T = s.r === 'save' ? s.T * 0.93 : s.T, u = Math.min(1, s.t / T), z1 = s.r === 'save' ? 0.75 : 0;
    b.set(lerp(s.b.x, s.x, u), lerp(s.b.y, s.y, u) + 4 * u * (1 - u) * (0.18 + 0.12 * s.y), lerp(s.b.z, z1, u)); B.ball.rotation.x -= dt * 26; B.ball.rotation.y += dt * 8;
    dive(keeper, s, s.t, REACT, s.T - REACT, s.reach); if (u >= 1) endShot();
  }
  /* Hechtsprung: k springt ab react Sekunden innerhalb von dur zum Punkt s.x, s.y */
  function dive(k, s, t, react, dur, reach) {
    const dx = s.x - s.kx, sg = Math.sign(dx) || 1, near = Math.abs(dx) < 0.75, d = Math.min(Math.abs(dx), reach), p = smooth(0, Math.max(0.12, dur), t - react);
    if (t < react * 0.6) return; k.act = 'hecht'; const hi = clamp(s.y, 0.35, 2.0), full = near ? 0.25 : Math.acos(clamp(hi / 2.15, 0.12, 0.97)), late = smooth(react + dur + 0.1, react + dur + 0.55, t);
    k.roll = -sg * lerp(full, near ? 0.25 : 1.42, late) * p; k.pos.x = lerp(s.kx, s.kx + sg * (d - Math.sin(full) * 1.9), p); k.lift = late > 0 ? 0.12 * late : 0;
  }

  /* ---------- Doppelpass: im Takt weiterleiten ---------- */
  function takt(dt) {
    const own = us[OWN], mate = us[0], T = lv.beat, X = TAKT.x, total = 1.15 + T * G.hops, v = (TAKT.z0 - TAKT.end) / total, b = B.ball.position; G.hopT += dt;
    own.runTo(-X, TAKT.end - 1, v, dt, Math.PI); mate.runTo(X, TAKT.end - 1.6, v, dt, Math.PI); us[1].runTo(-3.9, 9, v, dt, Math.PI); us[2].runTo(4, 9, v, dt, Math.PI); for (const m of us) m.pep = 4.6;
    own.look = clamp((b.x - own.pos.x) * -0.5, -0.9, 0.9); mate.look = clamp((b.x - mate.pos.x) * -0.5, -0.9, 0.9);
    /* Verteidiger: lauern, auf den Ballführenden zugehen, ins Leere grätschen, hinterherlaufen */
    for (let k = 0; k < 3; k++) {
      const o = opp[k], d = own.pos.z - o.pos.z, hold = G.hop > 0 ? (G.hop % 2 ? -1 : 1) : -1;
      if (d > 1) { o.stance = 1; o.pep = 1.8; o.beaten = false; o.runTo(d < 4.5 ? hold * 0.55 : b.x * 0.35, o.pos.z + (d < 4.5 ? 0.6 : 0), d < 4.5 ? 2.6 : 1.4, dt, Math.atan2(b.x - o.pos.x, b.z - o.pos.z)); }
      else { if (!o.beaten) { o.beaten = true; o.reach(b.x, b.z); B.puff(o.pos.x, o.pos.z, 6); o.stance = 0; } if (o.lunge < 0) { o.pep = 0; o.runTo(Math.sign(o.pos.x || 1) * 2.4, own.pos.z + 1, v * 0.6, dt, Math.PI); } }
      if (d < 1) { o.root.visible = o.pos.distanceTo(B.camera.position) > 2.9;  }
    }
    opp[3].runTo(2.6, own.pos.z + 3.2, v + 0.4, dt); keeper.runTo(keeperX(0) * 0.5, 0.9, 3, dt, 0);
    const who = (n) => (n % 2 ? mate : own), foot = (k) => ({ x: k.pos.x * 0.8, z: k.pos.z - 0.6 });
    const next = (from) => { /* Pass spielen: flach, oder als kleiner Heber über ein ausgestrecktes Bein */
      G.hop++; G.hopT = 0; G.fx = b.x; G.fz = b.z; G.arc = opp.some((o, i) => i < 3 && o.pos.z < from.pos.z + 0.6 && from.pos.z - o.pos.z < v * T + 1.2) ? 0.62 : 0.1; B.puff(b.x, b.z, 4);
    };
    if (G.hop === 0) { /* eigener Anspielkick, danach zählt der Takt */
      if (G.hopT < 0) { dribble(own, dt, 0.3); if (G.hopT > -LAG && !G.wound) { G.wound = 1; own.shoot(); } return; }
      audio.kick(0.6); G.tapped = null; next(own);
    }
    const to = who(G.hop), f = foot(to), s = clamp(G.hopT / T, 0, 1), ox = b.x, oz = b.z; b.x = lerp(G.fx, f.x, s); b.z = lerp(G.fz, f.z, s); b.y = BALL_R + 4 * s * (1 - s) * G.arc; spin(b.x - ox, b.z - oz);
    const last = G.hop === G.hops, late = G.hopT - T;
    if (!last && late > -LAG && G.wound <= G.hop) { G.wound = G.hop + 1; to.shoot(); } /* rechtzeitig ausholen, damit der Fuß den Ball trifft */
    if (!last) { const r = Math.max(0.42, lerp(1.25, 0.42, G.hopT / T)), hot = Math.abs(late) < lv.tol * 0.45; B.spot(0, f.x, f.z, 0.42, '#ffffff', 0.9); B.spot(1, f.x, f.z, r, hot ? '#4fe08a' : '#ffd23f', 1); } else B.clearSpots();
    if (last && s >= 1) { B.clearSpots(); count(true); if (G.perfect >= 3) charge(0.35); G.hero = own; startRun3(opp[1]); return; }
    if (!last && G.tapped != null) {
      const e = G.tapped; if (late < 0 && Math.abs(e) <= lv.tol) return; /* leicht zu früh getippt: Ball noch ankommen lassen */
      G.tapped = null; if (Math.abs(e) > lv.tol) { missBeat(to); return; }
      const top = Math.abs(e) < lv.tol * 0.45; count(true); if (top) { G.perfect++; charge(0.12); } audio.kick(top ? 1 : 0.5); audio.tone(top ? 880 : 620, top ? 1100 : 660, 0.1, 0.07); buzz(top ? 25 : 12); pop(to, top ? 'Perfekt' : 'Gut', top);
      if (late > 0.08) to.kick = 0.1; next(to);
    } else if (!last && late > lv.tol) missBeat(to);
  }
  function missBeat(k) { B.clearSpots(); count(false); G.free3 = V(-Math.sign(k.pos.x) * 2.5, 0.8, -4); lose(G.tapped === null && G.hopT > lv.beat ? 'Zu spät' : 'Zu früh'); }
  function pop(k, text, top) { const t = tags[2], p = B.toScreen(k.pos.x, 2.3, k.pos.z); t._k = 0; t.textContent = _t(text); t.className = 'm-tag ' + (top ? 'gold' : 'free'); t.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => { if (!t._k) t.hidden = true; }, 420); }

  /* ---------- Ecke: Laufweg merken und nachlaufen ---------- */
  function crowdBox(dt) {
    const h = us[OWN]; opp[3].runTo(clamp(h.pos.x * 0.6, -3, 3), 4.6, 1.6, dt, 0); [0, 1, 2].forEach((k) => { const o = opp[k]; o.runTo([-2.8, 0.7, 2.9][k] + Math.sin(G.clock * 1.6 + k * 2) * 0.5, [7.4, 8.2, 7.6][k], 1.4, dt, Math.atan2(h.pos.x - o.pos.x, h.pos.z - o.pos.z)); });
    keeper.runTo(Math.sin(G.clock) * 0.5, 0.9, 2, dt, 0); for (const m of [us[0], us[1], us[2]]) m.speed = 0;
  }
  function merken(dt) {
    const per = 0.72, t = G.t - 0.9, n = Math.floor(t / per), on = t >= 0 && n < G.path.length && t % per < per * 0.72; crowdBox(dt); me().runTo(0, 14.5, 0, dt, Math.PI);
    SPOTS.forEach(([x, z], i) => { const lit = on && G.path[n] === i; B.spot(i, x, z, lit ? 0.95 : 0.68, lit ? '#ffd23f' : '#ffffff', lit ? 1 : 0.55); });
    if (t >= 0 && n !== G.noted && n < G.path.length) { G.noted = n; audio.tone(440 + G.path[n] * 110, 440 + G.path[n] * 110, 0.22, 0.1); }
    if (t > G.path.length * per + 0.15) { G.noted = null; G.target = null; phase('laufen'); }
  }
  function laufen(dt) {
    const T = 2.6 + G.path.length * 1.25, h = me(); crowdBox(dt); bar(1 - G.t / T);
    const left = G.target ? h.runTo(G.target[0], G.target[1], 8.5, dt) : 0; if (!G.target) h.runTo(h.pos.x, h.pos.z, 0, dt, Math.PI);
    SPOTS.forEach(([x, z], i) => { const hit = G.step > 0 && G.path[G.step - 1] === i; B.spot(i, x, z, hit ? 0.85 : 0.68, hit ? '#4fe08a' : '#ffffff', hit ? 1 : 0.75); });
    if (G.step >= G.path.length && left < 0.2) {
      const p = SPOTS[G.path[G.path.length - 1]]; B.clearSpots(); charge(0.34); G.cross = { t: 0, T: 0.85, from: B.ball.position.clone(), to: { x: p[0], z: p[1] - 0.6 } }; us[2].shoot(); audio.kick(0.9); audio.crowdSwell(0.5, 1.4); phase('flanke'); return;
    }
    if (G.t > T) { B.clearSpots(); count(false); G.free3 = V(-9, 5, 6); lose('Zu langsam'); }
  }
  function tapSpot(x, y) {
    let n = 74, s = -1; SPOTS.forEach(([a, z], i) => { const p = B.toScreen(a, 0, z), w = Math.hypot(p.x - x, p.y - y); if (w < n) { n = w; s = i; } }); if (s < 0 || G.step >= G.path.length) return;
    if (s === G.path[G.step]) { G.step++; G.target = SPOTS[s]; count(true); audio.tone(440 + s * 110, 440 + s * 110, 0.18, 0.1); buzz(12); } else { B.clearSpots(); count(false); lose('Falscher Laufweg'); G.free3 = V(-9, 5, 6); }
  }
  function flanke(dt) {
    const c = G.cross, b = B.ball.position, h = me(); c.t += dt; crowdBox(dt); h.runTo(c.to.x, c.to.z + 0.6, 3, dt, Math.PI);
    const s = clamp((c.t - 0.1) / c.T, 0, 1); b.set(lerp(c.from.x, c.to.x, s), BALL_R + 4 * s * (1 - s) * 2.6, lerp(c.from.z, c.to.z, s)); B.ball.rotation.x += dt * 14;
    if (s >= 1) { G.hero = h; startRun3(opp[1]); }
  }

  /* ---------- Gegenangriff: du stehst im Tor ---------- */
  const WIND = 0.42;
  function kontra(dt) {
    const o = G.own, st = opp[3], b = B.ball.position, own = me();
    opp[0].runTo(-4, 11, 3.2, dt); opp[1].runTo(4.6, 12, 3.2, dt); opp[2].runTo(1, 18, 3, dt); us[0].runTo(st.pos.x - 1.7, st.pos.z + 0.8, 3.9, dt); us[1].runTo(st.pos.x + 2.1, st.pos.z + 1.3, 3.9, dt); us[2].runTo(0, st.pos.z + 5, 3.4, dt);
    if (o.dive) { o.dive.t += dt; dive(own, o.dive, o.dive.t, 0.02, 0.3, 2.9); } else if (!(o.ft >= 0)) { own.runTo(clamp(st.pos.x * 0.18, -0.5, 0.5), 0.9, 2, dt, 0); o.kx = own.pos.x; }
    if (o.ft >= 0) { /* Ball unterwegs */
      o.ft += dt; const u = Math.min(1, o.ft / o.fly); b.set(lerp(o.b.x, o.side * 2.35, u), lerp(o.b.y, o.y, u) + 4 * u * (1 - u) * 0.3, lerp(o.b.z, 0.75, u)); B.ball.rotation.x += dt * 24; st.speed *= Math.exp(-dt * 5);
      if (G.slow) B.spot(0, o.side * 2.35, 0.75, 0.6, '#4fe08a', 1);
      if (u >= 1) endKontra(); return;
    }
    if (o.wind >= 0) { /* Ausholen: Finte oder echter Schuss */
      o.wind += dt; st.runTo(st.pos.x, st.pos.z - 1, 1, dt, Math.atan2((o.fake ? -o.side : o.side) * 2.6 - st.pos.x, -st.pos.z)); dribble(st, dt);
      if (o.fake) { if (o.wind > 0.34) { o.wind = -1; o.next = G.t + 0.5; o.jink = -Math.sign(st.pos.x || 1) * 1.6; } }
      else if (o.wind >= WIND) { o.ft = 0; o.b = b.clone(); audio.kick(1); audio.crowdSwell(0.6, 1); }
      else if (o.wind > WIND - LAG && st.kick < 0) st.shoot();
      return;
    }
    st.runTo(clamp((o.jink == null ? st.pos.x * 0.6 : o.jink) + Math.sin(G.t * 2.2) * 0.5, -3, 3), 10.4, st.pos.z > 13 ? 5.4 : 2.4, dt, Math.PI); dribble(st, dt);
    if (G.t > o.next && st.pos.z < 14.5) { o.wind = 0; o.fake = o.feints > 0; if (o.fake) { o.feints--; st.shoot(); st.kick = 0.02; } else { o.t0 = performance.now(); } audio.tone(300, 260, 0.08, 0.05); }
  }
  /* Wischen im Tor: Bildschirm rechts ist hier links vom Tor aus gesehen, darum das Minus */
  function doDive(dx, dy) {
    const o = G.own; if (!o || o.dive || Math.abs(dx) < 10) return; const side = dx > 0 ? -1 : 1, real = o.ft >= 0 || (o.wind >= 0 && !o.fake), y = real && side === o.side ? o.y : dy < -Math.abs(dx) * 0.5 ? 1.6 : 0.5;
    o.dive = { x: side * 2.35, y, kx: o.kx, t: 0, real, side }; me().act = 'hecht'; buzz(15);
    if (!real) { o.side = -side; o.wind = 0; o.fake = false; o.feints = 0; } /* auf die Finte reingefallen: der Schuss geht in die andere Ecke */
  }
  function endKontra() {
    const o = G.own, b = B.ball.position, d = o.dive, ok = d && d.side === o.side && d.t >= 0.12; count(!!ok); G.shot = null; B.clearSpots(); setSlow(false);
    if (ok) {
      G.result = 'save'; G.saves++; charge(0.34); phase('after'); shout(_t('Gehalten!'), true); audio.save(); audio.cheer(0.2); buzz([40, 40, 80]); G.free3 = V(o.side * 4, 2.4, 4.5); B.hype.value = 0.9; opp.forEach((k) => { k.act = 'enttaeuscht'; }); us.forEach((m) => { if (m !== me()) { m.act = 'jubel'; m.face('cheer'); } });
    } else {
      G.result = 'concede'; G.away++; score(); phase('after'); shout(_t('Gegentor'), true); audio.conceded(); buzz([120, 60, 120]); G.free3 = V(o.side * 0.6, 0.5, -4); opp[3].act = 'flieger'; opp[3].face('cheer'); us.forEach((m) => { if (m !== me()) m.act = 'enttaeuscht'; });
    }
    b.z = 0.4;
  }

  function after(dt) {
    const b = B.ball.position, h = G.hero, inGoal = G.result === 'goal' || G.result === 'concede';
    if (G.shot) { G.shot.t += dt; dive(keeper, G.shot, G.shot.t, REACT, G.shot.T - REACT, G.shot.reach); }
    if (G.kind === 'T') { const d = G.own.dive; if (d) { d.t += dt; dive(me(), d, d.t, 0.02, 0.3, 2.9); } }
    if (G.free3) {
      const v = G.free3; v.y -= 9.8 * dt; const ox = b.x, oz = b.z; b.addScaledVector(v, dt); spin(b.x - ox, b.z - oz);
      if (b.y < BALL_R) { b.y = BALL_R; v.y = Math.abs(v.y) > 0.9 ? -v.y * 0.5 : 0; const f = Math.exp(-dt * 6); v.x *= f; v.z *= f; }
      const f = Math.exp(-dt * 0.6); v.x *= f; v.z *= f;
      if (inGoal) { const back = -1.75 + 0.75 * clamp(b.y / GOAL_H, 0, 1); if (b.z < back) { b.z = back; v.z *= -0.12; v.x *= 0.3; } b.x = clamp(b.x, -GOAL_W / 2 + BALL_R, GOAL_W / 2 - BALL_R); b.y = Math.min(b.y, GOAL_H - 0.2); if (b.z > -0.4 && v.z > 0) v.z = 0; }
      else if (b.z < -4.9) { b.z = -4.9; v.z *= -0.35; }
    } else if (G.lostTo) dribble(G.lostTo, dt);
    if (G.result === 'goal') {
      const sd = h.pos.x > 0 ? 1 : -1; h.runTo(h.pos.x + sd * 2, h.pos.z + 5, G.t < 2 ? 4 : 0, dt, sd * 0.38);
      if (G.t > 2 && h.act !== 'jubel') { h.act = 'jubel'; h.actT = 0; }
      us.forEach((m, i) => { if (m === h) return; const a = i * 2.1, left = m.runTo(h.pos.x + Math.sin(a) * 1.3 - sd * 0.4, h.pos.z - 0.9 - Math.abs(Math.cos(a)) * 0.6, 7, dt); if (left < 0.6 && G.t > 1.6 && m.act !== 'jubel') { m.act = 'jubel'; m.yawT = 0; } });
      for (const o of opp) { o.speed *= Math.exp(-dt * 4); o.root.visible = o.pos.distanceTo(B.camera.position) > 4.4; } /* niemand läuft dem Jubel ins Bild */
      if (G.t > 3.6) startReplay(); return;
    }
    for (const k of [...us, ...opp]) k.speed *= Math.exp(-dt * 4);
    if (G.result === 'concede') h.runTo(h.pos.x + 2, h.pos.z + 6, 4, dt);
    if (G.lostTo) { G.lostTo.act = 'lauf'; G.lostTo.runTo(G.lostTo.pos.x, G.lostTo.pos.z + 5, 4, dt); }
    if (!G.shot && G.kind !== 'T') keeper.runTo(keeper.pos.x, 0.9, 0, dt, 0);
    if (G.t > 2) next();
  }

  /* ---------- Wiederholung ---------- */
  function startReplay() {
    const a = G.shot.gt - 0.9, z = G.goalGt + 0.95; G.rp = G.rec.filter((f) => f.gt >= a && f.gt <= z); if (G.rp.length < 8) { next(); return; }
    for (const o of opp) o.root.visible = true; G.rt = 0; G.ri = 0; G.rnet = false; ui3.shout.hidden = true; phase('replay'); G.cam = G.n % 2 ? 'side' : 'net'; B.ct = 0.01; B.stepConf(0.02); G.hero.ring.visible = false;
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
  const vfov = (h) => clamp(2 * Math.atan(Math.tan(h * DEG / 2) / B.camera.aspect) / DEG, 38, 76);
  function fov(h) { const c = B.camera; curF = vfov(h); if (Math.abs(c.fov - curF) > 0.01) { c.fov = curF; c.updateProjectionMatrix(); } }
  function camera(rt) {
    const c = B.camera, p = G.phase, h = G.hero, b = B.ball.position; let hf = 26, k = 5;
    if (p === 'rival') { const s = calm ? 0.12 : Math.sin(B.time.value * 0.4) * 0.16; cp.set(Math.sin(s) * 4.1, 1.55, 14 + Math.cos(s) * 4.1); cl.set(0.05, 0.92, 14); hf = 25; k = 50; }
    else if (p === 'ende') { const s = calm ? 0 : Math.sin(G.t * 0.4) * 0.3; cp.set(Math.sin(s) * 8.5, 1.8, 15.4 + Math.cos(s) * 8.5); cl.set(0, 1, 15.4); hf = 28; k = 50; }
    else if (p === 'scan') { const dx = Math.sin(G.look), dz = -Math.cos(G.look); cp.set(h.pos.x - dx * 3.3 - dz * 0.62, 2.5, h.pos.z - dz * 3.3 + dx * 0.62); cl.set(h.pos.x + dx * 9, 0.9, h.pos.z + dz * 9); hf = 30; k = 22; }
    else if (p === 'pass') { cp.set(us[3].pos.x * 0.6, 5.3, us[3].pos.z + 5.4); cl.set(0, 0.2, us[3].pos.z - 7); hf = 35; k = 5; }
    else if (p === 'fly') { const q = G.pass, s = smooth(0, q.T, q.t), z = lerp(q.from.z + 6, q.to.z + 6.4, s); cp.set(q.to.x * 0.95 * s, lerp(5.3, 3.3, s), z); cl.set(q.to.x * lerp(0.4, 0.85, s), 0.7, z - 12.5); hf = 33; k = 6; }
    else if (p === 'takt') { const z = me().pos.z; cp.set(b.x * 0.12, 3.7, z + 5); cl.set(b.x * 0.12, 0.6, z - 4.2); hf = 40; k = 8; }
    else if (p === 'merken' || p === 'laufen') { cp.set(0, 11.4, 19.6); cl.set(0, 0, 6.6); hf = 37; k = 4; }
    else if (p === 'flanke') { const z = me().pos.z; cp.set(me().pos.x * 1.2, 4, z + 6.6); cl.set(me().pos.x * 0.6, 0.9, 1); hf = 32; k = 5; }
    else if (p === 'run' || p === 'shot') { const n = Math.hypot(h.pos.x, h.pos.z), z = p === 'shot' ? lerp(h.pos.z, b.z, 0.25) : h.pos.z; cp.set(h.pos.x + h.pos.x / n * 4.4, 2.55, z + 4.6); cl.set(p === 'shot' ? G.shot.x * 0.35 : h.pos.x * 0.12, 1.0, 0); hf = 28; k = 5.5; }
    else if (G.kind === 'T') { cp.set(0, 3.1, -6.3); cl.set(clamp(b.x * 0.2, -0.6, 0.6), 0.9, 7); hf = 42; k = 6; }
    else if (G.result === 'goal') { cp.set(h.pos.x * 0.8, 1.55, h.pos.z + 4.9); cl.set(h.pos.x, 1.25, h.pos.z); hf = 27; k = 3.2; }
    else { cp.copy(c.position); cl.set(clamp(b.x, -9, 9), 0.8, b.z); hf = 30; k = 2.5; }
    if (G.slow) hf *= 0.93;
    if (G.snap) { G.snap = false; k = 1e4; }
    const f = 1 - Math.exp(-rt * k); c.position.lerp(cp, f); curL.lerp(cl, f); c.lookAt(curL);
    if (p === 'after' && (G.result === 'goal' || G.result === 'concede') && G.t < 0.5 && !calm) { const a = (0.5 - G.t) * 0.06; c.rotateX(Math.sin(G.t * 70) * a); c.rotateY(Math.cos(G.t * 57) * a); }
    curF += (vfov(hf) - curF) * f; c.fov = curF; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const q = p === 'pass' ? { x: 0, z: us[3].pos.z - 6 } : p === 'run' || p === 'shot' ? { x: h.pos.x * 0.5, z: 7 } : p === 'scan' ? { x: h.pos.x + Math.sin(G.look) * 7, z: h.pos.z - 6 } : p === 'after' && G.result === 'goal' ? h.pos : p === 'takt' ? { x: 0, z: me().pos.z - 4 } : p === 'merken' || p === 'laufen' ? { x: 0, z: 8 } : G.kind === 'T' ? { x: 0, z: 9 } : p === 'rival' || p === 'ende' ? { x: 0, z: 14 } : { x: b.x, z: b.z };
    G.lx = G.lx == null || k > 100 ? q.x : lerp(G.lx, q.x, f); G.lz = G.lz == null || k > 100 ? q.z : lerp(G.lz, q.z, f); B.light(G.lx, G.lz);
  }
  function hideMarks() { if (!B) return; for (let i = 0; i < 3; i++) B.lane(i, null); B.cross.visible = false; if (G.phase !== 'scan') tagsOff(); }

  /* ---------- Eingabe ---------- */
  const at = (e) => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, isCv = (e) => B && e.target === B.renderer.domElement;
  box.addEventListener('pointerdown', (e) => {
    if (!isCv(e) || G.paused || G.drag) return; const p = at(e); e.preventDefault();
    if (G.phase === 'replay') { if (G.rt > 0.15) next(); return; }
    if (G.phase === 'takt') { if (G.hop > 0 && G.hop < G.hops && G.tapped == null) { const t = G.hopT - lv.beat; if (t > -0.5 * lv.beat) G.tapped = t; } return; }
    if (G.phase === 'laufen') { tapSpot(p.x, p.y); return; }
    if (!['scan', 'pass', 'run', 'kontra'].includes(G.phase)) return;
    try { B.renderer.domElement.setPointerCapture(e.pointerId); } catch (x) { /* künstliche Zeiger */ }
    G.drag = { id: e.pointerId, x0: p.x, y0: p.y, lx: p.x, lt: performance.now(), sel: -1, raw: null, aim: false }; G.lookV = 0;
  });
  box.addEventListener('pointermove', (e) => {
    const d = G.drag; if (!d || d.id !== e.pointerId || G.paused || !B) return; const p = at(e), dx = p.x - d.x0, dy = p.y - d.y0, far = Math.hypot(dx, dy) > 14;
    if (G.phase === 'scan') { const now = performance.now(), m = (p.x - d.lx) / Math.min(B.w, 460) * 1.9, dts = Math.max(8, now - d.lt) / 1000; G.look = clamp(G.look - m, -0.95, 0.95); G.lookV = clamp(-m / dts, -4, 4) * 0.5; d.lx = p.x; d.lt = now; }
    else if (G.phase === 'pass') { d.sel = -1; d.raw = null; if (far) pick(d, dx, dy); }
    else if (G.phase === 'kontra') { if (Math.abs(dx) > 26) { G.drag = null; doDive(dx, dy); } }
    else if (G.phase === 'run') { if (far) d.aim = true; if (d.aim) { const b = B.ball.position, o = B.toScreen(b.x, b.y, b.z); d.ax = o.x + dx * 1.5; d.ay = o.y + dy * 1.7; } }
  });
  /* Wischrichtung einem Mitspieler zuordnen (auf dem Bildschirm, vom Ball aus gemessen) */
  function pick(d, dx, dy) {
    const b = us[3].pos, o = B.toScreen(b.x, 0.1, b.z), a = Math.atan2(dx, -dy); let best = 0.42;
    for (let i = 0; i < 3; i++) { const q = B.toScreen(G.lead[i].x, 0.1, G.lead[i].z); let w = Math.atan2(q.x - o.x, o.y - q.y) - a; w = Math.abs(Math.atan2(Math.sin(w), Math.cos(w))); if (w < best) { best = w; d.sel = i; } }
    if (d.sel < 0) { const n = Math.hypot(dx, dy), g = B.onPlane(o.x + dx / n * 160, o.y + dy / n * 160, 'y', 0); if (g) { const vx = g.x - G.from.x, vz = g.z - G.from.z, l = Math.hypot(vx, vz) || 1; d.raw = { x: G.from.x + vx / l * 13, z: G.from.z + vz / l * 13 }; } }
  }
  function up(e) {
    const d = G.drag; if (!d || d.id !== e.pointerId) return; G.drag = null; if (!B) return; if (G.paused || e.type === 'pointercancel') { hideMarks(); return; }
    const p = at(e), dx = p.x - d.x0, dy = p.y - d.y0, tap = Math.hypot(dx, dy) <= 14;
    if (G.phase === 'pass') {
      if (tap) { let n = 80, s = -1; for (let i = 0; i < 3; i++) for (const q of [us[i].pos, G.lead[i]]) { const o = B.toScreen(q.x, 0.8, q.z), w = Math.hypot(o.x - p.x, o.y - p.y); if (w < n) { n = w; s = i; } } if (s >= 0) doPass(s); }
      else if (d.sel >= 0) doPass(d.sel); else if (d.raw) doPass(-1, d.raw);
    } else if (G.phase === 'kontra') { if (!tap) doDive(dx, dy); else doDive(p.x - B.w / 2, p.y - B.h * 0.62); }
    else if (G.phase === 'run') {
      if (d.aim && d.x != null) { if (d.ay < B.toScreen(B.ball.position.x, 0, B.ball.position.z).y - 24) doShot(d.x, d.y); }
      else if (tap) { d.ax = p.x; d.ay = p.y; const a = aimPoint(d); if (Math.abs(a.x) < 5 && a.y < 4 && a.y > BALL_R) doShot(a.x, a.y); }
    }
  }
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up); box.addEventListener('contextmenu', (e) => e.preventDefault());
  const toggleSlow = () => { if (G.paused || !SLOWABLE.includes(G.phase) || G.charge <= 0.02) return; setSlow(!G.slow); slowUi(); };
  ui3.slow.addEventListener('pointerdown', (e) => { e.preventDefault(); toggleSlow(); });
  ui3.slow.addEventListener('click', (e) => { if (e.detail === 0) toggleSlow(); }); /* Tastatur */
  window.addEventListener('keydown', (e) => { if (G.phase === 'aus') return; if (e.key === 'ArrowLeft') G.key = -1; else if (e.key === 'ArrowRight') G.key = 1; else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (!e.repeat) toggleSlow(); } });
  window.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') G.key = 0; });

  function pause(on) {
    if (on === G.paused || ['aus', 'rival', 'ende'].includes(G.phase)) return; G.paused = on; G.drag = null; ui3.pause.hidden = !on; ui3.btn.hidden = on; ui3.replay.hidden = on || G.phase !== 'replay';
    if (on) { audio.crowdStop(); $('#m-resume').focus({ preventScroll: true }); } else { audio.unlock(); audio.crowdStart(Math.max(0.35, STAGES[opts.st].crowd)); }
  }
  $('#m-go').addEventListener('click', kickoff); $('#m-back').addEventListener('click', () => done(true)); $('#m-resume').addEventListener('click', () => pause(false)); $('#m-quit').addEventListener('click', () => { G.paused = false; ui3.btn.hidden = false; done(true); });
  ui3.btn.addEventListener('click', () => pause(true));
  window.addEventListener('resize', size); if (window.ResizeObserver) new ResizeObserver(size).observe(box);

  /* ---------- Schnittstelle für app.js ---------- */
  Object.assign(MATCH, {
    /* 3D-Match möglich? Nur mit Rivalen für diese Kulisse und 3D-Figur */
    fits: (st) => MATCH.on && !!RIVALS[st] && want3d(),
    open(o) { try { open(o); } catch (e) { console.error(e); MATCH.on = false; try { drop(); } catch (x) { /* egal */ } G.phase = 'aus'; o.onFail(); } },
    active: () => G.phase !== 'aus', pause, close() { G.phase = 'aus'; G.paused = false; drop(); },
    back() { if (G.phase === 'rival') done(true); else pause(!G.paused); },
    frame(dt, ms) { if (!B) return; if (!G.paused) step(dt); if (B) { B.render(); if (ms > 0 && ms < 250) B.watch(ms); } },
    step, kickoff, me, judge, blocker, keeperX, doPass, doShot, doDive, tapSpot, scene, spots: SPOTS
  });
  /* Einblick für die Tests */
  Object.defineProperties(MATCH, { B: { get: () => B }, us: { get: () => us }, opp: { get: () => opp }, keeper: { get: () => keeper }, lv: { get: () => lv } });
}
