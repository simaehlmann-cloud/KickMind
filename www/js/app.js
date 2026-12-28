/* KickMind – Ablauf: Startseite mit Karriere, Spiel (Spieltag, freies Jonglieren,
   Highlight), Ergebnis mit Sternen und Münzen, Anleitung, Einstellungen. */
'use strict';

const ui = {
  start: $('#screen-start'), match: $('#screen-match'), game: $('#screen-game'), shop: $('#screen-shop'), creator: $('#screen-creator'), play: $('#play'),
  streak: $('#hud-streak'), streakLabel: $('#hud-streak-label'), best: $('#hud-best'), bestLabel: $('#hud-best-label'), rescue: $('#hud-rescue'),
  round: $('#mg-round'), name: $('#mg-name'), progress: $('#mg-progress'),
  timer: $('#timer'), fill: $('#timer-fill'), toast: $('#toast'),
  intro: $('#intro'), introType: $('#intro-type'), introEvent: $('#intro-event'), introName: $('#intro-name'), introHint: $('#intro-hint'), introEx: $('#intro-ex'), introExBox: $('#intro-ex-box'), introShowEx: $('#intro-show-ex'), introGo: $('#intro-go'),
  pause: $('#pause'), over: $('#over'), settings: $('#settings'), coach: $('#coach')
};
const startStage = new Stage($('#cv-start'), true, () => figureOf(null));
const gameStage = new Stage($('#cv-game'), false, () => figureOf(null));
startStage.setVenue(S.uiStage);

const G = { state: 'menu', run: null, mode: 'free', match: null, hl: null, venue: 0, clock: 0, round: 0, streak: 0, lives: 3, errs: 0, hits: 0, tries: 0, cleared: 0, parts: {}, mg: null, introStart: 0, resumeTo: null, hlScore: 0, hlTries: 0, combo: 0, tricks: 0, training: false, rHits: 0, rErr: 0, rQ: 0, rts: [], log: [] };
const ALL_GAMES = GAMES.map((g, i) => i);

/* ================= Rückmeldungen ================= */
let toastTimer = 0;
function toast(text, kind) {
  ui.toast.textContent = text; ui.toast.className = 'toast ' + (kind || '');
  void ui.toast.offsetWidth; ui.toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { ui.toast.className = 'toast'; }, 1500);
}
/* Drei Versuche pro Mini-Spiel: erst der dritte Fehler lässt den Ball fallen */
const LIVES = 3;
function renderRescue() {
  ui.rescue.hidden = G.mode === 'highlight' || G.bonus;
  ui.rescue.querySelectorAll('i').forEach((d, k) => d.classList.toggle('used', k >= G.lives));
  ui.rescue.setAttribute('aria-label', _t('Versuche übrig: {n} von {m}', { n: G.lives, m: LIVES }));
}
/* Zeit um, aber noch Versuche übrig: dasselbe Mini-Spiel startet neu */
function retryRound() {
  endMiniGame(); between(beginPlay, 900);
}
/* Kurze Atempause zwischen zwei Mini-Spielen. Wird dabei pausiert (App-Wechsel),
   läuft der Schritt erst nach „Weiter“. */
let afterBetween = null;
function between(fn, ms) {
  G.state = 'between';
  const step = { fn }; afterBetween = step;
  setTimeout(() => { if (G.state === 'between' && afterBetween === step) { afterBetween = null; fn(); } }, ms);
}
function renderBest() {
  if (G.mode === 'match' || G.mode === 'training') { ui.best.textContent = `${Math.min(G.round + 1, G.match.rounds)}/${G.match.rounds}`; ui.best.classList.remove('beaten'); return; }
  if (G.mode === 'highlight') { ui.best.textContent = `${G.hlTries}/${G.hl.shots || G.hl.gates}`; ui.best.classList.remove('beaten'); return; }
  ui.best.textContent = Math.max(stats.best, G.streak); ui.best.classList.toggle('beaten', G.streak > stats.best && stats.best > 0);
}
/* Trick-Kombo: 5 „Perfekt“ in Folge lösen den ausgerüsteten Trick aus */
const TRICK_COINS = 10, TRICK_MAX = 5; /* im Match gibt es für höchstens fünf Tricks Münzen, sonst lohnt sich nichts anderes */
function doTrick() {
  G.combo = 0; G.tricks++;
  const T = figureOf(null).trick;
  gameStage.trick(T.kind, T.name + '!', T.c);
  audio.tone(660, 1320, 0.3, 0.09); audio.crowdSwell(0.7, 1.8); buzz([20, 30, 20]);
  const bar = $('#trick-bar'); bar.classList.remove('full'); void bar.offsetWidth; bar.classList.add('full');
}
function renderTrickBar() {
  const bar = $('#trick-bar'); bar.hidden = G.mode === 'highlight';
  bar.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k < G.combo));
}
function bump() { ui.streak.classList.remove('bump'); void ui.streak.offsetWidth; ui.streak.classList.add('bump'); }

function showScreen(name) {
  if (name !== 'game' && name !== 'match' && name !== 'jong') { audio.crowdStop(); audio.music('titel'); } else audio.music(null);
  ui.match.hidden = name !== 'match'; if (name !== 'match' && name !== 'game') MATCH.close(); // Grafikspeicher erst außerhalb der Spieltage freigeben
  $('#screen-jong').hidden = name !== 'jong'; if (name !== 'start') $('#panel').hidden = true;
  ui.start.hidden = name !== 'start'; ui.game.hidden = name !== 'game'; ui.shop.hidden = name !== 'shop'; ui.creator.hidden = name !== 'creator';
  document.body.classList.toggle('in-game', name === 'game'); document.body.classList.toggle('in-match', name === 'match');
  const st = name === 'start' ? startStage : name === 'game' ? gameStage : name === 'creator' ? creatorStage : name === 'shop' ? shopStage : null;
  requestAnimationFrame(() => { if (st) st.resize(); }); // Leinwände messen 0, solange sie verborgen sind
}

/* ================= Spiel-Schnittstelle der Mini-Spiele ================= */
const api = {
  hit(q) {
    if (G.state !== 'play') return;
    splash();
    G.hits++; G.tries++; G.streak++; G.rHits++; G.rQ += q;
    let part, word, color;
    if (q >= 0.72) { part = G.streak % 3 === 0 ? 'shoulder' : 'head'; word = 'Perfekt'; color = '#ffd23f'; }
    else if (q >= 0.4) { part = G.streak % 2 ? 'knee' : 'thigh'; word = 'Gut'; color = '#ffffff'; }
    else { part = 'foot'; word = 'Knapp'; color = '#c9cde0'; }
    G.parts[part] = (G.parts[part] || 0) + 1;
    gameStage.push({ part, q, label: `${PART_LABEL[part]} · ${word}`, color });
    if (q >= 0.72) { G.combo++; audio.crowdSwell(0.25, 0.9); } else G.combo = 0;
    if (G.combo >= 5) doTrick();
    renderTrickBar();
    ui.streak.textContent = G.streak; bump();
    renderBest();
  },
  /* true: Rettung hat den Lauf gerettet, das Mini-Spiel läuft weiter */
  error(reason) {
    if (G.state !== 'play') return false;
    if (G.bonus) { G.combo = 0; renderTrickBar(); /* zählt nicht für die Trefferquote */ bonusEnd(false); return false; }
    G.tries++; G.combo = 0; G.rErr++; G.errs++; G.lives--; renderTrickBar(); renderRescue();
    if (G.lives > 0) {
      gameStage.rescue();
      toast(G.lives === 1 ? _t('{r}. Letzter Versuch!', { r: reason }) : _t('{r}. Noch {n} Versuche', { r: reason, n: G.lives }), 'warn'); audio.tone(420, 260, 0.2, 0.12); buzz(60);
      return true;
    }
    if (G.training) { trainFail(reason); return false; }
    gameOver(reason);
    return false;
  },
  timeout() {
    if (G.state !== 'play') return;
    if (G.bonus) { bonusEnd(false); return; }
    G.tries++; G.combo = 0; G.errs++; G.lives--; renderTrickBar(); renderRescue();
    if (G.lives > 0) {
      gameStage.rescue();
      toast(G.lives === 1 ? _t('Zeit um. Letzter Versuch!') : _t('Zeit um. Noch {n} Versuche', { n: G.lives }), 'warn'); audio.tone(420, 260, 0.2, 0.12); buzz(60);
      retryRound();
      return;
    }
    if (G.training) { trainFail(_t('Zeit um')); return; }
    gameOver('Die Zeit ist abgelaufen');
  },
  complete() {
    if (G.state !== 'play') return;
    G.cleared++;
    roundResult(true);
    if (G.bonus) { bonusEnd(true); return; }
    if (!(G.match && G.round + 1 >= G.match.rounds)) { toast('Runde geschafft!', 'good'); audio.tone(520, 880, 0.18, 0.1); }
    roundDone();
  },
  /* Reaktionszeit in ms (Schiri-Pfiff) für den Wochenrückblick */
  rt(ms) { if (G.state === 'play' && ms > 80 && ms < 3000 && G.rts.length < 200) G.rts.push(ms); },
  /* Highlights */
  hlShot(ok, text) {
    if (G.state !== 'play') return;
    G.hlTries++;
    if (ok) { G.hlScore++; ui.streak.textContent = G.hlScore; bump(); gameStage.push({ part: 'head', q: 0.95, label: text, color: '#ffd23f' }); }
    else gameStage.push({ part: 'foot', q: 0.2, label: text, color: '#c9cde0' });
    toast(text, ok ? 'good' : 'warn');
    renderBest();
  },
  hlDone() {
    if (G.state !== 'play') return;
    finishHighlight();
  }
};

