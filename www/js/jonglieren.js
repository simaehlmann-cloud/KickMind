/* KickMind – Jonglieren. Der Ball fliegt nach einfacher Physik hoch und fällt wieder.
   Kopf, Knie und Fuß treffen ihn, wenn er auf ihrer Höhe ist: tippen im richtigen Moment.
   Alle paar Kontakte kommt eine Denkaufgabe dazu (gerade Zahlen köpfen, Reihenfolge halten …). */
"use strict";
const JONG = (() => {
  const box = $('#screen-jong'), zones = $('#j-zones'), PART = ['foot', 'knee', 'head'], NAME = { foot: 'Fuß', knee: 'Knie', head: 'Kopf' };
  const J = { on: false, state: 'aus' }; let stage = null, M = null;
  const OK = 0.3, TOP = 0.13; /* Abstand Ball zu Körperteil in m: gilt noch, perfekt */
  /* Aufgaben: want(n, last) nennt die erlaubten Körperteile für Kontakt n; last ist der letzte Kontakt seit Beginn der Aufgabe */
  const even = (n) => n % 2 === 0;
  const TASKS = [
    { from: 0, text: 'Bei geraden Zahlen köpfen, sonst Fuß', want: (n) => (even(n) ? ['head'] : ['foot']) },
    { from: 0, text: 'Abwechselnd Fuß und Knie', want: (n, l) => (l === 'foot' ? ['knee'] : l === 'knee' ? ['foot'] : ['foot', 'knee']) },
    { from: 0, text: 'Nie zweimal dasselbe Körperteil', want: (n, l) => PART.filter((p) => p !== l) },
    { from: 1, text: 'Bei Zahlen mit einer 3 oder 6 köpfen, sonst Knie', want: (n) => (/[36]/.test(n) ? ['head'] : ['knee']) },
    { from: 1, text: 'Fuß, Knie, Kopf und wieder von vorn', want: (n, l) => [{ foot: 'knee', knee: 'head', head: 'foot' }[l] || 'foot'] },
    { from: 1, text: 'Alles außer Fuß', want: () => ['knee', 'head'] },
    { from: 2, text: 'Durch 3 teilbar: Kopf. Durch 2 teilbar: Knie. Sonst Fuß', want: (n) => (n % 3 === 0 ? ['head'] : even(n) ? ['knee'] : ['foot']) },
    { from: 2, text: 'Ungerade Zahlen: Knie. Gerade Zahlen: Kopf', want: (n) => (even(n) ? ['head'] : ['knee']) },
    { from: 2, text: 'Rückwärts: Kopf, Knie, Fuß und wieder von vorn', want: (n, l) => [{ head: 'knee', knee: 'foot', foot: 'head' }[l] || 'head'] }
  ];
  const fits = () => want3d() && typeof Stage === 'function';
  function open() {
    if (breakDue() && $('#break').hidden) { openBreak(open); return; }
    if (!fits()) { startRun({ mode: 'free', st: stageUnlocked(S.uiStage) ? S.uiStage : 0 }); return; }
    audio.unlock(); showScreen('jong'); if (!stage) stage = new Stage($('#cv-jong'), false, () => figureOf(null));
    stage.setVenue(S.uiStage); stage.reset(); if (!stage.three) { close(); return; } J.on = true; const quer = box.clientWidth > box.clientHeight; stage.three.zoom = quer ? 1.12 : 1.42; sheet(null); $('#j-count').textContent = '0'; $('#j-task').textContent = ''; lives(3); $('#j-best').textContent = _t('Rekord: {n}', { n: S.jong.best });
    J.paused = false; ready(); sound();
  }
  const sound = () => audio.crowdStart(STAGES[S.uiStage].crowd * 0.6, S.uiStage, STAGES[S.uiStage].fx === 'rain');
  function ready() { /* Ball liegt auf dem Fuß, bis es losgeht */
    J.state = 'bereit'; const c = stage.three.ch.contacts.foot; M = { p: c.clone(), v: 0, w: zeroW(), hold: 0, part: 'foot', x: c.x, z: c.z, hit: null }; M.w.foot = 0.4; stage.three.J.man = M;
  }
  function lives(n) { J.lives = n; $('#j-lives').textContent = '⚽'.repeat(n); $('#j-lives').setAttribute('aria-label', _t('Bälle: {n}', { n })); }
  function sheet(res) {
    $('#j-back').textContent = _t('Zurück'); $('#j-sheet').hidden = false; zones.hidden = true; $('#j-title').textContent = res ? _t(res.record ? 'Neuer Rekord!' : 'Ball am Boden') : _t('Jonglieren');
    $('#j-text').textContent = res ? _t('{n} Kontakte · {t} Denkaufgaben · +{c} Münzen', { n: res.n, t: res.t, c: res.c }) : _t('Tippe auf Kopf, Knie oder Fuß, wenn der Ball genau dort ist. Du hast drei Bälle.'); $('#j-res').textContent = '';
    $('#j-go').textContent = _t(res ? 'Nochmal' : 'Los'); $('#j-go').focus({ preventScroll: true });
  }
  function start() {
    if (J.paused) { resume(); return; } if (breakDue() && $('#break').hidden) { openBreak(start); return; }
    audio.unlock(); sound(); $('#j-sheet').hidden = true; zones.hidden = false; Object.assign(J, { n: 0, tasks: 0, task: null, taskLeft: 0, taskOk: true, free: 6, last: null, t: 0, wait: 0, perfect: 0, seen: [], level: 0 }); lives(3); count(); setTask(null); serve();
  }
  const count = () => { $('#j-count').textContent = J.n; };
  const speed = () => 1 + Math.min(0.55, J.n * 0.006); /* Schwerkraft wächst langsam mit */
  const grav = () => 6.2 * speed() * speed();
  function serve() { stage.reset(); ready(); J.state = 'spiel'; J.wait = 0; launch('foot', 0.5); place(); }
  /* Ball nach oben: Scheitel knapp über dem Kopf; nach Perfekt ruhiger */
  function launch(part, q) { const top = stage.three.ch.contacts.head.y + 0.42 + 0.16 * q, y = stage.three.ch.contacts[part].y; M.v = Math.sqrt(2 * grav() * Math.max(0.35, top - y)); M.part = part; M.hold = 1; M.up = true; audio.kick(part === 'head' ? 0.3 : 0.4 + q * 0.3); }
  function setTask(t) {
    J.task = t; J.last = null; /* jede Aufgabe beginnt von vorn */ const el = $('#j-task'); el.textContent = t ? _t(t.text) : ''; el.classList.remove('new'); if (t) { void el.offsetWidth; el.classList.add('new'); J.taskLeft = 8; J.taskOk = true; audio.tone(520, 780, 0.2, 0.08); }
  }
  function nextTask() { J.level = Math.min(2, Math.floor(J.tasks / 2)); let l = TASKS.filter((t) => t.from <= J.level && !J.seen.includes(t)); if (!l.length) { J.seen = []; l = TASKS; } const t = l[Math.floor(Math.random() * l.length)]; J.seen.push(t); setTask(t); }
  function tap(part) {
    if (J.state !== 'spiel' || J.paused || J.wait > 0) return; const c = stage.three.ch.contacts[part], d = Math.abs(M.p.y - c.y), b = zones.querySelector(`[data-p="${part}"]`), mark = (k) => { b.classList.remove('hit', 'bad'); void b.offsetWidth; b.classList.add(k); setTimeout(() => b.classList.remove(k), 180); };
    if (M.v > 0.4 || d > OK) { mark('bad'); audio.tone(200, 160, 0.08, 0.05); if (J.miss) return; J.miss = true; return; } /* daneben: der Ball fällt weiter, ein zweiter Versuch ist möglich */
    const n = J.n + 1, wrong = J.task && !J.task.want(n, J.last).includes(part), q = d < TOP ? 1 : 0.5; J.n = n; J.miss = false; J.last = part; count(); mark(wrong ? 'bad' : 'hit'); buzz(q === 1 ? 25 : 12);
    M.hit = { part, q: wrong ? 0.1 : q, label: wrong ? 'Falsche Aufgabe' : q === 1 ? 'Perfekt' : '', color: wrong ? '#ff7a6b' : '#ffd23f' }; M.p.y = c.y; launch(part, q); if (q === 1) { J.perfect++; audio.tone(620, 760, 0.09, 0.06); }
    if (wrong) { J.taskOk = false; audio.tone(260, 170, 0.25, 0.08); setTask(null); J.free = 5; lose(); return; }
    if (J.task) { if (--J.taskLeft <= 0) { J.tasks++; stage.shout('Aufgabe geschafft!', '#7ee29a'); audio.tone(523, 1046, 0.3, 0.1); audio.crowdSwell(0.6, 1.4); stage.hype(1.5); setTask(null); J.free = 4; } }
    else if (--J.free <= 0) nextTask();
  }
  function lose() { lives(J.lives - 1); buzz(130); audio.miss(); if (J.lives <= 0) finish(); }
  function drop() { stage.drop(() => { if (J.state === 'fällt') { if (J.lives > 0) { J.last = null; serve(); } else finish(); } }); stage.three.J.man = null; J.state = 'fällt'; lives(J.lives - 1); buzz(130); audio.miss(); setTimeout(() => audio.kick(0.2), 420); }
  function finish() {
    if (J.state === 'ende') return; J.state = 'ende'; const c = Math.min(60, Math.floor(J.n / 2) + J.tasks * 5), record = J.n > S.jong.best; S.jong.best = Math.max(S.jong.best, J.n); S.jong.tasks += J.tasks; S.coins = Math.min(9999999, S.coins + c); S.earned += c;
    for (const k of ['timing', 'konzentration']) if (J.n >= 10) { S.skills[k].n++; } persist(); const tr = checkTrophies({ run: {} }).concat(WOCHE.add({ jong: J.n })); setTask(null);
    if (record && J.n >= 5) { stage.three.J.man = null; stage.celebrate(figureOf(null).cheer.kind); audio.cheer(0.25); } $('#j-best').textContent = _t('Rekord: {n}', { n: S.jong.best });
    sheet({ n: J.n, t: J.tasks, c, record: record && J.n >= 5 }); if (tr && tr.length) $('#j-res').textContent = '🏆 ' + tr.map((x) => _t(x.name)).join(' · ');
  }
  function step(dt) {
    if (!J.on || !stage.three) return; if (J.paused) { stage.draw(); return; } J.t += dt;
    if (J.state === 'spiel' && J.wait > 0) { J.wait -= dt; stage.draw(); return; } /* nach der Pause steht der Ball kurz still */
    if (J.state === 'spiel' && M) {
      const g = grav(), C = stage.three.ch.contacts; M.v -= g * dt; M.p.y += M.v * dt; const a = C[M.part], k = 1 - Math.exp(-dt * 7), near = M.v < 0 ? PART.reduce((x, p) => (Math.abs(C[p].y - M.p.y) < Math.abs(C[x].y - M.p.y) ? p : x), 'foot') : M.part, t = C[near] || a; M.p.x += (t.x - M.p.x) * k; M.p.z += (t.z - M.p.z) * k;
      M.hold = Math.max(0, M.hold - dt * 3.2); for (const p in M.w) M.w[p] = lerp(M.w[p], p === M.part ? smooth(0, 0.7, M.hold) : 0, 1 - Math.exp(-dt * 22)); M.w.foot = Math.max(M.w.foot, M.v < 0 && M.p.y < C.knee.y ? 0.35 : 0);
      for (const b of zones.children) b.classList.toggle('now', M.v < 0.4 && Math.abs(M.p.y - C[b.dataset.p].y) < OK);
      if (M.p.y < C.foot.y - OK) drop();
    }
    stage.update(dt); stage.draw();
  }
  /* Knöpfe auf der Höhe der Körperteile */
  function place() { const r = stage.three, C = r.ch.contacts, h = r.h || box.clientHeight; if (!h) return; let y = PART.map((p) => r.toScreen(C[p]).y); const gap = 86; y[1] = Math.min(y[1], y[0] - gap); y[2] = Math.min(y[2], y[1] - gap); y = y.map((v) => clamp(v, 60, h - 50)); PART.forEach((p, i) => { zones.querySelector(`[data-p="${p}"]`).style.top = Math.round(y[i]) + 'px'; }); }
  box.addEventListener('pointerdown', (e) => {
    if (J.state !== 'spiel' || J.paused || e.target.closest('#j-pause, .m-sheet')) return; e.preventDefault(); const b = e.target.closest('[data-p]'); if (b) { tap(b.dataset.p); return; }
    const r = box.getBoundingClientRect(), y = e.clientY - r.top, z = [...zones.children].map((c) => [c.dataset.p, Math.abs(parseFloat(c.style.top) - y)]).sort((p, q) => p[1] - q[1]); tap(z[0][0]);
  });
  window.addEventListener('keydown', (e) => { if (!J.on || J.paused || e.repeat) return; const p = { ArrowUp: 'head', ArrowRight: 'knee', ArrowLeft: 'knee', ArrowDown: 'foot' }[e.key]; if (p) { e.preventDefault(); tap(p); } });
  window.addEventListener('resize', () => { if (J.on && J.state === 'spiel') setTimeout(() => { if (J.on) place(); }, 80); });
  $('#j-go').addEventListener('click', start); $('#j-back').addEventListener('click', () => close()); $('#j-pause').addEventListener('click', () => pause());
  /* Pause: Ball und Uhr stehen still, nach „Weiterspielen“ geht es eine Sekunde später weiter */
  function pause() {
    if (!J.on || J.paused || (J.state !== 'spiel' && J.state !== 'fällt')) return; J.paused = true; audio.crowdStop(); zones.hidden = true; $('#j-pause').hidden = true;
    $('#j-sheet').hidden = false; $('#j-title').textContent = _t('Pause'); $('#j-text').textContent = J.task ? _t(J.task.text) : _t('Der Ball wartet auf dich.'); $('#j-res').textContent = ''; $('#j-go').textContent = _t('Weiterspielen'); $('#j-back').textContent = _t('Beenden'); $('#j-go').focus({ preventScroll: true });
  }
  function resume() { if (!J.paused) return; J.paused = false; J.wait = 1; audio.unlock(); sound(); $('#j-sheet').hidden = true; $('#j-pause').hidden = false; zones.hidden = false; }
  /* Zurück-Taste: erst Pause, dann weiter, sonst schließen */
  function back() { if (J.paused) resume(); else if (J.state === 'spiel' || J.state === 'fällt') pause(); else close(); }
  /* Schließen; ein laufender Versuch zählt trotzdem */
  function close() { if ((J.state === 'spiel' || J.state === 'fällt') && J.n > 0) finish(); J.paused = false; $('#j-pause').hidden = false; J.on = false; J.state = 'aus'; audio.crowdStop(); showScreen('start'); renderStart(); openPanel('mehr'); if (stage) { stage.dispose(); stage = null; } M = null; }
  return { open, close, pause, resume, back, step, tap, start, J, TASKS, fits, get M() { return M; }, get stage() { return stage; }, active: () => J.on };
})();
$('#btn-jong').addEventListener('click', () => JONG.open());
