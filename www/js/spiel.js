/* KickMind – freies Spiel: ein durchgehendes Match, vier gegen vier plus Torwart, zwei kurze Halbzeiten.
   Käfig und Halle (ORTE in data.js, Kulissen in orte.js): kleineres Feld, drei gegen drei plus Torwart, rundum Bande.
   Läuft im Freundschaftsspiel (liga.js), an Spieltag 7 und 8 der Karriere (app.js) und im Pokalfinale (saison.js).
   Nutzt Buehne und Kicker (buehne.js) und die Klänge der App, hat aber eigene Regeln, Bedienung und Oberfläche.
   Maße in Metern. Wir greifen immer das Tor bei z = 0 an, der Gegner das Tor bei z = L.
   Tasten am PC: Pfeile oder WASD, Leertaste (Schuss, Grätsche), X (Pass, Flanke, Wechsel), C (Trick), Umschalt (Sprint), Escape (Pause).
   Tests ohne Bild: SPIEL.open({ st, stufe }), dann SPIEL.step(1 / 30) in einer Schleife. */
'use strict';

const SPIEL = (() => {
  const R = BALL_R, POST = GOAL_W / 2, HALB = 90, ROLL = 3.1, FALL = 9.8;
  /* Leicht, Mittel, Schwer: lauf/ball = Tempo ohne und mit Ball, aus = Ausholen vor der Grätsche, ruhe = Pause danach,
     druck = Ballverlust durch Bedrängen, tw/re = Tempo und Reaktion des Torwarts, sch = Schusslust, streu = Streuung, weich = Ausweichen vor deiner Grätsche, eng = Abstand beim Decken,
     rempel = Erfolg beim Anrempeln, trick = so oft fällt er auf deinen Trick herein, luft = gewinnt das Kopfballduell, artist = Kopfball oder Fallrückzieher nach seiner Flanke */
  const STUFEN = [
    { lauf: 4.65, ball: 4.2, aus: 0.56, ruhe: 2.3, druck: 0.7, tw: 6, re: 0.2, sch: 0.7, streu: 1.3, denk: 0.45, weich: 0.22, eng: 3, rempel: 0.22, trick: 0.88, luft: 0.12, artist: 0.3 },
    { lauf: 4.9, ball: 4.5, aus: 0.48, ruhe: 1.7, druck: 0.95, tw: 6.1, re: 0.185, sch: 0.66, streu: 1.05, denk: 0.3, weich: 0.38, eng: 2.5, rempel: 0.32, trick: 0.7, luft: 0.25, artist: 0.45 },
    { lauf: 5.0, ball: 4.55, aus: 0.4, ruhe: 1.3, druck: 1.15, tw: 6.3, re: 0.17, sch: 0.68, streu: 0.85, denk: 0.22, weich: 0.45, eng: 2.1, rempel: 0.42, trick: 0.64, luft: 0.38, artist: 0.6 }
  ];
  /* Zwischenstufen mischen, dazu die Eigenheiten des Rivalen (data.js) */
  function staerke(s, R) {
    const i = s < 1 ? 0 : 1, f = clamp(s, 0, 2) - i, q = Object.fromEntries(Object.keys(STUFEN[0]).map((k) => [k, lerp(STUFEN[i][k], STUFEN[i + 1][k], f)]));
    q.tw *= Math.sqrt(R.keeper || 1); q.aus *= Math.sqrt(R.press || 1); q.weich = Math.min(0.6, q.weich * Math.sqrt(R.feint || 1)); q.wucht = 1 / Math.sqrt(R.fly || 1); return q;
  }
  const UNS0 = { lauf: 4.9, tw: 5.3, re: 0.21, aus: 0.7, ruhe: 2.4, druck: 0.6, eng: 2.2, denk: 0.3, rempel: 0.2 };
  const TRICK = { seite: { n: 'Übersteiger', dur: 0.55 }, zurueck: { n: 'Sohlenzieher', dur: 0.5 }, tunnel: { n: 'Tunnel', dur: 0.5 } }, AKRO = 0.32, OBEN = 1.95, BREMS = 0.95; /* BREMS: Tempo entlang der Bande nach dem Aufprall */
  const G = { phase: 'aus', paused: false }, pad = { x: 0, y: 0, id: null, run: false, keys: {} };
  let box = null, U = null, B = null, opts = null, lv = STUFEN[1], alle = [], team = [[], []], b = null, ich = null, netze = [], bahn = null, werte = {}, rollen = ROLL;
  let UNS = UNS0, W = 12, L = 42, bande = null; /* Feldmaße; bande: der Eintrag aus ORTE, auf Rasen null */
  const cp = new THREE.Vector3(), cl = new THREE.Vector3();

  /* ---------- Hilfen ---------- */
  const auto = () => S.settings.wechsel, gegner = () => opts.rv || RIVALS[opts.st];
  const AUSWAERTS = ['#2f7fe8', '#ff8a3d', '#7a4fd4', '#e0394a']; /* wie in match.js, ohne Grün: das ginge auf dem kleinen Bild im Rasen unter */
  const vor = (t) => (t ? 1 : -1), torZ = (t) => (t ? L : 0), hoehe = (t, z) => (t ? z : L - z), zVon = (t, u) => (t ? u : L - u);
  const abst = (p, q) => Math.hypot(p.k.pos.x - q.x, p.k.pos.z - q.z), feld = (t) => team[t].filter((p) => !p.gk), torwartVon = (t) => team[t][team[t].length - 1], spitze = (t) => team[t].find((p) => p.i === 3), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
  const farb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, unter = (p, q) => { const x = farb(p), y = farb(q); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  const naechster = (liste, q) => liste.reduce((a, p) => (!a || abst(p, q) < abst(a, q) ? p : a), null);
  const wer = () => (b.own ? b.own.t : b.zu ? b.zu.t : b.last ? b.last.t : 0); /* Mannschaft am Ball */
  const angriff = () => (b.own ? b.own.t === 0 : !!b.zu && b.zu.t === 0);
  function stick() { let { x, y } = pad; const k = pad.keys; if (k.ArrowLeft || k.ArrowRight || k.ArrowUp || k.ArrowDown) { x = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0); y = (k.ArrowDown ? 1 : 0) - (k.ArrowUp ? 1 : 0); } const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l, 1] : [x, y, l]; }

  /* ---------- Oberfläche ---------- */
  const RING = (id, col) => `<svg viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="41" fill="none" stroke="#3b3e63" stroke-width="7"/><circle id="${id}" cx="46" cy="46" r="41" fill="none" stroke="${col}" stroke-width="7" pathLength="100" stroke-dasharray="0 100"/></svg>`;
  function oberflaeche() {
    box = el('div', '', `
      <div id="s-hud" hidden>
        <div class="m-board"><span id="s-home">${_t('Wir')}</span><span id="s-score">0:0</span><span id="s-away"></span><span id="s-min">1.</span></div>
        <canvas id="s-map" width="124" height="208" aria-hidden="true"></canvas>
        <div id="s-tag" class="m-tag free" hidden></div>
        <div id="s-stick" role="img" aria-label="${_t('Steuerknopf')}"><div id="s-base"><i id="s-knob"></i></div></div>
        <button id="s-run" class="m-key" type="button">${RING('s-run-ring', '#7fd0ff')}<span>${_t('Sprint')}</span></button>
        <button id="s-trick" class="m-key" type="button">${_t('Trick')}</button>
        <button id="s-b" class="m-key" type="button"></button>
        <button id="s-a" class="m-key" type="button">${RING('s-a-ring', '#4fe08a')}<span id="s-a-t"></span></button>
        <button id="s-pause" class="m-pausebtn" type="button" aria-label="${_t('Pause')}"><svg viewBox="0 0 18 18" aria-hidden="true"><rect x="3" y="2" width="4" height="14" rx="1"/><rect x="11" y="2" width="4" height="14" rx="1"/></svg></button>
      </div>
      <div class="m-vig" aria-hidden="true"></div><div id="s-flash" class="m-flash" aria-hidden="true"></div>
      <div id="s-wdh" class="m-replay" hidden>${_t('Wiederholung')}<small>${_t('Tippen zum Überspringen')}</small></div>
      <div id="s-shout" class="m-shout" aria-live="assertive" hidden></div>
      <div id="s-sheet" class="m-sheet" role="dialog" aria-labelledby="s-h" hidden>
        <p id="s-day" class="m-day"></p><h2 id="s-h"></h2><p id="s-line" class="m-line"></p><p id="s-perk" class="m-perk"></p><ul id="s-ex" class="m-steps"></ul><p id="s-stat"></p>
        <div id="s-wechsel"><span>${_t('Spielerwechsel')}</span><div class="seg" role="group" aria-label="${_t('Spielerwechsel')}"><button type="button" data-v="1">${_t('Automatisch')}</button><button type="button" data-v="0">${_t('Von Hand')}</button></div></div>
        <div id="s-fxrow" class="m-fxrow"><span>${_t('Geräusche')}</span><div id="s-fx" class="seg" role="group" aria-label="${_t('Geräusche')}"></div></div>
        <div id="s-kn"><button id="s-go" class="btn-main" type="button"></button><button id="s-back" class="btn-ghost" type="button"></button></div>
      </div>`);
    box.id = 's-box'; document.body.append(box);
    U = {}; for (const n of ['hud', 'score', 'min', 'map', 'tag', 'stick', 'base', 'knob', 'run', 'b', 'a', 'a-t', 'a-ring', 'run-ring', 'pause', 'flash', 'shout', 'wdh', 'sheet', 'day', 'h', 'line', 'ex', 'stat', 'wechsel', 'fxrow', 'fx', 'perk', 'trick', 'go', 'back', 'home', 'away']) U[n] = $('#s-' + n);
    bedienung();
  }
  function zettel(o) {
    U.day.textContent = o.day || ''; U.h.textContent = o.h; U.line.textContent = o.line || ''; U.line.hidden = !o.line; U.ex.innerHTML = (o.ex || []).map((x) => `<li><span>${x}</span></li>`).join(''); U.ex.hidden = !o.ex; U.stat.textContent = o.stat || ''; U.stat.hidden = !o.stat;
    U.sheet.classList.toggle('hilfe', !!o.ex); U.perk.textContent = o.perk || ''; U.perk.hidden = !o.perk; U.wechsel.hidden = !o.wechsel; wechselZeigen(); U.fxrow.hidden = !o.klang; if (o.klang) renderFx(); U.go.textContent = o.go; U.go.onclick = o.los; U.back.hidden = !o.zurueck; U.back.textContent = o.zurueck || ''; U.back.onclick = o.weg || null; U.sheet.hidden = false; U.sheet.scrollTop = 0; U.go.focus({ preventScroll: true });
  }
  const wechselZeigen = () => { for (const n of U.wechsel.querySelectorAll('button')) n.setAttribute('aria-pressed', String((n.dataset.v === '1') === auto())); };
  let rufT = 0;
  function ruf(txt, klein, sek) { U.shout.className = 'm-shout' + (klein ? ' small' : ''); U.shout.textContent = txt; U.shout.hidden = false; U.shout.style.animation = 'none'; void U.shout.offsetWidth; U.shout.style.animation = ''; rufT = sek || 1.1; }
  const blitz = (k) => { U.flash.className = 'm-flash'; void U.flash.offsetWidth; U.flash.className = 'm-flash ' + k; };

  function bedienung() {
    const at = (e) => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, grab = (n, e) => { e.preventDefault(); try { n.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } };
    let ox = 0, oy = 0, rad = 46;
    const zieh = (e) => { const p = at(e), dx = p.x - ox, dy = p.y - oy, l = Math.hypot(dx, dy) || 1, f = Math.min(1, l / rad); pad.x = f < 0.14 ? 0 : dx / l * f; pad.y = f < 0.14 ? 0 : dy / l * f; U.knob.style.transform = `translate(${dx / l * f * rad}px, ${dy / l * f * rad}px)`; };
    U.stick.addEventListener('pointerdown', (e) => {
      if (pad.id != null || G.paused) return; grab(U.stick, e); pad.id = e.pointerId; const p = at(e), q = box.getBoundingClientRect(), r = U.stick.getBoundingClientRect(), c = U.base.offsetWidth / 2;
      ox = clamp(p.x, c - 4, r.right - q.left); oy = clamp(p.y, r.top - q.top, r.bottom - q.top - c + 4); /* der Knopf rückt unter den Daumen */
      U.base.style.left = ox - c + 'px'; U.base.style.bottom = q.height - oy - c + 'px'; U.stick.classList.add('an'); zieh(e);
    });
    U.stick.addEventListener('pointermove', (e) => { if (e.pointerId === pad.id) zieh(e); });
    const aus = (e) => { if (e.pointerId === pad.id) stickLos(); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) U.stick.addEventListener(n, aus);
    const lauf = (on) => { pad.run = on; U.run.classList.toggle('an', on); }; U.run.addEventListener('pointerdown', (e) => { grab(U.run, e); if (!G.paused) lauf(true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) U.run.addEventListener(n, () => lauf(false));
    U.b.addEventListener('pointerdown', (e) => { e.preventDefault(); tasteB(); });
    U.a.addEventListener('pointerdown', (e) => { grab(U.a, e); tasteA(); }); U.a.addEventListener('pointerup', losA); U.a.addEventListener('pointercancel', () => { G.halt = -1; });
    U.trick.addEventListener('pointerdown', (e) => { grab(U.trick, e); trickAn(); }); U.trick.addEventListener('pointerup', trickLos); U.trick.addEventListener('pointercancel', () => { G.tr = null; });
    U.wechsel.addEventListener('click', (e) => { const n = e.target.closest('button'); if (!n) return; S.settings.wechsel = n.dataset.v === '1'; persist(); wechselZeigen(); });
    U.fx.addEventListener('click', (e) => { const n = e.target.closest('button'); if (n) setFx(n.dataset.v === '1'); });
    U.pause.addEventListener('click', pause); box.addEventListener('pointerdown', (e) => { if (G.phase === 'wdh' && !G.paused && G.rt > 0.3 && !e.target.closest('#s-pause, #s-sheet')) G.rt = 1e3; });
    box.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  function stickLos() { pad.id = null; pad.x = pad.y = 0; if (!U) return; U.stick.classList.remove('an'); U.knob.style.transform = ''; U.base.style.left = U.base.style.bottom = ''; }
  function losLassen() { stickLos(); pad.run = false; pad.keys = {}; G.halt = -1; G.tr = null; if (U) U.run.classList.remove('an'); }
  const TASTE = { a: 'ArrowLeft', d: 'ArrowRight', w: 'ArrowUp', s: 'ArrowDown' };
  function taste(e) {
    if (!box || !e.key || !U.sheet.hidden) return; const an = e.type === 'keydown', k = TASTE[e.key.toLowerCase()] || e.key;
    if (G.phase === 'wdh' && an && !e.repeat && (k === ' ' || k === 'Enter')) { if (G.rt > 0.3) G.rt = 1e3; e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (k.startsWith('Arrow')) { pad.keys[k] = an; e.preventDefault(); } else if (k === 'Shift') pad.run = an;
    else if (k === ' ') { e.preventDefault(); if (an && !e.repeat) tasteA(); else if (!an) losA(); } else if (k.toLowerCase() === 'x' && an && !e.repeat) tasteB(); else if (k.toLowerCase() === 'c') { if (an && !e.repeat) trickAn(); else if (!an) trickLos(); } else return;
    e.stopImmediatePropagation();
  }

  /* ---------- Aufbau ---------- */
  function aufbau() {
    const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); box.prepend(cv);
    const me = opts.me || figureOf(null), none = ITEM[DEFAULT_EQUIP.acc], RV = gegner(), GK = !!RV.goalie, kit = (pattern, c2) => Object.assign({}, ITEM[DEFAULT_EQUIP.kit], { pattern, c2 });
    const gast = AUSWAERTS.reduce((a, c) => (unter(c, me.jersey) > unter(a, me.jersey) ? c : a)); /* größter Abstand zum eigenen Trikot */
    const own = { jersey: me.jersey, shorts: me.shorts, kit: me.kit, acc: none }, away = { jersey: gast, shorts: '#33203a', kit: me.kit.pattern === 'plain' ? kit('hoops', '#f7f3e6') : kit('plain'), acc: none };
    B = new Buehne(cv, bande ? bande.scene : STAGES[opts.st].scene, me.ball, me.jersey, !!opts.rain, gast);
    platz();
    const F = (base, hair, hairCol, skin, number, gender) => new Kicker(B.scene, Object.assign({ hair, hairCol, skin, number, gender: gender || 'm' }, base), true);
    const tw = ['#ffd23f', '#ff7ac0', '#4fe08a', '#ff8a3c', '#8fd8ff'], fern = (weg) => tw.reduce((a, c) => { const m = (x) => Math.min(...weg.map((w) => unter(x, w))); return m(c) > m(a) ? c : a; });
    const t1 = fern([me.jersey, gast]), t2 = fern([me.jersey, gast, t1]), wart = (c) => ({ jersey: c, shorts: '#1b1a2e', kit: kit('plain'), acc: none }), n = [4, 11, 7, 5].filter((x) => x !== me.number);
    const wir = [() => F(own, 'zopf', '#6b3f22', '#e8b48c', n[0], 'f'), () => F(own, 'locken', '#2a1a16', '#8d5a35', n[1]), () => F(own, 'kurz', '#d9a441', '#f3d2b3', n[2]), () => new Kicker(B.scene, me, true), () => F(wart(t1), 'kurz', '#1f1613', '#c68654', 1)];
    const star = (base, no) => F(Object.assign({}, base, { acc: Object.assign({}, none, RV.look.acc) }), RV.look.hair, RV.look.hairCol, RV.look.skin, no, RV.gender);
    const die = [() => F(away, 'buzz', '#2a1a16', '#c68654', 4), () => F(away, 'dutt', '#c9682c', '#f3d2b3', 5, 'f'), () => F(away, 'iro', '#1c1a22', '#e0ac84', 6), () => (GK ? F(away, 'locken', '#1f1613', '#8d5a35', 9) : star(away, RV.num)), () => (GK ? star(wart(t2), 1) : F(wart(t2), 'kurz', '#6b3f22', '#e8b48c', 1))];
    team = [wir, die].map((ks, t) => ks.map((f, i) => (bande && i === 2 ? null : { k: f(), t, i, gk: i === 4, vx: 0, vz: 0, aus: 0, ruhe: 0, stun: 0, dash: 0, rem: 0, trickR: 0, tk: null, akro: null, denk: Math.random() * 0.4, ox: 0, oz: 0, wahl: Math.random() })).filter(Boolean)); alle = [...team[0], ...team[1]];
    G.farben = [me.jersey, gast]; G.kit = gast; const schild = (n, c) => { n.style.background = c; n.style.color = luminance(c) > 0.6 ? '#1b1a2e' : '#ffffff'; }; schild(U.home, me.jersey); schild(U.away, gast); U.away.textContent = RV.name.split(' ')[0];
    /* Weicher Schatten: der Torwart am eigenen Tor schaut in die andere Richtung, sein Schatten fällt beim Hechten sonst auf die falsche Seite */
    B.stepBlobs = function () { const Q = this.blob, m = this.bm; let c = 0; const put = (x, z, r) => { if (c < 12) Q.setMatrixAt(c++, m.makeScale(r, 1, r).setPosition(x, 0.016, z)); }; for (const k of this.figs) put(k.pos.x - Math.sin(k.roll) * Math.cos(k.yaw) * 0.8, k.pos.z, 1.05 / (1 + k.lift * 0.8)); const o = this.ball.position; put(o.x, o.z, 0.62 / (1 + o.y * 0.35)); Q.count = c; Q.instanceMatrix.needsUpdate = true; };
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (B && B.renderer.domElement === cv) kaputt(); });
  }
  /* Eigenes, kleineres Feld: die gemalten Linien der Bühne ausblenden, neue ziehen, zweites Tor dazu */
  function platz() {
    const T = THREE, S = B.scene, alt = S.children.filter((o) => o.isMesh && o.material.isMeshBasicMaterial && o.material.polygonOffsetFactor === -2); const kreide = alt[0].material; for (const o of alt) o.visible = false;
    const leg = (g, x, z) => { const m = new T.Mesh(g, kreide); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); S.add(m); }, linie = (x, z, w, d) => leg(new T.PlaneGeometry(w, d), x, z), D = 0.1;
    linie(0, 0, 2 * W + D, D); linie(0, L, 2 * W + D, D); linie(-W, L / 2, D, L); linie(W, L / 2, D, L); linie(0, L / 2, 2 * W, D);
    const kr = bande ? 2.6 : 4; leg(new T.RingGeometry(kr - 0.05, kr + 0.05, 48), 0, L / 2); leg(new T.CircleGeometry(0.16, 16), 0, L / 2);
    for (const s of [0, 1]) { const z = (u) => (s ? L - u : u); const s1 = bande ? 5 : 7, s2 = bande ? 5.4 : 7; linie(0, z(s1), 2 * s2, D); linie(-s2, z(s1 / 2), D, s1); linie(s2, z(s1 / 2), D, s1); leg(new T.CircleGeometry(0.12, 16), 0, z(6)); }
    const n1 = B.net, n = S.children.length; B.goal(); const neu = S.children.slice(n), g = new T.Group(); for (const o of neu) g.add(o); g.position.z = L; g.rotation.y = Math.PI; S.add(g); netze = [n1, B.net]; B.net = n1;
    if (bande) return;
    /* Eckfahnen */
    const st = new T.MeshStandardMaterial({ color: '#f4f1e6' }), tu = new T.MeshBasicMaterial({ color: '#ffd23f', side: T.DoubleSide, toneMapped: false });
    for (const x of [-W, W]) for (const z of [0, L]) { const m = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.2, 6), st), f = new T.Mesh(new T.PlaneGeometry(0.36, 0.26), tu); m.position.set(x, 0.6, z); f.position.set(x + 0.18 * -Math.sign(x), 1.05, z); S.add(m, f); }
  }
  function groesse() { if (!B || !box) return; const r = box.getBoundingClientRect(); if (r.width > 1 && r.height > 1) B.resize(r.width, r.height); }

  /* ---------- Ball ---------- */
  const neuerBall = (x, z) => ({ x, y: R, z, vx: 0, vy: 0, vz: 0, own: null, zu: null, last: null, sperr: null, sperrT: 0, schuss: null, hand: false, von: null, druck: 0, schutz: 0, t: 0 });
  /* Ein Stück freie Bewegung: fliegen, aufspringen, ausrollen */
  function flieg(o, h) {
    const z0 = o.z; o.x += o.vx * h; o.z += o.vz * h; if (bande) prall(o, z0);
    if (o.y > R + 0.001 || o.vy > 0) { o.vy -= FALL * h; o.y += o.vy * h; if (o.y <= R) { o.y = R; if (o.vy < -1.2) { o.vy *= -0.5; o.vx *= 0.86; o.vz *= 0.86; } else o.vy = 0; } }
    else { const s = Math.hypot(o.vx, o.vz), n = Math.max(0, s - rollen * h); if (s > 0) { o.vx *= n / s; o.vz *= n / s; } }
  }
  /* Bande: rundum springt der Ball zurück, nur das Tor ist offen. o.ab merkt sich den Aufprall für Klang und Ruf */
  const imTor = (o) => Math.abs(o.x) < POST - 0.04 && o.y < GOAL_H - 0.04;
  function prall(o, z0) {
    const X = W - R, e = bande.prall; if (Math.abs(o.x) > X) { const s = Math.sign(o.x); if (o.vx * s > 0.3) o.ab = { v: Math.abs(o.vx) }; o.x = s * Math.max(0, 2 * X - Math.abs(o.x)); if (o.vx * s > 0) o.vx *= -e; o.vz *= BREMS; }
    for (const s of [1, -1]) { const u = s > 0 ? o.z : L - o.z, u0 = s > 0 ? z0 : L - z0; if (u >= R || u0 < -0.05 || imTor(o)) continue; const ax = Math.abs(o.x), pf = ax < POST + 0.24 && o.y < GOAL_H + 0.24; if (o.vz * s < -0.3) o.ab = { v: Math.abs(o.vz), tor: s > 0 ? 0 : 1, pf, latte: pf && ax < POST - 0.04, ax }; const n = Math.max(R, 2 * R - u); o.z = s > 0 ? n : L - n; if (o.vz * s < 0) o.vz *= -e; o.vx *= BREMS; }
  }
  /* Pass über die Bande: Wo muss der Ball die Wand auf Seite s treffen, damit er bei (x1, z1) ankommt? */
  function bandenweg(x0, z0, x1, z1, s) {
    const X = s * (W - R), a = Math.abs(X - x0), c = Math.abs(X - x1); if (a < 0.8 || c < 0.8) return null; const D = a + BREMS * c / bande.prall, z = z0 + (z1 - z0) * a / D; return { x: X, z, a: Math.atan2(s * D, z1 - z0), len: Math.hypot(X - x0, z - z0) + Math.hypot(X - x1, z1 - z) };
  }
  /* Weg des freien Balls in den nächsten drei Sekunden, alle 0,1 s ein Punkt */
  function vorschau() { if (bahn) return bahn; const o = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz }; bahn = []; for (let i = 0; i < 30; i++) { bahn.push([o.x, o.z, o.y]); for (let j = 0; j < 3; j++) flieg(o, 1 / 30); } return bahn; }
  function abfang(p, v) { const w = vorschau(); for (let i = 0; i < w.length; i++) { const [x, z, y] = w[i]; if (y < 1.2 && Math.abs(x) < W + 0.5 && z > -0.5 && z < L + 0.5 && Math.hypot(p.k.pos.x - x, p.k.pos.z - z) <= v * i * 0.1 + 0.45) return { x, z, t: i * 0.1 }; } const e = w[w.length - 1]; return { x: clamp(e[0], -W, W), z: clamp(e[1], 0, L), t: 3 + Math.hypot(p.k.pos.x - e[0], p.k.pos.z - e[1]) / v }; }
  function frei(p, sek) { b.own = null; b.hand = false; b.sperr = p; b.sperrT = sek || 0.4; b.last = p || b.last; b.t = 0; b.druck = 0; b.zu = null; b.schuss = null; b.flanke = null; bahn = null; }
  /* Geht der Ball aufs Tor? Dann bekommt der Torwart Ort und Zeit, und es steht fest, ob er herankommt */
  function aufsTor() {
    b.schuss = null; if (Math.abs(b.vz) < 4) return; const t = b.vz > 0 ? 1 : 0, gk = torwartVon(1 - t), gz = gk.k.pos.z, ziel = torZ(t), o = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz }; let an = null;
    if ((gz - b.z) * b.vz <= 0) return;
    for (let i = 1; i <= 180; i++) {
      flieg(o, 1 / 60); if (!an && (o.z - gz) * vor(t) >= 0) an = { t: i / 60, x: o.x, y: o.y };
      if ((o.z - ziel) * vor(t) >= 0) {
        if (!an || Math.abs(o.x) > POST + 0.4 || o.y > GOAL_H + 0.35) return;
        const q = t ? UNS : lv, kx = gk.k.pos.x, dx = an.x - kx, frisch = G.half > 2 ? clamp(1 - (G.uhr - 40) / 80, 0.2, 1) : 1, weit = Math.min(2.8, 0.75 + Math.max(0, an.t - q.re) * q.tw) * frisch /* in der Verlängerung werden die Torhüter müde, so fällt sicher ein Tor */ - 0.3 * Math.max(0, an.y - 1.2);
        b.schuss = { t: 0, an: an.t, x: an.x, y: an.y, gk, kx, dx, haelt: Math.abs(dx) <= weit && !(gk.stun > 0), dur: Math.max(0.16, an.t - q.re), re: Math.min(q.re, an.t * 0.6) }; return;
      }
    }
  }
  function nehmen(p) {
    const vorher = b.last; if (p.t === 0 && vorher && vorher !== p && vorher.t === 0) G.stat[0].an++; b.own = p; b.von = null; b.zu = null; b.schuss = null; b.flanke = null; b.druck = 0; b.schutz = 0.45; b.vx = b.vy = b.vz = 0; b.hand = p.gk; bahn = null; p.haelt = 0; p.aus = 0; p.sch = 0; p.denk = p.t ? lv.denk : 0.3;
    if (p.t === 0) steuere(p); else if ((!vorher || vorher.t === 0) && (auto() || !ich || ich.gk)) steuere(naechsterVerteidiger());
    if (!vorher || vorher.t !== p.t) { G.stat[p.t].balls++; if (p.t === 0 && vorher && !p.gk) buzz(15); }
    b.last = p;
  }
  function kick(p) { p.k.shoot(); audio.kick(); if (Math.hypot(b.vx, b.vz) > 14) B.puff(p.k.pos.x, p.k.pos.z, 5); }

  /* Pass flach in den Lauf */
  function passe(p, m, fehler, wand) { /* wand: -1 oder 1, über die linke oder rechte Bande */
    if (G.ruh && G.ruh.art === 'einwurf') { einwerfen(p, m); return; }
    let zx = m.k.pos.x, zz = m.k.pos.z, v = 11; let weg = null; for (let i = 0; i < 3; i++) { weg = wand ? bandenweg(b.x, b.z, zx, zz, wand) : null; const d = weg ? weg.len * 1.25 : Math.hypot(zx - b.x, zz - b.z); v = clamp(8.5 + d * 0.55, 10, 19) * (p.t ? 1 : werte.denken); const t = d / (v * 0.86); zx = clamp(m.k.pos.x + m.vx * t * 0.8, -W + 0.8, W - 0.8); zz = clamp(m.k.pos.z + m.vz * t * 0.8, 1, L - 1); }
    if (wand) weg = bandenweg(b.x, b.z, zx, zz, wand); const a = (weg ? weg.a : Math.atan2(zx - b.x, zz - b.z)) + (fehler || 0) * gauss(); if (b.hand) { b.x = p.k.pos.x + Math.sin(a) * 0.6; b.z = p.k.pos.z + Math.cos(a) * 0.6; b.y = 0.5; } else b.y = R;
    frei(p, 0.45); b.zu = m; b.vx = Math.sin(a) * v; b.vz = Math.cos(a) * v; b.vy = 0; p.k.yawT = a; kick(p); G.ruh = null; G.stat[p.t].paesse++; if (p.t === 0) steuere(m);
  }
  /* Hoher Ball auf einen Punkt: Einwurf, Flanke, Abschlag. hoch = Höhe am Ziel */
  function wirf(p, x, z, T, hoch) { const y0 = b.y; frei(p, 0.6); b.vx = (x - b.x) / T; b.vz = (z - b.z) / T; b.vy = (hoch - y0 + 0.5 * FALL * T * T) / T; p.k.yawT = Math.atan2(b.vx, b.vz); G.ruh = null; bahn = null; }
  function einwerfen(p, m) {
    let x = m.k.pos.x, z = m.k.pos.z; const d0 = Math.hypot(x - b.x, z - b.z) || 1, d = Math.min(d0, 13), T = clamp(d / 10, 0.4, 1.2); x = clamp(b.x + (x - b.x) / d0 * d + m.vx * T * 0.6, -W + 1, W - 1); z = clamp(b.z + (z - b.z) / d0 * d + m.vz * T * 0.6, 1, L - 1);
    b.y = 1.95; b.x -= Math.sign(b.x) * 0.45; wirf(p, x, z, T, 0.5); b.zu = m; p.wurf = 0.35; audio.thud(); G.stat[p.t].paesse++; if (p.t === 0) steuere(m);
  }
  const strafraum = (t) => feld(t).filter((m) => m !== b.own && hoehe(t, m.k.pos.z) > L - (bande ? 10 : 15) && Math.abs(m.k.pos.x) < (bande ? 5 : 8));
  const flankeMoeglich = (p) => { p = p || b.own; return !!p && !p.gk && b.own === p && (Math.abs(b.x) > 5.5 || (G.ruh && G.ruh.art === 'ecke')) && hoehe(p.t, b.z) > L - (bande ? 8 : 13) && (!G.ruh || (G.ruh.art === 'ecke' && G.ruh.da)) && strafraum(p.t).length > 0; };
  function flanke(p) {
    const t = p.t, gz = torZ(t), foes = feld(1 - t), m = strafraum(t).reduce((a, q) => { const w = Math.hypot(q.k.pos.x * 0.7, Math.abs(q.k.pos.z - gz) - 6.5) - Math.min(2.5, Math.min(...foes.map((f) => abst(f, q.k.pos)))) * 0.8; return !a || w < a.w ? { q, w } : a; }, null).q;
    const o = m.k.pos; let x = clamp(o.x * 0.5, -2.4, 2.4), z = gz - vor(t) * clamp(Math.abs(o.z - gz), 5, 8.5); const dx = x - o.x, dz = z - o.z, w = Math.hypot(dx, dz) || 1, T = clamp(Math.hypot(x - b.x, z - b.z) / 11, 0.95, 1.4), k = Math.min(1, (T - 0.2) * 5.2 / w); x = o.x + dx * k; z = o.z + dz * k; if (Math.abs(z - gz) < 4.6) z = gz - vor(t) * 4.6;
    b.y = R; wirf(p, x, z, T, OBEN); p.k.shoot(); audio.kick(); b.zu = m; b.flanke = { x, z, T, t: 0, m, ki: t === 1 && Math.random() < lv.artist ? (Math.random() < 0.4 ? 'fall' : 'kopf') : null }; G.stat[t].paesse++; G.stat[t].flanken = G.stat[t].flanken + 1; if (t === 0) { steuere(m); ruf(_t('Flanke!'), true, 0.7); }
  }
  /* Kopfball oder Fallrückzieher: Der Körper setzt kurz vor dem Ball an, getroffen wird genau am höchsten sinnvollen Punkt */
  function akro(p, art) { const f = b.flanke, rest = f.T - f.t; p.akro = { art, t: Math.max(0, AKRO - rest), x0: p.k.pos.x, z0: p.k.pos.z, x: f.x, z: f.z, los: false }; p.vx = p.vz = 0; f.akro = true; p.k.yaw = p.k.yawT = (art === 'fall') === (p.t === 1) ? Math.PI : 0; }
  function flankeTick(h) {
    const f = b.flanke; if (!f) return; f.t += h; const p = f.m, rest = f.T - f.t; if (f.akro) return; if (b.zu !== p || rest < -0.12) { b.flanke = null; return; }
    let art = f.ki; if (p === ich && G.wunsch && !G.wunsch.pass) { const [, y, l] = stick(); art = l > 0.35 && y < -0.3 ? 'kopf' : 'fall'; }
    if (art && rest <= AKRO && Math.hypot(p.k.pos.x - f.x, p.k.pos.z - f.z) < 1.5) { akro(p, art); if (p === ich) G.wunsch = null; }
  }
  function akroTick(p, h) {
    const a = p.akro, o = p.k.pos, q = smooth(0, AKRO, a.t); a.t += h; o.x = lerp(a.x0, a.x, q); o.z = lerp(a.z0, a.z, q); p.vx = p.vz = 0; p.k.speed = 0;
    if (!a.los && a.t >= AKRO) { a.los = true; const f = naechster(feld(1 - p.t).filter((g) => !(g.stun > 0) && !g.gk), o); if (b.own || b.zu !== p) return;
      if (f && abst(f, o) < 1.15 && Math.random() < (p.t ? 0.25 : lv.luft)) { frei(f, 0.3); b.vx = gauss() * 4; b.vz = -vor(p.t) * rand(5, 9); b.vy = rand(1, 3); audio.thud(); if (p.t === 0) ruf(_t('Geklärt!'), true, 0.8); return; }
      const gk = torwartVon(1 - p.t), [sx] = p === ich ? stick() : [0], D = Math.hypot(b.x, b.z - torZ(p.t)), fall = a.art === 'fall', str = (0.3 + D * (fall ? 0.05 : 0.04)) / (p.t ? 1 : werte.timing), x = Math.abs(sx) > 0.3 ? Math.sign(sx) * 2.3 : gk.k.pos.x > 0 ? -2.1 : 2.1; schiesse(p, x + gauss() * str, clamp((fall ? 1.2 : 0.6) + gauss() * str * 0.6, 0.15, 3), fall ? 20 : 17); p.k.kick = -1; G.stat[p.t].akro = G.stat[p.t].akro + 1; if (fall) audio.crowdSwell(1, 2); if (p.t === 0) { ruf(fall ? _t('Fallrückzieher!') : _t('Kopfball!'), true, 1); buzz(30); } }
    if (a.t > (a.art === 'fall' ? 1.55 : 0.75)) p.akro = null;
  }
  /* Körperhaltungen, die es in der Szenen-Fassung nicht gibt. Läuft nach animate() */
  const misch = (c, P, w) => { for (const k in P) c[k] = lerp(c[k], P[k], w); };
  function haltung(p) {
    const k = p.k, c = k.cur, a = p.akro; if (!a) { if (k.schief) { k.schief = false; k.apply(); } }
    const wirft = G.ruh && G.ruh.art === 'einwurf' && G.ruh.p === p && G.ruh.da;
    if (wirft || p.wurf > 0) { const v = wirft ? 0 : 1 - p.wurf / 0.35; misch(c, { lsX: lerp(-3, -1.5, v), rsX: lerp(-3, -1.5, v), lsZ: 0.14, rsZ: -0.14, le: lerp(-0.7, -0.1, v), re: lerp(-0.7, -0.1, v), spX: lerp(-0.12, 0.35, v) }, 1); k.apply(); }
    if (p.stoss > 0) { misch(c, { spZ: 0.5 * p.stossS, lsZ: 0.7, rsZ: -0.7 }, Math.min(1, p.stoss * 4)); k.apply(); }
    if (!a) return; const t = a.t; k.schief = true;
    if (a.art === 'kopf') { const an = smooth(0, 0.22, t) * (1 - smooth(0.26, 0.34, t)), vorn = smooth(0.27, 0.35, t) * (1 - smooth(0.45, 0.7, t)); misch(c, { spX: -0.45, hdX: -0.4, lsZ: 1.1, rsZ: -1.1, lsX: 0.4, rsX: 0.4, lk: 1.3, rk: 1.3, lhX: 0.1, rhX: 0.1 }, an); misch(c, { spX: 0.6, hdX: 0.35, lsZ: 0.9, rsZ: -0.9, lsX: 0.5, rsX: 0.5, lk: 0.6, rk: 0.6 }, vorn); k.lift = 0.48 * Math.sin(Math.PI * clamp(t / 0.66, 0, 1)); k.apply(); return; }
    /* Fallrückzieher: abspringen, waagerecht in der Luft, rechtes Bein schlägt über den Kopf, auf dem Rücken landen, aufstehen */
    const s = vor(p.t), auf = smooth(1.05, 1.5, t), th = 1.75 * smooth(0.02, AKRO, t) * (1 - auf), hoch = t < AKRO ? lerp(0.8, 1.22, smooth(0, AKRO, t)) : t < 0.7 ? lerp(1.22, 0.24, Math.pow((t - AKRO) / (0.7 - AKRO), 2)) : lerp(0.24, 0.8, auf), schlag = smooth(0.16, AKRO, t) * (1 - smooth(0.5, 0.75, t)), luft2 = smooth(0, 0.15, t) * (1 - auf);
    misch(c, { lhX: -1.1, lk: 1.4, rhX: 0.2, rk: 1.5, lsZ: 1.5, rsZ: -1.5, lsX: 0.3, rsX: 0.3, le: -0.3, re: -0.3, spX: 0.15, spY: 0, hdX: 0.3 }, luft2); misch(c, { rhX: -1.9, rk: 0.05, ra: 0.4, lhX: -0.15, lk: 0.9 }, schlag); k.apply();
    /* um die Querachse durch die Hüfte kippen, Kopf zum Tor */
    k.root.rotation.set(s * th, k.yaw, 0); k.root.position.set(k.pos.x, hoch - 0.8 * Math.cos(th), k.pos.z - 0.8 * Math.sin(s * th)); if (t > 0.7 && !a.staub) { a.staub = true; B.puff(k.pos.x, k.pos.z, 8); audio.thud(); }
  }
  /* Weiter Abschlag des Torwarts, aus der Hand oder vom Boden */
  function abschlag(p) { const m = feld(p.t).reduce((a, q) => (!a || hoehe(p.t, q.k.pos.z) > hoehe(p.t, a.k.pos.z) ? q : a), null), T = 1.5; b.y = Math.max(R, Math.min(b.y, 0.5)); wirf(p, clamp(m.k.pos.x, -W + 2, W - 2), clamp(m.k.pos.z + m.vz * 0.5, 3, L - 3), T, 0.8); b.zu = m; p.k.shoot(); audio.kick(); G.stat[p.t].paesse++; if (p.t === 0) steuere(m); }

  /* ---------- Rempeln und Tricks ---------- */
  function rempeln(f, c) { /* f läuft in den Ballführenden c hinein */
    const dx = c.k.pos.x - f.k.pos.x, dz = c.k.pos.z - f.k.pos.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, hinten = Math.sin(c.k.yaw) * nx + Math.cos(c.k.yaw) * nz > 0.55, wucht = clamp((f.vx * nx + f.vz * nz) / 7, 0, 1); f.rem = f === ich ? 0.8 : 1.6;
    const q = (f === ich ? 0.42 + wucht * 0.35 - lv.weich * 0.4 : f.t ? lv.rempel : UNS.rempel) * (hinten ? 0.5 : 1); f.stoss = 0.3; f.stossS = Math.random() < 0.5 ? 1 : -1; audio.thud(); if (f === ich || c === ich) buzz(20); B.puff((f.k.pos.x + c.k.pos.x) / 2, (f.k.pos.z + c.k.pos.z) / 2, 4);
    if (Math.random() > q) { f.vx *= 0.3; f.vz *= 0.3; c.vx += nx * 1.2; c.vz += nz * 1.2; return; }
    c.stun = 0.55; c.sch = 0; c.vx = nx * 4.5; c.vz = nz * 4.5; c.stoss = 0.4; c.stossS = -f.stossS; if (f.t === 0) { G.stat[0].gewonnen++; if (f === ich) ruf(_t('Ball erobert!'), true, 0.6); }
    if (Math.random() < 0.75) nehmen(f); else { b.last = f; frei(f, 0.15); b.y = R; b.vx = nz * f.stossS * 3 + nx * 2; b.vz = -nx * f.stossS * 3 + nz * 2; } b.sperr = c; b.sperrT = 0.7;
  }
  const voraus = (p, f) => { const dx = f.k.pos.x - p.k.pos.x, dz = f.k.pos.z - p.k.pos.z, d = Math.hypot(dx, dz) || 1; return (Math.sin(p.k.yaw) * dx + Math.cos(p.k.yaw) * dz) / d > 0.55; };
  /* Trick halten merkt sich die Laufrichtung, ein Ruck am Steuerknopf wählt den Trick. Nur antippen: Tunnel, oder Übersteiger, wenn keiner davor steht */
  function trickAn() { if (G.paused || G.phase !== 'spiel' || !ich || b.own !== ich || ich.gk || G.ruh || ich.tk || ich.trickR > 0) return; const v = Math.hypot(ich.vx, ich.vz); G.tr = { a: v > 1 ? Math.atan2(ich.vx, ich.vz) : ich.k.yaw, t: 0 }; }
  function trickWahl(h) { const r = G.tr; if (!r) return; if (b.own !== ich || !ich || ich.gk) { G.tr = null; return; } r.t += h; const [x, y, l] = stick(); if (l > 0.5) { const v = Math.sin(r.a) * x + Math.cos(r.a) * y, q = -Math.cos(r.a) * x + Math.sin(r.a) * y; if (v / l < 0.7) { trick(v / l < -0.6 ? 'zurueck' : 'seite', q > 0 ? 1 : -1, r.a); return; } } if (r.t > 0.7) trickLos(); }
  function trickLos() { const r = G.tr; if (!r) return; G.tr = null; if (!ich || b.own !== ich || ich.gk || G.ruh || G.paused) return; const f = feld(1).filter((g) => abst(g, ich.k.pos) < 2.3 && voraus(ich, g)); if (f.length) trick('tunnel', 1, r.a); else { const n = naechster(feld(1), ich.k.pos), q = -Math.cos(r.a) * (n.k.pos.x - ich.k.pos.x) + Math.sin(r.a) * (n.k.pos.z - ich.k.pos.z); trick('seite', q > 0 ? -1 : 1, r.a); } }
  function trick(kind, sg, a) {
    const p = ich, T = TRICK[kind]; G.tr = null; G.halt = -1; p.tk = { kind, sg, a, t: 0, dur: T.dur, foe: kind === 'tunnel' ? naechster(feld(1).filter((f) => voraus(p, f)), p.k.pos) : null }; p.k.finte = { kind, sg, t: 0, dur: T.dur }; p.trickR = 2; b.schutz = Math.max(b.schutz, T.dur + 0.15); audio.tone(300, 420, 0.07, 0.05); buzz(10); G.stat[0].tricks++;
  }
  function trickTick(p, h) {
    const K = p.tk, u = K.t / K.dur; K.t += h; if (!K.wirkt && u > 0.3) { K.wirkt = true; let n = 0;
      for (const f of feld(1)) { const d = abst(f, p.k.pos); if (d > 2.7 || (K.kind === 'tunnel' && f !== K.foe) || f.stun > 0) continue; if (Math.random() < (f.aus > 0 || f.dash > 0 ? 1 : lv.trick * (K.kind === 'tunnel' ? 0.85 : 1))) { f.stun = 0.95; f.aus = f.dash = 0; f.vx *= 0.2; f.vz *= 0.2; n++; if (K.kind === 'tunnel') f.k.breit = 1; else { f.stoss = 0.5; f.stossS = K.sg; } } else if (K.kind === 'tunnel') { b.schutz = 0; p.tk = null; p.k.finte = null; p.stun = 0.35; nehmen(f); b.sperr = p; b.sperrT = 0.5; return; } }
      if (n) { G.stat[0].stehen++; ruf(_t(TRICK[K.kind].n) + '!', true, 0.8); B.mood.react('heim', 1.2); audio.crowdSwell(0.5, 1); } }
    let a = K.a, v = 5.5; if (K.kind === 'seite') { if (u < 0.45) v = 2.4; else { a = K.a - K.sg * 1.1; v = 7; } } else if (K.kind === 'zurueck') { if (u < 0.35) v = 0.6; else { a = K.a + Math.PI; v = 5.6; } } else v = 6.6;
    const f = 1 - Math.exp(-h * 14); p.vx += (Math.sin(a) * v - p.vx) * f; p.vz += (Math.cos(a) * v - p.vz) * f; ruecke(p, h); if (K.t >= K.dur) p.tk = null;
  }
  function schiesse(p, tx, ty, v) {
    const z = torZ(p.t), dx = tx - b.x, dz = z - b.z, d = Math.hypot(dx, dz) || 1, t = d / v; frei(p, 0.5); b.von = p; b.y = Math.max(b.y, R); b.vx = dx / t; b.vz = dz / t; b.vy = (ty - b.y + 0.5 * FALL * t * t) / t; p.k.yawT = Math.atan2(dx, dz); kick(p); G.ruh = null; G.stat[p.t].schuesse++; aufsTor(); if (b.schuss) G.stat[p.t].tor++;
  }
  /* Wer steht frei? Mit Richtung (Steuerknopf) zählt vor allem die Richtung */
  function passWahl(p, dir) {
    const foes = feld(1 - p.t); let best = null, s0 = -1e9;
    /* Wie frei ist der Weg von (x, z) um (dx, dz)? vor: Weg, den der Ball schon hinter sich hat */
    const gasse = (x, z, dx, dz, vorher) => { const d = Math.hypot(dx, dz) || 1; let g = 2; for (const f of foes) { const fx = f.k.pos.x - x, fz = f.k.pos.z - z, s = clamp((fx * dx + fz * dz) / (d * d), 0, 1); if (s <= 0.02 && !vorher) continue; g = Math.min(g, Math.hypot(fx - dx * s, fz - dz * s) / (0.7 + (vorher + s * d) / 13 * 2.2)); } return g; };
    const nimm = (s, m, frei, d, wand, weg) => { if (s > s0) { s0 = s; best = { m, s, frei, d, wand, weg }; } };
    for (const m of feld(p.t)) {
      if (m === p) continue; const dx = m.k.pos.x - b.x, dz = m.k.pos.z - b.z, d = Math.hypot(dx, dz); if (d < 2.5) continue; const bahnFrei = gasse(b.x, b.z, dx, dz, 0), raum = dz * vor(p.t) * 0.035;
      let s = Math.min(bahnFrei, 1.7) * 1.7 + raum - Math.max(0, d - 16) * 0.08; if (dir) s = s * 0.45 + (dx * dir[0] + dz * dir[1]) / d * 2.4; nimm(s, m, bahnFrei, d, 0, null);
      if (bande) for (const wand of [-1, 1]) {
        const w = bandenweg(b.x, b.z, m.k.pos.x, m.k.pos.z, wand); if (!w || w.len > 18 || w.z < 0.5 || w.z > L - 0.5) continue; const ax = w.x - b.x, az = w.z - b.z, l = Math.hypot(ax, az), f = Math.min(gasse(b.x, b.z, ax, az, 0), gasse(w.x, w.z, m.k.pos.x - w.x, m.k.pos.z - w.z, l));
        let q = Math.min(f, 1.7) * 1.7 + raum - Math.max(0, w.len - 16) * 0.08 - 1.1; if (dir) q = q * 0.45 + (ax * dir[0] + az * dir[1]) / l * 2.4; nimm(q, m, f, w.len, wand, w);
      }
    }
    return best;
  }

  /* ---------- Bewegung ---------- */
  function geh(p, x, z, v, h, blick, traege) {
    const dx = x - p.k.pos.x, dz = z - p.k.pos.z, d = Math.hypot(dx, dz), w = d < 0.06 ? 0 : Math.min(v, d * 5), f = 1 - Math.exp(-h * (traege || 8)); p.vx += ((d ? dx / d * w : 0) - p.vx) * f; p.vz += ((d ? dz / d * w : 0) - p.vz) * f; ruecke(p, h, blick);
  }
  const rand0 = () => (bande ? -0.35 : 1.2); /* so weit darf man über die Linie, an der Bande bleibt man davor */
  function ruecke(p, h, blick) {
    const o = p.k.pos, s = Math.hypot(p.vx, p.vz); o.x = clamp(o.x + p.vx * h, -W - rand0(), W + rand0()); o.z = clamp(o.z + p.vz * h, bande ? 0.3 : -0.6, L + (bande ? -0.3 : 0.6)); p.k.speed += (s - p.k.speed) * Math.min(1, h * 12);
    if (blick && s < 2.2) p.k.yawT = Math.atan2(blick.x - o.x, blick.z - o.z); else if (s > 0.5) p.k.yawT = Math.atan2(p.vx, p.vz);
  }
  function abstand() { /* niemand steht im anderen */
    for (let i = 0; i < alle.length; i++) for (let j = i + 1; j < alle.length; j++) {
      const p = alle[i], q = alle[j], dx = q.k.pos.x - p.k.pos.x, dz = q.k.pos.z - p.k.pos.z, d = Math.hypot(dx, dz); if (d >= 0.72 || p.akro || q.akro || (p.tk && p.tk.foe === q) || (q.tk && q.tk.foe === p) || p.k.act === 'hecht' || q.k.act === 'hecht') continue;
      const s = (0.72 - d) / 2, x = d > 0.01 ? dx / d : 1, z = d > 0.01 ? dz / d : 0; p.k.pos.x -= x * s; p.k.pos.z -= z * s; q.k.pos.x += x * s; q.k.pos.z += z * s;
      if (bande) for (const o of [p.k.pos, q.k.pos]) { o.x = clamp(o.x, -W + 0.35, W - 0.35); o.z = clamp(o.z, 0.3, L - 0.3); }
    }
  }
  /* Grätsche: kurzer Satz zum Ball. Daneben heißt: kurz am Boden */
  function graetsche(p) {
    if (p.dash > 0 || p.stun > 0 || p.ruhe > 0) return false; const vx = b.own ? b.own.vx : b.vx, vz = b.own ? b.own.vz : b.vz, x = b.x + vx * 0.14, z = b.z + vz * 0.14, d = Math.hypot(x - p.k.pos.x, z - p.k.pos.z) || 1;
    p.dash = 0.3; p.dx = (x - p.k.pos.x) / d; p.dz = (z - p.k.pos.z) / d; p.k.yawT = Math.atan2(p.dx, p.dz); p.k.reach(x, z); p.aus = 0; B.puff(p.k.pos.x, p.k.pos.z, 4);
    p.leer = false; const c = b.own; if (c && c.t === 1 && p.t === 0 && !c.sch && Math.random() < lv.weich) { const s = Math.random() < 0.5 ? 1 : -1; p.leer = true; c.vx += p.dz * s * 6; c.vz -= p.dx * s * 6; c.k.finte = { kind: 'seite', sg: s, t: 0, dur: 0.5 }; b.schutz = Math.max(b.schutz, 0.35); } return true;
  }
  function satz(p, h) {
    p.dash -= h; p.vx = p.dx * 7.6; p.vz = p.dz * 7.6; ruecke(p, h); const c = b.own;
    if (!p.leer && c !== p && !b.hand && b.y < 0.9 && !(c && (c.t === p.t || b.schutz > 0)) && !(G.ruh) && abst(p, b) < 0.9 && !(b.sperr === p && b.sperrT > 0)) {
      p.dash = 0; p.ruhe = 0.5; audio.kick(); if (c) { c.stun = 0.45; c.k.kick = -1; }
      if (Math.random() < 0.7) { nehmen(p); if (c) { b.sperr = c; b.sperrT = 0.6; } } else { b.last = p; frei(p, 0.25); b.y = R; b.vx = p.dx * 6 + gauss() * 2; b.vz = p.dz * 6 + gauss() * 2; }
      if (p.t === 0 && c) { G.stat[0].gewonnen++; B.mood.react('knapp', 1); } return;
    }
    if (p.dash <= 0) { const q = p.t ? lv : UNS; p.stun = p === ich ? 0.6 : 0.95; p.ruhe = p === ich ? 0.75 : q.ruhe; p.vx *= 0.3; p.vz *= 0.3; }
  }

  /* ---------- Torwart ---------- */
  function hecht(p, s) { /* m = 1: Blick ins Feld bei z = 0, -1 am anderen Tor. Dort sind links und rechts der Figur vertauscht */
    const k = p.k, m = p.t ? 1 : -1, t = s.t, sg = Math.sign(s.dx) || 1, d = Math.min(Math.abs(s.dx), 2.6), near = Math.abs(s.dx) < 0.75, hi = clamp(s.y, 0.3, 2.0), HAND = 1.1; if (k.act !== 'hecht') { k.act = 'hecht'; k.actT = 0; k.speed = 0; k.yaw = k.yawT = p.t ? 0 : Math.PI; } k.yawT = p.t ? 0 : Math.PI;
    const load = smooth(0, Math.max(0.05, s.re), t), q = clamp((t - s.re) / s.dur, 0, 1), after = Math.max(0, t - s.re - s.dur), hb = 0.8 + k.cur.y; k.jump = { sg: sg * m, near, load: load * (1 - smooth(0, 0.35, q)), fly: smooth(0, 0.4, q), land: smooth(0.12, 0.5, after), low: 1 - (hi - 0.3) / 1.7 }; p.sg = sg;
    if (near) { const up = smooth(1.35, 2, hi); k.pos.x = s.kx + sg * d * 0.8 * smooth(0, 1, q); k.roll = -sg * m * 0.12 * k.jump.fly * (1 - k.jump.land); k.lift = up * 0.3 * Math.sin(Math.PI * clamp((t - s.re) / (s.dur * 1.7), 0, 1)); return; }
    const voll = Math.min(lerp(0.92, 1.5, k.jump.low), Math.asin(Math.min(1, (d + 0.2) / HAND))), gy = clamp(hi - HAND * Math.cos(voll), 0.34, 1.35), gx = Math.max(0, d - Math.sin(voll) * HAND), turn = voll * Math.pow(smooth(-0.1, 1.05, q), 1.15), fall = Math.max(0, gy - 0.27), tf = Math.sqrt(2 * fall / FALL) + 0.02, down = clamp(after / tf, 0, 1);
    const hx = gx * Math.pow(q, 1.25) + 0.42 * (1 - Math.exp(-after * 4.5)) * (d > 1.2 ? 1 : 0.4), hy = q < 1 ? lerp(0.62, gy, q) + 0.34 * q * (1 - q) * (1 - 0.6 * k.jump.low) : gy - fall * down * down, a = lerp(turn, 1.46, smooth(0, tf + 0.08, after));
    k.roll = -sg * m * a; k.pos.x = s.kx + sg * (hx - Math.sin(a) * hb); k.lift = Math.max(0, hy - Math.cos(a) * hb); if (after > tf && !s.staub) { s.staub = true; B.puff(k.pos.x + sg * 0.9, k.pos.z, 8); }
  }
  function torwart(p, h) {
    const k = p.k, o = k.pos, eig = 1 - p.t, gz = torZ(eig), raus = vor(p.t), s = p.s, q = p.t ? lv : UNS;
    if (b.schuss && b.schuss.gk === p) { p.s = b.schuss; p.s.t += h; if (p.s.t > p.s.re * 0.3) hecht(p, p.s); else geh(p, o.x, o.z, 0, h, b);
      if (p.s.t >= p.s.an) { const c = p.s; b.schuss = null; if (c.haelt) pariert(p, c); } return; }
    if (s) { /* Bewegung ausklingen lassen, dann aufstehen */
      s.t += h; const liegt = s.re + s.dur + (Math.abs(s.dx) < 0.75 ? 0.25 : 0.75); if (s.t < s.re * 0.3) { p.s = null; return; }
      if (s.t < liegt) { hecht(p, s); return; }
      if (!s.auf) { s.auf = { r: k.roll, l: k.lift, hx: o.x + (p.sg || 1) * Math.sin(Math.abs(k.roll)) * 0.8, t: 0 }; k.act = 'bereit'; } const u = s.auf; u.t += h; const f = 1 - smooth(0, 0.4, u.t); k.roll = u.r * f; k.lift = u.l * f; o.x = u.hx - (p.sg || 1) * Math.sin(Math.abs(k.roll)) * 0.8;
      if (u.t >= 0.4) { p.s = null; k.roll = 0; k.lift = 0; k.jump = null; } return;
    }
    k.lean = 0;
    if (b.own === p) { k.act = 'lauf'; p.haelt += h; const spitze = { x: o.x * 0.5, z: gz + raus * 12 }; geh(p, o.x * 0.9, gz + raus * 2.2, 2, h, spitze);
      const auto = p.t ? 1.1 : 3.2; if (p.haelt > auto) { const w = passWahl(p); if (w && (w.frei > 0.8 || p.haelt > auto + 1.5)) passe(p, w.m, p.t ? 0.03 : 0, w.wand); } return; }
    const db = Math.hypot(b.x, b.z - gz), c = b.own, gefahr = c && c.t !== p.t;
    k.act = db < 17 ? 'bereit' : 'lauf';
    if (!c && !b.schuss && db < 8.5 && !(b.zu && b.zu.t === p.t)) { const w = abfang(p, 5.4), and = Math.min(...feld(eig).map((f) => abfang(f, 5).t)); if (w.t < and + 0.15 && Math.abs(w.z - gz) < 7.5 && Math.abs(w.x) < 7.5) { k.act = 'lauf'; geh(p, w.x, w.z, 5.4, h, b); return; } }
    if (gefahr && abst(p, b) < 1.0 && b.schutz <= 0 && !G.ruh) { nehmen(p); c.stun = 0.4; audio.save(); return; }
    const ein = gefahr && db < 8 && Math.abs(b.x) < 6 ? 2.6 : clamp(db * 0.09, 0.6, 1.7), tief = Math.max(1, Math.abs(b.z - gz)); geh(p, clamp(b.x * ein / Math.max(tief, ein + 0.5), -2.5, 2.5), gz + raus * ein, q.tw * 0.85, h, b); k.yawT = Math.atan2(b.x - o.x, b.z - o.z);
  }
  function pariert(p, s) {
    const v = Math.hypot(b.vx, b.vz), seite = Math.sign(s.x) || 1; audio.save(); G.stat[p.t].paraden++; B.mood.react(p.t ? 'gast' : 'heim', 1.6); if (p.t === 0) { ruf(_t('Gehalten!'), true, 0.9); buzz(30); } else if (v > 12) ruf(_t('Pariert!'), true, 0.8);
    if (Math.abs(s.dx) < 1.35 && v < 21 || v < 10) { b.last = p; nehmen(p); return; }
    const vz = vor(p.t); frei(p, 0.6); b.last = p; if (Math.abs(s.x) > 2 && Math.random() < 0.55) { b.vx = seite * 10; b.vz = -vz * 3.5; b.vy = 1.5; } else { b.vx = seite * rand(4, 7); b.vz = vz * rand(3, 6); b.vy = rand(0.5, 2.5); }
  }

  /* ---------- Mitspieler und Gegner ---------- */
  const klein = () => L / 42; /* Abstände der großen Wiese auf das kleine Feld umrechnen */
  function stellung(p, h) { /* Laufweg ohne Ball in der eigenen Mannschaft am Ball */
    const t = p.t, u0 = hoehe(t, b.z), c = b.own || b.zu; let u, x;
    if (bande) { /* drei Feldspieler: einer sichert, einer geht auf die freie Seite, die Spitze vorn */
      if (Math.abs(b.x) > 1.5) p.seite = -Math.sign(b.x); const se = p.seite || 1; if (b.hand && c) [u, x] = p.i === 0 ? [6.5, -se * 4.5] : p.i === 1 ? [10, se * 5.5] : [15, 0]; else [u, x] = p.i === 0 ? [Math.max(5.5, u0 - 5.5), -b.x * 0.35] : p.i === 1 ? [u0 + (c && c.i === 3 ? 5.5 : 2.5), se * (W - 2.6)] : [u0 + 6.5, Math.sin(G.zeit * 0.45 + p.wahl * 6) * 3.4];
    } else if ((b.hand && c) || (G.ruh && G.ruh.art === 'abstoss')) [u, x] = [[9, -5], [15, -8], [13, 8], [23, 0]][p.i];
    else if (G.ruh && G.ruh.art === 'ecke') [u, x] = [[L - 16, 0], [L - 5, -3], [L - 9, 3.5], [L - 4.5, 1.2]][p.i];
    else if (c && Math.abs(b.x) > 5 && u0 > L - 15) { /* Ball außen: in den Strafraum laufen, einer sichert */ const s = -Math.sign(b.x); [u, x] = p.i === 0 ? [L - 17, 0] : p.i === 3 || (c.i === 3 && p.i === (s < 0 ? 1 : 2)) ? [L - 6.5, s * 0.8] : [L - 8, s * 3.6]; if (p.i !== 0 && Math.abs(x - b.x) < 3) x += s * 3; }
    else { const spitze = c && c.i === 3; [u, x] = [[Math.max(8, u0 - 7), -b.x * 0.35], [u0 + (spitze ? 6.5 : 3.5), -7.6], [u0 + 4.5, 7.6], [u0 + 8.5, Math.sin(G.zeit * 0.45 + p.wahl * 6) * 4]][p.i]; }
    p.denk -= h; if (p.denk <= 0) { /* aus fünf Stellen die mit der freiesten Passbahn */
      p.denk = 0.5 + Math.random() * 0.4; let s0 = -1e9; const foes = feld(1 - t);
      for (const [ax, au] of [[0, 0], [2.4, 1.5], [-2.4, 1.5], [1.6, -2.6], [-1.6, -2.6]]) { const qx = clamp(x + ax, -W + 1.2, W - 1.2), qz = zVon(t, clamp(u + au, 4, L - 4)), dx = qx - b.x, dz = qz - b.z, d = Math.hypot(dx, dz) || 1; let f0 = 3; for (const f of foes) { const s = clamp(((f.k.pos.x - b.x) * dx + (f.k.pos.z - b.z) * dz) / (d * d), 0, 1); f0 = Math.min(f0, Math.hypot(f.k.pos.x - b.x - dx * s, f.k.pos.z - b.z - dz * s) + (s > 0.9 ? 0 : 0.4)); } const s = f0 - Math.hypot(ax, au) * 0.12 + (ax === p.ox ? 0.4 : 0); if (s > s0) { s0 = s; p.nx = ax; p.nz = au; } } p.ox = p.nx; p.oz = p.nz;
    }
    const zx = clamp(x + p.ox, -W + 1.2, W - 1.2), zz = zVon(t, clamp(u + p.oz, 4, L - 4)), d = Math.hypot(zx - p.k.pos.x, zz - p.k.pos.z); geh(p, zx, zz, (t ? lv.lauf : UNS.lauf) * (d > 4 ? 1.1 : 0.75), h, b, 5);
  }
  function decken(p, h, frei) { /* zwischen Gegenspieler und eigenem Tor bleiben */
    const t = p.t, gz = torZ(1 - t), v = t ? lv.lauf : UNS.lauf; let x, z; const m = frei.get(p);
    if ((b.hand && b.own && b.own.t !== t) || (G.ruh && G.ruh.art === 'abstoss')) { const u = [10, 16, 16, 24][p.i] * klein(); x = [0, -6, 6, 0][p.i]; z = zVon(t, u); }
    else if (m) { const o = m.k.pos, dx = -o.x, dz = gz - o.z, d = Math.hypot(dx, dz) || 1, r = Math.min((t ? lv : UNS).eng, d * 0.4); x = o.x + dx / d * r + (b.x - o.x) * 0.08; z = o.z + dz / d * r + (b.z - o.z) * 0.08; }
    else { x = b.x * 0.4; z = lerp(b.z, gz, 0.5); }
    geh(p, x, z, v * 1.05, h, b, 6);
  }
  function presse(p, h) { /* der Mann am Ball: stellen, ausholen, grätschen */
    const c = b.own; if (!c || c.t === p.t) { p.aus = 0; geh(p, b.x, b.z, UNS.lauf, h, b); return; } /* Ball ist in diesem Bild schon weg */
    const q = p.t ? lv : UNS, gz = torZ(1 - p.t), d = abst(p, b), ernst = p.t === 1 || Math.abs(b.z - gz) < 13;
    if (p.aus > 0) { p.aus -= h; geh(p, b.x, b.z, q.lauf * 0.55, h, b); if (p.aus <= 0) { p.aus = 0; if (d < 2.6) graetsche(p); } return; }
    if (ernst && d < 1.75 && p.ruhe <= 0 && b.schutz <= 0) { p.aus = q.aus; return; }
    const dx = -c.k.pos.x, dz = gz - c.k.pos.z, l = Math.hypot(dx, dz) || 1, r = p.ruhe > 0 ? 1.6 : ernst ? 0.9 : 1.9; geh(p, c.k.pos.x + c.vx * 0.3 + dx / l * r, c.k.pos.z + c.vz * 0.3 + dz / l * r, q.lauf * 1.12, h, b);
  }
  function traeger(p, h) { /* Gegner am Ball: schießen, abspielen oder dribbeln */
    const o = p.k.pos, t = p.t, z0 = torZ(t), D = Math.hypot(o.x, z0 - o.z), foes = team[1 - t], nah = Math.min(...feld(1 - t).map((f) => (f.stun > 0 ? 9 : abst(f, o))));
    if (p.sch > 0) { p.sch -= h; geh(p, o.x, o.z + vor(t), 1.4, h); if (p.sch <= 0) { p.sch = 0; const gk = torwartVon(1 - t), ecke = Math.random() < 0.75 ? (gk.k.pos.x > 0 ? -1 : 1) : (gk.k.pos.x > 0 ? 1 : -1), str = lv.streu * (0.22 + D * 0.035); schiesse(p, ecke * 2.35 + gauss() * str, clamp(0.4 + Math.random() * 1.3 + gauss() * str * 0.4, 0.2, 3), rand(17, 21) * lv.wucht); } return; }
    p.denk -= h;
    if (p.denk <= 0) {
      p.denk = lv.denk * rand(0.7, 1.3); const w = passWahl(p);
      if (D < (bande ? 12 : 15) && Math.abs(o.x) < 4 + Math.abs(z0 - o.z) * 0.8 && Math.random() < (D < 6 ? 0.9 : lv.sch * (1.05 - D / 16))) { p.sch = 0.3; return; }
      if (flankeMoeglich(p) && Math.random() < 0.3) { flanke(p); return; }
      if (w && w.frei > 0.85 && Math.random() < (nah < 2.4 ? 0.62 : (w.m.k.pos.z - o.z) * vor(t) > 3 ? 0.2 : 0.05)) { passe(p, w.m, 0.045 * lv.streu, w.wand); return; }
      const ziel = Math.atan2(-o.x * 0.8, (z0 - o.z) || 1); let best = 1e9; for (let i = -4; i <= 4; i++) { const a = ziel + i * 0.36, dx = Math.sin(a), dz = Math.cos(a); let k = Math.abs(i) * 0.32 + Math.max(0, Math.abs(o.x + dx * 3) - W + 1) * 1.2; for (const f of foes) { const fx = f.k.pos.x - o.x, fz = f.k.pos.z - o.z, s = clamp(fx * dx + fz * dz, 0, 4), e = Math.hypot(fx - dx * s, fz - dz * s); if (e < 1.6) k += (1.6 - e) * (1.7 - s * 0.3); } if (k < best) { best = k; p.weg = a; } }
    }
    const a = p.weg == null ? Math.atan2(-o.x, z0 - o.z) : p.weg; geh(p, o.x + Math.sin(a) * 3, o.z + Math.cos(a) * 3, lv.ball, h, null, 6);
  }
  function naechsterVerteidiger() { return feld(0).reduce((a, p) => { const w = (q) => abst(q, b) + (q.k.pos.z < b.z - 1 ? 2.5 : 0) + (q.stun > 0 ? 3 : 0); return !a || w(p) < w(a) ? p : a; }, null); }
  function steuere(p) { if (!p || p === ich) return; ich = p; G.halt = -1; G.idle = 0; }

  function ki(h) {
    const c = b.own, am = wer(), jagd = [null, null];
    if (!c) for (const t of [0, 1]) jagd[t] = b.zu && b.zu.t === t ? b.zu : feld(t).filter((p) => p !== ich && !(p.stun > 0) && !(b.sperr === p && b.sperrT > 0)).reduce((a, p) => { const w = abfang(p, t ? lv.lauf : UNS.lauf).t; return !a || w < a.w ? { p, w } : a; }, null);
    /* Gegenspieler verteilen, der gefährlichste zuerst */
    const paar = new Map(), frei = new Map(); let druck = null, sichert = null;
    for (const t of [0, 1]) {
      if (am === t && c) continue; let rest = feld(t).filter((p) => !(p.stun > 0)); if (c && c.t !== t && !c.gk) { const ohne = rest.filter((p) => p !== ich), n = naechster(ohne, b); if (n && (t === 1 || !ich || abst(ich, b) > 1.2)) { druck = n; } rest = rest.filter((p) => p !== n); if (t === 0) rest = rest.filter((p) => p !== ich); }
      const gz = torZ(1 - t); if (druck && druck.t === t && Math.hypot(b.x, b.z - gz) < 17) { const n = naechster(rest, { x: b.x * 0.7, z: lerp(b.z, gz, 0.3) }); if (n && rest.length > 1) { sichert = n; rest = rest.filter((p) => p !== n); } }
      const foes = feld(1 - t).filter((f) => f !== c).sort((x, y) => Math.abs(x.k.pos.z - gz) - Math.abs(y.k.pos.z - gz)); for (const f of foes) { const n = naechster(rest, f.k.pos); if (!n) break; frei.set(n, f); rest = rest.filter((p) => p !== n); }
    }
    for (const p of alle) {
      p.ruhe = Math.max(0, p.ruhe - h); p.k.stance = 0; p.rem -= h; p.trickR -= h; p.wurf = Math.max(0, (p.wurf || 0) - h); p.stoss = Math.max(0, (p.stoss || 0) - h);
      if (p.akro) { akroTick(p, h); continue; } if (p.k.breit && !(p.stun > 0)) p.k.breit = 0;
      if (p.stun > 0) { p.stun -= h; p.vx *= 1 - h * 6; p.vz *= 1 - h * 6; ruecke(p, h, b); continue; }
      if (p.dash > 0) { satz(p, h); continue; }
      if (G.ruh && G.ruh.p === p) { ausfuehren(p, h); continue; }
      if (p.gk) { torwart(p, h); continue; }
      if (p === ich) { selbst(p, h); continue; }
      if (p === c) { traeger(p, h); continue; }
      if (b.flanke && b.flanke.m === p) { geh(p, b.flanke.x, b.flanke.z, 6.4, h, b); continue; }
      if (!c) { const j = jagd[p.t], q = j && (j.p || j); if (q === p && (!b.zu || b.zu === p || b.t > (p.t ? lv : UNS).denk)) { const w = abfang(p, p.t ? lv.lauf : UNS.lauf); geh(p, w.x, w.z, (p.t ? lv.lauf : UNS.lauf) * 1.1, h, b); continue; } }
      if (am === p.t) stellung(p, h); else { p.k.stance = 1; if (p === druck && !G.ruh) presse(p, h); else if (p === sichert && c) { p.aus = 0; const gz = torZ(1 - p.t), d = Math.hypot(b.x, b.z - gz) || 1, r = Math.min(3, d * 0.45); geh(p, b.x - b.x / d * r, b.z + (gz - b.z) / d * r, (p.t ? lv.lauf : UNS.lauf) * 1.1, h, b); } else { p.aus = 0; decken(p, h, frei); } }
      if (G.ruh && G.ruh.p.t !== p.t) wegHalten(p);
    }
  }
  function wegHalten(p) { const r = G.ruh.art === 'anstoss' ? 4.2 : 3.6, dx = p.k.pos.x - G.ruh.x, dz = p.k.pos.z - G.ruh.z, d = Math.hypot(dx, dz) || 1; if (d < r) { const s = Math.min(0.12, r - d); p.k.pos.x = clamp(p.k.pos.x + dx / d * s, -W, W); p.k.pos.z = clamp(p.k.pos.z + dz / d * s, 0, L); } if (G.ruh.art === 'anstoss') { const m = L / 2 + (p.t ? -0.4 : 0.4); p.k.pos.z = p.t ? Math.min(p.k.pos.z, m) : Math.max(p.k.pos.z, m); } }

  /* ---------- Du ---------- */
  function selbst(p, h) {
    if (p.tk) { if (b.own === p) { trickTick(p, h); return; } p.tk = null; p.k.finte = null; }
    if (b.flanke && b.zu === p) { geh(p, b.flanke.x, b.flanke.z, 6.4, h, b); G.idle = 0; return; }
    const [sx, sy, sl] = stick(), ball = b.own === p; G.idle = sl > 0.2 ? 0 : (G.idle || 0) + h;
    if (b.zu === p && !ball) { const w = abfang(p, 6.2); geh(p, w.x, w.z, 6.2, h, b); return; } /* Pass kommt: dem Ball entgegen */
    if (!ball && G.idle > 0.9 && b.own && b.own.t === 1 && !b.own.gk && !G.ruh) { const c = b.own, dx = -c.k.pos.x, dz = L - c.k.pos.z, d = Math.hypot(dx, dz) || 1; p.k.stance = 1; geh(p, c.k.pos.x + dx / d * 1.3, c.k.pos.z + dz / d * 1.3, UNS.lauf, h, b); return; } /* Daumen weg: er stellt den Gegner von allein */
    const will = pad.run && sl > 0.4 && G.luft > 0.02 && !G.leer, v = (will ? (ball ? 6.1 : 7.1) : ball ? 4.8 : 5.5) * werte.reaktion; if (will) { G.luft = Math.max(0, G.luft - h * 0.24 / werte.konzentration); if (G.luft <= 0.02) G.leer = true; } 
    const f = 1 - Math.exp(-h * (will ? 6 : 10)); p.vx += (sx * v - p.vx) * f; p.vz += (sy * v - p.vz) * f; if (!ball && !angriff()) p.k.stance = 1; ruecke(p, h, ball ? null : b); p.sprint = will;
  }
  function tasteA() {
    if (G.paused || G.phase !== 'spiel') return;
    if (angriff()) { if (ich && ich.gk && b.own === ich) { if (!G.ruh || G.ruh.da) abschlag(ich); return; } if (G.ruh && G.ruh.p === ich) { tasteB(); return; } if (ich && ich.tk) return; if (b.flanke && b.zu === ich) { G.wunsch = { c: 0.4, t: 2 }; return; } G.halt = 0; return; }
    if (ich && !ich.gk) graetsche(ich);
  }
  function losA() { if (!(G.halt >= 0)) return; const c = clamp(G.halt / 0.7, 0, 1); G.halt = -1; if (G.paused || G.phase !== 'spiel') return; if (b.own === ich && b.own && !G.ruh) schuss(c); else if (b.zu && b.zu === ich) G.wunsch = { c, t: 1.2 }; }
  function schuss(c) {
    const p = ich, [sx] = stick(), gk = torwartVon(1), D = Math.hypot(b.x, b.z), eng = Math.min(...feld(1).map((f) => abst(f, b))) < 1.3, str = (0.24 + D * 0.05 + (eng ? 0.3 : 0)) * (c > 0.94 ? 1.7 : 1);
    const x = Math.abs(sx) > 0.25 ? clamp(sx * 1.25, -1, 1) * 2.6 : gk.k.pos.x > b.x * 0.12 ? -2.5 : 2.5; schiesse(p, x + gauss() * str, Math.max(0.2, 0.35 + c * 1.65 + gauss() * str * 0.45), (17 + c * 5.5) * werte.augehand); buzz(20);
  }
  function tasteB() {
    if (G.paused || G.phase !== 'spiel') return; const [sx, sy, sl] = stick();
    if (b.own && b.own.t === 0) { if (G.ruh && !G.ruh.da) return; if (b.own.tk) return; if (flankeMoeglich() && !(sl > 0.4 && sy > 0.5)) { flanke(b.own); return; } const w = passWahl(b.own, sl > 0.25 ? [sx / sl, sy / sl] : null); if (w) passe(b.own, w.m, 0, w.wand); return; }
    if (b.zu && b.zu.t === 0) { G.wunsch = { pass: true, t: 1.2 }; return; }
    /* Wechsel: der nächste am Ball, der nicht schon gesteuert wird */
    const n = naechster(feld(0).filter((p) => p !== ich && !(p.stun > 0) && !p.akro), b); if (n) { steuere(n); G.fest = 1.6; }
  }
  function wechselAuto(h) {
    G.fest = Math.max(0, (G.fest || 0) - h); if (angriff() || G.ruh) return; const n = naechsterVerteidiger(); if (!ich || ich.gk) { steuere(n); return; } if (!auto() || G.fest > 0 || ich.akro) return; if (!n || n === ich || ich.dash > 0 || ich.stun > 0) return;
    const d = abst(ich, b), e = abst(n, b); if (d > e + (G.idle > 0.5 ? 1.2 : 2.6)) { steuere(n); G.fest = 0.6; }
  }

  /* ---------- Ruhende Bälle ---------- */
  function ruhe(art, t, x, z) {
    frei(null, 0); b.von = null; b.x = x; b.z = z; b.y = R; b.vx = b.vy = b.vz = 0; for (const p of alle) { p.aus = 0; p.sch = 0; } G.wunsch = null; G.halt = -1;
    for (const q of alle) { q.tk = null; q.k.finte = null; } G.tr = null; const p = art === 'anstoss' ? spitze(t) : art === 'abstoss' ? torwartVon(t) : naechster(feld(t).filter((q) => art !== 'ecke' || q.i !== 3), b); G.ruh = { art, t: 0, p, x, z, da: false }; b.last = p; b.zu = null; if (t === 0) steuere(p); else if (auto() || !ich || ich.gk) steuere(naechsterVerteidiger());
  }
  function ausfuehren(p, h) {
    const r = G.ruh, mx = r.art === 'anstoss' || r.art === 'abstoss' ? 0 : Math.sign(r.x) * (r.art === 'einwurf' ? 0.35 : 0.55), mz = r.art === 'anstoss' || r.art === 'abstoss' ? -vor(p.t) * 0.55 : r.art === 'ecke' ? (r.z < 1 ? -0.3 : 0.3) : 0; r.t += h;
    if (!r.da) { geh(p, r.x + mx, r.z + mz, 7.4, h, r); if (Math.hypot(p.k.pos.x - r.x - mx, p.k.pos.z - r.z - mz) < 0.3 || r.t > 3) { r.da = true; r.t = 0; b.own = p; b.last = p; b.druck = 0; b.schutz = 0.6; } return; }
    geh(p, r.x + mx, r.z + mz, 2, h, { x: r.x - mx * 9, z: r.art === 'anstoss' || r.art === 'abstoss' ? torZ(p.t) : r.z + (torZ(p.t) - r.z) * 0.15 }); b.schutz = 0.6;
    if (p.t === 0 && r.art === 'anstoss' && stick()[2] > 0.3) { G.ruh = null; return; } if (r.t > (p.t ? 1.1 : 5)) { if (r.art === 'ecke' && strafraum(p.t).length && (p.t === 0 || Math.random() < 0.8)) { flanke(p); return; } if (r.art === 'abstoss' && Math.random() < 0.35) { abschlag(p); return; } const w = passWahl(p); if (w) passe(p, w.m, p.t ? 0.03 : 0, w.wand); }
  }
  function draussen() { /* Aus, Ecke, Abstoß, Pfosten, Tor */
    if (G.ruh || b.hand || G.phase !== 'spiel') return false; if (b.own) { if (Math.abs(b.x) <= W + R && b.z >= -R && b.z <= L + R) return false; const c = b.own; c.tk = null; c.k.finte = null; frei(c, 0.2); } /* auch am Fuß kann der Ball ins Aus oder ins Tor gehen */
    if (bande) { for (const t of [0, 1]) if ((b.z - torZ(t)) * vor(t) >= 0 && imTor(b)) { tor(t); return true; } return false; }
    if (Math.abs(b.x) > W + R) { const t = 1 - (b.last ? b.last.t : 0); audio.whistle('short'); ruf(_t('Einwurf'), true, 0.8); ruhe('einwurf', t, Math.sign(b.x) * W, clamp(b.z, 1.2, L - 1.2)); return true; }
    for (const t of [0, 1]) { /* t greift dieses Tor an */
      const z = torZ(t), s = vor(t); if ((b.z - z) * s < 0) continue; const ax = Math.abs(b.x);
      if (ax < POST - 0.04 && b.y < GOAL_H - 0.04) { tor(t); return true; }
      if (ax < POST + 0.24 && b.y < GOAL_H + 0.24) { b.z = z - s * 0.05; b.vz = -s * Math.max(3, Math.abs(b.vz) * 0.5); if (ax >= POST - 0.04) b.vx = -Math.sign(b.x) * Math.abs(b.vx) * 0.4 + gauss() * 2; else b.vy = -2; b.schuss = null; b.zu = null; bahn = null; audio.post(); B.mood.react('knapp', 1.6); ruf(ax >= POST - 0.04 ? _t('Pfosten!') : _t('Latte!'), true, 1); return false; }
      if ((b.z - z) * s < R) continue; audio.whistle('short'); const l = b.last ? b.last.t : t;
      if (l !== t) { ruf(_t('Ecke'), true, 0.9); ruhe('ecke', t, Math.sign(b.x || 1) * (W - 0.25), z - s * 0.25); } else { if (b.last && ax < POST + 2.5) { audio.miss(); B.mood.react('knapp', 1.2); } G.ruh = null; const gk = torwartVon(1 - t); if (gk.s) { gk.s = null; gk.k.act = 'lauf'; gk.k.roll = gk.k.lift = 0; gk.k.jump = null; gk.k.pos.x = clamp(gk.k.pos.x, -2, 2); } ruf(_t('Abstoß'), true, 0.8); ruhe('abstoss', 1 - t, 0, z - s * 4.5); }
      return true;
    }
    return false;
  }
  function abprall(a) { /* Der Ball ist gegen die Bande oder das Gestänge geprallt */
    if (a.pf) { b.schuss = null; b.zu = null; audio.post(); B.mood.react('knapp', 1.6); ruf(a.latte ? _t('Latte!') : _t('Pfosten!'), true, 1); return; }
    if (a.v > 1.5) audio.thud(clamp(a.v / 40, 0.06, 0.4), bande.ton); if (a.tor != null) { b.schuss = null; if (a.v > 11 && a.ax < POST + 2.5 && b.last && b.last.t === a.tor) { audio.miss(); B.mood.react('knapp', 1.2); } }
  }
  function tor(t) {
    G.stand[t]++; G.torZeit = G.zeit; const p = b.last && b.last.t === t ? b.last : b.von && b.von.t === t ? b.von : null; /* abgefälscht zählt für den Schützen */ G.phase = 'tor'; G.t = 0; U.hud.classList.add('tor'); G.held = p || naechster(feld(t), b); G.torT = t; b.schuss = null; b.zu = null; G.ruh = null; G.halt = -1; G.wunsch = null; U.score.textContent = G.stand.join(':'); B.score(G.stand.join(':'));
    G.log.push({ t, min: minute(), eigen: !p }); audio.crowdSwell(1, 3); audio.mood(clamp(G.stand[0] - G.stand[1], -1, 1));
    if (t === 0) { audio.goal(); ruf(_t('TOR!'), false, 2.2); blitz('go'); B.burst(); B.mood.react('heim', 4); buzz([30, 40, 80]); } else { audio.conceded(); ruf(p ? _t('Gegentor') : _t('Eigentor'), true, 1.8); blitz('bad'); B.mood.react('gast', 3.5); buzz(140); }
    b.flanke = null; for (const q of alle) { q.aus = q.dash = q.stun = q.sch = 0; }
  }

  /* ---------- Ablauf ---------- */
  const minute = () => (G.half > 2 ? Math.min(120, 91 + Math.floor(G.uhr / 3)) : Math.min(G.half * 45, Math.floor((G.half - 1) * 45 + G.uhr / HALB * 45) + 1));
  function aufstellen(t) { /* Anstoß für Mannschaft t */
    const M = L / 2, P = [[0, 10], [-6, 7], [6, 7], [0, 5]]; for (const s of [0, 1]) for (const p of team[s]) { const z = (d) => M + (s ? -d : d), [x, d] = p.gk ? [0, M - 0.8] : P[p.i]; p.k.place(x, z(d), s ? 0 : Math.PI); Object.assign(p, { vx: 0, vz: 0, aus: 0, ruhe: 0, stun: 0, dash: 0, sch: 0, s: null, weg: null, rem: 0, trickR: 0, tk: null, akro: null, pose: 0 }); }
    b = neuerBall(0, M); spitze(t).k.pos.z = M - vor(t) * 0.55; G.phase = 'spiel'; G.rec = []; U.hud.classList.remove('tor'); ruhe('anstoss', t, 0, M); ich = null; steuere(spitze(0)); G.luft = 1; G.leer = false; G.snap = true; bahn = null;
  }
  function anpfiff() { U.sheet.hidden = true; U.hud.hidden = false; losLassen(); G.half = 1; G.uhr = 0; G.lief = true; G.stand = [0, 0]; G.log = []; G.stat = [0, 1].map(() => ({ balls: 0, paesse: 0, an: 0, schuesse: 0, tor: 0, paraden: 0, gewonnen: 0, besitz: 0, tricks: 0, stehen: 0, flanken: 0, akro: 0 })); G.liste = []; G.vor = merke(); U.score.textContent = '0:0'; B.score('0:0'); aufstellen(0); ton(); audio.whistle(); ruf(_t('Anpfiff!'), true, 1.1); }
  const statistik = () => { const [x, y] = G.stat, s = x.besitz + y.besitz || 1; return _t('Schüsse {a}:{b}, Ballbesitz {c} %, Bälle erobert {d}', { a: x.schuesse, b: y.schuesse, c: Math.round(x.besitz / s * 100), d: x.gewonnen }); };
  function halbzeitEnde() {
    losLassen(); U.hud.hidden = true; U.tag.hidden = true; U.wdh.hidden = true; audio.whistle('end'); const [h, a] = G.stand; for (const p of alle) { p.k.roll = p.k.lift = 0; p.k.act = 'lauf'; p.k.speed = 0; p.s = p.akro = p.tk = null; p.k.finte = null; } b.schuss = b.flanke = null; B.clearSpots();
    b.own = null; Object.assign(b, { x: 0, y: R, z: L / 2, vx: 0, vy: 0, vz: 0 }); for (const p of alle) { const a = (p.i - 1.5) * 1.3; if (p.gk) p.k.place(p.t ? 3 : -3, L / 2 - 5, 0); else p.k.place(p.t ? 1.4 + p.i * 1.1 : -1.4 - p.i * 1.1, L / 2 - 1 - Math.abs(a) * 0.6, 0); p.vx = p.vz = 0; } G.snap = true;
    if (G.half < 3) bewerte();
    if (G.half === 1) { halt({ day: _t('Halbzeit'), line: h > a ? _t('Stark! Bleib dran.') : h < a ? _t('Kopf hoch, da ist noch alles drin.') : _t('Alles offen. Das nächste Tor zählt.'), go: _t('2. Halbzeit') }, 1); return; }
    if (h === a && opts.siegerMuss) { halt({ day: _t('Verlängerung'), line: _t('Das nächste Tor entscheidet!'), go: _t('Weiterspielen') }, 0); return; }
    G.phase = 'ende'; for (const p of alle) p.k.act = h > a && p.t === 0 || h < a && p.t === 1 ? 'jubel' : 'lauf'; if (h > a) { audio.cheer(0.32); B.burst(); B.mood.react('heim', 6); }
    const m = G.log.filter((x) => x.t === 0).map((x) => x.min + '.').join(', '); zettel({ day: h > a ? _t('Sieg!') : h < a ? _t('Verloren') : _t('Unentschieden'), h: h + ':' + a, line: m ? _t('Eure Tore: {m}', { m }) : '', stat: statistik(), go: _t('Weiter'), los: () => fertig(false) });
  }
  /* Unterbrechung zwischen zwei Abschnitten, danach Anstoß für Mannschaft t */
  function halt(o, t) {
    G.phase = 'halb'; zettel(Object.assign(o, { h: G.stand.join(':'), stat: statistik(), zurueck: _t('Spiel beenden'), weg: () => fertig(true), los: () => { U.sheet.hidden = true; U.hud.hidden = false; G.half++; G.uhr = 0; G.vor = merke(); aufstellen(t); ton(); audio.whistle(); ruf(o.go === _t('2. Halbzeit') ? o.go : o.day, true, 1.1); } }));
  }
  /* Je Halbzeit wie im Szenen-Match eine kleine Wertung für das Kopf-Profil: Pässe, Abschluss, Abwehr, Tricks */
  const merke = () => Object.assign({ gegen: G.stand[1] }, G.stat[0]);
  function bewerte() {
    const s = G.stat[0], d = (k) => s[k] - G.vor[k], L = G.liste;
    if (d('paesse') > 1) L.push({ gi: SCENE_GAME.A, ok: d('an') >= d('paesse') * 0.6 });
    L.push({ gi: SCENE_GAME.F, ok: d('tor') > 0 && d('tor') >= d('schuesse') * 0.4 }, { gi: SCENE_GAME.T, ok: G.stand[1] - G.vor.gegen < 2 });
    if (d('tricks')) L.push({ gi: SCENE_GAME.X, ok: d('stehen') > 0 });
  }
  /* Ergebnis im selben Aufbau wie match.js. Gute Aktionen und Tore sind für Münzen und Wochenziele gedeckelt, sonst lohnte sich nur noch dieses Spiel */
  function fertig(quit) {
    if (quit && G.lief && G.phase !== 'halb' && G.half < 3 && G.uhr > 20) bewerte();
    const [h, a] = G.stand || [0, 0], s = G.lief ? G.stat[0] : null, gut = s ? s.an + s.tor + s.gewonnen : 0, alles = s ? s.paesse + s.schuesse + s.gewonnen : 0, k = Math.min(1, 16 / (gut || 1));
    const r = { home: h, away: a, won: !quit && h > a, so: '', late: G.half > 2, quit: !!quit, lief: !!G.lief, frei: true, lang: false, hits: Math.round(gut * k), tries: Math.round(alles * k), saves: 0, goals: Math.min(h, 6), tricks: s ? s.stehen : 0, log: G.liste, kinds: [], rival: gegner(), kit: G.kit };
    const o = opts; schluss(); o.onDone(r);
  }
  function kaputt() { const o = opts; schluss(); o.onFail(); }
  function pause() {
    if (!box || G.paused || G.phase === 'aus') return; audio.crowdStop(); if (!U.sheet.hidden) return; G.paused = true; losLassen();
    zettel({ day: minute() + '. ' + _t('Minute'), h: _t('Pause'), ex: HILFE(), wechsel: true, klang: true, go: _t('Weiterspielen'), los: weiter, zurueck: _t('Spiel beenden'), weg: () => fertig(true) });
  }
  function weiter() { if (!G.paused) return; G.paused = false; U.sheet.hidden = true; audio.unlock(); ton(); }
  /* Zurück-Taste und Escape */
  function back() { if (G.paused) weiter(); else if (G.phase === 'info') fertig(true); else if (G.phase === 'ende') fertig(false); else if (G.phase !== 'halb') pause(); }
  const ton = () => { if (bande) audio.crowdStart(bande.crowd, bande.st, false); else audio.crowdStart(Math.max(0.3, STAGES[opts.st].crowd), opts.st, !!opts.rain || STAGES[opts.st].fx === 'rain'); audio.mood(clamp(G.stand ? G.stand[0] - G.stand[1] : 0, -1, 1)); };
  const HILFE = () => [...(bande ? [_t('<b>Bande:</b> Der Ball ist nie im Aus. Ziel mit dem Knopf zur Wand, dann geht dein Pass über die Bande.')] : []), _t('<b>Am Ball:</b> Pass, Schuss (halten für fest) und Sprint. Der Knopf links gibt die Richtung vor.'), _t('<b>Trick</b> halten und Knopf zur Seite: Übersteiger. Zurück: Sohlenzieher. Kurz antippen: Tunnel.'), _t('<b>Außen</b> wird Pass zur Flanke. Dann <b>Schuss</b>: Fallrückzieher. Mit Knopf nach oben: Kopfball.'), _t('<b>Ohne Ball:</b> Lauf den Gegner an und remple ihn weg, oder nimm die Grätsche. Sprint hilft beim Einholen.')];

  /* ---------- Wiederholung nach dem Tor ---------- */
  function merken() { /* rund 30 Bilder je Sekunde mitschreiben, nur die letzten Sekunden behalten */
    const R = G.rec; if (R.length && G.zeit - R[R.length - 1].t < 0.03) return; R.push({ t: G.zeit, b: [b.x, b.y, b.z], k: alle.map((p) => p.k.snap()), q: alle.map((p) => (p.k.schief ? [p.k.root.position.x, p.k.root.position.y, p.k.root.position.z, p.k.root.rotation.x] : null)) }); if (R.length > 180) R.splice(0, 60);
  }
  const nachTor = () => { G.netz = false; for (const p of alle) { p.k.root.visible = true; p.k.lift = p.k.roll = 0; if (p.k.schief) { p.k.schief = false; p.k.apply(); } } U.wdh.hidden = true; G.snap = true; if (G.half > 2 || G.uhr >= HALB) halbzeitEnde(); else aufstellen(1 - G.torT); };
  function wdhStart() {
    G.rp = G.rec.filter((f) => f.t >= G.torZeit - 1.8 && f.t <= G.torZeit + 0.6); if (G.rp.length < 12) { nachTor(); return; }
    G.phase = 'wdh'; G.rt = 0; G.ri = 0; G.rnetz = false; G.rseite = G.rp[0].b[0] < 0 ? 1 : -1; U.wdh.hidden = false; U.shout.hidden = true; rufT = 0; B.ct = 0.01; B.stepConf(0.02); B.clearSpots(); B.mood.clear(); for (const p of alle) { p.k.ring.visible = false; p.akro = null; }
  }
  function wdh(dt) {
    const R = G.rp, t0 = R[0].t, ende = R[R.length - 1].t; G.rt += dt * 0.5; const jetzt = t0 + G.rt; if (jetzt >= ende) { nachTor(); return; } while (G.ri < R.length - 2 && R[G.ri + 1].t <= jetzt) G.ri++;
    const x = R[G.ri], y = R[G.ri + 1], f = clamp((jetzt - x.t) / Math.max(1e-4, y.t - x.t), 0, 1), o = B.ball.position, ox = o.x, oz = o.z, z0 = torZ(G.torT), s = vor(G.torT);
    alle.forEach((p, i) => { p.k.load(x.k[i], y.k[i], f); const u = x.q[i], v = y.q[i] || u; if (u) { p.k.root.rotation.set(lerp(u[3], v[3], f), p.k.yaw, 0); p.k.root.position.set(lerp(u[0], v[0], f), lerp(u[1], v[1], f), lerp(u[2], v[2], f)); } });
    o.set(lerp(x.b[0], y.b[0], f), lerp(x.b[1], y.b[1], f), lerp(x.b[2], y.b[2], f)); const dx = o.x - ox, dz = o.z - oz, weit = Math.hypot(dx, dz); if (weit > 0.001 && weit < 1) B.ball.rotateOnWorldAxis(cv3.set(dz / weit, 0, -dx / weit), weit / BALL_R);
    if (!G.rnetz && (o.z - z0) * s > 1.3) { G.rnetz = true; B.net = netze[G.torT]; B.hitNet(G.torT ? -o.x : o.x, o.y); audio.net(); if (G.torT === 0) B.mood.react('heim', 2); }
    B.time.value += dt; B.stepNet(dt * 0.5); B.stepDust(dt); B.mood.step(dt); B.stepTrail(jetzt < G.torZeit && weit / Math.max(dt, 1e-3) > 3.5);
    /* Kamera tief auf der anderen Seite, damit der Schütze sie nicht verdeckt. Wer direkt davor steht, wird ausgeblendet. */
    const c = B.camera, hoch = B.w < B.h, q = G.rseite; c.position.set(q * Math.min(W - 1.2, 7.4), 2.5, z0 - s * (hoch ? 10.5 : 8.5)); cl.set(lerp(o.x, 0, 0.35), clamp(o.y, 0.5, 1.6) + 0.3, lerp(o.z, z0, 0.35)); c.lookAt(cl); for (const p of alle) { const r = p.k.root.position; p.k.root.visible = Math.hypot(r.x - c.position.x, r.z - c.position.z) > 2.6; } const fov = hoch ? 56 : 36; if (Math.abs(c.fov - fov) > 0.05) { c.fov = fov; c.updateProjectionMatrix(); } B.light(clamp(o.x, -W, W) * 0.7, clamp(o.z, 0, L));
  }

  /* ---------- Ein Bild ---------- */
  function tick(h) {
    bahn = null; G.zeit += h; const spielt = G.phase === 'spiel';
    if (!spielt) { G.t += h; if (!b.own) { flieg(b, h); imNetz(h); } if (G.phase === 'tor') { feiern(h); if (G.t > 2.3) wdhStart(); } return; }
    if (!G.ruh) { G.uhr += h; const w = wer(); G.stat[w].besitz += h; }
    if (G.halt >= 0) { G.halt += h; if (!angriff()) G.halt = -1; else if (G.halt > 0.95) losA(); }
    if (G.wunsch) { G.wunsch.t -= h; if (G.wunsch.t <= 0 || !angriff()) G.wunsch = null; else if (b.own === ich && !G.ruh) { const w = G.wunsch; G.wunsch = null; if (w.pass) tasteB(); else schuss(w.c); } }
    if (!pad.run || G.leer) { G.luft = Math.min(1, G.luft + h * 0.17); if (G.luft > 0.25 && !pad.run) G.leer = false; }
    b.sperrT -= h; b.schutz -= h; b.t += h; wechselAuto(h); trickWahl(h); flankeTick(h); ki(h); if (G.phase !== 'spiel') return; abstand(); b.ab = null; ballSchritt(h); if (b.ab) abprall(b.ab); if (draussen()) return;
    /* Abpfiff erst, wenn kein Schuss und keine dicke Chance läuft */
    const nah = Math.min(b.z, L - b.z) < 13 && !b.hand; if (G.half < 3 && G.uhr >= HALB && !b.schuss && (!nah || G.uhr > HALB + 5 || G.ruh)) halbzeitEnde();
  }
  function ballSchritt(h) {
    const c = b.own;
    if (c) {
      const o = c.k.pos;
      if (b.hand) { const s = c.s, a = Math.abs(c.k.roll), sg = c.sg || 1; let x, y, z; if (s && a > 0.2) { x = o.x + sg * Math.sin(a) * 1.55; y = Math.max(R, c.k.lift + Math.cos(a) * 1.55); z = o.z + vor(c.t) * 0.12; } else { x = o.x + Math.sin(c.k.yaw) * 0.34; y = 1.02; z = o.z + Math.cos(c.k.yaw) * 0.34; } const f = 1 - Math.exp(-h * 22); b.x += (x - b.x) * f; b.y += (y - b.y) * f; b.z += (z - b.z) * f; return; }
      if (G.ruh) { const q = G.ruh.art === 'einwurf'; b.x = G.ruh.x + (q ? Math.sign(G.ruh.x) * 0.4 : 0); b.z = G.ruh.z; b.y = q ? 1.95 : R; return; }
      const v = Math.hypot(c.vx, c.vz), a = v > 0.6 ? Math.atan2(c.vx, c.vz) : c.k.yaw, r = 0.52 + clamp(v / 6, 0, 1.2) * (0.12 + 0.2 * Math.abs(Math.sin(G.zeit * (4 + v * 0.7)))), f = 1 - Math.exp(-h * 18); const vorn = r + (Math.cos(a) < 0 ? -Math.cos(a) * 0.22 : 0), q = 0.16; /* nach oben laufend etwas weiter vorn und am rechten Fuß, sonst verdeckt der Spieler den Ball */
      b.x = clamp(b.x + (o.x + Math.sin(a) * vorn - Math.cos(a) * q - b.x) * f, bande ? -W + R : -W - 0.6, bande ? W - R : W + 0.6); const zu0 = bande && !imTor(b) ? R : -0.6; b.z = clamp(b.z + (o.z + Math.cos(a) * vorn + Math.sin(a) * q - b.z) * f, zu0, L - zu0); b.y += (R - b.y) * f;
      if (b.schutz <= 0 && !c.tk && !G.ruh) for (const f2 of feld(1 - c.t)) { if (f2.rem > 0 || f2.stun > 0 || f2.dash > 0 || f2.akro) continue; const dx = o.x - f2.k.pos.x, dz = o.z - f2.k.pos.z, d = Math.hypot(dx, dz); if (d > (f2 === ich ? 1.0 : 0.85)) continue; const [sx, sy] = stick(); if (f2 === ich ? (sx * dx + sy * dz) / (d || 1) > 0.45 : (f2.vx * dx + f2.vz * dz) / (d || 1) > 2.2) { rempeln(f2, c); return; } }
      /* Bedrängen: Wer dicht am Ball bleibt, erobert ihn nach und nach */
      let n = null, d0 = 0.95; for (const f2 of feld(1 - c.t)) { const d = abst(f2, b); if (!(f2.stun > 0) && f2.dash <= 0 && d < d0) { d0 = d; n = f2; } }
      if (n && b.schutz <= 0) { b.druck += h * (n.t ? lv.druck : UNS.druck) * (n === ich ? 1.25 : 1); if (b.druck >= 1) { c.stun = 0.4; if (n.t === 0) G.stat[0].gewonnen++; audio.kick(); nehmen(n); b.sperr = c; b.sperrT = 0.6; } } else b.druck = Math.max(0, b.druck - h * 1.2);
      return;
    }
    flieg(b, h);
    /* Erster am freien Ball. Harte Schüsse prallen ab, alles andere wird angenommen */
    if (b.y > 1.25 || G.ruh || (b.flanke && b.vy > 0)) return; const v = Math.hypot(b.vx, b.vz); let n = null, d0 = 9; for (const p of alle) { if (p.stun > 0 || p.akro || (b.sperr === p && b.sperrT > 0) || p.k.act === 'hecht') continue; const r = p.gk ? 0.85 : p === b.zu ? 0.95 : v > 9 ? 0.6 : 0.7, d = abst(p, b); if (d < r && d < d0 && !(p.gk && b.schuss)) { d0 = d; n = p; } } if (!n) return;
    if (!n.gk && b.schuss && b.last && b.last.t === n.t && b.last !== n) return; /* eigene Leute lassen den Schuss durch */
    if (!n.gk && v > 14.5 && b.zu !== n) { const nx = (b.x - n.k.pos.x) / (d0 || 1), nz = (b.z - n.k.pos.z) / (d0 || 1), l = n; const zu = b.vx * nx + b.vz * nz; frei(l, 0.3); b.vx = (b.vx - 2 * Math.min(0, zu) * nx) * 0.38 + gauss(); b.vz = (b.vz - 2 * Math.min(0, zu) * nz) * 0.38 + gauss(); b.vy = rand(0.5, 2.5); audio.thud(); aufsTor(); return; }
    if (n.gk) audio.save(); nehmen(n); if (v > 7) B.puff(b.x, b.z, 3);
  }
  function imNetz(h) { /* nach dem Tor bleibt der Ball im Netz */
    if (G.phase !== 'tor') return; const z = torZ(G.torT), s = vor(G.torT), tief = (b.z - z) * s; if (tief > 1.45 && !G.netz) { G.netz = true; B.net = netze[G.torT]; B.hitNet(G.torT ? -b.x : b.x, b.y); b.vz *= -0.12; b.vx *= 0.2; b.vy *= 0.3; } if (tief > 1.6) b.z = z + s * 1.6; if (tief < 0.4) { b.z = z + s * 0.4; b.vz = Math.abs(b.vz) * s * 0.2; } b.x = clamp(b.x, -POST + R, POST - R);
  }
  function feiern(h) {
    const p = G.held, ecke = { x: (p.k.pos.x > 0 ? 1 : -1) * (W - 3), z: zVon(p.t, L - 6) }; for (const q of alle) { if (q.gk) { if (q.s) torwart(q, h); else { q.vx = q.vz = 0; q.k.act = q.t === p.t ? 'jubel' : 'enttaeuscht'; } continue; }
      if (q.akro) continue; if (q === p) { if (G.t < 1.5) { q.k.act = 'flieger'; geh(q, ecke.x, ecke.z, 5, h); } else { geh(q, q.k.pos.x, q.k.pos.z, 0, h); q.k.act = 'jubel'; } } else if (q.t === p.t) { const a = q.i * 2.1; geh(q, p.k.pos.x + Math.sin(a) * 1.5, p.k.pos.z + Math.cos(a) * 1.5, 5.6, h, p.k.pos); if (abst(q, p.k.pos) < 2.2) q.k.act = 'jubel'; } else { q.k.act = 'enttaeuscht'; geh(q, q.k.pos.x, q.k.pos.z, 0, h); } } abstand();
  }
  function step(dt) {
    if (!G.stat) { bild(dt); return; } if (G.phase === 'wdh') { wdh(dt); return; } const n = Math.max(1, Math.ceil(dt * 60 - 0.01)), ph = G.phase; /* kurz vor dem Fallrückzieher läuft die Zeit langsamer */ const fk = b.flanke, z0 = ph === 'spiel' && (fk && fk.m === ich && (G.wunsch || fk.akro) && fk.T - fk.t < 0.45 || alle.some((p) => p.akro && p.t === 0 && p.akro.t < AKRO + 0.2)) ? 0.42 : 1; G.lupe = lerp(G.lupe || 1, z0, 0.35); dt *= G.lupe; for (let i = 0; i < n; i++) tick(dt / n); if (G.phase === 'wdh') return;
    bild(dt); if (G.phase === 'spiel' || (G.phase === 'tor' && G.t < 0.9)) merken();
  }
  function bild(dt) {
    if (G.phase !== 'spiel') for (const p of alle) { if (p.akro) { p.akro.t += dt; p.akro.los = true; if (p.akro.t > 1.55) p.akro = null; } p.tk = null; p.k.breit = 0; }
    B.time.value += dt; const o = B.ball.position, dx = b.x - o.x, dz = b.z - o.z, weit = Math.hypot(dx, dz); o.set(b.x, b.y, b.z); if (weit > 0.001 && weit < 2 && !b.hand) B.ball.rotateOnWorldAxis(cv3.set(dz / weit, 0, -dx / weit), weit / R);
    for (const p of alle) { p.k.ring.visible = p === ich && G.phase === 'spiel'; if (p.gk || p === ich || !p.k.look) p.k.look = null; p.k.animate(dt); haltung(p); }
    const v = Math.hypot(b.vx, b.vz); B.stepTrail(!b.own && v > 9 && G.phase !== 'halb', v < 15.5); B.stepNet(dt); B.stepDust(dt); B.stepConf(dt); B.mood.step(dt); const heiss = G.phase === 'spiel' && Math.min(b.z, L - b.z) < 13 ? 0.65 : 0.3; B.hype.value += ((G.phase === 'tor' ? 1 : heiss) - B.hype.value) * Math.min(1, dt * 2);
    if (rufT > 0) { rufT -= dt; if (rufT <= 0) U.shout.hidden = true; }
    zeichen(); kamera(dt); B.light(clamp(b.x, -W, W) * 0.7, clamp(cl.z, 0, L)); anzeige();
  }
  const cv3 = new THREE.Vector3();
  function zeichen() { /* Kreise am Boden: Gefahr rot, Passziel grün */
    let i = 0; for (const p of team[1]) if (i < 2 && G.phase === 'spiel' && (p.aus > 0 || p.sch > 0)) B.spot(i++, p.k.pos.x, p.k.pos.z, 0.62, '#ff4b3e', 1); for (; i < 2; i++) B.spot(i, null);
    const am = G.phase === 'spiel' && b.own && b.own.t === 0, [sx, sy, sl] = stick(), w = am && !G.paused ? passWahl(b.own, sl > 0.25 ? [sx / sl, sy / sl] : null) : null; G.ziel = w ? w.m : null; if (bande) { const v = w && w.weg; B.lane(0, v ? b : null, v, '#4fe08a', 0.85); B.lane(1, v ? w.weg : null, v ? w.m.k.pos : null, '#4fe08a', 0.85); }
    if (G.phase === 'spiel' && b.flanke && b.zu === ich && !b.flanke.akro) { const f = b.flanke; B.spot(2, f.x, f.z, 0.5 + Math.max(0, f.T - f.t) * 1.6, '#ffd23f', 1); const q = B.toScreen(f.x, 2.6, f.z); U.tag.hidden = false; U.tag.textContent = G.wunsch ? _t('Gleich!') : _t('Jetzt Schuss!'); U.tag.style.transform = `translate(${clamp(q.x, 60, B.w - 60)}px, ${clamp(q.y, 74, B.h * 0.62)}px) translate(-50%, -100%)`; return; }
    if (!w) { B.spot(2, null); U.tag.hidden = true; return; } const o = w.m.k.pos; B.spot(2, o.x, o.z, 0.6, '#4fe08a', 0.95);
    const s = B.toScreen(o.x, 2.05, o.z), m = 34, x = clamp(s.x, m, B.w - m), y = clamp(s.y, 74, B.h * 0.62), rand2 = x !== s.x || y !== s.y; U.tag.hidden = false; U.tag.textContent = !rand2 ? _t('Pass') : s.x < m ? '◀ ' + _t('Pass') : s.x > B.w - m ? _t('Pass') + ' ▶' : s.y < 74 ? '▲ ' + _t('Pass') : '▼ ' + _t('Pass'); U.tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }
  function kamera(dt) {
    const c = B.camera, hoch = B.w < B.h; let k = 4.2, fov = hoch ? 58 : 40;
    if (G.phase === 'info' || G.phase === 'halb' || G.phase === 'ende') { const a = G.zeit * 0.12; const s = Math.sin(a) * 0.4; cp.set(Math.sin(s) * 13, 3.2, L / 2 + Math.cos(s) * 13); cl.set(hoch ? 0 : -4, hoch ? -1.5 : 0.8, L / 2); k = 50; G.zeit += dt; }
    else if (G.phase === 'tor' && G.t > 0.7) { const o = G.held.k.pos; cp.set(o.x * 0.75, 3.1, bande ? Math.min(o.z + 8.5, L - 0.6) : o.z + 8.5); cl.set(o.x, 1.1, o.z); k = 4; fov = hoch ? 50 : 36; }
    else { const wehr = wer() === 1 ? 2.2 : -2.6, z = clamp(b.z + wehr, 5, L - 3.5), x = b.x * (hoch ? 0.86 : 0.55); if (hoch && bande) { cp.set(x, 14.2, z + 13.2); cl.set(x, 0, z - 0.8); } else if (hoch) { cp.set(x, 15.5, z + 14.5); cl.set(x, 0, z - 0.8); } else { cp.set(x, 13.5, z + 17); cl.set(x, 0, z - 1.4); } }
    if (G.phase === 'spiel' && G.lupe < 0.8 && ich) { fov *= 0.68; cl.x = lerp(cl.x, ich.k.pos.x * 0.8, 0.7); k = 9; } /* Zeitlupe: näher heran */
    const f = G.snap ? 1 : 1 - Math.exp(-dt * k); G.snap = false; if (!G.cam) G.cam = cl.clone(); c.position.lerp(cp, f); G.cam.lerp(cl, f); cl.copy(G.cam); c.lookAt(G.cam); if (Math.abs(c.fov - fov) > 0.05) { c.fov += (fov - c.fov) * f; c.updateProjectionMatrix(); }
  }
  const setz = (n, v) => { if (n.dataset.v !== String(v)) { n.dataset.v = v; return true; } return false; };
  function anzeige() {
    if (G.phase !== 'spiel') return; const m = minute(); if (setz(U.min, m)) U.min.textContent = m + '.'; const an = angriff(); if (setz(U.a, an ? 1 : 0)) { U['a-t'].textContent = an ? _t('Schuss') : _t('Grätsche'); U.a.classList.toggle('wehr', !an); }
    const tr = !an || !!G.ruh || !!(ich && ich.gk); if (U.trick.hidden !== tr) U.trick.hidden = tr;
    const fl = an && flankeMoeglich(), bt = !an ? 'Wechsel' : G.ruh && G.ruh.art === 'einwurf' && b.own ? 'Einwurf' : fl ? 'Flanke' : 'Pass'; if (setz(U.b, bt)) { U.b.textContent = _t(bt); U.b.classList.toggle('flanke', bt === 'Flanke'); U.b.style.fontSize = bt === 'Einwurf' ? '15px' : ''; }
    const jetzt = !!(b.flanke && b.zu === ich && !G.wunsch); if (setz(U.a.firstChild, jetzt)) U.a.classList.toggle('jetzt', jetzt); const g0 = b.own === ich && ich && !ich.tk && !(ich.trickR > 0) && !G.ruh && feld(1).some((f) => abst(f, ich.k.pos) < 2.6 && (f.aus > 0 || voraus(ich, f))); if (setz(U.trick, g0)) U.trick.classList.toggle('ready', !!g0);
    U['a-ring'].setAttribute('stroke-dasharray', `${G.halt >= 0 ? Math.round(clamp(G.halt / 0.7, 0, 1) * 100) : 0} 100`); U['run-ring'].setAttribute('stroke-dasharray', `${Math.round(G.luft * 100)} 100`);
    const g = U.map.getContext('2d'), X = (x) => 62 + x / W * 52, Z = (z) => 8 + z / L * 192; g.clearRect(0, 0, 124, 208); g.fillStyle = 'rgba(20,22,46,0.72)'; g.fillRect(0, 0, 124, 208); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; g.strokeRect(10, 8, 104, 192); g.beginPath(); g.moveTo(10, 104); g.lineTo(114, 104); g.stroke();
    g.fillStyle = '#fff'; g.fillRect(48, 4, 28, 5); g.fillRect(48, 199, 28, 5);
    for (const p of alle) { g.beginPath(); g.arc(X(p.k.pos.x), Z(p.k.pos.z), p === ich ? 8 : 6, 0, 7); g.fillStyle = G.farben[p.t]; g.fill(); g.lineWidth = p === ich ? 4 : 1.5; g.strokeStyle = p === ich ? '#ffd23f' : p.t ? '#14162e' : '#ffffff'; g.stroke(); } g.beginPath(); g.arc(X(b.x), Z(b.z), 4.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#14162e'; g.lineWidth = 2; g.stroke();
  }
  /* Ein Bild aus der Hauptschleife der App */
  function frame(dt, ms) { if (!B) return; if (!G.paused) step(clamp(dt, 0.001, 0.05)); if (B) { B.render(); if (ms > 0 && ms < 250) B.watch(ms); } }
  /* o: st Kulisse, stufe 0 bis 2 (auch dazwischen), rv Rivale (sonst der der Kulisse), day und line für die Karte, rain, derby,
     siegerMuss: bei Gleichstand entscheidet das nächste Tor. onDone(r) am Ende oder bei Abbruch, onFail ohne 3D */
  function open(o) {
    if (box) schluss(); opts = Object.assign({ st: 0, stufe: 0 }, o); lv = staerke(opts.stufe, gegner()); werte = Object.fromEntries(SKILL_IDS.map((k) => [k, 1 + perkPct(S.skills, k) / 100])); bande = opts.ort ? ORTE[opts.ort] : null; [W, L] = bande ? [bande.W, bande.L] : [12, 42]; UNS = UNS0; if (bande) { opts.rain = false; const k = bande.tw; UNS = Object.assign({}, UNS0, { tw: UNS0.tw * k, re: UNS0.re / k }); lv.tw *= k; lv.re /= k; lv.streu *= 1.25; lv.sch *= 0.8; /* kurze Wege: die Gegner kommen öfter zum Schuss */ } rollen = bande ? bande.rollen : opts.rain ? 2.5 : ROLL;
    Object.assign(G, { phase: 'info', paused: false, lief: false, zeit: 0, t: 0, halt: -1, wunsch: null, ruh: null, snap: true, cam: null, stat: null, stand: null, liste: [], luft: 1, leer: false, half: 1, uhr: 0, netz: false, tr: null, lupe: 1, fest: 0, rec: [], rp: null });
    try { oberflaeche(); aufbau(); b = neuerBall(0, L / 2); aufstellen(0); G.phase = 'info'; G.ruh = null; groesse(); B.warm(); } catch (e) { console.error(e); kaputt(); return false; }
    ich = null; for (const [w, n, f, c] of HORCHER) w.addEventListener(n, f, c); ton();
    const R = gegner(), best = SKILL_IDS.filter((k) => werte[k] > 1 && k !== 'gedaechtnis').sort((x, y) => perkPct(S.skills, y) - perkPct(S.skills, x)).slice(0, 2);
    const infos = [opts.derby ? _t('Derby! Gewinnst du, gibt es doppelte Münzen.') : '', opts.rain ? _t('Regenspiel! Auf nassem Boden rollt jeder Pass schneller.') : '', opts.siegerMuss ? _t('Bei Gleichstand entscheidet das nächste Tor.') : '', best.length ? _t('Deine Stärken: {l}', { l: best.map((k) => perkTxt(k, perkPct(S.skills, k))).join(' · ') }) : ''].filter(Boolean);
    zettel({ day: opts.day, h: R.name, line: quote(opts.line || R.lines[0]), perk: infos.join(' '), ex: S.settings.info ? HILFE() : null, wechsel: true, go: _t('Anpfiff'), los: anpfiff, zurueck: _t('Zurück'), weg: () => fertig(true) }); return true;
  }
  const HORCHER = [[window, 'resize', groesse], [window, 'keydown', taste, true], [window, 'keyup', taste, true]];
  function schluss() {
    for (const [w, n, f, c] of HORCHER) w.removeEventListener(n, f, c); audio.crowdStop(); losLassen(); G.phase = 'aus'; G.paused = false; if (B) { const x = B; B = null; x.dispose(); } if (box) { box.remove(); box = null; U = null; } alle = []; team = [[], []]; netze = []; ich = null;
  }
  const api = { open, frame, step, pause, weiter, back, schluss, tasteA, tasteB, losA, trickAn, trickLos, trick, flanke, flankeMoeglich, ruhe, steuere, alleAkro: () => { const p = alle.find((q) => q.akro); return p && p.akro; }, passWahl, passe, G, pad, HALB, active: () => !!box };
  Object.defineProperties(api, { B: { get: () => B }, b: { get: () => b }, ich: { get: () => ich }, team: { get: () => team }, W: { get: () => W }, L: { get: () => L } }); return api;
})();
