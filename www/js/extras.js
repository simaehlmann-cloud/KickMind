/* KickMind – Tages-Challenge, Trophäenschrank, Vollversion-Seite und Elternfrage */
'use strict';

/* ================= Tages-Challenge =================
   Aus dem Datum entsteht ein fester Lauf: gleiche Kulisse und gleiche vier
   Mini-Spiele für alle, offline. Wer einen Tag auslässt, verliert nichts. */
const DAILY_COINS = 40;
function todayStr(d) { d = d || new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function dailyDef(date) {
  let h = 2166136261; for (const ch of 'kickmind:' + date) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const r = seeded(h % 100000 + 1), st = Math.floor(r() * STAGES.length);
  const pool = GAMES.map((g, i) => i);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const games = pool.slice(0, 4);
  return { id: null, daily: true, date, st, m: -1, title: _t('Tages-Challenge'), hint: '', games, rounds: games.length, lvl: 2 + st, quote: 0.75, pokal: false };
}
const dailyDoneToday = () => S.daily.date === todayStr();
function renderDaily() {
  const box = $('#daily-card'); if (!box) return;
  const d = dailyDef(todayStr()), done = dailyDoneToday(), full = isFull();
  $('#daily-sub').textContent = _t('{venue} · {n} Mini-Spiele · {coins} Münzen', { venue: _t(STAGES[d.st].short), n: d.rounds, coins: DAILY_COINS });
  $('#daily-games').textContent = d.games.map((i) => _t(GAMES[i].name)).join(' · ');
  const b = $('#btn-daily');
  if (!full) { b.textContent = _t('Vollversion'); b.dataset.act = 'pro'; }
  else if (done) { b.textContent = _t('Nochmal'); b.dataset.act = 'play'; }
  else { b.textContent = _t('Los'); b.dataset.act = 'play'; }
  $('#daily-state').textContent = !full ? _t('Gehört zur Vollversion.') : done ? _t('Heute geschafft. Morgen gibt es eine neue.') : _t('Heute noch offen. Geschafft hast du bisher {n}.', { n: S.daily.count });
  box.classList.toggle('done', done && full);
}
$('#btn-daily').addEventListener('click', (e) => { if (e.currentTarget.dataset.act === 'pro') openPaywall(); else startRun({ mode: 'daily' }); });

/* ================= Trophäen ================= */
function trophyCheck(id, ctx) {
  const run = ctx.run || {}, all = (fn) => STAGES.every(fn);
  const stageDone = (st) => STAGES[st].matches.every((m) => starsOf(m.id) > 0);
  switch (id) {
    case 'streak10': return stats.best >= 10;
    case 'streak25': return stats.best >= 25;
    case 'streak50': return stats.best >= 50;
    case 'rec100': return stats.best >= 100;
    case 'head10': return (run.heads || 0) >= 10;
    case 'trick1': return S.cnt.tricks >= 1;
    case 'tricks25': return S.cnt.tricks >= 25;
    case 'tricks100': return S.cnt.tricks >= 100;
    case 'md1': return STAGES.some((s) => s.matches.some((m) => starsOf(m.id) > 0));
    case 'clean5': return S.cnt.clean >= 5;
    case 'three10': return STAGES.reduce((a, s) => a + s.matches.filter((m) => starsOf(m.id) === 3).length, 0) >= 10;
    case 'stars50': return totalStars() >= 50;
    case 'stars100': return totalStars() >= 100;
    case 'stars_all': return totalStars() >= STAGES.length * MAX_STAGE_STARS;
    case 'stage0': case 'stage1': case 'stage2': case 'stage3': case 'stage4': return stageDone(+id.slice(5));
    case 'final': return starsOf(STAGES[STAGES.length - 1].matches[7].id) > 0;
    case 'venues': return S.cnt.venues.length >= STAGES.length;
    case 'hl1': return HIGHLIGHTS.some((h) => starsOf(h.id) > 0);
    case 'hl_all': return HIGHLIGHTS.every((h) => starsOf(h.id) > 0);
    case 'hl3': return HIGHLIGHTS.some((h) => starsOf(h.id) === 3);
    case 'liga_up': return S.liga.ups > 0;
    case 'liga_champ': return S.liga.champ > 0;
    case 'pokal1': return S.pokal.siege >= 1;
    case 'pokal3': return S.pokal.siege >= 3;
    case 'woche3': return S.woche.n >= 3;
    case 'woche10': return S.woche.n >= 10;
    case 'woche25': return S.woche.n >= 25;
    case 'duell1': return S.duell.w > 0;
    case 'jong30': return S.jong.best >= 30;
    case 'jongtask': return S.jong.tasks >= 10;
    case 'games': return S.cnt.games.length >= GAMES.length;
    case 'daily1': return S.daily.count >= 1;
    case 'daily7': return S.daily.count >= 7;
    case 'daily30': return S.daily.count >= 30;
    case 'buy1': return S.owned.some((i) => ITEM[i].price > 0);
    case 'items10': return S.owned.length >= 10;
    case 'items25': return S.owned.length >= 25;
    case 'coins1k': return S.earned >= 1000;
    case 'coins10k': return S.earned >= 10000;
    case 'train1': return S.train.count >= 1;
    case 'train7': return S.train.best >= 7;
    case 'train30': return S.train.count >= 30;
    case 'skill5': return SKILL_IDS.every((k) => S.skills[k].lvl >= 4);
    case 'skill10': return SKILL_IDS.some((k) => S.skills[k].lvl >= 9);
  }
  return false;
}
/* Prüft alle Trophäen, schaltet neue frei (mit Belohnung) und gibt sie zurück */
function checkTrophies(ctx) {
  const fresh = [];
  for (const tr of TROPHIES) {
    if (S.trophies[tr.id] || !trophyCheck(tr.id, ctx || {})) continue;
    S.trophies[tr.id] = todayStr(); fresh.push(tr);
    if (tr.reward && !S.owned.includes(tr.reward)) S.owned.push(tr.reward);
  }
  if (fresh.length) {
    persist();
    const tr = fresh[0];
    setTimeout(() => toast(_t('Trophäe: {name}', { name: _t(tr.name) }) + (fresh.length > 1 ? ` (+${fresh.length - 1})` : ''), 'good'), 600);
  }
  return fresh;
}
function openTrophies() {
  const groups = [...new Set(TROPHIES.map((x) => x.g))];
  const got = TROPHIES.filter((x) => S.trophies[x.id]).length;
  $('#tro-count').textContent = _t('{a} von {b} Trophäen', { a: got, b: TROPHIES.length });
  $('#tro-list').innerHTML = groups.map((g) => `<h3>${esc(_t(g))}</h3><ul>${TROPHIES.filter((x) => x.g === g).map((x) => {
    const on = !!S.trophies[x.id], rw = x.reward ? ITEM[x.reward] : null;
    return `<li class="${on ? 'on' : ''}"><span class="cup" aria-hidden="true">${on ? '🏆' : '○'}</span><span class="tt"><b>${esc(_t(x.name))}</b><small>${esc(_t(x.desc))}${rw ? ` · ${esc(_t('Belohnung'))}: ${esc(_t(rw.name))}` : ''}</small></span><span class="st">${on ? esc(_t('Geschafft')) : ''}</span></li>`;
  }).join('')}</ul>`).join('');
  $('#trophies').hidden = false; $('#tro-close').focus({ preventScroll: true });
}
$('#btn-trophies').addEventListener('click', openTrophies);
$('#tro-close').addEventListener('click', () => { $('#trophies').hidden = true; });

/* ================= Elternfrage =================
   Vor jedem Kauf und vor dem Elternbereich: eine Rechenaufgabe, die kleine
   Kinder noch nicht lösen (wie in vielen Kinder-Apps üblich). */
let gateDone = null, gateAns = 0;
function parentGate(onOk) {
  const a = 6 + Math.floor(Math.random() * 7), b = 4 + Math.floor(Math.random() * 6);
  gateAns = a * b; gateDone = onOk;
  $('#gate-q').textContent = _t('Was ist {a} × {b}?', { a, b });
  $('#gate-in').value = ''; $('#gate-msg').textContent = '';
  $('#gate').hidden = false; $('#gate-in').focus({ preventScroll: true });
}
function gateCheck() {
  const v = parseInt($('#gate-in').value, 10);
  if (v === gateAns) { $('#gate').hidden = true; const f = gateDone; gateDone = null; if (f) f(); }
  else { $('#gate-msg').textContent = _t('Das stimmt leider nicht.'); $('#gate-in').value = ''; }
}
$('#gate-ok').addEventListener('click', gateCheck);
$('#gate-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') gateCheck(); });
$('#gate-no').addEventListener('click', () => { $('#gate').hidden = true; gateDone = null; });

