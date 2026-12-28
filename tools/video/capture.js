/* KickMind – Szenen für die Vorschauvideos aufnehmen (nicht Teil der App).
   Vorher im Repo-Ordner: python3 -m http.server 8765
   Aufruf:  node capture.js <phone|ipad> <de|en> [Szene,Szene]
   Legt frames/<ziel>-<sprache>/<szene>/NNNN.jpg an, dazu ton.json mit den Klängen der App und ihren Zeiten.
   Die Uhr läuft von Hand, 30 Bilder je Sekunde Spielzeit: Das Video ruckelt nie, egal wie schnell der Rechner ist. */
"use strict";
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { demoSave, inDerSeite, CHROM } = require("../szenen.js");

const [ZIEL = "phone", LANG = "de", NUR = ""] = process.argv.slice(2);
/* Überschriften über dem Spiel. Teile der Vollversion werden genannt (Vorgabe des App Store) */
const TITEL = {
  de: {
    start: ["Fußball mit Köpfchen", "Ohne Werbung, ohne Konto, ohne Abo"], arena: ["Ganze Matches in 3D", "Final-Arena: Teil der Vollversion (In-App-Kauf)"],
    fall: ["Flanke, Fallrückzieher!", "Freundschaftsspiel auf dem Bolzplatz"], wdh: ["Jedes Tor in Zeitlupe", "Mit Wiederholung"], kaefig: ["Ab in den Käfig", "Spiel den Pass über die Bande"],
    jong: ["Jonglieren und denken", "Löse Aufgaben, während der Ball fliegt"], profil: ["Dein Kopf-Profil", "Übe sechs Fähigkeiten, jeden Tag ein bisschen"]
  },
  en: {
    start: ["Football with brains", "No ads, no account, no subscription"], arena: ["Full matches in 3D", "Final Arena: part of the full version (in-app purchase)"],
    fall: ["Cross, bicycle kick!", "A friendly on the street pitch"], wdh: ["Every goal in slow motion", "With instant replay"], kaefig: ["Into the cage", "Play your pass off the boards"],
    jong: ["Juggle and think", "Solve tasks while the ball is in the air"], profil: ["Your brain profile", "Practise six skills, a little every day"]
  }
}[LANG];
/* Oben bleibt im Video ein Streifen für die Überschrift frei (render.py) */
const F = { phone: { w: 443, h: 850, s: 2 }, ipad: { w: 800, h: 946, s: 1.5 } }[ZIEL];
const APP = "http://localhost:8765/www/index.html";
const OUT = path.join(__dirname, "frames", `${ZIEL}-${LANG}`);