/* ================= Läufe ================= */
/* Pausen-Hinweis: nach X Minuten Spielzeit am Stück (Elternbereich, Standard 20) vor dem nächsten Lauf */
const playClock = { t: 0, last: Date.now(), acc: 0 };
function tickPlayClock(dt) {
  const now = Date.now();
  if (now - playClock.last > 5 * 60000) playClock.t = 0; // mehr als 5 Minuten Pause zählen als Pause
  playClock.last = now; playClock.t += dt; playClock.acc += dt;
  if (playClock.acc >= 10) { const e = histToday(); e.pt = Math.round((e.pt || 0) + playClock.acc); playClock.acc = 0; }
}
let breakCb = null;
function breakDue() { const m = S.settings.pauseMin; return m > 0 && playClock.t >= m * 60; }
function openBreak(onGoOn) {
  playClock.t = 0; breakCb = onGoOn;
  $('#break-text').textContent = _t('Du spielst schon {m} Minuten am Stück. Zeit für eine kurze Pause: Augen ausruhen, etwas trinken, kurz bewegen.', { m: S.settings.pauseMin });
  $('#break').hidden = false; $('#break-ok').focus({ preventScroll: true });
}
function closeBreak(goOn) {
  $('#break').hidden = true; const cb = breakCb; breakCb = null;
  if (goOn && cb) cb();
  else if (!goOn && !ui.game.hidden) $('#btn-menu').click();
}
$('#break-ok').addEventListener('click', () => closeBreak(false));
$('#break-more').addEventListener('click', () => closeBreak(true));
function startRun(opts) {
  if (breakDue() && $('#break').hidden) { const o = opts; openBreak(() => startRun(o)); return; }
  opts = opts || G.run || { mode: 'free', st: 0 };
  if (opts.mode === 'match' && !matchUnlocked(opts.st, opts.m)) return;
  if (opts.mode === 'highlight' && !highlightUnlocked(opts.st)) return;
  if (opts.mode === 'free' && !stageUnlocked(opts.st)) opts = { mode: 'free', st: 0 };
  let daily = null;
  if (opts.mode === 'daily') { if (!isFull()) { openPaywall(); return; } daily = dailyDef(todayStr()); opts = { mode: 'daily', st: daily.st }; }
  let plan = null;
  if (opts.mode === 'training') { plan = opts.practice != null && GAMES[opts.practice] ? practicePlan(opts.practice, opts.tier) : trainPlan(); opts = { mode: 'training', st: plan.st, practice: plan.practice ? opts.practice : null, tier: plan.practice ? opts.tier : null }; }
  audio.unlock();
  endMiniGame(); ui.game.classList.remove('bild');
  G.run = opts; G.mode = daily ? 'match' : opts.mode; G.venue = opts.st; G.daily = !!daily; G.training = !!plan;
  G.match = plan || daily || (opts.mode === 'match' ? STAGES[opts.st].matches[opts.m] : null);
  if (!S.cnt.venues.includes(G.venue)) S.cnt.venues.push(G.venue);
  G.hl = opts.mode === 'highlight' ? HIGHLIGHTS[opts.st] : null;
  Object.assign(G, { state: 'intro', clock: 0, round: 0, streak: 0, lives: LIVES, errs: 0, hits: 0, tries: 0, cleared: 0, parts: {}, mg: null, hlScore: 0, hlTries: 0, combo: 0, tricks: 0, rHits: 0, rErr: 0, rQ: 0, rts: [], log: [], event: null, bonus: false, bonusDone: false, bonusOk: false, stickers: [], m3: null });
  G.event = rollEvent(opts, daily); G.perk0 = perkSnap();
  const fx = STAGES[G.venue].fx;
  VENUE_MOD.tap = fx === 'rain' || (G.event && G.event.kind === 'rain') ? 0.88 : 1;
  ui.game.classList.toggle('ev-rain', !!G.event && G.event.kind === 'rain'); VENUE_MOD.wind = fx === 'leaves' ? 26 : 0;
  if (opts.mode === 'match' && MATCH.fits(opts.st)) { openMatch(opts); return; }
  if (opts.mode === 'highlight' && MATCH.fits(opts.st)) { openHighlight(opts); return; }
  audio.crowdStart(STAGES[G.venue].crowd, G.venue, (G.event && G.event.kind === 'rain') || STAGES[G.venue].fx === 'rain'); renderTrickBar();
  ui.streak.textContent = '0';
  ui.streakLabel.textContent = G.mode === 'highlight' ? G.hl.unit : 'Serie';
  ui.bestLabel.textContent = G.mode === 'training' ? 'Übung ' : G.mode === 'match' ? 'Runde ' : G.mode === 'highlight' ? 'Erledigt ' : 'Rekord ';
  renderBest(); renderRescue();
  ui.over.hidden = true; ui.pause.hidden = true;
  const where = STAGES[G.venue].short;
  $('#venue-game').textContent = G.training ? `${where} · ${_t(G.match.practice ? 'Üben' : 'Kopftraining')}` : G.daily ? `${where} · ${_t('Tages-Challenge')}` : G.mode === 'match' ? `${where} · Spieltag ${G.match.m + 1}` : G.mode === 'highlight' ? `${where} · Highlight` : `${player.name} #${player.number} · ${where}`;
  gameStage.setVenue(G.venue);
  showScreen('game');
  gameStage.reset();
  if (!S.tutorialDone && G.mode !== 'highlight') { G.state = 'coach'; openCoach(beginIntro); }
  else beginIntro();
}
/* ---------- Spieltag als Match in 3D (match.js) ---------- */
const freiesSpiel = (o) => o.mode === 'match' && o.m >= LANG_AB && S.settings.stick && MATCH.fits(o.st);
function openMatch(opts) {
  if (G.event && G.event.kind === 'stoppage') G.event = null; // die Nachspielzeit ergibt sich im Match von selbst
  G.from = !ui.start.hidden && !$('#panel').hidden; ui.game.classList.remove('ev-rain'); G.state = 'match'; G.m3 = null; ui.over.hidden = true; ui.pause.hidden = true;
  const kein3d = () => { G.state = 'menu'; startRun(opts); };
  if (freiesSpiel(opts)) { openSpiel({ st: opts.st, stufe: freiStufe(opts.st, opts.m), derby: !!G.event && G.event.kind === 'derby', rain: !!G.event && G.event.kind === 'rain', siegerMuss: true, day: _t('Spieltag {n}', { n: opts.m + 1 }), line: RIVALS[opts.st].lines[opts.m], onDone: matchDone, onFail: kein3d }); return; }
  showScreen('match');
  MATCH.open({ st: opts.st, m: opts.m, derby: !!G.event && G.event.kind === 'derby', rain: !!G.event && G.event.kind === 'rain', cup: STAGES[opts.st].matches[opts.m].pokal, mix: true, fest: !opts.st && !opts.m && !S.career.s0m0, lang: opts.m >= LANG_AB, onDone: matchDone, onFail: kein3d });
}
/* Freies Spiel (spiel.js) statt der Szenen: baut seine eigene Bühne, die des Matches wird vorher freigegeben */
function openSpiel(o) { MATCH.close(); showScreen('match'); SPIEL.open(Object.assign({}, o, { onFail: () => { MATCH.on = false; o.onFail(); } })); }
/* ---------- Highlight in 3D: dieselbe Bühne, eigene Szenen ---------- */
function openHighlight(opts) {
  const h = HIGHLIGHTS[opts.st]; G.from = !ui.start.hidden && !$('#panel').hidden; G.state = 'match'; ui.game.classList.remove('ev-rain'); ui.over.hidden = true; ui.pause.hidden = true;
  showScreen('match');
  MATCH.open({ st: opts.st, m: 2, hl: h, derby: false, rain: false, cup: false, day: _t('Highlight'), head: _t(h.name), sub: _t((S.settings.stick ? HL_STICK : HL_3D)[h.kind]), line: '', onDone: highlightDone, onFail: () => { G.state = 'menu'; startRun(opts); } });
}
function highlightDone(r) {
  if (r.quit && !r.log.length && !r.tries) { $('#btn-menu').click(); if (!G.from) closePanel(); return; }
  audio.crowdStop(); G.hlScore = r.hl; G.hlTries = r.tries; gameStage.setVenue(G.venue); showScreen('game'); gameStage.reset(); finishHighlight();
}
function matchDone(r) {
  if (r.quit && !r.log.length) { $('#btn-menu').click(); if (!G.from) closePanel(); return; } // vor der ersten Szene verlassen: kein Ergebnis
  audio.crowdStop();
  G.m3 = r; G.hits = r.hits; G.tries = r.tries; G.cleared = 0; G.tricks = r.tricks || 0;
  for (const x of r.log) { const k = skillResult(x.gi, G.match.lvl, x.ok, 0, 0.6, false); G.log.push(Object.assign({ gi: x.gi, ok: x.ok }, k)); if (x.ok) award('g' + x.gi); if (Math.floor(k.after) + 1 >= 5) award('k_' + k.k); }
  G.state = r.won ? 'won' : 'over';
  const crit = [r.won, r.won && r.away <= (r.frei ? FREI_GEGEN : r.lang ? 1 : 0), r.won && r.home - r.away >= 2], cup = r.won && G.match.pokal;
  const res = settle({ won: r.won, stars: crit.filter(Boolean).length, crit, reason: r.quit ? 'Match beendet' : '' });
  gameStage.setVenue(G.venue); showScreen('game'); gameStage.reset(); if (r.won) { gameStage.celebrate(figureOf(null).cheer.kind); audio.tone(523, 1046, 0.35, 0.14); }
  fillOver(res);
  const show = () => { if (G.state === 'won' || G.state === 'over') { hideCup(); ui.over.hidden = false; ($('#btn-next').hidden ? $('#btn-again') : $('#btn-next')).focus({ preventScroll: true }); } };
  if (cup) { showCup(); setTimeout(show, 3000); } else show();
}
function curDef() {
  if (G.mode === 'highlight') return G.hl;
  if (G.bonus) return GAMES[G.bonusGame];
  const list = G.match ? G.match.games : ALL_GAMES;
  return GAMES[list[G.round % list.length]];
}
const curLvl = () => (G.training ? (G.match.lvlFix != null ? G.match.lvlFix : Math.round(S.skills[curDef().skill].lvl)) : (G.match ? G.match.lvl : G.venue * 2) + G.round);
/* Hinweis auf Wetter, nur bei Mini-Spielen, die es betrifft */
function venueNote(def) {
  if (G.mode === 'highlight') return '';
  const fx = G.event && G.event.kind === 'rain' ? 'rain' : STAGES[G.venue].fx, i = GAMES.indexOf(def);
  if (fx === 'rain' && [0, 2, 3, 5, 6, 10, 12].includes(i)) return ' ' + _t('Regen: Die Ziele sind etwas kleiner.');
  if (fx === 'leaves' && [0, 3, 5, 6].includes(i)) return ' ' + _t('Wind: Die Bälle treiben zur Seite.');
  return '';
}
function beginIntro() {
  const def = curDef();
  G.state = 'intro'; G.introStart = G.clock;
  ui.round.textContent = G.bonus ? _t('Nachspielzeit · Bonusrunde') : G.mode === 'highlight' ? 'Highlight' : G.training ? _t(G.match.practice ? 'Üben · Durchgang {a} von {b}' : 'Kopftraining · Übung {a} von {b}', { a: G.round + 1, b: G.match.rounds }) : G.mode === 'match' ? `${G.match.title} · Runde ${G.round + 1}` : `Runde ${G.round + 1}`;
  ui.name.textContent = def.name; ui.progress.textContent = ''; renderBest();
  ui.introType.textContent = G.mode === 'highlight' ? def.type : `${_t(def.type)} · ${_t('Stufe {n}', { n: curLvl() + 1 })}`; ui.introName.textContent = def.name; ui.introHint.textContent = _t(def.hint) + venueNote(def);
  /* Beim ersten Mal steht ein kurzes Beispiel dabei, danach auf Wunsch */
  const gi = GAMES.indexOf(def), firstTime = gi >= 0 && !S.cnt.games.includes(gi);
  renderIntroEx(def, firstTime);
  const evText = G.bonus ? _t('⏱️ Bonusrunde: 30 Münzen extra. Ein Fehler kostet hier nichts, der Sieg bleibt.') : G.event && G.round === 0 ? _t(EVENT_TEXT[G.event.kind]) : '';
  ui.introEvent.textContent = evText; ui.introEvent.hidden = !evText;
  ui.intro.hidden = false; ui.intro.scrollTop = 0; ui.timer.className = 'timer idle'; ui.fill.style.transform = 'scaleX(1)';
  ui.introGo.textContent = _t('Los');
  requestAnimationFrame(() => { if (G.state === 'intro') ui.introGo.focus({ preventScroll: true }); });
}
function renderIntroEx(def, show) {
  const ex = def.ex || [];
  ui.introEx.innerHTML = ex.map(([ic, tx]) => `<li><b aria-hidden="true">${ic}</b><span>${esc(_t(tx))}</span></li>`).join('');
  ui.introExBox.hidden = !show || !ex.length; ui.introShowEx.hidden = show || !ex.length;
}
ui.introShowEx.addEventListener('click', () => { if (G.state === 'intro') renderIntroEx(curDef(), true); });
ui.introGo.addEventListener('click', () => { if (G.state === 'intro') beginPlay(); });
function beginPlay() {
  ui.intro.hidden = true;
  G.state = 'play';
  ui.play.innerHTML = '';
  if (G.mode !== 'highlight') { const gi = GAMES.indexOf(curDef()); if (!S.cnt.games.includes(gi)) S.cnt.games.push(gi); }
  G.rHits = 0; G.rErr = 0; G.rQ = 0; G.rLvl = G.mode === 'highlight' ? 0 : curLvl();
  G.mg = G.mode === 'highlight' ? HL_MAKE[G.hl.kind](ui.play, G.hl, api) : curDef().make(ui.play, curLvl(), api);
}
function endMiniGame() { if (G.mg) { const m = G.mg; G.mg = null; m.destroy(); } }
function nextRound() { endMiniGame(); G.round++; G.lives = LIVES; renderRescue(); beginIntro(); }
/* Ende einer Runde: im Spieltag nach dem letzten Mini-Spiel gewonnen, sonst weiter */
function roundDone() { if (G.match && G.round + 1 >= G.match.rounds) { if (G.training) winTraining(); else if (G.event && G.event.kind === 'stoppage' && !G.bonusDone) startBonus(); else winMatch(); } else nextRound(); }
/* Spieltag-Ereignisse: Derby (doppelte Münzen), Regenspiel (kleinere Ziele), Nachspielzeit (Bonusrunde nach dem Sieg) */
const EVENT_TEXT = { derby: '🔥 Derby! Gewinnst du, gibt es doppelte Münzen.', rain: '🌧️ Regenspiel! Die Ziele sind etwas kleiner.', stoppage: '⏱️ Nachspielzeit! Gewinnst du, wartet noch eine Bonusrunde.' };
function rollEvent(opts, daily) {
  if (opts.mode !== 'match' || daily || stats.games < 3 || (opts.st === 0 && opts.m === 0) || Math.random() >= 0.35) return null;
  const kinds = ['derby', 'stoppage']; if (STAGES[opts.st].fx !== 'rain') kinds.push('rain');
  return { kind: kinds[Math.floor(Math.random() * kinds.length)] };
}
function startBonus() {
  endMiniGame();
  const pool = GAMES.map((g, i) => i).filter((i) => i !== 16 && i !== 21 && !G.match.games.includes(i));
  G.bonus = true; G.bonusDone = true; G.bonusGame = pool[Math.floor(Math.random() * pool.length)]; G.round++;
  audio.whistle('short'); toast(_t('Nachspielzeit!'), 'good');
  beginIntro();
}
function bonusEnd(ok) {
  G.bonus = false; G.bonusOk = ok; endMiniGame();
  toast(ok ? _t('Bonusrunde geschafft!') : _t('Bonusrunde vorbei. Der Sieg zählt.'), ok ? 'good' : 'warn');
  winMatch();
}
/* Grasspritzer am Finger bei einem Treffer */
let lastPtr = { x: 0, y: 0, t: -1e9 };
function splash() {
  if (performance.now() - lastPtr.t > 250 || ui.play.childElementCount > 40) return;
  const s = el('div', 'splash'); s.style.left = lastPtr.x + 'px'; s.style.top = lastPtr.y + 'px';
  for (let i = 0; i < 7; i++) { const d = el('i'), a = (i / 7) * Math.PI * 2 + rand(-0.3, 0.3), r = rand(16, 30); d.style.setProperty('--x', Math.cos(a) * r + 'px'); d.style.setProperty('--y', Math.sin(a) * r - 8 + 'px'); s.appendChild(d); }
  ui.play.appendChild(s); setTimeout(() => s.remove(), 520);
}
/* Sammelalbum: Sticker vergeben */
function award(id) {
  if (!STICKER[id] || S.album[id]) return;
  S.album[id] = todayStr(); G.stickers.push(id);
}
/* Ende eines Mini-Spiels: zählt fürs Kopf-Profil (nicht bei Highlights) */
function roundResult(ok) {
  if (G.mode === 'highlight' || !G.mg) return;
  const gi = GAMES.indexOf(curDef()); if (gi < 0) return;
  const r = skillResult(gi, G.rLvl, ok, G.rErr, G.rHits ? G.rQ / G.rHits : 0, G.training && G.match.lvlFix == null);
  G.log.push(Object.assign({ gi, ok }, r)); if (ok && G.training && !G.match.practice) WOCHE.add({ uebung: 1 });
  if (ok) award('g' + gi);
  if (Math.floor(r.after) + 1 >= 5) award('k_' + r.k);
}
/* Kopftraining: Fehler beenden nur die Übung, nicht das Training */
function trainFail(reason) {
  roundResult(false);
  G.streak = 0; renderBest(); ui.streak.textContent = '0';
  toast(_t('{r}. Weiter mit der nächsten Übung', { r: reason }), 'warn'); audio.tone(420, 260, 0.2, 0.12); buzz(60);
  endMiniGame();
  if (G.round + 1 >= G.match.rounds) winTraining(); else between(nextRound, 700);
}
function winTraining() {
  endMiniGame();
  G.state = 'won'; ui.intro.hidden = true;
  audio.tone(523, 1046, 0.35, 0.14); buzz([40, 40, 80]);
  gameStage.celebrate(figureOf(null).cheer.kind); audio.crowdSwell(0.8, 2);
  const res = settle({ won: true, stars: 0, training: true });
  fillOver(res);
  setTimeout(() => { if (G.state === 'won') { ui.over.hidden = false; $('#btn-again').focus({ preventScroll: true }); } }, 1800);
}

