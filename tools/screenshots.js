/* KickMind – Store-Bilder erzeugen (nicht Teil der App)
   Vorher im Repo-Ordner: python3 -m http.server 8765
   Dann:                  node tools/screenshots.js
   Legt in store-assets/ ab: screens/<format>-<de|en>-1…8.png,
   review-paywall-de.png und feature-graphic.png (Play-Vorstellungsgrafik).
   Die Bilder zeigen echte Bildschirme der App mit einem vorbereiteten
   Spielstand (Sterne, Münzen, Kabine), ohne Text darüber. */
"use strict";
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const BASE = (process.env.BASE || "http://localhost:8765") + "/www/index.html";
const OUT = path.join(__dirname, "..", "store-assets");
const FORMATS = {
  phone69: { w: 440, h: 956, s: 3 },   // 1320 × 2868
  ipad13: { w: 1032, h: 1376, s: 2 },  // 2064 × 2752
  play: { w: 360, h: 640, s: 3 }       // 1080 × 1920
};

/* Vorbereiteter Spielstand: Karriere bis ins Nationalstadion, Kabine gefüllt */
function demoSave(lang) {
  const career = {};
  for (let st = 0; st < 4; st++) for (let m = 0; m < 8; m++) if (st < 3 || m < 5) career[`s${st}m${m}`] = (st + m) % 4 === 0 ? 2 : 3;
  for (let st = 0; st < 3; st++) career[`s${st}h`] = 3;
  return {
    v: 1, tutorialDone: true, uiStage: 3, coins: 2480, earned: 9800, full: true,
    player: { name: lang === "en" ? "Alex" : "Mila", number: 7, jersey: 1, shorts: 0, skin: 1, hair: 1, gender: "f", hairStyle: "zopf", look: "3d" },
    stats: { best: 63, games: 120, hits: 2900, tries: 3300 },
    owned: ["s_classic", "s_neon", "s_glitter", "b_classic", "b_comet", "b_neon", "k_plain", "k_stripes", "k_stars", "h_none", "h_pink", "a_none", "a_captain", "a_wrist", "t_around", "t_rainbow", "t_neck", "j_fist", "j_plane", "j_heart", "j_dance"],
    equip: { shoes: "s_neon", ball: "b_comet", kit: "k_stars", hair: "h_none", acc: "a_captain", trick: "t_rainbow", cheer: "j_plane" },
    career, settings: { sound: false, info: false, lang, webFull: true, noBuy: false },
    daily: { date: "", count: 12 },
    trophies: Object.fromEntries(["streak10", "streak25", "streak50", "head10", "trick1", "tricks25", "md1", "clean5", "three10", "stars50", "stage0", "stage1", "stage2", "hl1", "hl3", "games", "daily1", "daily7", "buy1", "items10", "coins1k"].map(id => [id, "2026-11-20"])),
    cnt: { tricks: 80, clean: 9, games: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], venues: [0, 1, 2, 3] },
    skills: { reaktion: { lvl: 7.4, n: 30 }, augehand: { lvl: 6.2, n: 26 }, timing: { lvl: 5.1, n: 22 }, gedaechtnis: { lvl: 8.3, n: 28 }, konzentration: { lvl: 4.6, n: 20 }, denken: { lvl: 6.8, n: 24 } },
    hist: [[13, [3, 2, 2, 4, 1, 3], 540], [9, [4, 4, 3, 5, 2, 4], 520], [6, [5, 4, 3, 6, 3, 5], 0], [3, [6, 5, 4, 7, 3, 6], 470], [0, [7, 6, 5, 8, 4, 6], 455]].map(([ago, s, rt]) => ({ d: new Date(Date.now() - ago * 864e5).toISOString().slice(0, 10), s, rt, rtn: rt ? 14 : 0 })),
    train: { date: new Date().toISOString().slice(0, 10), streak: 12, best: 12, count: 34 }
  };
}

