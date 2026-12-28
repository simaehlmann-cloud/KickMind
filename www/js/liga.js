/* KickMind – Liga und Familien-Duell. Beide nutzen das Match aus match.js mit eigenen Regeln.
   Liga: acht Teams, sieben Spieltage, Auf- und Abstieg. Die anderen Spiele werden aus dem
   Startwert der Saison berechnet, gespeichert werden nur die eigenen Ergebnisse.
   Duell: zwei Spieler, dieselben fünf Szenen (gleicher Startwert), jede gelungene zählt. */
"use strict";
const LIGA = (() => {
  const DIV = ['Kreisliga', 'Landesliga', 'Topliga'], ROUNDS = 7, COINS = { w: 20, d: 8, up: 80, champ: 200 };
  const teams = () => [...RIVALS, ...LIGA_TEAMS];
  const strength = (i, div) => [0.5, 0.58, 0.62, 0.7, 0.85, 0.35, 0.42][i] + div * 0.05;
  /* Spielplan nach dem Kreisverfahren: Team 0 bist du, 1 bis 7 die Gegner */
  function pairs(r) { const ring = [1, 2, 3, 4, 5, 6, 7].map((x) => ((x - 1 + r) % 7) + 1), a = [0, ...ring], out = []; for (let i = 0; i < 4; i++) out.push([a[i], a[7 - i]]); return out; }
  const foe = (r) => { const p = pairs(r).find((x) => x.includes(0)); return (p[0] === 0 ? p[1] : p[0]) - 1; };
  const home = (r) => r % 2 === 0;
  function goals(rng, s) { let g = 0; for (let k = 0; k < 5; k++) if (rng() < 0.14 + s * 0.3) g++; return g; }
  function table() {
    const L = S.liga, T = Array.from({ length: 8 }, (_, i) => ({ i, p: 0, n: 0, f: 0, a: 0 })), add = (i, f, a) => { const t = T[i]; t.n++; t.f += f; t.a += a; t.p += f > a ? 3 : f === a ? 1 : 0; };
    for (let r = 0; r < L.res.length; r++) { const rng = seeded(L.seed + r * 101); for (const [x, y] of pairs(r)) { if (x === 0 || y === 0) { const [f, a] = L.res[r], o = x || y; add(0, f, a); add(o, a, f); } else { const g = goals(rng, strength(x - 1, L.div)), h = goals(rng, strength(y - 1, L.div)); add(x, g, h); add(y, h, g); } } }
    return T.sort((a, b) => b.p - a.p || (b.f - b.a) - (a.f - a.a) || b.f - a.f || a.i - b.i);
  }
  const place = () => table().findIndex((t) => t.i === 0) + 1;
  function venue(r) { const open = STAGES.map((s, i) => i).filter(stageUnlocked), foeHome = foe(r); if (home(r)) return stageUnlocked(S.uiStage) ? S.uiStage : 0; return open.includes(foeHome) ? foeHome : open[r % open.length]; }
  function render() {
    const L = S.liga, R = teams()[foe(L.res.length)]; $('#liga-sub').textContent = _t('{l} · Spieltag {n} von {m}', { l: _t(DIV[L.div]), n: L.res.length + 1, m: ROUNDS });
    $('#liga-next').textContent = _t(home(L.res.length) ? 'Heimspiel gegen {t} ({n})' : 'Auswärts bei {t} ({n})', { t: _t(R.team), n: R.name });
    $('#liga-tab').innerHTML = table().map((t, k) => `<tr class="${t.i ? '' : 'me '}${k < 2 && L.div < 2 ? 'up' : k > 5 && L.div > 0 ? 'down' : ''}"><td>${k + 1}</td><td>${esc(t.i ? _t(teams()[t.i - 1].team) : player.name)}</td><td>${t.n}</td><td>${t.f}:${t.a}</td><td>${t.p}</td></tr>`).join('');
    $('#btn-liga').disabled = !MATCH.fits(0);
  }
  function play() {
    const L = S.liga, r = L.res.length, st = venue(r), R = teams()[foe(r)]; if (!MATCH.fits(0)) { toast(_t('Die Liga braucht die 3D-Ansicht.'), 'warn'); return; }
    if (breakDue() && $('#break').hidden) { openBreak(play); return; }
    openExtra({ st, m: r, rv: R, lv: [L.div * 2, r], tie: true, mix: true, plan: MATCH_PLAN[Math.min(4, L.div * 2 + (r > 3 ? 1 : 0))][r % 6], day: _t('{l}, Spieltag {n}', { l: _t(DIV[L.div]), n: r + 1 }), line: (R.lines[r % R.lines.length]), zaehlt: true }, done);
  }
  function done(r) {
    const L = S.liga, p0 = perkSnap(); if (r.quit && !r.log.length) { back('mehr'); return; }
    const f = r.quit ? 0 : r.home, a = r.quit ? Math.max(3, r.away) : r.away; for (const x of r.log) { skillResult(x.gi, L.div * 4 + 2, x.ok, 0, 0.6, false); if (x.ok) award('g' + x.gi); }
    const war = POKAL.offen(), coins = f > a ? COINS.w : f === a ? COINS.d : 0; L.res.push([f, a]); let sub = _t(f > a ? 'Drei Punkte!' : f === a ? 'Ein Punkt.' : 'Keine Punkte.') + (coins ? ' ' + _t('+{n} Münzen', { n: coins }) : ''), extra = 0; const pos = place(), over = L.res.length >= ROUNDS, rows = tableRows(); if (r.quit) sub = _t('Abgebrochen, das Spiel zählt 0:{n}.', { n: a });
    if (over) { /* Saisonende: Auf- und Abstieg, neuer Startwert */
      if (L.div === 2 && pos === 1) { L.champ++; extra = COINS.champ; sub = _t('Meister der Topliga! +{n} Münzen', { n: extra + coins }); } else if (pos <= 2 && L.div < 2) { L.div++; L.ups++; extra = COINS.up; sub = _t('Platz {p}: Aufstieg in die {l}! +{n} Münzen', { p: pos, l: _t(DIV[L.div]), n: extra + coins }); } else if (pos > 6 && L.div > 0) { L.div--; sub = _t('Platz {p}: Abstieg in die {l}. Nächste Saison geht es wieder hoch!', { p: pos, l: _t(DIV[L.div]) }); } else sub = _t('Saison beendet auf Platz {p}.', { p: pos }) + (coins ? ' ' + _t('+{n} Münzen', { n: coins }) : '');
      L.res = []; L.seed = 1 + Math.floor(Math.random() * 1e6); POKAL.saisonEnde(); }
    else if (!war && POKAL.offen()) sub += ' ' + _t('Die nächste Pokalrunde ist offen.');
    S.coins = Math.min(9999999, S.coins + coins + extra); S.earned += coins + extra; S.cnt.tricks += r.tricks || 0; persist(); checkTrophies({ run: {} }); back('mehr'); audio.music(extra || f > a ? 'sieg' : 'aus'); if (extra) audio.cheer(0.3);
    const gain = perkGain(p0); if (gain) sub += ' ' + gain + '.';
    fin({ title: _t(over ? 'Saisonende' : f > a ? 'Sieg' : f === a ? 'Unentschieden' : 'Niederlage'), sub, us: player.name, them: r.rival.name.split(' ')[0], cu: look('jersey'), ct: r.kit, score: f + ':' + a, body: rows, go: _t(over ? 'Neue Saison' : 'Nächstes Spiel'), onGo: play });
  }
  const tableRows = () => `<table class="liga-tab"><tbody>${table().map((t, k) => `<tr class="${t.i ? '' : 'me'}"><td>${k + 1}</td><td>${esc(t.i ? _t(teams()[t.i - 1].team) : player.name)}</td><td>${t.f}:${t.a}</td><td>${t.p}</td></tr>`).join('')}</tbody></table>`;
  return { render, play, goals, strength, table, place, pairs, foe, done, DIV, teams };
})();

