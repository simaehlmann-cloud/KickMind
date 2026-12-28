/* KickMind – Spielstand: ein Schlüssel mit Versionsnummer, Übernahme alter
   Prototyp-Schlüssel, Prüfung aller Werte beim Laden, Sicherungs-Code. */
'use strict';

const SAVE_KEY = 'kickmind.save';
const SAVE_V = 1;
const HAIR_IDS = HAIRSTYLES.map((h) => h[0]);
const CAREER_IDS = new Set([...STAGES.flatMap((s) => s.matches.map((m) => m.id)), ...HIGHLIGHTS.map((h) => h.id)]);
const GAME_COUNT = 23;
const SKILL_IDS = SKILLS.map((k) => k[0]);
const TROPHY_IDS = new Set(TROPHIES.map((x) => x.id));
const toInt = (v, a, b, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? clamp(n, a, b) : d; };

function defaultSave() {
  return {
    v: SAVE_V,
    player: { name: 'Kicker', number: 10, jersey: 0, shorts: 1, skin: 1, hair: 0, gender: 'm', hairStyle: 'kurz', look: '3d' },
    stats: { best: 0, games: 0, hits: 0, tries: 0 },
    coins: 0, earned: 0,
    owned: SHOP.filter((i) => i.price === 0 && !i.trophy).map((i) => i.id),
    equip: Object.assign({}, DEFAULT_EQUIP),
    career: {},
    liga: { div: 0, seed: 1, res: [], ups: 0, champ: 0 },  // Liga: Klasse, Startwert der Saison, eigene Ergebnisse
    pokal: { seed: 1, res: [], frei: false, siege: 0 },    // Pokal: Startwert, eigene Ergebnisse [Tore, Gegentore, gewonnen], alle Runden offen, Pokalsiege
    woche: { id: '', z: [], c: {}, ok: [0, 0, 0], n: 0 },  // Wochenziele: Montag der Woche, Ziele, Zähler, geschafft, Summe aller Wochen
    duell: { n: 0, w: 0, id: 0, fr: [], open: [], done: [] }, jong: { best: 0, tasks: 0 }, freund: { st: 0, lv: 0, ort: 0, n: 0, w: 0 },
    settings: { sound: true, music: true, fx: true, info: true, stick: true, wechsel: true, lang: 'auto', webFull: true, noBuy: false, twoHand: false, pauseMin: 20 },
    tutorialDone: false,
    practiced: false,                             // Übungsmatch gespielt oder abgelehnt
    probed: false,                                // Gratis-Probespiel im Stadion gespielt
    created: false,                               // Spieler beim ersten Start gestaltet
    uiStage: 0,
    full: false,                                  // Vollversion gekauft (nur über den Store)
    daily: { date: '', count: 0 },                // Tages-Challenge: letzter geschaffter Tag, Anzahl
    trophies: {},                                 // id -> Tag der Freischaltung
    album: {},                                    // Sammelalbum: Sticker-id -> Tag
    cnt: { tricks: 0, clean: 0, games: [], venues: [] },
    skills: Object.fromEntries(SKILL_IDS.map((k) => [k, { lvl: 0, top: 0, n: 0 }])),  // Kopf-Profil: Stufe je Fähigkeit (0 bis SKILL_MAX)
    hist: [],                                     // Verlauf: { d: Tag, s: [Stufen in SKILLS-Reihenfolge], rt: Reaktionszeit ms, rtn: Anzahl, pt: Spielzeit s }
    train: { date: '', streak: 0, best: 0, count: 0 }  // Kopftraining: letzter Tag, Serie in Tagen, beste Serie, Anzahl
  };
}

