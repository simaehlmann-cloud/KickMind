/* KickMind – statische Prüfung (läuft in beiden Workflows vor jedem Build)
   node validate.js
   Prüft Dateien, Versionen, Rechtstexte, Store-Texte, Übersetzungen,
   Spieldaten, Spielstand-Prüfung und Kompatibilität mit iOS 15.
   Bricht mit Fehlercode ab, sobald etwas nicht passt. Aufbau wie bei SneakPlay. */
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const { execFileSync } = require("child_process");

const R = p => fs.readFileSync(path.join(__dirname, p), "utf8");
const exists = p => fs.existsSync(path.join(__dirname, p));
let fehler = 0, pruefungen = 0, warnungen = 0;
function ok(cond, msg) { pruefungen++; if (!cond) { fehler++; console.error("✗ " + msg); } }
function warn(msg) { warnungen++; console.warn("⚠ " + msg); }
function info(msg) { console.log("✓ " + msg); }

/* Plattform- und Store-Namen: in keinem Text, den Nutzer oder Prüfer sehen */
const FREMD = /\b(android|google|apple|iphone|ipad|ios|ipados|app store|play store|google play|testflight|itunes|samsung|huawei)\b/i;
/* Fremde Marken, Vereine, Ligen und Spieler: nicht in Texten oder Inhalten */
const MARKEN = /\b(fifa|uefa|bundesliga|champions league|premier league|dfb|adidas|nike|puma|ea sports|messi|ronaldo|neymar|mbapp[eé]|bayern|real madrid|barcelona|dortmund|keepy ?uppy)\b/i;
const visible = html => html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ");