/* Der Aufbau der 3D-Bühne braucht auf dem Handy einen Moment: erst den Hinweis zeichnen, dann bauen */
function mitHinweis(fn, neu) { /* neu: es wird auf jeden Fall eine Bühne gebaut */
  if ((MATCH.ready() && !neu) || !MATCH.fits(0)) { fn(); return; }
  const box = $('#load'); if (!box.hidden) return; box.hidden = false; const ende = () => { box.hidden = true; };
  setTimeout(() => { try { fn(); } finally { setTimeout(ende, 60); } }, 50); // 50 ms reichen für ein Bild
}
/* Übungsmatch: jede Szene einmal in Ruhe, ohne Uhr und ohne Wertung */
function playPractice() {
  S.practiced = true; persist(); if (!MATCH.fits(0)) { toast(_t('Das Übungsmatch braucht die 3D-Ansicht.'), 'warn'); return; }
  openExtra({ st: 0, m: 0, calm: true, tie: true, plan: 'ADETXF', day: _t('Übungsmatch'), head: player.name, sub: _t('Probier alle Szenen in Ruhe aus. Keine Uhr, und was schiefgeht, darfst du wiederholen.'), line: '' }, (r) => {
    back('karriere'); if (r.quit) return; audio.music('sieg'); const n = r.log.filter((x) => x.ok).length, sug = suggestedRun(S.uiStage);
    fin({ title: _t('Übung geschafft'), sub: _t(n === r.log.length ? 'Alles geklappt! Du bist bereit für dein Match.' : 'Du kennst jetzt alle Szenen. Üben kannst du jederzeit wieder, in der Karriere ganz unten.'), us: '', them: '', score: n + '/' + r.log.length, body: `<ul class="fin-list">${r.kinds.map((k, i) => `<li><span>${r.log[i].ok ? '✅' : '🔁'}</span><span>${esc(_t(SCENE_NAME[k]))}</span><span></span></li>`).join('')}</ul>`, go: _t('Zum Match'), onGo: sug ? () => startRun(sug) : null });
  });
}