/* ================= Vollversion ================= */
const PREIS = '0,99 €'; // nur im Browser-Prototyp, in der App kommt der Preis aus dem Store
function renderPaywall() {
  const full = isFull(), app = inApp(), canAct = app && iap.ready && !iap.busy;
  $('#pw-state').hidden = !S.full; 
  $('#pw-buy').hidden = S.full || S.settings.noBuy; $('#pw-restore').hidden = S.full || S.settings.noBuy;
  $('#pw-buy').disabled = !canAct; $('#pw-restore').disabled = !canAct;
  $('#pw-buy').textContent = !app ? _t('Kaufen für {p}', { p: PREIS }) : iap.price ? _t('Kaufen für {p}', { p: iap.price }) : _t('Preis wird geladen …');
  $('#pw-msg').textContent = iap.error || (iap.pending && !S.full ? _t('Der Kauf wartet noch auf eine Freigabe, zum Beispiel durch deine Eltern. Danach öffnet sich die Vollversion von selbst.') : S.settings.noBuy && !S.full ? _t('Käufe sind im Elternbereich ausgeschaltet.') : !app && !S.full ? (full ? _t('Browser-Prototyp: Die Vollversion ist zum Testen eingeschaltet (Einstellungen).') : _t('Kaufen geht nur in der App.')) : '');
}
function openPaywall() { $('#pw-probe').hidden = !probeOpen() || S.probed; iap.error = ''; iap.busy = false; iap.onChange = renderPaywall; renderPaywall(); $('#paywall').hidden = false; $('#pw-close').focus({ preventScroll: true }); }
function closePaywall() { $('#paywall').hidden = true; iap.onChange = null; if (!ui.start.hidden) renderStart(); }
$('#pw-close').addEventListener('click', closePaywall);
$('#pw-buy').addEventListener('click', () => parentGate(buyFull));
$('#pw-restore').addEventListener('click', restoreFull);
$('#pw-probe').addEventListener('click', () => { closePaywall(); mitHinweis(playProbe); });