/* ---------- Abrechnung: Statistik, Sterne, Münzen ---------- */
const STAR_BONUS = [10, 20, 30];
function settle(res) {
  const lines = [];
  const prevBest = stats.best;
  if (G.m3) {
    const r = G.m3; stats.games++; stats.hits += G.hits; stats.tries += G.tries;
    if (G.hits) lines.push(['Gute Aktionen', G.hits * 2]);
    if (r.goals) lines.push([r.goals === 1 ? 'Tor' : 'Tore', r.goals * 10]);
    if (r.saves) lines.push([r.saves === 1 ? 'Parade' : 'Paraden', r.saves * 8]);
    { const n = Math.min(G.tricks, TRICK_MAX); if (n) lines.push([n === 1 ? 'Trick' : `${n} Tricks`, n * TRICK_COINS]); }
    if (r.won) lines.push(['Sieg', 25]);
  } else if (G.mode !== 'highlight') {
    stats.games++; stats.hits += G.hits; stats.tries += G.tries;
    stats.best = Math.max(stats.best, G.streak);
    if (G.hits) lines.push(['Kontakte', G.hits]);
    if (G.cleared) lines.push(['Geschaffte Runden', G.cleared * 5]);
    if (G.tricks) lines.push([G.tricks === 1 ? 'Trick' : `${G.tricks} Tricks`, G.tricks * TRICK_COINS]);
  } else if (G.hlScore) lines.push([G.hl.unit, G.hlScore * 8]);
  res.record = G.mode !== 'highlight' && G.streak > prevBest && G.streak > 0;
  S.cnt.tricks += G.tricks;
  addReactionTimes(G.rts); G.rts = [];
  if (res.training && !G.match.practice && finishTraining()) lines.push([_t('Kopftraining heute'), TRAIN_COINS]);
  if (res.won && G.match && !G.training && !G.daily && (G.m3 ? !G.m3.away : G.errs === 0)) S.cnt.clean++;
  if (G.daily && res.won && !dailyDoneToday()) { S.daily = { date: todayStr(), count: S.daily.count + 1 }; lines.push([_t('Tages-Challenge'), DAILY_COINS]); }
  if (res.record) lines.push(['Neuer Rekord', 25]);
  if (res.won && G.bonusOk) { lines.push([_t('Nachspielzeit-Bonus'), 30]); award('e_stop'); }
  if (res.won && G.event && G.event.kind === 'derby') { const s0 = lines.reduce((a, l) => a + l[1], 0); if (s0) lines.push([_t('Derby: doppelte Münzen'), s0]); award('e_derby'); }
  if (res.won && G.event && G.event.kind === 'rain') award('e_rain'); if (res.won && G.m3 && G.m3.late) award('e_stop'); if (res.won && G.m3 && STAGES[G.venue].fx === 'rain') award('e_rain');
  if (res.won && G.match && G.match.pokal && !G.daily) award('p' + G.venue);
  res.stickers = G.stickers.slice(); G.stickers = [];
  const id = G.daily ? null : G.match ? G.match.id : G.hl ? G.hl.id : null;
  res.prevStars = id ? starsOf(id) : 0;
  if (id && res.stars > res.prevStars) {
    const before = STAGES.map((s, i) => stageUnlocked(i));
    S.career[id] = res.stars;
    let bonus = 0; for (let k = res.prevStars; k < res.stars; k++) bonus += STAR_BONUS[k];
    lines.push([res.stars - res.prevStars === 1 ? 'Neuer Stern' : 'Neue Sterne', bonus]);
    res.newStage = STAGES.findIndex((s, i) => !before[i] && stageUnlocked(i));
  }
  const sum = lines.reduce((a, l) => a + l[1], 0);
  S.coins = Math.min(9999999, S.coins + sum); S.earned += sum;
  persist();
  res.trophies = checkTrophies({ run: { heads: G.parts.head || 0 } });
  res.trophies.push(...(G.m3 ? WOCHE.match(G.m3) : WOCHE.add({ siege: res.won && G.match && !G.training ? 1 : 0, train: res.training && !G.match.practice ? 1 : 0, tricks: G.tricks })));
  res.lines = lines; res.sum = sum;
  return res;
}