const cleanName = (t) => String(t == null ? '' : t).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12);
/* Nimmt beliebige Daten (alt, neu, kaputt, aus einem Code) und gibt einen gültigen Stand zurück */
function sanitize(raw) {
  const d = defaultSave();
  if (!raw || typeof raw !== 'object') return d;
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const rp = obj(raw.player), p = d.player;
  p.name = cleanName(rp.name == null ? p.name : rp.name) || 'Kicker';
  p.number = toInt(rp.number, 1, 99, 10);
  for (const k of Object.keys(LOOKS)) p[k] = toInt(rp[k], 0, LOOKS[k].colors.length - 1, p[k]);
  p.gender = rp.gender === 'f' ? 'f' : 'm';
  p.hairStyle = HAIR_IDS.includes(rp.hairStyle) ? rp.hairStyle : (p.gender === 'f' ? 'zopf' : 'kurz');
  p.look = rp.look === 'sil' ? 'sil' : '3d';
  const rs = obj(raw.stats);
  for (const k of Object.keys(d.stats)) d.stats[k] = toInt(rs[k], 0, 1e9, 0);
  d.stats.hits = Math.min(d.stats.hits, d.stats.tries || d.stats.hits);
  d.coins = toInt(raw.coins, 0, 9999999, 0);
  d.earned = Math.max(d.coins, toInt(raw.earned, 0, 99999999, 0));
  const ra = obj(raw.album);
  for (const id of Object.keys(ra).slice(0, 200)) if (/^[a-z0-9_]{1,16}$/.test(id) && typeof ra[id] === 'string') d.album[id] = ra[id].slice(0, 10);
  const rt = obj(raw.trophies);
  for (const id of Object.keys(rt)) if (TROPHY_IDS.has(id)) d.trophies[id] = String(rt[id]).slice(0, 10);
  if (Array.isArray(raw.owned)) for (const id of raw.owned) if (ITEM[id] && !d.owned.includes(id) && (!ITEM[id].trophy || d.trophies[ITEM[id].trophy])) d.owned.push(id);
  for (const it of SHOP) if (it.trophy && d.trophies[it.trophy] && !d.owned.includes(it.id)) d.owned.push(it.id);
  const re = obj(raw.equip);
  for (const slot of Object.keys(DEFAULT_EQUIP)) {
    const id = re[slot];
    if (ITEM[id] && ITEM[id].cat === slot && d.owned.includes(id)) d.equip[slot] = id;
  }
  const rc = obj(raw.career);
  for (const id of Object.keys(rc)) if (CAREER_IDS.has(id)) { const n = toInt(rc[id], 0, 3, 0); if (n) d.career[id] = n; }
  const rs2 = obj(raw.settings);
  d.settings.sound = rs2.sound !== false; d.settings.music = rs2.music !== false; d.settings.fx = rs2.fx !== false; d.settings.info = rs2.info !== false; d.settings.stick = rs2.stick !== false; d.settings.wechsel = rs2.wechsel !== false;
  d.settings.lang = ['de', 'en'].includes(rs2.lang) ? rs2.lang : 'auto';
  d.settings.webFull = rs2.webFull !== false;
  d.settings.noBuy = rs2.noBuy === true;
  d.settings.twoHand = rs2.twoHand === true;
  d.settings.pauseMin = [0, 15, 20, 30, 45].includes(rs2.pauseMin) ? rs2.pauseMin : 20;
  d.full = raw.full === true;
  const rd = obj(raw.daily);
  d.daily.date = /^\d{4}-\d{2}-\d{2}$/.test(rd.date) ? rd.date : '';
  d.daily.count = toInt(rd.count, 0, 99999, 0);
  const rcn = obj(raw.cnt);
  d.cnt.tricks = toInt(rcn.tricks, 0, 1e9, 0); d.cnt.clean = toInt(rcn.clean, 0, 1e9, 0);
  d.cnt.games = Array.isArray(rcn.games) ? [...new Set(rcn.games.map((x) => toInt(x, 0, 99, -1)).filter((x) => x >= 0 && x < GAME_COUNT))] : [];
  d.cnt.venues = Array.isArray(rcn.venues) ? [...new Set(rcn.venues.map((x) => toInt(x, 0, 99, -1)).filter((x) => x >= 0 && x < STAGES.length))] : [];
  const num = (v, a, b, def) => { const n = parseFloat(v); return Number.isFinite(n) ? clamp(n, a, b) : def; };
  const rsk = obj(raw.skills);
  for (const k of SKILL_IDS) { const o = obj(rsk[k]); const lvl = Math.round(num(o.lvl, 0, SKILL_MAX, 0) * 100) / 100; d.skills[k] = { lvl, top: Math.max(lvl, Math.round(num(o.top, 0, SKILL_MAX, 0) * 100) / 100), n: toInt(o.n, 0, 1e9, 0) }; }
  const isDay = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
  if (Array.isArray(raw.hist)) {
    const seen = new Set();
    for (const e of raw.hist.slice(-120)) {
      const o = obj(e); if (!isDay(o.d) || seen.has(o.d) || !Array.isArray(o.s)) continue; seen.add(o.d);
      d.hist.push({ d: o.d, s: SKILL_IDS.map((k, i) => Math.round(num(o.s[i], 0, SKILL_MAX, 0) * 100) / 100), rt: Math.round(num(o.rt, 0, 5000, 0)), rtn: toInt(o.rtn, 0, 1e6, 0), pt: Math.round(num(o.pt, 0, 86400, 0)) });
    }
    d.hist.sort((a, b) => (a.d < b.d ? -1 : 1));
  }
  const rtr = obj(raw.train);
  d.train = { date: isDay(rtr.date) ? rtr.date : '', streak: toInt(rtr.streak, 0, 1e5, 0), best: toInt(rtr.best, 0, 1e5, 0), count: toInt(rtr.count, 0, 1e6, 0) };
  d.train.rest = isDay(rtr.rest) ? rtr.rest : '';
  const rl = obj(raw.liga), rdu = obj(raw.duell), rj = obj(raw.jong);
  d.liga = { div: toInt(rl.div, 0, 2, 0), seed: toInt(rl.seed, 1, 1e6, 1), res: Array.isArray(rl.res) ? rl.res.slice(0, 6).filter((x) => Array.isArray(x)).map((x) => [toInt(x[0], 0, 30, 0), toInt(x[1], 0, 30, 0)]) : [], ups: toInt(rl.ups, 0, 1e6, 0), champ: toInt(rl.champ, 0, 1e6, 0) };
  const rpo = obj(raw.pokal), rw = obj(raw.woche);
  d.pokal = { seed: toInt(rpo.seed, 1, 1e6, d.liga.seed), res: [], frei: rpo.frei === true, siege: toInt(rpo.siege, 0, 1e6, 0) };
  if (Array.isArray(rpo.res)) for (const x of rpo.res.slice(0, 3)) { if (!Array.isArray(x)) break; const f = toInt(x[0], 0, 30, 0), a = toInt(x[1], 0, 30, 0), w = f === a ? (x[2] ? 1 : 0) : f > a ? 1 : 0; d.pokal.res.push([f, a, w]); if (!w) break; }
  d.woche.n = toInt(rw.n, 0, 1e6, 0);
  if (isDay(rw.id) && Array.isArray(rw.z) && rw.z.length === 3 && rw.z.every((x, g) => WOCHEN_ZIELE.some((z) => z.id === x && z.g === g))) {
    d.woche.id = rw.id; d.woche.z = rw.z.slice(); const c = obj(rw.c), k3 = Array.isArray(rw.ok) ? rw.ok : [];
    for (const z of WOCHEN_ZIELE) if (c[z.key]) d.woche.c[z.key] = toInt(c[z.key], 0, 1e6, 0);
    d.woche.ok = [0, 1, 2].map((i) => (k3[i] ? 1 : 0));
  }
  const arr = (x, n) => (Array.isArray(x) ? x.slice(0, n).map(obj) : []), duel = (x) => ({ seed: toInt(x.seed, 0, 16383, 0), lvl: toInt(x.lvl, 0, 2, 0), bits: toInt(x.bits, 0, 31, 0) }), pid = (x) => toInt(x, 0, 65535, 0);
  d.duell = { n: toInt(rdu.n, 0, 1e6, 0), w: toInt(rdu.w, 0, 1e6, 0), id: pid(rdu.id), /* Duell gegen Freunde: eigene Kennung, Freunde mit Bilanz, eigene Herausforderungen, angenommene Duelle */
    fr: arr(rdu.fr, 20).map((x) => ({ id: pid(x.id), name: cleanName(x.name), col: toInt(x.col, 0, LOOKS.jersey.colors.length - 1, 0), no: toInt(x.no, 1, 99, 10), w: toInt(x.w, 0, 1e6, 0), d: toInt(x.d, 0, 1e6, 0), l: toInt(x.l, 0, 1e6, 0) })).filter((x) => x.id),
    open: arr(rdu.open, 8).map((x) => Object.assign(duel(x), { ids: Array.isArray(x.ids) ? x.ids.slice(0, 50).map(pid).filter(Boolean) : [] })).filter((x) => x.seed), done: arr(rdu.done, 30).map((x) => Object.assign(duel(x), { id: pid(x.id) })).filter((x) => x.seed && x.id) };
  const rfr = obj(raw.freund); d.freund = { st: toInt(rfr.st, 0, STAGES.length - 1, 0), lv: toInt(rfr.lv, 0, 2, 0), ort: toInt(rfr.ort, 0, ORTE.length - 1, 0), n: toInt(rfr.n, 0, 1e6, 0), w: toInt(rfr.w, 0, 1e6, 0) };
  d.jong = { best: toInt(rj.best, 0, 1e6, 0), tasks: toInt(rj.tasks, 0, 1e6, 0) };
  d.train.best = Math.max(d.train.best, d.train.streak);
  d.tutorialDone = raw.tutorialDone === true;
  d.probed = raw.probed === true;
  d.practiced = raw.practiced === true || d.stats.games > 0;
  /* Wer schon gespielt hat, muss den Spieler nicht neu gestalten */
  d.created = raw.created === true || d.tutorialDone || d.stats.games > 0;
  d.uiStage = toInt(raw.uiStage, 0, STAGES.length - 1, 0);
  return d;
}

