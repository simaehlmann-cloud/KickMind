/* KickMind – Klang. Alle Geräusche und die Musik liegen fertig in aufnahmen.js. Beim ersten Tippen
   entpackt sie der Browser im Hintergrund; gerechnet wird während des Spiels nichts mehr. Ist ein
   Klang noch nicht bereit, fällt er aus oder kommt später dazu, das Bild wartet nie auf ihn.
   Sparsam gemischt: ein leises Grundgeräusch, laut nur bei Tor, Gegentor und knapper Chance. */
"use strict";
const audio = (() => {
  let ctx = null, out = null, fxBus = null, musBus = null, rauschen = null;
  const bank = {}, wartet = {}, A = { on: true, musicOn: true, fxOn: true, ctx: null };
  const safe = (fn) => { try { return fn(); } catch (e) { return null; } /* Ton ist Beiwerk */ };
  const jetzt = () => performance.now() / 1000;

  /* ---------- Laden: einer nach dem anderen, was man zuerst braucht, zuerst ---------- */
  const ZUERST = ['kick', 'touch', 'klavier', 'bolzplatz', 'net', 'whistle', 'glove', 'post', 'tor_klein', 'stadion', 'tor', 'ohh'];
  function laden() {
    const todo = [...ZUERST, ...Object.keys(AUFNAHMEN).filter((k) => !ZUERST.includes(k))];
    const next = () => {
      const k = todo.shift(); if (!k) return; let offen = true; const weiter = () => { if (offen) { offen = false; setTimeout(next, 0); } };
      const fertig = (b) => { bank[k] = b; const L = wartet[k] || []; delete wartet[k]; for (const fn of L) safe(fn); weiter(); };
      try { const t = atob(AUFNAHMEN[k]), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); const p = ctx.decodeAudioData(u.buffer, fertig, weiter); if (p && p.catch) p.catch(weiter); } catch (e) { weiter(); }
    };
    next();
  }
  /* fn sofort oder sobald der Klang bereit ist */
  const wenn = (k, fn) => { if (bank[k]) fn(); else (wartet[k] = wartet[k] || []).push(fn); };

  /* ---------- Mischpult ---------- */
  function setup() {
    const cp = ctx.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; cp.attack.value = 0.004; cp.release.value = 0.18; cp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = 0.9; out.connect(cp); fxBus = ctx.createGain(); fxBus.gain.value = A.fxOn ? 1 : 0; fxBus.connect(out); musBus = ctx.createGain(); musBus.connect(out); laden();
  }
  const live = () => A.on && A.fxOn && ctx && ctx.state !== 'closed';
  /* Einen Klang abspielen. at: Verzögerung in s, len: Länge in s, loop: Länge der Schleife in s */
  function play(k, vol, o) {
    if (!live() || !bank[k]) return null; o = o || {};
    return safe(() => {
      const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + (o.at || 0); s.buffer = bank[k]; s.playbackRate.value = o.rate || 1; g.gain.value = vol; s.connect(g); g.connect(fxBus);
      if (o.loop) { s.loop = true; s.loopStart = 0.1; s.loopEnd = Math.min(s.buffer.duration, 0.1 + o.loop); s.start(t, 0.1 + Math.random() * o.loop * 0.9); } else s.start(t);
      if (o.len) s.stop(t + o.len); return { s, g };
    });
  }
  const vary = (n) => 1 + (Math.random() - 0.5) * n;
  const ramp = (p, v, sec) => safe(() => { const t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + sec); });

  /* ---------- Publikum ---------- */
  const SCHLEIFE = { bolzplatz: 20, sportplatz: 17, stadion: 20, regen: 2.5 }, BETT = ['bolzplatz', 'sportplatz', 'stadion'];
  let beds = [], crowd = null, an = 0, lauf = 0, level = 0, mood = 1, ort = 0;
  const klein = () => ort < 2, zuletzt = {};
  const base = () => (0.2 + 0.16 * level) * (0.8 + 0.2 * mood);
  function bed(k, vol, dann) { const mein = an; wenn(k, () => { if (an !== mein) return; const n = play(k, 0.0001, { loop: SCHLEIFE[k] }); if (n) { ramp(n.g.gain, vol(), 1.5); beds.push(n); if (dann) dann(n); } }); }
  /* Jubel, „Ohhh“ und Applaus nie übereinander: gap Sekunden Ruhe nach dem letzten */
  function chor(art, k, vol, gap) { const t = jetzt(); if (!level || t - (zuletzt[art] == null ? -99 : zuletzt[art]) < gap) return; const n = play(k, vol); if (n) { zuletzt[art] = t; rufe.push(n); if (rufe.length > 4) rufe.shift(); } }
  const rufe = [];

  /* ---------- Musik: im Menü das Klavier mit langen Pausen, nach dem Spiel ein kurzes Stück ---------- */
  const STUECK = { titel: { f: 'klavier', vol: 0.32, pause: 45 }, sieg: { f: 'sieg', vol: 0.4 }, aus: { f: 'niederlage', vol: 0.3 } };
  let now = null, want = null, wecker = 0, ruheBis = 0;
  function silence(sec) { clearTimeout(wecker); wecker = 0; if (!now) return; const n = now; now = null; if (STUECK[n.k].pause) ruheBis = jetzt() + STUECK[n.k].pause / 2; ramp(n.g.gain, 0, sec); safe(() => n.s.stop(ctx.currentTime + sec + 0.05)); }
  function sync() { /* gewünschtes und laufendes Stück in Einklang bringen */
    if (!ctx) return; const k = A.on && A.musicOn && STUECK[want] ? want : null, J = STUECK[k]; if (now && now.k === k) return; silence(0.5); if (!k) return;
    const warte = J.pause ? ruheBis - jetzt() : 0; if (warte > 0) { wecker = setTimeout(sync, warte * 1000 + 30); return; }
    if (!bank[J.f]) { wenn(J.f, sync); return; }
    safe(() => {
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = bank[J.f]; g.gain.value = J.vol; s.connect(g); g.connect(musBus); s.start(); now = { s, g, k };
      s.onended = () => { if (!now || now.s !== s) return; now = null; want = 'titel'; ruheBis = jetzt() + STUECK.titel.pause; sync(); }; /* danach Ruhe, dann wieder das Klavier */
    });
  }

  /* Aus heißt sofort still */
  function mute() { const laut = A.on && A.fxOn; if (!laut) A.crowdStop(); if (ctx) ramp(fxBus.gain, laut ? 1 : 0, 0.08); }
  Object.assign(A, {
    unlock() {
      if (!A.on) return;
      safe(() => { if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = A.ctx = new AC(); setup(); sync(); } if (ctx.state !== 'running' && !document.hidden) ctx.resume(); });
    },
    setOn(on) { A.on = on; if (on) { ruheBis = 0; A.unlock(); sync(); } else silence(0.1); mute(); },
    /* Geräusche: alles außer der Musik */
    setFx(on) { A.fxOn = on; if (on) A.unlock(); mute(); },
    setMusic(on) { A.musicOn = on; if (on) ruheBis = 0; sync(); },
    /* 'titel' kommt mit Pausen immer wieder, 'sieg' und 'aus' einmal, null: Stille */
    music(k) { want = k; sync(); },
    sleep() { if (ctx) safe(() => ctx.suspend()); }, wake() { if (ctx && A.on) safe(() => ctx.resume()); },
    kick(q) { q = clamp(q == null ? 0.6 : q, 0, 1); if (q < 0.45) play('touch', 0.25 + q * 0.7, { rate: vary(0.12) }); else play('kick', 0.35 + 0.4 * q, { rate: vary(0.1) * (1.12 - q * 0.16) }); },
    tone(f1, f2, d, vol) { if (!live()) return; safe(() => { const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(fxBus); o.start(t); o.stop(t + d + 0.02); }); },
    /* kurzer Rauschstoß für Kleinigkeiten in den Mini-Spielen */
    thud(vol, f) { if (!live()) return; safe(() => { if (!rauschen) { rauschen = ctx.createBuffer(1, 6000, 22050); const d = rauschen.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; s.buffer = rauschen; l.type = 'bandpass'; l.frequency.value = f || 900; g.gain.setValueAtTime(vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.11); s.connect(l); l.connect(g); g.connect(fxBus); s.start(t, Math.random() * 0.12); s.stop(t + 0.12); }); },
    whistle(kind) { if (kind === 'end') { play('whistle', 0.13, { len: 0.2 }); play('whistle', 0.13, { at: 0.32, len: 0.2 }); play('whistle', 0.15, { at: 0.64, rate: 0.98 }); } else play('whistle', 0.13, { len: kind === 'short' ? 0.18 : 0.6 }); },
    save() { play('glove', 0.6, { rate: vary(0.1) }); A.crowdSwell(0.6, 1.4); },
    net() { play('net', 0.4, { rate: vary(0.08) }); }, post() { play('post', 0.4, { rate: vary(0.06) }); },
    goal() { A.net(); A.cheer(0.32); },
    conceded() { A.net(); if (klein()) A.tone(300, 150, 0.4, 0.05); else chor('ohh', 'ohh', 0.2 + 0.15 * level, 3); },
    /* knappe Chance: „Ohhh“, nur wo es Tribünen gibt */
    miss() { if (!klein()) chor('ohh', 'ohh', 0.25 + 0.25 * level, 4); },
    /* ab 0.28 der große Jubel, darunter Applaus */
    cheer(vol) { vol = vol || 0.22; if (klein()) chor('jubel', 'tor_klein', vol * 1.1, 4); else if (vol >= 0.28) chor('tor', 'tor', 0.5 + 0.3 * level, 6); else chor('jubel', 'applaus', vol * 1.3, 4); A.crowdSwell(1, 2.6); },
    /* Klatschen für eine gute Aktion ohne Tor: am Bolzplatz und Waldrand eine kleine Gruppe, sonst die Tribüne */
    clap() { if (klein()) chor('jubel', 'klatschen', 0.26, 4); else chor('jubel', 'applaus', 0.3, 4); A.crowdSwell(0.8, 2); },
    /* Publikum einschalten. place: Kulisse 0 bis 4, rain: Regen dazu */
    crowdStart(lv, place, rain) {
      A.crowdStop(); level = lv || 0; mood = 1; ort = place || 0; if (!live()) return; an = ++lauf;
      if (level) bed(BETT[Math.min(2, ort)], base, (n) => { crowd = n; }); if (rain) bed('regen', () => 0.05);
    },
    crowdOn: () => !!an,
    /* Pause oder Ende: Grundgeräusch und laufende Rufe blenden aus */
    crowdStop() { an = 0; for (const n of [...beds, ...rufe]) { ramp(n.g.gain, 0, 0.35); safe(() => n.s.stop(ctx.currentTime + 0.4)); } beds = []; rufe.length = 0; crowd = null; },
    /* Das Grundgeräusch schwillt kurz an: amount 0..1 */
    crowdSwell(amount, dur) { if (!crowd) return; safe(() => { const t = ctx.currentTime, p = crowd.g.gain, b = base(); p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(b * (1 + 0.8 * amount), t + 0.25); p.linearRampToValueAtTime(b, t + (dur || 1.2)); }); },
    /* Stimmung: -1 Rückstand (etwas leiser) bis 1 Führung */
    mood(m) { mood = clamp(0.5 + m * 0.5, 0, 1); if (crowd) ramp(crowd.g.gain, base(), 1.5); }
  });
  A.dev = { SCHLEIFE, STUECK, bank, get playing() { return now && now.k; }, get want() { return want; }, get pause() { return !!wecker; } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) A.sleep(); else A.wake(); });
  document.addEventListener('pause', () => A.sleep(), false); document.addEventListener('resume', () => A.wake(), false);
  return A;
})();