function winMatch() {
  endMiniGame();
  G.state = 'won'; ui.intro.hidden = true;
  audio.tone(523, 1046, 0.35, 0.14); buzz([40, 40, 80]);
  toast('Spieltag geschafft!', 'good');
  gameStage.celebrate(figureOf(null).cheer.kind); audio.crowdSwell(1, 2.6);
  const cup = G.match.pokal && !G.daily; if (cup) showCup();
  const quote = G.tries ? G.hits / G.tries : 1;
  const crit = [true, quote >= G.match.quote, G.errs <= 2];
  const res = settle({ won: true, stars: crit.filter(Boolean).length, crit, quote });
  fillOver(res);
  setTimeout(() => { if (G.state === 'won') { hideCup(); ui.over.hidden = false; $('#btn-next').hidden ? $('#btn-again').focus({ preventScroll: true }) : $('#btn-next').focus({ preventScroll: true }); } }, cup ? 3600 : 2400);
}
/* Siegerfeier nach dem Pokalspiel: Pokal, Konfetti, großer Jubel */
function showCup() {
  const box = $('#cup-fx'), cols = ['#ffd23f', '#e63946', '#1f6fd6', '#3fd16a', '#f1efe8', '#ff8ad8'];
  $('#cup-conf').innerHTML = Array.from({ length: 36 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${cols[i % cols.length]};animation-delay:${((i * 0.13) % 1.4).toFixed(2)}s;animation-duration:${(2 + (i % 5) * 0.3).toFixed(1)}s"></i>`).join('');
  box.hidden = false; audio.cheer(0.32); buzz([60, 40, 60, 40, 120]);
  setTimeout(() => audio.cheer(0.2), 900);
}
function hideCup() { $('#cup-fx').hidden = true; $('#cup-conf').innerHTML = ''; }
$('#cup-fx').addEventListener('click', () => { if (G.state === 'won') { hideCup(); ui.over.hidden = false; } });
function gameOver(reason, quit) {
  if (!quit) roundResult(false);
  endMiniGame();
  G.state = 'over';
  audio.tone(330, 110, 0.45, 0.16); buzz([80, 60, 120]);
  const res = settle({ won: false, stars: 0, reason });
  fillOver(res);
  const show = () => { if (G.state === 'over') { ui.over.hidden = false; $('#btn-again').focus({ preventScroll: true }); } };
  gameStage.drop(() => {
    if (G.state !== 'over') return;
    if (res.record && G.mode === 'free') { gameStage.celebrate(figureOf(null).cheer.kind); audio.crowdSwell(1, 2.4); setTimeout(show, 2300); }
    else show();
  });
}
function finishHighlight() {
  endMiniGame();
  const h = G.hl, sc = G.hlScore, stars = h.thr.filter((x) => sc >= x).length;
  G.state = stars ? 'won' : 'over';
  if (stars) { audio.tone(523, 1046, 0.35, 0.14); buzz([40, 40, 80]); gameStage.celebrate(figureOf(null).cheer.kind); audio.crowdSwell(1, 2.4); }
  const res = settle({ won: stars > 0, stars, score: sc });
  fillOver(res);
  setTimeout(() => { if (G.state === 'won' || G.state === 'over') { ui.over.hidden = false; $('#btn-again').focus({ preventScroll: true }); } }, stars ? 2400 : 900);
}

/* Was „Weiter“ nach einem Erfolg anbietet */
function nextOffer(res) {
  if (!res.won || G.daily || G.training) return null;
  const st = G.venue;
  if (G.mode === 'match') {
    const m = G.match.m;
    if (m + 1 < STAGES[st].matches.length && matchUnlocked(st, m + 1)) return { label: 'Nächster Spieltag', run: { mode: 'match', st, m: m + 1 } };
    if (G.match.pokal && highlightUnlocked(st)) return { label: `Highlight: ${HIGHLIGHTS[st].name}`, run: { mode: 'highlight', st } };
  }
  const after = G.mode === 'highlight' || G.match && G.match.pokal;
  if (st + 1 < STAGES.length && stageUnlocked(st + 1) && after) return { label: `Weiter: ${STAGES[st + 1].short}`, run: { mode: 'match', st: st + 1, m: 0 } };
  if (st + 1 === PROBE_ST && after && probeOpen() && !S.probed) return { label: _t('Gratis-Probespiel'), run: { probe: true } };
  if (st + 1 < STAGES.length && proLocked(st + 1) && starUnlocked(st + 1) && after && !S.settings.noBuy) return { label: _t('Weiter mit der Vollversion'), run: { pro: true } };
  return null;
}
let nextRun = null;
/* Münzen einzeln hochzählen, mit leisem Klimpern */
let countT = 0;
function countUp(el, sum, wait) {
  clearInterval(countT); el.textContent = '+' + fmt(sum); if (!sum || matchMedia('(prefers-reduced-motion: reduce)').matches) return; el.textContent = '+0'; const n = Math.min(24, sum); let k = -Math.round(wait / 45);
  countT = setInterval(() => { if (++k <= 0) return; el.textContent = '+' + fmt(Math.round(sum * k / n)); if (!ui.over.hidden && k % 2) audio.tone(1500 + k * 22, 1700 + k * 22, 0.05, 0.03); if (k >= n) clearInterval(countT); }, 45);
}
function fillOver(res) {
  audio.music(res.won ? 'sieg' : 'aus'); const m3 = G.m3; ui.game.classList.toggle('bild', !!m3); ui.over.classList.toggle('bild', !!m3); $('#over-more').open = false;
  for (const [id, name, col] of [['#over-us', _t('Wir'), look('jersey')], ['#over-them', m3 ? m3.rival.name.split(' ')[0] : '', m3 ? m3.kit : '']]) { const el = $(id); el.hidden = !m3; el.textContent = name; if (m3) { el.style.background = col; el.style.color = luminance(col) > 0.6 ? '#1b1a2e' : '#ffffff'; } }
  countUp($('#over-plus'), res.sum || 0, m3 ? 900 : 200);
  const hl = G.mode === 'highlight', match = G.mode === 'match', trn = G.mode === 'training';
  $('#t-over').textContent = trn && G.match.practice ? _t('Üben beendet') : trn ? (res.won ? _t('Kopftraining geschafft') : _t('Training beendet')) : res.won ? (hl ? 'Highlight geschafft' : G.daily ? _t('Tages-Challenge geschafft') : 'Spieltag gewonnen') : hl ? 'Highlight vorbei' : 'Ball am Boden';
  $('#over-reason').textContent = trn ? _t(G.match.practice ? '{g}: {a} von {b} Durchgängen geschafft' : '{a} von {b} Übungen geschafft', { g: _t(GAMES[G.match.games[0]].name), a: G.log.filter((x) => x.ok).length, b: G.match.rounds }) : G.daily ? `${STAGES[G.venue].short} · ${_t('Tages-Challenge')}` + (res.won ? '' : `. ${res.reason}.`) : match ? `${STAGES[G.venue].short} · Spieltag ${G.match.m + 1}: ${G.match.title}` + (res.won ? '' : `. ${res.reason}.`) : hl ? `${STAGES[G.venue].short} · ${G.hl.name}` : `${res.reason}.`;
  const starsEl = $('#over-stars');
  starsEl.hidden = !(match || hl);
  starsEl.querySelectorAll('i').forEach((i, k) => i.classList.toggle('on', k < res.stars));
  const crit = $('#over-crit');
  if (G.m3) {
    const r = G.m3;
    $('#t-over').textContent = res.won ? 'Spieltag gewonnen' : r.home === r.away && !r.quit ? 'Unentschieden' : r.quit ? 'Match beendet' : r.so ? 'Im Elfmeterschießen verloren' : r.away - r.home === 1 ? 'Knapp verloren' : 'Spieltag verloren';
    $('#over-reason').textContent = `${STAGES[G.venue].short} · Spieltag ${G.match.m + 1} · ` + _t('gegen {n}', { n: r.rival.name });
    crit.innerHTML = [['Spiel gewonnen', res.crit[0]], [r.frei ? _t('Höchstens {n} Gegentore', { n: FREI_GEGEN }) : r.lang ? 'Höchstens ein Gegentor' : 'Kein Gegentor', res.crit[1]], ['Mindestens 2 Tore Vorsprung', res.crit[2]]].map(([t, ok]) => `<li class="${ok ? 'ok' : ''}">${ok ? '★' : '☆'} ${esc(_t(t))}</li>`).join('');
    crit.hidden = false;
  } else if (match) {
    const q = G.match.quote, quote = G.tries ? G.hits / G.tries : 0;
    const items = [[`Alle ${G.match.rounds} Mini-Spiele geschafft`, res.won], [`Trefferquote ab ${Math.round(q * 100)} % (deine: ${G.tries ? Math.round(quote * 100) + ' %' : '–'})`, res.won && quote >= q], [_t('Höchstens 2 Fehler (deine: {n})', { n: G.errs }), res.won && G.errs <= 2]];
    crit.innerHTML = items.map(([t, ok]) => `<li class="${ok ? 'ok' : ''}">${ok ? '★' : '☆'} ${esc(t)}</li>`).join('');
    crit.hidden = false;
  } else if (trn) {
    const by = {}; for (const x of G.log) { if (!by[x.k]) by[x.k] = { before: x.before, after: x.after }; else by[x.k].after = x.after; }
    crit.innerHTML = Object.keys(by).map((k) => { const a = Math.floor(by[k].before) + 1, b = Math.floor(by[k].after) + 1, up = b > a;
      return `<li class="${up ? 'ok' : ''}">${up ? '★' : '•'} ${esc(up ? _t('{s}: Stufe {a} → {b}', { s: skillName(k), a, b }) : b < a ? _t('{s}: Stufe {b}, nächstes Mal wieder leichter', { s: skillName(k), b }) : _t('{s}: Stufe {a}', { s: skillName(k), a }))}</li>`; }).join('');
    crit.hidden = false;
  } else if (hl) {
    crit.innerHTML = G.hl.thr.map((x, k) => `<li class="${G.hlScore >= x ? 'ok' : ''}">${G.hlScore >= x ? '★' : '☆'} ${k + 1}. Stern: ${x} von ${G.hl.shots || G.hl.gates} ${esc(G.hl.unit)}</li>`).join('');
    crit.hidden = false;
  } else crit.hidden = true;
  $('#over-streak').textContent = G.m3 ? G.m3.home + ':' + G.m3.away + (G.m3.so ? ` (${G.m3.so})` : '') : hl ? G.hlScore : G.streak;
  $('#over-biglabel').textContent = G.m3 ? (G.m3.so ? 'Endstand (Elfmeterschießen)' : 'Endstand') : hl ? `${G.hl.unit} von ${G.hl.shots || G.hl.gates}` : 'Kontakte in Serie';
  $('#over-record').hidden = !res.record;
  $('#over-stats').hidden = hl || !!G.m3;
  $('#over-rounds').textContent = G.cleared;
  $('#over-rate').textContent = G.tries ? Math.round((G.hits / G.tries) * 100) + ' %' : '–';
  $('#over-best').textContent = stats.best;
  const order = ['head', 'shoulder', 'knee', 'thigh', 'foot'];
  const parts = hl ? [] : order.filter((p) => G.parts[p]).map((p) => `${PART_LABEL[p]} ${G.parts[p]}×`);
  $('#over-parts').textContent = parts.length ? 'Kontakte: ' + parts.join(' · ') : '';
  const cl = $('#over-coins');
  cl.innerHTML = (res.lines.length ? res.lines.map(([t, n]) => `<li><span>${esc(t)}</span><span>+${fmt(n)}</span></li>`).join('') : '<li><span>Diesmal keine Münzen</span><span>0</span></li>')
    + `<li class="sum"><span>Münzen gesamt</span><span>${fmt(S.coins)}</span></li>`;
  let nx = '';
  if (res.trophies && res.trophies.length) nx = res.trophies.map((x) => '🏆 ' + _t(x.name)).join(' · ') + '. ';
  if (res.stickers && res.stickers.length) nx += _t('Neue Sticker im Album: {s}.', { s: res.stickers.map((id) => _t(STICKER[id].name)).join(', ') }) + ' ';
  $('#over-coach').textContent = G.m3 ? G.m3.rival.name + ': ' + quote(res.won ? G.m3.rival.lost : G.m3.rival.won) : coachLine(res);
  if (res.newStage >= 0) nx += `Neue Kulisse freigeschaltet: ${STAGES[res.newStage].name}!`;
  else if (G.daily && res.won) nx += _t('Morgen wartet eine neue Tages-Challenge.');
  else if (trn && G.match.practice) nx += _t('Mehr Mini-Spiele zum Üben findest du im Kopf-Profil.');
  else if (trn) nx += S.train.date === todayStr() ? _t('Serie: {d} in Folge. Dein Kopf-Profil findest du auf der Startseite.', { d: daysTxt(S.train.streak) }) : '';
  else if (G.m3 && !res.won) nx += _t('Für den nächsten Spieltag brauchst du einen Sieg.');
  else if (match && !res.won) nx += `Du hast ${G.round} von ${G.match.rounds} Mini-Spielen geschafft.`;
  else if (!match && !hl) { const n = STAGES.find((s, i) => !starUnlocked(i)); nx += n ? `Nächste Kulisse: ${n.name} ab ${n.need} Sternen. Du hast ${totalStars()}.` : 'Alle Kulissen sind offen.'; }
  $('#over-next').textContent = nx;
  const gain = perkGain(G.perk0); G.perk0 = null; $('#over-perk').hidden = !gain; $('#over-perk').textContent = gain ? '⬆️ ' + gain : ''; $('#over-coach').hidden = $('#over-biglabel').hidden = !!gain && !!m3; /* im Match ist unter dem Bild wenig Platz */
  if (match && res.won && G.venue === 0 && G.match.m === 2 && !res.prevStars && !G.daily && probeOpen() && !S.probed) $('#over-next').textContent += ' ' + _t('Tipp: In der Karriere wartet im Stadion ein Gratis-Probespiel.');
  const offer = nextOffer(res);
  nextRun = offer ? offer.run : null;
  const nb = $('#btn-next'), ab = $('#btn-again');
  nb.hidden = !offer; if (offer) nb.textContent = offer.label;
  ab.className = offer ? 'btn-ghost' : 'btn-main';
}

/* ---------- Pause ---------- */
function pauseGame() {
  if (JONG.active()) { JONG.pause(); return; }
  if (SPIEL.active()) { SPIEL.pause(); return; }
  if (G.state === 'match') { MATCH.pause(true); return; }
  if (G.state !== 'play' && G.state !== 'intro' && G.state !== 'between') return;
  G.resumeTo = G.state; G.state = 'paused'; ui.pause.hidden = false; audio.crowdStop();
}
function resumeGame() {
  if (G.state !== 'paused') return;
  audio.unlock();
  ui.pause.hidden = true; G.state = G.resumeTo || 'play'; audio.crowdStart(STAGES[G.venue].crowd, G.venue, STAGES[G.venue].fx === 'rain');
  if (G.state === 'between' && afterBetween) between(afterBetween.fn, 500);
}

/* ---------- Eingaben im Spielfeld ---------- */
function local(e) { const r = ui.play.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
ui.play.addEventListener('pointerdown', (e) => {
  if (G.state !== 'play' || !G.mg) return;
  e.preventDefault();
  try { ui.play.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
  const [x, y] = local(e); lastPtr = { x, y, t: performance.now() }; G.mg.onDown(x, y, e);
});
ui.play.addEventListener('pointermove', (e) => { if (G.state === 'play' && G.mg && G.mg.onMove) { const [x, y] = local(e); G.mg.onMove(x, y, e); } });
const pointerEnd = (e) => { if (G.mg && G.mg.onUp) G.mg.onUp(e); };
ui.play.addEventListener('pointerup', pointerEnd);
ui.play.addEventListener('pointercancel', pointerEnd);
ui.play.addEventListener('contextmenu', (e) => e.preventDefault());

$('#btn-pause').addEventListener('click', pauseGame);
$('#btn-resume').addEventListener('click', resumeGame);
$('#btn-quit').addEventListener('click', () => {
  if (G.state !== 'paused') return;
  ui.pause.hidden = true; G.state = 'play';
  if (G.bonus) { bonusEnd(false); return; }
  if (G.mode === 'highlight') { finishHighlight(); return; }
  gameOver('Lauf beendet', true);
});
$('#btn-again').addEventListener('click', () => mitRun(G.run));
$('#btn-next').addEventListener('click', () => { if (nextRun && nextRun.pro) openPaywall(); else if (nextRun && nextRun.probe) mitHinweis(playProbe); else if (nextRun) mitRun(nextRun); });
/* Match und Highlight mit Ladehinweis starten */
function mitRun(r) { if (r && (r.mode === 'match' || r.mode === 'highlight')) mitHinweis(() => startRun(r), freiesSpiel(r)); else startRun(r); }
$('#btn-menu').addEventListener('click', () => { G.state = 'menu'; endMiniGame(); ui.over.hidden = true; hideCup(); ui.game.classList.remove('ev-rain', 'bild'); renderStart(); showScreen('start'); if (G.mode === 'training') openPanel('training'); else if (G.mode === 'free') openPanel('mehr'); else if (G.daily) openPanel('training'); else openPanel('karriere'); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('blur', pauseGame);
/* Zurück (Escape, Android-Zurücktaste): erst Fenster schließen, dann Pause,
   dann zur Startseite; dort beendet erst ein zweiter Druck innerhalb von 2 s die App */
let backArmed = 0;
function goBack() {
  const open = (id) => !$(id).hidden;
  if (open('#load')) return true;
  if (open('#erst')) { $('#erst').hidden = true; return true; }
  if (open('#gate')) { $('#gate').hidden = true; gateDone = null; return true; }
  if (open('#break')) { closeBreak(false); return true; }
  if (open('#paywall')) { closePaywall(); return true; }
  if (open('#trophies')) { $('#trophies').hidden = true; return true; }
  if (open('#profile')) { $('#profile').hidden = true; return true; }
  if (open('#album')) { $('#album').hidden = true; return true; }
  if (open('#profiles')) { closeProfiles(); return true; }
  if (open('#fin')) { $('#fin-close').click(); return true; }
  if (!ui.coach.hidden) { $('#coach-back').click(); return true; }
  if (!ui.settings.hidden) { closeSettings(); return true; }
  if (!ui.shop.hidden) { closeShop(); return true; }
  if (!ui.creator.hidden) { closeCreator(); return true; }
  if (SPIEL.active()) { SPIEL.back(); return true; }
  if (!ui.match.hidden) { MATCH.back(); return true; }
  if (JONG.active()) { JONG.back(); return true; }
  if (!ui.start.hidden && open('#panel')) { closePanel(); return true; }
  if (!ui.game.hidden) {
    if (G.state === 'play' || G.state === 'intro') { pauseGame(); return true; }
    if (G.state === 'paused') { resumeGame(); return true; }
    $('#btn-menu').click(); return true;
  }
  return false;
}
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') goBack(); });
function onBackButton(e) {
  if (e && e.preventDefault) e.preventDefault();
  if (goBack()) return;
  const now = Date.now();
  if (now - backArmed < 2000) { if (navigator.app && navigator.app.exitApp) navigator.app.exitApp(); return; }
  backArmed = now; toast(_t('Zum Beenden noch einmal drücken'));
}
document.addEventListener('deviceready', () => {
  document.addEventListener('backbutton', onBackButton, false);
  document.addEventListener('pause', () => { pauseGame(); audio.crowdStop(); }, false);
  if (window.StatusBar) { try { StatusBar.overlaysWebView(true); StatusBar.styleLightContent(); } catch (e) { /* weiter */ } }
}, false);

/* ================= Anleitung ================= */
const COACH = [
  { icon: '⚽', title: 'Dein Match', text: 'Jeder Spieltag ist ein Match gegen einen Rivalen. Szene für Szene greifst du an, spielst Doppelpass, dribbelst, läufst Ecken und stehst selbst im Tor. Halbfinale, Pokalspiel und Freundschaftsspiele laufen am Stück, vier gegen vier. Vor jeder neuen Aufgabe erklärt eine Karte, was zu tun ist.' },
  { icon: '🕹', title: 'Steuerknopf und Knöpfe', text: 'Links läufst, zielst und lenkst du mit dem Steuerknopf. Rechts sind Pass, Schuss, Sprint und Trick, im Tor „Hechten“. Vor jeder Aufgabe steht, was zu tun ist. In den Einstellungen kannst du auf Wischen umschalten.' },
  { icon: '👆', title: 'Wischen und tippen', text: 'Wische zum freien Mitspieler, um zu passen. Zieh in Richtung Tor, um zu zielen, und lass los, um zu schießen. Im Tor wischst du in die Ecke, in die der Schuss geht. Du kannst überall auf dem Bildschirm wischen.' },
  { icon: '⏱', title: 'Zeitlupe', text: 'Gute Aktionen füllen den Ring unten rechts. Tippe darauf, dann läuft alles langsamer. Grün zeigt dir, was klappt, Rot, was schiefgeht.' },
  { icon: '★', title: 'Sterne, Münzen und Tricks', text: 'Sterne gibt es für den Sieg, ohne Gegentor und für 2 Tore Vorsprung. In Halbfinale und Pokalspiel sind ein paar Gegentore erlaubt. Dreimal „Perfekt“ in einem Doppelpass, und dein Spieler zeigt seinen Trick. Auch jeder Gegner, den du mit „Trick“ stehen lässt, zählt. Mit den Münzen kaufst du in der Kabine Tricks, Schuhe, Bälle und mehr.' },
  { icon: '🧠', title: 'Kopftraining und Profil', text: 'Das Kopftraining übt jeden Tag in drei Minuten deine schwächsten Fähigkeiten mit kurzen Mini-Spielen. Jedes hat drei Versuche und wird mit dir schwerer. Steigst du auf, wird dein Spieler im Match besser und lernt neue Spielzüge. Im Kopf-Profil siehst du deine Stufen.' },
  { icon: '⚔️', title: 'Liga, Duell und Jonglieren', text: 'In der Liga spielst du sieben Spieltage um den Aufstieg. Im Familien-Duell spielen zwei nacheinander dieselben Szenen, und mit einem Code forderst du Freunde auf ihrem Handy heraus. Beim Jonglieren tippst du Fuß, Knie oder Kopf an, wenn der Ball genau dort ist.' },
  { icon: '🏆', title: 'Tages-Challenge und Trophäen', text: 'Jeden Tag wartet eine neue Tages-Challenge mit Extra-Münzen. Im Trophäenschrank (bei „Dein Spieler“) siehst du, was du schon geschafft hast. Manche Trophäen bringen Sachen, die man nicht kaufen kann.' }
];
let coachStep = 0, coachDone = null;
$('#coach-dots').innerHTML = COACH.map(() => '<i></i>').join('');
function openCoach(onDone) { coachStep = 0; coachDone = onDone || null; renderCoach(); ui.coach.hidden = false; $('#coach-next').focus({ preventScroll: true }); }
function renderCoach() {
  const c = COACH[coachStep];
  $('#coach-count').textContent = `Schritt ${coachStep + 1} von ${COACH.length}`;
  $('#coach-icon').textContent = c.icon; $('#coach-title').textContent = c.title; $('#coach-text').textContent = c.text;
  document.querySelectorAll('#coach-dots i').forEach((d, i) => d.classList.toggle('on', i === coachStep));
  $('#coach-back').disabled = coachStep === 0; $('#coach-back').style.opacity = coachStep === 0 ? '0.4' : '1';
  $('#coach-next').textContent = coachStep === COACH.length - 1 ? (coachDone ? "Los geht's" : 'Verstanden') : 'Weiter';
}
$('#coach-back').addEventListener('click', () => { if (coachStep > 0) { coachStep--; renderCoach(); } });
$('#coach-next').addEventListener('click', () => {
  if (coachStep < COACH.length - 1) { coachStep++; renderCoach(); return; }
  ui.coach.hidden = true; S.tutorialDone = true; persist();
  const cb = coachDone; coachDone = null; if (cb) cb();
});
$('#btn-help').addEventListener('click', () => openCoach(null));

/* ================= Startseite ================= */
/* ---------- Startseite: Kacheln öffnen Unterseiten ---------- */
const PANEL = { karriere: 'Karriere', training: 'Kopftraining', mehr: 'Liga und Duell', woche: 'Wochenziele', freund: 'Freundschaftsspiel', kabine: 'Dein Spieler' };
function openPanel(name) {
  const p = $('#panel'); $('#panel-title').textContent = _t(PANEL[name]); for (const el of p.querySelectorAll('.panel-page')) el.hidden = el.dataset.page !== name;
  if (name === 'woche') WOCHE.render();
  if (name === 'freund') FREUND.render();
  if (name === 'mehr') { LIGA.render(); POKAL.render(); DUELL.render(); $('#jong-sub').textContent = S.jong.best ? _t('Rekord: {n}', { n: S.jong.best }) : _t('Wie lange bleibt der Ball oben?'); }
  p.hidden = false; $('.panel-body').scrollTop = 0;
}
function closePanel() { $('#panel').hidden = true; renderStart(); }
$('#panel-back').addEventListener('click', closePanel);
for (const t of document.querySelectorAll('.tile[data-panel]')) t.addEventListener('click', () => { audio.kick(0.2); openPanel(t.dataset.panel); });
function renderHome() {
  const sel = S.uiStage, sug = suggestedRun(sel), R = RIVALS[sel], st = liveStreak(), done = S.train.date === todayStr();
  $('#next-title').textContent = sug && sug.mode === 'match' && MATCH.fits(sel) ? _t('gegen {n}', { n: R.name }) : sug && sug.mode === 'highlight' ? HIGHLIGHTS[sel].name : sug ? _t('Spieltag {n}', { n: sug.m + 1 }) : STAGES[sel].short;
  $('#next-sub').textContent = sug && sug.mode === 'match' && MATCH.fits(sel) ? quote(R.lines[sug.m]) : STAGES[sel].desc;
  $('#tile-karriere').textContent = _t('{a} von {b} Sternen', { a: totalStars(), b: STAGES.length * MAX_STAGE_STARS });
  $('#tile-training').textContent = done ? _t('Heute geschafft') : st ? _t('Serie: {d}', { d: daysTxt(st) }) : _t('Heute noch offen'); $('.tile[data-panel="training"]').classList.toggle('hot', !done);
  $('#tile-mehr').textContent = POKAL.offen() ? _t('Pokalspiel offen') : _t('{l}, Platz {p}', { l: _t(LIGA.DIV[S.liga.div]), p: LIGA.place() }); $('.tile[data-panel="mehr"]').classList.toggle('hot', POKAL.offen()); WOCHE.kachel(); $('#tile-freund').textContent = FREUND.kachel(); $('#tile-kabine').textContent = player.name;
}
function renderStart() {
  $('#coin-count').textContent = fmt(S.coins);
  $('#st-best').textContent = stats.best;
  $('#st-stars').textContent = totalStars();
  $('#st-rate').textContent = stats.tries ? Math.round((stats.hits / stats.tries) * 100) + ' %' : '–';
  renderCareer(); renderDaily(); renderTrainCard(); renderPlayerCard(); renderHome();
  $('#btn-ueben').disabled = $('#btn-schule').disabled = !MATCH.fits(0);
  $('#btn-trophies').setAttribute('aria-label', _t('Trophäen: {a} von {b}', { a: TROPHIES.filter((x) => S.trophies[x.id]).length, b: TROPHIES.length }));
}
function renderCareer() {
  const sel = S.uiStage, total = totalStars();
  $('#stage-tabs').innerHTML = STAGES.map((s, i) => {
    const un = stageUnlocked(i);
    return `<button type="button" class="stage-tab${un ? '' : ' locked'}" data-i="${i}" aria-pressed="${sel === i}"><span>${esc(s.short)}</span><small>${un ? `★ ${stageStars(i)} von ${MAX_STAGE_STARS}` : proLocked(i) ? _t('Vollversion') : `ab ${s.need} Sternen`}</small></button>`;
  }).join('');
  const s = STAGES[sel], un = stageUnlocked(sel);
  $('#stage-name').textContent = s.name; $('#stage-desc').textContent = s.desc;
  $('#stage-pro').hidden = !s.pro || (isFull() && S.full);
  const note = $('#stage-note');
  note.hidden = un;
  note.textContent = proLocked(sel) ? _t('Diese Kulisse gehört zur Vollversion (einmaliger Kauf, keine Werbung, kein Abo).') : `Gesperrt: Du brauchst ${s.need} Sterne, du hast ${total}. Hol dir Sterne auf den Spieltagen davor.`;
  if (proLocked(sel) && !starUnlocked(sel)) note.textContent += ' ' + _t('Dazu brauchst du {n} Sterne.', { n: s.need });
  const sug = suggestedRun(sel);
  const rows = s.matches.map((m) => {
    const open = matchUnlocked(sel, m.m), st = starsOf(m.id), isNext = sug && sug.mode === 'match' && sug.m === m.m;
    const stars = `<span class="stars" aria-label="${st} von 3 Sternen">${[0, 1, 2].map((k) => `<i class="${k < st ? 'on' : ''}"></i>`).join('')}</span>`;
    return `<li><button type="button" class="md${isNext ? ' next' : ''}${m.pokal ? ' pokal' : ''}" data-m="${m.m}"${open ? '' : ' disabled'}><span class="num">${m.pokal ? 'P' : m.m + 1}</span><span class="t">${esc(MATCH.fits(sel) ? _t(RIVALS[sel].titles[m.m]) : m.title)}<span class="g">${(freiesSpiel({ mode: 'match', st: sel, m: m.m }) ? [esc(_t('Freies Spiel mit zwei Halbzeiten'))] : MATCH.fits(sel) ? [...new Set(MATCH_PLAN[sel][m.m])].map((k) => esc(_t(SCENE_NAME[k]))) : m.games.map((g) => esc(_t(GAMES[g].name)))).join(' · ')}</span></span>${open ? stars : '<span class="lock">gesperrt</span>'}</button></li>`;
  });
  const h = HIGHLIGHTS[sel], hOpen = highlightUnlocked(sel), hs = starsOf(h.id), hNext = sug && sug.mode === 'highlight';
  rows.push(`<li><button type="button" class="md hl${hNext ? ' next' : ''}" data-h="1"${hOpen ? '' : ' disabled'}><span class="num">H</span><span class="t">Highlight: ${esc(h.name)}<span class="g">${hOpen ? 'Bonus-Spiel nach dem Pokal' : 'Öffnet nach dem Pokalspiel'}</span></span>${hOpen ? `<span class="stars" aria-label="${hs} von 3 Sternen">${[0, 1, 2].map((k) => `<i class="${k < hs ? 'on' : ''}"></i>`).join('')}</span>` : '<span class="lock">gesperrt</span>'}</button></li>`);
  $('#md-list').innerHTML = rows.join('');
  $('#venue-start').textContent = s.name;
  const btn = $('#btn-start');
  $('#btn-probe').hidden = !(sel === PROBE_ST && probeOpen());
  if (probeHere(sel)) { btn.disabled = false; btn.innerHTML = `${esc(_t('Probespiel'))}<small>${esc(_t('gratis'))}</small>`; note.textContent = _t('Fünf Szenen unter Flutlicht gegen Mauer-Mika, gratis und ohne Sterne.') + ' ' + note.textContent; }
  else if (!sug && proLocked(sel)) { btn.disabled = false; btn.innerHTML = `${esc(_t('Vollversion'))}<small>${esc(_t('ansehen'))}</small>`; }
  else if (!sug) { btn.textContent = 'Kulisse gesperrt'; btn.disabled = true; }
  else { btn.disabled = false; btn.innerHTML = `Anpfiff<small>${sug.mode === 'highlight' ? 'Highlight' : `Spieltag ${sug.m + 1}`}</small>`; }
}
$('#stage-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('.stage-tab'); if (!b) return;
  S.uiStage = +b.dataset.i; persist();
  startStage.setVenue(S.uiStage);
  renderCareer();
  const nb = $('#stage-tabs').children[S.uiStage]; if (nb && nb.scrollIntoView) nb.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});
$('#md-list').addEventListener('click', (e) => {
  const b = e.target.closest('.md'); if (!b || b.disabled) return;
  if (b.dataset.h) mitRun({ mode: 'highlight', st: S.uiStage });
  else anpfiff({ mode: 'match', st: S.uiStage, m: +b.dataset.m });
});
$('#btn-start').addEventListener('click', () => { const r = suggestedRun(S.uiStage); if (r) anpfiff(r); else if (probeHere(S.uiStage)) mitHinweis(playProbe); else if (proLocked(S.uiStage)) openPaywall(); });
/* Vor dem allerersten Match: auf Wunsch erst üben */
let erstRun = null;
function anpfiff(r) {
  if (r.mode !== 'match' || S.practiced || stats.games > 0 || !MATCH.fits(r.st)) { mitRun(r); return; }
  erstRun = r; $('#erst').hidden = false; $('#erst-ja').focus({ preventScroll: true });
}
$('#erst-ja').addEventListener('click', () => { $('#erst').hidden = true; mitHinweis(playPractice); });
$('#erst-nein').addEventListener('click', () => { $('#erst').hidden = true; S.practiced = true; persist(); if (erstRun) mitRun(erstRun); });
$('#btn-ueben').addEventListener('click', () => mitHinweis(playPractice));
$('#btn-schule').addEventListener('click', () => mitHinweis(playSchool));
$('#stage-pro').addEventListener('click', openPaywall);
$('#btn-probe').addEventListener('click', () => mitHinweis(playProbe));
$('#btn-free').addEventListener('click', () => startRun({ mode: 'free', st: stageUnlocked(S.uiStage) ? S.uiStage : 0 }));
$('#btn-shop').addEventListener('click', openShop);

/* ---------- Spielergestaltung ---------- */
const creator = { renders: [] };
function rebuildFigures() { for (const st of STAGE_LIST) st.rebuild(); refreshLookRows(); }
function refreshLookRows() {
  const sil = !want3d();
  for (const k of ['skin', 'hair', 'shorts']) { const r = document.getElementById('sw-' + k); if (r) r.parentElement.hidden = sil; }
  const jl = document.getElementById('sw-jersey'); if (jl) jl.textContent = sil ? 'Teamfarbe (Ball-Leuchten)' : 'Trikot';
  const n = $('#look-note');
  if (!HAS_3D) { n.hidden = false; n.textContent = '3D wird auf diesem Gerät nicht unterstützt. Es wird die Silhouette gezeigt.'; }
  else if (gl3dBroken) { n.hidden = false; n.textContent = 'Die 3D-Grafik wurde vom Gerät beendet. Bis zum nächsten Start wird die Silhouette gezeigt.'; }
  else n.hidden = true;
}
function onLookFallback() { refreshLookRows(); if (!ui.game.hidden || !ui.shop.hidden || !ui.start.hidden || !ui.creator.hidden) toast('3D-Grafik beendet, weiter als Silhouette', 'warn'); }
function savePlayer() { persist(); }
function buildCreator() {
  const nameIn = $('#in-name'), numIn = $('#in-number');
  nameIn.addEventListener('input', () => { player.name = nameIn.value.replace(/[<>]/g, '').trim().slice(0, 12) || 'Kicker'; savePlayer(); });
  nameIn.addEventListener('blur', () => { nameIn.value = player.name; });
  let numTm = 0;
  const setNum = (v) => { player.number = clamp(parseInt(v, 10) || 1, 1, 99); numIn.value = player.number; savePlayer(); clearTimeout(numTm); numTm = setTimeout(rebuildFigures, 250); };
  numIn.addEventListener('change', () => setNum(numIn.value));
  $('#num-dec').addEventListener('click', () => setNum(player.number - 1));
  $('#num-inc').addEventListener('click', () => setNum(player.number + 1));
  const segs = (id, items, key) => {
    const box = $('#' + id);
    const render = () => { box.innerHTML = items.map(([v, lab]) => `<button type="button" data-v="${v}" aria-pressed="${player[key] === v}">${esc(lab)}</button>`).join(''); };
    box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; player[key] = b.dataset.v; savePlayer(); render(); rebuildFigures(); });
    creator.renders.push(render);
  };
  segs('c-look', [['3d', '3D-Figur'], ['sil', 'Silhouette']], 'look');
  segs('c-gender', [['m', 'Spieler'], ['f', 'Spielerin']], 'gender');
  segs('c-hair', HAIRSTYLES, 'hairStyle');
  const wrap = $('#swatches');
  for (const key of Object.keys(LOOKS)) {
    const row = el('div', 'swatch-row'); const lab = el('div', 'swatch-label'); lab.textContent = LOOKS[key].label; lab.id = 'sw-' + key;
    const list = el('div', 'swatch-list'); list.setAttribute('role', 'group'); list.setAttribute('aria-labelledby', lab.id);
    LOOKS[key].colors.forEach((col, i) => {
      const b = el('button', 'swatch'); b.type = 'button'; b.style.background = col;
      b.setAttribute('aria-label', `${LOOKS[key].label}: ${LOOKS[key].names[i]}`);
      b.addEventListener('click', () => {
        player[key] = i;
        if (key === 'hair') S.equip.hair = 'h_none'; // eigene Farbe statt Kabinen-Farbe
        savePlayer(); renderSwatches(); rebuildFigures();
      });
      list.appendChild(b);
    });
    row.appendChild(lab); row.appendChild(list); wrap.appendChild(row);
  }
  function renderSwatches() {
    for (const key of Object.keys(LOOKS)) {
      const list = document.getElementById('sw-' + key).nextElementSibling;
      list.querySelectorAll('.swatch').forEach((s, k) => s.setAttribute('aria-pressed', String(player[key] === k && !(key === 'hair' && S.equip.hair !== 'h_none'))));
    }
  }
  creator.renders.push(renderSwatches);
  creator.renders.push(() => { nameIn.value = player.name; numIn.value = player.number; });
  renderCreator();
}
function renderCreator() { for (const r of creator.renders) r(); refreshLookRows(); }

/* Eigener Bildschirm: Vorschau und Auswahl zugleich sichtbar (Tablet nebeneinander) */
let creatorStage = null, creatorFirst = false;
function openCreator(first) {
  creatorFirst = !!first;
  if (!creatorStage) creatorStage = new Stage($('#cv-creator'), true, () => figureOf(null));
  creatorStage.setVenue(S.uiStage); creatorStage.rebuild();
  renderCreator();
  $('#cr-welcome').hidden = !creatorFirst;
  $('#cr-welcome').textContent = PROF.ids.length > 1 ? _t('Neuer Spieler! Gestalte deine Figur. Du siehst jede Änderung sofort.') : _t('Willkommen bei KickMind! Gestalte zuerst deinen Spieler. Du siehst jede Änderung sofort. Alles lässt sich später ändern.');
  $('#cr-done').textContent = creatorFirst ? _t("Los geht's") : _t('Fertig');
  showScreen('creator');
  const body = document.querySelector('.cr-body'); if (body) body.scrollTop = 0;
}
function closeCreator() {
  const nameIn = $('#in-name'); if (document.activeElement === nameIn) nameIn.blur();
  if (!S.created) { S.created = true; persist(); }
  creatorFirst = false;
  startStage.rebuild(); gameStage.rebuild();
  renderStart();
  showScreen('start');
  if (creatorStage) { creatorStage.dispose(); creatorStage = null; }
}
$('#btn-creator').addEventListener('click', () => openCreator(false));
$('#cr-done').addEventListener('click', closeCreator);
$('#btn-cr-back').addEventListener('click', closeCreator);
function renderPlayerCard() {
  const col = look('jersey'), b = $('#pc-badge');
  b.textContent = player.number; b.style.background = col; b.style.color = luminance(col) > 0.6 ? '#141020' : '#f4f1e6';
  $('#pc-name').textContent = player.name;
  $('#pc-sub').textContent = PROF.ids.length > 1 ? _t('Spieler {a} von {b} auf diesem Gerät', { a: PROF.ids.indexOf(PROF.active) + 1, b: PROF.ids.length }) : _t('Figur, Frisur und Farben');
  $('#btn-profiles').textContent = PROF.ids.length > 1 ? _t('Spieler wechseln') : _t('Spieler hinzufügen');
}

/* ---------- Spieler wechseln (bis zu 6 auf einem Gerät) ---------- */
let pfConfirm = null;
const pfStars = (d) => Object.values(d.career).reduce((a, n) => a + n, 0);
function renderProfiles() {
  $('#pf-list').innerHTML = PROF.ids.map((id) => {
    const d = profileData(id), cur = id === PROF.active, col = LOOKS.jersey.colors[d.player.jersey] || '#888', ink = luminance(col) > 0.6 ? '#141020' : '#f4f1e6';
    const sub = _t('★ {s} · {c} Münzen', { s: pfStars(d), c: fmt(d.coins) }) + (cur ? ' · ' + _t('spielt gerade') : '');
    const del = !cur ? `<button type="button" class="pf-del" data-act="del" aria-label="${esc(_t('{n} löschen', { n: d.player.name }))}">✕</button>` : '<span></span>';
    const conf = pfConfirm === id ? `<div class="pf-confirm"><p>${esc(_t('{n} mit Karriere, Münzen und Kopf-Profil löschen? Das lässt sich nicht rückgängig machen.', { n: d.player.name }))}</p><button type="button" class="btn-ghost" data-act="no">${esc(_t('Abbrechen'))}</button><button type="button" class="btn-ghost danger" data-act="yes">${esc(_t('Löschen'))}</button></div>` : '';
    return `<li class="pf-item" data-id="${id}"><button type="button" class="pf-pick" data-act="pick" aria-current="${cur}"><span class="pc-badge" style="background:${col};color:${ink}">${d.player.number}</span><span class="pc-txt"><b>${esc(d.player.name)}</b><span class="desc">${esc(sub)}</span></span></button>${del}${conf}</li>`;
  }).join('');
  const full = PROF.ids.length >= PROF_MAX;
  $('#pf-add').hidden = full;
  $('#pf-msg').textContent = full ? _t('Alle 6 Plätze sind belegt. Lösche einen Spieler, um Platz zu schaffen.') : '';
  $('#pf-msg').className = 'msg';
}
function openProfiles() { pfConfirm = null; closeSettings(); renderProfiles(); $('#profiles').hidden = false; $('#pf-close').focus({ preventScroll: true }); }
function closeProfiles() { $('#profiles').hidden = true; pfConfirm = null; }
$('#btn-profiles').addEventListener('click', openProfiles);
$('#set-profiles').addEventListener('click', openProfiles);
$('#pf-close').addEventListener('click', closeProfiles);
$('#pf-list').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const id = b.closest('.pf-item').dataset.id, act = b.dataset.act;
  if (act === 'pick') {
    if (id === PROF.active) { closeProfiles(); return; }
    if (!switchProfile(id)) { $('#pf-msg').textContent = _t('Der Wechsel hat nicht geklappt. Ist der Speicher voll?'); $('#pf-msg').className = 'msg err'; return; }
    closeProfiles(); afterLoad(); showScreen('start');
    toast(_t('Hallo {n}!', { n: player.name }), 'good');
    if (!S.created) openCreator(true);
  } else if (act === 'del') { pfConfirm = id; renderProfiles(); }
  else if (act === 'no') { pfConfirm = null; renderProfiles(); }
  else if (act === 'yes') { deleteProfile(id); pfConfirm = null; renderProfiles(); renderPlayerCard(); }
});
$('#pf-add').addEventListener('click', () => {
  if (!addProfile()) { $('#pf-msg').textContent = PROF.ids.length >= PROF_MAX ? _t('Alle 6 Plätze sind belegt. Lösche einen Spieler, um Platz zu schaffen.') : _t('Der Wechsel hat nicht geklappt. Ist der Speicher voll?'); $('#pf-msg').className = 'msg err'; return; }
  closeProfiles(); afterLoad(); openCreator(true);
});
function setMusic(on) { audio.setMusic(on); S.settings.music = on; persist(); renderSettingsSound(); }
function setSound(on) { audio.setOn(on); S.settings.sound = on; persist(); renderCreator(); renderSettingsSound(); }
/* Geräusche: in den Einstellungen und in der Pause des Matches. Einschalten hebt „Ton aus“ auf, sonst bliebe es still */
function setFx(on) { if (on && !audio.on) setSound(true); audio.setFx(on); S.settings.fx = on; persist(); renderSettingsSound(); }
function renderFx() { for (const id of ['#set-fx', '#m-fx', '#s-fx']) if ($(id)) $(id).innerHTML = segHtml([['1', _t('An')], ['0', _t('Aus')]], audio.on && audio.fxOn ? '1' : '0'); }

/* ================= Einstellungen ================= */
function setMsg(text, kind) { const m = $('#set-msg'); m.textContent = text; m.className = 'msg ' + (kind || ''); }
function renderSettingsSound() { renderFx(); $('#set-sound').innerHTML = [['1', 'An'], ['0', 'Aus']].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${audio.on === (v === '1')}">${l}</button>`).join(''); $('#set-music').innerHTML = segHtml([['1', _t('An')], ['0', _t('Aus')]], audio.musicOn ? '1' : '0'); $('#set-info').innerHTML = segHtml([['1', _t('An')], ['0', _t('Aus')]], S.settings.info ? '1' : '0'); $('#set-stick').innerHTML = segHtml([['1', _t('Steuerknopf')], ['0', _t('Wischen')]], S.settings.stick ? '1' : '0'); }
const APP_VERSION = '1.0.0'; // = version in config.xml (validate.js prüft das)
function segHtml(items, cur) { return items.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${cur === v}">${esc(l)}</button>`).join(''); }
function renderSettingsExtra() {
  $('#set-lang').innerHTML = segHtml([['auto', _t('Automatisch')], ['de', 'Deutsch'], ['en', 'English']], S.settings.lang);
  const app = inApp();
  $('#set-full-state').textContent = S.full ? _t('Die Vollversion ist freigeschaltet. Danke!') : app ? _t('Gratis: Bolzplatz und Waldrand. Die Vollversion öffnet alle Kulissen und die Tages-Challenge.') : isFull() ? _t('Browser-Prototyp: Die Vollversion ist zum Testen eingeschaltet.') : _t('Browser-Prototyp: Die Vollversion ist zum Testen ausgeschaltet.');
  $('#set-full').hidden = S.full || (app && S.settings.noBuy);
  $('#set-webfull-row').hidden = app || S.full;
  $('#set-webfull').innerHTML = segHtml([['1', _t('An')], ['0', _t('Aus')]], S.settings.webFull ? '1' : '0');
  $('#set-twohand').innerHTML = segHtml([['1', _t('An')], ['0', _t('Aus')]], S.settings.twoHand ? '1' : '0');
  $('#set-nobuy').innerHTML = segHtml([['1', _t('Ja')], ['0', _t('Nein')]], S.settings.noBuy ? '1' : '0');
  $('#set-pause').innerHTML = segHtml([['0', _t('Aus')], ['15', '15'], ['20', '20'], ['30', '30'], ['45', '45']], String(S.settings.pauseMin));
  renderParentReview();
  const sfx = LANG === 'en' ? '-en' : '';
  $('#lnk-imp').href = `impressum${sfx}.html`; $('#lnk-dat').href = `datenschutz${sfx}.html`; $('#lnk-lic').href = `lizenzen${sfx}.html`;
  $('#set-version').textContent = `KickMind ${APP_VERSION}` + (app ? ` · ${platformId()}` : ' · Browser');
}
function openSettings() {
  renderSettingsSound(); renderSettingsExtra(); $('#set-player').textContent = _t('{n} spielt gerade. {a} von {b} Plätzen belegt.', { n: player.name, a: PROF.ids.length, b: PROF_MAX }); $('#set-parent-box').hidden = true; $('#set-parent').hidden = false; setMsg('');
  $('#set-code-out').hidden = true; $('#set-copy').hidden = true; $('#set-code-in').value = '';
  $('#set-reset-confirm').hidden = true; $('#set-reset').hidden = false; importReset();
  ui.settings.hidden = false; $('#set-close').focus({ preventScroll: true });
}
function closeSettings() { ui.settings.hidden = true; }
function afterLoad() { for (const st of STAGE_LIST) { st.setVenue(st === gameStage ? G.venue : S.uiStage); st.rebuild(); } renderCreator(); renderStart(); }
$('#btn-settings').addEventListener('click', openSettings);
$('#set-close').addEventListener('click', closeSettings);
$('#set-twohand').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.settings.twoHand = b.dataset.v === '1'; persist(); renderSettingsExtra(); });
$('#set-info').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { S.settings.info = b.dataset.v === '1'; persist(); renderSettingsSound(); } });
$('#set-stick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { S.settings.stick = b.dataset.v === '1'; persist(); renderSettingsSound(); } });
$('#set-fx').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setFx(b.dataset.v === '1'); });
$('#set-music').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { audio.unlock(); setMusic(b.dataset.v === '1'); } });
document.addEventListener('pointerdown', () => audio.unlock(), { capture: true, passive: true });
$('#set-sound').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setSound(b.dataset.v === '1'); });
$('#set-lang').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.dataset.v === S.settings.lang) return;
  S.settings.lang = b.dataset.v; persist();
  if (pickLang(S.settings.lang) !== LANG) location.reload(); else renderSettingsExtra();
});
$('#set-full').addEventListener('click', () => { closeSettings(); openPaywall(); });
$('#set-webfull').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.settings.webFull = b.dataset.v === '1'; persist(); renderSettingsExtra(); renderStart(); });
$('#set-parent').addEventListener('click', () => parentGate(() => { $('#set-parent').hidden = true; $('#set-parent-box').hidden = false; ui.settings.hidden = false; }));
/* Wochenrückblick für Eltern: alle Spieler des Geräts, nur lokal */
function fmtMin(sec) { const m = Math.round(sec / 60); return m < 60 ? _t('{m} Min.', { m }) : _t('{h} Std. {m} Min.', { h: Math.floor(m / 60), m: m % 60 }); }
function renderParentReview() {
  const d = todayStr();
  $('#set-review').innerHTML = PROF.ids.map((id) => {
    const p = profileData(id), wr = weekReview(p), wk = p.hist.filter((e) => dayDiff(e.d, d) < 7);
    const pt = wk.reduce((a, e) => a + (e.pt || 0), 0), days = wk.filter((e) => (e.pt || 0) >= 30).length;
    const lines = [_t('Spielzeit in den letzten 7 Tagen: {t} an {n} Tagen', { t: fmtMin(pt), n: days }), _t('Kopftrainings insgesamt: {n}', { n: p.train.count })].concat(wr.lines);
    return `<li><b>${esc(p.player.name)}</b><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></li>`;
  }).join('');
}
$('#set-pause').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.settings.pauseMin = +b.dataset.v; persist(); renderSettingsExtra(); });
$('#set-nobuy').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.settings.noBuy = b.dataset.v === '1'; persist(); renderSettingsExtra(); renderStart(); });
$('#set-help').addEventListener('click', () => { closeSettings(); openCoach(null); });
$('#set-export').addEventListener('click', () => { const out = $('#set-code-out'); out.value = exportCode(); out.hidden = false; $('#set-copy').hidden = false; out.focus(); out.select(); setMsg(''); });
$('#set-copy').addEventListener('click', () => {
  const out = $('#set-code-out');
  const fallback = () => { out.focus(); out.select(); setMsg('Code markiert. Kopiere ihn jetzt mit deinem Gerät.', 'ok'); };
  try { navigator.clipboard.writeText(out.value).then(() => setMsg('Code kopiert.', 'ok'), fallback); } catch (e) { fallback(); }
});
$('#set-import').addEventListener('click', () => {
  const r = importCode($('#set-code-in').value);
  if (r.err) { setMsg(r.err, 'err'); return; }
  /* erst zeigen, was ersetzt wird, dann fragen */
  importSave = r.save; setMsg(''); const st = Object.values(r.save.career).reduce((a, n) => a + n, 0);
  $('#set-import-text').textContent = _t('{a} hat {c} Münzen und {s} Sterne. Dieser Stand wird durch den Code ersetzt: {b} mit {d} Münzen und {t} Sternen.', { a: player.name, c: fmt(S.coins), s: totalStars(), b: r.save.player.name, d: fmt(r.save.coins), t: st });
  $('#set-import').hidden = true; $('#set-import-confirm').hidden = false; $('#set-import-no').focus({ preventScroll: true });
});
let importSave = null;
function importReset() { importSave = null; $('#set-import').hidden = false; $('#set-import-confirm').hidden = true; }
$('#set-import-no').addEventListener('click', importReset);
$('#set-import-yes').addEventListener('click', () => {
  if (!importSave) return; importSave.settings = Object.assign({}, S.settings); importSave.full = S.full; applySave(importSave); importReset(); afterLoad(); renderSettingsExtra(); renderSettingsSound();
  $('#set-code-in').value = '';
  setMsg(`Spielstand geladen: ${fmt(S.coins)} Münzen, ${totalStars()} Sterne.`, 'ok');
});
$('#set-reset').addEventListener('click', () => { $('#set-reset').hidden = true; $('#set-reset-confirm').hidden = false; });
$('#set-reset-no').addEventListener('click', () => { $('#set-reset').hidden = false; $('#set-reset-confirm').hidden = true; });
$('#set-reset-yes').addEventListener('click', () => {
  /* Figur und Einstellungen (gelten fürs ganze Gerät) bleiben, der Fortschritt dieses Spielers wird gelöscht */
  const keep = defaultSave(); keep.full = S.full; keep.settings = Object.assign({}, S.settings); keep.player = Object.assign({}, S.player); keep.created = true; applySave(keep); afterLoad();
  $('#set-reset').hidden = false; $('#set-reset-confirm').hidden = true;
  setMsg('Spielstand gelöscht. Viel Spaß beim Neustart!', 'ok');
});