/* Prototyp v1–v3 speicherte einzelne Schlüssel: einmalig übernehmen */
function migrateOld() {
  const j = (k) => { const t = LS.get('kickmind.' + k); if (t == null) return undefined; try { return JSON.parse(t); } catch (e) { return undefined; } };
  const player = j('player'), stats = j('stats'), sound = j('sound'), tut = j('tutorialDone');
  if (player === undefined && stats === undefined && sound === undefined && tut === undefined) return null;
  return { player, stats, settings: { sound: sound !== false }, tutorialDone: tut === true };
}

function loadSave() {
  const txt = LS.get(SAVE_KEY);
  let raw = null;
  if (txt) {
    try { raw = JSON.parse(txt); } catch (e) { LS.set(SAVE_KEY + '.kaputt', txt); raw = null; }
  }
  if (!raw) raw = migrateOld();
  return sanitize(raw);
}

/* ---------- Spieler auf diesem Gerät (bis zu 6 Profile) ----------
   Der aktive Spieler liegt immer unter SAVE_KEY, die anderen unter
   kickmind.p.<id>. Die Liste steht in kickmind.profiles. Vollversion und
   Einstellungen (Ton, Sprache, Elternbereich) gelten für das ganze Gerät. */
const PROF_KEY = 'kickmind.profiles', PROF_MAX = 6;
const profKey = (id) => 'kickmind.p.' + id;
function loadProfiles() {
  let raw = null; try { raw = JSON.parse(LS.get(PROF_KEY) || 'null'); } catch (e) { raw = null; }
  const o = raw && typeof raw === 'object' ? raw : {};
  const ids = Array.isArray(o.ids) ? [...new Set(o.ids.filter((x) => typeof x === 'string' && /^p\d{1,4}$/.test(x)))].slice(0, PROF_MAX) : [];
  let active = typeof o.active === 'string' && ids.includes(o.active) ? o.active : ids[0];
  if (!active) { active = 'p1'; ids.unshift('p1'); }
  return { active, ids, full: o.full === true };
}
let PROF = loadProfiles();
function saveProfiles() { LS.set(PROF_KEY, JSON.stringify(PROF)); if (typeof safe !== 'undefined') safe.touch(); }

