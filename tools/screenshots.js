/* KickMind – Store-Bilder erzeugen (nicht Teil der App)
   Vorher im Repo-Ordner: python3 -m http.server 8765
   Dann:                  node tools/screenshots.js
   Legt in store-assets/ ab: screens/<format>-<de|en>-1…8.jpg,
   review-paywall-<de|en>.png und feature-graphic.png (Play-Vorstellungsgrafik).
   Die Bilder zeigen echte Bildschirme der App mit einem vorbereiteten
   Spielstand (Sterne, Münzen, Kabine). Zeigt ein Bild einen Teil der Vollversion,
   steht das klein dabei. Die Szenen im freien Spiel spielt tools/szenen.js selbst. */
"use strict";
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { demoSave, inDerSeite, CHROM } = require("./szenen.js");

const BASE = (process.env.BASE || "http://localhost:8765") + "/www/index.html";
const OUT = path.join(__dirname, "..", "store-assets");
const FORMATS = {
  phone63: { w: 402, h: 874, s: 3 },   // 1206 × 2622, von Apple verlangt
  phone69: { w: 440, h: 956, s: 3 },   // 1320 × 2868
  ipad13: { w: 1032, h: 1376, s: 2 },  // 2064 × 2752
  play: { w: 360, h: 640, s: 3 }       // 1080 × 1920
};