/* Trickschule: drei Tricks mit dem Steuerknopf, danach ein Dribbling zum Anwenden */
function playSchool() {
  if (!MATCH.fits(0)) { toast(_t('Die Trickschule braucht die 3D-Ansicht.'), 'warn'); return; }
  if (!S.settings.stick) { toast(_t('Die Trickschule braucht den Steuerknopf. Schalte ihn in den Einstellungen ein.'), 'warn'); return; }
  openExtra({ st: 0, m: 0, calm: true, schule: true, tie: true, plan: '123X', day: _t('Trickschule'), head: player.name, sub: _t('Übersteiger, Sohlenzieher und Tunnel: Jeder Trick muss zweimal sitzen, dann wendest du sie im Dribbling an.'), line: '' }, (r) => {
    back('karriere'); if (r.quit) return; audio.music('sieg'); const n = r.log.filter((x) => x.ok).length;
    fin({ title: _t('Trickschule geschafft'), sub: _t('Setz die Tricks jetzt im Angriff und im Dribbling ein. „Trick“ leuchtet grün, wenn der Moment stimmt.'), us: '', them: '', score: n + '/' + r.log.length, body: `<ul class="fin-list">${r.kinds.map((k, i) => `<li><span>${r.log[i].ok ? '✅' : '🔁'}</span><span>${esc(_t(SCENE_NAME[k]))}</span><span></span></li>`).join('')}</ul>`, go: _t('Noch mal üben'), onGo: playSchool });
  });
}

/* Match außerhalb der Karriere öffnen: keine Sterne, kein Spieltag */
function openExtra(o, onDone) { audio.unlock(); endMiniGame(); G.state = 'match'; G.mode = 'extra'; G.m3 = null; G.stickers = []; G.venue = o.st; ui.over.hidden = true; ui.pause.hidden = true; $('#fin').hidden = true; const p = Object.assign({ derby: false, cup: false, onDone: (r) => { audio.crowdStop(); G.state = 'menu'; onDone(r); if (!o.calm && !o.fair) WOCHE.match(r); if (o.zaehlt && !r.quit) WOCHE.add({ liga: 1 }); }, onFail: () => { G.state = 'menu'; back('mehr'); toast(_t('Die 3D-Ansicht ist ausgefallen. Bitte starte die App neu.'), 'warn'); } }, o); if (o.frei) openSpiel(p); else { showScreen('match'); MATCH.open(p); } }
function back(panel) { showScreen('start'); renderStart(); if (panel) openPanel(panel); }
/* Ergebnis-Fenster für Liga und Duell */
let finGo = null;
function fin(o) {
  const team = (el, name, col) => { el.textContent = name; el.style.background = col || '#3b3e63'; el.style.color = luminance(col || '#3b3e63') > 0.6 ? '#1b1a2e' : '#ffffff'; };
  $('#fin-title').textContent = o.title; $('#fin-sub').textContent = o.sub || ''; $('#fin-score').textContent = o.score; team($('#fin-us'), o.us, o.cu); team($('#fin-them'), o.them, o.ct); $('#fin-us').parentElement.classList.toggle('solo', !o.us && !o.them); $('#fin-us').hidden = !o.us; $('#fin-them').hidden = !o.them; $('#fin-body').innerHTML = o.body || ''; $('#fin-go').textContent = o.go; $('#fin-go').hidden = !o.onGo; finGo = o.onGo; $('#fin').hidden = false; $(o.onGo ? '#fin-go' : '#fin-close').focus({ preventScroll: true });
}
$('#fin-go').addEventListener('click', () => { $('#fin').hidden = true; audio.music('titel'); if (finGo === openPaywall) openPaywall(); else if (finGo) mitHinweis(finGo); });
$('#fin-close').addEventListener('click', () => { $('#fin').hidden = true; audio.music('titel'); });
$('#btn-liga').addEventListener('click', () => mitHinweis(LIGA.play));