/* Lag beim Start schon ein Spielstand da? Wenn nicht, sucht safe.js nach der Sicherung.
   Ein unlesbarer Stand zählt wie keiner, sonst überschriebe der leere Neustart die gute Kopie. */
const HAD_SAVE = (() => { try { const o = JSON.parse(LS.get(SAVE_KEY) || 'null'); return !!o && typeof o === 'object' && !Array.isArray(o); } catch (e) { return false; } })();
let S = loadSave();
let player = S.player;
let stats = S.stats;
S.full = S.full || PROF.full;
function persist() {
  S.v = SAVE_V;
  if (S.full && !PROF.full) { PROF.full = true; saveProfiles(); }
  const ok = LS.set(SAVE_KEY, JSON.stringify(S));
  if (typeof safe !== 'undefined') safe.touch();
  return ok;
}
function applySave(ns) { S = ns; player = S.player; stats = S.stats; audio.musicOn = S.settings.music; audio.fxOn = S.settings.fx; audio.setOn(S.settings.sound); persist(); }
audio.on = S.settings.sound; audio.musicOn = S.settings.music; audio.fxOn = S.settings.fx;
persist(); saveProfiles();

/* Ein anderes Profil lesen, ohne es zu laden */
function profileData(id) {
  if (id === PROF.active) return S;
  let raw = null; try { raw = JSON.parse(LS.get(profKey(id)) || 'null'); } catch (e) { raw = null; }
  return sanitize(raw);
}
const shareSettings = (ns) => { ns.settings = Object.assign({}, S.settings); ns.full = ns.full || S.full || PROF.full; return ns; };
function switchProfile(id) {
  if (id === PROF.active || !PROF.ids.includes(id)) return false;
  persist();
  if (!LS.set(profKey(PROF.active), JSON.stringify(S))) return false;
  const ns = shareSettings(profileData(id));
  /* erst den neuen Stand schreiben, dann umschalten: bricht etwas ab, geht nichts verloren */
  applySave(ns);
  PROF.active = id; saveProfiles();
  LS.del(profKey(id));
  return true;
}
function addProfile() {
  if (PROF.ids.length >= PROF_MAX) return false;
  let n = 1; while (PROF.ids.includes('p' + n)) n++;
  const id = 'p' + n;
  persist();
  if (!LS.set(profKey(PROF.active), JSON.stringify(S))) return false;
  const ns = shareSettings(defaultSave());
  applySave(ns);
  PROF.ids.push(id); PROF.active = id; saveProfiles();
  return true;
}
function deleteProfile(id) {
  if (id === PROF.active || !PROF.ids.includes(id)) return false;
  PROF.ids = PROF.ids.filter((x) => x !== id); saveProfiles(); LS.del(profKey(id));
  return true;
}