(async () => {
  const browser = await chromium.launch({ args: CHROM });
  const ctx = await browser.newContext({ viewport: { width: F.w, height: F.h }, deviceScaleFactor: F.s, locale: LANG === "en" ? "en-GB" : "de-DE" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { console.error("Seitenfehler:", e.message); process.exitCode = 1; });
  await page.goto(APP);
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem("kickmind.save", JSON.stringify(s)); }, demoSave(LANG));
  await page.goto(APP); await page.waitForFunction(() => KM_MODELS.ready); await page.waitForTimeout(1500);
  await page.evaluate(inDerSeite);
  /* Klänge mitschreiben statt abspielen */
  await page.evaluate(() => {
    window.TON = []; window.ZEIT = -1;
    for (const k of ["kick", "tone", "thud", "whistle", "save", "net", "post", "goal", "conceded", "miss", "cheer", "clap"]) audio[k] = (...a) => { if (ZEIT >= 0) TON.push([+ZEIT.toFixed(3), k, ...a.filter((x) => typeof x === "number")]); };
    S.jong = { best: 31, tasks: 6 };
  });
  const setup = (fn, arg) => page.evaluate(fn, arg);
  /* sek Sekunden aufnehmen; schritt läuft je Bild in der Seite */
  async function film(name, sek, schritt) {
    const dir = path.join(OUT, name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    await page.evaluate((f) => { TON = []; ZEIT = 0; window.SCHRITT = new Function("i", "t", f); }, schritt);
    const n = Math.round(sek * 30);
    for (let i = 0; i < n; i++) {
      await page.evaluate((i) => { ZEIT = i / 30; SCHRITT(i, i / 30); SZ.css(1 / 30); }, i);
      for (let k = 0; ; k++) try { await page.screenshot({ path: path.join(dir, String(i).padStart(4, "0") + ".jpg"), type: "jpeg", quality: 93, timeout: 15000 }); break; } catch (e) { if (k > 2) throw e; }
    }
    fs.writeFileSync(path.join(dir, "ton.json"), JSON.stringify(await page.evaluate(() => { ZEIT = -1; return TON; })));
    console.log(`${ZIEL}-${LANG} ${name}: ${n} Bilder`);
  }
  const SPIEL = "SZ.schritt(1 / 30); SPIEL_BILD();";
  await page.evaluate(() => { window.SPIEL_BILD = () => window.eval("SPIEL.B.render()"); });
  /* Freies Spiel: Saat suchen und bis kurz vor die Szene vorspulen */
  const frei = (o, s, zeit) => page.evaluate(([o, s, zeit]) => { SZ.frei(o); const e = SZ.suche(s); if (!e) throw new Error("keine Szene gefunden"); SZ.spule(s, e.n, Math.max(0, new Function("e", "return " + zeit)(e))); SZ.css(1); }, [o, s, zeit]);

  const SZENEN = {
    /* Startseite, der Spieler hält den Ball hoch */
    async start() { await setup(() => { S.uiStage = 3; startStage.setVenue(3); renderStart(); startStage.reset(); SZ.saat(3); const R = startStage.three, tief = () => { const y = R.ball.position.y / R.ch.contacts.head.y; return y > 0.35 && y < 0.55; }; for (let i = 0; i < 900 && (i < 60 || !tief()); i++) startStage.update(1 / 60); }); await film("start", 2.4, "startStage.update(1 / 60); startStage.update(1 / 60); startStage.draw();"); },
    /* Final-Arena: Trick, Abschluss, Tor */
    async arena() { await frei({ st: 4 }, { will: ["trick"], ab_t: 3 }, "0.15"); await film("arena", 5.2, SPIEL); },
    /* Bolzplatz: Flanke, Fallrückzieher, Jubel */
    async fall() { await frei({ st: 0 }, { art: "flanke", will: ["akro"], stand: [2, 2], ab: 3 }, "e.akro - 1.9"); await film("fall", 4.6, SPIEL); },
    /* Wiederholung des Tores in Zeitlupe */
    async wdh() { await frei({ st: 0 }, { art: "flanke", will: ["akro"], stand: [2, 2], ab: 3 }, "e.tor + 3.9"); await film("wdh", 2.6, SPIEL); },
    /* Käfig: Pass über die Bande, Tor */
    async kaefig() { await frei({ st: 0, ort: 1 }, { ort: 1, will: ["wand"], ab: 47, stand: [3, 2] }, "e.tor - 3.2"); await film("kaefig", 4.4, SPIEL); },
    /* Jonglieren mit Denkaufgabe */
    async jong() { await setup(() => { if (SPIEL.active()) SPIEL.schluss(); SZ.jongStart(7); }); await film("jong", 4.6, "SZ.jong(1 / 60); SZ.jong(1 / 60);"); await setup(() => { JONG.J.n = 0; JONG.close(); }); },
    /* Kopf-Profil, langsam nach unten */
    async profil() {
      await setup(() => { if (SPIEL.active()) SPIEL.schluss(); showScreen("start"); S.uiStage = 2; openPanel("training"); openProfile(); document.activeElement.blur(); window.ROLL = [...document.querySelectorAll("#trophies, #trophies *, #profile, #profile *")].find((n) => n.scrollHeight > n.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(n).overflowY)); });
      await film("profil", 3.2, "const f = Math.max(0, Math.min(1, (t - 0.9) / 2)); if (ROLL) ROLL.scrollTop = (ROLL.scrollHeight - ROLL.clientHeight) * 0.35 * f * f * (3 - 2 * f);");
    }
  };
  for (const [k, fn] of Object.entries(SZENEN)) if (!NUR || NUR.split(",").includes(k)) await fn();
  /* Überschriften mit den Schriften der App */
  const H = { phone: 110, ipad: 121 }[ZIEL], font = (n) => fs.readFileSync(path.join(__dirname, "..", "..", "www", "fonts", n)).toString("base64"), T = await ctx.newPage(); await T.setViewportSize({ width: F.w, height: H }); fs.mkdirSync(path.join(OUT, "titel"), { recursive: true });
  for (const [k, [a, b]] of Object.entries(TITEL)) {
    await T.setContent(`<style>@font-face{font-family:BS;src:url(data:font/woff2;base64,${font("big-shoulders-display-latin-900-normal.woff2")})}@font-face{font-family:BA;src:url(data:font/woff2;base64,${font("barlow-latin-600-normal.woff2")})}
      body{margin:0;height:${H}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;background:linear-gradient(180deg,#263468,#14162e);color:#ffd23f;text-align:center}
      h1{font:900 ${ZIEL === "ipad" ? 50 : 41}px/1 BS;margin:0;text-transform:uppercase;white-space:nowrap} p{font:600 ${ZIEL === "ipad" ? 20 : 17}px/1.1 BA;margin:0;color:#f4f1e6;white-space:nowrap}</style><h1>${a}</h1><p>${b}</p>`);
    await T.evaluate(() => document.fonts.ready); const breit = await T.evaluate(() => Math.max(...[...document.querySelectorAll("h1,p")].map((n) => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect().width; })));
    if (breit > F.w - 16) throw new Error(`Überschrift zu breit: ${k} ${Math.round(breit)}`); await T.screenshot({ path: path.join(OUT, "titel", k + ".png") });
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
