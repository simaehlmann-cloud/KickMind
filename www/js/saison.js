/* KickMind – Wochenziele und Pokal.
   Wochenziele: drei Ziele je Kalenderwoche, für alle gleich, aus dem Datum berechnet. Wer eine
   Woche auslässt, verliert nichts: geschaffte Ziele zählen für immer und schalten Ausrüstung frei.
   Pokal: acht Teams, Viertelfinale, Halbfinale, Finale. Er läuft neben der Ligasaison, gespeichert
   werden nur die eigenen Ergebnisse, die anderen Spiele kommen aus dem Startwert. */
"use strict";
const WOCHE = (() => {
  const COINS = 30, ALLE = 60, ZIEL = Object.fromEntries(WOCHEN_ZIELE.map((z) => [z.id, z]));
  /* Kennung der Woche: das Datum ihres Montags. Mittags gerechnet, damit die Zeitumstellung nicht stört */
  function montag(d) { d = d ? new Date(d) : new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return todayStr(d); }
  /* Je Gruppe ein Ziel. Ohne 3D nur solche, die man auch ohne Match schafft */
  function waehle(id, mit3d) {
    const [y, m, d] = id.split('-').map(Number), n = Math.round(Date.UTC(y, m - 1, d) / 6048e5);
    return [0, 1, 2].map((g) => { const L = WOCHEN_ZIELE.filter((z) => z.g === g && (mit3d || !z.d3)); return L[n % L.length].id; });
  }
  function stand() {
    const W = S.woche, id = montag();
    if (W.id !== id) { W.id = id; W.z = waehle(id, MATCH.fits(0)); W.c = {}; W.ok = [0, 0, 0]; }
    return W;
  }
  const zahl = (W, k) => Math.min(ZIEL[W.z[k]].n, W.c[ZIEL[W.z[k]].key] || 0);
  /* Ereignisse zählen; ein geschafftes Ziel zahlt sofort aus. Gibt neue Trophäen zurück */
  function add(ev) {
    const W = stand(), neu = [];
    for (const k of Object.keys(ev)) if (ev[k] > 0) W.c[k] = (W.c[k] || 0) + ev[k];
    W.z.forEach((id, k) => { if (!W.ok[k] && zahl(W, k) >= ZIEL[id].n) { W.ok[k] = 1; W.n++; neu.push(id); } });
    let tr = [];
    if (neu.length) {
      const voll = W.ok.every(Boolean), c = neu.length * COINS + (voll ? ALLE : 0); S.coins = Math.min(9999999, S.coins + c); S.earned += c;
      tr = checkTrophies({ run: {} });
      setTimeout(() => toast(_t(voll ? 'Alle drei Wochenziele geschafft! +{n} Münzen' : 'Wochenziel geschafft! +{n} Münzen', { n: c }), 'good'), 2400);
    }
    persist(); return tr;
  }
  /* Ein Match in 3D, egal ob Karriere, Liga, Pokal oder Probespiel */
  const match = (r) => add({ tore: r.goals, siege: r.won ? 1 : 0, paraden: r.saves, szenen: r.log.filter((x) => x.ok).length, tricks: r.tricks });
  const satz = (id) => _t(ZIEL[id].text, { n: ZIEL[id].n });
  const naechste = () => TROPHIES.find((t) => t.woche && S.woche.n < t.woche);
  function render() {
    const W = stand(), t = naechste(), fertig = W.ok.filter(Boolean).length;
    $('#woche-sub').textContent = _t('{a} von 3 geschafft · {n} Münzen je Ziel', { a: fertig, n: COINS });
    $('#woche-list').innerHTML = W.z.map((id, k) => { const n = ZIEL[id].n, c = zahl(W, k); return `<li class="${W.ok[k] ? 'ok' : ''}"><span class="wz-t"><b>${esc(satz(id))}</b><small>${W.ok[k] ? esc(_t('Geschafft')) : c + ' / ' + n}</small></span><span class="wz-bar" aria-hidden="true"><i style="width:${Math.round(c / n * 100)}%"></i></span></li>`; }).join('');
    $('#woche-note').textContent = fertig === 3 ? _t('Stark, alles geschafft! Am Montag kommen drei neue Ziele.') : _t('Schaffst du alle drei, gibt es {n} Münzen dazu. Am Montag kommen drei neue Ziele.', { n: ALLE });
    $('#woche-lohn').innerHTML = TROPHIES.filter((x) => x.woche).map((x) => { const it = ITEM[x.reward], da = S.owned.includes(it.id); return `<li class="${da ? 'ok' : ''}"><i class="wz-sw" style="background:${itemSwatch(it)}" aria-hidden="true"></i><span><b>${esc(_t(it.name))}</b><small>${esc(da ? _t('Gehört dir') : _t('{a} von {b} Zielen', { a: Math.min(W.n, x.woche), b: x.woche }))}</small></span></li>`; }).join('');
    $('#woche-ges').textContent = t ? _t('Insgesamt geschafft: {n}. Geschaffte Ziele verfallen nie.', { n: W.n }) : _t('Insgesamt geschafft: {n}. Du hast die ganze Ausrüstung!', { n: W.n });
  }
  function kachel() {
    const W = stand(), f = W.ok.filter(Boolean).length; $('#tile-woche').textContent = f === 3 ? _t('Alle drei geschafft') : _t('{a} von 3 geschafft', { a: f });
    $('#tile-wbar').innerHTML = W.z.map((id, k) => `<i><u style="width:${Math.round(zahl(W, k) / ZIEL[id].n * 100)}%"></u></i>`).join('');
  }
  return { add, match, render, kachel, stand, montag, waehle, satz, COINS, ALLE };
})();