/* ---------- Sicherungs-Code (zum Umzug auf ein anderes Gerät) ---------- */
function codeHash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
function exportCode() {
  const b = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  return 'KM1-' + b + '-' + codeHash(b);
}
function importCode(code) {
  const c = String(code || '').replace(/\s+/g, '');
  const m = /^KM1-([A-Za-z0-9+/=]+)-([0-9a-z]+)$/.exec(c);
  if (!m) return { err: 'Das ist kein KickMind-Code. Ein Code beginnt mit KM1-.' };
  if (codeHash(m[1]) !== m[2]) return { err: 'Der Code ist unvollständig. Kopiere ihn bitte ganz, ohne etwas wegzulassen.' };
  try { const ns = sanitize(JSON.parse(decodeURIComponent(escape(atob(m[1]))))); ns.full = S.full; ns.settings = Object.assign({}, S.settings); /* Einstellungen gehören zum Gerät */ return { save: ns }; }
  catch (e) { return { err: 'Der Code ließ sich nicht lesen. Kopiere ihn bitte noch einmal.' }; }
}

/* ---------- Aussehen inklusive Kabine ---------- */
const look = (k) => LOOKS[k].colors[player[k]];
let tryOn = null; // Anprobe in der Kabine: { slot: itemId }
/* Figur eines anderen Spielstands (Familien-Duell) */
function figureOfSave(ns) { const s0 = S, p0 = player; try { S = ns; player = ns.player; return figureOf(null); } finally { S = s0; player = p0; } }
function figureOf(over) {
  const e = (slot) => ITEM[(over && over[slot]) || S.equip[slot]] || ITEM[DEFAULT_EQUIP[slot]];
  const hairIt = e('hair');
  return {
    gender: player.gender, hair: player.hairStyle, hairCol: hairIt.c || look('hair'), dyed: !!hairIt.c, skin: look('skin'),
    jersey: look('jersey'), shorts: look('shorts'), number: player.number,
    shoe: e('shoes'), ball: e('ball'), kit: e('kit'), acc: e('acc'), trick: e('trick'), cheer: e('cheer')
  };
}