/* ================= Kopftraining und Kopf-Profil =================
   Sechs Fähigkeiten, je eine Stufe von 0 bis SKILL_MAX. Im Kopftraining passt
   sich die Schwierigkeit jeder Übung der Stufe an (geschafft: rauf, nicht
   geschafft: runter). Spieltage zählen auch, aber vorsichtiger, weil dort die
   Schwierigkeit fest ist. Der Verlauf speichert pro Tag einen Stand. */
const TRAIN_COINS = 30, TRAIN_ROUNDS = 6;
const daysTxt = n => n === 1 ? _t('1 Tag') : _t('{n} Tage', { n });
const skillName = (k) => _t((SKILLS.find((s) => s[0] === k) || ['', k])[1]);
const skillStufe = (k) => Math.floor(S.skills[k].lvl) + 1;
const gamesOfSkill = (k) => GAMES.map((g, i) => i).filter((i) => GAMES[i].skill === k);
function dayDiff(a, b) { return Math.round((Date.parse(b + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / 86400000); }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/* Schwächste Fähigkeiten zuerst (bei Gleichstand die seltener geübte) */
function skillsByNeed() { return SKILL_IDS.slice().sort((a, b) => S.skills[a].lvl - S.skills[b].lvl || S.skills[a].n - S.skills[b].n); }
function trainPlan() {
  const need = skillsByNeed(), games = [];
  const take = (k, n) => { for (const i of shuffle(gamesOfSkill(k).filter((x) => !games.includes(x))).slice(0, n)) games.push(i); };
  take(need[0], 2); take(need[1], 2);
  for (const k of shuffle(need.slice(2))) { if (games.length >= TRAIN_ROUNDS) break; take(k, 1); }
  // nicht zweimal dieselbe Fähigkeit direkt hintereinander, wenn es sich vermeiden lässt
  let best = games.slice(), bestBad = 99;
  for (let i = 0; i < 30; i++) { const c = shuffle(games.slice()); const bad = c.filter((g, j) => j && GAMES[g].skill === GAMES[c[j - 1]].skill).length; if (bad < bestBad) { best = c; bestBad = bad; } if (!bad) break; }
  const st = stageUnlocked(S.uiStage) && !['rain', 'leaves'].includes(STAGES[S.uiStage].fx) ? S.uiStage : 0;
  return { id: null, training: true, st, m: -1, title: _t('Kopftraining'), hint: '', games: best, rounds: best.length, lvl: 0, quote: 0, pokal: false, focus: need.slice(0, 2) };
}
const PRACTICE_ROUNDS = 3, KICK_GAME = 16, TIER_LVL = [2, 7, 12];
function practicePlan(gi, tier) {
  const st = stageUnlocked(S.uiStage) && !['rain', 'leaves'].includes(STAGES[S.uiStage].fx) ? S.uiStage : 0;
  return { id: null, training: true, practice: true, st, m: -1, title: _t('Üben'), hint: '', games: Array(PRACTICE_ROUNDS).fill(gi), rounds: PRACTICE_ROUNDS, lvl: 0, quote: 0, pokal: false, lvlFix: tier == null ? null : TIER_LVL[tier] };
}
/* Tagesstand im Verlauf anlegen oder aktualisieren */
function histToday() {
  const d = todayStr(); let e = S.hist[S.hist.length - 1];
  if (!e || e.d !== d) { e = { d, s: [], rt: 0, rtn: 0, pt: 0 }; S.hist.push(e); if (S.hist.length > 120) S.hist.splice(0, S.hist.length - 120); }
  e.s = SKILL_IDS.map((k) => S.skills[k].lvl);
  return e;
}
/* Ergebnis eines Mini-Spiels: Stufe der Fähigkeit anpassen. Gibt die Änderung zurück. */
function skillResult(gi, lvlPlayed, ok, errs, q, training) {
  const k = GAMES[gi].skill, s = S.skills[k], before = s.lvl;
  s.n++;
  if (training) s.lvl += ok ? (errs ? 0.3 : q >= 0.6 ? 0.8 : 0.55) : -0.6;
  else if (ok && lvlPlayed >= s.lvl - 1) s.lvl += errs ? 0.15 : 0.35;
  else if (!ok && lvlPlayed <= s.lvl) s.lvl -= 0.2;
  s.lvl = clamp(Math.round(s.lvl * 100) / 100, 0, SKILL_MAX);
  const was = Math.max(before, s.top || 0); s.top = Math.max(was, s.lvl);
  if (Math.floor(was) + 1 < MOVE_LEVEL && Math.floor(s.top) + 1 >= MOVE_LEVEL) toast(_t('Neuer Spielzug im Match: {m}', { m: _t(MOVES[k][0]) }), 'good');
  histToday();
  return { k, before, after: s.lvl };
}
function addReactionTimes(list) {
  if (!list.length) return;
  const e = histToday(), sum = list.reduce((a, b) => a + b, 0);
  e.rt = Math.round((e.rt * e.rtn + sum) / (e.rtn + list.length)); e.rtn += list.length;
}
/* Kopftraining fertig: Serie, Münzen (einmal am Tag) */
function finishTraining() {
  const d = todayStr(), first = S.train.date !== d;
  if (first) {
    const gap = S.train.date ? dayDiff(S.train.date, d) : 99;
    if (gap === 2 && restFree(d)) S.train.rest = d; // ein freier Ruhetag je Woche rettet die Serie
    S.train.streak = gap === 1 || S.train.rest === d ? S.train.streak + 1 : 1;
    S.train.best = Math.max(S.train.best, S.train.streak); S.train.date = d;
  }
  S.train.count++;
  return first;
}
/* Wochenrückblick: Stand von vor 7 Tagen (oder dem ältesten Tag danach) gegen heute */
function weekReview(src) {
  src = src || S;
  const d = todayStr(), H = src.hist;
  if (!H.length) return { lines: [], ready: false };
  let old = null; for (const e of H) if (dayDiff(e.d, d) >= 7) old = e;
  const ready = !!old; if (!old) old = H[0];
  const lines = [];
  SKILL_IDS.forEach((k, i) => { const diff = Math.floor(src.skills[k].lvl) - Math.floor(old.s[i]); if (diff > 0) lines.push(diff === 1 ? _t('{s}: 1 Stufe höher', { s: skillName(k) }) : _t('{s}: {n} Stufen höher', { s: skillName(k), n: diff })); });
  const avg = (arr) => { const n = arr.reduce((a, e) => a + e.rtn, 0); return n ? arr.reduce((a, e) => a + e.rt * e.rtn, 0) / n : 0; };
  const now = avg(H.filter((e) => dayDiff(e.d, d) < 7)), before = avg(H.filter((e) => dayDiff(e.d, d) >= 7 && dayDiff(e.d, d) < 14));
  if (now && before) {
    const p = Math.round((1 - now / before) * 100);
    lines.push(p > 0 ? _t('Reaktion beim Schiri-Pfiff: {p} % schneller als letzte Woche ({a} ms statt {b} ms)', { p, a: Math.round(now), b: Math.round(before) })
      : _t('Reaktion beim Schiri-Pfiff: {a} ms (letzte Woche {b} ms)', { a: Math.round(now), b: Math.round(before) }));
  } else if (now) lines.push(_t('Reaktion beim Schiri-Pfiff: im Schnitt {a} ms', { a: Math.round(now) }));
  return { lines, ready };
}
/* Ruhetag: höchstens einer in sieben Tagen, dann läuft die Trainingsserie trotzdem weiter */
const restFree = (d) => !S.train.rest || dayDiff(S.train.rest, d) >= 7;
function liveStreak() { const d = todayStr(), gap = S.train.date ? dayDiff(S.train.date, d) : 99; return gap <= 1 || (gap === 2 && restFree(d)) ? S.train.streak : 0; }
function renderTrainCard() {
  const box = $('#train-card'); if (!box) return;
  const done = S.train.date === todayStr(), need = skillsByNeed();
  $('#train-sub').textContent = _t('{n} Übungen · etwa 3 Minuten · {c} Münzen', { n: TRAIN_ROUNDS, c: TRAIN_COINS });
  $('#train-focus').textContent = _t('Heute im Fokus: {a} und {b}', { a: skillName(need[0]), b: skillName(need[1]) });
  const st = liveStreak();
  $('#train-state').textContent = done ? _t('Heute geschafft. Serie: {d} in Folge.', { d: daysTxt(st) }) : st ? _t('Serie: {d} in Folge. Trainiere heute, damit sie weiterläuft.', { d: daysTxt(st) }) : _t('Starte deine Serie: jeden Tag ein kurzes Training.');
  $('#btn-train').textContent = done ? _t('Nochmal') : _t('Los');
  box.classList.toggle('done', done);
  $('#train-radar').innerHTML = radarSvg(64, false);
}
$('#btn-train').addEventListener('click', () => startRun({ mode: 'training' }));
$('#btn-profile').addEventListener('click', openProfile);
$('#train-radar').addEventListener('click', openProfile);

/* Netzdiagramm: aktuelle Stufen (gefüllt), auf Wunsch der Stand von vor einer Woche (Linie) */
function radarSvg(size, full, old) {
  const n = SKILL_IDS.length, c = size / 2, R = size / 2 - (full ? 50 : 4);
  const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n, r = R * (0.08 + 0.92 * v / SKILL_MAX); return [c + Math.cos(a) * r, c + Math.sin(a) * r]; };
  const ring = (f) => SKILL_IDS.map((k, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return `${(c + Math.cos(a) * R * f).toFixed(1)},${(c + Math.sin(a) * R * f).toFixed(1)}`; }).join(' ');
  const poly = (vals) => vals.map((v, i) => pt(i, v).map((x) => x.toFixed(1)).join(',')).join(' ');
  let s = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">`;
  for (const f of [1, 0.66, 0.33]) s += `<polygon points="${ring(f)}" fill="none" stroke="rgba(244,241,230,0.16)" stroke-width="1"/>`;
  if (old) s += `<polygon points="${poly(old)}" fill="none" stroke="rgba(244,241,230,0.55)" stroke-width="1.5" stroke-dasharray="4 3"/>`;
  s += `<polygon points="${poly(SKILL_IDS.map((k) => S.skills[k].lvl))}" fill="rgba(255,210,63,0.35)" stroke="#ffd23f" stroke-width="2" stroke-linejoin="round"/>`;
  if (full) SKILL_IDS.forEach((k, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n, x = c + Math.cos(a) * (R + 26), y = c + Math.sin(a) * (R + 14); s += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="11" font-weight="700" fill="#c9cde0">${esc(skillName(k))}</text>`; });
  return s + '</svg>';
}
function sparkSvg(vals) {
  if (vals.length < 2) return '';
  const w = 90, h = 24, mx = Math.max(1, ...vals), mn = Math.min(...vals), span = Math.max(1, mx - mn);
  const p = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${(h - 2 - (v - mn) / span * (h - 4)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${p}" fill="none" stroke="#ffd23f" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
function openProfile() {
  const wr = weekReview(), H = S.hist, d = todayStr();
  let old = null; for (const e of H) if (dayDiff(e.d, d) >= 7) old = e;
  $('#prof-radar').innerHTML = radarSvg(300, true, old ? old.s : null);
  $('#prof-legend').hidden = !old;
  const last = H.filter((e) => dayDiff(e.d, d) < 14);
  $('#prof-list').innerHTML = SKILL_IDS.map((k, i) => {
    const s = S.skills[k], frac = (s.lvl - Math.floor(s.lvl)) * 100;
    return `<li><div class="pl-top"><b>${esc(skillName(k))}</b><span class="pl-lvl">${esc(_t('Stufe {n}', { n: skillStufe(k) }))}</span></div>`
      + `<div class="pl-bar" role="img" aria-label="${esc(_t('Fortschritt zur nächsten Stufe: {p} %', { p: Math.round(frac) }))}"><i style="width:${Math.round(frac)}%"></i></div>`
      + `<div class="pl-move pl-perk${perkPct(S.skills, k) ? ' on' : ''}"><b>${esc(perkTxt(k, perkPct(S.skills, k)))}</b> ${esc(_t((!S.settings.stick && PERKS[k][3]) || PERKS[k][2]))}</div>`
      + `<div class="pl-move${topLvl(s) + 1 >= MOVE_LEVEL ? ' on' : ''}"><b>${esc(_t(MOVES[k][0]))}</b> ${esc(topLvl(s) + 1 >= MOVE_LEVEL ? _t(MOVES[k][1]) : _t('Spielzug im Match ab Stufe {n}', { n: MOVE_LEVEL }))}</div>`
      + `<div class="pl-bot"><small>${esc(_t('Verlauf der letzten zwei Wochen'))}</small>${sparkSvg(last.map((e) => e.s[i]))}</div>`
      + `<div class="pl-games">${gamesOfSkill(k).map((g) => g === KICK_GAME
        ? `<span class="tiers">${esc(_t(GAMES[g].name))}${KICK_TIERS.map((tt, ti) => `<button type="button" data-g="${g}" data-tier="${ti}" aria-label="${esc(_t('{g} üben, Gegner: {t}', { g: _t(GAMES[g].name), t: _t(tt.name) }))}">${esc(_t(tt.name))}</button>`).join('')}</span>`
        : `<button type="button" data-g="${g}" aria-label="${esc(_t('{g} üben', { g: _t(GAMES[g].name) }))}">${esc(_t(GAMES[g].name))}</button>`).join('')}</div></li>`;
  }).join('');
  $('#prof-week').innerHTML = wr.lines.length ? wr.lines.map((l) => `<li>${esc(l)}</li>`).join('') : `<li>${esc(wr.ready ? _t('Diese Woche keine neue Stufe. Mit dem Kopftraining geht es schneller voran.') : _t('Nach einer Woche siehst du hier, was sich verbessert hat.'))}</li>`;
  const st = liveStreak();
  $('#prof-stats').textContent = _t('Trainings: {a} · Serie: {b} · Beste Serie: {c}', { a: S.train.count, b: daysTxt(st), c: daysTxt(S.train.best) });
  $('#profile').hidden = false; $('#prof-close').focus({ preventScroll: true });
}
$('#prof-close').addEventListener('click', () => { $('#profile').hidden = true; });
/* Üben: ein Mini-Spiel direkt aus dem Kopf-Profil, drei Durchgänge, ohne Serie und Münzbonus */
$('#prof-list').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-g]'); if (!b) return;
  $('#profile').hidden = true;
  startRun({ mode: 'training', practice: +b.dataset.g, tier: b.dataset.tier != null ? +b.dataset.tier : null });
});
$('#prof-train').addEventListener('click', () => { $('#profile').hidden = true; startRun({ mode: 'training' }); });

/* ================= Sammelalbum =================
   Sticker für Erlebnisse: jedes Mini-Spiel einmal geschafft, jeder Pokal,
   die Spieltag-Ereignisse und Stufe 5 in jeder Fähigkeit. Nur erspielt. */
const SKILL_ICON = { reaktion: '⚡', augehand: '🎯', timing: '⏱️', gedaechtnis: '🧠', konzentration: '👁️', denken: '🧩' };
const STICKERS = [
  ...GAMES.map((g, i) => ({ id: 'g' + i, g: 'Mini-Spiele', icon: SKILL_ICON[g.skill], name: g.name, desc: 'Einmal geschafft', col: '#2f6d4a' })),
  ...STAGES.map((s, i) => ({ id: 'p' + i, g: 'Pokale', icon: '🏆', name: s.short, desc: 'Pokalspiel gewonnen', col: '#8a6a12' })),
  { id: 'e_derby', g: 'Spieltage', icon: '🔥', name: 'Derbysieger', desc: 'Ein Derby gewonnen', col: '#8a2a2f' },
  { id: 'e_rain', g: 'Spieltage', icon: '🌧️', name: 'Regenkämpfer', desc: 'Ein Regenspiel gewonnen', col: '#2a4a8a' },
  { id: 'e_stop', g: 'Spieltage', icon: '⏱️', name: 'Nachspielzeit-Held', desc: 'In der Nachspielzeit oder im Elfmeterschießen gewonnen', col: '#5a2a8a' },
  ...SKILLS.map(([k, n]) => ({ id: 'k_' + k, g: 'Kopf-Profil', icon: SKILL_ICON[k], name: n, desc: 'Stufe 5 erreicht', col: '#1f3a6d' }))
];
const STICKER = Object.fromEntries(STICKERS.map((s) => [s.id, s]));
function openAlbum() {
  const groups = [...new Set(STICKERS.map((s) => s.g))], got = STICKERS.filter((s) => S.album[s.id]).length;
  $('#alb-count').textContent = _t('{a} von {b} Stickern', { a: got, b: STICKERS.length });
  $('#alb-list').innerHTML = groups.map((g) => `<h3>${esc(_t(g))}</h3><div class="alb-grid">${STICKERS.filter((s) => s.g === g).map((s) => {
    const on = !!S.album[s.id];
    return `<div class="sticker${on ? ' on' : ''}" style="--c:${s.col}" role="img" aria-label="${esc(_t(s.name))}: ${esc(on ? _t('gesammelt') : _t(s.desc))}"><span class="ic" aria-hidden="true">${on ? s.icon : '?'}</span><b>${esc(_t(s.name))}</b><small>${esc(on ? _t(s.desc) : _t('Noch offen'))}</small></div>`;
  }).join('')}</div>`).join('');
  $('#album').hidden = false; $('#alb-close').focus({ preventScroll: true });
}
$('#btn-album').addEventListener('click', openAlbum);
$('#alb-close').addEventListener('click', () => { $('#album').hidden = true; });

/* ================= Trainer-Sprüche =================
   Kurzer Satz nach jedem Lauf, passend zum Ergebnis. Ohne Versprechen. */
const COACH_LINES = {
  won3: ['Drei Sterne! So spielt ein Profi.', 'Perfekter Spieltag. Ich bin sprachlos.', 'Das kommt in die Zusammenfassung!'],
  won: ['Gewonnen! Den nächsten Stern holen wir auch noch.', 'Sieg ist Sieg. Stark gekämpft!', 'Gut gemacht. Mit ruhiger Hand klappt es noch genauer.'],
  close: ['So knapp! Nur ein Mini-Spiel hat gefehlt.', 'Fast geschafft. Gleich nochmal, du hast es drauf.'],
  early: ['Kopf hoch! Jeder Profi hat mal klein angefangen.', 'Ruhig bleiben, genau hinschauen. Du schaffst das.', 'Schau dir das Beispiel noch einmal an, dann klappt es.'],
  record: ['Neuer Rekord! Das schreibe ich an die Taktiktafel.', 'Rekord! Die Zuschauer stehen auf.'],
  free: ['Schöne Serie. Wie weit kommst du noch?', 'Saubere Ballkontakte. Weiter so!'],
  train: ['Gut trainiert. Morgen geht es weiter.', 'Starke Einheit! Deine Serie wächst.'],
  practice: ['Üben lohnt sich. Noch eine Runde?', 'Mit jeder Runde wird es leichter.'],
  hlwon: ['Highlight! Das Publikum tobt.', 'Was für ein Auftritt!'],
  hllost: ['Highlights sind schwer. Nochmal versuchen!'],
  daily: ['Tages-Challenge geschafft. Bis morgen!']
};
function coachLine(res) {
  const pick = (k) => { const a = COACH_LINES[k]; return a[Math.floor(Math.random() * a.length)]; };
  let k;
  if (G.mode === 'training') k = G.match.practice ? 'practice' : 'train';
  else if (G.mode === 'highlight') k = res.won ? 'hlwon' : 'hllost';
  else if (G.daily && res.won) k = 'daily';
  else if (G.mode === 'match') k = res.won ? (res.stars === 3 ? 'won3' : 'won') : G.round + 1 >= G.match.rounds ? 'close' : 'early';
  else k = res.record ? 'record' : G.streak >= 5 ? 'free' : 'early';
  return _t('Trainer: „{s}“', { s: _t(pick(k)) });
}