const POKAL = (() => {
  const RUNDE = ['Viertelfinale', 'Halbfinale', 'Finale'], COINS = [25, 40, 150], RAUS = ['Raus im Viertelfinale.', 'Raus im Halbfinale.', 'Finale verloren.'];
  const P = () => S.pokal, raus = () => P().res.some((x) => !x[2]), fertig = () => raus() || P().res.length >= 3;
  /* Nach Spieltag 2, 4 und 6 öffnet die nächste Runde. Ein Pokal aus der letzten Saison ist ganz offen */
  const ab = () => 2 * (P().res.length + 1), offen = () => !fertig() && (P().frei || S.liga.res.length >= ab());
  const neu = () => { P().seed = 1 + Math.floor(Math.random() * 1e6); P().res = []; P().frei = false; };
  /* Turnierbaum: drei Runden mit { x, y, t: Tore oder null, w: Sieger }. 0 bist du, 1 bis 7 die anderen */
  function baum() {
    const r0 = seeded(P().seed), los = [1, 2, 3, 4, 5, 6, 7], out = []; for (let i = 6; i > 0; i--) { const j = Math.floor(r0() * (i + 1)); [los[i], los[j]] = [los[j], los[i]]; }
    let feld = [0, ...los];
    for (let r = 0; r < 3; r++) {
      const rng = seeded(P().seed + 977 * (r + 1)), zeigen = r < P().res.length || raus();
      out.push(Array.from({ length: feld.length / 2 }, (_, i) => {
        const x = feld[2 * i], y = feld[2 * i + 1]; if (x == null || y == null) return { x, y, t: null, w: null };
        if (x === 0) { const e = P().res[r]; return e ? { x, y, t: [e[0], e[1]], so: e[0] === e[1], w: e[2] ? 0 : y } : { x, y, t: null, w: null }; }
        const a = LIGA.goals(rng, LIGA.strength(x - 1, S.liga.div)), b = LIGA.goals(rng, LIGA.strength(y - 1, S.liga.div)), m = rng() < 0.5;
        return zeigen ? { x, y, t: [a, b], so: a === b, w: a > b || (a === b && m) ? x : y } : { x, y, t: null, w: null };
      }));
      feld = out[r].map((m) => m.w);
    }
    return out;
  }
  /* Der Gegner der nächsten Runde. Die eigene Partie steht im Baum immer oben */
  const gegner = () => baum()[P().res.length][0].y;
  const name = (i) => (i == null ? '–' : i ? _t(LIGA.teams()[i - 1].team) : player.name);
  function baumHtml() {
    return `<div class="pk-tree">${baum().map((R, r) => `<div><h4>${esc(_t(RUNDE[r]))}</h4><div>${R.map((m) => `<p class="${m.x === 0 ? 'me' : ''}">${[m.x, m.y].map((i, k) => `<span class="${m.w != null && m.w === i ? 'w' : ''}"><em>${esc(name(i).replace(/^(Die|The) /, ''))}</em><b>${m.t ? m.t[k] + (m.so && m.w === i ? '*' : '') : ''}</b></span>`).join('')}</p>`).join('')}</div></div>`).join('')}</div>`;
  }
  function render() {
    const n = P().res.length, b = $('#btn-pokal');
    $('#pokal-sub').textContent = P().siege ? _t('Schon {n}-mal gewonnen', { n: P().siege }) : _t('Drei Siege bis zum Pokal');
    $('#pokal-next').textContent = fertig() ? (raus() ? _t(RAUS[n - 1]) : _t('Du hast den Pokal gewonnen!')) + ' ' + _t('In der nächsten Ligasaison startet ein neuer.')
      : offen() ? _t('{r} gegen {t}', { r: _t(RUNDE[n]), t: name(gegner()) }) + '. ' + _t(n === 2 && S.settings.stick ? 'Bei Gleichstand entscheidet das nächste Tor.' : 'Bei Gleichstand gibt es Elfmeterschießen.')
        : _t('{r} gegen {t}', { r: _t(RUNDE[n]), t: name(gegner()) }) + '. ' + _t('Öffnet nach dem {n}. Spieltag der Liga.', { n: ab() });
    const T = baum(); $('#pokal-baum').innerHTML = baumHtml(); $('#pokal-stern').hidden = !T.some((R) => R.some((m) => m.t && m.so));
    b.disabled = !offen() || !MATCH.fits(0); b.textContent = _t(offen() || !fertig() ? 'Spielen' : 'Beendet');
  }
  function play() {
    if (!offen()) return; if (!MATCH.fits(0)) { toast(_t('Der Pokal braucht die 3D-Ansicht.'), 'warn'); return; }
    if (breakDue() && $('#break').hidden) { openBreak(play); return; }
    const r = P().res.length, div = S.liga.div, R = LIGA.teams()[gegner() - 1], frei = STAGES.map((s, i) => i).filter(stageUnlocked), st = r === 2 ? frei[frei.length - 1] : frei[(P().seed + r) % frei.length];
    const line = R.lines[(P().seed + r) % R.lines.length];
    if (r === 2 && S.settings.stick) { openExtra({ frei: true, st, rv: R, stufe: 0.4 + div * 0.6, siegerMuss: true, day: _t('Pokal, {r}', { r: _t(RUNDE[r]) }), line, zaehlt: true }, done); return; } /* das Finale läuft am Stück */
    openExtra({ st, m: r, rv: R, lv: [Math.min(4, div * 2 + (r === 2 ? 1 : 0)), 2 + r * 2], cup: true, mix: true, lang: r === 2, plan: MATCH_PLAN[Math.min(4, div * 2 + (r === 2 ? 1 : 0))][r === 2 ? 7 : (P().seed + r) % 6], day: _t('Pokal, {r}', { r: _t(RUNDE[r]) }), line, zaehlt: true }, done);
  }
  function done(m) {
    if (m.quit && !m.log.length && !m.lief) { back('mehr'); return; }
    const r = P().res.length, p0 = perkSnap(), w = m.won, f = m.quit ? 0 : m.home, a = m.quit ? Math.max(3, m.away) : m.away, gegen = gegner();
    for (const x of m.log) { skillResult(x.gi, S.liga.div * 4 + 2, x.ok, 0, 0.6, false); if (x.ok) award('g' + x.gi); }
    P().res.push([f, a, w ? 1 : 0]); const coins = w ? COINS[r] : 0, sieg = w && r === 2; if (sieg) P().siege++;
    S.coins = Math.min(9999999, S.coins + coins); S.earned += coins; S.cnt.tricks += m.tricks || 0;
    const body = (sieg ? `<div class="pk-cup">${$('#cup-fx .cup-svg').outerHTML.replace(/cupg/g, 'cupg2')}</div>` : '') + baumHtml(), so = !m.quit && m.so ? _t('{s} im Elfmeterschießen.', { s: m.so }) + ' ' : '';
    let sub = so + (sieg ? _t('Du hast den Pokal gewonnen! +{n} Münzen', { n: coins }) : w ? _t('Du stehst im {r}! +{n} Münzen', { r: _t(RUNDE[r + 1]), n: coins }) : _t(RAUS[r]) + ' ' + _t('In der nächsten Ligasaison startet ein neuer.'));
    if (m.quit) sub = _t('Abgebrochen, das Spiel zählt 0:{n}.', { n: a }) + ' ' + sub;
    if (fertig() && P().frei) neu(); /* der alte Pokal ist durch, die neue Saison läuft schon */
    persist(); checkTrophies({ run: {} }); back('mehr'); audio.music(w ? 'sieg' : 'aus'); if (sieg) audio.cheer(0.32);
    const gain = perkGain(p0); if (gain) sub += ' ' + gain + '.';
    const weiter = offen();
    fin({ title: _t(sieg ? 'Pokalsieger!' : w ? 'Eine Runde weiter' : 'Ausgeschieden'), sub, us: player.name, them: LIGA.teams()[gegen - 1].name.split(' ')[0], cu: look('jersey'), ct: m.kit, score: f + ':' + a, body, go: _t(weiter ? 'Nächste Runde' : 'Weiter in der Liga'), onGo: weiter ? play : LIGA.play });
  }
  /* Saisonende: ist der Pokal durch, wird neu gelost. Sonst darf er in Ruhe zu Ende gespielt werden */
  function saisonEnde() { if (fertig()) neu(); else P().frei = true; }
  const imFinale = () => P().res.length === 2 && S.settings.stick;
  return { render, play, done, imFinale, baum, offen, fertig, raus, gegner, neu, saisonEnde, RUNDE, COINS };
})();
$('#btn-pokal').addEventListener('click', () => mitHinweis(POKAL.play, POKAL.imFinale()));