/* ---------- Werte im Match (PERKS): Prozent je Fähigkeit, nach der besten erreichten Stufe ---------- */
const topLvl = (s) => Math.max(s.lvl, s.top || 0);
const perkPct = (skills, k) => Math.floor(topLvl(skills[k])) * PERKS[k][1];
const perkTxt = (k, p) => _t('{w} +{n} %', { w: _t(PERKS[k][0]), n: LANG === 'en' ? String(p) : String(p).replace('.', ',') });
const perkSnap = () => Object.fromEntries(SKILL_IDS.map((k) => [k, perkPct(S.skills, k)]));
/* Was seit dem Stand „old“ besser geworden ist, als Satz */
function perkGain(old) { const up = old ? SKILL_IDS.filter((k) => perkPct(S.skills, k) > old[k]) : []; return up.length ? _t('Besser geworden: {l}', { l: up.map((k) => perkTxt(k, perkPct(S.skills, k))).join(' · ') }) : ''; }

/* ---------- Karriere ---------- */
const starsOf = (id) => S.career[id] || 0;
const stageStars = (st) => STAGES[st].matches.reduce((a, m) => a + starsOf(m.id), 0) + starsOf(HIGHLIGHTS[st].id);
const totalStars = () => STAGES.reduce((a, s, i) => a + stageStars(i), 0);
const MAX_STAGE_STARS = STAGES[0].matches.length * 3 + 3;
/* Vollversion: in der App nur nach Kauf; im Browser-Prototyp zum Testen schaltbar */
const inApp = () => !!window.cordova;
const isFull = () => S.full || (!inApp() && S.settings.webFull);
const proLocked = (st) => STAGES[st].pro && !isFull();
const starUnlocked = (st) => totalStars() >= STAGES[st].need;
const stageUnlocked = (st) => starUnlocked(st) && !proLocked(st);
function matchUnlocked(st, m) { return stageUnlocked(st) && (m === 0 || starsOf(STAGES[st].matches[m - 1].id) > 0); }
function highlightUnlocked(st) { const ms = STAGES[st].matches; return stageUnlocked(st) && starsOf(ms[ms.length - 1].id) > 0; }
/* Was „Anpfiff“ in einer Kulisse startet */
function suggestedRun(st) {
  if (!stageUnlocked(st)) return null;
  const ms = STAGES[st].matches;
  const open = ms.find((m) => matchUnlocked(st, m.m) && !starsOf(m.id));
  if (open) return { mode: 'match', st, m: open.m };
  if (highlightUnlocked(st) && !starsOf(HIGHLIGHTS[st].id)) return { mode: 'highlight', st };
  const better = ms.find((m) => starsOf(m.id) < 3);
  if (better) return { mode: 'match', st, m: better.m };
  return { mode: 'match', st, m: 0 };
}