/* ---------- Dateien und Syntax ---------- */
const index = R("www/index.html"), config = R("config.xml");
const scripts = [...index.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(s => s !== "cordova.js");
const ORDER = ["vendor/three.min.js", "vendor/gltf-loader.min.js", ...["models", "core", "aufnahmen", "klang", "i18n", "data", "state", "safe", "stage", "haare", "buehne", "zuschauer", "orte", "match", "spiel", "minigames", "highlights", "shop", "iap", "extras", "jonglieren", "liga", "saison", "app"].map(f => `js/${f}.js`)];
const OWN = ORDER.filter(f => f.startsWith("js/"));
ok(JSON.stringify(scripts) === JSON.stringify(ORDER), "index.html bindet die Skripte in falscher Reihenfolge ein: " + scripts.join(", "));
ok(index.indexOf('<script src="cordova.js"></script>') > index.indexOf("js/app.js"), "cordova.js muss nach den App-Skripten stehen");
for (const s of scripts) {
  ok(exists("www/" + s), `Skript fehlt: www/${s}`);
  if (!s.startsWith("js/")) continue;
  try { execFileSync(process.execPath, ["--check", path.join(__dirname, "www", s)], { stdio: "pipe" }); }
  catch (e) { ok(false, `Syntaxfehler in www/${s}:\n${e.stderr}`); }
}
ok(!/(src|href)="https?:\/\//.test(index), "index.html lädt nichts von fremden Servern");
ok(/Content-Security-Policy/.test(index) && /connect-src 'self'/.test(index), "CSP fehlt oder erlaubt fremde Verbindungen");
ok(!/fonts\.googleapis|fonts\.gstatic/.test(index), "Schriften liegen bei der App, nicht bei Google");
for (const f of ["fonts/big-shoulders-display-latin-900-normal.woff2", "fonts/barlow-latin-400-normal.woff2", "fonts/OFL-barlow.txt", "fonts/OFL-big-shoulders.txt", "vendor/three-LICENSE.txt"]) ok(exists("www/" + f), `www/${f} fehlt`);
for (const m of index.matchAll(/url\("([^"]+)"\)/g)) ok(exists("www/" + m[1]), `index.html verweist auf fehlende Datei ${m[1]}`);
ok(!exists("www/sw.js") && !exists("www/manifest.json"), "Webfassung-Reste gehören nicht in die App");
for (const f of OWN) ok(!/[\u2028\u2029\u200B\uFEFF]/.test(R("www/" + f)), `www/${f} enthält unsichtbare Sonderzeichen`);
info(`${scripts.length} Skripte vorhanden, syntaktisch korrekt, richtige Reihenfolge`);

/* Aufnahmen: die gepackte Datei passt zu tools/klang, jede steht in den Quellen */
{ const q = R("tools/klang/QUELLEN.md"), js = R("www/js/aufnahmen.js"), files = fs.readdirSync(path.join(__dirname, "tools/klang")).filter(f => /\.(mp3|wav)$/.test(f));
  for (const f of files) { const k = f.replace(/\..*/, ""); ok(js.includes(`  ${k}: '${fs.readFileSync(path.join(__dirname, "tools/klang", f)).toString("base64")}',`), `${f} ist nicht gepackt: python3 tools/pack-klang.py`); ok(q.includes("`" + f + "`") || q.includes("`" + k + "`"), `${f} fehlt in tools/klang/QUELLEN.md`); }
  ok((js.match(/^  \w+: '/gm) || []).length === files.length, "aufnahmen.js enthält überzählige Klänge"); info(`${files.length} Aufnahmen gepackt, Quellen vermerkt`); }

/* ---------- iOS 15 (deployment-target): nichts Neueres verwenden ---------- */
const NEU = [
  [/color-mix\(/, "color-mix() (iOS 16.2)"], [/\(\?<[=!]/, "Regex-Lookbehind (iOS 16.4) – die ganze Datei lädt sonst nicht"],
  [/\.at\(-?\d/, "Array.at() (iOS 15.4)"], [/\bfindLast(Index)?\(/, "findLast() (iOS 15.4)"], [/\bstructuredClone\(/, "structuredClone() (iOS 15.4)"],
  [/\bObject\.hasOwn\(/, "Object.hasOwn() (iOS 15.4)"], [/\.(toSorted|toReversed|toSpliced)\(/, "toSorted() & Co. (iOS 16)"], [/:has\(/, ":has() (iOS 15.4)"],
  [/\b(dvh|svh|lvh)\b/, "dvh/svh (iOS 15.4)"], [/\.roundRect\((?![^)]*\)\s*:)/, "roundRect() ohne Ersatz (iOS 16)"]
];
for (const f of [...OWN, "index.html"]) {
  const src = R("www/" + f).replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [rx, what] of NEU) ok(!rx.test(src), `www/${f} nutzt ${what}`);
}
info("Kein CSS/JS, das neuer als iOS 15.0 ist");

/* ---------- Rechtstexte, Pages ---------- */
const LEGAL = ["datenschutz.html", "datenschutz-en.html", "impressum.html", "impressum-en.html", "lizenzen.html", "lizenzen-en.html"];
for (const f of ["index.html", ".nojekyll", "icon-192.png"]) ok(exists("docs/" + f), `docs/${f} fehlt`);
for (const f of LEGAL) {
  ok(exists("www/" + f), `www/${f} fehlt – erzeugen: python3 tools/make-legal.py`);
  if (!exists("www/" + f)) continue;
  ok(exists("docs/" + f) && R("docs/" + f) === R("www/" + f), `docs/${f} weicht von www/${f} ab – neu erzeugen: python3 tools/make-legal.py`);
  const txt = visible(R("www/" + f).replace(/<pre>[\s\S]*?<\/pre>/g, " ")), m = txt.match(FREMD); // Lizenztexte selbst bleiben wörtlich
  ok(!m, `www/${f} nennt „${m && m[0]}“ – Rechtstexte bleiben neutral`);
  ok(/href="index\.html"/.test(R("www/" + f)), `www/${f}: Zurück-Link fehlt`);
  ok(index.includes(`"${f}"`) || f.endsWith("-en.html"), `index.html verlinkt ${f} nicht`);
}
for (const f of LEGAL.filter(f => !f.startsWith("lizenzen"))) {
  const s = R("www/" + f);
  ok(/Simon Mählmann/.test(s) && /28844 Weyhe/.test(s) && /smaehlmann\.appdev@gmail\.com/.test(s), `www/${f}: Anbieterangaben unvollständig`);
}
for (const f of ["lizenzen.html", "lizenzen-en.html"]) { const s = R("www/" + f); ok(/three\.js/.test(s) && /Big Shoulders/.test(s) && /Barlow/.test(s) && /Open Font License/.test(s) && /cordova-plugin-purchase/.test(s), `www/${f}: Lizenz für three.js, Schriften oder Kauf-Plugin fehlt`); }
ok(!FREMD.test(visible(R("docs/index.html"))), "docs/index.html (Support-Seite) nennt eine Plattform oder einen Store");
info("Rechtstexte DE/EN vollständig, in App und Pages gleich, ohne Plattform-Namen");

/* ---------- Versionen, Kennung, Kauf ---------- */
const appJs = R("www/js/app.js"), iapJs = R("www/js/iap.js");
const version = (appJs.match(/const APP_VERSION = '([^']+)'/) || [])[1];
const cfgVersion = (config.match(/<widget[^>]* version="([^"]+)"/) || [])[1];
const vCode = Number((config.match(/android-versionCode="(\d+)"/) || [])[1]);
const iosBuild = Number((config.match(/ios-CFBundleVersion="(\d+)"/) || [])[1]);
ok(version && version === cfgVersion, `APP_VERSION (${version}) = config.xml version (${cfgVersion})`);
const [ma, mi, pa] = (version || "0.0.0").split(".").map(Number);
ok(vCode === ma * 10000 + mi * 100 + pa, `android-versionCode ${vCode} passt zu ${version} (erwartet ${ma * 10000 + mi * 100 + pa})`);
ok(iosBuild >= vCode, `ios-CFBundleVersion ${iosBuild} ist mindestens versionCode ${vCode}`);
const appId = (config.match(/<widget id="([^"]+)"/) || [])[1];
const productId = (iapJs.match(/const PRODUCT_ID = '([^']+)'/) || [])[1];
ok(productId === appId + ".vollversion", `PRODUCT_ID (${productId}) ist nicht ${appId}.vollversion`);
ok(config.includes(productId) && /cordova-plugin-purchase/.test(config), "config.xml: Kauf-Plugin oder Hinweis auf die Produkt-ID fehlt");
for (const p of ["cordova-plugin-nativestorage", "cordova-plugin-taptic-engine"]) ok(config.includes(`<plugin name="${p}"`), `config.xml: ${p} fehlt (Sicherung des Spielstands, Vibration auf dem iPhone)`);
ok(/NON_CONSUMABLE/.test(iapJs), "Vollversion muss ein Nicht-Verbrauchsartikel sein");
ok(/parentGate\(buyFull\)/.test(R("www/js/extras.js")), "Vor dem Kauf fehlt die Elternfrage");
ok(/ns\.full = S\.full/.test(R("www/js/state.js")), "Ein importierter Code darf die Vollversion nicht freischalten");
for (const wf of [".github/workflows/android.yml", ".github/workflows/ios.yml"]) {
  ok(exists(wf), `${wf} fehlt`); if (!exists(wf)) continue;
  const y = R(wf);
  ok(y.includes(`APP_ID: ${appId}`), `${wf}: APP_ID ist nicht ${appId}`);
  ok(y.includes("cp -r www/. build/www/"), `${wf} kopiert www/ nicht in die App`);
  ok(/mkdir -p platforms\n\s*cordova platform add/.test(y), `${wf}: vor „cordova platform add“ fehlt „mkdir -p platforms“`);
  ok(y.includes("node validate.js") && y.includes("node smoketest.js"), `${wf}: Prüfungen fehlen`);
  ok(y.includes("python3 make-icons.py"), `${wf}: Icons werden nicht erzeugt`);
}
ok(/name="target-device" value="universal"/.test(config), "config.xml: target-device=universal fehlt (iPhone und iPad)");
ok(/<hook type="after_prepare" src="hooks\/ios-orientation\.js" \/>/.test(config) && exists("hooks/ios-orientation.js"), "config.xml: Hook für die iPad-Ausrichtungen fehlt");
if (exists(".github/workflows/ios.yml")) ok(/cp -r hooks build\/hooks/.test(R(".github/workflows/ios.yml")), "ios.yml kopiert den hooks-Ordner nicht");
ok(/name="Orientation" value="portrait"/.test(config), "config.xml: Hochformat fehlt");
ok(/android\.permission\.VIBRATE/.test(config), "config.xml: VIBRATE fehlt");
ok(!/android\.permission\.(RECORD_AUDIO|CAMERA|ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION|READ_CONTACTS|INTERNET_ADS|AD_ID)/.test(config), "config.xml fordert unnötige Berechtigungen an");
ok(!/<access origin="\*"/.test(config.replace(/<!--[\s\S]*?-->/g, "")), "config.xml: <access origin=\"*\"> nicht erlaubt");
const pm = R("res/ios/PrivacyInfo.xcprivacy");
ok(/NSPrivacyTracking<\/key>\s*<false\/>/.test(pm) && /CA92\.1/.test(pm), "PrivacyInfo.xcprivacy unvollständig");
ok((config.match(/<description>([^<]*)<\/description>/) || [, ""])[1].search(FREMD) < 0, "config.xml-Beschreibung nennt eine Plattform");
for (const f of ["make-icons.py", "res/android/colors.xml", "res/ios/icon-1024.png", "res/ios/Default@2x~universal~anyany.png", "res/android/icon_fg_xxxhdpi.png"]) ok(exists(f), `${f} fehlt (python3 make-icons.py)`);
info(`Version ${version}, Android ${vCode}, iOS-Build ${iosBuild}, Kennung ${appId}, Kauf ${productId}`);

/* ---------- Store-Texte ---------- */
const st = R("STORE-TEXTE.md");
function block(section, label) {
  const sec = st.split(/^## /m).find(s => s.startsWith(section));
  if (!sec) return null;
  const i = sec.indexOf("**" + label);
  if (i < 0) return null;
  const m = sec.slice(i).match(/```\n([\s\S]*?)\n```/);
  return m ? m[1] : null;
}
const bytes = s => Buffer.byteLength(s, "utf8");
const LIMITS = [["Name", 30], ["Untertitel", 30, "Subtitle"], ["Kurzbeschreibung", 80, "Short description"], ["Werbetext", 170, "Promotional text"], ["Schlüsselwörter", 100, "Keywords", true], ["Beschreibung", 4000, "Description"]];
for (const [sec, isDe] of [["Deutsch", true], ["English", false]]) {
  for (const [de, max, en, isBytes] of LIMITS) {
    const label = isDe ? de : (en || "Name");
    const txt = block(sec, label);
    ok(txt != null, `STORE-TEXTE.md: ${sec} → ${label} fehlt`);
    if (txt == null) continue;
    const len = isBytes ? bytes(txt) : [...txt].length;
    ok(len <= max, `STORE-TEXTE.md: ${sec} → ${label} ist ${len} lang (höchstens ${max})`);
    const m = txt.match(FREMD); ok(!m, `STORE-TEXTE.md: ${sec} → ${label} nennt „${m && m[0]}“`);
    const mk = txt.match(MARKEN); ok(!mk, `STORE-TEXTE.md: ${sec} → ${label} nennt die fremde Marke „${mk && mk[0]}“`);
    if (isBytes) ok(!/, /.test(txt) && !/\s$/.test(txt), `STORE-TEXTE.md: ${sec} → Schlüsselwörter ohne Leerzeichen nach Kommas`);
    const emo = txt.match(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\uFE0F\u200D]/u);
    ok(!emo, `STORE-TEXTE.md: ${sec} → ${label} enthält ein Emoji („${emo && emo[0]}“) – App Store Connect lehnt das ab`);
  }
}
const review = (st.match(/### Prüfungsanmerkungen[\s\S]*?```\n([\s\S]*?)\n```/) || [])[1] || "";
ok(review && !FREMD.test(review), "Prüfungsanmerkungen fehlen oder nennen eine Plattform");
info("Store-Texte DE/EN innerhalb der Grenzen und ohne Plattform-Namen");

/* ---------- App-Code in einer Sandbox laden ---------- */
const memory = {};
const sandbox = {
  console, Math, JSON, Date, Array, Object, String, Number, Set, Map, RegExp, parseInt, isFinite, Number, Buffer,
  btoa: s => Buffer.from(s, "binary").toString("base64"), atob: s => Buffer.from(s, "base64").toString("binary"), escape, unescape,
  performance: { now: () => Date.now() }, setTimeout: () => 0, clearTimeout: () => {},
  localStorage: { getItem: k => (k in memory ? memory[k] : null), setItem: (k, v) => { memory[k] = String(v); }, removeItem: k => { delete memory[k]; } },
  navigator: { language: "de-DE", languages: ["de-DE"], userAgent: "node" },
  document: { addEventListener: () => {}, documentElement: { lang: "" }, querySelector: () => null, createElement: () => ({}) }
};
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const f of ["core", "klang", "i18n", "data", "state", "minigames"]) vm.runInContext(R(`www/js/${f}.js`), sandbox, { filename: f + ".js" });
const K = vm.runInContext("({ EN, _t, tr: typeof tr === 'function' ? tr : null, LOOKS, HAIRSTYLES, SKILLS, SKILL_MAX, PART_LABEL, STAGES, HIGHLIGHTS, MD_TEMPLATES, RIVALS, LIGA_TEAMS, MOVES, MATCH_PLAN, LANG_AB, SCENE_GAME, SCENE_NAME, SCENE_INFO_STICK, HL_STICK, TIERS, SHOP_CATS, SHOP, ITEM, TROPHIES, DEFAULT_EQUIP, GAMES, GAME_COUNT, ARROWS, KICK_TIERS, defaultSave, sanitize, exportCode, importCode, getS: () => S, setLang: (l) => { LANG = l; } })", sandbox);

/* ---------- Spieldaten ---------- */
ok(K.GAMES.length === 23 && K.GAME_COUNT === K.GAMES.length, `23 Mini-Spiele (GAME_COUNT ${K.GAME_COUNT}, GAMES ${K.GAMES.length})`);
for (const g of K.GAMES) ok(Array.isArray(g.ex) && g.ex.length >= 2 && g.ex.every(e => e.length === 2 && e[1].length > 8), `Mini-Spiel „${g.name}“ hat ein Beispiel für den ersten Start`);
ok(K.KICK_TIERS.length === 3, "Eins gegen Eins: drei Gegner-Stufen");
for (const g of K.GAMES) ok(K.SKILLS.some(([k]) => k === g.skill), `Mini-Spiel „${g.name}“ hat eine gültige Fähigkeit (${g.skill})`);
for (const [k, n] of K.SKILLS) ok(K.GAMES.filter(g => g.skill === k).length >= 2, `Fähigkeit ${n} hat mindestens 2 Mini-Spiele fürs Kopftraining`);
ok(K.SKILLS.length === 6 && K.SKILL_MAX >= 10, "6 Fähigkeiten im Kopf-Profil");
ok(K.STAGES.length === 5 && K.HIGHLIGHTS.length === K.STAGES.length, "5 Kulissen mit je einem Highlight");
ok(K.STAGES.filter(s => s.pro).length === 3 && !K.STAGES[0].pro && !K.STAGES[1].pro, "Gratis: Bolzplatz und Waldrand; Vollversion: die drei Stadien");
for (let i = 1; i < K.STAGES.length; i++) ok(K.STAGES[i].need > K.STAGES[i - 1].need, `Kulisse ${i}: Sterne-Schwelle steigt`);
const maxStars = K.STAGES.length * (K.MD_TEMPLATES.length * 3 + 3);
const before = (K.STAGES.length - 1) * (K.MD_TEMPLATES.length * 3 + 3);
ok(K.STAGES[K.STAGES.length - 1].need <= before * 0.75, `Letzte Kulisse braucht höchstens 75 % der Sterne davor (${K.STAGES[K.STAGES.length - 1].need} von ${before})`);
void maxStars;
for (const t of K.MD_TEMPLATES) {
  ok(t.games.length >= 3 && t.games.every(g => g >= 0 && g < K.GAMES.length) && new Set(t.games).size === t.games.length, `Spieltag „${t.title}“: Mini-Spiele gültig und ohne Doppelung`);
}
const used = new Set(K.MD_TEMPLATES.flatMap(t => t.games));
ok(used.size === K.GAMES.length, "Jedes Mini-Spiel kommt in der Karriere vor");
ok(K.MD_TEMPLATES[K.MD_TEMPLATES.length - 1].pokal, "Letzter Spieltag ist das Pokalspiel");
for (const R of K.RIVALS) ok(R.lines.length === K.MD_TEMPLATES.length && R.titles.length === K.MD_TEMPLATES.length, `Rivale ${R.name}: ein Spruch und ein Titel je Spieltag`);
ok(K.MATCH_PLAN.length === K.STAGES.length && K.RIVALS.length === K.STAGES.length && K.MATCH_PLAN.every(v => v.length === K.MD_TEMPLATES.length) && K.MATCH_PLAN.flat().every(p => /^[ADETXF]+$/.test(p) && p.replace(/T/g, "").length >= 3), "Match-Plan: jeder Spieltag hat gültige Szenen und mindestens 3 eigene Torchancen");
ok(K.MATCH_PLAN.every(v => v.every((p, m) => m < K.LANG_AB ? p.length <= 7 : p.length >= 10 && p.length <= 12 && p.length % 2 === 0)), "Match-Plan: Halbfinale und Pokalspiel haben zwei gleich lange Halbzeiten mit zusammen 10 bis 12 Szenen");
for (const [k, g] of Object.entries(K.SCENE_GAME)) ok(K.GAMES[g] && K.SCENE_NAME[k], `Match-Szene ${k} hat Namen und Mini-Spiel`);
const ids = new Set(); let dup = false;
for (const it of K.SHOP) { if (ids.has(it.id)) dup = true; ids.add(it.id); }
ok(!dup, "Kabinen-IDs eindeutig");
for (const it of K.SHOP) {
  ok(K.SHOP_CATS.some(([c]) => c === it.cat) && K.TIERS[it.tier], `${it.id}: Fach oder Stufe unbekannt`);
  ok(Number.isInteger(it.price) && it.price >= 0 && it.price <= 5000, `${it.id}: Preis ${it.price} ungültig`);
  if (it.trophy) ok(it.price === 0 && K.TROPHIES.some(x => x.id === it.trophy && x.reward === it.id), `${it.id}: Trophäen-Belohnung passt nicht zur Trophäe`);
}
for (const [slot, id] of Object.entries(K.DEFAULT_EQUIP)) ok(K.ITEM[id] && K.ITEM[id].cat === slot && K.ITEM[id].price === 0 && !K.ITEM[id].trophy, `Standard ${slot} (${id}) ist gratis und im Fach`);
const tids = K.TROPHIES.map(x => x.id);
ok(new Set(tids).size === tids.length && tids.length >= 30 && tids.length <= 50, `30–50 Trophäen mit eindeutiger ID (${tids.length})`);
for (const x of K.TROPHIES) if (x.reward) ok(K.ITEM[x.reward] && K.ITEM[x.reward].trophy === x.id, `Trophäe ${x.id}: Belohnung ${x.reward} fehlt oder ist kaufbar`);
const extras = R("www/js/extras.js");
for (const id of tids) ok(new RegExp(`case '${id}'`).test(extras), `Trophäe ${id} hat keine Prüfung in extras.js`);
info(`${K.GAMES.length} Mini-Spiele, ${K.STAGES.length} Kulissen, ${K.SHOP.length} Kabinen-Sachen, ${tids.length} Trophäen`);

/* ---------- Spielstand: kaputte Daten, Code-Umzug ---------- */
const junk = [null, 1, "x", [], { coins: -5, stats: { best: "9e99" } }, { owned: ["s_gold", "s_lava", "gibtsnicht"], equip: { shoes: "s_gold" } }, { full: "true", settings: { lang: "fr", noBuy: 1 } },
  { trophies: { rec100: "2026-01-01", fake: 1 }, owned: ["s_gold"], equip: { shoes: "s_gold" } }, { daily: { date: "kaputt", count: -3 }, cnt: { games: [99, 2, 2, "3"], venues: [7, 1] } },
  { skills: { reaktion: { lvl: "99", n: -1 }, denken: null, fake: { lvl: 3 } }, hist: [{ d: "2026-11-30", s: [1, "x", 99] }, { d: "2026-11-30", s: [] }, { d: "kaputt", s: [] }, 5], train: { date: 3, streak: "7", best: 2, count: -1 } }];
for (const j of junk) {
  let s; try { s = K.sanitize(j); } catch (e) { ok(false, "sanitize wirft bei " + JSON.stringify(j) + ": " + e.message); continue; }
  ok(s.coins >= 0 && s.stats.best >= 0 && s.stats.best <= 1e9, "sanitize: Zahlen im gültigen Bereich");
  ok(s.full === false || (j && j.full === true), "sanitize: Vollversion nur bei echtem true");
  ok(["auto", "de", "en"].includes(s.settings.lang) && typeof s.settings.noBuy === "boolean", "sanitize: Einstellungen gültig");
  ok(s.owned.every(id => K.ITEM[id]) && Object.entries(s.equip).every(([sl, id]) => s.owned.includes(id) && K.ITEM[id].cat === sl), "sanitize: nur bekannte, besessene Sachen angelegt");
  ok(s.owned.every(id => !K.ITEM[id].trophy || s.trophies[K.ITEM[id].trophy]), "sanitize: Trophäen-Sachen nur mit Trophäe");
  ok(Object.keys(s.trophies).every(id => tids.includes(id)), "sanitize: nur bekannte Trophäen");
  ok(s.cnt.games.every(g => g >= 0 && g < 23) && s.cnt.venues.every(v => v >= 0 && v < 5) && s.daily.count >= 0, "sanitize: Zähler gültig");
  ok(K.SKILLS.every(([k]) => s.skills[k] && s.skills[k].lvl >= 0 && s.skills[k].lvl <= K.SKILL_MAX && s.skills[k].n >= 0) && Object.keys(s.skills).length === K.SKILLS.length, "sanitize: Fähigkeiten gültig");
  ok(Array.isArray(s.hist) && s.hist.every(e => /^\d{4}-\d{2}-\d{2}$/.test(e.d) && e.s.length === K.SKILLS.length && e.s.every(v => v >= 0 && v <= K.SKILL_MAX)) && new Set(s.hist.map(e => e.d)).size === s.hist.length, "sanitize: Verlauf gültig, ein Eintrag pro Tag");
  ok(s.train.streak >= 0 && s.train.count >= 0 && s.train.best >= s.train.streak && (s.train.date === "" || /^\d{4}-/.test(s.train.date)) && typeof s.settings.twoHand === "boolean", "sanitize: Kopftraining-Stand gültig");
}
{
  const S = K.getS(); S.coins = 1234; S.full = false;
  const code = K.exportCode();
  ok(/^KM1-/.test(code), "Sicherungs-Code beginnt mit KM1-");
  const forged = JSON.parse(Buffer.from(code.split("-")[1], "base64").toString("binary")); forged.full = true;
  const fb = Buffer.from(JSON.stringify(forged), "binary").toString("base64");
  let h = 2166136261 >>> 0; for (let i = 0; i < fb.length; i++) { h ^= fb.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  const r = K.importCode(`KM1-${fb}-${h.toString(36)}`);
  ok(r.save && r.save.coins === 1234 && r.save.full === false, "Ein Code mit full=true schaltet die Vollversion nicht frei");
  ok(K.importCode(code.slice(0, -2)).err && K.importCode("hallo").err, "Kaputte Codes werden abgelehnt");
}
info("Spielstand-Prüfung hält kaputte und gefälschte Daten aus");

/* ---------- Übersetzungen ---------- */
const need = new Set();
const add = s => { if (typeof s === "string" && /[A-Za-zÄÖÜäöüß]{2}/.test(s)) need.add(s); };
for (const k of Object.keys(K.LOOKS)) { add(K.LOOKS[k].label); K.LOOKS[k].names.forEach(add); }
K.HAIRSTYLES.forEach(h => add(h[1])); Object.values(K.PART_LABEL).forEach(add); Object.values(K.TIERS).forEach(add); K.SHOP_CATS.forEach(c => add(c[1]));
for (const s of K.STAGES) { add(s.short); add(s.name); add(s.desc); }
for (const t of K.MD_TEMPLATES) { add(t.title); add(t.hint); }
for (const h of K.HIGHLIGHTS) { add(h.name); add(h.hint); add(h.unit); }
for (const g of K.GAMES) { add(g.name); add(g.type); add(g.hint); (g.ex || []).forEach(e => add(e[1])); }
K.KICK_TIERS.forEach(t => add(t.name));
for (const it of K.SHOP) { add(it.name); add(it.desc); }
for (const x of K.TROPHIES) { add(x.g); add(x.name); add(x.desc); }
for (const R of K.LIGA_TEAMS) { add(R.team); add(R.style); R.lines.forEach(add); }
/* Auch Texte in Bedingungen: jedes deutsche Wort in _t(...) und die Denkaufgaben */
for (const f of ['jonglieren', 'liga']) { const src = R(`www/js/${f}.js`); for (const m of src.matchAll(/_t\((?!')([^;]*?)\)/g)) for (const q of m[1].matchAll(/'([A-ZÄÖÜ][^'\\]+)'/g)) add(q[1]); for (const m of src.matchAll(/text: '([^']+)'/g)) add(m[1]); }
for (const R of K.RIVALS) { add(R.team); add(R.style); add(R.lost); add(R.won); R.lines.forEach(add); R.titles.forEach(add); }
Object.values(K.SCENE_NAME).forEach(add); Object.values(K.HL_STICK).forEach(add); Object.values(K.SCENE_INFO_STICK).flat().forEach(e => add(e[1]));
ok(K.SKILLS.every(k => K.MOVES[k[0]]), 'Jede Fähigkeit schaltet einen Spielzug frei'); Object.values(K.MOVES).flat().forEach(add);
{ const src = R("www/js/match.js"), task = src.slice(src.indexOf("const TASK = {"), src.indexOf("  function phase(p)")); ok(task.length > 200, "Match-Aufgaben gefunden");
  for (const m of (task + (src.match(/(lose|_t|pop)\([^;]*;/g) || []).join("\n")).matchAll(/'([A-ZÄÖÜ][^'\\]+)'/g)) add(m[1]); }
K.ARROWS.forEach(a => add(a[1]));
for (const f of OWN) for (const m of R("www/" + f).matchAll(/_t\('((?:[^'\\]|\\.)*)'/g)) add(m[1].replace(/\\'/g, "'"));
for (const m of visible(index.replace(/<head>[\s\S]*?<\/head>/, "")).split(/\s{2,}|\n/)) { const t = m.trim(); if (t && /[a-zäöüß]{3}/.test(t) && !/^(KickMind|Kick ?Mind|Kick|Mind|KM1-…)$/.test(t)) add(t); }
for (const m of index.matchAll(/(?:aria-label|placeholder)="([^"]+)"/g)) if (!/^KM1/.test(m[1])) add(m[1]);
const missing = [...need].filter(s => !K.EN[s] && !(K.tr && (K.setLang("en"), K.tr(s)) !== s));
K.setLang("de");
if (process.env.MISSING) require("fs").writeFileSync(process.env.MISSING, JSON.stringify(missing, null, 1));
ok(!missing.length, `Englisch fehlt für ${missing.length} Texte: ` + missing.slice(0, 12).map(s => `„${s.slice(0, 50)}“`).join(", "));
for (const [de, en] of Object.entries(K.EN)) {
  const ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
  ok(ph(de) === ph(en), `Platzhalter in der Übersetzung von „${de.slice(0, 40)}“ passen nicht`);
  ok(!/[äöüÄÖÜß]/.test(en), `Englischer Text enthält Umlaute: „${en.slice(0, 50)}“`);
}
info(`${need.size} Texte, alle mit englischer Fassung`);

/* ---------- Nutzertext nur über esc() ---------- */
const nameUse = /\$\{(player\.name)\}/g;
for (const f of OWN) { const src = R("www/" + f); const bad = [...src.matchAll(/innerHTML[^;]*\$\{player\.name\}/g)]; ok(!bad.length, `www/${f}: Spielername ohne esc() in innerHTML`); }

/* ---------- Ergebnis ---------- */
console.log(`\n${pruefungen} Prüfungen, ${fehler} Fehler, ${warnungen} Hinweise`);
if (fehler) process.exit(1);