/* ================= Hauptschleife ================= */
let lastT = performance.now();
function frame(now) {
  const ms = now - lastT, dt = Math.min(0.05, Math.max(0, ms / 1000)); lastT = now;
  try {
    if (SPIEL.active()) { if (!SPIEL.G.paused) tickPlayClock(dt); SPIEL.frame(dt, ms); }
    else if (!ui.match.hidden) { if (MATCH.active() && !MATCH.G.paused) tickPlayClock(dt); MATCH.frame(dt, ms); }
    else if (JONG.active()) { tickPlayClock(dt); JONG.step(dt); if (JONG.stage) JONG.stage.watch(ms); }
    else if (!ui.start.hidden) { if ($('#panel').hidden) { startStage.update(dt); startStage.draw(); startStage.watch(ms); } }
    else if (!ui.shop.hidden) { if (shopStage) { shopStage.update(dt); shopStage.draw(); shopStage.watch(ms); } }
    else if (!ui.creator.hidden) { if (creatorStage) { creatorStage.update(dt); creatorStage.draw(); creatorStage.watch(ms); } }
    else {
      if (G.state !== 'paused') {
        G.clock += dt; tickPlayClock(dt);
        if (G.state === 'play' && G.mg) {
          G.mg.update(dt);
          /* Fangesang im Stadion: alle 14 Sekunden klatschen die Ränge */
        }
        gameStage.update(dt);
      }
      gameStage.draw(); gameStage.watch(ms);
      if (G.state === 'play' && G.mg) {
        const tm = G.mg.timer(), f = clamp(tm.left / tm.total, 0, 1);
        ui.fill.style.transform = `scaleX(${f})`;
        ui.timer.className = 'timer' + (tm.idle ? ' idle' : f < 0.25 ? ' low' : '');
        ui.progress.textContent = G.mg.progress();
      }
    }
  } catch (err) {
    /* ein Fehler in einem Bild darf die Schleife nicht anhalten */
    if (window.console) console.error(err);
  }
  requestAnimationFrame(frame);
}

buildCreator();
renderStart();
if (!S.created) openCreator(true);
requestAnimationFrame(frame);
