/* KickMind – Match: ein Spieltag als durchgehende 3D-Szene statt einzelner Mini-Spiele.
   Szenen: Angriff (Umschauen, Pass, Abschluss), Doppelpass im Takt, Ecke mit gemerktem
   Laufweg, Dribbling, Freistoß mit Effet, Gegenangriff mit dir im Tor, im Pokal Elfmeterschießen. Braucht die Bühne aus buehne.js; ohne 3D läuft in
   der App der bisherige Spieltag mit Mini-Spielen.
   Passweg und Reichweite des Torwarts sind feste Rechnungen ohne Zufall im Moment der Aktion.
   Darum zeigt die Zeitlupe in Grün und Rot genau das an, was danach passiert.
   In der Karriere, in der Liga und im Pokal (opts.mix) ist jedes Match anders: Die Szenen werden gemischt, ein
   Ballverlust kann einen Konter auslösen, und der Rivale reagiert auf den Spielstand. Große Spiele (opts.lang)
   haben zwei Halbzeiten. Das Duell bleibt davon frei, dort spielen beide genau dieselben Szenen.
   Auch die fünf Highlights (opts.hl) und das Übungsmatch ohne Zeitdruck (opts.calm) laufen hier. */
'use strict';

const MATCH = { on: true };
{
  const HOME = { x: 0, z: 27 }, MATE_POS = [[-4.3, 16.2], [0.3, 14.6], [4.3, 16.2]], SPOTS = [[-3.4, 9.4], [-1.9, 5.8], [0, 10.6], [1.9, 5.8], [3.4, 9.4]];
  let PASS_V = 16, SHOT_V = 21, PW = {}; const LAG = 0.12, REACT = 0.17, SLOW = 0.2, SLOW_SEC = 2.8, OWN = 3, AWAY_KITS = ['#e0394a', '#2aa866', '#7a4fd4', '#ff8a3d', '#2f7fe8'];
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = $('#m-box'), ui3 = { task: $('#m-task'), t: $('#m-task-t'), s: $('#m-task-s'), bar: $('#m-bar'), slow: $('#m-slow'), ring: $('#m-slow-ring'), slowT: $('#m-slow-t'), score: $('#m-score'), min: $('#m-min'), shout: $('#m-shout'), replay: $('#m-replay'), pause: $('#m-pause'), hud: $('#m-hud'), rival: $('#m-rival'), info: $('#m-info'), halb: $('#m-halb'), btn: $('#m-btn-pause'), chip: $('#m-chip'), flash: $('#m-flash'), pad: $('#m-pad'), stick: $('#m-stick'), base: $('#m-base'), knob: $('#m-knob'), pass: $('#m-pass'), kick: $('#m-kick'), kickRing: $('#m-kick-ring'), run: $('#m-run'), trick: $('#m-trick'), runRing: $('#m-run-ring') };
  let B, us, opp, keeper, sig = '', opts = null, lv = null, lv0 = null;
  let rnd = Math.random; /* im Duell mit festem Startwert, damit beide dieselben Szenen spielen */
  const G = { phase: 'aus' }, V = (x, y, z) => new THREE.Vector3(x, y, z);
  MATCH.G = G;

  /* ---------- Aufbau ---------- */
  const dist = (a, b) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16); return Math.abs((p >> 16) - (q >> 16)) + Math.abs(((p >> 8) & 255) - ((q >> 8) & 255)) + Math.abs((p & 255) - (q & 255)); };
  /* Trikot des gegnerischen Torwarts: Gelb, außer eines der Teams sieht fast genauso aus */
  const GK = ['#ffd23f', '#ff7ac0', '#39c6d6', '#ff8a3d', '#b7e04a'];
  const gloves = (a, b) => { const far = (c) => Math.min(dist(c, a), dist(c, b)); return GK.find((c) => far(c) >= 170) || GK.reduce((x, c) => (far(c) > far(x) ? c : x)); };
  const foe = () => opts.rv || RIVALS[opts.st];
  function build() {
    G.mine = null; const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); box.prepend(cv);
    const me = opts.me || figureOf(null), R = foe(), kit = (pattern, c2) => Object.assign({}, ITEM[DEFAULT_EQUIP.kit], { pattern, c2 }), none = ITEM[DEFAULT_EQUIP.acc];
    const own = { jersey: me.jersey, shorts: me.shorts, kit: me.kit, acc: none }, away = { jersey: [R.kit].concat(AWAY_KITS).filter(Boolean).reduce((a, c) => (dist(a, me.jersey) < 140 && dist(c, me.jersey) > dist(a, me.jersey) + 60 ? c : a)), shorts: '#33203a', kit: me.kit.pattern === 'plain' ? kit('hoops', '#f7f3e6') : kit('plain'), acc: none };
    B = new Buehne(cv, STAGES[opts.st].scene, me.ball, me.jersey, opts.rain, away.jersey);
    const P = (base, hair, hairCol, skin, number, gender, fine) => new Kicker(B.scene, Object.assign({ hair, hairCol, skin, number, gender: gender || 'm' }, base), !fine); /* nur du und der Rivale stehen groß im Bild, alle anderen bekommen einfachere Haare */
    const rival = (yes, base, num) => (yes ? P(Object.assign({}, base, { acc: Object.assign({}, none, R.look.acc) }), R.look.hair, R.look.hairCol, R.look.skin, R.num, R.gender, true) : P(base, 'kurz', '#1f1613', '#c68654', num));
    const nums = [11, 9, 7, 5, 3].filter((n) => n !== me.number);
    us = [P(own, 'zopf', '#6b3f22', '#e8b48c', nums[0], 'f'), P(own, 'locken', '#2a1a16', '#8d5a35', nums[1]), P(own, 'kurz', '#d9a441', '#f3d2b3', nums[2]), new Kicker(B.scene, me)];
    opp = [P(away, 'buzz', '#2a1a16', '#c68654', 4), P(away, 'dutt', '#c9682c', '#f3d2b3', 5, 'f'), P(away, 'iro', '#1c1a22', '#e0ac84', 6), rival(!R.goalie, away, 10)];
    keeper = rival(R.goalie, { jersey: gloves(me.jersey, away.jersey), shorts: '#1b1a2e', kit: kit('plain'), acc: none }, 1);
    $('#m-home').style.background = me.jersey; $('#m-home').style.color = luminance(me.jersey) > 0.6 ? '#1b1a2e' : '#ffffff'; G.kit = away.jersey; $('#m-away').style.background = away.jersey; $('#m-away').style.color = luminance(away.jersey) > 0.6 ? '#1b1a2e' : '#ffffff'; $('#m-away').textContent = R.name.split(' ')[0];
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (B && B.renderer.domElement === cv && G.phase !== 'aus') { MATCH.on = false; const r = opts.onFail; drop(); G.phase = 'aus'; r(); } });
    if (window.KM_MODELS && KM_MODELS.ready) sig = signature(); else sig = ''; /* ohne Modelle gebaut: beim nächsten Mal neu */
  }
  const HOLES = [[-1.45, 0.62], [1.45, 1.66]], HOLE_R = 0.52, BAR_Y = GOAL_H + 0.05, KIND_HL = { torwand: 'W', latte: 'L', elfer: 'P', keeper: 'Q', slalom: 'S' };
  const signature = () => opts.st + (opts.rain ? 'r' : '') + foe().name + JSON.stringify(opts.me || figureOf(null));
  function drop() { infoOff(); if (!B) return; const cv = B.renderer.domElement; const b = B; B = null; sig = ''; b.dispose(); cv.remove(); us = opp = keeper = null; }
  const everyone = () => [...us, ...opp, keeper], me = () => us[OWN];
  function size() { const r = box.getBoundingClientRect(); if (B && r.width > 1 && r.height > 1) B.resize(r.width, r.height); }

  /* Schwierigkeit: steigt mit dem Spieltag, der Rivale färbt sie ein */
  function level(m, st, R) {
    const q = st ? 0.22 + st * 0.19 + clamp(m / 7, 0, 1) * 0.5 : clamp(m / 7, 0, 1), L = (a, b, lo) => { const v = a + (b - a) * q; return b < a ? Math.max(v, lo == null ? 0 : lo) : v; }, x = (k) => R[k] || 1;
    return { q, scan: L(5.4, 4.0, 3.4), press: L(6.6, 4.8, 4) * x('press'), amp: L(1.75, 1.35, 1.15) * x('amp'), per: L(3.1, 2.2, 1.8), keeper: L(3.9, 5.0) * x('keeper'), sway: L(2.8, 1.95, 1.6), shot: L(4.5, 3.4, 2.9), beat: L(0.98, 0.74, 0.62) * x('beat'), tol: L(0.27, 0.19, 0.165), path: Math.min(6, Math.round(L(3, 5))), fly: L(1.0, 0.72, 0.6) * x('fly'), feints: Math.min(3, L(0, 2.0) * x('feint')), gap: L(5.6, 4.2, 3.6), fake: (R.fake || 0) * clamp(q + 0.3, 0, 1),
      def: L(3.3, 4.5) / Math.sqrt(x('press')), wind: L(0.55, 0.42, 0.4), rest: L(1.3, 0.5, 0.4), cut: L(1.3, 2.2), freeT: L(26, 19, 16) }; /* freier Angriff: Tempo der Gegner, Ausholen vor der Grätsche, Pause bis zur nächsten, Abfangen, Zeit */
  }
  /* Spielzug freigeschaltet? */
  const can = (k) => Math.floor(topLvl(((opts && opts.skills) || S.skills)[k])) + 1 >= MOVE_LEVEL;

  /* ---------- Ablauf des Matches ---------- */
  /* Szenen mischen, bei zwei Halbzeiten jede für sich. Gleiche Szenen folgen nicht direkt aufeinander */
  function mische(plan, lang) {
    const n = lang ? plan.length >> 1 : plan.length, wirf = (s) => { const a = s.split(''); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.join(''); };
    for (let k = 0; k < 200; k++) { const s = wirf(plan.slice(0, n)) + wirf(plan.slice(n)); if (!/(.)\1/.test(s)) return s; }
    return plan;
  }
  /* Der Rivale reagiert auf den Spielstand: Hinten greift er früher an, vorn steht er tief */
  const lage = () => (opts.mix && !G.so ? clamp(G.away - G.home, -1, 1) : 0);
  function reagiere() {
    const d = lage(); lv = d < 0 ? Object.assign({}, lv0, { press: lv0.press * 0.93, def: lv0.def * 1.07, rest: lv0.rest * 0.85 }) : d > 0 ? Object.assign({}, lv0, { press: lv0.press * 1.06, def: lv0.def * 0.96, rest: lv0.rest * 1.15 }) : lv0;
  }
  /* Verlorener Ball: In jedem zweiten Fall kontert der Rivale, höchstens einmal je Halbzeit */
  function konter() {
    if (!opts.mix || G.result !== 'lost' || G.extra || G.so || G.gegen >= G.half || rnd() < 0.5) return false;
    G.gegen = G.half; if (G.plan[G.n + 1] === 'T' && G.n + 1 !== G.halb) return true;
    G.plan.splice(G.n + 1, 0, 'T'); if (G.n < G.halb) G.halb++; return true;
  }
  /* Pause zwischen den Halbzeiten. Weiter geht es erst mit dem Knopf */
  function halbzeit() {
    audio.whistle('end'); clear(); phase('halbzeit'); ui3.hud.hidden = true; G.last = null;
    us.forEach((m, i) => { m.place([-1.5, 1.5, 0.75, -0.55][i], [15.4, 15.4, 14.6, 16][i], 0); m.act = 'lauf'; }); opp.forEach((o, i) => { o.place(9 + i, 5, 0); }); keeper.place(3, 1, 0); B.ball.position.set(0.6, BALL_R, 17); G.snap = true;
    const d = G.home - G.away; $('#m-h-score').textContent = G.home + ':' + G.away; $('#m-h-txt').textContent = d > 0 ? _t('Stark! Pass auf, jetzt greifen sie früher an.') : d < 0 ? _t('Kopf hoch, da ist noch alles drin.') : _t('Alles offen. Das nächste Tor zählt.');
    $('#m-h-stat').textContent = _t('{a} von {b} Szenen geschafft', { a: G.log.filter((x) => x.ok).length, b: G.log.length }); ui3.halb.hidden = false; $('#m-h-go').focus({ preventScroll: true });
  }
  function weiter() { if (G.phase !== 'halbzeit' || G.paused) return; ui3.halb.hidden = true; ui3.hud.hidden = false; G.half = 2; audio.whistle(); scene(G.n + 1); }
  /* Spielminute aus der Szene; bei zwei Halbzeiten beginnt die zweite nach der 45. */
  /* Kommt ein Konter dazwischen, läuft die Uhr trotzdem nie zurück */
  const minute = (n) => G.uhr = Math.max((G.uhr || 0) + 1, Math.round(!opts.lang ? 88 * (n + 0.75) / G.plan.length : n < G.halb ? 45 * (n + 0.75) / G.halb : 45 + 43 * (n - G.halb + 0.75) / (G.plan.length - G.halb)));
  function open(o) {
    opts = o; rnd = o.seed ? seeded(o.seed) : Math.random; G.lastFree = -1; G.swap = false; ui3.flash.className = 'm-flash'; if (B && sig !== signature()) drop();
    if (!B) { build(); B.warm(); }
    lv = o.lv ? level(o.lv[1], o.lv[0], foe()) : level(o.m, o.st, foe()); if (o.calm) lv = Object.assign({}, lv, CALM); PASS_V = o.rain ? 18.5 : 16;
    /* Werte aus dem Kopf-Profil. Im Duell zählen sie nicht, dort sollen beide dieselben Chancen haben */
    PW = Object.fromEntries(SKILL_IDS.map((k) => [k, o.fair ? 1 : 1 + perkPct(o.skills || S.skills, k) / 100])); PASS_V *= PW.denken; SHOT_V = 21 * PW.augehand; lv.tol *= PW.timing; if (!S.settings.stick) { lv.shot *= PW.reaktion; lv.press *= PW.reaktion; }
    lv0 = lv; const best = o.fair || o.calm ? [] : SKILL_IDS.filter((k) => PW[k] > 1).sort((a, b) => perkPct(S.skills, b) - perkPct(S.skills, a)).slice(0, 2), pk = $('#m-r-perk'); pk.hidden = !best.length; pk.textContent = best.length ? _t('Deine Stärken: {l}', { l: best.map((k) => perkTxt(k, perkPct(S.skills, k))).join(' · ') }) : '';
    Object.assign(G, { phase: 'rival', t: 0, gt: 0, clock: 0, ts: 1, slow: false, charge: 0, home: 0, away: 0, n: 0, hlN: 0, retry: 0, tricks: 0, plan: (o.hl ? (o.hl.gates ? 'S' : KIND_HL[o.hl.kind].repeat(o.hl.shots)) : o.plan || MATCH_PLAN[o.st][o.m]).split(''), so: null, freeze: 0, extra: false, paused: false, info: false, told: [], rec: [], drag: null, hits: 0, tries: 0, saves: 0, goals: 0, half: 1, uhr: 0, halb: 0, gegen: 0, angriff: false, stand: 0, log: [], result: null, last: null, key: 0, shoutT: 0 }); if (o.mix && !o.fest) G.plan = mische(G.plan.join(''), o.lang).split(''); if (o.lang) G.halb = G.plan.length >> 1; if (o.calm) G.charge = 1; if (o.hl) G.charge = 0.5; ui3.halb.hidden = true;
    size(); score(); setSlow(false); ui3.pause.hidden = true; ui3.shout.hidden = true; ui3.replay.hidden = true; ui3.hud.hidden = true; ui3.rival.hidden = false; tagsOff();
    const R = foe(), solo = !!(o.hl || o.calm); $('#m-go').textContent = _t(solo ? 'Los' : 'Anpfiff'); $('#m-quit').textContent = _t(o.hl ? 'Highlight beenden' : o.schule ? 'Trickschule beenden' : o.calm ? 'Übungsmatch beenden' : 'Match beenden'); $('#m-home').textContent = o.hl ? _t(o.hl.unit) : _t(o.ghost ? 'Du' : 'Wir'); { const a = $('#m-away'), c = o.ghost ? o.ghost.col : G.kit; a.textContent = o.ghost ? o.ghost.name : foe().name.split(' ')[0]; a.style.background = c; a.style.color = luminance(c) > 0.6 ? '#1b1a2e' : '#ffffff'; } $('#m-away').hidden = solo; $('#m-r-day').textContent = o.day || _t('Spieltag {n}', { n: o.m + 1 }); $('#m-r-name').textContent = o.head || R.name; $('#m-r-name').classList.toggle('lang', (o.head || '').length > 12); $('#m-r-team').textContent = o.sub || _t(R.team) + '. ' + _t(R.style); $('#m-r-line').textContent = o.line === '' ? '' : quote(o.line || R.lines[o.m]);
    $('#m-r-event').hidden = !o.derby && !o.rain && !o.lang; $('#m-r-event').textContent = [o.lang ? _t('Großes Spiel mit zwei Halbzeiten.') : '', o.rain ? _t('Regenspiel! Auf nassem Boden rollt jeder Pass schneller.') : o.derby ? _t('Derby! Gewinnst du, gibt es doppelte Münzen.') : ''].filter(Boolean).join(' '); clear(); lineUp(); G.snap = true; step(0.001); B.render();
    sound();
    $('#m-go').focus({ preventScroll: true });
  }
  function lineUp() { /* Anstoß-Bild: der Rivale vorn, sein Team dahinter */
    const [star, last] = opts.head ? [us[OWN], opp[3]] : foe().goalie ? [keeper, opp[3]] : [opp[3], keeper]; if (opts.head) keeper.place(9, 5, 0); star.place(0, 14, 0.12); opp[0].place(-1.7, 12.4, 0.2); opp[1].place(1.6, 12.2, -0.15); opp[2].place(3.1, 11.4, -0.2); last.place(-3.2, 11.2, 0.2);
    us.forEach((k, i) => { if (k !== star) k.place(-6 + i * 4, 30, Math.PI); }); B.ball.position.set(0.55, BALL_R, 14.6);
  }
  const sound = () => { audio.crowdStart(Math.max(0.3, STAGES[opts.st].crowd), opts.st, opts.rain || STAGES[opts.st].fx === 'rain'); audio.mood(clamp(G.home - G.away, -1, 1)); };
  function kickoff() {
    if (G.phase !== 'rival') return;
    audio.unlock(); if (!audio.crowdOn()) sound(); audio.whistle(); ui3.rival.hidden = true; ui3.hud.hidden = false; scene(0);
  }
  function scene(n) {
    if (n !== G.n) G.retry = 0; G.n = n; G.kind = G.plan[n]; if (opts.seed) { rnd = seeded(opts.seed * 97 + n * 7919); G.lastFree = -1; G.swap = n % 2 === 0; G.last = null; } /* im Duell hängt keine Szene von der vorigen ab */ ui3.min.textContent = opts.calm || opts.hl ? (opts.hl && opts.hl.gates ? '0/' + opts.hl.gates : (n + 1) + '/' + G.plan.length) : G.so ? _t('i. E.') : G.extra ? _t('90.+3') : minute(n) + (LANG === 'en' ? '\u2032' : '.');
    const gi = SCENE_GAME[G.kind]; G.learn = opts.calm || (gi != null && !S.cnt.games.includes(gi)); if (gi != null && !S.cnt.games.includes(gi)) S.cnt.games.push(gi);
    const gh = opts.ghost, el = $('#m-ghost'); el.hidden = !gh; if (gh) { score(); el.className = gh.ok[n] ? 'ok' : ''; el.textContent = _t(gh.ok[n] ? '{n} hat diese Szene geschafft' : '{n} hat diese Szene verpasst', { n: gh.name }); }
    clear(); G.again = false; G.jx = Math.random() * 9; reagiere(); G.stoss = false; SETUP[G.kind](); G.snap = true;
    const d = lage(); if (G.angriff) shout(_t('Konter! Ab ins Tor!'), true); else if (G.stoss) shout(_t('Schnell nach vorn!'), true); else if (d && d !== G.stand && 'AX'.includes(G.kind)) { G.stand = d; shout(_t(d < 0 ? 'Sie greifen früher an!' : 'Sie stehen jetzt tief!'), true); }
    G.angriff = false; inform();
  }
  /* Info-Karte vor der Aufgabe: je Match einmal pro Art, das Spiel wartet auf „Los“. In der Pause ist sie immer nachzulesen. */
  const steps = (k) => ((S.settings.stick && SCENE_INFO_STICK[k]) || SCENE_INFO[k]).map(([ic, tx]) => `<li><b aria-hidden="true">${ic}</b><span>${esc(_t(tx))}</span></li>`).join('');
  function inform() {
    const k = G.kind, show = (S.settings.info || opts.calm) && !G.told.includes(k); $('#m-pause-n').textContent = _t(SCENE_NAME[k]); $('#m-pause-ex').innerHTML = steps(k); if (!show) return;
    G.told.push(k); $('#m-i-n').textContent = _t(SCENE_NAME[k]); $('#m-i-ex').innerHTML = steps(k); G.info = true; ui3.info.hidden = false; ui3.info.scrollTop = 0; box.classList.add('info'); $('#m-i-go').focus({ preventScroll: true });
  }
  function infoOff() { G.info = false; ui3.info.hidden = true; box.classList.remove('info'); }
  $('#m-i-go').addEventListener('click', () => { if (G.info && !G.paused) infoOff(); });
  $('#m-i-off').addEventListener('click', () => { if (!G.info || G.paused) return; S.settings.info = false; persist(); infoOff(); toast(_t('Infos sind aus. Du findest sie in der Pause, einschalten kannst du sie in den Einstellungen.')); });
  function clear() {
    G.t = 0; G.clock = 0; G.look = 0; G.lookV = 0; G.seen = [false, false, false]; G.dwell = [0, 0, 0]; setSlow(false); G.rec = []; G.drag = null; G.shot = null; G.pass = null; G.free3 = null; G.result = null; G.lostTo = null; G.own = null; G.free = null; G.drib = null; G.chip = false; G.rush = false; G.kz = 0.9; G.slal = null; G.fp = null; padOff(); G.cur = G.mv = null; G.inS = -1; G.auto = null; G.sta = 1; G.puste = false; B.gates(null); B.wand(false); if (B.arc) B.arc(null); ui3.chip.hidden = true;
    const k = us.findIndex((u) => u === G.mine); if (G.mine && k !== OWN) { [us[k], us[OWN]] = [us[OWN], us[k]]; } G.mine = us[OWN];
    for (const f of everyone()) { f.ring.visible = false; f.root.visible = true; } keeper.act = 'lauf'; B.net.visible = true;
    B.trPos.length = 0; B.ct = 0.01; B.stepConf(0.02); B.netHit = { x: 0, y: 0, t: 9 }; B.stepNet(0); B.clearSpots(); B.stepDust(9); B.mood.clear(); hideMarks(); ui3.shout.hidden = true;
  }
  /* Duell: es zählen die geschafften Szenen, neben denen des Freundes bis hierher */
  const pts = () => G.log.filter((x) => x.ok).length, theirs = () => opts.ghost.ok.slice(0, G.log.length).filter(Boolean).length;
  function score() { if (opts.ghost) { const t = pts() + ':' + theirs(); ui3.score.textContent = t; if (B) B.score(t); return; } if (opts.hl) { ui3.score.textContent = G.hlN; if (B) B.score(String(G.hlN)); return; } const t = G.home + ':' + G.away; ui3.score.textContent = G.so ? t + ' (' + G.so.h + ':' + G.so.a + ')' : t; if (B) B.score(G.so ? G.so.h + ':' + G.so.a : t); }
  /* Tor zählen: im Elfmeterschießen getrennt vom Spielstand */
  function addGoal(us) { const o = G.so; if (opts.hl) { if (us) G.hlN++; } else if (o) o[us ? 'h' : 'a']++; else if (us) { G.home++; G.goals++; } else G.away++; score(); flash(us); audio.mood(clamp(o ? (us ? 1 : -1) : G.home - G.away, -1, 1)); }
  function flash(us) { ui3.flash.className = 'm-flash'; void ui3.flash.offsetWidth; ui3.flash.className = 'm-flash ' + (us ? 'go' : 'bad'); }
  /* Elfmeterschießen im Pokal: drei Schützen je Team, dann bis zur Entscheidung */
  function shootout() {
    const o = G.so || (G.so = { h: 0, a: 0, n: 0 }), each = o.n >> 1, left = Math.max(0, 3 - each), odd = o.n % 2;
    const decided = o.n < 6 ? (o.h > o.a + left || o.a > o.h + left - odd) : !odd && o.h !== o.a;
    if (decided || o.n >= 40) return false;
    G.plan.push(odd ? 'Q' : 'P'); o.n++; score(); return true;
  }
  /* Eine Szene ist vorbei: fürs Kopf-Profil merken, dann weiter */
  function next() {
    const ok = 'TQ'.includes(G.kind) ? G.result === 'save' : ['goal', 'in', 'hit'].includes(G.result);
    ui3.shout.hidden = true; G.last = G.result;
    if (opts.calm && !ok && G.retry < 2) { G.retry++; scene(G.n); return; } /* Übungsmatch: jede Szene bis zu dreimal */
    G.log.push({ gi: SCENE_GAME[G.kind], ok }); if (opts.hl) charge(0.12);
    G.angriff = konter();
    if (opts.lang && G.half === 1 && G.n + 1 === G.halb) { halbzeit(); return; }
    if (G.n + 1 < G.plan.length) { scene(G.n + 1); return; }
    if (G.home === G.away && opts.cup) { const first = !G.so; if (shootout()) { scene(G.n + 1); if (first) shout(_t('Elfmeterschießen'), true); return; } finish(); return; }
    if (G.home === G.away && !G.extra && !opts.tie && !opts.hl) { G.extra = true; G.plan.push('A'); scene(G.n + 1); shout(_t('Nachspielzeit'), true); return; }
    finish();
  }
  const ahead = () => (opts.calm ? true : opts.ghost ? pts() >= theirs() : opts.hl ? G.hlN >= opts.hl.thr[0] : G.so && G.home === G.away ? G.so.h > G.so.a : G.home > G.away);
  function finish() {
    phase('ende'); ui3.hud.hidden = true; ui3.btn.hidden = false; audio.whistle('end');
    const won = ahead(); clear(); G.phase = 'ende'; G.t = 0;
    us.forEach((m, i) => { m.place([-1.5, 1.5, 0.75, -0.55][i], [15.4, 15.4, 14.6, 16][i], 0); m.act = won ? 'jubel' : 'enttaeuscht'; m.actT = i * 0.31; m.face(won ? 'cheer' : 'focus'); });
    opp.forEach((o, i) => { o.place(9 + i, 5, 0); }); keeper.place(3, 1, 0); B.ball.position.set(0.6, BALL_R, 17); G.snap = true; if (won) { B.burst(); B.hype.value = 1; audio.cheer(0.28); } if (!opts.calm && !(G.home === G.away && !G.so)) B.mood.react(won ? 'heim' : 'gast', 6);
    shout(opts.hl ? String(G.hlN) : opts.calm ? _t('Geschafft!') : G.so ? G.so.h + ':' + G.so.a : opts.ghost ? pts() + ':' + theirs() : G.home + ':' + G.away, !!opts.calm); score();
  }
  function done(quit) {
    const r = { home: G.home, away: G.away, won: !quit && ahead(), so: G.so && !quit ? G.so.h + ':' + G.so.a : '', late: G.extra || !!G.so, quit: !!quit, hits: G.hits, tries: G.tries, saves: G.saves, goals: G.goals, lang: !!opts.lang, log: G.log, rival: foe(), kinds: G.plan.slice(0, G.log.length), kit: G.kit, hl: G.hlN, tricks: G.tricks };
    G.phase = 'aus'; setSlow(false); ui3.pause.hidden = true; ui3.halb.hidden = true; opts.onDone(r);
  }

  /* ---------- Szenen vorbereiten ---------- */
  const TAKT = { x: 1.45, z0: 30, end: 13 }; /* Doppelpass: Abstand zur Mitte, Start und Ende des Laufs */
  const LINE = 0.12, lineZ = () => ('PQ'.includes(G.kind || '-') ? LINE : 0.9); /* beim Elfmeter steht der Torwart auf der Linie, sonst etwas davor */
  function oppGoal() { keeper.place(0, lineZ(), 0); keeper.act = 'bereit'; }
  /* Highlights an der Torwand und an der Latte: nur du, der Ball und das Ziel */
  function alone() { for (const k of [...us, ...opp, keeper]) if (k !== us[OWN]) { k.place(0, -60, 0); k.root.visible = false; } }
  function target(kind, z, h, T) { const own = us[OWN]; alone(); G.hero = own; own.ring.visible = true; own.place(-0.95, z + 0.75, Math.atan2(0.95, -3)); G.free = { x: 0, z, wall: null, kx: 0, curve: 0, h, T, reach: 0, time: 12, ziel: kind }; B.ball.position.set(0, BALL_R, z); phase('frei'); }
  const SETUP = {
    W() { target('wand', 11, 0.35, 0.62); B.wand(true); },
    L() { target('latte', 14, 0.7, 0.72); },
    S() { /* Slalom: zwölf Tore aus Stangen, abwechselnd links und rechts, nach hinten enger */
      const own = us[OWN], n = opts.hl.gates; alone(); G.hero = own; own.ring.visible = true; own.place(0, 52, Math.PI); B.ball.position.set(0.1, BALL_R, 51.3); let sd = rnd() < 0.5 ? -1 : 1; const list = [];
      for (let i = 0; i < n; i++) { list.push({ x: sd * (1.25 + rnd() * 0.5), z: 46.5 - i * 3.7, w: lerp(1.9, 1.35, i / (n - 1)), st: 0 }); sd = -sd; }
      G.slal = { list, next: 0, x: 0, slow: 0 }; B.gates(list); phase('slalom');
    },
    A() {
      if (S.settings.stick) { freeSetup(); return; }
      let f; do { f = (rnd() * 3) | 0; } while (f === G.lastFree); G.lastFree = f; G.freeMate = f; G.shuttlePh = rnd() * 6.28;
      /* Jeder zweite Angriff läuft auf dich zu: dann schließt du selbst ab */
      G.swap = !G.swap; G.rush = rnd() < 0.3 + lv.q * 0.2; const own = us[OWN]; if (G.swap) { [us[OWN], us[f]] = [us[f], us[OWN]]; }
      us[3].place(opts.mix ? [-2.4, 0, 2.4][(rnd() * 3) | 0] : HOME.x, HOME.z, Math.PI); MATE_POS.forEach(([x, z], i) => us[i].place(x, z, i === 1 ? 0 : (i ? -0.35 : 0.35)));
      G.hero = us[3]; G.marked = [0, 1, 2].filter((i) => i !== f); anchor();
      [0, 1, 2].forEach((k) => { const c = defAt(k, 0); opp[k].place(c.x, c.z, 0); });
      G.side = f === 0 ? 1 : f === 2 ? -1 : (rnd() < 0.5 ? 1 : -1); opp[3].place(G.side * 7.5, 20, 0); oppGoal(); own.ring.visible = true;
      B.ball.position.set(-2.5, BALL_R, HOME.z + 17); phase('scan');
    },
    D() {
      const z = TAKT.z0, own = us[OWN]; own.place(-TAKT.x, z, Math.PI); us[0].place(TAKT.x, z - 0.6, Math.PI); us[1].place(-3.9, z - 7, Math.PI); us[2].place(4, z - 8, Math.PI);
      opp[0].place(-0.5, 24, 0); opp[1].place(0.6, 19, 0); opp[2].place(-0.4, 14.5, 0); opp[3].place(2.6, z + 3.6, Math.PI); oppGoal(); G.hero = own;
      G.rush = rnd() < 0.3 + lv.q * 0.2; Object.assign(G, { hop: 0, hops: 6, hopT: -1.15, hopAt: 0, tapped: null, perfect: 0, wound: 0, arc: 0 }); B.ball.position.set(-TAKT.x * 0.8, BALL_R, z - 0.7); phase('takt');
    },
    E() {
      const own = us[OWN]; own.place(0, 14.5, Math.PI); us[0].place(-5.6, 12, Math.PI); us[1].place(5.4, 12.2, Math.PI); us[2].place(16.5, 1, -Math.PI / 2);
      opp[0].place(-2.8, 7.4, 0); opp[1].place(0.7, 8.2, 0); opp[2].place(2.9, 7.6, 0); opp[3].place(-0.8, 5, 0); oppGoal(); G.hero = own; own.ring.visible = true;
      const p = []; while (p.length < lv.path) { const k = (rnd() * 5) | 0; if (k !== p[p.length - 1] && !(p.length === lv.path - 1 && k === p[0])) p.push(k); }
      Object.assign(G, { path: p, step: 0, again: false }); B.ball.position.set(16, BALL_R, 0.4); phase('merken');
    },
    T() {
      const own = us[OWN]; own.place(0, 0.9, 0); own.act = 'bereit'; own.ring.visible = false; us[0].place(-2.6, 15, 0); us[1].place(3.2, 16, 0); us[2].place(0.4, 27, 0); keeper.place(0, 44, Math.PI); keeper.root.visible = false;
      const s = rnd() < 0.5 ? -1 : 1, st = opp[3]; G.shooter = st; st.place(s * 2.4, 21, Math.PI); opp[0].place(-5, 20, Math.PI); opp[1].place(5.2, 21, Math.PI); opp[2].place(1, 27, Math.PI); G.hero = st; B.net.visible = false;
      const n = Math.floor(lv.feints + rnd() * 0.99); G.own = { side: rnd() < 0.5 ? -1 : 1, y: rnd() < 0.55 ? 0.45 : 1.65, feints: n, next: 1.7, wind: -1, dive: null, fly: lv.fly * (G.last === 'lost' ? 0.92 : 1) * (S.settings.stick ? 1.12 : 1), kx: 0 };
      B.ball.position.set(s * 2.4, BALL_R, 20.4); phase('kontra');
    },
    X() { if (S.settings.stick) { freeSetup(true); return; } /* Dribbling: drei Gegner nacheinander, jeder verlagert vor dem Zweikampf sein Gewicht */
      const own = us[OWN]; own.place(0, 35.5, Math.PI); us[0].place(-6.5, 26, Math.PI); us[1].place(6.8, 24, Math.PI); us[2].place(-5, 15, Math.PI);
      const n = lv.q > 0.85 ? 4 : 3, gap = n === 4 ? 5.7 : 7.2; G.drib = { n, next: 0, x: 0, dir: 0, t: 9, foes: [] };
      for (let k = 0; k < 4; k++) { const z = 28.5 - k * gap; opp[k].place(k < n ? (rnd() - 0.5) * 1.2 : 3.4, k < n ? z : 9, 0); if (k < n) G.drib.foes.push({ side: rnd() < 0.5 ? -1 : 1, fake: rnd() < lv.fake, st: 0, t: 0 }); }
      oppGoal(); G.hero = own; own.ring.visible = true; B.ball.position.set(0.3, BALL_R, 34.8); phase('dribbel');
    },
    1() { freeSetup(true, 'seite'); }, 2() { freeSetup(true, 'zurueck'); }, 3() { freeSetup(true, 'tunnel'); }, /* Trickschule: je ein Trick, ein Gegner */
    F() { /* Freistoß: Mauer deckt die nahe Ecke, der Torwart steht in der anderen */
      const own = us[OWN], s = rnd() < 0.5 ? -1 : 1, x = s * (1.2 + rnd() * 2.6), z = 17.5 + rnd() * 2.5; G.hero = own; own.ring.visible = true;
      own.place(x - 0.95, z + 0.75, Math.atan2(0.95, -3)); us[0].place(-4.8, 8.6, Math.PI); us[1].place(4.6, 9.2, Math.PI); us[2].place(s * -7, 14, Math.PI);
      const wz = z - 7.5, near = s * 1.7, wx = x + (near - x) * 7.5 / z; for (let k = 0; k < 3; k++) { opp[k].place(wx + (k - 1) * 0.72, wz, Math.atan2(x - wx, z - wz)); } opp[3].place(s * -2.4, 7, 0); oppGoal();
      G.free = { x, z, wall: { x: wx, z: wz, w: 1.28, h: 1.95 }, kx: -s * 0.8, curve: 0, h: 1.3, T: 0.98 / PW.augehand, reach: 0.62 + lv.keeper * 0.36 * flug(0.98), time: opts.calm ? Infinity : S.settings.stick ? 13 : 9 }; keeper.place(G.free.kx, 0.9, 0); keeper.act = 'bereit';
      B.ball.position.set(x, BALL_R, z); phase('frei');
    },
    P() {
      const own = us[OWN]; G.hero = own; own.ring.visible = true; own.place(-0.95, 11.75, Math.atan2(0.95, -3)); spread(18); oppGoal();
      G.free = { x: 0, z: 11, wall: null, kx: 0, curve: 0, h: 0.1, T: 0.56 / PW.augehand, reach: 0.72 + lv.keeper * 0.33 * flug(0.56), time: (opts.hl ? 10 : 7) + (S.settings.stick ? 3 : 0), pen: true }; B.ball.position.set(0, BALL_R, 11); phase('frei');
    },
    Q() {
      const own = us[OWN]; own.place(0, LINE, 0); own.act = 'bereit'; keeper.root.visible = false; keeper.place(0, 44, Math.PI); spread(18); const st = opp[(G.so ? G.so.n >> 1 : opts.hl ? G.n : 0) % 4]; G.shooter = st; st.place(-0.4, 13.6, Math.PI); G.hero = st; B.net.visible = false;
      G.own = { side: rnd() < 0.5 ? -1 : 1, y: rnd() < 0.55 ? 0.45 : 1.65, feints: rnd() < lv.fake + 0.2 ? 1 : 0, next: 1.6 + rnd() * 0.8, wind: -1, dive: null, fly: Math.max(0.52, lv.fly * 0.85) * (S.settings.stick ? 1.12 : 1), kx: 0, pen: true }; B.ball.position.set(0, BALL_R, 11); phase('kontra');
    }
  };
  function spread(z) { [us[0], us[1], us[2]].forEach((m, i) => m.place(-5.4 + i * 1.7, z + (i % 2) * 0.6, Math.PI)); opp.forEach((o, i) => o.place(1.4 + i * 1.6, z + (i % 2) * 0.6, Math.PI)); }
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
  /* Elfmeter: Der Torwart bleibt in der Mitte auf der Linie und verlagert sein Gewicht (-1 links, 1 rechts, von vorn gesehen).
     Zur belasteten Seite kommt er weit, zur anderen nicht. Für die Rechnung ist das dieselbe Reichweite um einen verschobenen Mittelpunkt. */
  const penLean = (dt) => { const a = (G.clock + dt) * Math.PI * 2 / (lv.sway * 1.15); return clamp((Math.sin(a) + 0.45 * Math.sin(a * 0.43 + 1)) * 1.25, -1, 1); }, penStand = (l) => l * 0.22;
  /* Sprung beim Elfmeter: gehalten zum Ball, sonst zur belasteten Seite oder in die richtige Ecke, aber zu kurz */
  function penDive(s, l) { const x0 = penStand(l), ax = Math.abs(s.x - x0); if (s.r === 'save') return { x: s.x, y: s.y, kx: x0, reach: Math.max(0.3, ax) }; if (Math.abs(l) > 0.3 && Math.sign(l) !== Math.sign(s.x)) return { x: Math.sign(l) * 2.1, y: 0.7, kx: x0, reach: 2.4 }; return { x: s.x, y: s.y, kx: x0, reach: Math.max(0.6, ax - 0.7) }; }
  const keeperX = (dt) => { if (G.free && G.free.pen) return penLean(dt) * 1.15; const w = Math.sin((G.clock + dt) * Math.PI * 2 / lv.sway); return G.free ? G.free.kx + w * 0.35 : clamp(G.hero.pos.x * 0.32 + w * 0.95, -1.7, 1.7); };
  /* Fliegt der Ball kürzer, bleibt dem Torwart entsprechend weniger Zeit */
  const flug = (T) => (T / PW.augehand - REACT) / (T - REACT);
  const reachOf = (curve) => (G.fp ? freeReach() : G.free ? G.free.reach : 0.7 + lv.keeper * Math.max(0, G.hero.pos.z / SHOT_V - REACT) + (G.kz > 1.6 ? 0.35 : 0)) - Math.abs(curve || 0) * 0.3;
  /* Flugbahn von b nach (x, y) auf der Torlinie: Bogen zur Seite und in die Höhe */
  const pathAt = (b, x, y, c, h, u, v) => v.set(lerp(b.x, x, u) + 4 * u * (1 - u) * c, lerp(b.y, y, u) + 4 * u * (1 - u) * h, lerp(b.z, 0, u));
  /* Schussausgang: feste Rechnung aus Ziel, Entfernung und Stellung des Torwarts */
  function judge(x, y, curve) {
    const F = G.free, w = F && F.wall; if (w) { const q = pathAt(B.ball.position, x, y, curve || 0, F.h, (F.z - w.z) / F.z, V(0, 0, 0)); if (Math.abs(q.x - w.x) < w.w && q.y < w.h) return 'block'; }
    if (G.fp && freeBlock(x, y)) return 'block';
    const ax = Math.abs(x), W = GOAL_W / 2;
    if (F && F.ziel === 'wand') return HOLES.some(([a, b]) => Math.hypot(x - a, y - b) < HOLE_R - BALL_R * 0.75) ? 'in' : ax > W + 0.1 ? 'wide' : y > GOAL_H + 0.1 ? 'over' : 'wall';
    if (F && F.ziel === 'latte') return ax > W + 0.1 ? 'wide' : Math.abs(y - BAR_Y) < 0.19 ? 'bar' : y > BAR_Y ? 'over' : ax > W - 0.1 ? 'post' : 'low';
    if (y > GOAL_H + 0.14) return 'over'; if (ax > W + 0.17) return 'wide'; if (ax > W - 0.1) return 'post'; if (y > GOAL_H - 0.08) return 'bar';
    return Math.abs(x - keeperX(LAG)) < reachOf(curve) - Math.max(0, y - 1.4) * 0.7 ? 'save' : 'goal';
  }

  const good = (r) => r === 'goal' || r === 'in' || (r === 'bar' && !!G.free && G.free.ziel === 'latte');

  /* ---------- Phasen ---------- */
  const TASK = {
    scan: ['Schau dich um', 'Wische nach links und rechts. Wer frei steht, bekommt den Ball.'], pass: ['Pass durch die Lücke', 'Wische zum freien Mitspieler, wenn der Weg offen ist.'],
    run: ['Abschluss', 'Ziehen zum Zielen, loslassen zum Schießen.'], takt: ['Doppelpass', 'Der Ball fliegt hin und her. Tippe immer, wenn der Kreis grün wird.'],
    merken: ['Ecke: Schau genau zu', 'Kreise leuchten nacheinander auf. Merk dir die Reihenfolge.'], laufen: ['Jetzt du: Kreis {n} von {m}', 'Tippe die Kreise in derselben Reihenfolge an.'],
    dribbel: ['Dribbling', 'Der Gegner macht einen Schritt zur Seite? Wische auf die andere.'], frei: ['Freistoß', 'Zieh zum Zielen. Im Bogen gewischt, dreht sich der Ball um die Mauer.'],
    spiel: ['Angriff', 'Lauf mit dem Steuerknopf, spiel frei und schieß ein Tor.'],
    slalom: ['Slalom', 'Schieb den Finger nach links und rechts. Die gelben Stangen sind das nächste Tor.'],
    kontra: ['Du bist im Tor', 'Wische in die Ecke, in die der Schuss geht. Vorsicht, Finten!']
  }, TIMED = ['spiel', 'scan', 'pass', 'run', 'laufen', 'frei'], SLOWABLE = ['spiel', 'pass', 'run', 'kontra', 'takt', 'dribbel', 'frei', 'slalom'];
  /* Übungsmatch: keine Uhr, kein Druck, großzügige Fenster */
  const CALM = { scan: 9, press: Infinity, shot: Infinity, amp: 1.7, per: 3.6, keeper: 2.6, sway: 3.2, beat: 1.2, tol: 0.32, path: 3, fly: 1.5, feints: 0, gap: 6, fake: 0, def: 2.5, wind: 0.75, rest: 2.4, cut: 0.9, freeT: Infinity };
  /* Dieselben Aufgaben mit Steuerknopf und Knöpfen */
  const TASK_STICK = {
    takt: ['Doppelpass', 'Der Ball fliegt hin und her. Drück „Pass“, wenn der Kreis grün wird.'],
    laufen: ['Jetzt du: Kreis {n} von {m}', 'Tippe die Kreise in derselben Reihenfolge an oder lauf hinein und bleib kurz stehen.'], slalom: ['Slalom', 'Lenke mit dem Steuerknopf. Die gelben Stangen sind das nächste Tor.'],
    frei: ['Freistoß', 'Schieb das Zielkreuz mit dem Steuerknopf. „Schuss“ halten und zur Seite lenken: Effet um die Mauer.'], kontra: ['Du bist im Tor', 'Steuerknopf zur Ecke, in die der Schuss geht, dann „Hechten“. Vorsicht, Finten!']
  };
  const LEHRE = {
    seite: ['Übersteiger', 'Lauf auf den Gegner zu. Leuchtet „Trick“ grün, halte ihn und drück den Steuerknopf zur Seite.'],
    zurueck: ['Sohlenzieher', 'Lauf auf den Gegner zu. Leuchtet „Trick“ grün, halte ihn und zieh den Steuerknopf zurück.'],
    tunnel: ['Tunnel', 'Lauf gerade auf den Gegner zu. Steht „Tunnel“ auf dem Knopf, tipp ihn kurz an.']
  };
  const FINISH = ['Abschluss', 'Lauf zum Tor, halte „Schuss“, ziel mit dem Steuerknopf und lass los.'];
  const SOLO = ['Dribbling', 'Lauf an allen Gegnern vorbei und schieß ein Tor.'], PEN_STICK = { frei: ['Elfmeter', 'Lehnt sich der Torwart zur Seite, schieb das Zielkreuz in die andere Ecke und drück „Schuss“.'], kontra: ['Elfmeter halten', 'Steuerknopf zur Ecke, in die der Schuss geht, dann „Hechten“.'] };
  const ZIEL_STICK = { W: ['Triff ein Loch', 'Schieb das Zielkreuz zum Loch. Es schwankt: Drück „Schuss“ im richtigen Moment.'], L: ['Triff die Latte', 'Schieb das Zielkreuz zur Latte. Es schwankt: Drück „Schuss“ im richtigen Moment.'] };
  const PEN = { frei: ['Elfmeter', 'Lehnt sich der Torwart zur Seite, schieß in die andere Ecke. Ziehen zum Zielen, loslassen zum Schießen.'], kontra: ['Elfmeter halten', 'Wische in die Ecke, in die der Schuss geht.'] };
  const ZIEL = { W: ['Triff ein Loch', 'Zieh zum Zielen. Das Zielkreuz schwankt: Lass los, wenn es im Loch ist.'], L: ['Triff die Latte', 'Zieh zum Zielen. Das Zielkreuz schwankt: Lass los, wenn es auf der Latte ist.'] };
  function phase(p) {
    G.phase = p; G.t = 0; G.drag = null; hideMarks(); if (p !== 'spiel') for (const o of opp) o.breit = 0; const T = taskOf(p); ui3.chip.hidden = !((p === 'run' || (p === 'spiel' && G.fp.finish)) && can('reaktion'));
    ui3.task.hidden = !T; ui3.bar.hidden = !TIMED.includes(p) || !!opts.calm; ui3.replay.hidden = p !== 'replay';
    if (T) { ui3.t.textContent = _t(T[0], p === 'laufen' ? { n: 1, m: G.path.length } : null); ui3.s.textContent = _t(opts.calm && p === 'pass' ? 'Wische zum freien Mitspieler. Probier auch die Zeitlupe unten rechts: Freie Wege leuchten grün.' : T[1]); ui3.s.hidden = false; }
    padSet(p);
    if (!SLOWABLE.includes(p)) setSlow(false);
    if (p === 'run') G.jx = rand(0, 6); if (opts.calm && p === 'pass') G.charge = 1;
    slowUi();
  }
  const taskOf = (p) => (S.settings.stick && ('PQ'.includes(G.kind || '-') && PEN_STICK[p] || p === 'frei' && ZIEL_STICK[G.kind] || p === 'spiel' && G.fp.finish && FINISH || p === 'spiel' && G.fp.les && LEHRE[G.fp.les.k] || p === 'spiel' && G.kind === 'X' && SOLO || TASK_STICK[p])) || 'PQ'.includes(G.kind || '-') && PEN[p] || p === 'frei' && ZIEL[G.kind] || TASK[p];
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
  function doShot(x, y, curve) {
    const F = G.free, c = F || can('augehand') ? clamp(curve || 0, -2.6, 2.6) : 0, r = judge(x, y, c), h = G.hero, kx = keeperX(LAG); count(good(r));
    G.shot = { x, y, r, c, h: F ? F.h : 0.18 + 0.12 * y, T: F ? F.T : (G.fp ? goalDist() : h.pos.z) / SHOT_V, t: F ? -0.55 : -LAG, kx, gt: G.gt + (F ? 0.43 : 0), reach: reachOf(c) };
    if (F && F.pen) { const l = penLean(LAG); G.shot.dv = penDive(G.shot, l); G.shot.lean = l; }
    if (r === 'block') G.shot.ub = F ? (F.z - F.wall.z) / F.z : freeBlock(x, y);
    if (!F) { h.yawT = Math.atan2(x - h.pos.x, -h.pos.z); h.shoot(); } phase('shot'); B.arc(null); buzz(25);
  }
  /* Lupfer: langsam und hoch, passt nur, wenn der Torwart herausgekommen ist */
  function doChip() {
    if (!(G.phase === 'run' || (G.phase === 'spiel' && G.fp.finish)) || !can('reaktion')) return; if (G.fp) { kickOff2(); B.clearSpots(); } const h = G.hero, r = G.kz > 1.6 ? 'goal' : 'save', x = clamp(-h.pos.x * 0.3 + (keeper.pos.x > 0 ? -0.9 : 0.9), -2, 2); count(r === 'goal');
    G.shot = { x: r === 'save' ? keeper.pos.x : x, y: 1.1, r, c: 0, h: 2.3, T: 1.05, t: -LAG, kx: keeper.pos.x, gt: G.gt, reach: 0.9, chip: true }; h.shoot(); phase('shot'); buzz(25);
  }
  /* Nach einem Fehler steht oben, wie es beim nächsten Mal klappt */
  const TIPP = {
    'Ball weg': 'Nicht zu lange warten, sonst nimmt dir der Gegner den Ball ab.', 'Abgefangen': 'Ein Gegner stand im Weg. In der Zeitlupe siehst du freie Wege grün.', 'Fehlpass': 'Wische genau in die Richtung deines Mitspielers.',
    'Abgegrätscht': 'Schieß früher, der Verteidiger holt dich sonst ein.', 'Zu langsam': 'Oben läuft ein Balken ab. Sei fertig, bevor er leer ist.', 'Andere Reihenfolge': 'Tippe die Kreise so an, wie sie aufgeleuchtet sind: 1, 2, 3.',
    'Zu früh getippt': 'Warte, bis der Kreis grün wird und „Jetzt!“ erscheint.', 'Zu spät getippt': 'Tippe sofort, wenn der Kreis grün wird.', dribbel: 'Wische auf die Seite, von der der Gegner weggeht.',
    steuern: 'Der rote Kreis zeigt, wohin der Gegner grätscht. Lauf drum herum.', 'Torwart hat den Ball': 'Schieß, bevor du beim Torwart bist.'
  };
  function tipp(t) { if (!t) return; ui3.task.hidden = false; ui3.t.textContent = _t('Tipp'); ui3.s.textContent = _t(t); ui3.s.hidden = false; }
  function lose(text) { for (const k of [...us, ...opp]) { k.pep = k.stance = k.call = k.lean = 0; k.look = null; k.root.visible = true; } G.result = 'lost'; phase('after'); shout(_t(text), true); tipp(TIPP[text]); audio.tone(300, 170, 0.35, 0.08); buzz(130); for (const m of us) m.act = 'enttaeuscht'; }
  /* Torwand und Latte: Treffer, Abpraller oder vorbei */
  function endZiel(s, b) {
    const ok = good(s.r), h = G.hero, wand = G.free.ziel === 'wand'; phase('after'); buzz(ok ? [60, 40, 120] : 60);
    G.result = ok ? (wand ? 'in' : 'hit') : s.r === 'low' ? 'low' : 'miss'; shout(_t(ok ? (wand ? 'Treffer!' : 'Latte!') : { wall: 'Gegen die Wand', low: 'Ins Tor, zu tief', over: 'Drüber', wide: 'Vorbei', post: 'Pfosten' }[s.r]), true);
    if (ok) { addGoal(true); audio.cheer(0.22); B.hype.value = 0.9; B.mood.react('heim', 1.6); h.act = 'jubel'; h.actT = 0; h.face('cheer'); } else { audio.miss(); B.mood.react('knapp', 1.4); h.act = 'enttaeuscht'; }
    if (s.r === 'in' || s.r === 'low') { audio.net(); B.hitNet(s.x, s.y); G.free3 = V(s.x * 0.15, 0.4, -5); b.z = -0.1; }
    else if (s.r === 'wall') { audio.thud(0.6, 260); G.free3 = V(s.x * 0.4, 1.4, 5.5); b.z = 0.25; }
    else if (s.r === 'bar' || s.r === 'post') { audio.post(); G.free3 = V(s.x * 0.3, 3.2, 5.5); b.z = 0.25; }
    else G.free3 = V(s.x * 0.5, 0.8, -SHOT_V * 0.7);
  }
  function endShot() {
    const s = G.shot, b = B.ball.position, sg = Math.sign(s.x - (s.dv ? s.dv.kx : s.kx)) || 1; if (G.free && G.free.ziel) { endZiel(s, b); return; } G.result = s.r; G.goalGt = G.gt; phase('after');
    if (s.r === 'goal') {
      addGoal(true); shout(_t('TOR!')); audio.goal(); buzz([60, 40, 120]);
      B.hitNet(s.x, s.y); B.burst(); B.hype.value = 1.1; B.mood.react('heim'); G.free3 = V((s.x - G.hero.pos.x) * 0.5, 1.2, -5);
      G.hero.act = 'flieger'; G.hero.face('cheer'); us.forEach((m) => { if (m !== G.hero) { m.act = 'lauf'; m.face('cheer'); } }); opp.forEach((o) => { o.act = 'enttaeuscht'; });
    } else {
      shout(_t({ save: 'Gehalten', block: G.fp ? 'Geblockt' : 'In die Mauer', over: 'Drüber', wide: 'Vorbei', post: 'Pfosten', bar: 'Latte' }[s.r]), true); buzz(130);
      if (s.r === 'block') { audio.thud(0.5, 300); G.free3 = V((s.x - b.x) * 0.3, 2.2, 5); }
      else if (s.r === 'save') { audio.save(); G.free3 = V(sg * 3.5, 2.6, 5); B.hype.value = 0.6; }
      else if (s.r === 'post' || s.r === 'bar') { audio.post(); G.free3 = s.r === 'bar' ? V(0, 4, 6) : V(-Math.sign(s.x) * 3, 1, 6); B.hype.value = 0.7; }
      else G.free3 = V((s.x - G.hero.pos.x) * 1.2, 1, -SHOT_V * 0.8);
      if (['post', 'bar', 'over', 'wide'].includes(s.r)) B.mood.react('knapp', 1.6);
      audio.miss(); us.forEach((m) => { m.act = 'enttaeuscht'; });
    }
    if (s.r !== 'block') b.z = Math.min(b.z, 0.2);
  }

  /* ---------- Ein Schritt; dt ist Spielzeit, rt echte Zeit ---------- */
  const STEP = { spiel, rival: stand, ende: stand, halbzeit: stand, scan, pass, fly, run, shot, after, takt, dribbel, frei, merken, laufen, flanke, kontra, slalom, trick };
  function step(rt) {
    if (G.phase === 'aus' || !B) return;
    if (G.freeze > 0) { G.freeze -= rt; camera(rt * 0.2); return; } /* kurzer Stillstand beim Treffer */
    const want = G.slow ? SLOW : lehrTempo(); G.ts += (want - G.ts) * (1 - Math.exp(-rt * 14)); const dt = rt * G.ts, p = G.phase;
    if (G.slow) { G.charge -= rt / ((can('konzentration') ? 4 : SLOW_SEC) * (S.settings.stick ? 1 : PW.konzentration)); G.beat -= rt; if (G.beat <= 0) { G.beat = 0.62; audio.thud(0.5, 95); setTimeout(() => { if (G.slow) audio.thud(0.32, 80); }, 170); } if (G.charge <= 0) { G.charge = 0; setSlow(false); } }
    G.t += dt; G.gt += dt; G.clock += dt; B.time.value += rt; B.mood.step(rt);
    B.hype.value += ((p === 'run' ? 0.4 : 0.22) * clamp(1 + (G.home - G.away) * 0.45, 0.3, 1.9) - B.hype.value) * (1 - Math.exp(-rt * 0.35));
    if (G.shoutT > 0) { G.shoutT -= rt; if (G.shoutT <= 0) ui3.shout.hidden = true; }
    if (p === 'replay') { replay(rt); return; }
    STEP[p](dt, rt); if (G.phase === 'aus') return;
    for (const k of everyone()) k.animate(dt);
    B.stepNet(dt); B.stepConf(dt); B.stepDust(dt); B.stepTrail(p === 'fly' || p === 'shot' || p === 'flanke' || (p === 'spiel' && !!G.fp && !!G.fp.ball) || (p === 'kontra' && G.own && G.own.ft >= 0), p === 'fly' || p === 'flanke');
    if (p === 'spiel' && G.rec.length > 300) G.rec.splice(0, 120); /* nur die letzten Sekunden für die Wiederholung */
    if (['spiel', 'run', 'frei', 'shot', 'after'].includes(p) && !'TQ'.includes(G.kind) && G.rec.length < 1200) G.rec.push({ gt: G.gt, b: B.ball.position.toArray(), k: everyone().map((k) => k.snap()) });
    camera(rt); slowUi();
  }
  function stand(dt) { for (const k of everyone()) k.speed = 0; if (G.phase === 'ende') { if (ahead()) B.hype.value = Math.max(B.hype.value, 0.6); if (G.t > 2.6) done(); } }
  /* Alle ohne besondere Aufgabe beim Angriff: Gegner halten ihre Linie, Mitspieler bieten sich an */
  function shape(dt, jog) {
    for (let k = 0; k < 3; k++) { const q = defAt(k, 0), o = opp[k]; o.runTo(q.x, q.z, 9, dt, Math.atan2(us[3].pos.x - o.pos.x, us[3].pos.z - o.pos.z)); o.stance = 1; o.pep = 1.6; }
    for (let i = 0; i < 3; i++) { const m = us[i], w = Math.sin(G.clock * 1.7 + i * 2.1); m.pep = 2.4; m.call += ((w > 0.35 ? 1 : 0) - m.call) * (1 - Math.exp(-dt * 9)); m.runTo(m.pos.x, m.pos.z - 1, jog, dt, Math.atan2(us[3].pos.x - m.pos.x, us[3].pos.z - m.pos.z)); }
    keeper.runTo(keeperX(0) * 0.6, 0.9, 3, dt, 0);
  }
  function dribble(h, dt, side) {
    const b = B.ball.position, f = 0.62 + 0.14 * Math.sin(h.phase) * clamp(h.speed / 3, 0, 1), sd = side || 0, tx = h.pos.x + Math.sin(h.yaw) * f - Math.cos(h.yaw) * sd, tz = h.pos.z + Math.cos(h.yaw) * f + Math.sin(h.yaw) * sd, k = 1 - Math.exp(-dt * 14), ox = b.x, oz = b.z;
    b.x += (tx - b.x) * k; b.z += (tz - b.z) * k; b.y += (BALL_R - b.y) * k; const st = Math.floor(h.phase / Math.PI); if (st !== G.tap && h.speed > 2) { G.tap = st; if (st % 2) audio.kick(0.08); } spin(b.x - ox, b.z - oz);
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
    if (opts.calm && s < 0.92 && G.seen.every(Boolean)) G.t = T * 0.92;
    if (s >= 1) { h.look = null; audio.kick(0.2); anchor(); tagsOff(); count(G.seen[G.freeMate]); phase('pass'); }
  }
  const camYaw = () => { const d = B.camera.getWorldDirection(new THREE.Vector3()); return Math.atan2(d.x, -d.z); };
  const nums = [0, 1, 2, 3, 4].map(() => { const t = el('div', 'm-num'); t.hidden = true; $('#m-tags').append(t); return t; });
  const tags = [0, 1, 2].map(() => { const t = el('div', 'm-tag'); t.hidden = true; $('#m-tags').append(t); return t; });
  function tagsOff() { tags.forEach((t) => { t.hidden = true; }); }
  function tag(i, on) {
    const t = tags[i], m = us[i]; if (!on) { t.hidden = true; return; }
    const free = i === G.freeMate, p = B.toScreen(m.pos.x, 2.25, m.pos.z), k = free ? 1 : 2; if (t._k !== k) { t._k = k; t.textContent = _t(free ? 'Frei' : 'Gedeckt'); t.className = 'm-tag ' + (free ? 'free' : 'marked'); }
    t.hidden = !p.front; const half = t.offsetWidth / 2 + 6, x = clamp(p.x, half, box.clientWidth - half); /* Schild bleibt im Bild */ t.style.transform = `translate(${x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`;
  }
  function pass(dt) {
    const T = lv.press, h = us[3], o = opp[3], jog = opts.calm && h.pos.z < 24.5 ? 0 : 0.55; /* im Übungsmatch wartet das Spiel auf deinen Pass */ h.runTo(h.pos.x, h.pos.z - 1, jog, dt, Math.PI); anchor(); shape(dt, jog); h.pep = 2.6; dribble(h, dt, 0.42); bar(1 - G.t / T);
    const left = Math.max(0.05, T - G.t), d = Math.hypot(h.pos.x - o.pos.x, h.pos.z - o.pos.z); o.runTo(h.pos.x + G.side * 0.5, h.pos.z - 0.35, Math.max(0, d - 0.55) / left, dt);
    const hint = G.learn || (can('denken') && G.t < 1.3), c = (i) => (blocker(G.lead[i]) ? '#ff4d5e' : '#4fe08a');
    for (let i = 0; i < 3; i++) { const sel = G.drag && G.drag.sel === i; if (G.slow || hint) { B.lane(i, h.pos, G.lead[i], c(i), sel ? 1 : 0.6); tag(i, true); } else { B.lane(i, sel ? h.pos : null, G.lead[i], '#ffffff', 0.9); tag(i, false); } }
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
  function startRun3(chase) { us.forEach((m) => { m.ring.visible = m === G.hero; }); G.runZ = G.hero.pos.z; G.chase = chase; for (const k of [...us, ...opp]) { k.pep = k.stance = k.call = k.lean = 0; k.look = null; k.root.visible = true; } B.puff(B.ball.position.x, B.ball.position.z, 5); audio.kick(0.3); if (S.settings.stick) freeFinish(chase); else phase('run'); }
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
    const out = G.rush && s > 0.3 && G.kind !== 'E'; if (out) G.kz = Math.min(h.pos.z * 0.36, G.kz + dt * 2.6); keeper.runTo(keeperX(0) * (out ? 0.7 : 1), G.kz, 6, dt, 0);
    if (!ui3.chip.hidden) ui3.chip.classList.toggle('ready', G.kz > 1.6);
    const d = G.drag; if (d && d.aim) { const a = aimPoint(d); d.x = a.x; d.y = a.y; B.cross.visible = true; B.cross.position.set(a.x, a.y, 0.12); B.cross.material.color.set(!G.slow ? '#ffffff' : judge(a.x, a.y, bow(d)) === 'goal' ? '#4fe08a' : '#ff4d5e'); } else freeAim(dt);
    if (s >= 1) { G.free3 = V(sd * -3.5, 1.2, 2.5); G.chase.shoot(); audio.kick(0.6); count(false); lose('Abgegrätscht'); }
  }
  /* Zielpunkt aus dem Fingerweg, mit leichtem Zittern, das mit der Zeit wächst */
  function aimPoint(d) {
    let p = B.onPlane(d.ax, d.ay, 'z', 0); if (!p) p = V(0, 1, 0);
    return sway(p);
  }
  function sway(p) {
    const j = (0.05 + 0.13 * clamp(G.t / lv.shot, 0, 1)) * (G.slow ? 0.25 : 1), t = B.time.value + G.jx;
    if (G.free && G.free.ziel) { const k = (G.slow ? 0.6 : 1) * (G.free.ziel === 'latte' ? 0.42 : 0.5); return { x: clamp(p.x + Math.sin(t * 2.1) * k, -7, 7), y: clamp(p.y + Math.cos(t * 2.7) * k * 0.8, BALL_R, 6) }; } /* Zielen mit Schwung: im richtigen Moment loslassen */
    return { x: clamp(p.x + Math.sin(t * 5.3) * j, -7, 7), y: clamp(p.y + Math.cos(t * 6.7) * j, BALL_R, 6) };
  }
  function shot(dt) {
    const s = G.shot, b = B.ball.position, h = G.hero, F = G.free; s.t += dt;
    if (G.fp) { h.speed *= Math.exp(-dt * 6); for (const k of [...us, ...opp]) if (k !== h) k.speed *= Math.exp(-dt * 5); }
    else if (!F) { runners(dt); h.speed *= Math.exp(-dt * 6); G.chase.runTo(G.chase.pos.x, h.pos.z + 0.9, 4, dt, Math.PI); }
    else { /* Anlauf, Mauer springt */
      if (s.t < 0) { h.runTo(b.x - 0.25, b.z + 0.42, 2, dt, Math.atan2(b.x - h.pos.x, b.z - h.pos.z)); if (s.t > -LAG && !s.k) { s.k = true; h.shoot(); } } else h.speed *= Math.exp(-dt * 6);
      if (F.wall) for (let k = 0; k < 3; k++) { const o = opp[k]; if (s.t > 0.05 && s.t < 0.75) { o.lift = Math.max(0, Math.sin((s.t - 0.05) / 0.7 * Math.PI)) * 0.42; o.call = 0; } }
    }
    if (s.t < 0) { if (!F) dribble(h, dt); keeper.runTo(s.dv ? s.dv.kx : s.kx, s.chip ? G.kz : lineZ(), s.dv ? 1 : 6, dt, 0); if (s.dv) keeper.lean = lerp(keeper.lean, Math.sign(s.dv.x - s.dv.kx) * 0.8, 1 - Math.exp(-dt * 5)); return; }
    if (!s.go) { s.go = true; s.b = b.clone(); G.freeze = 0.055; B.puff(b.x, b.z, 8); audio.kick(1); audio.crowdSwell(0.6, 1.4); }
    const T = s.r === 'save' ? s.T * 0.93 : s.T, u = Math.min(s.ub || 1, s.t / T);
    pathAt(s.b, s.x, s.y, s.c, s.h, u, b); if (s.r === 'save') b.z = lerp(s.b.z, s.dv ? 0.35 : 0.75, u); B.ball.rotation.x -= dt * 26; B.ball.rotation.y += dt * (8 + Math.abs(s.c) * 14);
    if (s.chip) { keeper.runTo(s.kx, s.r === 'goal' ? G.kz : 0.9, 3, dt, 0); if (s.t > 0.3) { keeper.act = 'jubel'; keeper.actT = 0.24; keeper.lift = 0.35 * Math.max(0, Math.sin((s.t - 0.3) * 4)); } }
    else if (s.r !== 'block' && !(F && F.ziel)) dive(keeper, s.dv || s, s.t, REACT + (F && F.wall ? 0.2 : 0), s.T - REACT - (F && F.wall ? 0.2 : 0), (s.dv || s).reach);
    if (u >= (s.ub || 1)) endShot();
  }
  /* Hechtsprung: k springt ab react Sekunden innerhalb von dur zum Punkt s.x, s.y */
  /* Parade in vier Teilen: in die Knie, seitlich abdrücken, fliegen, auf der Seite landen und ausrutschen.
     Gerechnet wird die Bahn der Hüfte; der Körper dreht sich um sie, nicht um die Füße. */
  function dive(k, s, t, react, dur, reach) {
    const dx = s.x - s.kx, sg = Math.sign(dx) || 1, d = Math.min(Math.abs(dx), reach), near = Math.abs(dx) < 0.75, hi = clamp(s.y, 0.3, 2.0), D = Math.max(0.16, dur), HAND = 1.1;
    if (t <= 0) return; if (k.act !== 'hecht') { k.act = 'hecht'; k.actT = 0; k.speed = 0; } k.lean *= 0.8;
    const load = smooth(0, Math.max(0.05, react), t), p = clamp((t - react) / D, 0, 1), after = Math.max(0, t - react - D), hb = 0.8 + k.cur.y;
    k.jump = { sg, near, load: load * (1 - smooth(0, 0.35, p)), fly: smooth(0, 0.4, p), land: smooth(0.12, 0.5, after), low: 1 - (hi - 0.3) / 1.7 };
    if (near) { /* Ball kommt auf den Körper: Schritt zur Seite, je nach Höhe abtauchen oder hochspringen */
      const up = smooth(1.35, 2, hi); k.pos.x = s.kx + sg * d * 0.8 * smooth(0, 1, p); k.roll = -sg * 0.12 * k.jump.fly * (1 - k.jump.land); k.lift = up * 0.3 * Math.sin(Math.PI * clamp((t - react) / (D * 1.7), 0, 1)); return;
    }
    const full = Math.min(lerp(0.92, 1.5, k.jump.low), Math.asin(Math.min(1, (d + 0.2) / HAND))), goalY = clamp(hi - HAND * Math.cos(full), 0.34, 1.35), goalX = Math.max(0, d - Math.sin(full) * HAND);
    /* Drehung kommt erst mit dem Abdruck, die Füße lösen sich zuletzt */
    const turn = full * Math.pow(smooth(-0.1, 1.05, p), 1.15), fall = Math.max(0, goalY - 0.27), tf = Math.sqrt(2 * fall / 9.8) + 0.02, down = clamp(after / tf, 0, 1), slide = 0.42 * (1 - Math.exp(-after * 4.5)) * (d > 1.2 ? 1 : 0.4);
    const bump = after > tf ? 0.07 * Math.abs(Math.sin((after - tf) * 13)) * Math.exp(-(after - tf) * 8) : 0;
    const hx = goalX * Math.pow(p, 1.25) + slide, hy = p < 1 ? lerp(0.62, goalY, p) + 0.34 * p * (1 - p) * (1 - 0.6 * k.jump.low) : goalY - fall * down * down + bump, a = lerp(turn, 1.46, smooth(0, tf + 0.08, after));
    k.roll = -sg * a; k.pos.x = s.kx + sg * (hx - Math.sin(a) * hb); k.lift = Math.max(0, hy - Math.cos(a) * hb);
    if (after > tf && !s.dust) { s.dust = true; B.puff(s.kx + sg * (hx + 0.3), k.pos.z, 10); }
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
    if (!last) { const r = Math.max(0.42, lerp(1.25, 0.42, G.hopT / T)), hot = G.tapped == null && Math.abs(late) <= lv.tol; /* grün heißt: Tippen zählt */ B.spot(0, f.x, f.z, 0.42, '#ffffff', 0.9); B.spot(1, f.x, f.z, r, hot ? '#4fe08a' : '#ffd23f', 1); jetzt(hot ? to : null); } else { B.clearSpots(); jetzt(null); }
    if (last && s >= 1) { B.clearSpots(); count(true); G.hero = own; if (G.perfect >= 3) { charge(0.35); startTrick(); } else startRun3(opp[1]); return; }
    if (!last && G.tapped != null) {
      const e = G.tapped; if (late < 0 && Math.abs(e) <= lv.tol) return; /* leicht zu früh getippt: Ball noch ankommen lassen */
      G.tapped = null; if (Math.abs(e) > lv.tol) { missBeat(to); return; }
      const top = Math.abs(e) < lv.tol * 0.45; count(true); if (top) { G.perfect++; charge(can('timing') ? 0.24 : 0.12); } audio.kick(top ? 1 : 0.5); audio.tone(top ? 880 : 620, top ? 1100 : 660, 0.1, 0.07); buzz(top ? 25 : 12); pop(to, top ? 'Perfekt' : 'Gut', top);
      if (late > 0.08) to.kick = 0.1; next(to);
    } else if (!last && late > lv.tol) missBeat(to);
  }
  /* Drei perfekte Pässe im Doppelpass: dein Trick aus der Kabine, dann geht es zum Abschluss */
  function startTrick() {
    const T = opts.me ? opts.me.trick : figureOf(null).trick, own = us[OWN]; G.trk = { kind: T.kind, dur: TRICK_TIME[T.kind] || 1.2 }; G.tricks++; tagsOff(); for (const m of us) { m.pep = 0; m.look = null; } own.act = 'trick'; own.actT = 0; own.trick = G.trk; own.face('cheer');
    phase('trick'); shout(_t(T.name) + '!', true); ui3.shout.classList.add('hoch'); audio.tone(660, 1320, 0.3, 0.09); audio.crowdSwell(0.7, 1.8); buzz([20, 30, 20]); B.hype.value = 1;
  }
  function trick(dt) {
    const K = G.trk, own = us[OWN], s = clamp(G.t / K.dur, 0, 1), b = B.ball.position; own.runTo(own.pos.x * 0.98, 6, 1.1, dt, Math.PI); for (const o of opp) o.speed *= Math.exp(-dt * 5); [us[0], us[1], us[2]].forEach((m) => m.runTo(m.pos.x, 8, 1.6, dt, Math.PI)); keeper.runTo(0, 0.9, 2, dt, 0); for (const k of [...us, ...opp]) if (k !== own) k.root.visible = k.pos.distanceTo(B.camera.position) > 5 && k.pos.z < own.pos.z + 1; /* freie Sicht auf den Trick */
    const [front, up] = trickBall(K.kind, s), y = own.yawT; b.set(own.pos.x + Math.sin(y) * front, Math.max(BALL_R, up), own.pos.z + Math.cos(y) * front); B.ball.rotation.x -= dt * 11;
    if (s >= 1) { own.act = 'lauf'; own.yaw = own.yawT; own.trick = null; own.face('focus'); ui3.shout.hidden = true; startRun3(opp[1]); }
  }
  function taktTap() { if (G.paused || G.info) return; if (G.hop > 0 && G.hop < G.hops && G.tapped == null) { const t = G.hopT - lv.beat; if (t > -0.5 * lv.beat) G.tapped = t; } }
  function jetzt(k) { const t = tags[0]; if (!k) { t.hidden = true; return; } const p = B.toScreen(k.pos.x, 2.3, k.pos.z); if (t._k !== 9) { t._k = 9; t.textContent = _t('Jetzt!'); t.className = 'm-tag free'; } t.hidden = false; t.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`; }
  function missBeat(k) {
    const spaet = G.tapped === null && G.hopT > lv.beat; jetzt(null);
    if (!G.again) { /* erster Irrtum: der Doppelpass beginnt noch einmal */
      count(false); audio.tone(300, 220, 0.2, 0.08); buzz(60); clear(); SETUP.D(); G.again = true; G.snap = true; shout(_t(spaet ? 'Zu spät! Tippe bei Grün' : 'Zu früh! Warte auf Grün'), true); return;
    }
    B.clearSpots(); count(false); G.free3 = V(-Math.sign(k.pos.x) * 2.5, 0.8, -4); lose(spaet ? 'Zu spät getippt' : 'Zu früh getippt');
  }
  function pop(k, text, top) { /* kurzer Hinweis über der Figur */ const t = tags[2], p = B.toScreen(k.pos.x, 2.3, k.pos.z); t._k = 0; t.textContent = _t(text); t.className = 'm-tag ' + (top ? 'gold' : 'free'); t.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => { if (!t._k) t.hidden = true; }, 420); }

  /* ---------- Dribbling: Gewicht des Gegners lesen, auf der freien Seite vorbei ---------- */
  function dribbel(dt) {
    const D = G.drib, own = me(), v = opts.calm ? 3.5 : 4.7, b = B.ball.position; D.t += dt;
    D.x = clamp(D.x, -3.2, 3.2); own.pep = 5; own.runTo(D.x, own.pos.z - 1, 100, 0, Math.PI); const side = clamp(D.x - own.pos.x, -6.6 * dt, 6.6 * dt); own.pos.x += side; own.pos.z -= v * dt; own.speed = v; own.lean = lerp(own.lean, -Math.sign(D.x - own.pos.x) * (Math.abs(D.x - own.pos.x) > 0.15 ? 1 : 0), 1 - Math.exp(-dt * 14));
    if (D.t > 0.7) D.x *= Math.exp(-dt * 0.9); dribble(own, dt, Math.abs(own.lean) > 0.3 ? own.lean * -0.35 : 0.25);
    D.foes.forEach((f, k) => {
      const o = opp[k], d = own.pos.z - o.pos.z; if (d < -6) { o.root.visible = false; return; }
      if (f.st === 0) { o.stance = 1; o.pep = 2.4; o.runTo(own.pos.x * 0.9, o.pos.z + (d < 9 ? 1 : 0), d < 9 ? 1.6 : 1.2, dt, 0); if (k === D.next && d < lv.gap + (f.fake ? 1.1 : 0)) { f.st = 1; f.t = 0; f.now = f.fake ? -f.side : f.side; audio.tone(240, 200, 0.07, 0.05); } }
      else if (f.st === 1) { /* verlagert: Schritt und Neigung zu seiner Seite */
        f.t += dt; if (f.fake && f.t > 0.24) { f.fake = false; f.now = f.side; } o.stance = 1; o.lean = lerp(o.lean, f.now, 1 - Math.exp(-dt * 16)); o.pos.x += f.now * dt * (f.t < 0.5 ? 1.7 : 0.4); o.pos.z += dt * 0.8; o.speed = 1.5;
        if (G.slow) B.spot(0, o.pos.x - f.now * 1.5, o.pos.z, 0.6, '#4fe08a', 1);
        if (d < 1.5 && o.lunge < 0 && !f.hit) { f.hit = true; o.reach(o.pos.x + f.now, o.pos.z); B.puff(o.pos.x, o.pos.z, 5); }
        if (d < 0.5) { const ok = Math.abs(own.pos.x - o.pos.x) > 0.95 && Math.sign(own.pos.x - o.pos.x) !== f.now; count(ok); f.st = 2; B.clearSpots(); D.next++; if (!ok) { G.free3 = V(f.now * 3, 1.3, -2); audio.kick(0.6); lose('Ball weg'); tipp(TIPP.dribbel); return; } charge(0.2); audio.tone(620 + k * 140, 780 + k * 140, 0.14, 0.09); audio.crowdSwell(0.5, 0.9); buzz(20); pop(own, k ? 'Vorbei!' : 'Stark!', true); }
      } else { o.lean = 0; o.stance = 0; if (o.lunge < 0) o.speed = 0; }
    });
    if (G.phase !== 'dribbel') return; us[0].runTo(-6.5, 12, 3.6, dt); us[1].runTo(6.8, 12, 3.4, dt); us[2].runTo(-5, 10, 1.5, dt); keeper.runTo(clamp(own.pos.x * 0.3, -0.8, 0.8), 0.9, 3, dt, 0);
    if (D.next >= D.n && own.pos.z < 13.6) { G.hero = own; own.lean = 0; for (const o of opp) o.lean = 0; opp[3].place(own.pos.x > 0 ? 2.6 : -2.6, own.pos.z + 4.4, Math.PI); startRun3(opp[3]); }
  }
  function doDodge(dir) { const D = G.drib; if (!D || D.t < 0.3) return; D.t = 0; D.x = clamp(me().pos.x, -1.4, 1.4) + dir * 1.75; audio.tone(180, 260, 0.08, 0.06); B.puff(me().pos.x, me().pos.z, 4); buzz(10); }

  /* ---------- Slalom (Highlight): mit dem Finger durch die Stangentore lenken ---------- */
  function slalom(dt) {
    const L = G.slal, own = me(), b = B.ball.position, n = L.list.length; L.slow = Math.max(0, L.slow - dt); const v = (4.1 + L.next * 0.13) * (L.slow > 0 ? 0.45 : 1);
    L.x = clamp(L.x + clamp(G.key + padState()[0], -1, 1) * dt * 6.4, -3.6, 3.6); const side = clamp((L.x - own.pos.x) * 9, -6.4, 6.4) * dt; own.pep = 5; own.runTo(own.pos.x, own.pos.z - 1, 100, 0, Math.PI); own.pos.x += side; own.pos.z -= v * dt; own.speed = v; own.lean = lerp(own.lean, clamp(-side / dt / 5, -1, 1), 1 - Math.exp(-dt * 12)); dribble(own, dt, 0); b.x = lerp(b.x, own.pos.x, 1 - Math.exp(-dt * 20));
    const g = L.list[L.next];
    if (g && b.z <= g.z) {
      const d = Math.abs(b.x - g.x), h = g.w / 2, ok = d < h - 0.06, stange = !ok && d < h + 0.26; count(ok); g.st = ok ? 1 : 2; L.next++; B.gates(L.list, L.next); ui3.min.textContent = L.next + '/' + n;
      if (ok) { addGoal(true); audio.tone(620 + L.next * 40, 780 + L.next * 40, 0.12, 0.09); buzz(12); pop(own, 'Tor!', true); } else if (stange) { L.slow = 0.7; audio.thud(0.35, 900); buzz(40); pop(own, 'Stange!'); } else { audio.tone(260, 180, 0.15, 0.06); pop(own, 'Tor verpasst'); }
    }
    if (L.next >= n && b.z < L.list[n - 1].z - 3) { own.lean = 0; own.pep = 0; G.result = G.hlN >= opts.hl.thr[0] ? 'hit' : 'miss'; phase('after'); own.act = G.result === 'hit' ? 'jubel' : 'enttaeuscht'; own.actT = 0; if (G.result === 'hit') audio.cheer(0.22); }
  }

  /* ---------- Freistoß und Elfmeter ---------- */
  function frei(dt, rt) {
    const F = G.free, d = G.drag, h = G.hero; for (const k of [...us, ...opp]) k.speed = 0; h.pep = 0; bar(1 - G.t / F.time); if (F.pen) { const l = penLean(0); keeper.runTo(penStand(l), LINE, 1.2, dt, 0); keeper.lean = l; } else keeper.runTo(keeperX(0), 0.9, 4, dt, 0); if (F.wall) for (let k = 0; k < 3; k++) opp[k].face('focus');
    if (d && d.aim) {
      const a = aimPoint(d), c = F.wall || can('augehand') ? bow(d) : 0; d.x = a.x; d.y = a.y; B.cross.visible = true; B.cross.position.set(a.x, a.y, 0.12); const col = !G.slow ? '#ffffff' : good(judge(a.x, a.y, c)) ? '#4fe08a' : '#ff4d5e'; B.cross.material.color.set(col);
      const from = B.ball.position; B.arc((u, v) => pathAt(from, a.x, a.y, c, F.h, u, v), F.pen ? 8 : G.slow ? 22 : 13, col);
    } else if (S.settings.stick) freeCursor(rt); else { B.cross.visible = false; B.arc(null); }
    if (G.t > F.time) { count(false); B.arc(null); lose('Zu langsam'); G.free3 = V(0, 0.5, 1); }
  }
  /* Bogen der Wischbewegung: größte Abweichung von der geraden Linie, in Meter Kurve */
  function bow(d) { return clamp((d.bow || 0) / Math.max(120, B.w * 0.32) * 3.4, -2.6, 2.6); }

  /* ---------- Ecke: Laufweg merken und nachlaufen ---------- */
  function crowdBox(dt) {
    const h = us[OWN]; opp[3].runTo(clamp(h.pos.x * 0.6, -3, 3), 4.6, 1.6, dt, 0); [0, 1, 2].forEach((k) => { const o = opp[k]; o.runTo([-2.8, 0.7, 2.9][k] + Math.sin(G.clock * 1.6 + k * 2) * 0.5, [7.4, 8.2, 7.6][k], 1.4, dt, Math.atan2(h.pos.x - o.pos.x, h.pos.z - o.pos.z)); });
    keeper.runTo(Math.sin(G.clock) * 0.5, 0.9, 2, dt, 0); for (const m of [us[0], us[1], us[2]]) m.speed = 0;
  }
  /* Zahl im Kreis: beim Zeigen und nach jedem richtigen Tippen */
  function num(i, n) { nums.forEach((e, k) => { if (k !== i) { e.hidden = true; return; } const p = B.toScreen(SPOTS[i][0], 0, SPOTS[i][1]); e.textContent = n; e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%)`; e.hidden = false; }); }
  function merken(dt) {
    const per = 0.72 * PW.gedaechtnis, t = G.t - 0.9, n = Math.floor(t / per), on = t >= 0 && n < G.path.length && t % per < per * 0.72; crowdBox(dt); me().runTo(0, 14.5, G.again ? 9 : 0, dt, Math.PI);
    SPOTS.forEach(([x, z], i) => { const lit = on && G.path[n] === i; B.spot(i, x, z, lit ? 0.95 : 0.68, lit ? '#ffd23f' : '#ffffff', lit ? 1 : 0.55); });
    num(on ? G.path[n] : -1, n + 1);
    if (t >= 0 && n !== G.noted && n < G.path.length) { G.noted = n; audio.tone(440 + G.path[n] * 110, 440 + G.path[n] * 110, 0.22, 0.1); }
    if (t > G.path.length * per + 0.15) { G.noted = null; G.target = G.auto = null; phase('laufen'); }
  }
  function laufen(dt) {
    const st = S.settings.stick, T = opts.calm ? Infinity : (2.6 + G.path.length * (st ? 2.1 : 1.25)) * PW.gedaechtnis, h = me(); crowdBox(dt); bar(1 - G.t / T);
    if (st) { laufStick(dt); if (G.phase !== 'laufen') return; }
    const left = st ? (G.auto ? h.runTo(G.auto[0], G.auto[1], 8.5, dt) : 0) : G.target ? h.runTo(G.target[0], G.target[1], 8.5, dt) : 0; if (!G.target && !st) h.runTo(h.pos.x, h.pos.z, 0, dt, Math.PI);
    SPOTS.forEach(([x, z], i) => { const hit = G.step > 0 && G.path[G.step - 1] === i, tip = !G.step && (G.learn || G.again || can('gedaechtnis')) && G.path[0] === i; if (st && G.inS === i) { B.spot(i, x, z, 0.95 - G.inT * 0.8, '#ffd23f', 1); return; } B.spot(i, x, z, hit ? 0.85 : 0.68 + (tip ? 0.12 * Math.abs(Math.sin(G.t * 5)) : 0), hit ? '#4fe08a' : tip ? '#ffd23f' : '#ffffff', hit || tip ? 1 : 0.75); });
    num(G.step ? G.path[G.step - 1] : -1, G.step);
    if (G.step >= G.path.length && left < 0.2) {
      const p = SPOTS[G.path[G.path.length - 1]]; B.clearSpots(); charge(0.34); G.cross = { t: 0, T: 0.85, from: B.ball.position.clone(), to: { x: p[0], z: p[1] - 0.6 } }; us[2].shoot(); audio.kick(0.9); audio.crowdSwell(0.5, 1.4); phase('flanke'); return;
    }
    if (G.t > T && G.step < G.path.length) { B.clearSpots(); count(false); G.free3 = V(-9, 5, 6); lose('Zu langsam'); }
  }
  function tapSpot(x, y) {
    let n = 74, s = -1; SPOTS.forEach(([a, z], i) => { const p = B.toScreen(a, 0, z), w = Math.hypot(p.x - x, p.y - y); if (w < n) { n = w; s = i; } }); const k = G.step; hitSpot(s);
    if (G.step > k) G.auto = SPOTS[s]; /* mit Steuerknopf: angetippt läuft der Spieler von selbst hin */
  }
  function hitSpot(s) {
    if (s < 0 || G.step >= G.path.length || (G.step && s === G.path[G.step - 1])) return; /* Doppeltippen zählt nicht */
    if (s === G.path[G.step]) { G.step++; G.target = SPOTS[s]; ui3.t.textContent = _t(TASK.laufen[0], { n: Math.min(G.step + 1, G.path.length), m: G.path.length }); count(true); audio.tone(440 + s * 110, 440 + s * 110, 0.18, 0.1); buzz(12); } else if (!G.again) { /* erster Irrtum: die Reihenfolge wird noch einmal gezeigt */
      count(false); G.again = true; G.step = 0; G.noted = null; audio.tone(300, 220, 0.2, 0.08); buzz(60); phase('merken'); shout(_t('Fast! Schau nochmal hin'), true);
    } else { B.clearSpots(); count(false); lose('Andere Reihenfolge'); G.free3 = V(-9, 5, 6); }
  }
  function flanke(dt) {
    const c = G.cross, b = B.ball.position, h = me(); c.t += dt; crowdBox(dt); h.runTo(c.to.x, c.to.z + 0.6, 3, dt, Math.PI);
    const s = clamp((c.t - 0.1) / c.T, 0, 1); b.set(lerp(c.from.x, c.to.x, s), BALL_R + 4 * s * (1 - s) * 2.6, lerp(c.from.z, c.to.z, s)); B.ball.rotation.x += dt * 14;
    if (s >= 1) { G.hero = h; startRun3(opp[1]); }
  }

  /* ---------- Gegenangriff: du stehst im Tor ---------- */
  const WIND = 0.42;
  function kontra(dt) {
    const o = G.own, st = G.shooter, b = B.ball.position, own = me();
    if (o.pen) { for (const k of [...us, ...opp]) if (k !== own) k.speed = 0; } else { opp[0].runTo(-4, 11, 3.2, dt); opp[1].runTo(4.6, 12, 3.2, dt); opp[2].runTo(1, 18, 3, dt); us[0].runTo(st.pos.x - 1.7, st.pos.z + 0.8, 3.9, dt); us[1].runTo(st.pos.x + 2.1, st.pos.z + 1.3, 3.9, dt); us[2].runTo(0, st.pos.z + 5, 3.4, dt); }
    if (o.dive) { o.dive.t += dt; dive(own, o.dive, o.dive.t, 0.08, o.dive.dur, 2.9); } else if (!(o.ft >= 0)) { const s = padState()[0]; own.runTo(clamp(st.pos.x * 0.18, -0.5, 0.5) - s * 0.6, lineZ(), s ? 4 : 2, dt, 0); own.lean = lerp(own.lean, -s * 0.7, 1 - Math.exp(-dt * 9)); o.kx = own.pos.x; }
    if (o.ft >= 0) { /* Ball unterwegs */
      o.ft += dt; const u = Math.min(1, o.ft / o.fly); b.set(lerp(o.b.x, o.side * 2.35, u), lerp(o.b.y, o.y, u) + 4 * u * (1 - u) * 0.3, lerp(o.b.z, o.pen ? 0.35 : 0.75, u)); B.ball.rotation.x += dt * 24; st.speed *= Math.exp(-dt * 5);
      if (G.slow) B.spot(0, o.side * 2.35, o.pen ? 0.35 : 0.75, 0.6, '#4fe08a', 1);
      if (u >= 1) endKontra(); return;
    }
    if (o.wind >= 0) { /* Ausholen: Finte oder echter Schuss */
      o.wind += dt; st.runTo(o.pen ? 0.1 : st.pos.x, o.pen ? 11.7 : st.pos.z - 1, o.pen ? 4 : 1, dt, Math.atan2((o.fake ? -o.side : o.side) * 2.6 - st.pos.x, -st.pos.z)); if (!o.pen) dribble(st, dt);
      if (o.fake) { if (o.wind > 0.34) { o.wind = -1; o.next = G.t + 0.5; o.jink = -Math.sign(st.pos.x || 1) * 1.6; } }
      else if (o.wind >= WIND) { o.ft = 0; o.b = b.clone(); audio.kick(1); audio.crowdSwell(0.6, 1); }
      else if (o.wind > WIND - LAG && st.kick < 0) st.shoot();
      return;
    }
    if (o.pen) st.runTo(-0.4, 13.4, 2, dt, Math.PI); else { st.runTo(clamp((o.jink == null ? st.pos.x * 0.6 : o.jink) + Math.sin(G.t * 2.2) * 0.5, -3, 3), 10.4, st.pos.z > 13 ? 5.4 : 2.4, dt, Math.PI); dribble(st, dt); }
    if (G.t > o.next && st.pos.z < 14.5) { o.wind = 0; o.fake = o.feints > 0; if (o.fake) { o.feints--; st.shoot(); st.kick = 0.02; } else { o.t0 = performance.now(); } audio.tone(300, 260, 0.08, 0.05); }
  }
  /* Wischen im Tor: Bildschirm rechts ist hier links vom Tor aus gesehen, darum das Minus */
  function doDive(dx, dy) {
    const o = G.own; if (!o || o.dive || Math.abs(dx) < 10) return; const side = dx > 0 ? -1 : 1, real = o.ft >= 0 || (o.wind >= 0 && !o.fake), y = real && side === o.side ? o.y : dy < -Math.abs(dx) * 0.5 ? 1.6 : 0.5;
    o.dive = { x: side * 2.35, y, kx: o.kx, t: 0, real, side, dur: clamp((o.ft >= 0 ? o.fly - o.ft : 0.42) - 0.08, 0.28, 0.55) }; /* Flugzeit passt zum Ball */ me().act = 'hecht'; buzz(15);
    if (!real) { o.side = -side; o.wind = 0; o.fake = false; o.feints = 0; } /* auf die Finte reingefallen: der Schuss geht in die andere Ecke */
  }
  function endKontra() {
    const o = G.own, b = B.ball.position, d = o.dive, ok = d && d.side === o.side && d.t >= 0.12; count(!!ok); G.shot = null; B.clearSpots(); setSlow(false);
    if (ok) {
      G.result = 'save'; G.saves++; if (opts.hl) { G.hlN++; score(); } charge(0.34); G.freeze = 0.07; phase('after'); shout(_t('Gehalten!'), true); audio.save(); audio.clap(); buzz([40, 40, 80]); G.free3 = V(o.side * 4, 2.4, 4.5); B.hype.value = 0.9; B.mood.react('heim', 1.6); opp.forEach((k) => { k.act = 'enttaeuscht'; }); us.forEach((m) => { if (m !== me()) { m.act = 'jubel'; m.face('cheer'); } });
    } else {
      G.result = 'concede'; addGoal(false); phase('after'); shout(_t('Gegentor'), true); audio.conceded(); B.mood.react('gast'); buzz([120, 60, 120]); G.free3 = V(o.side * 0.6, 0.5, -4); G.shooter.act = 'flieger'; G.shooter.face('cheer'); us.forEach((m) => { if (m !== me()) m.act = 'enttaeuscht'; });
    }
    b.z = o.pen ? 0.25 : 0.4;
  }

  function after(dt) {
    const b = B.ball.position, h = G.hero, inGoal = ['goal', 'concede', 'in', 'low'].includes(G.result);
    if (G.shot && !G.shot.chip && G.shot.r !== 'block' && !(G.free && G.free.ziel)) { G.shot.t += dt; { const e = G.free && G.free.wall ? 0.2 : 0; dive(keeper, G.shot.dv || G.shot, G.shot.t, REACT + e, G.shot.T - REACT - e, (G.shot.dv || G.shot).reach); } }
    if (G.own) { const d = G.own.dive; if (d) { d.t += dt; dive(me(), d, d.t, 0.08, d.dur, 2.9); } }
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
      const kurz = G.so || opts.hl || opts.calm; if (G.t > (kurz ? 2.6 : 3.6)) { if (kurz) next(); else startReplay(); } return;
    }
    for (const k of [...us, ...opp]) k.speed *= Math.exp(-dt * 4);
    if (G.result === 'concede') h.runTo(h.pos.x + 2, h.pos.z + 6, 4, dt);
    if (G.lostTo) { G.lostTo.act = 'lauf'; G.lostTo.runTo(G.lostTo.pos.x, G.lostTo.pos.z + 5, 4, dt); }
    if (!G.shot && !G.own) keeper.runTo(keeper.pos.x, lineZ(), 0, dt, 0);
    if (G.t > 2) next();
  }

  /* ---------- Wiederholung ---------- */
  function startReplay() {
    const a = G.shot.gt - 0.9, z = G.goalGt + 0.95; G.rp = G.rec.filter((f) => f.gt >= a && f.gt <= z); if (G.rp.length < 8) { next(); return; }
    for (const o of opp) o.root.visible = true; G.rt = 0; G.ri = 0; G.rnet = false; ui3.shout.hidden = true; phase('replay'); G.cam = G.n % 2 ? 'side' : 'net'; B.ct = 0.01; B.stepConf(0.02); G.hero.ring.visible = false; B.mood.clear();
  }
  function replay(rt) {
    const R = G.rp, t0 = R[0].gt; G.rt += rt * 0.42; const now = t0 + G.rt; while (G.ri < R.length - 2 && R[G.ri + 1].gt <= now) G.ri++;
    const a = R[G.ri], b = R[G.ri + 1], f = clamp((now - a.gt) / Math.max(1e-4, b.gt - a.gt), 0, 1), bp = B.ball.position;
    everyone().forEach((k, i) => k.load(a.k[i], b.k[i], f)); const ox = bp.x, oz = bp.z; bp.set(lerp(a.b[0], b.b[0], f), lerp(a.b[1], b.b[1], f), lerp(a.b[2], b.b[2], f)); spin(bp.x - ox, bp.z - oz);
    if (!G.rnet && now >= G.goalGt) { G.rnet = true; B.hitNet(G.shot.x, G.shot.y); audio.net(); audio.crowdSwell(0.7, 1.6); B.hype.value = 1; B.mood.react('heim'); }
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
    else if (p === 'ende' || p === 'halbzeit') { const s = calm ? 0 : Math.sin(G.t * 0.4) * 0.3; cp.set(Math.sin(s) * 8.5, 1.8, 15.4 + Math.cos(s) * 8.5); cl.set(0, 1, 15.4); hf = 28; k = 50; }
    else if (p === 'scan') { const dx = Math.sin(G.look), dz = -Math.cos(G.look); cp.set(h.pos.x - dx * 3.3 - dz * 0.62, 2.5, h.pos.z - dz * 3.3 + dx * 0.62); cl.set(h.pos.x + dx * 9, 0.9, h.pos.z + dz * 9); hf = 30; k = 22; }
    else if (p === 'pass') { cp.set(us[3].pos.x * 0.6, 5.3, us[3].pos.z + 5.4); cl.set(0, 0.2, us[3].pos.z - 7); hf = 35; k = 5; }
    else if (p === 'spiel') { const z = Math.max(5.5, lerp(h.pos.z, b.z, 0.5)), x = lerp(h.pos.x, b.x, 0.5); cp.set(x * 0.86, 7.4, z + 7.2); cl.set(x * 0.72, 0, z - 4.6); hf = 40; k = 5; }
    else if (p === 'fly') { const q = G.pass, s = smooth(0, q.T, q.t), z = lerp(q.from.z + 6, q.to.z + 6.4, s); cp.set(q.to.x * 0.95 * s, lerp(5.3, 3.3, s), z); cl.set(q.to.x * lerp(0.4, 0.85, s), 0.7, z - 12.5); hf = 33; k = 6; }
    else if (p === 'takt') { const z = me().pos.z; cp.set(b.x * 0.12, 3.7, z + 5); cl.set(b.x * 0.12, 0.6, z - 4.2); hf = 40; k = 8; }
    else if (p === 'slalom') { const o = me(); cp.set(o.pos.x * 0.45, 4.3, o.pos.z + 5.4); cl.set(o.pos.x * 0.35, 0.3, o.pos.z - 5.4); hf = 37; k = 7; }
    else if (p === 'trick') { const o = me(); cp.set(o.pos.x + 2.9, 1.75, o.pos.z + 3.7); cl.set(o.pos.x, 1.25, o.pos.z - 0.2); hf = 33; k = 6; }
    else if (p === 'dribbel') { const o = me(); cp.set(o.pos.x * 0.7, 3.5, o.pos.z + 5); cl.set(o.pos.x * 0.55, 0.7, o.pos.z - 5.2); hf = 36; k = 7; }
    else if (p === 'frei' || (G.free && p === 'shot')) { const F = G.free, u = p === 'shot' ? clamp(G.shot.t / G.shot.T, 0, 1) : 0, n = Math.hypot(F.x, F.z), wide = B.w > B.h, back = wide ? 7.6 : 5.8; if (F.ziel) cp.set(-0.05, wide ? 3.1 : 3.9, F.z + back); else cp.set(F.x + F.x / n * (back - 0.2) - 0.3, lerp(wide ? 3.1 : 2.9, 2.3, u), F.z / n * (n + back) - u * F.z * 0.3); cl.set(F.x * 0.12, wide ? lerp(n * -0.05, 0, u) : B.w > B.h * 0.65 ? 0 : 0.6, 0); hf = F.pen ? 31 : 30; k = 6; }
    else if (p === 'merken' || p === 'laufen') { cp.set(0, 11.4, 19.6); cl.set(0, 0, 6.6); hf = 37; k = 4; }
    else if (p === 'flanke') { const z = me().pos.z; cp.set(me().pos.x * 1.2, 4, z + 6.6); cl.set(me().pos.x * 0.6, 0.9, 1); hf = 32; k = 5; }
    else if (p === 'run' || p === 'shot') { const n = Math.hypot(h.pos.x, h.pos.z), z = p === 'shot' ? lerp(h.pos.z, b.z, 0.25) : h.pos.z; cp.set(h.pos.x + h.pos.x / n * 4.4, 2.55, z + 4.6); cl.set(p === 'shot' ? G.shot.x * 0.35 : h.pos.x * 0.12, 1.0, 0); hf = 28; k = 5.5; }
    else if (G.own) { cp.set(0, 3.1, -6.3); cl.set(clamp(b.x * 0.2, -0.6, 0.6), 0.9, 7); hf = G.own.pen ? 38 : 42; k = 6; }
    else if (G.result === 'goal') { cp.set(h.pos.x * 0.8, 1.55, h.pos.z + 4.9); cl.set(h.pos.x, 1.25, h.pos.z); hf = 27; k = 3.2; }
    else { cp.copy(c.position); cl.set(clamp(b.x, -9, 9), 0.8, b.z); hf = 30; k = 2.5; }
    if (G.slow) hf *= 0.93;
    if (G.snap) { G.snap = false; k = 1e4; }
    const f = 1 - Math.exp(-rt * k); c.position.lerp(cp, f); curL.lerp(cl, f); c.lookAt(curL);
    if (p === 'after' && (G.result === 'goal' || G.result === 'concede') && G.t < 0.5 && !calm) { const a = (0.5 - G.t) * 0.06; c.rotateX(Math.sin(G.t * 70) * a); c.rotateY(Math.cos(G.t * 57) * a); }
    curF += (vfov(hf) - curF) * f; c.fov = curF; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const q = p === 'pass' ? { x: 0, z: us[3].pos.z - 6 } : p === 'run' || p === 'shot' ? { x: h.pos.x * 0.5, z: 7 } : p === 'scan' ? { x: h.pos.x + Math.sin(G.look) * 7, z: h.pos.z - 6 } : p === 'after' && G.result === 'goal' ? h.pos : p === 'takt' || p === 'dribbel' || p === 'slalom' || p === 'trick' ? { x: 0, z: me().pos.z - 4 } : p === 'frei' ? { x: G.free.x * 0.5, z: G.free.z - 7 } : p === 'merken' || p === 'laufen' ? { x: 0, z: 8 } : G.own ? { x: 0, z: 9 } : p === 'rival' || p === 'ende' || p === 'halbzeit' ? { x: 0, z: 14 } : { x: b.x, z: b.z };
    G.lx = G.lx == null || k > 100 ? q.x : lerp(G.lx, q.x, f); G.lz = G.lz == null || k > 100 ? q.z : lerp(G.lz, q.z, f); B.light(G.lx, G.lz);
  }
  function hideMarks() { if (!B) return; for (let i = 0; i < 3; i++) B.lane(i, null); B.cross.visible = false; B.arc(null); if (G.phase !== 'scan') tagsOff(); num(-1); }

  /* ---------- Eingabe ---------- */
  const at = (e) => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, isCv = (e) => B && e.target === B.renderer.domElement;
  box.addEventListener('pointerdown', (e) => {
    if (!isCv(e) || G.paused || G.info || G.drag) return; const p = at(e); e.preventDefault();
    if (G.phase === 'replay') { if (G.rt > 0.15) next(); return; }
    if (G.phase === 'takt') { taktTap(); return; }
    if (G.phase === 'laufen') { tapSpot(p.x, p.y); return; }
    if (!['scan', 'pass', 'run', 'kontra', 'dribbel', 'frei', 'slalom'].includes(G.phase) || (G.phase === 'kontra' && S.settings.stick)) return; /* mit Steuerknopf hechtet nur der Knopf */
    try { B.renderer.domElement.setPointerCapture(e.pointerId); } catch (x) { /* künstliche Zeiger */ }
    G.drag = { id: e.pointerId, x0: p.x, y0: p.y, lx: p.x, lt: performance.now(), sel: -1, raw: null, aim: false }; G.lookV = 0;
  });
  box.addEventListener('pointermove', (e) => {
    const d = G.drag; if (!d || d.id !== e.pointerId || G.paused || !B) return; const p = at(e), dx = p.x - d.x0, dy = p.y - d.y0, far = Math.hypot(dx, dy) > 14;
    if (G.phase === 'scan') { const now = performance.now(), m = (p.x - d.lx) / Math.min(B.w, 460) * 1.9, dts = Math.max(8, now - d.lt) / 1000; G.look = clamp(G.look - m, -0.95, 0.95); G.lookV = clamp(-m / dts, -4, 4) * 0.5; d.lx = p.x; d.lt = now; }
    else if (G.phase === 'slalom') { G.slal.x = clamp(G.slal.x + (p.x - d.lx) / Math.min(B.w, 460) * 7.5, -3.6, 3.6); d.lx = p.x; }
    else if (G.phase === 'pass') { d.sel = -1; d.raw = null; if (far) pick(d, dx, dy); }
    else if (G.phase === 'kontra') { if (Math.abs(dx) > 26) { G.drag = null; doDive(dx, dy); } }
    else if (G.phase === 'dribbel') { if (Math.abs(dx) > 24) { G.drag = null; doDodge(Math.sign(dx)); } }
    else if (G.phase === 'run' || G.phase === 'frei') { if (far) d.aim = true; (d.pts || (d.pts = [])).push([dx, dy]); if (d.pts.length > 160) d.pts.splice(1, 2); d.bow = bend(d.pts); if (d.aim) { const b = B.ball.position, o = B.toScreen(b.x, b.y, b.z); d.ax = o.x + dx * 1.5; d.ay = o.y + dy * 1.7; } }
  });
  function bend(p) { const [ex, ey] = p[p.length - 1], l = Math.hypot(ex, ey); if (l < 40) return 0; let m = 0; for (const [x, y] of p) { const w = (x * -ey + y * ex) / l; if (Math.abs(w) > Math.abs(m)) m = w; } return Math.abs(m) < 9 ? 0 : m - Math.sign(m) * 9; }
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
    } else if (G.phase === 'dribbel') { doDodge(tap ? Math.sign(p.x - B.w / 2) || 1 : Math.sign(dx) || 1);
    } else if (G.phase === 'kontra') { if (!tap) doDive(dx, dy); else doDive(p.x - B.w / 2, p.y - B.h * 0.62); }
    else if (G.phase === 'run' || G.phase === 'frei') {
      if (d.aim && d.x != null) { if (d.ay < B.toScreen(B.ball.position.x, 0, B.ball.position.z).y - 24) doShot(d.x, d.y, bow(d)); }
      else if (tap) { d.ax = p.x; d.ay = p.y; const a = aimPoint(d); if (Math.abs(a.x) < 5 && a.y < 4 && a.y > BALL_R) doShot(a.x, a.y); }
    }
  }
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up); box.addEventListener('contextmenu', (e) => e.preventDefault());
  ui3.chip.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!G.paused) doChip(); }); ui3.chip.addEventListener('click', (e) => { if (e.detail === 0 && !G.paused) doChip(); });
  const toggleSlow = () => { if (G.paused || G.info || !SLOWABLE.includes(G.phase) || G.charge <= 0.02) return; setSlow(!G.slow); slowUi(); };
  ui3.slow.addEventListener('pointerdown', (e) => { e.preventDefault(); toggleSlow(); });
  ui3.slow.addEventListener('click', (e) => { if (e.detail === 0) toggleSlow(); }); /* Tastatur */
  window.addEventListener('keydown', (e) => { if (G.phase === 'aus') return; if (e.key === 'ArrowLeft') G.key = -1; else if (e.key === 'ArrowRight') G.key = 1; if (G.key && G.phase === 'dribbel' && !G.info && !G.paused && !e.repeat) doDodge(G.key); else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (!e.repeat) toggleSlow(); } });
  window.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') G.key = 0; });

  /* ---------- Freier Angriff: Steuerknopf links, Pass und Schuss rechts ----------
     Dieselben Bedienteile steuern auch Dribbling, Ecke, Torwart, Freistoß, Elfmeter und die Highlights (padSet).
     Du läufst frei, Gegner, Mitspieler und Torwart reagieren auf dich. Ob ein Pass oder Schuss durchkommt,
     wird im Moment der Aktion ausgerechnet (cutter, freeJudge). Die Zeitlupe zeigt genau dieses Ergebnis. */
  const FIELD = { x: 13, z0: 1.6, z1: 33 }, RUN_V = 5.7, pad = { x: 0, y: 0, id: null, keys: {}, run: false }, HD = { hold: -1, ax: null, aim: null, c: 0 }; /* HD: gehaltener Schuss */
  const mates = () => us.filter((m) => m !== G.hero), away2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  /* solo: Dribbling, die Gegner stehen hintereinander und es gibt keinen Pass */
  function freeSetup(solo, les) {
    const own = us[OWN]; own.place(0, 29, Math.PI); [[-6.2, 23], [0.6, 20], [6.2, 23]].forEach(([x, z], i) => us[i].place(x, z, 0));
    const s = rnd() < 0.5 ? -1 : 1; [[-2.6 * s, 21.5], [3.4 * s, 18], [-1.5 * s, 13], [6 * s, 34]].forEach(([x, z], i) => opp[i].place(x, z, i === 3 ? Math.PI : 0)); oppGoal();
    if (!solo && opts.mix) { /* Startlage: Mitte, Flügel oder nach einer Parade der schnelle Gegenstoß gegen zwei Verteidiger */
      const w = rnd(), tief = lage() > 0 ? 2 : 0; G.stoss = G.last === 'save' && w < 0.7;
      if (G.stoss) { own.place(0, 31, Math.PI); [[-6.5, 25], [0.8, 23], [6.5, 25]].forEach(([x, z], i) => us[i].place(x, z, Math.PI)); [[-2.4 * s, 17], [2.8 * s, 12.5], [-5 * s, 35], [4 * s, 36.5]].forEach(([x, z], i) => opp[i].place(x, z, i > 1 ? Math.PI : 0)); }
      else if (w < 0.55) { own.place(9 * s, 26, Math.PI); [[-4.5 * s, 20], [1.5 * s, 18.5], [7.5 * s, 16.5]].sort((a, b) => a[0] - b[0]).forEach(([x, z], i) => us[i].place(x, z, 0)); [[6 * s, 19.5 - tief], [1 * s, 15 - tief], [-2.5 * s, 14.5 - tief], [2 * s, 31]].forEach(([x, z], i) => opp[i].place(x, z, i === 3 ? Math.PI : 0)); }
      else if (tief) [0, 1, 2].forEach((i) => opp[i].place(opp[i].pos.x, opp[i].pos.z - tief, 0));
    }
    const n = lv.q > 0.85 ? 4 : 3; if (solo) { [0, 1, 2].forEach((i) => us[i].place((i - 1) * 5, 37, Math.PI)); opp.forEach((o, k) => o.place(k < n ? (rnd() - 0.5) * 3 : 0, k < n ? 23 - k * (n === 4 ? 4.6 : 5.6) : 40, k < n ? 0 : Math.PI)); }
    G.hero = own; own.ring.visible = true; for (const m of us) m.vx = m.vz = 0;
    G.sta = 1; G.fp = { solo: !!solo, n, zone: opp.map((o) => o.pos.z), vx: 0, vz: 0, dx: 0, dz: -1, pick: null, ball: null, re: 0, rest: 0.6, seed: rnd() * 6.28, lane: [], role: [], def: opp.map(() => ({ st: 0, t: 0, cd: 1.2 })) }; if (les) { G.fp.les = { k: les, got: 0, wait: 0 }; lehrStart(); }
    B.ball.position.set(own.pos.x, BALL_R, own.pos.z - 0.7); charge(0.34); phase('spiel');
  }
  /* Nach Ecke und Doppelpass: das letzte Stück zum Tor läufst du selbst. Einer setzt nach, die anderen rücken nach außen */
  function freeFinish(chase) {
    const h = G.hero; G.fp = { solo: true, finish: true, n: 0, chase: opp.indexOf(chase), T: lv.shot * 1.7, zone: [], vx: 0, vz: -2, dx: 0, dz: -1, pick: null, ball: null, re: 0, rest: 0.9, seed: 0, lane: [], role: [], def: opp.map(() => ({ st: 0, t: 0, cd: 0.9 })) };
    if (chase.pos.z < h.pos.z + 2) chase.place(clamp(h.pos.x + (h.pos.x > 0 ? -1.6 : 1.6), -8, 8), h.pos.z + 3.4, Math.PI); G.kz = 0.9; phase('spiel');
  }
  function padState() { let x = pad.x, y = pad.y; const k = pad.keys; if (k.ArrowLeft || k.ArrowRight || k.ArrowUp || k.ArrowDown) { x = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0); y = (k.ArrowDown ? 1 : 0) - (k.ArrowUp ? 1 : 0); } const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l, 1] : [x, y, l]; }
  /* Gegner, der den Ball auf dem Weg von a nach b abfängt, oder null. Nach kurzer Schrecksekunde läuft jeder auf den Passweg zu */
  function cutter(a, b) {
    const d = away2(a, b);
    for (let s = 0.9; s < d; s += 0.15) { const x = a.x + (b.x - a.x) * s / d, z = a.z + (b.z - a.z) * s / d, r = 0.55 + lv.cut * Math.max(0, LAG + s / PASS_V - 0.28); for (let k = 0; k < 4; k++) if (G.fp.def[k].st < 2 && Math.hypot(opp[k].pos.x - x, opp[k].pos.z - z) < r) return { k, s: s / d, x, z }; }
    return null;
  }
  /* Schuss: erst Gegner im Weg, dann Rahmen, dann der Torwart. Von der Seite deckt er mehr vom Tor ab */
  const goalDist = () => Math.hypot(G.hero.pos.x, G.hero.pos.z);
  function freeReach() { const d = goalDist(); return (0.7 + lv.keeper * Math.max(0, d / SHOT_V - REACT)) / Math.max(0.45, G.hero.pos.z / d) + (G.kz > 1.6 ? 0.35 : 0); }
  function freeBlock(x, y) {
    const b = B.ball.position, q = V(0, 0, 0), n = Math.ceil(b.z / 0.15);
    for (let i = 3; i < n; i++) { pathAt(b, x, y, 0, 0.18 + 0.12 * y, i / n, q); if (q.y < 1.75) for (let k = 0; k < 4; k++) if (G.fp.def[k].st < 3 && Math.hypot(opp[k].pos.x - q.x, opp[k].pos.z - q.z) < 0.46) return i / n; }
    return 0;
  }
  function freeRun(dt) {
    const P = G.fp, h = G.hero, hold = HD.hold >= 0; P.tcd = Math.max(0, (P.tcd || 0) - dt); if (hold) pad.tr = null; if (pad.tr) trickWahl(); if (P.tk) { trickRun(dt); return; }
    const [sx, sy, sl] = pad.tr ? [pad.tr.x, pad.tr.y, pad.tr.l] : padState(), fast = !hold && sprint(dt, sl), V2 = RUN_V * PW.reaktion * (fast ? 1.38 : 1), tx = hold ? P.dx * 2.2 : sx * V2, tz = hold ? P.dz * 2.2 : sy * V2, k = 1 - Math.exp(-dt * (fast ? 5 : 9)); /* im Sprint sind Haken schwerer */
    P.vx += (tx - P.vx) * k; P.vz += (tz - P.vz) * k; const x = clamp(h.pos.x + P.vx * dt, -FIELD.x, FIELD.x), z = clamp(h.pos.z + P.vz * dt, FIELD.z0, FIELD.z1), v = Math.hypot(P.vx, P.vz);
    h.pos.x = x; h.pos.z = z; if (x === FIELD.x || x === -FIELD.x) P.vx = 0; if (z === FIELD.z0 || z === FIELD.z1) P.vz = 0; h.speed = Math.hypot(P.vx, P.vz);
    if (!hold && sl > 0.2) { P.dx = sx / sl; P.dz = sy / sl; } if (hold) h.yawT = Math.atan2(-h.pos.x, -h.pos.z); else if (v > 0.5) h.yawT = Math.atan2(P.vx, P.vz);
    for (const o of opp) { const d = away2(o.pos, h.pos); if (d < 0.65 && d > 0.01) { h.pos.x += (h.pos.x - o.pos.x) / d * (0.65 - d); h.pos.z += (h.pos.z - o.pos.z) / d * (0.65 - d); } } /* niemand läuft durch einen Gegner hindurch */
    dribble(h, dt, 0.12);
  }

  /* ---------- Tricks am Gegner ----------
     „Trick“ halten und den Steuerknopf in eine neue Richtung drücken löst sofort aus. Kurz antippen nimmt die Richtung,
     in die du gerade läufst. Der Trick sitzt, wenn der Gegner gerade ausholt (st 1, roter Kreis). Kommt er einen
     Wimpernschlag zu früh (VOR), zählt er noch. Ob er sitzt, ist eine feste Rechnung ohne Zufall. */
  const FINTE = { seite: { n: 'Übersteiger', dur: 0.55 }, zurueck: { n: 'Sohlenzieher', dur: 0.5 }, tunnel: { n: 'Tunnel', dur: 0.5 } }, VOR = 0.18;
  function trickPress() {
    const P = G.fp; if (G.phase !== 'spiel' || !P || P.ball || P.finish || P.tk || P.tcd > 0 || G.paused || G.info || HD.hold >= 0 || !S.settings.stick || (P.les && P.les.wait > 0)) return;
    const [x, y, l] = padState(); pad.tr = { x, y, l };
  }
  function trickWahl() { const t = pad.tr, [x, y, l] = padState(); if (l > 0.6 && (t.l < 0.3 || (x * t.x + y * t.y) / (l * t.l) < 0.64)) { pad.tr = null; finte(x, y); } }
  function trickLos() { const t = pad.tr; pad.tr = null; if (!t || G.phase !== 'spiel' || G.paused || !G.fp || G.fp.ball || G.fp.tk) return; if (t.l < 0.3) finte(naechster().pos.x > G.hero.pos.x ? -1 : 1, 0); else finte(t.x, t.y); }
  const naechster = () => opp.reduce((a, o) => (away2(o.pos, G.hero.pos) < away2(a.pos, G.hero.pos) ? o : a));
  function finte(x, y) {
    const P = G.fp, h = G.hero, kind = Math.abs(x) > Math.abs(y) ? 'seite' : y > 0 ? 'zurueck' : 'tunnel', sg = x < 0 ? -1 : 1;
    P.tk = { kind, sg, t: 0, k: -1, at: 0, dur: FINTE[kind].dur }; h.finte = { kind, sg, t: 0, dur: P.tk.dur }; h.yawT = Math.PI; audio.tone(300, 420, 0.07, 0.05); buzz(10);
  }
  /* Fällt Gegner k jetzt auf diesen Trick herein? */
  function faellt(k, kind, sg) {
    const D = G.fp.def[k], o = opp[k].pos, h = G.hero.pos; if (D.st !== 1) return false;
    if (kind === 'seite') return (o.x - h.x) * sg < 1; /* nicht in den Gegner hinein */
    if (kind === 'zurueck') return o.z < h.z + 0.3;
    return D.t >= lv.wind * 0.35 && h.z - o.z > 0.5 && Math.abs(o.x - h.x) < 1.2; /* Tunnel: erst wenn er die Beine aufmacht */
  }
  function reingelegt(k) {
    const P = G.fp, K = P.tk, D = P.def[k], o = opp[k], h = G.hero, b = B.ball.position; K.k = k; K.at = K.t; D.fool = K.kind; D.t = 0; B.spot(0);
    if (K.kind === 'tunnel') {
      const ez = Math.max(FIELD.z0 + 1.2, o.pos.z - 1.7), l = Math.hypot(o.pos.x - h.pos.x, h.pos.z - ez); let s = Math.sign(h.pos.x - o.pos.x) || 1; if (Math.abs(o.pos.x + s) > FIELD.x - 0.5) s = -s;
      Object.assign(K, { x: h.pos.x, z: h.pos.z, bx: b.x, bz: b.z, ex: o.pos.x, ez, s, T: Math.max(0.4, l / 7) }); K.dur = K.t + K.T; h.shoot(); D.st = 3; aus(k); return;
    }
    if (K.kind === 'seite') { D.x = h.pos.x - K.sg * 1.7; D.z = h.pos.z - 0.6; } else { const d = away2(o.pos, h.pos) || 1, w = Math.max(0, d - 0.5); D.x = o.pos.x + (h.pos.x - o.pos.x) / d * w; D.z = o.pos.z + (h.pos.z - o.pos.z) / d * w; }
    D.st = 2; o.reach(D.x, D.z); B.puff(o.pos.x, o.pos.z, 5);
  }
  /* Gegner k ist ausgespielt: durch Laufen oder durch einen Trick. Je Szene zählt derselbe Gegner nur einmal als Trick */
  function aus(k) {
    const P = G.fp, D = P.def[k], h = G.hero, f = D.fool; P.rest = lv.rest + (f ? 0.6 : 0); count(true); charge(f ? (f === 'tunnel' ? 0.4 : 0.3) : 0.2); audio.tone(620, 780, 0.14, 0.09); audio.crowdSwell(f ? 0.7 : 0.4, f ? 1.4 : 0.8); buzz(f ? [20, 30, 20] : 20);
    if (!f) { pop(h, 'Vorbei!', true); if (P.les) lehrEnde(false, 'Vorbei, aber ohne Trick. Drück „Trick“, sobald er grün leuchtet.'); return; }
    if (!D.zahl) { D.zahl = true; G.tricks++; } B.hype.value = Math.max(B.hype.value, 0.8); shout(_t(FINTE[f].n) + '!', true); ui3.shout.classList.add('hoch'); G.shoutT = 0.9; ui3.s.hidden = true; /* der Schriftzug steht dort */
    if (P.les) { if (f === P.les.k) { P.les.got++; lehrEnde(true); } else lehrEnde(false, 'Klappt auch! Hier übst du aber: {t}.', { t: _t(FINTE[P.les.k].n) }); }
  }
  function trickRun(dt) {
    const P = G.fp, K = P.tk, h = G.hero, b = B.ball.position; K.t += dt;
    if (K.k < 0 && K.t < VOR) { const k = [0, 1, 2, 3].find((i) => faellt(i, K.kind, K.sg)); if (k != null) reingelegt(k); if (G.phase !== 'spiel') return; }
    const ok = K.k >= 0, u = K.t / K.dur, ox = h.pos.x, oz = h.pos.z, bx = b.x, bz = b.z;
    if (K.kind === 'tunnel' && ok) {
      const s = clamp((K.t - K.at) / K.T, 0, 1), c = 1 - (1 - s) * (1 - s); h.pos.x = clamp(lerp(K.x, K.ex, s) + Math.sin(Math.PI * s) * 0.98 * K.s, -FIELD.x, FIELD.x); h.pos.z = lerp(K.z, K.ez, s);
      b.x = lerp(K.bx, K.ex, Math.min(1, c * 1.15)); b.z = lerp(K.bz, K.ez - 0.6, c); b.y += (BALL_R - b.y) * (1 - Math.exp(-dt * 14)); spin(b.x - bx, b.z - bz);
    } else {
      const zug = u > 0.42, vx = K.kind === 'seite' ? (zug ? K.sg * (ok ? 6.4 : 2.6) : 0) : 0, vz = K.kind === 'seite' ? (zug ? (ok ? -3.4 : -1.2) : -1.8) : K.kind === 'zurueck' ? (ok ? 3.6 : 2) : -2, f = 1 - Math.exp(-dt * 16);
      P.vx += (vx - P.vx) * f; P.vz += (vz - P.vz) * f; h.pos.x = clamp(h.pos.x + P.vx * dt, -FIELD.x, FIELD.x); h.pos.z = clamp(h.pos.z + P.vz * dt, FIELD.z0, FIELD.z1);
    }
    opp.forEach((o, i) => { if (K.kind === 'tunnel' && i === K.k) return; const d = away2(o.pos, h.pos); if (d < 0.65 && d > 0.01) { h.pos.x += (h.pos.x - o.pos.x) / d * (0.65 - d); h.pos.z += (h.pos.z - o.pos.z) / d * (0.65 - d); } });
    if (dt > 0) { const vx = (h.pos.x - ox) / dt, vz = (h.pos.z - oz) / dt; h.speed = Math.hypot(vx, vz); if (K.kind === 'tunnel' && ok) { P.vx = vx; P.vz = vz; } if (K.kind === 'zurueck' || (K.kind === 'seite' && u < 0.42)) h.yawT = Math.PI; else if (h.speed > 0.5) h.yawT = Math.atan2(vx, vz); }
    if (!(K.kind === 'tunnel' && ok)) dribble(h, dt, K.kind === 'seite' && u > 0.42 ? K.sg * 0.3 : 0.12);
    if (K.t < K.dur) return;
    if (P.les && !ok) lehrEnde(false, 'Zu früh oder zu spät. Drück „Trick“ erst, wenn er grün leuchtet.');
    P.tk = null; P.tcd = 0.6; const v = Math.hypot(P.vx, P.vz) || 1; if (K.kind === 'zurueck') { P.dx = 0; P.dz = -1; } else { P.dx = P.vx / v; P.dz = P.vz / v; }
  }
  /* Knopf leuchtet grün, solange der Gegner auf Übersteiger oder Sohlenzieher hereinfallen würde, und zeigt „Tunnel“, wenn auch der klappt */
  function trickUi() {
    const P = G.fp, L = P.les, zu = P.tk || P.ball || P.finish, geht = (kind, sg) => (!L || L.k === kind) && [0, 1, 2, 3].some((k) => faellt(k, kind, sg)), on = zu ? 0 : geht('tunnel') ? 2 : geht('zurueck') || geht('seite', 1) || geht('seite', -1) ? 1 : 0;
    if (on === trickUi.on) return; trickUi.on = on; ui3.trick.classList.toggle('ready', on > 0); ui3.trick.classList.toggle('tunnel', on === 2); ui3.trick.textContent = _t(on === 2 ? 'Tunnel' : 'Trick'); if (on && L) audio.tone(880, 1100, 0.1, 0.07);
  }
  /* ---------- Trickschule: ein Gegner, derselbe Trick, bis er zweimal sitzt ---------- */
  const LEHR_N = 2;
  function lehrStart() {
    const P = G.fp, h = G.hero; h.place(0, 29, Math.PI); h.finte = null; opp.forEach((o, k) => o.place(k ? 14 + k : 0, k ? 40 : 20.5, k ? Math.PI : 0)); us.forEach((m, i) => { if (m !== h) m.place((i - 1) * 5, 40, Math.PI); });
    Object.assign(P, { n: 1, zone: opp.map((o) => o.pos.z), vx: 0, vz: 0, dx: 0, dz: -1, tk: null, tcd: 0, rest: 0.4, def: opp.map(() => ({ st: 0, t: 0, cd: 0.4 })) }); B.spot(0); B.ball.position.set(0, BALL_R, 28.3); G.snap = true;
  }
  function lehrEnde(ok, text, x) { const L = G.fp.les; if (L.wait > 0) return; L.wait = ok ? 1.3 : 1.7; pad.tr = null; if (!ok) { ui3.t.textContent = _t('Tipp'); ui3.s.textContent = _t(text, x); ui3.s.hidden = false; audio.tone(300, 220, 0.2, 0.06); } }
  /* Beim ersten Versuch läuft der Moment langsamer */
  const lehrTempo = () => (G.phase === 'spiel' && G.fp && G.fp.les && !G.fp.les.got && !G.fp.tk && G.fp.def[0].st === 1 ? 0.4 : 1);
  function lehrWeiter(rt) {
    const L = G.fp.les, h = G.hero; if (L.wait <= 0) { if (h.pos.z < opp[0].pos.z - 1.5 && !G.fp.tk) lehrEnde(false, 'Vorbei, aber ohne Trick. Drück „Trick“, sobald er grün leuchtet.'); return; }
    if ((L.wait -= rt) > 0) return; L.wait = 0;
    if (L.got >= LEHR_N) { h.act = 'jubel'; h.actT = 0; h.face('cheer'); G.lostTo = G.free3 = null; B.clearSpots(); count(true); G.result = 'hit'; audio.clap(); phase('after'); shout(_t('Der Trick sitzt!'), true); return; }
    lehrStart(); const T = LEHRE[L.k]; ui3.t.textContent = _t(T[0]) + (L.got ? ' ' + (L.got + 1) + '/' + LEHR_N : ''); ui3.s.textContent = _t(T[1]); ui3.s.hidden = false;
  }
  /* Sprint: so lange gedrückt, wie die Ausdauer reicht. Ganz leer gelaufen braucht eine kurze Pause */
  function sprint(dt, l) {
    const on = pad.run && l > 0.3 && !G.puste && G.sta > 0; G.sta = clamp(G.sta + dt * (on ? -1 / (2.3 * PW.konzentration) : 1 / 4.5), 0, 1); if (G.sta <= 0) G.puste = true; else if (G.sta > 0.3) G.puste = false;
    if (on && (G.step2 = (G.step2 || 0) - dt) <= 0) { G.step2 = 0.16; B.puff(G.hero.pos.x, G.hero.pos.z, 2); } return on;
  }
  function runUi() { const c = Math.round(G.sta * 100); if (c === runUi.c && G.puste === runUi.p) return; runUi.c = c; runUi.p = G.puste; ui3.runRing.setAttribute('stroke-dasharray', c + ' 100'); ui3.runRing.setAttribute('stroke', G.puste ? '#ff4d5e' : '#7fd0ff'); }
  /* Ecke: selbst in die Kreise laufen. Es zählt erst, wer kurz drin bleibt, Durchlaufen ist erlaubt */
  function laufStick(dt) {
    const h = me(), m = G.mv || (G.mv = { vx: 0, vz: 0 }), [sx, sy, sl] = padState(); if (sl > 0.2) G.auto = null; if (G.auto) { m.vx = m.vz = 0; G.inS = -1; return; } /* der Steuerknopf hat Vorrang */
    const v = RUN_V * PW.reaktion * (sprint(dt, sl) ? 1.38 : 1), k = 1 - Math.exp(-dt * 10); m.vx += (sx * v - m.vx) * k; m.vz += (sy * v - m.vz) * k;
    h.pos.x = clamp(h.pos.x + m.vx * dt, -8, 8); h.pos.z = clamp(h.pos.z + m.vz * dt, 3, 16.5); h.speed = Math.hypot(m.vx, m.vz); if (h.speed > 0.5) h.yawT = Math.atan2(m.vx, m.vz); runUi();
    let s = -1; SPOTS.forEach(([x, z], i) => { if (Math.hypot(h.pos.x - x, h.pos.z - z) < 0.85 && !(G.step && G.path[G.step - 1] === i)) s = i; }); if (s !== G.inS) { G.inS = s; G.inT = 0; } if (s >= 0 && (G.inT += dt) > 0.32) { G.inS = -1; hitSpot(s); }
  }
  /* Freistoß, Elfmeter, Torwand, Latte: der Steuerknopf schiebt das Zielkreuz, bei gehaltenem Schuss gibt er Effet */
  function freeCursor(rt) {
    const F = G.free, [sx, sy] = padState(), C = G.cur || (G.cur = { x: 0, y: 1.2 }), eff = !F.ziel && (F.wall || can('augehand')), from = B.ball.position;
    if (HD.hold < 0 || !eff) { const v = G.slow ? 0.6 : 1; C.x = clamp(C.x + sx * rt * 3.8 * v, -3.8, 3.8); C.y = clamp(C.y - sy * rt * 2.6 * v, 0.3, 3); HD.c *= Math.exp(-rt * 10); } else HD.c = lerp(HD.c, sx * 2.6, 1 - Math.exp(-rt * 6));
    const a = HD.aim = sway(C), col = !G.slow ? '#ffffff' : good(judge(a.x, a.y, HD.c)) ? '#4fe08a' : '#ff4d5e'; B.cross.visible = true; B.cross.position.set(a.x, a.y, 0.12); B.cross.material.color.set(col); B.arc((u, v) => pathAt(from, a.x, a.y, HD.c, F.h, u, v), F.pen ? 8 : G.slow ? 22 : 13, col);
  }
  /* Mitspieler halten drei Bahnen vor dem Ball und bieten sich an; wer angespielt ist, läuft dem Ball entgegen */
  function freeMates(dt) {
    const P = G.fp, r = P.ball ? P.ball.to : G.hero.pos, to = P.ball && us[P.ball.i];
    if (P.solo) { us.forEach((m) => { if (m !== G.hero) m.runTo((P.lane.indexOf(m) - 1) * 5 + r.x * 0.5, r.z + 7.5, 5, dt); }); return; }
    for (const m of us) {
      if (m === G.hero) continue; const ox = m.pos.x, oz = m.pos.z;
      if (m === to) { const q = P.ball; m.runTo(q.to.x, q.to.z, away2(q.to, m.pos) / Math.max(0.02, q.T - q.t), dt); m.look = null; }
      else {
        const l = P.lane.indexOf(m), w = G.clock * 0.9 + P.seed + l * 2.1; let x = (l - 1) * 5.6 + r.x * 0.35 + Math.sin(w) * 1.7, z = r.z - [5, 8.2, 5][l < 0 ? 1 : l] + Math.cos(w * 0.8) * 1.5; x = clamp(x, -11.5, 11.5); z = clamp(z, 4.6 + Math.abs(l - 1), 30);
        const left = m.runTo(x, z, 4.7, dt); if (left < 0.6) m.yawT = Math.atan2(r.x - m.pos.x, r.z - m.pos.z);
      }
      if (dt > 0) { const f = 1 - Math.exp(-dt * 8); m.vx += ((m.pos.x - ox) / dt - m.vx) * f; m.vz += ((m.pos.z - oz) / dt - m.vz) * f; }
    }
  }
  /* Aufgaben verteilen: einer greift an, einer sichert Richtung Tor, zwei decken. Ein Mitspieler bleibt so meist frei */
  function freeRoles() {
    const P = G.fp, r = P.ball ? P.ball.to : G.hero.pos, ms = us.filter((m, i) => (P.ball ? i !== P.ball.i : m !== G.hero)), ks = [0, 1, 2, 3].filter((k) => P.def[k].st < 3); P.lane = mates().sort((a, b) => a.pos.x - b.pos.x); P.role = [];
    if (P.finish) { P.role = opp.map((o, k) => ({ t: k === P.chase ? 'press' : 'raus' })); return; }
    if (P.solo) { P.role = opp.map((o, k) => ({ t: k < P.n ? 'zone' : 'press' })); return; }
    const take = (score) => { let best = -1, n = 1e9; for (const k of ks) { const s = score(opp[k].pos); if (s < n) { n = s; best = k; } } if (best >= 0) ks.splice(ks.indexOf(best), 1); return best; };
    const a = take((p) => away2(p, r) + (p.z > r.z + 1 ? 2.5 : 0)); if (a >= 0) P.role[a] = { t: 'press' };
    const c = take((p) => Math.hypot(p.x - r.x * 0.6, p.z - Math.max(3, r.z - 6))); if (c >= 0) P.role[c] = { t: 'cover' };
    for (const k of ks) { let m = null, n = 1e9; for (const q of ms) if (!P.role.some((x) => x && x.m === q)) { const s = away2(opp[k].pos, q.pos) + q.pos.z * 0.25; if (s < n) { n = s; m = q; } } P.role[k] = m ? { t: 'mark', m } : { t: 'cover' }; }
  }
  function freeFoes(dt) {
    const P = G.fp, h = G.hero, r = P.ball ? P.ball.to : h.pos, b = B.ball.position, busy = (P.rest -= dt) > 0 || P.def.some((d) => d.st === 1 || d.st === 2);
    for (let k = 0; k < 4; k++) {
      const o = opp[k], D = P.def[k], R = P.role[k] || { t: 'cover' }, face = Math.atan2(b.x - o.pos.x, b.z - o.pos.z); D.t += dt; D.cd -= dt; o.stance = D.st === 3 ? 0 : 1;
      if (P.ball && P.ball.stop && P.ball.stop.k === k && D.st < 2) { const q = P.ball.stop, left = q.s * P.ball.T - P.ball.t; o.runTo(q.x, q.z, away2(q, o.pos) / Math.max(0.03, left), dt, face); if (left < 0.2) o.reach(b.x, b.z); continue; }
      if (D.st === 3) { o.runTo(o.pos.x, o.pos.z, 0, dt); if (D.fool === 'tunnel') { o.breit = D.t < 0.4 ? 1 : 0; if (D.t > 0.45) o.yawT = face; } if (D.t > (D.fool ? 1.4 : 0.95)) { D.st = 0; D.cd = 0.5; D.fool = null; } continue; } /* ausgespielt */
      if (P.ball && D.st) { D.st = 0; D.cd = 0.4; B.spot(0); }
      if (D.st === 1) { /* holt aus: Zeit, die Richtung zu wechseln */
        o.runTo(o.pos.x, o.pos.z, 0, dt, face); B.spot(0, D.x, D.z, 1.15 - 0.45 * clamp(D.t / lv.wind, 0, 1), '#ff4d5e', 1);
        if (D.t >= lv.wind) { D.st = 2; D.t = 0; o.reach(D.x, D.z); B.puff(o.pos.x, o.pos.z, 5); B.spot(0); }
        continue;
      }
      if (D.st === 2) { /* Grätsche dorthin, wo du ohne Richtungswechsel wärst */
        const left = o.runTo(D.x, D.z, 11, dt);
        if (!D.fool && Math.min(away2(o.pos, h.pos), away2(o.pos, b)) < 0.58) { if (P.les) { D.st = 3; D.t = 0; audio.kick(0.6); lehrEnde(false, 'Der Gegner war schneller. Drück „Trick“, sobald er grün leuchtet.'); return; } count(false); B.spot(0); G.free3 = V((b.x - o.pos.x) * 3, 1.2, 3); audio.kick(0.6); lose('Ball weg'); tipp(TIPP.steuern); return; }
        if (left < 0.05 || D.t > 0.3) { D.st = 3; D.t = 0; aus(k); if (G.phase !== 'spiel') return; }
        continue;
      }
      const d = away2(o.pos, h.pos);
      const near = d < 0.01 ? 0 : (P.vx * (o.pos.x - h.pos.x) + P.vz * (o.pos.z - h.pos.z)) / d; /* wie schnell du auf ihn zuläufst: danach richtet sich, wie früh er ausholt */
      if (!P.ball && !busy && D.cd <= 0 && R.t !== 'raus' && d < clamp(1.5 + near * lv.wind * 0.8, 1.5, 4.4)) { D.st = 1; D.t = 0; const q = lv.wind + 0.12; const dx = h.pos.x + P.vx * q - o.pos.x, dz = h.pos.z + P.vz * q - o.pos.z, l = Math.hypot(dx, dz) || 1, w = Math.min(l, 2.8); /* der rote Kreis zeigt, wo er hingrätscht */ D.x = o.pos.x + dx / l * w; D.z = o.pos.z + dz / l * w; audio.tone(240, 200, 0.07, 0.05); return; }
      if (R.t === 'press') o.runTo(r.x + (P.ball ? 0 : P.vx * 0.25), r.z - 0.7 + (P.ball ? 0 : P.vz * 0.25), d < 1.3 ? 1.5 : lv.def, dt, d < 5 ? face : null);
      else if (R.t === 'raus') { o.stance = 0; o.runTo((o.pos.x > r.x ? 1 : -1) * Math.max(5.5, Math.abs(o.pos.x)), Math.max(7, o.pos.z), 4.4, dt); }
      else if (R.t === 'zone') { const past = r.z < o.pos.z - 0.6; o.runTo(clamp(r.x + P.vx * 0.3, -9, 9), past ? r.z - 1 : P.zone[k], lv.def * (past ? 0.9 : 1.1), dt, past ? null : face); }
      else if (R.t === 'mark') { const q = R.m.pos; o.runTo(lerp(q.x, b.x, 0.26), lerp(q.z, b.z, 0.26), lv.def * 1.05, dt, face); }
      else o.runTo(r.x * 0.62, Math.max(3.4, r.z - 6.5), lv.def * 0.95, dt, o.pos.z > r.z ? null : face);
      for (let j = 0; j < k; j++) { const e = away2(o.pos, opp[j].pos); if (e < 0.9 && e > 0.01) { o.pos.x += (o.pos.x - opp[j].pos.x) / e * (0.9 - e) * 0.5; o.pos.z += (o.pos.z - opp[j].pos.z) / e * (0.9 - e) * 0.5; } }
    }
  }
  /* Wohin der Pass geht: der Mitspieler, der am besten zur Richtung des Steuerknopfs passt */
  function freePick() {
    const P = G.fp, h = G.hero, [sx, sy, sl] = padState(), a = sl > 0.2 && HD.hold < 0 ? Math.atan2(sx, sy) : Math.atan2(P.dx, P.dz); let n = 1e9, best = null; P.lead = [];
    us.forEach((m, i) => { if (m === h) return; const T = LAG + away2(m.pos, h.pos) / PASS_V, q = { x: clamp(m.pos.x + m.vx * T, -FIELD.x, FIELD.x), z: clamp(m.pos.z + m.vz * T, 2, FIELD.z1) }; P.lead[i] = q; let w = Math.atan2(q.x - h.pos.x, q.z - h.pos.z) - a; w = Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) + away2(q, h.pos) * 0.02 - (P.pick === i ? 0.18 : 0); if (w < n) { n = w; best = i; } }); P.pick = best;
  }
  function freeMarks() {
    const P = G.fp, h = G.hero, show = G.slow || G.learn || (can('denken') && G.t < 2.5); let j = 0;
    us.forEach((m, i) => {
      if (m === h) return; const n = j++, t = tags[n], sel = P.pick === i, stop = cutter(h.pos, P.lead[i]);
      if (P.ball || HD.hold >= 0 || (!sel && !G.slow)) B.lane(n, null); else B.lane(n, h.pos, P.lead[i], show ? (stop ? '#ff4d5e' : '#4fe08a') : '#ffffff', sel ? 0.95 : 0.5);
      if (n === 2 && t._k === 0 && !t.hidden) return; /* „Vorbei!“ steht noch da */
      const p = B.toScreen(m.pos.x, 2.25, m.pos.z), on = show && !P.ball && HD.hold < 0 && p.front, k = stop ? 2 : 1; if (on && t._k !== k) { t._k = k; t.textContent = _t(stop ? 'Gedeckt' : 'Frei'); t.className = 'm-tag ' + (stop ? 'marked' : 'free'); }
      t.hidden = !on; if (on) { const half = t.offsetWidth / 2 + 6; t.style.transform = `translate(${clamp(p.x, half, box.clientWidth - half).toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`; }
    });
  }
  function freeAim(dt) {
    const P = G.fp; if (HD.hold < 0) { B.cross.visible = false; return; } HD.hold = Math.min(1, HD.hold + dt * 1.05); ui3.kickRing.setAttribute('stroke-dasharray', Math.round(HD.hold * 100) + ' 100'); ui3.kickRing.setAttribute('stroke', HD.hold > 0.84 ? '#ff4d5e' : '#4fe08a');
    const [sx] = padState(), j = (0.05 + goalDist() * 0.012) * (G.slow ? 0.25 : opts.calm ? 0.5 : 1), t = B.time.value + G.jx, x = Math.abs(sx) > 0.25 ? sx * 2.85 : keeper.pos.x > 0 ? -1.7 : 1.7; /* ohne Zielen: auf die offene Seite */
    HD.ax = HD.ax == null ? x : lerp(HD.ax, x, 1 - Math.exp(-dt * 12)); HD.aim = { x: HD.ax + Math.sin(t * 5.3) * j, y: 0.35 + HD.hold * 2.15 + Math.cos(t * 6.7) * j * 0.6 };
    B.cross.visible = true; B.cross.position.set(HD.aim.x, HD.aim.y, 0.12); B.cross.material.color.set(!G.slow ? '#ffffff' : judge(HD.aim.x, HD.aim.y) === 'goal' ? '#4fe08a' : '#ff4d5e');
  }
  function spiel(dt, rt) {
    if (G.fp.les) { lehrWeiter(rt); if (G.phase !== 'spiel') return; if (G.fp.les.wait > 0 && !G.fp.tk) { G.hero.speed *= Math.exp(-dt * 6); G.fp.def.forEach((D, k) => { if (D.st === 1) { D.st = 0; D.cd = 1; B.spot(0); } if (D.st !== 2) opp[k].speed *= Math.exp(-dt * 6); }); trickUi(); return; } }
    const P = G.fp, b = B.ball.position, T = P.T || lv.freeT, out = P.finish && G.rush && G.t > 0.8 && G.kind !== 'E'; bar(1 - G.t / T); if (out) G.kz = Math.min(G.hero.pos.z * 0.36, G.kz + dt * 2.6); if (P.finish) ui3.chip.classList.toggle('ready', G.kz > 1.6); if (G.t > 5 && !ui3.s.hidden) ui3.s.hidden = true; /* freie Sicht aufs Tor */ if ((P.re -= dt) <= 0) { P.re = 0.45; freeRoles(); }
    if (P.ball) freeFly(dt); else freeRun(dt); if (G.phase !== 'spiel') return;
    freeMates(dt); freeFoes(dt); if (G.phase !== 'spiel') return; keeper.runTo(keeperX(0) * (out ? 0.7 : 1), out ? G.kz : 0.9, out ? 6 : 4, dt, 0); freeAim(dt); if (!P.solo) { freePick(); freeMarks(); } runUi(); trickUi();
    for (const k of [...us, ...opp]) k.root.visible = k === G.hero || k.pos.distanceTo(B.camera.position) > 2.6;
    if (!P.ball && G.hero.pos.z < G.kz + 2.5 && away2(G.hero.pos, keeper.pos) < 1.35) { count(false); G.lostTo = null; G.free3 = V(0, 0.4, 0); b.set(keeper.pos.x, BALL_R, keeper.pos.z + 0.6); lose('Torwart hat den Ball'); return; }
    if (G.t > T && !P.ball) { count(false); G.free3 = V(0, 0.5, 1); lose('Zu langsam'); }
  }
  function freeFly(dt) {
    const P = G.fp, q = P.ball, b = B.ball.position, h = G.hero; q.t += dt; h.speed *= Math.exp(-dt * 4); if (q.t < 0) { dribble(h, dt, 0.12); return; }
    if (!q.go) { q.go = true; q.x = b.x; q.z = b.z; B.puff(b.x, b.z, 7); audio.kick(0.9); }
    const s = Math.min(1, q.t / q.T), ox = b.x, oz = b.z; b.x = lerp(q.x, q.to.x, s); b.z = lerp(q.z, q.to.z, s); b.y = BALL_R + 0.12 * Math.sin(Math.PI * s); spin(b.x - ox, b.z - oz);
    if (q.stop && s >= q.stop.s) { G.lostTo = opp[q.stop.k]; audio.kick(0.4); B.puff(b.x, b.z, 5); lose('Abgefangen'); return; }
    if (s >= 1) { h.ring.visible = false; G.hero = us[q.i]; G.hero.ring.visible = true; G.hero.look = null; P.vx = G.hero.vx * 0.5; P.vz = G.hero.vz * 0.5; P.dx = 0; P.dz = -1; P.ball = null; P.re = 0; P.pick = null; for (const D of P.def) D.cd = Math.max(D.cd, 0.45); h.vx = h.vz = 0; charge(0.3); audio.kick(0.3); buzz(12); B.puff(b.x, b.z, 4); }
  }
  function freePass() {
    const P = G.fp; if (G.phase !== 'spiel' || P.ball || P.solo || P.tk || G.paused || G.info) return; if (P.pick == null || !P.lead) freePick(); const i = P.pick, h = G.hero, to = P.lead[i], d = away2(to, h.pos), stop = cutter(h.pos, to); kickOff2();
    count(!stop); P.ball = { i, to, stop, d, T: d / PASS_V, t: -LAG }; h.yawT = Math.atan2(to.x - h.pos.x, to.z - h.pos.z); h.shoot(); P.re = 0; buzz(15);
  }
  function kickOff2() { HD.hold = -1; HD.ax = null; HD.aim = null; HD.c = 0; ui3.kickRing.setAttribute('stroke-dasharray', '0 100'); if (B) B.cross.visible = false; }
  function freeHold() { /* Knopf rechts unten gedrückt */
    if (G.paused || G.info || HD.hold >= 0 || !S.settings.stick) return; const p = G.phase;
    if (p === 'kontra') { const [x, y] = padState(); if (Math.abs(x) > 0.25) doDive(x * 80, y * 80); return; }
    if (p === 'frei') { HD.hold = 0; return; } if (!(p === 'run' || (p === 'spiel' && !G.fp.ball && !G.fp.tk && !G.fp.les))) return; HD.hold = 0; HD.ax = null; freeAim(0);
  }
  function freeKick() { if (HD.hold < 0 || !['spiel', 'run', 'frei'].includes(G.phase) || G.paused) return; const a = HD.aim, c = HD.c, frei = G.phase === 'frei'; kickOff2(); if (!a) return; if (frei) { doShot(a.x, a.y, c); return; } B.clearSpots(); tagsOff(); for (const k of [...us, ...opp]) { k.stance = 0; k.root.visible = true; } doShot(a.x, a.y); }
  /* Welche Bedienteile eine Phase braucht: s Steuerknopf, p Pass, k Schuss (im Tor: Hechten), r Sprint, t Trick */
  const PADS = { spiel: 'spkrt', frei: 'sk', kontra: 'sk', laufen: 'sr', slalom: 's', takt: 'p' };
  function padSet(p) {
    if (!S.settings.stick || !B) { ui3.pad.hidden = true; box.classList.remove('frei', 'ecke'); return; } HD.hold = -1; HD.c = 0; HD.aim = null; pad.tr = null; trickUi.on = 0; ui3.trick.classList.remove('ready', 'tunnel'); ui3.trick.textContent = _t('Trick'); if (p === 'shot' || p === 'after') return; /* Daumen darf liegen bleiben */
    const q = PADS[p] || '', solo = G.fp && G.fp.solo; ui3.pad.hidden = !q; ui3.stick.hidden = !q.includes('s'); ui3.pass.hidden = !q.includes('p') || solo; ui3.kick.hidden = !q.includes('k') || !!(G.fp && G.fp.les); ui3.trick.hidden = !q.includes('t') || !!G.fp.finish; ui3.base.dataset.zeig = (p === 'spiel' && G.fp.les && G.fp.les.k) || ''; box.classList.toggle('solo', !!solo); ui3.run.hidden = !q.includes('r'); box.classList.toggle('frei', q.includes('k')); box.classList.toggle('ecke', p === 'laufen');
    ui3.kick.lastElementChild.textContent = _t(p === 'kontra' ? 'Hechten' : 'Schuss');
  }
  function padTap() { if (G.phase === 'takt') taktTap(); else freePass(); }
  function padDraw() { ui3.knob.style.transform = `translate(${(pad.x * 38).toFixed(1)}px,${(pad.y * 38).toFixed(1)}px)`; }
  function padOff() { pad.x = pad.y = 0; pad.id = null; pad.keys = {}; pad.run = false; pad.tr = null; ui3.run.classList.remove('an'); ui3.base.style.transform = ''; ui3.stick.classList.remove('an'); padDraw(); kickOff2(); }
  { /* Eingabe: Steuerknopf und Knöpfe haben je einen eigenen Finger */
    let ox = 0, oy = 0, tip = null, von = null, zu = null; /* von: aufgesetzt, zu: jetzt */
    /* Mitte des Knopfs, wenn ihn niemand hält */
    const mitte = () => { const r = ui3.stick.getBoundingClientRect(), q = box.getBoundingClientRect(); return { x: r.left - q.left + ui3.base.offsetLeft + ui3.base.offsetWidth / 2, y: r.top - q.top + ui3.base.offsetTop + ui3.base.offsetHeight / 2 }; };
    /* Im Tor bleibt der Knopf stehen: Wer schiebt, bei dem zählt die Richtung ab dem Aufsetzpunkt, sonst die gedrückte Seite */
    const imTor = () => { const s = zu.x - von.x; pad.x = clamp((Math.abs(s) > 14 ? s : zu.x - mitte().x) / 46, -1, 1); pad.y = clamp((zu.y - von.y) / 46, -1, 1); padDraw(); };
    const move = (e) => { zu = at(e); if (G.phase === 'kontra') { imTor(); return; } const dx = (zu.x - ox) / 46, dy = (zu.y - oy) / 46, l = Math.hypot(dx, dy), f = l < 0.16 ? 0 : 1 / Math.max(1, l); pad.x = dx * f; pad.y = dy * f; padDraw(); }, grab = (el2, e) => { e.preventDefault(); try { el2.setPointerCapture(e.pointerId); } catch (x) { /* künstliche Zeiger */ } };
    ui3.stick.addEventListener('pointerdown', (e) => { if (pad.id != null || G.paused) return; grab(ui3.stick, e); pad.id = e.pointerId; const r = ui3.stick.getBoundingClientRect(), p = at(e), q = box.getBoundingClientRect(); tip = { x: p.x, y: p.y, t: performance.now() }; von = p; ox = clamp(p.x, 60, r.right - q.left); oy = clamp(p.y, r.top - q.top, r.bottom - q.top - 56); /* der Knopf rückt unter den Daumen */
      const c = mitte(); if (G.phase !== 'kontra') ui3.base.style.transform = `translate(${ox - c.x}px,${oy - c.y}px)`; ui3.stick.classList.add('an'); move(e); });
    ui3.stick.addEventListener('pointermove', (e) => { if (e.pointerId !== pad.id) return; const p = at(e); if (tip && Math.hypot(p.x - tip.x, p.y - tip.y) > 14) tip = null; move(e); });
    const off = (e) => { if (e.pointerId !== pad.id) return; pad.id = null; pad.x = pad.y = 0; ui3.base.style.transform = ''; ui3.stick.classList.remove('an'); padDraw();
      /* Die Fläche des Steuerknopfs liegt je nach Bildschirm über dem linken Kreis der Ecke: kurzes Tippen gilt dem Kreis */
      const p = tip; tip = null; if (p && e.type === 'pointerup' && G.phase === 'laufen' && !G.paused && !G.info && performance.now() - p.t < 500) tapSpot(p.x, p.y); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) ui3.stick.addEventListener(n, off);
    ui3.pass.addEventListener('pointerdown', (e) => { e.preventDefault(); padTap(); }); ui3.pass.addEventListener('click', (e) => { if (e.detail === 0) padTap(); });
    const lauf = (on) => { pad.run = on; ui3.run.classList.toggle('an', on); }; ui3.run.addEventListener('pointerdown', (e) => { grab(ui3.run, e); if (!G.paused) lauf(true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) ui3.run.addEventListener(n, () => lauf(false));
    ui3.trick.addEventListener('pointerdown', (e) => { grab(ui3.trick, e); trickPress(); }); ui3.trick.addEventListener('pointerup', trickLos); ui3.trick.addEventListener('pointercancel', () => { pad.tr = null; }); ui3.trick.addEventListener('click', (e) => { if (e.detail === 0) { trickPress(); trickLos(); } });
    ui3.kick.addEventListener('pointerdown', (e) => { grab(ui3.kick, e); freeHold(); }); ui3.kick.addEventListener('pointerup', freeKick); ui3.kick.addEventListener('pointercancel', kickOff2);
    ui3.kick.addEventListener('click', (e) => { if (e.detail === 0) { freeHold(); if (HD.hold >= 0) { if (G.phase !== 'frei') { HD.hold = 0.45; freeAim(0); } freeKick(); } } }); /* Tastatur auf dem Knopf */
    window.addEventListener('keydown', (e) => { if (ui3.pad.hidden || G.phase === 'aus' || G.paused || G.info) return; if (e.key === 'Shift') pad.run = true; else if (/^Arrow/.test(e.key)) { e.preventDefault(); pad.keys[e.key] = true; } else if (!e.repeat && e.key.toLowerCase() === 'a') padTap(); else if (!e.repeat && e.key.toLowerCase() === 's') freeHold(); else if (!e.repeat && e.key.toLowerCase() === 'd') trickPress(); });
    window.addEventListener('keyup', (e) => { delete pad.keys[e.key]; if (e.key === 'Shift') pad.run = false; if (e.key.toLowerCase() === 's') freeKick(); if (e.key.toLowerCase() === 'd') trickLos(); });
  }

  function pause(on) {
    if (on === G.paused || ['aus', 'rival', 'ende'].includes(G.phase)) return; G.paused = on; G.drag = null; padOff(); ui3.pause.hidden = !on; ui3.info.hidden = on || !G.info; ui3.halb.hidden = on || G.phase !== 'halbzeit'; ui3.btn.hidden = on; ui3.replay.hidden = on || G.phase !== 'replay';
    if (on) { renderFx(); audio.crowdStop(); $('#m-resume').focus({ preventScroll: true }); } else { audio.unlock(); sound(); }
  }
  $('#m-fx').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setFx(b.dataset.v === '1'); });
  $('#m-go').addEventListener('click', kickoff); $('#m-h-go').addEventListener('click', weiter); $('#m-back').addEventListener('click', () => done(true)); $('#m-resume').addEventListener('click', () => pause(false)); $('#m-quit').addEventListener('click', () => { G.paused = false; ui3.btn.hidden = false; done(true); });
  ui3.btn.addEventListener('click', () => pause(true));
  window.addEventListener('resize', size); if (window.ResizeObserver) new ResizeObserver(size).observe(box);

  /* ---------- Schnittstelle für app.js ---------- */
  Object.assign(MATCH, {
    /* 3D-Match möglich? Nur mit Rivalen für diese Kulisse und 3D-Figur */
    ready: () => !!B, fits: (st) => MATCH.on && !!RIVALS[st] && want3d(),
    open(o) { try { open(o); } catch (e) { console.error(e); MATCH.on = false; try { drop(); } catch (x) { /* egal */ } G.phase = 'aus'; o.onFail(); } },
    active: () => G.phase !== 'aus', pause, close() { G.phase = 'aus'; G.paused = false; drop(); },
    back() { if (G.phase === 'rival') done(true); else pause(!G.paused); },
    frame(dt, ms) { if (!B) return; if (!G.paused) { if (!G.info) step(dt); else if (G.snap) step(1 / 60); } if (B) { B.render(); if (ms > 0 && ms < 250) B.watch(ms); } },
    step, kickoff, weiter, mische, me, judge, blocker, keeperX, doPass, doShot, doDive, doDodge, doChip, startTrick, can, tapSpot, scene, freePass, freeHold, freeKick, cutter, pad, HD, hitSpot, trickPress, trickLos, faellt, spots: SPOTS
  });
  /* Einblick für die Tests */
  Object.defineProperties(MATCH, { B: { get: () => B }, us: { get: () => us }, opp: { get: () => opp }, keeper: { get: () => keeper }, lv: { get: () => lv } });
}