const DUELL = (() => {
  const LV = [['Leicht', [0, 2]], ['Mittel', [1, 5]], ['Schwer', [4, 3]]], ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', KEY = 21; let sel = { b: 'gast', la: 1, lb: 1, lc: 1 }, run = null;
  const guest = () => { const d = defaultSave(); d.player.name = _t('Gast'); const mine = figureOf(null).jersey, i = LOOKS.jersey.colors.findIndex((c) => Math.abs(luminance(c) - luminance(mine)) > 0.25); d.player.jersey = i < 0 ? 0 : i; d.player.number = 2; return d; };
  /* fünf Szenen aus dem Startwert: immer mit Torwart-Szene und Freistoß oder Dribbling */
  function plan(seed) { const r = seeded(seed * 31 + 7), pool = ['A', 'D', 'E', r() < 0.5 ? 'X' : 'F'], out = ['T', r() < 0.5 ? 'F' : 'X']; while (out.length < 5) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]); for (let i = 4; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out.join(''); }
  function render() {
    const others = PROF.ids.filter((i) => i !== PROF.active); if (sel.b !== 'gast' && !others.includes(sel.b)) sel.b = 'gast'; const lv = (k, v) => `<select data-k="${k}">${LV.map(([n], i) => `<option value="${i}"${v === i ? ' selected' : ''}>${esc(_t(n))}</option>`).join('')}</select>`;
    $('#duell-setup').innerHTML = `<div class="duell-row"><label>${esc(player.name)}${lv('la', sel.la)}</label><label>${esc(sel.b === 'gast' ? _t('Gast') : profileData(sel.b).player.name)}${lv('lb', sel.lb)}</label></div><div class="duell-row" style="grid-template-columns:1fr"><label>${esc(_t('Gegner'))}<select data-k="b"><option value="gast">${esc(_t('Gast'))}</option>${others.map((i) => `<option value="${esc(i)}"${sel.b === i ? ' selected' : ''}>${esc(profileData(i).player.name)}</option>`).join('')}</select></label></div>`;
    $('#sel-lc').innerHTML = LV.map(([n], i) => `<option value="${i}"${sel.lc === i ? ' selected' : ''}>${esc(_t(n))}</option>`).join(''); renderFriends();
    $('#btn-duell').disabled = $('#btn-code-new').disabled = $('#btn-code-go').disabled = !MATCH.fits(0);
  }
  $('#duell-setup').addEventListener('change', (e) => { const k = e.target.dataset.k; if (!k) return; sel[k] = k === 'b' ? e.target.value : +e.target.value; render(); });
  /* Code aus zwölf Zeichen, ohne Namen: Art (1 Bit, 1 = Antwort), Startwert (14), Stufe (2), die fünf Szenen (5), Trikotfarbe (3),
     Rückennummer (7), zufällige Kennung des Spielers (16), Prüfsumme (12) */
  const FELD = [['re', 1], ['seed', 14], ['lvl', 2], ['bits', 5], ['col', 3], ['no', 7], ['id', 16]];
  const sum = (t) => { let h = KEY; for (const c of t) h = (h * 33 + (c === '1' ? 7 : 3)) & 0xfffff; return (h ^ (h >> 8)) & 4095; };
  const bin = (v, n) => v.toString(2).padStart(n, '0');
  function encode(d) { let t = FELD.map(([k, n]) => bin(d[k], n)).join(''); t += bin(sum(t), 12); return t.match(/.{5}/g).map((x) => ABC[parseInt(x, 2)]).join('').match(/.{4}/g).join('-'); }
  /* nimmt auch die ganze kopierte Nachricht: der Code ist darin die Folge aus drei Vierergruppen */
  function decode(raw) {
    const t = String(raw || '').toUpperCase(), g = /(?:^|[^A-Z0-9])([A-Z2-9]{4})[-–— ]([A-Z2-9]{4})[-–— ]([A-Z2-9]{4})(?![A-Z0-9])/.exec(t), c = (g ? g.slice(1).join('') : t.replace(/[^A-Z0-9]/g, '')).replace(/O/g, 'Q').replace(/I/g, 'J');
    if (c.length !== 12 || [...c].some((x) => !ABC.includes(x))) return null;
    const b = [...c].map((x) => bin(ABC.indexOf(x), 5)).join(''), d = {}; if (sum(b.slice(0, 48)) !== parseInt(b.slice(48), 2)) return null;
    let i = 0; for (const [k, n] of FELD) { d[k] = parseInt(b.slice(i, i + n), 2); i += n; }
    return d.lvl < 3 && d.col < LOOKS.jersey.colors.length && d.no >= 1 && d.no <= 99 && d.id && d.seed ? d : null;
  }
  const okOf = (bits) => Array.from({ length: 5 }, (_, i) => !!(bits >> i & 1)), bitsOf = (ok) => ok.reduce((a, x, i) => a | (x ? 1 << i : 0), 0), ptsOf = (bits) => okOf(bits).filter(Boolean).length;
  const myId = () => S.duell.id || (S.duell.id = 1 + Math.floor(Math.random() * 65535));
  const myCode = (re, seed, lvl, bits) => encode({ re, seed, lvl, bits, col: player.jersey, no: player.number, id: myId() });
  /* Freunde kennt die App nur an Kennung, Trikot und Nummer. Einen Namen gibt man ihnen selbst, er bleibt auf dem Gerät */
  const nameOf = (f) => f.name || _t('Nummer {n} in {c}', { n: f.no, c: _t(LOOKS.jersey.names[f.col]) });
  function friend(d) { const L = S.duell.fr; let f = L.find((x) => x.id === d.id); if (f) L.splice(L.indexOf(f), 1); else f = { id: d.id, name: '', w: 0, d: 0, l: 0 }; f.col = d.col; f.no = d.no; L.unshift(f); L.length = Math.min(L.length, 20); return f; }
  function book(d, mine) { const f = friend(d), a = ptsOf(mine), b = ptsOf(d.bits); f[a > b ? 'w' : a < b ? 'l' : 'd']++; S.duell.n++; if (a > b) S.duell.w++; persist(); checkTrophies({ run: {} }); return f; }
  const newSeed = () => 1 + Math.floor(Math.random() * 16000);
  function turn(who, seed, lvl, next, ghost) {
    const ns = who === 'me' ? S : who === 'gast' ? guest() : profileData(who), open = STAGES.map((s, i) => i).filter(stageUnlocked), st = open[seed % open.length];
    openExtra({ st, m: 0, rv: RIVALS[seed % RIVALS.length], lv: LV[lvl][1], tie: true, seed, plan: plan(seed), me: figureOfSave(ns), skills: ns.skills, fair: true, ghost, day: _t(who === 'me' && !run ? 'Duell gegen Freunde' : 'Familien-Duell'), head: ns.player.name, sub: ghost ? _t('Dein Gegner: {n}. Geschafft: {a} von 5 Szenen.', { n: ghost.name, a: ghost.ok.filter(Boolean).length }) : _t('Du bist dran! Fünf Szenen, jede gelungene zählt einen Punkt.'), line: '' }, (r) => { if (r.quit) { run = null; back('mehr'); return; } next({ name: ns.player.name, col: figureOfSave(ns).jersey, ok: r.log.map((x) => x.ok), kinds: r.kinds, pts: r.log.filter((x) => x.ok).length }); });
  }
  const rows = (a, b) => `<ul class="fin-list">${a.kinds.map((k, i) => `<li><span>${a.ok[i] ? '✅' : '❌'}</span><span>${esc(_t(SCENE_NAME[k]))}</span><span>${b ? (b.ok[i] ? '✅' : '❌') : ''}</span></li>`).join('')}</ul>`;
  const needBreak = (fn) => { if (!breakDue() || !$('#break').hidden) return false; openBreak(fn); return true; };
  function start() {
    if (needBreak(start)) return; const seed = newSeed(); run = true; turn('me', seed, sel.la, (a) => { turn(sel.b, seed, sel.lb, (b) => { run = null; S.duell.n++; if (a.pts > b.pts) S.duell.w++; persist(); checkTrophies({ run: {} }); back('mehr'); audio.music('sieg');
      fin({ title: a.pts === b.pts ? _t('Unentschieden') : _t('{n} gewinnt!', { n: a.pts > b.pts ? a.name : b.name }), us: a.name, them: b.name, cu: a.col, ct: b.col, score: a.pts + ':' + b.pts, body: rows(a, b), go: _t('Revanche'), onGo: start }); }, a); });
  }
  const side = (bits, seed) => ({ ok: okOf(bits), kinds: plan(seed).split(''), pts: ptsOf(bits) });
  const codeBox = (code, text) => `<p class="fin-code">${code}</p><button type="button" class="btn-small wide fin-copy" data-t="${esc(text)}">${esc(_t('Nachricht kopieren'))}</button>`;
  function make() {
    if (needBreak(make)) return; const seed = newSeed(), l = sel.lc;
    turn('me', seed, l, (a) => { const bits = bitsOf(a.ok); S.duell.open.unshift({ seed, lvl: l, bits, ids: [] }); S.duell.open.length = Math.min(S.duell.open.length, 8); myId(); persist(); back('mehr'); audio.music('sieg'); showOpen(S.duell.open[0]); });
  }
  /* eigene Herausforderung mit Code zeigen */
  function showOpen(o) {
    const a = side(o.bits, o.seed), code = myCode(0, o.seed, o.lvl, o.bits);
    fin({ title: _t('Fordere deine Freunde heraus'), sub: _t('Schick ihnen diesen Code. Sie spielen dieselben fünf Szenen und schicken dir ihren Antwort-Code.'), us: player.name, cu: look('jersey'), them: '', score: String(a.pts), body: codeBox(code, _t('KickMind-Duell: Ich habe {n} von 5 Szenen geschafft. Schaffst du mehr? Gib diesen Code unter „Liga und Duell“ ein: {c}', { n: a.pts, c: code })) + rows(a), go: '', onGo: null });
  }
  /* Ergebnis gegen einen Freund; code = eigene Antwort, die er noch braucht */
  function showResult(d, mine, f, code) {
    const a = side(mine, d.seed), b = side(d.bits, d.seed), n = nameOf(f), bil = _t('Bilanz gegen {n}: {w} Siege, {d} Unentschieden, {l} Niederlagen.', { n, w: f.w, d: f.d, l: f.l });
    fin({ title: _t(a.pts > b.pts ? 'Duell gewonnen!' : a.pts === b.pts ? 'Unentschieden' : 'Duell verloren'), sub: (code ? _t('Schick den Antwort-Code zurück, dann steht das Ergebnis auf beiden Handys.') + ' ' : '') + bil, us: player.name, cu: look('jersey'), them: n, ct: LOOKS.jersey.colors[d.col], score: a.pts + ':' + b.pts,
      body: (code ? codeBox(code, _t('KickMind-Duell: Es steht {a} zu {b} für {w}. Gib meinen Antwort-Code unter „Liga und Duell“ ein: {c}', { a: Math.max(a.pts, b.pts), b: Math.min(a.pts, b.pts), w: _t(a.pts === b.pts ? 'keinen von uns' : a.pts > b.pts ? 'mich' : 'dich'), c: code })) : '') + rows(a, b), go: _t('Revanche'), onGo: make });
  }
  function accept() {
    const say = (t) => { $('#code-msg').textContent = t; }, d = decode($('#in-code').value), D = S.duell; if (!d) { say(_t('Dieser Code stimmt nicht. Bitte prüfe die zwölf Zeichen.')); return; }
    if (d.id === D.id) { say(_t('Das ist dein eigener Code. Schick ihn einem Freund.')); return; }
    const leer = () => { say(''); $('#in-code').value = ''; $('#in-code').blur(); };
    if (d.re) { /* Antwort auf eine eigene Herausforderung */
      const o = D.open.find((x) => x.seed === d.seed && x.lvl === d.lvl); if (!o) { say(_t('Zu dieser Antwort gibt es hier kein offenes Duell.')); return; }
      const neu = !o.ids.includes(d.id); if (neu) { o.ids.push(d.id); book(d, o.bits); } leer(); render(); const f = D.fr.find((x) => x.id === d.id) || friend(d); audio.music(ptsOf(o.bits) >= ptsOf(d.bits) ? 'sieg' : 'aus'); showResult(d, o.bits, f, ''); return;
    }
    const alt = D.done.find((x) => x.seed === d.seed && x.id === d.id && x.lvl === d.lvl); if (alt) { leer(); showResult(d, alt.bits, D.fr.find((x) => x.id === d.id) || friend(d), myCode(1, d.seed, d.lvl, alt.bits)); return; } /* jedes Duell zählt nur einmal */
    if (needBreak(accept)) return; leer(); const known = D.fr.find((x) => x.id === d.id) || d;
    turn('me', d.seed, d.lvl, (a) => { const bits = bitsOf(a.ok); D.done.unshift({ seed: d.seed, id: d.id, lvl: d.lvl, bits }); D.done.length = Math.min(D.done.length, 30); const f = book(d, bits); back('mehr'); audio.music(a.pts >= ptsOf(d.bits) ? 'sieg' : 'aus'); showResult(d, bits, f, myCode(1, d.seed, d.lvl, bits)); }, { name: nameOf(known), col: LOOKS.jersey.colors[d.col], ok: okOf(d.bits) });
  }
  function renderFriends() {
    const D = S.duell, chip = (f) => { const c = LOOKS.jersey.colors[f.col]; return `<span class="fr-no" style="background:${c};color:${luminance(c) > 0.6 ? '#1b1a2e' : '#ffffff'}">${f.no}</span>`; };
    $('#duell-open').innerHTML = D.open.length ? `<h3 class="fr-h">${esc(_t('Deine Herausforderungen'))}</h3><ul class="fr-list">${D.open.map((o, i) => `<li><span class="fr-t"><b>${esc(_t('{n} von 5 geschafft', { n: ptsOf(o.bits) }))}</b><small>${esc(_t(LV[o.lvl][0]))} · ${esc(o.ids.length ? _t(o.ids.length === 1 ? '1 Antwort' : '{n} Antworten', { n: o.ids.length }) : _t('wartet auf Antwort'))}</small></span><button type="button" class="btn-ghost small" data-o="${i}">${esc(_t('Code zeigen'))}</button></li>`).join('')}</ul>` : '';
    $('#duell-friends').innerHTML = D.fr.length ? `<h3 class="fr-h">${esc(_t('Deine Freunde'))}</h3><ul class="fr-list">${D.fr.map((f) => `<li>${chip(f)}<input class="fr-in" data-f="${f.id}" type="text" maxlength="12" autocomplete="off" spellcheck="false" value="${esc(f.name)}" placeholder="${esc(_t('Name geben'))}" aria-label="${esc(_t('Name für {n}', { n: nameOf(f) }))}"><span class="fr-b" aria-label="${esc(_t('Bilanz gegen {n}: {w} Siege, {d} Unentschieden, {l} Niederlagen.', { n: nameOf(f), w: f.w, d: f.d, l: f.l }))}">${f.w}:${f.l}</span></li>`).join('')}</ul><p class="note">${esc(_t('Namen bleiben auf diesem Gerät und stehen nie im Code.'))}</p>` : '';
  }
  $('#duell-open').addEventListener('click', (e) => { const b = e.target.closest('button[data-o]'); if (b && S.duell.open[b.dataset.o]) showOpen(S.duell.open[b.dataset.o]); });
  $('#duell-friends').addEventListener('change', (e) => { const f = S.duell.fr.find((x) => x.id === +e.target.dataset.f); if (!f) return; f.name = cleanName(e.target.value); e.target.value = f.name; persist(); });
  $('#sel-lc').addEventListener('change', (e) => { sel.lc = +e.target.value; });
  $('#fin-body').addEventListener('click', (e) => {
    const b = e.target.closest('.fin-copy'); if (!b) return; const code = $('#fin-body .fin-code'), hand = () => { const r = document.createRange(); r.selectNodeContents(code); const w = getSelection(); w.removeAllRanges(); w.addRange(r); b.textContent = _t('Bitte den Code von Hand kopieren'); };
    try { navigator.clipboard.writeText(b.dataset.t).then(() => { b.textContent = _t('Kopiert. Jetzt in deinen Chat einfügen.'); }, hand); } catch (err) { hand(); }
  });
  $('#btn-duell').addEventListener('click', () => mitHinweis(start)); $('#btn-code-new').addEventListener('click', () => mitHinweis(make)); $('#btn-code-go').addEventListener('click', () => (decode($('#in-code').value) ? mitHinweis(accept) : accept())); $('#in-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') accept(); });
  return { render, start, make, accept, encode, decode, plan, sel };
})();
/* Gratis-Probespiel im Stadion: fünf Szenen für alle, die die Vollversion noch nicht haben.
   Das Angebot kommt danach genau einmal, spielen darf man es so oft man will. */
