/* KickMind – Klang. Alles wird im Gerät selbst berechnet, es gibt keine Audiodateien.
   Geräusche und Publikum entstehen einmal als Puffer (aus vielen Schichten: Fell, Leder,
   Stimmen, Hall) und werden danach nur noch abgespielt. Die Musik ist eine kleine eigene
   Partitur, die der Browser im Hintergrund zu einer nahtlosen Schleife rendert. */
"use strict";
const audio = (() => {
  const RATE = 32000, TAU = Math.PI * 2;
  let ctx = null, out = null, wet = null, fxBus = null, musBus = null, hall = '';
  const bank = {}, A = { on: true, musicOn: true, ctx: null };
  const rnd = seeded(77), noise = () => rnd() * 2 - 1;
  const safe = (fn) => { try { return fn(); } catch (e) { return null; } /* Ton ist Beiwerk */ };

  /* ---------- Klänge berechnen ---------- */
  /* Als Generator: Aufwendige Klänge geben nach jeder Stimme kurz ab, so ruckelt nichts */
  function* make(sec, fill) { const b = ctx.createBuffer(1, Math.ceil(RATE * sec), RATE), it = fill(b.getChannelData(0), b.length); if (it && it.next) yield* it; return b; }
  /* Bandpass zweiter Ordnung, Güte q; zieht Vokale und Anschläge aus dem Rauschen */
  function band(f, q) { let a = 0, b = 0; return (x) => { const g = 2 * Math.sin(Math.PI * Math.min(f, RATE / 6) / RATE); a += g * b; b += g * (x - a - b / q); return b / q; }; }
  const env = (t, at, de) => (t < 0 ? 0 : t < at ? t / at : Math.exp(-(t - at) / de));
  const peak = (d, v) => { let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); if (m) for (let i = 0; i < d.length; i++) d[i] *= v / m; };
  /* Menschenmenge: viele einzelne Stimmen mit eigener Tonhöhe, Einsatz und Vokalfarbe.
     bend(u): Tonverlauf über die Dauer, form: zwei Formanten in Hz */
  function* voices(d, n, len, o) {
    const N = d.length;
    for (let k = 0; k < n; k++) {
      const f0 = (rnd() < 0.45 ? 185 + rnd() * 120 : 105 + rnd() * 65) * (o.pitch || 1), start = Math.floor(rnd() * (o.spread || 0.2) * RATE), life = len * (0.6 + rnd() * 0.4), n1 = Math.min(N, start + Math.floor(life * RATE)), v1 = band(o.form[0] * (0.88 + rnd() * 0.24), 5), v2 = band(o.form[1] * (0.9 + rnd() * 0.2), 7);
      let ph = rnd(), vol = 0.4 + rnd() * 0.6; const vib = 4 + rnd() * 3, vp = rnd() * TAU, breath = 0.12 + rnd() * 0.25;
      for (let i = start; i < n1; i++) {
        const t = (i - start) / RATE, u = t / life, f = f0 * o.bend(u) * (1 + 0.018 * Math.sin(TAU * vib * t + vp)); ph += f / RATE; if (ph > 1) ph -= 1;
        const x = (1 - 2 * ph) * 0.6 + noise() * breath; d[i] += (v1(x) + 0.55 * v2(x)) * vol * Math.min(1, t / (o.at || 0.12)) * Math.pow(1 - u, o.fade || 1);
      }
      yield;
    }
  }
  const loopEnds = (d, fade) => { const F = Math.floor(fade * RATE), N = d.length - F; for (let i = 0; i < F; i++) { const u = i / F; d[i] = d[i] * Math.sqrt(u) + d[N + i] * Math.sqrt(1 - u); } return N / RATE; };
  const MAKE = {
    /* Schuss: dumpfer Ballkörper, Klatschen des Leders, kurzer Klick */
    kick: () => make(0.3, (d, n) => { let p = 0; const lb = band(1500, 1.2), lo = band(330, 1.5); for (let i = 0; i < n; i++) { const t = i / RATE; p += (52 + 175 * Math.exp(-t * 34)) / RATE; const x = noise(); d[i] = Math.sin(TAU * p) * env(t, 0.002, 0.055) + lb(x) * 1.6 * env(t, 0.001, 0.012) + lo(x) * 1.4 * env(t, 0.003, 0.035); } peak(d, 0.95); }),
    touch: () => make(0.14, (d, n) => { let p = 0; const lb = band(900, 1.4); for (let i = 0; i < n; i++) { const t = i / RATE; p += (95 + 120 * Math.exp(-t * 60)) / RATE; d[i] = Math.sin(TAU * p) * env(t, 0.002, 0.028) + lb(noise()) * 1.1 * env(t, 0.001, 0.014); } peak(d, 0.9); }),
    /* Tornetz: Fäden rauschen und schwingen nach */
    net: () => make(0.75, (d, n) => { const a = band(2600, 0.9), b = band(5200, 1.1), c = band(260, 1.2); for (let i = 0; i < n; i++) { const t = i / RATE, x = noise(), sw = 0.65 + 0.35 * Math.sin(TAU * (26 - 18 * t) * t); d[i] = (a(x) * env(t, 0.012, 0.13) + b(x) * 0.7 * env(t - 0.02, 0.03, 0.2)) * sw + c(x) * 1.6 * env(t, 0.004, 0.06); } peak(d, 0.85); }),
    /* Pfosten: Metallrohr mit unharmonischen Teiltönen */
    post: () => make(1.3, (d, n) => { const F = [[417, 1, 0.42], [1129, 0.7, 0.3], [1893, 0.5, 0.2], [2870, 0.32, 0.12], [4120, 0.2, 0.07]]; for (let i = 0; i < n; i++) { const t = i / RATE; let s = noise() * env(t, 0.0005, 0.006) * 0.8; for (const [f, v, de] of F) s += Math.sin(TAU * f * t) * v * env(t, 0.001, de); d[i] = s; } peak(d, 0.8); }),
    glove: () => make(0.22, (d, n) => { const a = band(1250, 1), b = band(420, 1.3); for (let i = 0; i < n; i++) { const t = i / RATE, x = noise(); d[i] = a(x) * (env(t, 0.001, 0.016) + 0.6 * env(t - 0.014, 0.001, 0.02)) + b(x) * 1.5 * env(t, 0.002, 0.04) + Math.sin(TAU * 120 * t) * 0.5 * env(t, 0.002, 0.04); } peak(d, 0.9); }),
    /* Trillerpfeife: zwei Kammern und eine Kugel, die den Ton schnell unterbricht */
    whistle: () => make(0.6, (d, n) => { const air = band(3000, 2); let p1 = 0, p2 = 0; for (let i = 0; i < n; i++) { const t = i / RATE, trill = 0.5 + 0.5 * Math.sin(TAU * 41 * t), f = 2780 + 110 * trill; p1 += f / RATE; p2 += f * 1.107 / RATE; d[i] = ((Math.sin(TAU * p1) + 0.55 * Math.sin(TAU * p2)) * (0.45 + 0.55 * trill) + air(noise()) * 0.5) * Math.min(1, t / 0.012) * Math.min(1, (n - i) / RATE / 0.05); } peak(d, 0.7); }),
    /* Publikum: Stimmengewirr als Schleife */
    crowd: () => make(6.5, function* (d, n) { const pool = [[560, 1100], [440, 900], [680, 1300], [380, 1900]]; for (let r = 0; r < 26; r++) { const w = pool[r % 4], a = band(w[0] * (0.9 + rnd() * 0.2), 3), b = band(w[1] * (0.9 + rnd() * 0.2), 4), p = rnd() * TAU, s1 = 1.6 + rnd() * 3.4, s2 = 0.3 + rnd() * 0.5, p2 = rnd() * TAU; let last = 0; for (let i = 0; i < n; i++) { const t = i / RATE; last = last * 0.55 + noise() * 0.45; const m = Math.max(0, Math.sin(TAU * s1 * t + p)) * (0.55 + 0.45 * Math.sin(TAU * s2 * t + p2)); d[i] += (a(last) + 0.5 * b(last)) * (0.25 + m); } yield; } peak(d, 0.7); }),
    roar: () => make(3.4, function* (d, n) { yield* voices(d, 46, 3.2, { form: [720, 1180], bend: (u) => 0.86 + 0.34 * Math.min(1, u * 5) - 0.12 * u, spread: 0.32, at: 0.1, fade: 1.3, pitch: 1.25 }); const a = band(1000, 0.7), b = band(2400, 0.9); let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < n; i++) { const t = i / RATE, x = noise(); d[i] = d[i] / m + (a(x) * 0.5 + b(x) * 0.2) * env(t, 0.22, 0.95); } peak(d, 0.95); }),
    /* Raunen nach einer vergebenen Chance: „Ohhh“ mit fallendem Ton */
    ooh: () => make(1.8, function* (d, n) { yield* voices(d, 34, 1.6, { form: [430, 820], bend: (u) => 1.16 - 0.34 * u, spread: 0.22, at: 0.14, fade: 1.2 }); const a = band(520, 0.9); let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] = d[i] / m + a(noise()) * 0.22 * env(i / RATE, 0.2, 0.5); peak(d, 0.85); }),
    /* Eine Silbe des Fangesangs, gesungen auf einem Ton (145 Hz) */
    sing: () => make(0.62, function* (d) { for (let k = 0; k < 22; k++) { const f = 145 * (k % 3 === 2 ? 2 : 1) * (1 + (rnd() - 0.5) * 0.022), s = Math.floor(rnd() * 0.05 * RATE), a = band(560 * (0.92 + rnd() * 0.16), 5), b = band(980 * (0.92 + rnd() * 0.16), 6); let p = rnd(); for (let i = s; i < d.length; i++) { const t = (i - s) / RATE; p += f / RATE; if (p > 1) p -= 1; const x = (1 - 2 * p) * 0.7 + noise() * 0.12; d[i] += (a(x) + 0.6 * b(x)) * Math.min(1, t / 0.05) * Math.min(1, Math.max(0, 0.56 - t) / 0.16); } yield; } peak(d, 0.8); }),
    /* Viele Hände klatschen, nie ganz gleichzeitig */
    claps: () => make(0.3, (d) => { for (let k = 0; k < 42; k++) { const s = Math.floor((rnd() + rnd()) * 0.022 * RATE), a = band(900 + rnd() * 1100, 1.6), v = 0.3 + rnd() * 0.7; for (let i = s; i < d.length; i++) { const t = (i - s) / RATE; if (t > 0.09) break; d[i] += a(noise()) * v * env(t, 0.0008, 0.013); } } peak(d, 0.85); }),
    drum: () => make(0.5, (d, n) => { let p = 0; const a = band(240, 1.2); for (let i = 0; i < n; i++) { const t = i / RATE; p += (62 + 50 * Math.exp(-t * 26)) / RATE; d[i] = Math.sin(TAU * p) * env(t, 0.003, 0.15) + a(noise()) * 0.8 * env(t, 0.002, 0.03); } peak(d, 0.95); }),
    rain: () => make(4, (d, n) => { const a = band(3800, 0.6), b = band(900, 0.7); for (let i = 0; i < n; i++) { const x = noise(); d[i] = a(x) * 0.35 + b(x) * 0.14 + (rnd() < 0.0016 ? noise() * 0.9 : 0); } peak(d, 0.6); }),
    /* Vögel am Waldrand und in der Nachbarschaft */
    birds: () => make(9, (d) => { for (let k = 0; k < 11; k++) { const s = rnd() * 7.6, f0 = 2600 + rnd() * 2200, m = 2 + Math.floor(rnd() * 5), v = 0.25 + rnd() * 0.75, up = rnd() < 0.5 ? 1 : -1; for (let j = 0; j < m; j++) { const s0 = Math.floor((s + j * 0.13) * RATE), L = Math.floor(0.085 * RATE); let p = 0; for (let i = 0; i < L && s0 + i < d.length; i++) { const u = i / L; p += (f0 + up * 700 * Math.sin(u * Math.PI) + 240 * (j % 2)) / RATE; d[s0 + i] += Math.sin(TAU * p) * Math.sin(u * Math.PI) * v; } } } peak(d, 0.5); }),
    wind: () => make(7, (d, n) => { let l = 0; const a = band(420, 1.1); for (let i = 0; i < n; i++) { const t = i / RATE; l = l * 0.9 + noise() * 0.1; d[i] = a(l) * (0.55 + 0.45 * Math.sin(TAU * t / 6 - 1)); } peak(d, 0.6); })
  };
  const open = {};
  /* einen Rechenschritt weiter; true, wenn der Klang fertig ist */
  function advance(k) { if (bank[k]) return true; const q = (open[k] || (open[k] = MAKE[k]())).next(); if (q.done) { bank[k] = q.value; delete open[k]; } return q.done; }
  const buf = (k) => { while (!advance(k)); return bank[k]; };

  /* ---------- Mischpult: Effekte, Musik, Hall der Kulisse, Begrenzer ---------- */
  function setup() {
    const cp = ctx.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; cp.attack.value = 0.004; cp.release.value = 0.18; cp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = 0.9; out.connect(cp); fxBus = ctx.createGain(); fxBus.connect(out); musBus = ctx.createGain(); musBus.gain.value = 0; musBus.connect(out);
    wet = ctx.createConvolver(); const wg = ctx.createGain(); wg.gain.value = 0.3; fxBus.connect(wet); wet.connect(wg); wg.connect(out); room(0.35, 0.5);
    /* Die langen Klänge entstehen nacheinander in Pausen, damit nichts ruckelt */
    const todo = ['kick', 'touch', 'net', 'glove', 'whistle', 'post', 'claps', 'drum', 'crowd', 'ooh', 'sing', 'roar']; const work = () => { const t = performance.now(); while (todo.length && performance.now() - t < 6) if (safe(() => advance(todo[0])) !== false) todo.shift(); if (todo.length) setTimeout(work, 24); }; setTimeout(work, 200);
  }
  function room(sec, col) { const key = sec + '/' + col; if (hall === key) return; hall = key; const n = Math.ceil(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0; for (let i = 0; i < n; i++) { l = l * col + noise() * (1 - col); d[i] = l * Math.pow(1 - i / n, 2.4); } } wet.buffer = b; }
  const live = () => A.on && ctx && ctx.state !== 'closed';
  /* Einen Klang abspielen; at: Verzögerung in s, pan: -1 links bis 1 rechts */
  function play(k, vol, o) {
    if (!live()) return null; o = o || {};
    return safe(() => {
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf(k); s.playbackRate.value = o.rate || 1; g.gain.value = vol; s.connect(g); let last = g;
      if (o.pan && ctx.createStereoPanner) { last = ctx.createStereoPanner(); last.pan.value = clamp(o.pan, -1, 1); g.connect(last); }
      last.connect(o.bus || fxBus); if (o.loop) { s.loop = true; s.loopEnd = o.loop === true ? s.buffer.duration : o.loop; } s.start(ctx.currentTime + (o.at || 0), o.off || 0); if (o.len) s.stop(ctx.currentTime + (o.at || 0) + o.len); return { s, g };
    });
  }
  const vary = (n) => 1 + (Math.random() - 0.5) * n;
  const ramp = (p, v, sec) => safe(() => { const t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + sec); });

  /* ---------- Publikum und Umgebung ---------- */
  let beds = [], crowd = null, level = 0, mood = 1, chantAt = 0, chantNo = 0, timers = [];
  const later = (fn, s) => { timers.push(setTimeout(fn, s * 1000)); };
  function bed(k, vol, loop) { const b = buf(k), end = b.looped || (b.looped = loopEnds(b.getChannelData(0), loop)); const n = play(k, 0.0001, { loop: end, off: Math.random() * end * 0.9 }); if (n) { ramp(n.g.gain, vol, 1.2); beds.push(n); } return n; }
  const base = () => 0.16 * level * (0.45 + 0.55 * mood);

  /* ---------- Musik ---------- */
  const N = (s) => { const m = /^([A-G])(#?)(\d)$/.exec(s); return 440 * Math.pow(2, ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0) + (m[3] - 4) * 12 - 9) / 12); };
  /* Akkorde je Takt; die Melodie steht in Achteln, „-“ hält den Ton, „.“ ist Pause */
  const SONGS = {
    titel: { bpm: 112, bars: [['C3', 'E4 G4 C5'], ['G2', 'D4 G4 B4'], ['A2', 'E4 A4 C5'], ['F2', 'C4 F4 A4'], ['C3', 'E4 G4 C5'], ['G2', 'D4 G4 B4'], ['F2', 'C4 F4 A4'], ['G2', 'D4 G4 B4'], ['A2', 'E4 A4 C5'], ['F2', 'C4 F4 A4'], ['C3', 'E4 G4 C5'], ['G2', 'D4 G4 B4'], ['A2', 'E4 A4 C5'], ['F2', 'C4 F4 A4'], ['G2', 'D4 G4 B4'], ['G2', 'D4 F4 B4']],
      lead: 'E5 . G5 . A5 G5 - E5 | D5 - . B4 D5 - G4 . | C5 . E5 . G5 E5 - C5 | A4 - C5 - A4 - . . | E5 . G5 . A5 G5 - C6 | B5 - . G5 A5 - G5 . | A5 - G5 F5 E5 - D5 - | G5 - - - . . . . | A5 - A5 C6 B5 A5 - E5 | F5 - A5 - G5 - F5 . | E5 - G5 C6 - G5 E5 - | D5 - - B4 D5 - . . | A5 - A5 C6 B5 A5 - E5 | F5 - A5 - C6 - A5 . | B5 - A5 G5 - F5 D5 - | G5 - - - B4 - D5 -' },
    sieg: { bpm: 132, once: true, bars: [['C3', 'E4 G4 C5'], ['F2', 'F4 A4 C5'], ['G2', 'G4 B4 D5'], ['C3', 'G4 C5 E5']], lead: 'G4 C5 E5 G5 - E5 G5 - | A5 - A5 F5 - A5 C6 - | B5 - A5 B5 - D5 G5 - | C6 - - - - - - -' },
    aus: { bpm: 84, once: true, bars: [['A2', 'E4 A4 C5'], ['F2', 'C4 F4 A4']], lead: 'E5 - D5 - C5 - B4 - | A4 - - - - - - -' }
  };
  const songs = {}; let now = null, want = null;
  /* Partitur einmal rechnen lassen; der Ausklang wird vorn eingemischt, so ist die Schleife nahtlos */
  function song(k) {
    if (songs[k]) return songs[k];
    const J = SONGS[k], len = J.bars.length * 240 / J.bpm; let sum = null, p = Promise.resolve();
    /* je vier Takte ein eigener Rechengang, das hält die Last klein */
    for (let from = 0; from < J.bars.length; from += 4) p = p.then(() => part(k, from)).then((r) => { const at = Math.round(from * 240 / J.bpm * RATE), src = r.getChannelData(0); if (!sum) sum = new Float32Array(Math.ceil((len + (J.once ? 1.6 : 0)) * RATE)); for (let i = 0; i < src.length; i++) { const j = at + i; if (j < sum.length) sum[j] += src[i]; else if (!J.once) sum[j - sum.length] += src[i]; } });
    return (songs[k] = p.then(() => { const b = ctx.createBuffer(1, sum.length, RATE); b.getChannelData(0).set(sum); return { b, loop: !J.once }; }));
  }
  function part(k, from) {
    return new Promise((done, fail) => {
      const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, J = SONGS[k], e8 = 30 / J.bpm, len = Math.min(4, J.bars.length - from) * 8 * e8, tail = 1.6, c = new Off(1, Math.ceil((len + tail) * RATE), RATE), mix = c.createGain(); mix.gain.value = 0.5; mix.connect(c.destination);
      const nb = c.createBuffer(1, RATE, RATE), nd = nb.getChannelData(0); for (let i = 0; i < RATE; i++) nd[i] = noise();
      const note = (type, f, t, d, v, cut, at) => { const o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); o.type = type; o.frequency.value = f; l.type = 'lowpass'; l.frequency.setValueAtTime(cut * 1.8, t); l.frequency.exponentialRampToValueAtTime(cut, t + Math.min(d, 0.18)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (at || 0.006)); g.gain.setTargetAtTime(v * 0.55, t + 0.05, 0.12); g.gain.setTargetAtTime(0, t + d, 0.05); o.connect(l); l.connect(g); g.connect(mix); o.start(t); o.stop(t + d + 0.45); };
      const hit = (f, q, t, v, de, type) => { const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; l.type = type || 'bandpass'; l.frequency.value = f; l.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + de); s.connect(l); l.connect(g); g.connect(mix); s.start(t, rnd() * 0.5); s.stop(t + de + 0.02); };
      const boom = (t, v) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.11); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24); o.connect(g); g.connect(mix); o.start(t); o.stop(t + 0.26); };
      const lead = J.lead.split('|').map((b) => b.trim().split(/\s+/));
      J.bars.slice(from, from + 4).forEach(([bass, ch], n0) => {
        const b = from + n0, t0 = n0 * 8 * e8, full = !J.once && b >= 8, notes = ch.split(' ');
        [0, 3, 6].forEach((s) => note('triangle', N(bass), t0 + s * e8, e8 * (s === 6 ? 1.6 : 2.4), 0.5, 900)); if (full) note('sawtooth', N(bass) * 2, t0 + 4 * e8, e8 * 1.4, 0.08, 600);
        notes.forEach((n, i) => { [1, 2.5 + 0.5, 5, 7].forEach((s, j) => note('square', N(n), t0 + s * e8 + i * 0.008, e8 * 0.45, j % 2 ? 0.045 : 0.06, 1500)); note('sine', N(n), t0, 7.6 * e8, 0.055, 2000, 0.12); });
        let hold = null; const bar = lead[b]; bar.forEach((x, s) => { if (/^[A-G]/.test(x)) { let L = 1; while (bar[s + L] === '-') L++; hold = N(x); note('triangle', hold, t0 + s * e8, L * e8 * 0.9, 0.3, 3200, 0.01); note('square', hold, t0 + s * e8 + 0.004, L * e8 * 0.8, 0.05, 2100, 0.015); note('triangle', hold, t0 + s * e8 + e8 * 1.5, L * e8 * 0.5, 0.055, 1800, 0.01); } });
        if (k !== 'aus') { [0, 4].forEach((s) => boom(t0 + s * e8, 0.8)); if (full) boom(t0 + 6.5 * e8, 0.5); [2, 6].forEach((s) => { hit(1700, 0.8, t0 + s * e8, 0.42, 0.13); hit(1250, 1.2, t0 + s * e8 + 0.012, 0.3, 0.09); }); for (let s = 0; s < 8; s++) hit(8200, 0.7, t0 + s * e8, s % 2 ? 0.13 : 0.07, s === 7 ? 0.1 : 0.035, 'highpass'); if (full) for (let s = 0; s < 8; s++) hit(6500, 0.8, t0 + (s + 0.5) * e8, 0.03, 0.025, 'highpass'); }
      });
      c.oncomplete = (e) => done(e.renderedBuffer); const p = c.startRendering(); if (p && p.catch) p.catch(fail);
    });
  }
  function silence(sec) { if (!now) return; const n = now; now = null; ramp(n.g.gain, 0, sec); safe(() => n.s.stop(ctx.currentTime + sec + 0.05)); }
  function sync() { /* gewünschtes Stück und tatsächlich laufendes in Einklang bringen */
    if (!ctx) return; const k = A.on && A.musicOn ? want : null; if (now && now.k === k) return; silence(0.5); if (!k) return; ramp(musBus.gain, 1, 0.1);
    song(k).then((r) => { if (want !== k || (now && now.k === k) || !A.on || !A.musicOn) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = r.b; s.loop = !!r.loop; g.gain.value = 0; s.connect(g); g.connect(musBus); s.start(); now = { s, g, k }; ramp(g.gain, r.loop ? 0.34 : 0.5, r.loop ? 0.8 : 0.02); if (!r.loop) { want = null; s.onended = () => { if (now && now.s === s) now = null; }; } }).catch(() => { /* ohne Musik weiter */ });
  }

  Object.assign(A, {
    unlock() {
      if (!A.on) return;
      safe(() => { if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = A.ctx = new AC(); setup(); sync(); } if (ctx.state !== 'running' && !document.hidden) ctx.resume(); });
    },
    setOn(on) { A.on = on; if (on) { A.unlock(); sync(); } else { A.crowdStop(); silence(0.1); } },
    setMusic(on) { A.musicOn = on; sync(); },
    /* 'titel' läuft als Schleife, 'sieg' und 'aus' einmal, null: Stille */
    music(k) { want = k; sync(); },
    sleep() { if (ctx) safe(() => ctx.suspend()); }, wake() { if (ctx && A.on) safe(() => ctx.resume()); },
    kick(q) { q = clamp(q == null ? 0.6 : q, 0, 1); if (q < 0.45) play('touch', 0.25 + q * 0.7, { rate: vary(0.12) }); else play('kick', 0.35 + 0.5 * q, { rate: vary(0.1) * (1.12 - q * 0.16) }); },
    tone(f1, f2, d, vol) { if (!live()) return; safe(() => { const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(fxBus); o.start(t); o.stop(t + d + 0.02); }); },
    /* kurzer Rauschstoß für Kleinigkeiten in den Mini-Spielen */
    thud(vol, f) { if (!live()) return; safe(() => { const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; s.buffer = buf('hiss'); l.type = 'bandpass'; l.frequency.value = f || 900; g.gain.setValueAtTime(vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.11); s.connect(l); l.connect(g); g.connect(fxBus); s.start(t, Math.random() * 0.4); s.stop(t + 0.12); }); },
    whistle(kind) { if (kind === 'end') { play('whistle', 0.3, { len: 0.2 }); play('whistle', 0.3, { at: 0.32, len: 0.2 }); play('whistle', 0.34, { at: 0.64, rate: 0.98 }); } else play('whistle', 0.3, { len: kind === 'short' ? 0.18 : 0.6 }); },
    save() { play('glove', 0.7, { rate: vary(0.1) }); A.crowdSwell(0.6, 1.4); },
    net() { play('net', 0.55, { rate: vary(0.08) }); }, post() { play('post', 0.5, { rate: vary(0.06) }); },
    conceded() { A.net(); if (level) play('ooh', 0.3 * level, { rate: 0.9 }); A.tone(300, 150, 0.4, 0.07); },
    miss() { play('ooh', 0.12 + 0.4 * level, { rate: vary(0.08) }); },
    cheer(vol) { vol = vol || 0.22; play('roar', Math.min(0.75, vol * 1.9), { rate: vary(0.06) }); if (level) play('claps', 0.12, { at: 0.5 }); [[523, 0], [659, 0.09], [784, 0.18]].forEach(([f, s]) => later(() => A.tone(f, f * 1.01, 0.22, 0.05), s)); A.crowdSwell(1, 2.6); },
    /* Publikum einschalten. place: Kulisse 0 bis 4, rain: Regen dazu */
    crowdStart(lv, place, rain) {
      A.crowdStop(); level = lv || 0; mood = 1; if (!live()) return;
      safe(() => { if (place != null) room(...[[0.35, 0.55], [0.8, 0.8], [1.5, 0.72], [1.9, 0.7], [2.3, 0.68]][place] || [0.6, 0.6]); if (level) { crowd = bed('crowd', base(), 0.5); if (crowd) crowd.s.playbackRate.value = level < 0.5 ? 1.1 : 0.94; } if (place === 0 || place === 1) bed('birds', place ? 0.07 : 0.035, 0.3); if (place === 1) bed('wind', 0.1, 0.8); if (rain) bed('rain', 0.12, 0.3); }); chantAt = 0;
    },
    crowdStop() { timers.forEach(clearTimeout); timers = []; for (const n of beds) { ramp(n.g.gain, 0, 0.35); safe(() => n.s.stop(ctx.currentTime + 0.4)); } beds = []; crowd = null; },
    /* Welle: amount 0..1, z. B. bei „Perfekt“ klein, beim Sieg groß */
    crowdSwell(amount, dur) { if (!crowd) return; safe(() => { const t = ctx.currentTime, p = crowd.g.gain, b = base(); p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(b + 0.42 * amount * level, t + 0.18); p.linearRampToValueAtTime(b, t + (dur || 1.2)); }); },
    /* Stimmung: -1 Rückstand (leiser, keine Gesänge) bis 1 Führung */
    mood(m) { mood = clamp(0.5 + m * 0.5, 0, 1); if (crowd) ramp(crowd.g.gain, base(), 1.5); },
    /* Fangesänge: Trommel und Klatschen im Wechsel mit gesungenen Silben */
    clapChant() {
      if (!live() || !crowd || mood < 0.4) return; const v = 0.1 + 0.32 * level * mood, pan = (Math.random() - 0.5) * 0.9, o = (at, x) => Object.assign({ at, pan }, x);
      if (chantNo++ % 2) { /* gesungen: „Oh, oh-oh, ohh“ */ const st = [[0, 0], [0.5, 5], [0.75, 5], [1.25, 7], [1.75, 5], [2.25, 3], [2.75, 0]]; for (const [at, h] of st) play('sing', v * 0.8, o(at, { rate: Math.pow(2, h / 12) })); for (let s = 0; s < 7; s++) play('drum', v * 0.55, o(s * 0.5)); }
      else [0, 0.5, 1, 1.25, 1.5, 2.25, 2.5].forEach((at, i) => { play('claps', v * 0.8, o(at, { rate: vary(0.08) })); if (i < 2 || i === 4) play('drum', v * 0.7, o(at)); });
    }
  });
  MAKE.hiss = () => make(0.6, (d, n) => { for (let i = 0; i < n; i++) d[i] = noise(); });
  A.dev = { MAKE, SONGS, song, buf, get level() { return level; }, get mood() { return mood; }, get playing() { return now && now.k; }, get want() { return want; } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) A.sleep(); else A.wake(); });
  document.addEventListener('pause', () => A.sleep(), false); document.addEventListener('resume', () => A.wake(), false);
  return A;
})();