(async () => {
  fs.mkdirSync(path.join(OUT, "screens"), { recursive: true });
  const browser = await chromium.launch({ args: CHROM });
  /* Ein Format allein: FORMAT=play node tools/screenshots.js */
  for (const [fmt, f] of Object.entries(FORMATS)) for (const lang of (process.env.LANGS || "de,en").split(",")) {
    if (process.env.FORMAT && !process.env.FORMAT.split(",").includes(fmt)) continue;
    const ctx = await browser.newContext({ viewport: { width: f.w, height: f.h }, deviceScaleFactor: f.s, locale: lang === "en" ? "en-GB" : "de-DE" });
    const page = await ctx.newPage();
    page.on("pageerror", e => console.error("Seitenfehler:", e.message));
    await page.goto(BASE);
    await page.evaluate(s => { localStorage.clear(); localStorage.setItem("kickmind.save", JSON.stringify(s)); }, demoSave(lang));
    await page.goto(BASE); await page.waitForTimeout(1500);
    const bild = async (file) => { /* der Software-Renderer hängt selten beim ersten Bild, dann noch einmal */
      for (let k = 0; ; k++) try { await page.screenshot(Object.assign({ path: file, timeout: 15000 }, file.endsWith(".jpg") ? { type: "jpeg", quality: 94 } : {})); return; } catch (e) { if (k > 2) throw e; }
    };
    const shot = async (n) => { await page.waitForTimeout(500); await bild(path.join(OUT, "screens", `${fmt}-${lang}-${n}.jpg`)); };
    /* Ab hier läuft die Uhr nur noch von Hand, so ist jedes Bild gleich */
    await page.waitForFunction(() => KM_MODELS.ready);
    await page.evaluate(inDerSeite); await page.evaluate(() => { S.jong = { best: 31, tasks: 6 }; });
    /* Freies Spiel: Saat suchen, bis zur Zeit zeit(e) vorspulen, malen */
    const frei = (o, s, zeit, voll) => page.evaluate(([o, s, zeit, voll]) => {
      SZ.frei(o); const e = SZ.suche(s); if (!e) throw new Error("keine Szene gefunden"); SZ.spule(s, e.n, new Function("e", "return " + zeit)(e)); SZ.css(0.45); SPIEL.B.render(); SZ.voll(voll);
    }, [o, s, zeit, voll]);
    // 1 Startseite
    await page.evaluate(() => { S.uiStage = 3; startStage.setVenue(3); renderStart(); startStage.reset(); SZ.saat(3); const R = startStage.three, tief = () => { const y = R.ball.position.y / R.ch.contacts.head.y; return y > 0.35 && y < 0.55; }; /* Ball auf Hüfthöhe, dann schaut die Figur nach vorn */
      for (let i = 0; i < 900 && (i < 60 || !tief()); i++) startStage.update(1 / 60); startStage.draw(); }); await shot(1);
    if (process.env.NUR_START) { await ctx.close(); continue; } // nur die Startseite neu
    await page.evaluate(() => { for (const s of STAGES) for (const m of s.matches) S.career[m.id] = S.career[m.id] || 3; });
    // 2 Freies Spiel in der Final-Arena: Schuss aus dem Strafraum
    await frei({ st: 4 }, { will: ["trick", "paesse"], ab: 109, ab_t: 3 }, "e.schuss - 0.05", true); await shot(2);
    // 3 Fallrückzieher auf dem Bolzplatz
    await frei({ st: 0 }, { art: "flanke", will: ["akro"], stand: [2, 2] }, "e.akro + 0.85", false); await shot(3);
    // 4 Käfig: Pass über die Bande
    await frei({ st: 0, ort: 1 }, { ort: 1, will: ["wand"], ab: 47, stand: [3, 2] }, "e.wand", false); await shot(4);
    // 5 Freistoß am Waldrand mit Steuerknopf, der Ball dreht sich um die Mauer
    await page.evaluate(() => { SPIEL.schluss(); SZ.match(1, "F"); SZ.lauf(0.8); const g = MATCH.G; for (const y of [1.5, 1.9, 1.1]) for (const x of [2.6, -2.6, 3, -3, 2.2, -2.2]) for (const c of [2.4, -2.4, 1.8, -1.8, 2.6, -2.6]) if (!g.gut && MATCH.judge(x, y, c) === "goal") g.gut = [x, y, c]; const [x, y, c] = g.gut || [2.2, 1.5, 2.4], q = MATCH.B.toScreen(x, y, 0); $("#m-slow").click(); g.drag = { id: 1, aim: true, ax: q.x, ay: q.y, bow: c / 3.4 * Math.max(120, MATCH.B.w * 0.32) }; SZ.lauf(0.05); }); await shot(5);
    // 6 Halle: Tor
    await frei({ st: 3, ort: 2 }, { ort: 2, will: ["trick"], stand: [3, 3] }, "e.tor + 0.75", true); await shot(6);
    // 7 Jonglieren mit Denkaufgabe
    await page.evaluate(() => { SZ.voll(false); SPIEL.schluss(); SZ.jongStart(13); for (let i = 0; i < 26; i++) SZ.jong(1 / 60); }); await shot(7);
    // 8 Kopf-Profil
    await page.evaluate(() => { JONG.J.n = 0; JONG.close(); S.uiStage = 2; openPanel("training"); openProfile(); }); await shot(8);
    await page.evaluate(() => { $("#prof-close").click(); });
    if (fmt === "phone69") {
      /* Kaufbildschirm wie in der App (Store-Preis geladen), für den Prüfungs-Screenshot des Kaufs */
      await page.evaluate((en) => { $("#trophies").hidden = true; S.full = false; S.settings.webFull = false; persist(); window.cordova = { platformId: "ios" }; iap.ready = true; iap.price = en ? "€0.99" : "0,99 €"; openPaywall(); document.activeElement.blur(); }, lang === "en");
      await page.waitForTimeout(400);
      await bild(path.join(OUT, `review-paywall-${lang}.png`));
    }
    await ctx.close();
    console.log(`${fmt} ${lang}: 8 Bilder`);
  }
  /* Vorstellungsgrafik 1024 × 500 */
  if (!process.env.FORMAT || process.env.FORMAT.includes("play")) {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const icon = fs.readFileSync(path.join(__dirname, "..", "store-assets", "icon-512.png")).toString("base64");
    const font = (n) => fs.readFileSync(path.join(__dirname, "..", "www", "fonts", n)).toString("base64");
    await page.setContent(`<style>
      @font-face { font-family: BS; src: url(data:font/woff2;base64,${font("big-shoulders-display-latin-900-normal.woff2")}); }
      @font-face { font-family: BA; src: url(data:font/woff2;base64,${font("barlow-latin-600-normal.woff2")}); }
      body { margin:0; width:1024px; height:500px; display:flex; align-items:center; gap:56px; padding:0 72px; box-sizing:border-box;
        background: radial-gradient(600px 400px at 18% 50%, rgba(255,210,63,.25), transparent 70%), linear-gradient(180deg, #263468, #101428); color:#f4f1e6; font-family: BA, sans-serif; }
      img { width:300px; height:300px; border-radius:64px; box-shadow: 0 20px 60px rgba(0,0,0,.5); }
      h1 { font-family: BS, Impact, sans-serif; font-size: 120px; line-height: .9; margin: 0; letter-spacing: 1px; text-transform: uppercase; }
      h1 span { color:#ffd23f; } p { font-size: 34px; margin: 18px 0 0; color:#c9cde0; }
    </style><img src="data:image/png;base64,${icon}"><div><h1>Kick<span>Mind</span></h1><p>Fußball mit Köpfchen</p></div>`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, "feature-graphic.png") });
    await ctx.close();
  }
  await browser.close();
  console.log("Store-Bilder in store-assets/ erzeugt");
})().catch(e => { console.error(e); process.exit(1); });