const PROBE_ST = 2;
const probeOpen = () => proLocked(PROBE_ST) && MATCH.fits(PROBE_ST);
const probeHere = (st) => st === PROBE_ST && probeOpen() && (!S.probed || S.settings.noBuy);
function playProbe() {
  if (!MATCH.fits(PROBE_ST)) { toast(_t('Das Probespiel braucht die 3D-Ansicht.'), 'warn'); return; }
  if (breakDue() && $('#break').hidden) { openBreak(playProbe); return; }
  openExtra({ st: PROBE_ST, m: 0, lv: [0, 3], tie: true, plan: 'ATFXP', day: _t('Probespiel') }, (r) => {
    back('karriere'); if (r.quit) return;
    const p0 = perkSnap(), first = !S.probed; S.probed = true; for (const x of r.log) { skillResult(x.gi, 3, x.ok, 0, 0.6, false); if (x.ok) award('g' + x.gi); }
    persist(); renderStart(); audio.music(r.won ? 'sieg' : 'aus'); const offer = first && proLocked(PROBE_ST) && !S.settings.noBuy, gain = perkGain(p0);
    fin({ title: _t(r.won ? 'Sieg' : r.home === r.away ? 'Unentschieden' : 'Niederlage'), sub: _t(offer ? 'Das war das Stadion. In der Vollversion warten hier acht Spieltage, dazu Nationalstadion und Final-Arena.' : 'Das war dein Probespiel im Stadion.') + (gain ? ' ' + gain + '.' : ''),
      us: player.name, them: r.rival.name.split(' ')[0], cu: look('jersey'), ct: r.kit, score: r.home + ':' + r.away, body: '', go: _t(offer ? 'Vollversion ansehen' : 'Nochmal'), onGo: offer ? openPaywall : playProbe });
  });
}
/* Freundschaftsspiel: ein freies Spiel (spiel.js) ohne Folgen für Karriere und Liga, so oft man will.
   Gratis gegen den ersten Rivalen auf Leicht, mit der Vollversion gegen alle auf drei Stufen */