(async () => {
  fs.mkdirSync(path.join(OUT, "screens"), { recursive: true });
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  /* Ein Format allein: FORMAT=play node tools/screenshots.js */
  for (const [fmt, f] of Object.entries(FORMATS)) for (const lang of ["de", "en"]) {
    if (process.env.FORMAT && !process.env.FORMAT.split(",").includes(fmt)) continue;
    const ctx = await browser.newContext({ viewport: { width: f.w, height: f.h }, deviceScaleFactor: f.s, locale: lang === "en" ? "en-GB" : "de-DE" });
    const page = await ctx.newPage();
    page.on("pageerror", e => console.error("Seitenfehler:", e.message));
    await page.goto(BASE);
    await page.evaluate(s => { localStorage.clear(); localStorage.setItem("kickmind.save", JSON.stringify(s)); }, demoSave(lang));
    await page.goto(BASE); await page.waitForTimeout(1500);
    const shot = async (n) => { await page.waitForTimeout(500); await page.screenshot({ path: path.join(OUT, "screens", `${fmt}-${lang}-${n}.png`) }); };
    /* Ab hier läuft die Uhr nur noch von Hand, so ist jedes Bild gleich */
    await page.waitForFunction(() => KM_MODELS.ready);
    await page.evaluate(() => { window.requestAnimationFrame = () => 0; S.jong = { best: 31, tasks: 6 };
      window.lauf = (s) => { for (let k = 0; k < s * 60; k++) MATCH.step(1 / 60); MATCH.B.render(); };
      window.szene = (st, k, m) => { startRun({ mode: "match", st, m: m || 3 }); MATCH.kickoff(); const g = MATCH.G; g.home = 2; g.away = 1; g.charge = 1; g.plan[1] = k; S.cnt.games = GAMES.map((x, i) => i); MATCH.scene(1); g.home = 2; g.away = 1; $("#m-score").textContent = "2:1"; }; });
    // 1 Startseite
    await page.evaluate(() => { S.uiStage = 3; startStage.setVenue(3); renderStart(); for (let i = 0; i < 50; i++) startStage.update(1 / 60); startStage.draw(); }); await shot(1);
    await page.evaluate(() => { for (const s of STAGES) for (const m of s.matches) S.career[m.id] = S.career[m.id] || 3; });
    // 2 Freistoß in der Final-Arena, der Ball dreht sich um die Mauer
    await page.evaluate(() => { szene(4, "F"); lauf(0.8); const g = MATCH.G; for (const x of [-2.6, 2.6, -2.2, 2.2]) for (const c of [-2.4, 2.4]) if (!g.gut && MATCH.judge(x, 1.5, c) === "goal") g.gut = [x, 1.5, c]; const [x, y, c] = g.gut || [2.2, 1.5, 2.4], q = MATCH.B.toScreen(x, y, 0); $("#m-slow").click(); g.drag = { id: 1, aim: true, ax: q.x, ay: q.y, bow: c / 3.4 * Math.max(120, MATCH.B.w * 0.32) }; lauf(0.05); }); await shot(2);
    // 3 Der Rivale
    await page.evaluate(() => { startRun({ mode: "match", st: 2, m: 4 }); lauf(0.3); }); await shot(3);
    // 4 Pass durch die Lücke am Waldrand
    await page.evaluate(() => { szene(1, "A"); lauf(4.8); }); await shot(4);
    // 5 Dribbling im Regen
    await page.evaluate(() => { szene(3, "X"); const g = MATCH.G; let n = 0; while (g.drib.foes[0].st === 0 && n++ < 600) MATCH.step(1 / 60); lauf(0.3); }); await shot(5);
    // 6 Liga
    await page.evaluate(() => { MATCH.close(); S.liga = { div: 1, seed: 4711, res: [[3, 1], [2, 2], [4, 1], [2, 0]], ups: 1, champ: 0 }; back("mehr"); }); await shot(6);
    // 7 Jonglieren mit Denkaufgabe
    await page.evaluate(() => { S.uiStage = 0; JONG.open(); JONG.step(0.016); JONG.start(); const J = JONG.J, R = JONG.stage.three.renderer, malen = R.render; R.render = () => {}; let k = 0; while (J.n < 13 && k++ < 6000) { JONG.step(1 / 60); const M = JONG.M; if (!M || M.v > 0) continue; const w = J.task ? J.task.want(J.n + 1, J.last)[0] : ["foot", "knee", "head"][J.n % 3]; if (Math.abs(M.p.y - JONG.stage.three.ch.contacts[w].y) < 0.08) JONG.tap(w); } for (let i = 0; i < 26; i++) { if (i === 25) R.render = malen; JONG.step(1 / 60); } }); await shot(7);
    // 8 Kopf-Profil
    await page.evaluate(() => { JONG.J.n = 0; JONG.close(); S.uiStage = 2; openPanel("training"); openProfile(); }); await shot(8);
    await page.evaluate(() => { $("#prof-close").click(); });
    if (fmt === "phone69" && lang === "de") {
      /* Zahlschranke wie in der App (Store-Preis geladen), für den App-Review-Screenshot des Kaufs */
      await page.evaluate(() => { $("#trophies").hidden = true; S.full = false; S.settings.webFull = false; persist(); window.cordova = { platformId: "ios" }; iap.ready = true; iap.price = "0,99 €"; openPaywall(); document.activeElement.blur(); });
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, "review-paywall-de.png") });
    }
    await ctx.close();
    console.log(`${fmt} ${lang}: 8 Bilder`);
  }
  /* Vorstellungsgrafik 1024 × 500 */
  {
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