const FREUND = (() => {
  const zu = (st, lv, ort) => !isFull() && (st > 0 || lv > 0 || !!ORTE[ort || 0].pro), wahl = () => { const { st, lv, ort } = S.freund, z = zu(st, lv); return { st: z ? 0 : st, lv: z ? 0 : lv, ort: zu(0, 0, ort) ? 0 : ort }; };
  const ORT_INFO = ['Großes Feld, vier gegen vier plus Torwart.', 'Bolzplatzkäfig: drei gegen drei plus Torwart, der Ball prallt von der Bande ab.', 'Halle: drei gegen drei plus Torwart, Bande rundum und ein schneller Ball.'];
  const kachel = () => { const w = wahl(); return _t('gegen {n}', { n: RIVALS[w.st].name }) + ', ' + _t(FREUND_STUFEN[w.lv]) + (w.ort ? ', ' + _t(ORTE[w.ort].name) : ''); };
  function render() {
    const w = wahl(), schloss = (z) => (z ? `<span class="fs-zu">🔒 ${esc(_t('Vollversion'))}</span>` : '');
    $('#fs-ort').innerHTML = ORTE.map((o, i) => `<button type="button" data-ort="${i}" aria-pressed="${w.ort === i}">${zu(0, 0, i) ? '🔒 ' : ''}${esc(_t(o.name))}</button>`).join(''); $('#fs-ort-info').textContent = _t(ORT_INFO[w.ort]);
    $('#fs-gegner').innerHTML = RIVALS.map((R, i) => `<li><button type="button" class="fs-g" data-st="${i}" aria-pressed="${w.st === i}"><span><b>${esc(R.name)}</b><small>${esc(w.ort ? R.team : STAGES[i].name)}</small></span>${schloss(zu(i, 0))}</button></li>`).join('');
    $('#fs-stufe').innerHTML = FREUND_STUFEN.map((n, i) => `<button type="button" data-lv="${i}" aria-pressed="${w.lv === i}">${zu(0, i) ? '🔒 ' : ''}${esc(_t(n))}</button>`).join('');
    $('#fs-info').textContent = _t(RIVALS[w.st].style) + ' ' + _t('Ein Sieg bringt {n} Münzen.', { n: FREUND_COINS[w.lv] }) + (S.freund.n ? ' ' + _t('Bisher {w} Siege in {n} Spielen.', S.freund) : '');
    $('#btn-freund').disabled = !MATCH.fits(0);
  }
  function waehle(neu) { const w = Object.assign(wahl(), neu); if (zu(w.st, w.lv, w.ort)) { openPaywall(); return; } Object.assign(S.freund, w); persist(); render(); }
  function play() {
    if (!MATCH.fits(0)) { toast(_t('Das Freundschaftsspiel braucht die 3D-Ansicht.'), 'warn'); return; }
    if (breakDue() && $('#break').hidden) { openBreak(play); return; }
    const w = wahl(), L = RIVALS[w.st].lines; openExtra({ frei: true, st: w.st, ort: w.ort, stufe: w.lv, day: _t(w.ort ? ORTE[w.ort].name : 'Freundschaftsspiel') + ' · ' + _t(FREUND_STUFEN[w.lv]), line: L[S.freund.n % L.length] }, (r) => done(r, w));
  }
  function done(r, w) {
    if (r.quit) { back('freund'); return; }
    const p0 = perkSnap(), coins = r.won ? FREUND_COINS[w.lv] : 0; for (const x of r.log) { skillResult(x.gi, w.st * 2 + w.lv * 3, x.ok, 0, 0.6, false); if (x.ok) award('g' + x.gi); }
    S.freund.n++; if (r.won) S.freund.w++; S.coins = Math.min(9999999, S.coins + coins); S.earned += coins; S.cnt.tricks += r.tricks; persist(); checkTrophies({ run: {} }); back('freund'); audio.music(r.won ? 'sieg' : 'aus');
    const gain = perkGain(p0); fin({ title: _t(r.won ? 'Sieg' : r.home === r.away ? 'Unentschieden' : 'Niederlage'), sub: [r.rival.name + ': ' + quote(r.won ? r.rival.lost : r.rival.won), coins ? _t('+{n} Münzen', { n: coins }) : '', gain ? gain + '.' : ''].filter(Boolean).join(' '),
      us: player.name, them: r.rival.name.split(' ')[0], cu: look('jersey'), ct: r.kit, score: r.home + ':' + r.away, body: '', go: _t('Nochmal spielen'), onGo: play });
  }
  $('#fs-ort').addEventListener('click', (e) => { const n = e.target.closest('button'); if (n) waehle({ ort: +n.dataset.ort }); });
  $('#fs-gegner').addEventListener('click', (e) => { const n = e.target.closest('button'); if (n) waehle({ st: +n.dataset.st }); });
  $('#fs-stufe').addEventListener('click', (e) => { const n = e.target.closest('button'); if (n) waehle({ lv: +n.dataset.lv }); });
  $('#btn-freund').addEventListener('click', () => mitHinweis(play, true));
  return { render, kachel, play, waehle, wahl };
})();
