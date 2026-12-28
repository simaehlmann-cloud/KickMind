/* KickMind – Ablauftest im echten Browser (läuft in beiden Workflows)
   Vorher im Repo-Ordner: python3 -m http.server 8765
   Dann:                  node smoketest.js
   Nur das 3D-Match:      NUR_MATCH=1 node smoketest.js
   Nur das freie Spiel:   NUR_SPIEL=1 node smoketest.js
   In vier Teilen:        TEILE=4 TEIL=0 node smoketest.js (dann TEIL=1, 2, 3)
   Prüft Start (Deutsch und Englisch), Anleitung, das Match in 3D, alle Mini-Spiele und
   Highlights, Spieltag gewinnen und verlieren, Tages-Challenge, Trophäen,
   Kabine, Vollversion in der App (gesperrt, Kaufseite, Elternfrage),
   Elternbereich, Spielstand-Code, Zurück-Taste, Pause beim App-Wechsel,
   Layout auf kleinen Displays, Rechtstexte und Namen ohne Code-Ausführung. */
"use strict";
const fs = require("fs");
const { chromium } = require("playwright");

const ROOT = process.env.BASE || "http://localhost:8765";
const APP = ROOT + "/www/index.html";
const SHOTS = "smoketest-shots";
let fehler = 0;
const ok = (c, m) => { if (c) console.log("✓ " + m); else { fehler++; console.error("✗ " + m); } };

/* TEIL=0 TEILE=4 node smoketest.js prüft nur jeden vierten Block, so laufen vier Teile nebeneinander */
const TEILE = +process.env.TEILE || 1, TEIL = +process.env.TEIL || 0; let block = 0;
const dran = () => block++ % TEILE === TEIL;

const GNAMES = { 18: "Abseitsfalle", 19: "Freistoß", 20: "Doppelpass", 21: "Trikot-Paare", 22: "Dribbel-Parcours" };
(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const errors = [];
  const watch = page => {
    page.on("pageerror", e => errors.push(String(e)));
    page.on("console", m => { if (m.type() === "error" && !/cordova\.js|404|Failed to load resource|WebGL|GPU stall/.test(m.text())) errors.push(m.text()); });
    page.on("dialog", d => { errors.push("Browser-Dialog: " + d.message()); d.dismiss(); });
  };
  const open = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: opts.viewport || { width: 390, height: 844 }, locale: opts.locale || "de-DE" });
    if (opts.app) await ctx.addInitScript(() => { window.cordova = { platformId: "android" }; }); // App-Hülle ohne Store
    const page = await ctx.newPage(); watch(page);
    await page.goto(APP);
    await page.evaluate(save => { localStorage.clear(); if (save) localStorage.setItem("kickmind.save", JSON.stringify(save)); }, opts.save ? { practiced: true, ...opts.save } : null);
    await page.goto(APP); await page.waitForTimeout(600);
    if (!opts.stick) await page.evaluate(() => { S.settings.stick = false; }); // die übrigen Blöcke spielen den Angriff mit Wischen
    return { ctx, page };
  };
  const noOverflow = async (page, label) => {
    const w = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(w <= 0, `${label}: kein waagerechtes Scrollen (${w}px)`);
  };
  const vis = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; }, sel);
  const sub = (page, name) => page.evaluate(n => { if (n) openPanel(n); else closePanel(); }, name);
  const txt = (page, sel) => page.evaluate(s => (document.querySelector(s) || {}).textContent || "", sel);
  /* Der Aufbau der 3D-Bühne dauert hier ohne Grafikkarte länger: warten, bis die Rivalen-Karte da ist */
  const rivalCard = page => page.waitForFunction(() => MATCH.active() && MATCH.ready() && !document.querySelector("#m-rival").hidden && document.querySelector("#load").hidden, null, { timeout: 30000 }).catch(() => {});
  /* Ganzen Spieltag über die Spiel-Schnittstelle gewinnen (jede Runde: Treffer, dann geschafft) */
  const winRun = page => page.evaluate(async () => {
    for (let r = 0; r < 12 && G.mode === "match" && (G.state === "intro" || G.state === "play"); r++) {
      if (G.state === "intro") beginPlay();
      for (let i = 0; i < 4 && G.state === "play"; i++) api.hit(0.9);
      if (G.state === "play") api.complete();
      await new Promise(res => setTimeout(res, 30));
    }
    return G.state;
  });

  /* Einen Bolzplatz-Spieltag im 3D-Match Schritt für Schritt durchspielen, ohne auf die Uhr zu warten.
     how: "win" trifft und hält alles, "lose" tut nichts, "draw" hält und verschießt alles */
  const play3d = (page, m, how, st = 0) => page.evaluate(async ([m, how, st]) => {
    window.requestAnimationFrame = () => 0; startRun({ mode: "match", st, m }); if (G.state !== "match") return "kein Match";
    MATCH.kickoff(); const M = MATCH, g = M.G, seen = {}; let n = 0, halb = 0, extra = false;
    while (M.active() && n++ < 30000) {
      seen[g.phase] = 1; extra = extra || g.extra;
      if (how !== "lose") {
        if (g.phase === "scan") g.look = Math.sin(g.t * 1.6) * 0.6;
        if (g.phase === "pass" && g.t > 0.3 && !M.blocker(g.lead[g.freeMate])) M.doPass(g.freeMate);
        if (g.phase === "takt" && g.hop > 0 && g.tapped == null && g.hopT >= M.lv.beat) g.tapped = 0;
        if (g.phase === "laufen" && g.step < g.path.length && g.t > 0.4 + g.step * 0.5) { const q = M.spots[g.path[g.step]], p = M.B.toScreen(q[0], 0, q[1]); M.tapSpot(p.x, p.y); }
        if (g.phase === "run" && g.t > 0.3) { if (how === "draw") M.doShot(0, 3.4); else { const x = [-2.7, 2.7].find((v) => M.judge(v, 0.8) === "goal"); if (x) M.doShot(x, 0.8); } }
        if (g.phase === "dribbel") { const f = g.drib.foes[g.drib.next]; if (f && f.st === 1 && !f.fake && f.t > 0.1 && f.now === f.side && !f.done) { f.done = true; M.doDodge(-f.side); } }
        if (g.phase === "frei" && g.t > 0.4) {
          let hit = null; if (how === "draw") hit = [0, 5.5, 0]; else for (const x of [-2.7, 2.7, -2.2, 2.2, 0]) for (const y of [0.6, 1.3, 1.9]) for (const c of [0, -2, 2, -2.6, 2.6]) if (!hit && M.judge(x, y, c) === "goal") hit = [x, y, c];
          if (hit) M.doShot(...hit);
        }
        if (g.phase === "kontra" && g.own.ft >= 0 && !g.own.dive) M.doDive(-g.own.side * 60, 0);
      }
      if (g.phase === "halbzeit") { M.step(1 / 60); halb++; $("#m-h-go").click(); }
      if (g.phase === "replay") g.rt += 1;
      M.step(1 / 60);
      const b = M.B && M.B.ball.position; if (b && !isFinite(b.x + b.y + b.z)) return "NaN in " + g.phase;
    }
    await new Promise((r) => setTimeout(r, how === "win" ? 3800 : 900));
    return { state: G.state, home: g.home, away: g.away, extra, seen: Object.keys(seen), halb, over: !$("#over").hidden, stars: S.career["s" + st + "m" + m] || 0, coins: S.coins, so: g.so && [g.so.h, g.so.a], plan: g.plan.join("") };
  }, [m, how, st]);

  /* ---------- Match in 3D am Bolzplatz ---------- */
  if (!process.env.NUR_SPIEL && dran()) {
    const { ctx, page } = await open();
    await page.waitForFunction(() => KM_MODELS.ready);
    await page.evaluate(() => { S.created = true; S.coins = 500; S.owned.push("b_street"); persist(); showScreen("start"); });
    const win = await play3d(page, 0, "win");
    ok(win.state === "won" && win.home === 3 && win.away === 0 && win.over && win.stars === 3, "Match gewonnen: 3:0, drei Sterne (" + JSON.stringify(win) + ")");
    ok(["scan", "pass", "fly", "run", "shot", "after", "replay", "takt", "kontra", "ende"].every((p) => win.seen.includes(p)), "Match durchläuft alle Phasen");
    ok(win.coins > 500 && await page.evaluate(() => { const d = JSON.parse(localStorage.getItem("kickmind.save")); return d.career.s0m0 === 3 && d.coins === S.coins && d.owned.includes("b_street"); }), "Match-Sieg gespeichert, Münzen und gekaufte Sachen bleiben");
    ok(/Toni Turbo/.test(await txt(page, "#over-coach")) && await txt(page, "#over-streak") === "3:0", "Auswertung zeigt Endstand und Spruch des Rivalen");
    const again = await play3d(page, 0, "lose");
    ok(again.state === "over" && again.away >= 1 && again.away <= 2 && again.stars === 3, "Niederlage: Gegentor (mit Konter höchstens zwei), frühere Sterne bleiben");
    const draw = await play3d(page, 1, "draw");
    ok(draw.extra && draw.home === 0 && draw.away === 0 && draw.state === "over" && !draw.stars && await page.evaluate(() => !matchUnlocked(0, 2)), "Unentschieden: ein Angriff Nachspielzeit, kein Stern");
    /* Alle fünf Kulissen: eigener Rivale, neue Szenen, Pokal mit Elfmeterschießen */
    await page.evaluate(() => { for (const s of STAGES) for (const m of s.matches) if (m.id !== "s0m1" && !m.pokal) S.career[m.id] = S.career[m.id] || 3; S.full = true; });
    for (let st = 1; st < 5; st++) {
      const m = st + 1, r = await play3d(page, m, "win", st), won = r.home > r.away && !r.away && r.state === "won";
      ok(won && ["dribbel", "frei"].every((p) => r.seen.includes(p) || !r.plan.includes(p === "frei" ? "F" : "X")) && new RegExp(await page.evaluate((s) => RIVALS[s].name, st)).test(await txt(page, "#over-coach")), `Kulisse ${st + 1}: eigener Rivale, Match gewonnen (${r.plan} ${r.home}:${r.away})`);
    }
    /* Abwechslung: gemischte Szenen, Konter nach Ballverlust, Reaktion auf den Spielstand, neue Startlagen */
    const mix = await page.evaluate(() => {
      const M = MATCH, g = M.G, sort = (p) => p.split("").sort().join(""), r = { gleich: true, doppelt: 0, folgen: new Set(), konter: 0, falsch: 0, platz: true, start: new Set() };
      startRun({ mode: "match", st: 0, m: 1 }); M.kickoff();
      MATCH_PLAN.forEach((K, st) => K.forEach((p, m) => { const lang = m >= LANG_AB, h = lang ? p.length / 2 : p.length; for (let i = 0; i < 40; i++) { const q = M.mische(p, lang); if (/(.)\1/.test(q)) r.doppelt++; if (sort(q.slice(0, h)) !== sort(p.slice(0, h)) || sort(q.slice(h)) !== sort(p.slice(h))) r.gleich = false; if (m === 1 && !st) r.folgen.add(q); } }));
      $("#m-quit").click();
      for (let i = 0; i < 40; i++) { /* nichts tun: jeder Angriff geht verloren */
        startRun({ mode: "match", st: 0, m: 1 }); M.kickoff(); const len = g.plan.length, T = g.plan.filter((k) => k === "T").length; let n = 0;
        while (M.active() && g.phase !== "ende" && n++ < 20000) { if (g.phase === "replay") g.rt += 1; M.step(1 / 30); }
        if (g.gegen) r.konter++; if (g.plan.length - len - (g.extra ? 1 : 0) > 1 || g.away > T + 1 || g.log.length !== g.plan.length) r.falsch++; $("#m-quit").click();
      }
      S.settings.stick = true; startRun({ mode: "match", st: 0, m: 1 }); M.kickoff(); g.plan[1] = "A";
      for (let i = 0; i < 80; i++) { g.last = i % 2 ? "save" : "miss"; g.home = i % 3; g.away = 1; M.scene(1); const h = g.hero.pos, d = Math.min(...M.opp.map((o) => Math.hypot(o.pos.x - h.x, o.pos.z - h.z))); r.start.add(Math.round(h.x) + "/" + Math.round(h.z)); if (d < 3 || Math.abs(h.x) > 13 || h.z > 33) r.platz = false; }
      const def = (h, a) => { g.home = h; g.away = a; M.scene(1); return M.lv.def; }; r.lage = def(2, 0) > def(0, 0) && def(0, 2) < def(0, 0); $("#m-quit").click(); S.settings.stick = false;
      return { ...r, folgen: r.folgen.size, start: [...r.start].sort() };
    });
    ok(mix.gleich && !mix.doppelt && mix.folgen > 3, "Szenen werden gemischt, nie zwei gleiche hintereinander " + JSON.stringify(mix));
    ok(mix.konter > 8 && !mix.falsch, "Ballverlust: manchmal ein Konter, höchstens einer je Halbzeit");
    ok(mix.platz && mix.start.length === 4 && mix.lage, "Angriffe starten in der Mitte, über beide Flügel und als Gegenstoß, der Rivale reagiert auf den Spielstand");
    /* Zwei Halbzeiten: Pause nach der Hälfte, Zwischenstand, dann weiter */
    const hz = await play3d(page, 6, "win", 0);
    ok(hz.halb === 1 && hz.state === "won" && hz.stars === 3 && hz.plan.length === 10, "Halbfinale: zwei Halbzeiten mit zehn Szenen " + JSON.stringify(hz));
    const hp = await page.evaluate(() => {
      startRun({ mode: "match", st: 0, m: 6 }); const M = MATCH, g = M.G, r = [!$("#m-r-event").hidden, g.plan.length === 10], min = []; M.kickoff(); let n = 0, last = -1;
      const lauf = (ende) => { while (g.phase !== ende && n++ < 40000) { if (g.n !== last) { last = g.n; if (!g.extra) min.push(parseInt($("#m-min").textContent)); } if (g.phase === "replay") g.rt += 1; M.step(1 / 30); } };
      lauf("halbzeit"); r.push(!$("#m-halb").hidden, $("#m-hud").hidden, $("#m-h-score").textContent === g.home + ":" + g.away);
      M.pause(true); r.push($("#m-halb").hidden, !$("#m-pause").hidden); M.weiter(); r.push(g.phase === "halbzeit"); M.pause(false); r.push(!$("#m-halb").hidden);
      $("#m-h-go").click(); r.push($("#m-halb").hidden, !$("#m-hud").hidden, g.half === 2, g.n === g.halb); lauf("ende"); r.push(min.every((x, i) => !i || x > min[i - 1]) && min[min.length - 1] < 90); $("#m-quit").click(); return [...r, min.join()];
    });
    ok(hp.slice(0, -1).every(Boolean), "Halbzeitpause: Zwischenstand, Pause-Fenster und zweite Halbzeit, Minuten steigen " + JSON.stringify(hp));
    const cup = await page.evaluate(() => { S.career.s4m6 = 3; delete S.career.s1m7; startRun({ mode: "match", st: 1, m: 7 }); return !!MATCH.G; }) && await play3d(page, 7, "draw", 1);
    ok(cup.so && cup.home === cup.away && !cup.extra && cup.so[0] === cup.so[1] && cup.so[0] === 0 && cup.state === "over", "Pokal unentschieden: Elfmeterschießen statt Nachspielzeit (" + JSON.stringify(cup.so) + " " + cup.plan.length + ")");
    ok(await page.evaluate(() => { for (const k of SKILL_IDS) S.skills[k].lvl = S.skills[k].top = 0; const a = SKILL_IDS.some((k) => MATCH.can(k)); for (const k of SKILL_IDS) S.skills[k].lvl = 4; return !a && SKILL_IDS.every((k) => MATCH.can(k)); }), "Kopftraining ab Stufe 5 schaltet je Fähigkeit einen Spielzug frei");
    ok(await page.evaluate(() => { startRun({ mode: "match", st: 0, m: 0 }); MATCH.kickoff(); const g = MATCH.G; g.plan[1] = "A"; MATCH.scene(1); g.look = 0; let n = 0; while (g.phase !== "run" && n++ < 3000) { if (g.phase === "pass" && !MATCH.blocker(g.lead[g.freeMate])) MATCH.doPass(g.freeMate); MATCH.step(1 / 60); } g.rush = true; n = 0; while (g.kz < 1.8 && g.phase === "run" && n++ < 300) MATCH.step(1 / 60); MATCH.doChip(); n = 0; while (g.phase === "shot" && n++ < 300) MATCH.step(1 / 60); const r = g.result; g.phase = "aus"; G.state = "menu"; return r === "goal"; }), "Lupfer über den herauskommenden Torwart trifft");
    await page.evaluate(() => { S.career.s0m1 = 1; for (const k of SKILL_IDS) S.skills[k].lvl = 0; });
    const corner = await play3d(page, 2, "win");
    ok(corner.seen.includes("merken") && corner.seen.includes("laufen") && corner.seen.includes("flanke") && corner.home >= 3, "Ecke: gemerkter Laufweg führt zum Abschluss");
    const irr = await page.evaluate(() => { startRun({ mode: "match", st: 0, m: 0 }); MATCH.kickoff(); const g = MATCH.G; g.plan[1] = "E"; MATCH.scene(1); const bis = (f) => { let n = 0; while (!f() && n++ < 2000) MATCH.step(1 / 60); }, tip = (i) => { const q = MATCH.spots[i], p = MATCH.B.toScreen(q[0], 0, q[1]); MATCH.tapSpot(p.x, p.y); }, falsch = () => tip([0, 1, 2, 3, 4].find((i) => i !== g.path[g.step] && i !== g.path[g.step - 1])), r = [];
      const los = () => { bis(() => g.phase === "laufen"); for (let i = 0; i < 20; i++) MATCH.step(1 / 60); }; los(); tip(g.path[0]); tip(g.path[0]); r.push(g.phase, g.step); falsch(); r.push(g.phase, g.step); los(); falsch(); r.push(g.phase, g.result); $("#m-quit").click(); return r.join(); });
    ok(irr === "laufen,1,merken,0,after,lost", "Ecke: Doppeltippen zählt nicht, erster Irrtum zeigt die Reihenfolge noch einmal (" + irr + ")");
    const dp = await page.evaluate(() => { startRun({ mode: "match", st: 0, m: 0 }); MATCH.kickoff(); const g = MATCH.G; g.plan[1] = "D"; MATCH.scene(1); const r = [], frueh = () => { let n = 0; while (!(g.hop > 0 && g.hopT > MATCH.lv.beat * 0.55) && n++ < 900) MATCH.step(1 / 60); g.tapped = g.hopT - MATCH.lv.beat; MATCH.step(1 / 60); };
      frueh(); r.push(g.phase, g.hop, g.again); frueh(); r.push(g.phase, g.result, !$("#m-task").hidden && $("#m-task-s").textContent.length > 10); $("#m-quit").click(); return r.join(); });
    ok(dp === "takt,0,true,after,lost,true", "Doppelpass: erster Irrtum startet neu, danach gibt es einen Tipp (" + dp + ")");
    const par = await page.evaluate(() => { startRun({ mode: "match", st: 0, m: 0 }); MATCH.kickoff(); const g = MATCH.G, r = []; for (const [x, y] of [[2.4, 1.75], [-2.3, 0.35], [0.3, 0.4]]) { g.plan[1] = "P"; MATCH.scene(1); for (let i = 0; i < 70; i++) MATCH.step(1 / 60); MATCH.doShot(x, y); const k = MATCH.keeper; let n = 0, tief = 0, flug = 0, ok = true, x0 = null, spr = 0;
        while (n++ < 130) { MATCH.step(1 / 60); if (k.act !== "hecht") continue; const h = k.pos.x - Math.sin(k.roll) * 0.8; if (x0 != null) spr = Math.max(spr, Math.abs(h - x0)); x0 = h; tief = Math.max(tief, k.jump.load); flug = Math.max(flug, k.lift); ok = ok && [k.pos.x, k.lift, k.roll].every(Number.isFinite) && k.lift >= 0; } r.push(ok && tief > 0.5 && spr < 0.2 && (Math.abs(x) < 1 || (flug > 0.15 && Math.abs(k.roll) > 1))); } $("#m-quit").click(); return r.join(); });
    ok(par === "true,true,true", "Torwart: geht in die Knie, springt ab und landet ohne Sprünge im Bild (" + par + ")");
    ok(await page.evaluate(() => HAIRSTYLES.every(([k]) => { const sc = new THREE.Scene(), f = new Kicker(sc, { hair: k }); let n = 0, good = true; f.root.traverse((m) => { if (!m.isMesh) return; const a = m.geometry.attributes.position.array; n += a.length / 9; for (let i = 0; i < a.length; i += 7) if (!Number.isFinite(a[i])) good = false; }); return good && n > 5000 && n < 60000; })), "Frisuren: alle acht gebaut, ohne Fehler und nicht zu schwer");
    const inf = await page.evaluate(() => { startRun({ mode: "match", st: 0, m: 0 }); MATCH.G.plan[0] = "A"; /* die Szenen sind gemischt */ MATCH.kickoff(); const g = MATCH.G, q = (x) => document.querySelectorAll(x).length, r = [g.info, !$("#m-info").hidden, q("#m-i-ex li") === SCENE_INFO[g.kind].length]; MATCH.frame(1 / 60, 0); const t = g.t; for (let i = 0; i < 30; i++) MATCH.frame(1 / 60, 0); r.push(g.t === t);
      MATCH.pause(true); r.push($("#m-info").hidden, q("#m-pause-ex li") > 1); MATCH.pause(false); r.push(!$("#m-info").hidden); $("#m-i-go").click(); MATCH.frame(1 / 60, 0); r.push(g.t > t, $("#m-info").hidden);
      g.plan[1] = g.kind; MATCH.scene(1); r.push(!g.info); g.plan[2] = "D"; MATCH.scene(2); r.push(g.info); $("#m-i-off").click(); r.push(!g.info, S.settings.info === false); g.plan[3] = "E"; MATCH.scene(3); r.push(!g.info); $("#m-quit").click(); S.settings.info = true;
      r.push(Object.keys(SCENE_NAME).every((k) => SCENE_INFO[k] && SCENE_INFO[k].every((e) => EN[e[1]]))); return r; });
    ok(inf.length === 15 && inf.every(Boolean), "Info-Karte vor jeder Aufgabe: Spiel wartet auf Los, in der Pause nachlesbar, abschaltbar (" + inf.map(Number).join("") + ")");
    const pz = await page.evaluate(() => { startRun({ mode: "match", st: 0, m: 0 }); MATCH.kickoff(); window.dispatchEvent(new Event("blur")); const a = MATCH.G.paused && !$("#m-pause").hidden, t = MATCH.G.t; MATCH.frame(1, 0); const still = MATCH.G.t === t; goBack(); const b = !MATCH.G.paused; goBack(); $("#m-quit").click(); return [a, still, b, G.state, !MATCH.active(), !!MATCH.B].join(); });
    ok(/^true,true,true,[a-z]+,true/.test(pz) && !(await vis(page, "#screen-match")), "Match pausiert beim App-Wechsel, Zurück setzt fort, Beenden führt hinaus (" + pz + ")");
    /* Zuschauer: jede Kulisse hat welche, alle Farbprogramme laufen (Shader-Fehler meldet der Browser sonst nur leise) */
    const fans = await page.evaluate(() => [0, 1, 2].map((st) => { const cv = document.createElement("canvas"), B = new Buehne(cv, STAGES[st].scene, figureOf(null).ball, "#1f6fd6"); B.resize(200, 360); B.hype.value = 1; B.render(); const pr = B.renderer.info.programs, namen = pr.map((p) => p.cacheKey), r = B.fans > 100 && B.fanRand.length > 0 && ["fan", "fan-umriss", "fan-tuch"].every((k) => namen.some((n) => n.split(",").includes(k))) && pr.every((p) => !p.diagnostics || p.diagnostics.runnable); B.dispose(); return r; }));
    ok(fans.every(Boolean), `Zuschauer auf Bolzplatz, Waldrand und im Stadion (${fans.join(", ")})`);
    /* Flüssig spielen: Obergrenze für Dreiecke, nichts wird erst mitten im Match übersetzt, die Sparautomatik schaltet richtig */
    const last = await page.evaluate(() => { startRun({ mode: "match", st: 0, m: 0 }); MATCH.kickoff(); const g = MATCH.G, B = MATCH.B, I = B.renderer.info, n = I.programs.length; let spaet = 0, tri = 0; for (const k of "AFX") { g.plan[1] = k; MATCH.scene(1); for (let i = 0; i < 150 && g.n === 1; i++) { MATCH.step(1 / 60); if (i % 25 === 0) { B.render(); tri = Math.max(tri, I.render.triangles); } } spaet = I.programs.length - n; } MATCH.close(); return [spaet, tri]; });
    ok(last[0] === 0 && last[1] < 300000, `Match: alle Effekte vor dem Anpfiff bereit (${last[0]} zu spät), ${Math.round(last[1] / 1000)}k Dreiecke`);
    const spar = await page.evaluate(() => { const lauf = (f) => { const m = { st: 0 }, s = new Spar(m, 4); for (let i = 0; i < 1500; i++) s.watch(f(i, m.st)); return m.st; }; return [lauf(() => 16.7), lauf((i) => (i % 30 ? 16.7 : 120)), lauf((i, st) => (st ? 16.7 : i % 3 ? 16.7 : 33.3)), lauf((i, st) => (st > 1 ? 16.7 : st ? 25 : 33.3)), lauf((i, st) => 45 - st * 5), lauf(() => 33.3)].join(); });
    ok(spar === "0,0,1,2,4,1", `Sparautomatik: greift bei Ruckeln, nicht bei einzelnen Hängern, und bleibt schön, wenn sie nichts bringt (${spar})`);
    const stufen = await page.evaluate(() => { startRun({ mode: "match", st: 0, m: 0 }); MATCH.kickoff(); const B = MATCH.B, I = B.renderer.info, alt = SPAR.match.st; B.stufe(0); B.render(); const n = I.programs.length; B.stufe(4); B.render(); const leer = !B.renderer.shadowMap.autoUpdate && !B.fanRand.some((o) => o.visible) && B.pr === 1; B.stufe(0); B.render(); const r = leer && B.renderer.shadowMap.autoUpdate && I.programs.length === n; B.stufe(alt); MATCH.close(); const t = startStage.three; if (!t) return r; const st = t.st; t.stufe(3); const s = !t.umriss.some((u) => u.visible); t.stufe(st); return r && s; });
    ok(stufen, "Sparstufen lassen sich ohne neue Farbprogramme ein- und ausschalten");
    const mood = await page.evaluate(() => { startRun({ mode: "match", st: 0, m: 0 }); MATCH.kickoff(); const g = MATCH.G; g.plan[1] = "T"; MATCH.scene(1); let n = 0; while (g.result !== "concede" && n++ < 3000) MATCH.step(1 / 60); const gast = MATCH.B.mood.k; for (let k = 0; k < 30; k++) MATCH.step(1 / 60); const v = MATCH.B.mood.uR.value.y; MATCH.scene(1); const weg = MATCH.B.mood.k === null; MATCH.close(); return [gast, v > 0.9, weg]; });
    ok(mood[0] === "gast" && mood[1] && mood[2], `Gegentor: Gäste-Fans jubeln, die nächste Szene beginnt ruhig (${mood.join(", ")})`);
    const heim = await page.evaluate(() => { const t = startStage.three; if (!t) return ["kein 3D"]; const I = t.renderer.info, z = () => { startStage.setVenue(2); t.renderer.render(t.scene, t.camera); return I.memory.geometries; }, runde = () => { startStage.setVenue(1); t.renderer.render(t.scene, t.camera); return z(); }; runde(); const a = runde(); runde(); const b = runde(), P = t.props; player.jersey = (player.jersey + 1) % 6; startStage.rebuild(); const neu = t.props !== P && t.fanCol === figureOf(null).jersey; startStage.celebrate("fist"); const j = t.mood.k; startStage.setVenue(0); return [a === b, neu, j === "heim", I.programs.every((p) => !p.diagnostics || p.diagnostics.runnable)]; });
    ok(heim.every((x) => x === true), `Startseite: Publikum in deiner Farbe, jubelt mit, kein Speicher bleibt liegen (${heim.join(", ")})`);
    /* Startseite: beide Füße, beide Knie und der Kopf kommen dran, das Körperteil ist beim Kontakt am Ball (3D und Silhouette), und der Ball fliegt nicht durch den Kopf (0,25 + 0,15) */
    const jonglage = await page.evaluate(() => [startStage.three, startStage.sil].map((R) => {
      if (!R) return "fehlt"; const J = R.J, da = new Set(), malen = R.renderer ? R.renderer.render : null, w0 = R.w; let weit = 0, doppelt = 0, frei = 9, letzter = "";
      if (malen) R.renderer.render = () => {}; else { R.draw = () => {}; if (!R.w) R.resize(390, 500, 1); } R.reset();
      for (let i = 0; i < 60 * 90; i++) {
        const t = J.arc.next.part;
        if (J.arc.dur - J.arc.t <= 1 / 60) {
          da.add(t); if (/foot|knee|thigh/.test(t)) { const bein = /2$/.test(t); if (bein === letzter) doppelt++; letzter = bein; }
          if (R.ch) { if (t !== "head") { R.ch.root.updateMatrixWorld(true); const m = R.ch.M[t].getWorldPosition(new THREE.Vector3()); m.y += R.BALL_R; weit = Math.max(weit, m.distanceTo(R.ch.contacts[t])); } }
          else if (/^foot|^knee/.test(t)) { const j = R.joints(), p = { foot: j.rAnkle, foot2: j.lAnkle, knee: j.rKnee, knee2: j.lKnee }[t], c = R.contactPos(t); weit = Math.max(weit, Math.hypot(p.x - c.x, p.y - c.y) / R.u / 100); }
        }
        R.frame(1 / 60, () => {});
        if (R.ch && J.s() > 0.08 && J.s() < 0.92) { R.ch.root.updateMatrixWorld(true); frei = Math.min(frei, R.ch.head.getWorldPosition(new THREE.Vector3()).distanceTo(R.ball.position)); }
      }
      if (malen) R.renderer.render = malen; else { delete R.draw; if (!w0) R.w = 0; } R.reset();
      const alle = ["foot", "foot2", "knee", "knee2", "head"].every((p) => da.has(p));
      return alle && doppelt === 0 && weit < (R.ch ? 0.05 : 0.2) && frei > 0.39 ? true : [...da].join("/") + " doppelt " + doppelt + " Abstand " + weit.toFixed(3) + " Kopf frei " + frei.toFixed(3);
    }));
    ok(jonglage.every((x) => x === true), `Startseite: Ball abwechselnd mit beiden Füßen, Knien und Kopf (${jonglage.join(", ")})`);
    ok(await page.evaluate(() => { startRun({ mode: "match", st: 0, m: 0 }); MATCH.B.renderer.domElement.dispatchEvent(new Event("webglcontextlost", { cancelable: true })); return !MATCH.active() && !MATCH.on && !MATCH.B && (G.state === "intro" || !$("#coach").hidden); }), "Grafik fällt aus: der Spieltag läuft mit Mini-Spielen weiter");
    await ctx.close();
  }
  if (process.env.NUR_MATCH) { ok(errors.length === 0, "Keine Fehler in der Konsole " + errors.join(" | ")); await browser.close(); process.exit(fehler ? 1 : 0); }

  /* Freies Spiel (spiel.js): Freundschaftsspiel, Karriere ab Spieltag 7, Pokalfinale */
  if (dran()) {
    const career = {}; for (let st = 0; st < 5; st++) for (let m = 0; m < 8; m++) career[`s${st}m${m}`] = 2; delete career.s0m7;
    const { ctx, page } = await open({ app: true, stick: true, save: { v: 2, created: true, tutorialDone: true, career, player: { name: "Tester", look: "3d" }, stats: { games: 9 } } });
    await page.evaluate(() => {
      window.eng = 0; const echt = rollEvent; rollEvent = () => window.ereignis || null; // Regen und Derby nur auf Wunsch
      /* Endstand vorgeben: kurz vor dem Abpfiff jeder Halbzeit weiterlaufen lassen */
      window.bisEnde = (h, a, tor) => {
        const M = SPIEL, g = M.G, weg = []; let n = 0; $("#s-go").click(); g.stand = [0, 0];
        while (M.active() && n++ < 20000) {
          if (g.phase === "halb") { weg.push($("#s-day").textContent + " " + $("#s-h").textContent + " " + ($("#s-back").hidden ? "" : $("#s-back").textContent)); $("#s-go").click(); continue; }
          if (g.phase === "ende") { weg.push($("#s-day").textContent + " " + $("#s-h").textContent); $("#s-go").click(); break; }
          if (g.phase === "spiel" && g.half < 3) { g.stand[0] = g.half > 1 ? h : 0; g.stand[1] = g.half > 1 ? a : 0; g.uhr = 200; }
          if (g.phase === "spiel" && g.half === 3) { g.ruh = null; const b = M.b, z = tor ? M.L + 0.1 : -0.1; b.own = b.zu = b.schuss = null; b.hand = false; b.last = M.team[tor][3]; Object.assign(b, { x: 0, y: 0.3, z, vx: 0, vz: tor ? 9 : -9 }); }
          M.step(1 / 30);
        }
        return weg.join("|");
      };
    });
    /* Gratis: ein Gegner auf Leicht, alles andere führt zur Vollversion */
    await page.evaluate(() => { S.freund = { st: 3, lv: 2, n: 0, w: 0 }; renderStart(); });
    await page.click('.tile[data-panel="freund"]');
    const fr = await page.evaluate(() => { const r = [isFull(), document.querySelectorAll("#fs-gegner .fs-zu").length, $("#fs-gegner [aria-pressed=true] b").textContent, $("#fs-stufe [aria-pressed=true]").textContent, $("#tile-freund").textContent]; $("#fs-gegner [data-st='2']").click(); r.push(!$("#paywall").hidden); closePaywall(); $("#fs-stufe [data-lv='2']").click(); r.push(!$("#paywall").hidden); closePaywall(); return r; });
    ok(fr.join() === "false,4,Toni Turbo,Leicht,gegen Toni Turbo, Leicht,true,true", "Freundschaftsspiel gratis: Toni Turbo auf Leicht, der Rest mit Schloss (" + fr + ")");
    await page.click("#btn-freund"); await page.waitForFunction(() => SPIEL.active() && $("#load").hidden, null, { timeout: 30000 });
    const f1 = await page.evaluate(() => { const c = S.coins, r = [$("#s-h").textContent, SPIEL.B.sceneId === STAGES[0].scene, S.freund.st]; r.push(bisEnde(3, 1)); r.push(S.coins - c, S.freund.n, S.freund.w, !$("#fin").hidden, $("#fin-score").textContent, !$("#panel").hidden, G.state, Object.keys(S.career).length); return r; });
    ok(f1.join() === "Toni Turbo,true,3,Halbzeit 0:0 Spiel beenden|Sieg! 3:1,5,1,1,true,3:1,true,menu,39", "Freundschaftsspiel: Sieg bringt 5 Münzen, Karriere bleibt unberührt (" + f1 + ")");
    const f2 = await page.evaluate(() => { const c = S.coins, r = []; $("#fin").hidden = true; FREUND.play(); r.push(bisEnde(2, 2)); r.push($("#fin-title").textContent, S.coins - c, S.freund.n); $("#fin").hidden = true; FREUND.play(); goBack(); r.push(SPIEL.active(), !$("#panel").hidden, S.freund.n); FREUND.play(); $("#s-go").click(); for (let i = 0; i < 30; i++) SPIEL.step(1 / 30); onBackButton(); r.push(SPIEL.G.paused, !!$("#s-fx button")); onBackButton(); r.push(SPIEL.G.paused); window.dispatchEvent(new Event("blur")); r.push(SPIEL.G.paused); $("#s-wechsel [data-v='0']").click(); r.push(S.settings.wechsel); $("#s-wechsel [data-v='1']").click(); $("#s-back").click(); r.push(SPIEL.active(), !!$("#s-box"), S.freund.n, G.state); return r; });
    ok(f2.join() === "Halbzeit 0:0 Spiel beenden|Unentschieden 2:2,Unentschieden,0,2,false,true,2,true,true,false,true,false,false,false,2,menu", "Freundschaftsspiel: Remis, Zurück-Taste, Pause, Abbruch zählt nicht (" + f2 + ")");
    const f3 = await page.evaluate(() => { S.full = true; const r = [], c = S.coins; for (let st = 0; st < 5; st++) { FREUND.waehle({ st, lv: st % 3 }); $("#fin").hidden = true; FREUND.play(); r.push($("#s-h").textContent === RIVALS[st].name && SPIEL.B.sceneId === STAGES[st].scene); if (st === 4) { r.push(!$("#s-box").hidden); bisEnde(1, 0); } else SPIEL.back(); } r.push(document.querySelectorAll(".fs-zu").length === 0, S.coins - c === 10); $("#fin").hidden = true; return r; });
    ok(f3.every(Boolean), "Freundschaftsspiel mit Vollversion: alle fünf Rivalen in ihrer Kulisse (" + f3 + ")");
    /* Käfig und Halle: kleines Feld, Bande statt Aus, Halle nur in der Vollversion */
    const o1 = await page.evaluate(() => { S.full = false; S.freund.ort = 2; openPanel("freund"); const r = [document.querySelectorAll("#fs-ort .fs-zu, #fs-ort [data-ort]").length >= 3, FREUND.wahl().ort]; $("#fs-ort [data-ort='2']").click(); r.push(!$("#paywall").hidden, FREUND.wahl().ort); closePaywall(); $("#fs-ort [data-ort='1']").click(); r.push(S.freund.ort, FREUND.wahl().ort); FREUND.play(); r.push(SPIEL.W, SPIEL.L, SPIEL.B.sceneId, SPIEL.team.map((t) => t.filter(Boolean).length).join("+")); SPIEL.back(); S.full = true; FREUND.waehle({ ort: 2 }); FREUND.play(); r.push(SPIEL.W, SPIEL.B.sceneId); SPIEL.back(); return r; });
    ok(o1.join() === "true,0,true,0,1,1,8.5,28,5,4+4,9.5,6", "Käfig gratis, Halle mit Schloss, drei gegen drei plus Torwart (" + o1 + ")");
    const o2 = await page.evaluate(() => { const r = []; for (const ort of [1, 2]) { FREUND.waehle({ ort }); FREUND.play(); $("#s-go").click(); const M = SPIEL, g = M.G; let ab = 0, aus = 0, nan = 0, n = 0, wdh = 0, halb = 0;
      const frei = () => { g.ruh = null; M.b.own = M.b.zu = M.b.schuss = null; M.b.hand = false; };
      /* Schuss an die Seitenwand und neben das Tor: beide kommen zurück */
      for (const v of [{ x: M.W - 1, z: M.L / 2, vx: 14, vz: 0 }, { x: M.W - 1.5, z: 2, vx: 0, vz: -14 }]) { while (g.phase !== "spiel") M.step(1 / 30); frei(); for (const t of M.team) for (const p of t) if (p) p.k.pos.set(0, 0, M.L / 2 + 3); Object.assign(M.b, { y: 0.3, vy: 0 }, v); for (let i = 0; i < 6; i++) M.step(1 / 30); r.push(v.vx ? M.b.vx < 0 : M.b.vz > 0, g.phase); }
      while (g.phase !== "ende" && n++ < 14000) { if (g.phase === "halb") { halb++; $("#s-go").click(); } if (g.phase === "wdh") wdh++; M.step(1 / 30); if (M.b.ab) ab++; if (!isFinite(M.b.x + M.b.y + M.b.z)) nan++; if (g.phase === "spiel" && (Math.abs(M.b.x) > M.W + 0.3 || M.b.z < -2.5 || M.b.z > M.L + 2.5 || (g.ruh && g.ruh.art !== "anstoss" && g.ruh.art))) aus++; }
      r.push(g.phase, ab > 0, aus, nan, halb, wdh > 0); SPIEL.back(); $("#fin").hidden = true; } return r; });
    ok(o2.join() === Array(2).fill("true,spiel,true,spiel,ende,true,0,0,1,true").join(), "Käfig und Halle: Ball prallt ab, nie Einwurf oder Ecke, Spiel läuft durch (" + o2 + ")");
    /* Wiederholung nach dem Tor: läuft, lässt sich anhalten und überspringen, das Spiel geht danach weiter */
    const o3 = await page.evaluate(() => { const r = []; for (const ort of [0, 1]) { FREUND.waehle({ ort }); FREUND.play(); $("#s-go").click(); const M = SPIEL, g = M.G; for (let i = 0; i < 60; i++) M.step(1 / 30); const tor = () => { g.ruh = null; M.b.own = M.b.zu = M.b.schuss = null; M.b.hand = false; M.b.last = M.team[0][3]; Object.assign(M.b, { x: 0, y: 0.3, z: -0.1, vx: 0, vz: -9 }); let n = 0; while (g.phase !== "wdh" && n++ < 200) M.step(1 / 30); }; tor(); r.push(g.phase, $("#s-wdh").hidden, g.stand[0]); const uhr = g.uhr; let n = 0; while (g.phase === "wdh" && n++ < 400) { if (n === 5) { M.pause(); const t = g.rt; M.frame(1 / 30, 0); r.push(g.rt === t); onBackButton(); } M.step(1 / 30); } r.push(g.phase, n > 60 && n < 250, g.uhr === uhr, $("#s-wdh").hidden, M.team.every((t) => t.every((p) => !p || p.k.root.visible))); while (g.phase !== "spiel") M.step(1 / 30); tor(); for (let i = 0; i < 24; i++) M.step(1 / 30); $("#s-box").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); M.step(1 / 30); r.push(g.phase !== "wdh", g.stand[0]); SPIEL.pause(); $("#s-back").click(); } FREUND.waehle({ ort: 0 }); return r; });
    ok(o3.join() === Array(2).fill("wdh,false,1,true,spiel,true,true,true,true,true,2").join(), "Tor-Wiederholung läuft, hält in der Pause an und lässt sich überspringen (" + o3 + ")");
    /* Karriere: Spieltag 7 und 8 am Stück, davor Szenen */
    const k = await page.evaluate(() => { const r = []; startRun({ mode: "match", st: 0, m: 5 }); r.push(MATCH.active(), SPIEL.active()); G.state = "menu"; delete S.career.s0m6; startRun({ mode: "match", st: 0, m: 6 }); r.push(MATCH.active(), SPIEL.active(), $("#s-day").textContent); r.push(bisEnde(2, 1)); r.push(starsOf("s0m6"), G.state, !ui.over.hidden, $("#over-streak").textContent, document.querySelectorAll("#over-crit .ok").length); return r; });
    ok(k.join() === "true,false,false,true,Spieltag 7,Halbzeit 0:0 Spiel beenden|Sieg! 2:1,2,won,true,2:1,2", "Karriere: Halbfinale als freies Spiel mit zwei Sternen (" + k + ")");
    const p = await page.evaluate(async () => { const r = []; startRun({ mode: "match", st: 0, m: 7 }); r.push(bisEnde(1, 1, 0)); r.push(starsOf("s0m7"), G.state, G.m3.late, !$("#cup-fx").hidden); await new Promise((z) => setTimeout(z, 3200)); hideCup(); window.ereignis = { kind: "derby" }; startRun({ mode: "match", st: 1, m: 7 }); r.push($("#s-perk").textContent.includes("Derby")); r.push(bisEnde(0, 0, 1)); r.push(G.state, $("#t-over").textContent); window.ereignis = null; return r; });
    ok(p.join() === "Halbzeit 0:0 Spiel beenden|Verlängerung 1:1 Spiel beenden|Sieg! 2:1,2,won,true,true,true,Halbzeit 0:0 Spiel beenden|Verlängerung 0:0 Spiel beenden|Verloren 0:1,over,Knapp verloren", "Pokalspiel: Gleichstand geht in die Verlängerung, das nächste Tor entscheidet (" + p + ")");
    const q = await page.evaluate(() => { const r = []; S.career.s0m6 = 2; startRun({ mode: "match", st: 0, m: 6 }); $("#s-back").click(); r.push(G.state, !ui.start.hidden); S.settings.stick = false; startRun({ mode: "match", st: 0, m: 6 }); r.push(MATCH.active(), SPIEL.active(), MATCH.G.plan.length); S.settings.stick = true; G.state = "menu"; showScreen("start"); return r; });
    ok(q.join() === "menu,true,true,false,10", "Karriere: vor dem Anpfiff zurück ohne Ergebnis, beim Wischen bleiben die Szenen (" + q + ")");
    /* Pokalfinale */
    const c = await page.evaluate(() => { S.liga.res = Array(6).fill([1, 0]); POKAL.neu(); S.pokal.res = [[1, 0, 1], [1, 0, 1]]; openPanel("mehr"); const r = [$("#pokal-next").textContent.includes("nächste Tor")], c0 = S.coins; POKAL.play(); r.push(SPIEL.active(), $("#s-day").textContent); bisEnde(0, 0, 0); r.push(JSON.stringify(S.pokal.res[2]), S.pokal.siege, S.coins - c0 >= 150, $("#fin-title").textContent); $("#fin").hidden = true; POKAL.neu(); S.pokal.res = [[1, 0, 1], [1, 0, 1]]; POKAL.play(); SPIEL.back(); r.push(S.pokal.res.length); POKAL.play(); $("#s-go").click(); SPIEL.step(1 / 30); SPIEL.pause(); $("#s-back").click(); r.push(JSON.stringify(S.pokal.res[2])); $("#fin").hidden = true; return r; });
    ok(c.join() === "true,true,Pokal, Finale,[1,0,1],1,true,Pokalsieger!,2,[0,3,0]", "Pokalfinale als freies Spiel: Sieg in der Verlängerung, Abbruch zählt als Niederlage (" + c + ")");
    /* Ganzes Spiel ohne Eingabe: läuft durch, nichts bleibt hängen */
    const g = await page.evaluate(() => { FREUND.play(); $("#s-go").click(); const g = SPIEL.G; let n = 0, nan = 0, steht = 0, lang = 0, x = 0, z = 0; while (g.phase !== "ende" && n++ < 18000) { if (g.phase === "halb") $("#s-go").click(); SPIEL.step(1 / 30); const b = SPIEL.b; if (!isFinite(b.x + b.y + b.z)) nan++; steht = g.phase === "spiel" && Math.hypot(b.x - x, b.z - z) < 0.02 ? steht + 1 : 0; lang = Math.max(lang, steht); x = b.x; z = b.z; } const r = [g.phase, nan, lang < 300, g.stand[1] > 0]; SPIEL.back(); $("#fin").hidden = true; return r; });
    ok(g.join() === "ende,0,true,true", "Freies Spiel ohne Eingabe läuft bis zum Abpfiff durch (" + g + ")");
    /* 3D fällt aus: die Karriere geht mit Mini-Spielen weiter */
    const x = await page.evaluate(() => { startRun({ mode: "match", st: 0, m: 6 }); $("#s-box canvas").dispatchEvent(new Event("webglcontextlost")); const r = [SPIEL.active(), MATCH.on, G.state !== "menu", !ui.game.hidden]; MATCH.on = true; return r; });
    ok(x.join() === "false,false,true,true", "3D-Ausfall im freien Spiel: weiter mit Mini-Spielen (" + x + ")");
    await ctx.close();
  }

  if (process.env.NUR_SPIEL) { ok(errors.length === 0, "Keine Fehler in der Konsole " + errors.join(" | ")); await browser.close(); process.exit(fehler ? 1 : 0); }

  /* ---------- Liga, Familien-Duell, Jonglieren ---------- */
  if (dran()) {
    const { ctx, page } = await open({ save: { tutorialDone: true, coins: 100, settings: { pauseMin: 0 } } });
    await page.waitForFunction(() => KM_MODELS.ready); await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
    ok(await page.evaluate(() => { const seen = new Set(); for (let r = 0; r < 7; r++) { const p = LIGA.pairs(r).flat(); if (new Set(p).size !== 8) return false; seen.add(LIGA.foe(r)); } return seen.size === 7; }), "Liga: jeder spielt genau einmal gegen jeden");
    /* Match bis zum Ende laufen lassen; how: 1 trifft, 0 tut nichts */
    await page.evaluate(() => { window.bis = (how) => { MATCH.kickoff(); const M = MATCH, g = M.G; let n = 0; while (M.active() && n++ < 40000) {
      if (how) {
        if (g.phase === "scan") g.look = Math.sin(g.t * 1.6) * 0.6; if (g.phase === "pass" && g.t > 0.3 && !M.blocker(g.lead[g.freeMate])) M.doPass(g.freeMate);
        if (g.phase === "takt" && g.hop > 0 && g.tapped == null && g.hopT >= M.lv.beat) g.tapped = 0;
        if (g.phase === "laufen" && g.step < g.path.length && g.t > 0.4 + g.step * 0.5) { const q = M.spots[g.path[g.step]], p = M.B.toScreen(q[0], 0, q[1]); M.tapSpot(p.x, p.y); }
        if (g.phase === "run" && g.t > 0.3) { const x = [-2.7, 2.7].find((v) => M.judge(v, 0.8) === "goal"); if (x) M.doShot(x, 0.8); }
        if (g.phase === "dribbel") { const f = g.drib.foes[g.drib.next]; if (f && f.st === 1 && !f.fake && f.t > 0.1 && !f.done) { f.done = true; M.doDodge(-f.side); } }
        if (g.phase === "frei" && g.t > 0.4) { let hit = null; for (const x of [-2.7, 2.7, -2.2, 2.2]) for (const y of [0.6, 1.3, 1.9]) for (const c of [0, -2, 2, -2.6, 2.6]) if (!hit && M.judge(x, y, c) === "goal") hit = [x, y, c]; if (hit) M.doShot(...hit); }
        if (g.phase === "kontra" && g.own.ft >= 0 && !g.own.dive) M.doDive(-g.own.side * 60, 0);
      }
      if (g.phase === "halbzeit") M.weiter();
      if (g.phase === "replay") g.rt += 1; M.step(1 / 60); } return n < 40000; }; });
    await sub(page, "mehr"); ok(await vis(page, "#liga-tab") && await page.evaluate(() => $("#liga-tab").children.length === 8), "Liga: Tabelle mit acht Teams");
    const l1 = await page.evaluate(() => { LIGA.play(); const c = S.coins; bis(1); return { fin: !$("#fin").hidden, res: S.liga.res.length, plus: S.coins - c, sum: LIGA.table().reduce((a, t) => a + t.n, 0), gf: LIGA.table().reduce((a, t) => a + t.f - t.a, 0), stars: totalStars() }; });
    ok(l1.fin && l1.res === 1 && l1.plus === 20 && l1.sum === 8 && l1.gf === 0 && l1.stars === 0, "Liga: Sieg zählt in der Tabelle, 20 Münzen, keine Karriere-Sterne " + JSON.stringify(l1));
    const l2 = await page.evaluate(() => { for (let k = 0; k < 6; k++) { S.liga.res = S.liga.res.length < 6 ? [...S.liga.res, [5, 0]] : S.liga.res; } const d = S.liga.div; $("#fin").hidden = true; LIGA.play(); bis(1); return [d, S.liga.div, S.liga.res.length, S.liga.ups, !!S.trophies.liga_up, $("#fin-sub").textContent]; });
    ok(l2.slice(0, 5).join() === "0,1,0,1,true", "Liga: Saisonende mit Aufstieg und neuer Saison (" + l2[5] + ")");
    ok(await page.evaluate(() => { const d = JSON.parse(localStorage.getItem("kickmind.save")); return sanitize(d).liga.div === 1 && sanitize({ liga: { div: 9, res: "x" }, jong: null }).liga.div === 2; }), "Liga: Stand gespeichert, kaputte Daten abgefangen");
    /* Pokal: Runden öffnen nach Spieltag 2, 4 und 6, Niederlage heißt raus, neuer Pokal je Saison */
    const po = await page.evaluate(() => {
      $("#fin").hidden = true; S.liga.div = 0; S.liga.res = [[1, 0]]; POKAL.neu(); const zu = POKAL.offen(); S.liga.res.push([1, 0]); const auf = POKAL.offen(), out = [];
      S.liga.res = Array(6).fill([1, 0]); const c0 = S.coins, w0 = S.woche.c.liga || 0; let ok = true;
      for (let r = 0; r < 3; r++) { const g = POKAL.gegner(); openPanel("mehr"); ok = ok && !$("#btn-pokal").disabled; POKAL.play(); const day = $("#m-r-day").textContent; bis(1); const T = POKAL.baum(); out.push(day); ok = ok && T[r][0].w === 0 && T[r][0].y === g && T[r].every((m) => m.w === m.x || m.w === m.y) && !$("#fin").hidden; $("#fin").hidden = true; }
      const res = { zu, auf, ok, out: out.join("|"), siege: S.pokal.siege, da: S.owned.includes("a_medal"), plus: S.coins - c0, liga: (S.woche.c.liga || 0) - w0, fertig: POKAL.fertig() }; POKAL.saisonEnde(); res.neu = S.pokal.res.length === 0 && !S.pokal.frei; return res; });
    ok(!po.zu && po.auf && po.ok && po.out === "Pokal, Viertelfinale|Pokal, Halbfinale|Pokal, Finale" && po.siege === 1 && po.da && po.plus >= 215 && po.liga === 3 && po.fertig && po.neu, "Pokal: drei Siege, Medaille, nächste Saison neu " + JSON.stringify(po));
    const pr = await page.evaluate(() => { S.liga.res = [[1, 0], [1, 0]]; POKAL.neu(); POKAL.play(); bis(0); const raus = POKAL.raus(), T = POKAL.baum(), t = $("#fin-title").textContent; $("#fin").hidden = true; openPanel("mehr"); const zu = $("#btn-pokal").disabled; POKAL.neu(); S.pokal.res = [[2, 1, 1]]; POKAL.saisonEnde(); S.liga.res = []; const frei = POKAL.offen() && S.pokal.res.length === 1; POKAL.play(); bis(0); $("#fin").hidden = true; return { raus, zu, t, voll: T[2][0].w != null && T[2][0].w !== 0, frei, neu: S.pokal.res.length === 0 && !S.pokal.frei }; });
    ok(pr.raus && pr.zu && pr.t === "Ausgeschieden" && pr.voll && pr.frei && pr.neu, "Pokal: Niederlage, Baum läuft weiter, alter Pokal darf zu Ende gespielt werden " + JSON.stringify(pr));
    ok(await page.evaluate(() => { for (let s = 1; s < 400; s++) { S.pokal.seed = s; S.pokal.res = [[1, 0, 1], [1, 1, 1]]; const g = POKAL.gegner(); S.pokal.res.push([0, 1, 0]); const T = POKAL.baum(); if (!(g > 0) || T[2][0].y !== g || T[2][0].w !== g || new Set(T[0].flatMap((m) => [m.x, m.y])).size !== 8) return false; } POKAL.neu(); return true; }), "Pokal: 400 Auslosungen stimmen, Gegner bleibt nach dem Spiel derselbe");
    /* Klang: alle Aufnahmen lassen sich entpacken, Schleifen lang genug, sparsam und passend zum Moment */
    const kl = await page.evaluate(async () => {
      audio.setOn(true); audio.setFx(true); audio.setMusic(true); audio.unlock(); const B = audio.dev.bank, K = Object.keys(AUFNAHMEN), t0 = performance.now();
      while (K.some((k) => !B[k]) && performance.now() - t0 < 15000) await new Promise((r) => setTimeout(r, 50));
      const schlecht = K.filter((k) => { if (!B[k]) return true; const d = B[k].getChannelData(0); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); return !(m > 0.15 && m <= 1.05); });
      for (const [k, l] of Object.entries(audio.dev.SCHLEIFE)) if (B[k].duration < l + 0.1) schlecht.push("Schleife " + k); for (const J of Object.values(audio.dev.STUECK)) if (!B[J.f]) schlecht.push("Stück " + J.f);
      const want = []; $("#fin-close").click(); openPanel("training"); want.push(audio.dev.want); closePanel(); S.liga.res = [[1, 0], [1, 0]]; POKAL.neu(); POKAL.play(); want.push(audio.dev.want, audio.crowdOn()); MATCH.kickoff(); want.push(audio.crowdOn()); MATCH.G.phase = "ende"; bis(0); $("#fin").hidden = true;
      let n = 0; const st0 = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { n++; return st0.apply(this, a); }; let ms = 0;
      const chor0 = []; AudioBufferSourceNode.prototype.start = function (...a) { n++; chor0.push(this.buffer); return st0.apply(this, a); };
      for (let st = 0; st < 5; st++) { audio.crowdStart(STAGES[st].crowd, st, st === 3); audio.clap(); n = 0; for (let i = 0; i < 5; i++) { const t = performance.now(); audio.goal(); audio.conceded(); audio.miss(); ms = Math.max(ms, performance.now() - t); } want.push(n); audio.crowdStop(); await new Promise((r) => setTimeout(r, 10)); } AudioBufferSourceNode.prototype.start = st0;
      want.push(audio.crowdOn()); const klatscht = chor0.includes(audio.dev.bank.klatschen) && !chor0.includes(audio.dev.bank.tor_klein);
      let letzte = null; AudioBufferSourceNode.prototype.start = function (...a) { letzte = this; return st0.apply(this, a); }; audio.music("sieg"); const spielt = audio.dev.playing; letzte.onended(); AudioBufferSourceNode.prototype.start = st0; const ruhe = [spielt, audio.dev.playing, audio.dev.want, audio.dev.pause].join(); audio.setMusic(false); want.push(audio.dev.playing); back("mehr"); return { schlecht, klatscht, ruhe, want: want.join(), ms: Math.round(ms) }; });
    ok(!kl.schlecht.length && kl.klatscht && kl.ruhe === "sieg,,titel,true" && kl.want.startsWith("titel,,true,true,") && kl.want.endsWith(",false,") && kl.ms < 30, "Klang: Aufnahmen entpackt, Musik je Moment, ein Tor hält das Bild nicht auf " + JSON.stringify(kl));
    ok(kl.want.split(",").slice(4, 9).every((x) => +x >= 10 && +x <= 12), "Klang: Jubel und „Ohhh“ stapeln sich nicht (5 Tore, 5 Gegentore: 10-mal Netz, je höchstens ein Ruf)");
    /* Wochenziele */
    const wz = await page.evaluate(() => {
      const ids = new Set(), d = new Date(2026, 0, 5); let gut = true; for (let w = 0; w < 60; w++) { const a = WOCHE.montag(d), so = new Date(d); so.setDate(so.getDate() + 6); so.setHours(23, 59); gut = gut && WOCHE.montag(so) === a && new Date(a + "T12:00").getDay() === 1; const z = WOCHE.waehle(a, true), o = WOCHE.waehle(a, false); z.forEach((x) => ids.add(x)); gut = gut && z.length === 3 && o.every((x) => !WOCHEN_ZIELE.find((q) => q.id === x).d3); d.setDate(d.getDate() + 7); }
      S.woche = defaultSave().woche; WOCHE.stand(); const n0 = S.woche.n, c0 = S.coins, viel = Object.fromEntries(WOCHEN_ZIELE.map((z) => [z.key, z.n])); WOCHE.add(viel); const c1 = S.coins; WOCHE.add(viel); const c2 = S.coins; openPanel("woche");
      const r = { alle: ids.size === WOCHEN_ZIELE.length, gut, n: S.woche.n - n0, c: c1 - c0, doppelt: c2 - c1, da: S.owned.includes("a_ziel"), li: $("#woche-list").querySelectorAll(".ok").length };
      S.woche.id = "2020-01-06"; WOCHE.stand(); r.neu = S.woche.n === 3 && S.woche.ok.join("") === "000" && !Object.keys(S.woche.c).length; WOCHE.add({ tore: 2 }); const s = sanitize(JSON.parse(JSON.stringify(S))); r.save = JSON.stringify(s.woche) === JSON.stringify(S.woche) && JSON.stringify(s.pokal) === JSON.stringify(S.pokal);
      const k = sanitize({ woche: { id: "x", z: ["a"], n: -5 }, pokal: { res: [[1, 0, 1], "x", [3, 0, 1]], siege: "viel" } }); r.kaputt = k.woche.id === "" && k.woche.n === 0 && k.pokal.res.length === 1 && k.pokal.siege === 0; return r; });
    ok(wz.alle && wz.gut && wz.n === 3 && wz.c === 150 && wz.doppelt === 0 && wz.da && wz.li === 3 && wz.neu && wz.save && wz.kaputt, "Wochenziele: Auswahl, Belohnung nur einmal, neue Woche, Spielstand " + JSON.stringify(wz));
    /* Duell: beide spielen dieselben Szenen */
    const du = await page.evaluate(() => { $("#fin").hidden = true; S.liga.div = 0; back("mehr"); DUELL.sel.la = DUELL.sel.lb = 0; DUELL.start(); const p1 = MATCH.G.plan.join(""), n1 = $("#m-r-name").textContent; bis(1); const p2 = MATCH.G.plan.join(""), n2 = $("#m-r-name").textContent, on = MATCH.active(); bis(0); return { same: p1 === p2 && p1.length === 5, n1, n2, on, score: $("#fin-score").textContent, title: $("#fin-title").textContent, rows: $("#fin-body").querySelectorAll("li").length, w: S.duell.w, me: player.name }; });
    ok(du.same && du.on && du.n1 === du.me && du.n2 === "Gast" && /^[45]:[0-2]$/.test(du.score) && du.rows === 5 && du.w === 1, "Familien-Duell: nacheinander dieselben fünf Szenen " + JSON.stringify(du));
    ok(await page.evaluate(() => {
      const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let falsch = 0;
      for (let i = 0; i < 400; i++) { const x = { re: i % 2, seed: 1 + (i * 41) % 16000, lvl: i % 3, bits: i % 32, col: i % 6, no: 1 + i % 99, id: 1 + (i * 163) % 65535 }, c = DUELL.encode(x), y = DUELL.decode("Hallo! KickMind-Duell unter Liga und Duell: " + c.toLowerCase() + " bis gleich");
        if (!/^[A-Z2-9]{4}(-[A-Z2-9]{4}){2}$/.test(c) || !y || Object.keys(x).some((k) => x[k] !== y[k]) || !DUELL.decode(c.replace(/-/g, ""))) return false;
        const p = i % 14, q = p === 4 || p === 9 ? 0 : p, z = c.slice(0, q) + A[(A.indexOf(c[q]) + 1 + i % 30) % 32] + c.slice(q + 1); if (DUELL.decode(z)) falsch++; }
      return falsch === 0 && !DUELL.decode("") && !DUELL.decode("ABCDE") && !DUELL.decode(null); }), "Duell-Code: hin und zurück gleich, auch in einer ganzen Nachricht, Tippfehler fallen auf");
    /* zwei Handys: A fordert heraus, B nimmt an und antwortet, A trägt die Antwort ein */
    const co = await page.evaluate(() => {
      const r = {}, eingeben = (c) => { $("#fin").hidden = true; $("#in-code").value = c; DUELL.accept(); }, code = () => $("#fin-body .fin-code").textContent, wechsel = (p) => { S.duell = p; persist(); };
      $("#fin").hidden = true; DUELL.make(); MATCH.kickoff(); r.ohne = $("#m-ghost").hidden; bis(1); const ca = code(), pa = +$("#fin-score").textContent; r.nachricht = DUELL.decode($(".fin-copy").dataset.t).seed === DUELL.decode(ca).seed; r.name = !$(".fin-copy").dataset.t.includes(player.name);
      eingeben(ca); r.eigen = !MATCH.active() && /eigener/.test($("#code-msg").textContent); const A = S.duell, n0 = A.n; r.offen = A.open.length === 1 && A.open[0].bits === DUELL.decode(ca).bits;
      const nr = player.number; player.number = 7; wechsel(sanitize({}).duell); eingeben("Schau: " + ca); r.szenen = MATCH.G.plan.join("") === DUELL.plan(DUELL.decode(ca).seed); r.geist = /^Dein Gegner: Nummer/.test($("#m-r-team").textContent); let gesehen = ""; MATCH.kickoff(); gesehen = $("#m-ghost").textContent; const du = $("#m-home").textContent; bis(0); r.geist2 = /hat diese Szene/.test(gesehen) && du === "Du";
      const sb = $("#fin-score").textContent, cb = code(); r.b = sb.endsWith(":" + pa) && S.duell.fr[0].l === (pa ? 1 : 0) && S.duell.n === 1; eingeben(ca); r.einmal = !MATCH.active() && S.duell.n === 1 && code() === cb;
      const B = S.duell; r.fremd = (() => { wechsel(sanitize({}).duell); eingeben(cb); return /kein offenes/.test($("#code-msg").textContent); })();
      player.number = nr; wechsel(A); eingeben(cb); r.a = $("#fin-score").textContent === sb.split(":").reverse().join(":") && A.fr[0].w === 1 && A.fr[0].no === 7 && A.n === n0 + 1 && !$("#fin-body .fin-code"); eingeben(cb); r.a2 = A.n === n0 + 1 && !$("#fin").hidden;
      $("#fin").hidden = true; const f = $("#duell-friends .fr-in"); f.value = "<b>Ben"; f.dispatchEvent(new Event("change", { bubbles: true })); r.ben = A.fr[0].name === "bBen" && !DUELL.encode(DUELL.decode(ca)).includes("BEN"); const sortiert = (x) => JSON.stringify(x, (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v)); r.save = sortiert(sanitize(JSON.parse(JSON.stringify(S))).duell) === sortiert(S.duell); r.kaputt = sanitize({ duell: { fr: [null, 3, { id: "x" }], open: "a", done: [{}] } }).duell.fr.length === 0;
      LIGA.play(); r.danach = $("#m-away").textContent !== "Nummer" && $("#m-home").textContent === "Wir"; $("#m-quit").click(); return r; });
    ok(Object.values(co).every((x) => x === true), "Duell gegen Freunde: Herausforderung, Antwort, Bilanz auf beiden Seiten " + JSON.stringify(co));
    /* Jonglieren */
    const jo = await page.evaluate(() => { $("#fin").hidden = true; JONG.open(); JONG.step(0.016); JONG.stage.three.renderer.render = () => {}; /* tausende Bilder ohne Grafikkarte würden den Rest aufhalten */ JONG.start(); const J = JONG.J, c0 = S.coins; let k = 0; while (J.n < 40 && k++ < 9000) { JONG.step(1 / 60); const M = JONG.M; if (!M || J.state !== "spiel" || M.v > 0) continue; const w = J.task ? J.task.want(J.n + 1, J.last)[0] : ["foot", "knee", "head"][J.n % 3]; if (Math.abs(M.p.y - JONG.stage.three.ch.contacts[w].y) < 0.1) JONG.tap(w); } const r = { n: J.n, lives: J.lives, tasks: J.tasks }; k = 0; while (J.state !== "ende" && k++ < 4000) JONG.step(1 / 60); return Object.assign(r, { end: J.state, best: S.jong.best, plus: S.coins - c0, sheet: !$("#j-sheet").hidden, tro: !!S.trophies.jong30 }); });
    ok(jo.n === 40 && jo.lives === 3 && jo.tasks >= 3 && jo.end === "ende" && jo.best >= 40 && jo.plus > 0 && jo.sheet && jo.tro, "Jonglieren: 40 Kontakte mit Denkaufgaben, danach Ergebnis und Rekord " + JSON.stringify(jo));
    ok(await page.evaluate(() => { const T = JONG.TASKS; return T.every((t) => { let l = null; for (let n = 1; n < 60; n++) { const w = t.want(n, l); if (!w.length || !w.every((p) => ["foot", "knee", "head"].includes(p))) return false; l = w[0]; } return true; }); }), "Denkaufgaben: jede ist bei jeder Zahl lösbar");
    await page.evaluate(() => goBack()); ok(await vis(page, "#screen-start") && await page.evaluate(() => !JONG.active() && !JONG.stage && STAGE_LIST.length === 2), "Jonglieren: Zurück führt zur Startseite und gibt die Grafik frei");
    /* Ruhetag */
    const ruhe = await page.evaluate(() => { const d = (n) => todayStr(new Date(Date.now() - n * 864e5)); S.train = { date: d(2), streak: 5, best: 5, count: 5, rest: "" }; const a = liveStreak(); finishTraining(); const b = [S.train.streak, S.train.rest === todayStr()]; S.train = { date: d(2), streak: 5, best: 5, count: 5, rest: d(3) }; return [a, ...b, liveStreak()]; });
    ok(ruhe.join() === "5,6,true,0", "Ruhetag: ein freier Tag je Woche hält die Serie, ein zweiter nicht (" + ruhe.join() + ")");
    await ctx.close();
  }

  /* ---------- App-Hülle: Sicherung außerhalb der WebView, Vibration auf dem iPhone ---------- */
  if (dran()) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "de-DE" });
    await ctx.addInitScript(() => { /* nachgebaute Plugins; der App-Speicher überlebt das Leeren von localStorage (sessionStorage) */
      window.cordova = { platformId: "ios" }; window.haptik = [];
      window.TapticEngine = { impact: (o) => haptik.push(o.style), notification: (o) => haptik.push(o.type) };
      window.NativeStorage = { putString: (k, v, ok) => { sessionStorage.setItem(k, v); setTimeout(() => ok(v), 5); }, getString: (k, ok) => { const v = sessionStorage.getItem(k); setTimeout(() => ok(v), 5); } };
      window.addEventListener("load", () => setTimeout(() => document.dispatchEvent(new Event("deviceready")), 50));
    });
    const page = await ctx.newPage(); watch(page);
    await page.goto(APP); await page.waitForFunction(() => safe.on && !!sessionStorage.getItem(SAFE_KEY), null, { timeout: 15000 });
    ok(await page.evaluate(() => safe.on && !!sessionStorage.getItem(SAFE_KEY)), "App: erste Sicherung angelegt");
    await page.evaluate(() => { S.created = true; S.tutorialDone = true; S.player.name = "Rettich"; S.coins = 777; persist(); addProfile(); S.player.name = "Zweite"; S.created = true; persist(); });
    await page.waitForTimeout(1100);
    await page.evaluate(() => localStorage.clear());
    const lost = []; page.on("requestfailed", (r) => { if (!/cordova\.js/.test(r.url())) lost.push(r.url().split("/").pop() + " " + r.failure().errorText); });
    await page.goto(APP); /* die App lädt sich nach dem Zurückholen selbst neu */
    const da = await page.waitForFunction(() => typeof HAD_SAVE !== "undefined" && typeof safe !== "undefined" && HAD_SAVE && safe.on, null, { timeout: 45000 }).then(() => true, () => false);
    if (!da) console.log("  Neuladen nicht fertig: " + JSON.stringify(lost));
    const back = await page.evaluate(() => ({ n: S.player.name, ids: PROF.ids.length, other: profileData("p1").coins, on: safe.on }));
    ok(back.n === "Zweite" && back.ids === 2 && back.other === 777 && back.on, "App: geleerter Speicher wird samt allen Spielern zurückgeholt");
    ok(await page.evaluate(() => { const alt = sessionStorage.getItem(SAFE_KEY); localStorage.clear(); safe.flush(); return sessionStorage.getItem(SAFE_KEY) === alt; }), "App: ein leerer Speicher überschreibt die Sicherung nicht");
    ok(await page.evaluate(() => { haptik.length = 0; buzz(25); buzz(60); buzz(140); buzz([40, 40, 80]); return haptik.join() === "light,medium,error,success"; }), "iPhone: Vibration läuft über die Taptic Engine");
    await ctx.close();
  }

  /* ---------- Erster Start, Anleitung ---------- */
  if (dran()) {
    const { ctx, page } = await open();
    ok(await page.evaluate(() => LANG) === "de", "Deutsch bei deutschem Gerät");
    ok(await vis(page, "#screen-creator") && await vis(page, "#cr-welcome") && !(await vis(page, "#screen-start")), "Erster Start: zuerst den Spieler gestalten");
    ok(await page.evaluate(() => { const r = $("#cv-creator").parentElement.getBoundingClientRect(); return r.height > 150 && r.top < innerHeight; }), "Vorschau beim Gestalten sichtbar");
    await page.click('#c-gender button[data-v="f"]'); await page.fill("#in-name", "Lea");
    ok(await page.evaluate(() => player.gender === "f" && player.name === "Lea"), "Änderungen beim Gestalten greifen sofort");
    await noOverflow(page, "Spieler gestalten");
    await page.click("#cr-done"); await page.waitForTimeout(200);
    ok(await vis(page, "#screen-start") && await page.evaluate(() => S.created) && (await txt(page, "#pc-name")) === "Lea", "Nach dem Gestalten: Startseite mit dem Spieler");
    await page.reload(); await page.waitForTimeout(500);
    ok(await vis(page, "#screen-start") && !(await vis(page, "#screen-creator")), "Beim zweiten Start kein Gestalten mehr");
    ok((await txt(page, "#btn-start")).includes("Anpfiff"), "Startseite: Anpfiff sichtbar");
    await sub(page, "training");
    ok(await vis(page, "#daily-card") && /Mini-Spiele/.test(await txt(page, "#daily-sub")), "Tages-Challenge unter Kopftraining");
    await page.click("#panel-back"); ok(!(await vis(page, "#panel")) && await vis(page, "#btn-start"), "Unterseite schließt wieder");
    await page.screenshot({ path: `${SHOTS}/01-start.png` });
    await noOverflow(page, "Startseite");
    /* Am Bolzplatz beginnt der erste Anpfiff mit dem Match in 3D (eigener Block weiter unten);
       ab hier der Spieltag mit Mini-Spielen, wie ohne 3D und in den anderen Kulissen */
    await page.click("#btn-start");
    ok(await vis(page, "#erst") && !(await vis(page, "#screen-match")), "Vor dem allerersten Match: Angebot, erst zu üben");
    await page.click("#erst-nein"); await rivalCard(page);
    ok(await vis(page, "#m-rival") && /Toni Turbo/.test(await txt(page, "#m-r-name")) && !(await vis(page, "#coach")), "Erster Anpfiff öffnet das Match gegen Toni Turbo");
    await page.click("#m-back"); await page.waitForTimeout(200);
    ok(await vis(page, "#screen-start") && await page.evaluate(() => !MATCH.active() && !S.career.s0m0), "Zurück von der Rivalen-Karte: Startseite, nichts gewertet");
    await page.evaluate(() => { MATCH.on = false; });
    await page.click("#btn-start"); await page.waitForTimeout(300);
    ok(await vis(page, "#coach"), "Erster Anpfiff ohne 3D zeigt die Anleitung");
    const steps = await page.evaluate(() => COACH.length);
    for (let i = 0; i < steps; i++) await page.click("#coach-next");
    ok(!(await vis(page, "#coach")) && await page.evaluate(() => G.state === "intro" && S.tutorialDone), "Nach der Anleitung startet Spieltag 1");
    await page.waitForTimeout(4500);
    ok(await page.evaluate(() => G.state === "intro") && await vis(page, "#intro-go"), "Erklärung bleibt stehen, bis man auf Los tippt");
    ok(await vis(page, "#intro-ex-box") && await page.evaluate(() => $("#intro-ex").children.length >= 2), "Beim ersten Mal steht ein Beispiel dabei");
    await page.screenshot({ path: `${SHOTS}/10-erklaerung.png` });
    await page.click("#intro-go"); await page.waitForTimeout(100);
    ok(await page.evaluate(() => G.state === "play"), "Los startet das Mini-Spiel");
    await page.evaluate(() => { const gi = GAMES.indexOf(curDef()); G.state = "intro"; beginIntro(); });
    ok(!(await vis(page, "#intro-ex-box")) && await vis(page, "#intro-show-ex"), "Beim zweiten Mal nur auf Wunsch: Beispiel zeigen");
    await page.click("#intro-show-ex");
    ok(await vis(page, "#intro-ex-box"), "Beispiel zeigen klappt das Beispiel auf");
    ok(await page.evaluate(() => G.match && G.match.m === 0 && G.match.rounds === 3), "Spieltag 1 hat 3 Mini-Spiele");
    ok(await winRun(page) === "won", "Spieltag gewonnen, wenn alle Mini-Spiele geschafft sind");
    await page.waitForTimeout(2700);
    ok(await vis(page, "#over") && /gewonnen/i.test(await txt(page, "#t-over")), "Ergebnis zeigt „Spieltag gewonnen“");
    ok(await page.evaluate(() => S.career.s0m0 === 3 && S.trophies.md1), "3 Sterne gespeichert, Trophäe „Erster Sieg“");
    ok((await txt(page, "#btn-next")).includes("Nächster Spieltag"), "Weiter bietet den nächsten Spieltag an");
    await page.screenshot({ path: `${SHOTS}/02-gewonnen.png` });
    /* verlieren */
    await page.click("#btn-next"); await page.waitForTimeout(200);
    await page.evaluate(() => { beginPlay(); api.complete(); });
    await page.waitForTimeout(100);
    await page.evaluate(() => { beginPlay(); api.error("Ball verpasst"); api.error("Ball verpasst"); api.error("Ball verpasst"); }); // drei Versuche pro Mini-Spiel
    await page.waitForTimeout(2600);
    ok(await page.evaluate(() => G.state === "over") && /1 von 3/.test(await txt(page, "#over-next")), "Verloren nach 1 von 3 Mini-Spielen, mit Hinweis");
    /* Pause beim App-Wechsel */
    await page.click("#btn-again"); await page.waitForTimeout(150);
    await page.evaluate(() => beginPlay());
    await page.evaluate(() => document.dispatchEvent(new Event("pause")));
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    ok(await page.evaluate(() => G.state === "paused"), "Spiel pausiert beim App-Wechsel");
    await page.keyboard.press("Escape");
    ok(await page.evaluate(() => G.state === "play"), "Zurück setzt die Pause fort");
    await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
    await ctx.close();
  }

  /* ---------- Alle Mini-Spiele und Highlights laufen ---------- */
  if (dran()) {
    const { ctx, page } = await open({ save: { tutorialDone: true } });
    ok(await vis(page, "#screen-start"), "Alter Spielstand: kein Gestalten beim Start");
    const res = await page.evaluate(async () => {
      const out = [];
      for (let gi = 0; gi < GAMES.length; gi++) for (const lvl of [0, 9]) {
        startRun({ mode: "free", st: 0 }); G.state = "play"; ui.intro.hidden = true; ui.play.innerHTML = "";
        const mg = G.mg = GAMES[gi].make(ui.play, lvl, api);
        for (let i = 0; i < 240 && G.mg === mg; i++) { mg.update(1 / 30); if (i % 17 === 0 && mg.onDown) { const r = ui.play.getBoundingClientRect(); mg.onDown(r.width / 2, r.height / 2, { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1 }); if (mg.onUp) mg.onUp({ pointerId: 1 }); } }
        out.push(typeof mg.progress() === "string" && mg.timer().total > 0);
        endMiniGame(); G.state = "menu";
      }
      for (let h = 0; h < HIGHLIGHTS.length; h++) {
        startRun({ mode: "free", st: 0 }); G.state = "play"; G.mode = "highlight"; G.hl = HIGHLIGHTS[h]; ui.play.innerHTML = "";
        const mg = G.mg = HL_MAKE[G.hl.kind](ui.play, G.hl, api);
        for (let i = 0; i < 200 && G.mg === mg; i++) mg.update(1 / 30);
        out.push(true); endMiniGame(); G.state = "menu";
      }
      return out;
    });
    ok(res.length === 51 && res.every(Boolean), "Alle 23 Mini-Spiele (leicht und schwer) und 5 Highlights laufen ohne Fehler");
    /* Eins gegen Eins und Torwart-Reflex lassen sich mit gutem Spiel schaffen */
    const bot = await page.evaluate(() => {
      const out = {};
      /* Eins gegen Eins hat einen zufälligen Gegner: zu schaffen heißt, in höchstens fünf Anläufen (drei leicht, zwei mittel) gewonnen */
      for (const [gi, lvl] of [[16, 0], [16, 0], [16, 0], [16, 2], [16, 2], [17, 0], [17, 8]]) {
        if (out[gi + "-" + lvl] === "complete") continue;
        startRun({ mode: "free", st: 0 }); G.state = "play"; ui.intro.hidden = true; ui.play.innerHTML = "";
        let fin = null; const A = { hit() {}, error() { return true; }, timeout() { fin = "timeout"; }, complete() { fin = "complete"; }, rt() {} };
        const mg = GAMES[gi].make(ui.play, lvl, A); let tt = 0;
        while (!fin && tt < 90) {
          const pr = mg.probe();
          if (gi === 16 && pr.phase === "play") { const { g, ball, me } = pr; let dx = g.cx - ball.x, dy = g.top - 30 - ball.y; const d = Math.hypot(dx, dy); dx /= d; dy /= d; const behind = (me.x - ball.x) * dx + (me.y - ball.y) * dy; mg.onDown(behind < -g.pr * 0.8 ? ball.x + dx * g.pr * 3 : ball.x - dx * g.pr * 2.5 + (me.x < ball.x ? -1 : 1) * g.pr * 2, behind < -g.pr * 0.8 ? ball.y + dy * g.pr * 3 : ball.y - dy * g.pr * 2.5); }
          if (gi === 17 && pr.b) mg.onMove(pr.b.x);
          mg.update(1 / 60); tt += 1 / 60;
        }
        mg.destroy(); G.mg = null; G.state = "menu"; out[gi + "-" + lvl] = fin;
      }
      return { out, tiers: [0, 5, 10].map(l => KICK_TIERS[kickTier(l)].name) };
    });
    ok(bot.out["17-0"] === "complete" && bot.out["17-8"] === "complete", "Torwart-Reflex: mit gutem Spiel zu schaffen");
    ok(bot.out["16-0"] === "complete" || bot.out["16-2"] === "complete", "Eins gegen Eins: in der Kreisliga zu schaffen");
    ok(bot.tiers.join() === "Kreisliga,Profiliga,Weltklasse", "Eins gegen Eins: drei Gegner-Stufen");
    await ctx.close();
  }

  /* ---------- Pass in die Lücke: was man beim Tippen sieht, passiert auch ---------- */
  if (dran()) {
    const { ctx, page } = await open({ save: { tutorialDone: true } });
    const r = await page.evaluate(() => {
      window.requestAnimationFrame = () => 0; startRun({ mode: "free", st: 0 }); G.state = "play"; ui.intro.hidden = true;
      const x = document.createElement("canvas").getContext("2d"), ds = window.drawShirt, db = window.drawBall; let shirts = [], ball = null;
      window.drawShirt = (g, a, y, d) => shirts.push([a, y, d]); window.drawBall = (g, a, y, q) => { ball = [a, y, q]; };
      /* liegt ein Punkt des Balls auf einem Trikot der Abwehrkette? */
      const touch = () => shirts.slice(1).some((s) => { for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, px = ball[0] + Math.cos(a) * ball[2], py = ball[1] + Math.sin(a) * ball[2]; if (x.isPointInPath(SHIRT_PATH, (px - s[0]) / s[2] * 40 + 20, (py - s[1]) / s[2] * 40 + 20)) return true; } return false; });
      const o = { gut: 0, durch: 0, fehl: 0, leer: 0, uhr: 0, frueh: 0 };
      for (const lvl of [0, 2, 5, 10]) for (const [wind, tap] of [[0, 1], [26, 1], [0, 0.88]]) for (let i = 0; i < 40; i++) {
        VENUE_MOD.wind = wind; VENUE_MOD.tap = tap; ui.play.innerHTML = ""; let hit = 0, err = 0, prev = null;
        const mg = PassGame(ui.play, lvl, { hit() { hit++; }, error() { err++; return true; }, timeout() {}, complete() {} }), miss = i % 4 === 3, q = (i % 40) / 40 * 1.98 - 0.99;
        for (let k = 0; k < 1500; k++) {
          mg.update(1 / 60); const p = mg.probe(), s = prev == null ? -9 : (p.dx < prev ? -1 : 1) * p.dx / p.ok; prev = p.dx;
          if (miss ? !(p.dx > p.ok && p.dx < p.ok * (1.05 + i / 10) && s < 0) : !(p.dx < p.ok && s >= q)) continue;
          const left = mg.timer().left; let t = false, end = false; mg.onDown(); if (miss && err) o.frueh++;
          while (mg.probe().fly) { shirts = []; mg.update(1 / 60); if (mg.probe().fly) { end = touch(); t = t || end; } }
          if (Math.abs(mg.timer().left - left) > 1e-6) o.uhr++;
          if (hit) { o.gut++; if (t) o.durch++; } else if (err) { o.fehl++; if (!end) o.leer++; }
          break;
        }
        mg.destroy();
      }
      VENUE_MOD.wind = 0; VENUE_MOD.tap = 1;
      /* Rundenende erst, wenn der letzte Pass angekommen ist */
      let fin = 0, letzter = false; ui.play.innerHTML = ""; const mg = PassGame(ui.play, 0, { hit() {}, error() { return true; }, timeout() { fin = -1; }, complete() { fin = 1; } });
      for (let k = 0; k < 6000 && !fin; k++) { mg.update(1 / 60); const p = mg.probe(); if (!fin && !p.fly && p.dx < p.ok * 0.6) { mg.onDown(); if (mg.progress() === "5 / 5") letzter = fin === 0 && mg.probe().fly; } }
      mg.destroy(); window.drawShirt = ds; window.drawBall = db; G.mg = null; G.state = "menu"; return { ...o, fin, letzter };
    });
    ok(r.gut > 300 && r.durch === 0, "Pass in die Lücke: gelungener Pass berührt nie ein Trikot " + JSON.stringify(r));
    ok(r.fehl > 80 && r.leer === 0 && r.frueh === 0, "Pass in die Lücke: Fehlpass endet immer bei einem Abwehrspieler");
    ok(r.uhr === 0 && r.fin === 1 && r.letzter, "Pass in die Lücke: Uhr steht in der Zeitlupe, Runde endet erst nach dem letzten Pass");
    await ctx.close();
  }

  /* ---------- Neue Mini-Spiele: mit gutem Spiel zu schaffen ---------- */
  if (dran()) {
    const { ctx, page } = await open({ save: { tutorialDone: true } });
    const out = await page.evaluate(() => {
      const res = {};
      for (const [gi, lvl] of [[18, 0], [18, 9], [19, 0], [19, 6], [20, 0], [20, 9], [21, 0], [21, 6], [22, 0], [22, 2]]) {
        startRun({ mode: "free", st: 0 }); G.state = "play"; ui.intro.hidden = true; ui.play.innerHTML = "";
        let fin = null, errs = 0; const A = { hit() {}, error() { errs++; return true; }, timeout() { fin = "timeout"; }, complete() { fin = "complete"; }, rt() {} };
        const mg = GAMES[gi].make(ui.play, lvl, A); let tt = 0, down = false, swiped = false;
        while (!fin && tt < 150) {
          const pr = mg.probe ? mg.probe() : {};
          if (gi === 18 && pr.phase === "freeze") { const b = pr.btn.find((x) => x.v === pr.off); mg.onDown(b.x + 5, b.y + 5); }
          if (gi === 19 && pr.phase !== "aim") swiped = false;
          if (gi === 19 && pr.phase === "aim" && !swiped && pr.sc.hopT >= 1 && pr.sc.nextHop > 0.6) {
            const sc = pr.sc, gg = pr.g, u = sc.wf, zc = (sc.z0 + sc.z1) / 2 - 0.36 * sc.wind, x0 = sc.bx, x2 = zc;
            const [a, b] = pr.wall, m = gg.br + 18, straight = (1 - u) * x0 + u * x2;
            const xw = (Math.abs(straight - (a - m)) < Math.abs(straight - (b + m)) ? a - m : b + m) - 0.5 * sc.wind * Math.pow(u * 0.85, 2);
            const x1 = (xw - (1 - u) * (1 - u) * x0 - u * u * x2) / (2 * u * (1 - u)), y0 = sc.by, y2 = gg.gy, y1 = (y0 + y2) / 2;
            const pts = []; for (let i = 0; i <= 40; i++) { const v = i / 40, w = 1 - v; pts.push({ x: w * w * x0 + 2 * v * w * x1 + v * v * x2, y: w * w * y0 + 2 * v * w * y1 + v * v * y2 }); }
            mg.onDown(pts[0].x, pts[0].y); for (const q of pts.slice(1)) mg.onMove(q.x, q.y); mg.onUp(); swiped = true;
          }
          if (gi === 20 && !pr.up && pr.t >= pr.arr - 0.012) mg.onDown(0, 0);
          if (gi === 21 && pr.phase === "play" && !pr.busy) { const d = pr.cards.filter((c) => !c.gone && c.down); const a = d[0], b = a && d.find((c) => c !== a && c.p === a.p); if (a && b) { mg.onDown(a.x, a.y); mg.onDown(b.x, b.y); } }
          if (gi === 22 && pr.phase === "play" && pr.gate) { const { ball, gate, prev } = pr; const up = prev && ball.y > prev.y - 26; const tx = up ? ball.x : gate.x, ty = up ? prev.y - 34 : Math.abs(ball.x - gate.x) > 4 && ball.y > gate.y ? gate.y + 34 : gate.y - 34; if (!down) { mg.onDown(tx, ty); down = true; } else mg.onMove(tx, ty); }
          if (gi === 22 && pr.phase !== "play" && down) { mg.onUp(); down = false; }
          mg.update(1 / 60); tt += 1 / 60;
        }
        mg.destroy(); G.mg = null; G.state = "menu"; res[gi + "-" + lvl] = fin + (errs ? "/" + errs : "");
      }
      return res;
    });
    for (const [k, v] of Object.entries(out)) ok(/^complete(\/[0-2])?$/.test(v), `Neues Mini-Spiel ${GNAMES[k.split("-")[0]]} (Stufe ${+k.split("-")[1] + 1}) mit gutem Spiel zu schaffen: ${v}`);
    /* Abseitsfalle: falsche Antwort ist ein Fehler */
    ok(await page.evaluate(() => { startRun({ mode: "free", st: 0 }); G.state = "play"; ui.intro.hidden = true; ui.play.innerHTML = ""; let e = 0; const A = { hit() {}, error() { e++; return true; }, timeout() {}, complete() {}, rt() {} }; const mg = GAMES[18].make(ui.play, 0, A); for (let i = 0; i < 60; i++) mg.update(1 / 60); const pr = mg.probe(); const b = pr.btn.find((x) => x.v !== pr.off); mg.onDown(b.x + 5, b.y + 5); mg.destroy(); G.state = "menu"; return e === 1; }), "Abseitsfalle: falsche Antwort zählt als Fehler");

    /* Üben aus dem Kopf-Profil, Eins gegen Eins mit Gegner-Stufe */
    await page.evaluate(() => openProfile());
    ok(await page.evaluate(() => document.querySelectorAll("#prof-list button[data-g]").length === GAMES.length + 2), "Kopf-Profil: jedes Mini-Spiel zum Üben, Eins gegen Eins mit 3 Stufen");
    await page.click('#prof-list button[data-g="16"][data-tier="2"]'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => G.mode === "training" && G.match.practice && G.match.rounds === 3 && curLvl() === 12 && kickTier(curLvl()) === 2 && /Üben/.test($("#venue-game").textContent)), "Üben: Eins gegen Eins gegen Weltklasse, 3 Durchgänge");
    const trainBefore = await page.evaluate(() => S.train.count);
    await page.evaluate(() => { for (let i = 0; i < 3; i++) { beginPlay(); api.complete(); } });
    await page.waitForTimeout(2300);
    ok(await page.evaluate((tb) => S.train.count === tb && !$("#over").hidden && /Üben/.test($("#t-over").textContent), trainBefore), "Üben zählt nicht als Kopftraining und endet mit eigener Auswertung");
    await page.click("#btn-menu");

    /* Spieltag-Liste zeigt die Spiel-Namen */
    ok(await page.evaluate(() => { const on = $("#md-list .md .g").textContent; MATCH.on = false; renderCareer(); return on.includes("Angriff") && !on.includes(GAMES[STAGES[0].matches[0].games[0]].name); }), "Spieltag-Liste am Bolzplatz zeigt die Match-Szenen");
    ok(await page.evaluate(() => $("#md-list .md .g").textContent.includes(GAMES[STAGES[0].matches[0].games[0]].name)), "Spieltag-Liste zeigt die Namen der Mini-Spiele");

    /* Kabine und Gestalten geben die Grafik beim Verlassen frei */
    await page.evaluate(() => { openShop(); }); await page.waitForTimeout(200);
    const n1 = await page.evaluate(() => STAGE_LIST.length);
    await page.evaluate(() => closeShop()); await page.evaluate(() => openCreator(false)); await page.waitForTimeout(200); await page.evaluate(() => closeCreator());
    ok(n1 === 3 && await page.evaluate(() => STAGE_LIST.length === 2 && shopStage === null && creatorStage === null && document.querySelectorAll("#cv-shop ~ canvas").length === 0), "Kabine und Gestalten geben ihre Grafik beim Verlassen frei");
    await page.evaluate(() => { openShop(); }); await page.waitForTimeout(200);
    ok(await page.evaluate(() => shopStage && STAGE_LIST.length === 3), "Kabine lässt sich danach wieder öffnen"); await page.evaluate(() => closeShop());

    /* Spieltag-Ereignisse: Nachspielzeit mit Bonusrunde, Derby mit doppelten Münzen, Sticker */
    const ev = await page.evaluate(async () => {
      S.career.s0m0 = 3; stats.games = 10; const r = {};
      startRun({ mode: "match", st: 0, m: 1 }); G.event = { kind: "stoppage" }; beginIntro();
      for (let i = 0; i < G.match.rounds; i++) { beginPlay(); api.complete(); }
      r.bonus = G.bonus && G.state === "intro" && /Bonus/.test($("#intro-event").textContent);
      beginPlay(); api.error("x");
      r.wonAfterBonusFail = G.state === "won";
      await new Promise((res) => setTimeout(res, 2600));
      r.coach = /Trainer/.test($("#over-coach").textContent);
      startRun({ mode: "match", st: 0, m: 1 }); G.event = { kind: "derby" }; beginIntro();
      for (let i = 0; i < G.match.rounds; i++) { beginPlay(); api.hit(0.9); api.complete(); }
      await new Promise((res) => setTimeout(res, 2600));
      r.derby = [...document.querySelectorAll("#over-coins li span:first-child")].some((x) => /Derby/.test(x.textContent));
      r.sticker = !!S.album.e_derby && !!S.album["g" + STAGES[0].matches[1].games[0]];
      $("#btn-menu").click(); openAlbum(); r.album = document.querySelectorAll("#alb-list .sticker.on").length >= 2 && document.querySelectorAll("#alb-list .sticker").length === STICKERS.length; $("#album").hidden = true;
      return r;
    });
    ok(ev.bonus && ev.wonAfterBonusFail, "Nachspielzeit: Bonusrunde nach dem Sieg, ein Fehler dort kostet den Sieg nicht");
    ok(ev.coach, "Trainer-Spruch auf der Auswertung");
    const quote = await page.evaluate(() => {
      startRun({ mode: "match", st: 0, m: 1 }); G.event = { kind: "stoppage" }; beginIntro();
      for (let i = 0; i < G.match.rounds; i++) { beginPlay(); api.hit(0.9); api.complete(); }
      const before = G.hits / G.tries; beginPlay(); api.error("x"); const after = G.hits / G.tries; $("#btn-menu").click(); return before === 1 && after === 1;
    });
    ok(quote, "Nachspielzeit: ein Fehler senkt die Trefferquote nicht");

    /* App-Wechsel in der Atempause nach „Zeit um“: Pause, danach geht es weiter */
    const gap = await page.evaluate(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms)), r = [];
      startRun({ mode: "match", st: 0, m: 1 }); G.event = null; beginIntro(); beginPlay(); api.timeout();
      r.push(G.state); window.dispatchEvent(new Event("blur")); await wait(1200); r.push(G.state, !ui.pause.hidden);
      resumeGame(); await wait(900); r.push(G.state, !!G.mg); $("#btn-menu").click(); return r;
    });
    ok(gap.join() === "between,paused,true,play,true", "App-Wechsel zwischen zwei Versuchen pausiert, „Weiter“ setzt fort (" + gap.join() + ")");

    /* Meldungen liegen unter Ortsschild und Trick-Anzeige; der gekaufte Ball ist in den Mini-Spielen zu sehen */
    const look = await page.evaluate(() => {
      const eq = S.equip.ball; S.owned.push("b_street"); S.equip.ball = "b_street";
      startRun({ mode: "training", practice: 2, tier: null }); beginPlay(); toast("Zeit um. Noch 2 Versuche", "warn");
      const t = ui.toast.getBoundingClientRect(), hit = (s) => { const b = $(s).getBoundingClientRect(); return !(b.right < t.left || b.left > t.right || b.bottom <= t.top || b.top >= t.bottom); };
      const r = { free: !hit("#venue-game") && !hit("#trick-bar"), ball: ui.play.innerHTML.includes(ITEM.b_street.base) };
      $("#btn-menu").click(); S.equip.ball = eq; S.owned = S.owned.filter((x) => x !== "b_street"); return r;
    });
    ok(look.free, "Meldung verdeckt weder Ortsschild noch Trick-Anzeige");
    ok(look.ball, "Ball aus der Kabine ist auch in den Mini-Spielen zu sehen");
    ok(ev.derby, "Derby: doppelte Münzen in der Abrechnung");
    ok(ev.sticker && ev.album, "Sammelalbum: Sticker werden vergeben und angezeigt");

    /* Pokalsieg: Siegerfeier mit Pokal */
    const cup = await page.evaluate(async () => { for (let m = 0; m < 7; m++) S.career["s0m" + m] = 1; startRun({ mode: "match", st: 0, m: 7 }); G.event = null; beginIntro(); for (let i = 0; i < G.match.rounds; i++) { beginPlay(); api.complete(); } const shown = !$("#cup-fx").hidden; await new Promise((res) => setTimeout(res, 3800)); return { shown, gone: $("#cup-fx").hidden && !$("#over").hidden, st: !!S.album.p0 }; });
    ok(cup.shown && cup.gone && cup.st, "Pokalsieg: Siegerfeier mit Pokal, danach Auswertung und Pokal-Sticker");
    await page.click("#btn-menu");

    /* Pausen-Hinweis vor dem nächsten Lauf */
    await page.evaluate(() => { S.settings.pauseMin = 20; playClock.t = 20 * 60 + 5; playClock.last = Date.now(); startRun({ mode: "free", st: 0 }); });
    ok(await vis(page, "#break") && /20 Minuten/.test(await txt(page, "#break-text")), "Pausen-Hinweis nach 20 Minuten Spielzeit");
    await page.click("#break-more"); await page.waitForTimeout(150);
    ok(await page.evaluate(() => $("#break").hidden && G.mode === "free" && !ui.game.hidden && playClock.t < 1), "Noch eine Runde: Lauf startet, Zähler beginnt neu");
    await page.click("#btn-pause"); await page.click("#btn-quit"); await page.waitForTimeout(1800); await page.click("#btn-menu");
    await page.evaluate(() => { S.settings.pauseMin = 0; playClock.t = 9999; startRun({ mode: "free", st: 0 }); });
    ok(await page.evaluate(() => $("#break").hidden), "Pausen-Hinweis lässt sich im Elternbereich ausschalten");
    await page.evaluate(() => { G.state = "menu"; endMiniGame(); showScreen("start"); });

    /* Elternbereich: Wochenrückblick je Spieler */
    await page.evaluate(() => { const e = histToday(); e.pt = 600; openSettings(); $("#set-parent-box").hidden = false; renderSettingsExtra(); });
    ok(await page.evaluate(() => $("#set-review").children.length === PROF.ids.length && /10 Min/.test($("#set-review").textContent) && $("#set-pause").children.length === 5), "Elternbereich: Wochenrückblick mit Spielzeit, Pausen-Hinweis einstellbar");
    await page.evaluate(() => closeSettings());
    await ctx.close();
  }

  /* ---------- Mehrere Spieler auf einem Gerät ---------- */
  if (dran()) {
    const { ctx, page } = await open({ save: { tutorialDone: true, coins: 500, player: { name: "Mia", number: 7 }, career: { s0m0: 3 }, full: true } });
    ok(await page.evaluate(() => PROF.ids.join() === "p1" && PROF.active === "p1" && player.name === "Mia" && S.coins === 500), "Alter Spielstand wird Spieler 1");
    await sub(page, "kabine"); await page.click("#btn-profiles"); await page.waitForTimeout(150);
    ok(await vis(page, "#profiles") && await page.evaluate(() => $("#pf-list").children.length === 1), "Spielerliste öffnet sich");
    await page.click("#pf-add"); await page.waitForTimeout(400);
    ok(await vis(page, "#screen-creator") && await page.evaluate(() => PROF.ids.length === 2 && S.coins === 0 && !S.created && S.full), "Neuer Spieler: eigener Stand, Gestalten, Vollversion gilt mit");
    await page.fill("#in-name", "Ben"); await page.click("#cr-done"); await page.waitForTimeout(200);
    await page.evaluate(() => { S.coins = 42; persist(); });
    await sub(page, "kabine"); await page.click("#btn-profiles"); await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/11-spieler.png` });
    await page.click('#pf-list .pf-item[data-id="p1"] .pf-pick'); await page.waitForTimeout(400);
    ok(await page.evaluate(() => player.name === "Mia" && S.coins === 500 && S.career.s0m0 === 3 && PROF.active === "p1") && (await txt(page, "#pc-name")) === "Mia", "Wechsel zurück: Mias Stand ist unverändert");
    await page.reload(); await page.waitForTimeout(500);
    ok(await page.evaluate(() => player.name === "Mia" && PROF.ids.length === 2), "Nach dem Neustart: richtiger Spieler aktiv");
    ok(await page.evaluate(() => profileData("p2").coins === 42 && profileData("p2").player.name === "Ben"), "Bens Stand bleibt gespeichert");
    await page.evaluate(() => { S.settings.noBuy = true; persist(); });
    await sub(page, "kabine"); await page.click("#btn-profiles"); await page.waitForTimeout(150);
    await page.click('#pf-list .pf-item[data-id="p2"] .pf-pick'); await page.waitForTimeout(400);
    ok(await page.evaluate(() => player.name === "Ben" && S.settings.noBuy === true && S.full === true), "Elternbereich und Vollversion gelten für alle Spieler");
    for (let i = 0; i < 4; i++) await page.evaluate(() => { addProfile(); S.created = true; persist(); });
    ok(await page.evaluate(() => PROF.ids.length === 6 && !addProfile()), "Höchstens 6 Spieler");
    await page.evaluate(() => openProfiles()); await page.waitForTimeout(100);
    ok(!(await vis(page, "#pf-add")) && /6 Plätze/.test(await txt(page, "#pf-msg")), "Bei 6 Spielern kein „Neuer Spieler“ mehr");
    await page.click('#pf-list .pf-item[data-id="p1"] .pf-del'); await page.waitForTimeout(100);
    ok(/Mia/.test(await txt(page, ".pf-confirm p")), "Löschen fragt nach");
    await page.click('#pf-list [data-act="yes"]'); await page.waitForTimeout(100);
    ok(await page.evaluate(() => !PROF.ids.includes("p1") && localStorage.getItem("kickmind.p.p1") === null && PROF.ids.length === 5), "Gelöschter Spieler ist weg");
    ok(await page.evaluate(() => !document.querySelector(`#pf-list .pf-item[data-id="${PROF.active}"] .pf-del`)), "Der aktive Spieler lässt sich nicht löschen");
    await page.keyboard.press("Escape");
    ok(!(await vis(page, "#profiles")), "Zurück schließt die Spielerliste");
    await page.evaluate(() => openSettings()); 
    ok(/spielt gerade/.test(await txt(page, "#set-player")), "Einstellungen zeigen, wer spielt");
    await ctx.close();
  }

  /* ---------- Kopftraining, Kopf-Profil, Zwei-Hand-Modus ---------- */
  if (dran()) {
    const { ctx, page } = await open({ save: { tutorialDone: true } });
    await sub(page, "training");
    ok(await vis(page, "#train-card") && /Übungen/.test(await txt(page, "#train-sub")) && /Fokus/.test(await txt(page, "#train-focus")), "Kopftraining auf seiner Unterseite");
    await page.click("#btn-train"); await page.waitForTimeout(200);
    const plan = await page.evaluate(() => ({ mode: G.mode, n: G.match.rounds, games: G.match.games, rescue: ui.rescue.hidden, skills: G.match.games.map(g => GAMES[g].skill) }));
    ok(plan.mode === "training" && plan.n === 6 && new Set(plan.games).size === 6 && !plan.rescue, "Kopftraining: 6 verschiedene Übungen, drei Versuche je Übung");
    const train = await page.evaluate(async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const log = [];
      for (let r = 0; r < 6; r++) {
        for (let k = 0; k < 40 && G.state !== "intro"; k++) await wait(50);
        beginPlay();
        if (r === 1) { api.error("Test"); log.push(G.state); api.error("Test"); api.error("Test"); log.push(G.state); }   // erst der dritte Fehler beendet die Übung
        else if (r === 2) { for (let t = 0; t < 3; t++) { for (let k = 0; k < 40 && G.state !== "play"; k++) await wait(50); api.timeout(); } }
        else { for (let i = 0; i < 3; i++) api.hit(0.9); api.complete(); }
        await wait(30);
      }
      for (let k = 0; k < 40 && ui.over.hidden; k++) await wait(100);
      return { state: G.state, log, title: $("#t-over").textContent, reason: $("#over-reason").textContent, crit: $("#over-crit").textContent, coins: $("#over-coins").textContent, count: S.train.count, streak: S.train.streak, hist: S.hist.length, lv: SKILL_IDS.map(k => S.skills[k].lvl), troph: !!S.trophies.train1 };
    });
    ok(train.log[0] === "play" && train.log[1] === "between" && train.state === "won", "Kopftraining: erst der dritte Fehler beendet die Übung, Training läuft weiter");
    ok(/Kopftraining geschafft/.test(train.title) && /4 von 6 Übungen/.test(train.reason) && /Stufe/.test(train.crit), "Kopftraining: Ergebnis mit Stufen je Fähigkeit");
    ok(/Kopftraining heute/.test(train.coins) && train.count === 1 && train.streak === 1 && train.hist === 1 && train.troph, "Kopftraining: Münzen, Serie, Verlauf und Trophäe");
    ok(train.lv.some(v => v > 0), "Kopftraining: Stufen steigen nach geschafften Übungen");
    await page.screenshot({ path: `${SHOTS}/08-training-ergebnis.png` });
    const again = await page.evaluate(async () => { startRun({ mode: "training" }); for (let r = 0; r < 6; r++) { for (let k = 0; k < 40 && G.state !== "intro"; k++) await new Promise(x => setTimeout(x, 50)); beginPlay(); api.hit(0.9); api.complete(); await new Promise(x => setTimeout(x, 30)); } for (let k = 0; k < 40 && ui.over.hidden; k++) await new Promise(x => setTimeout(x, 100)); return { coins: $("#over-coins").textContent, count: S.train.count, streak: S.train.streak }; });
    ok(!/Kopftraining heute/.test(again.coins) && again.count === 2 && again.streak === 1, "Zweites Training am selben Tag: keine Extra-Münzen, Serie bleibt");
    const streak = await page.evaluate(async () => {
      const y = new Date(Date.now() - 86400000); S.train.date = todayStr(y); S.train.streak = 6;
      startRun({ mode: "training" }); for (let r = 0; r < 6; r++) { for (let k = 0; k < 40 && G.state !== "intro"; k++) await new Promise(x => setTimeout(x, 50)); beginPlay(); api.hit(0.9); api.complete(); await new Promise(x => setTimeout(x, 30)); }
      for (let k = 0; k < 40 && ui.over.hidden; k++) await new Promise(x => setTimeout(x, 100));
      return { streak: S.train.streak, t7: !!S.trophies.train7, item: S.owned.includes("h_brain") };
    });
    ok(streak.streak === 7 && streak.t7 && streak.item, "7 Tage in Folge: Trophäe Wochenserie mit Belohnung");
    // Profil mit Wochenrückblick (alter Stand, Reaktionszeiten)
    await page.evaluate(() => {
      $("#btn-menu").click();
      const d = (n) => todayStr(new Date(Date.now() - n * 86400000));
      S.hist = [{ d: d(9), s: [0, 0, 0, 0, 0, 0], rt: 520, rtn: 20 }, { d: d(2), s: [1, 1, 1, 1, 1, 1], rt: 450, rtn: 20 }, ...S.hist.filter(e => e.d === todayStr())];
      S.skills.reaktion.lvl = 3.4; histToday(); persist(); renderStart();
    });
    await sub(page, "training"); await page.click("#btn-profile"); await page.waitForTimeout(200);
    const prof = await page.evaluate(() => ({ vis: !$("#profile").hidden, items: $("#prof-list").children.length, radar: !!$("#prof-radar svg"), legend: !$("#prof-legend").hidden, week: $("#prof-week").textContent }));
    ok(prof.vis && prof.items === 6 && prof.radar && prof.legend, "Kopf-Profil: Netzdiagramm, 6 Fähigkeiten, Vergleich mit letzter Woche");
    ok(/Reaktion: 3 Stufen höher/.test(prof.week) && /% schneller/.test(prof.week), "Wochenrückblick: Stufen und Reaktionszeit " + prof.week.slice(0, 80));
    await page.screenshot({ path: `${SHOTS}/09-profil.png`, fullPage: false });
    await noOverflow(page, "Kopf-Profil");
    await page.keyboard.press("Escape"); ok(await page.evaluate(() => $("#profile").hidden), "Zurück schließt das Kopf-Profil");
    // Reaktionszeit aus dem Schiri-Pfiff landet im Verlauf
    const rt = await page.evaluate(async () => { startRun({ mode: "free", st: 0 }); beginPlay(); const before = histToday().rtn; api.rt(400); api.rt(380); gameOver("Test", true); return histToday().rtn - before; });
    ok(rt === 2, "Reaktionszeiten werden für den Wochenrückblick gespeichert");
    // Zwei-Hand-Modus
    await page.evaluate(() => { $("#btn-menu").click(); openSettings(); });
    await page.click('#set-twohand button[data-v="1"]');
    const two = await page.evaluate(() => { closeSettings(); startRun({ mode: "free", st: 0 }); G.round = 0; beginPlay(); for (let i = 0; i < 30; i++) G.mg.update(1 / 30); const r = { on: S.settings.twoHand, line: !!ui.play.querySelector(".half-line"), balls: ui.play.querySelectorAll(".target").length }; gameOver("Test", true); return r; });
    ok(two.on && two.line && two.balls >= 2, "Zwei-Hand-Modus: Mittellinie und Bälle paarweise");
    await ctx.close();
  }
  if (dran()) {
    const { ctx, page } = await open({ locale: "en-GB", save: { tutorialDone: true, hist: [{ d: "2026-01-01", s: [1, 1, 1, 1, 1, 1], rt: 500, rtn: 5 }] } });
    await sub(page, "training"); await page.click("#btn-profile"); await page.waitForTimeout(200);
    const leftover = await page.evaluate(() => { const rx = /\b(und|nicht|Stufe|Tage|Fähigkeit\w*|Übung\w*|Kopf\w*)\b|[äöüß]/; const out = []; for (const sel of ["#train-card", "#profile"]) { const tw = document.createTreeWalker($(sel), NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { const t = n.data.trim(); if (t && rx.test(t)) out.push(t.slice(0, 50)); } } return out; });
    ok(!leftover.length, "Englisch: Kopftraining und Profil ohne deutsche Reste " + leftover.slice(0, 5).join(" | "));
    await ctx.close();
  }

  /* ---------- Tages-Challenge, Trophäen, Kabine ---------- */
  if (dran()) {
    const { ctx, page } = await open({ save: { tutorialDone: true, coins: 5000 } });
    await sub(page, "training"); await page.click("#btn-daily"); await page.waitForTimeout(200);
    ok(await page.evaluate(() => G.daily && G.match.rounds === 4), "Tages-Challenge startet mit 4 Mini-Spielen");
    ok(await winRun(page) === "won", "Tages-Challenge geschafft");
    await page.waitForTimeout(2700);
    ok(await page.evaluate(() => S.daily.count === 1 && S.daily.date === todayStr() && S.trophies.daily1), "Tag gezählt, Trophäe „Heute dabei“");
    ok(/Tages-Challenge/.test(await txt(page, "#over-coins")) && await page.evaluate(() => $("#btn-next").hidden), "40 Münzen für die Tages-Challenge, kein „Weiter“");
    const coins = await page.evaluate(() => S.coins);
    await page.click("#btn-again"); await page.waitForTimeout(100); await winRun(page); await page.waitForTimeout(2700);
    ok(await page.evaluate(() => S.daily.count === 1) && !/Tages-Challenge/.test(await txt(page, "#over-coins")), "Zweiter Lauf am selben Tag zählt nicht doppelt");
    ok(await page.evaluate(() => { const a = dailyDef("2026-12-24"), b = dailyDef("2026-12-24"), c = dailyDef("2026-12-25"); return JSON.stringify(a) === JSON.stringify(b) && (a.st !== c.st || a.games.join() !== c.games.join()); }), "Tages-Challenge: gleicher Tag gleich, anderer Tag anders");
    void coins;
    await page.evaluate(() => { $("#btn-menu").click(); });
    await sub(page, "kabine"); await page.click("#btn-trophies"); await page.waitForTimeout(150);
    ok(/von 48 Trophäen/.test(await txt(page, "#tro-count")) && await page.evaluate(() => document.querySelectorAll("#tro-list li.on").length >= 2), "Trophäenschrank zeigt geschaffte Trophäen");
    await page.screenshot({ path: `${SHOTS}/03-trophaeen.png` });
    await page.click("#tro-close");
    await sub(page, "kabine"); await page.click("#btn-shop"); await page.waitForTimeout(400);
    await page.click('#shop-cats button[data-c="cheer"]');
    await page.click('.item[data-id="j_cup"]');
    ok(await page.isDisabled("#btn-buy") && /Trophäe/.test(await txt(page, "#btn-buy")), "Trophäen-Sache ist nicht kaufbar");
    await page.click('.item[data-id="j_plane"]'); await page.click("#btn-buy");
    ok(/bestätigen/.test(await txt(page, "#btn-buy")), "Kauf braucht eine Bestätigung");
    await page.click("#btn-buy");
    ok(await page.evaluate(() => S.owned.includes("j_plane") && S.equip.cheer === "j_plane" && S.trophies.buy1), "Jubel gekauft, angelegt, Trophäe „Shopping“");
    await page.screenshot({ path: `${SHOTS}/04-kabine.png` });
    await noOverflow(page, "Kabine");
    await page.keyboard.press("Escape");
    ok(await vis(page, "#screen-start"), "Zurück schließt die Kabine");
    await ctx.close();
  }

  /* ---------- In der App: Vollversion gesperrt, Kaufseite, Elternfrage ---------- */
  if (dran()) {
    const career = {}; for (let st = 0; st < 2; st++) for (let m = 0; m < 8; m++) career[`s${st}m${m}`] = 3; career.s0h = 3; career.s1h = 3;
    const { ctx, page } = await open({ app: true, save: { tutorialDone: true, career } });
    ok(await page.evaluate(() => inApp() && !isFull() && proLocked(2) && !stageUnlocked(2) && stageUnlocked(1)), "App ohne Kauf: Stadien gesperrt, Waldrand offen");
    ok((await txt(page, "#btn-daily")).includes("Vollversion"), "Tages-Challenge verweist auf die Vollversion");
    await page.evaluate(() => { S.uiStage = 2; renderStart(); });
    ok(/Vollversion/.test(await txt(page, "#stage-note")), "Gesperrte Kulisse erklärt die Vollversion");
    /* Gratis-Probespiel im Stadion: Angebot genau einmal, keine Sterne */
    ok(await page.evaluate(() => !$("#stage-note").hidden) && /Probespiel/.test(await txt(page, "#btn-start")), "Stadion ohne Kauf: Probespiel statt Kaufseite");
    const probe = await page.evaluate(() => {
      window.requestAnimationFrame = () => 0; const r = [], sterne = totalStars(), spiel = () => { MATCH.kickoff(); let n = 0; while (MATCH.active() && n++ < 40000) { if (MATCH.G.info) $("#m-i-go").click(); MATCH.step(1 / 60); } r.push(n < 40000); };
      openPaywall(); r.push(!$("#pw-probe").hidden); closePaywall(); playProbe(); r.push(MATCH.active(), MATCH.G.plan.join("")); $("#m-quit").click(); r.push(S.probed); /* abgebrochen zählt nicht */
      playProbe(); spiel(); r.push(S.probed, !$("#fin").hidden, $("#fin-go").textContent); $("#fin-go").click(); r.push(!$("#paywall").hidden, $("#pw-probe").hidden); closePaywall();
      playProbe(); spiel(); r.push($("#fin-go").textContent, totalStars() === sterne, sanitize(JSON.parse(JSON.stringify(S))).probed); $("#fin-close").click(); $("#panel").hidden = true; S.uiStage = 2; renderStart(); return r; });
    ok(probe.join() === "true,true,ATFXP,false,true,true,true,Vollversion ansehen,true,true,true,Nochmal,true,true", "Probespiel: fünf Szenen, das Angebot kommt genau einmal (" + probe + ")");
    await page.click("#btn-start"); await page.waitForTimeout(150);
    ok(await vis(page, "#paywall") && await page.isDisabled("#pw-buy"), "Kaufseite öffnet; ohne Store ist Kaufen gesperrt");
    await page.screenshot({ path: `${SHOTS}/05-vollversion.png` });
    await page.evaluate(() => { iap.ready = true; renderPaywall(); });
    await page.click("#pw-buy"); await page.waitForTimeout(100);
    ok(await vis(page, "#gate"), "Vor dem Kauf kommt die Elternfrage");
    await page.fill("#gate-in", "1"); await page.click("#gate-ok");
    ok(await vis(page, "#gate") && /stimmt/.test(await txt(page, "#gate-msg")), "Falsche Antwort hält auf");
    await page.click("#gate-no");
    ok(!(await vis(page, "#gate")), "Elternfrage lässt sich abbrechen");
    await page.evaluate(() => setFull());
    ok(await page.evaluate(() => S.full && stageUnlocked(2) && isFull()), "Nach dem Kauf sind die Stadien offen");
    await page.evaluate(() => closePaywall());
    await page.evaluate(() => { S.full = false; persist(); });
    await sub(page); await page.click("#btn-settings");
    ok(await page.evaluate(() => $("#set-webfull-row").hidden), "In der App kein Test-Schalter für die Vollversion");
    await page.click("#set-parent");
    const a = await page.evaluate(() => gateAns); await page.fill("#gate-in", String(a)); await page.click("#gate-ok");
    ok(await vis(page, "#set-parent-box"), "Elternbereich öffnet nach richtiger Antwort");
    await page.click('#set-nobuy button[data-v="1"]');
    ok(await page.evaluate(() => S.settings.noBuy) && !(await vis(page, "#set-full")), "Kaufknöpfe ausgeblendet");
    await page.click("#set-close");
    await page.evaluate(() => openPaywall());
    ok(!(await vis(page, "#pw-buy")) && /ausgeschaltet/.test(await txt(page, "#pw-msg")), "Kaufseite ohne Kaufknopf, wenn Eltern Käufe ausschalten");
    await page.evaluate(() => closePaywall());
    /* Zurück-Taste */
    await page.evaluate(() => { document.dispatchEvent(new Event("deviceready")); openSettings(); document.dispatchEvent(new Event("backbutton")); });
    ok(!(await vis(page, "#settings")), "Zurück-Taste schließt die Einstellungen");
    await page.evaluate(() => document.dispatchEvent(new Event("backbutton")));
    ok(/noch einmal/.test(await txt(page, "#toast")), "Auf der Startseite: Hinweis vor dem Beenden");
    await ctx.close();
  }

  /* ---------- Spielstand-Code und Namen ---------- */
  if (dran()) {
    const { ctx, page } = await open({ save: { tutorialDone: true, coins: 777, player: { name: "<img src=x onerror=alert(1)>" } } });
    ok(await page.evaluate(() => !/[<>]/.test(player.name)), "Spielername ohne spitze Klammern");
    await sub(page); await page.click("#btn-settings"); await page.click("#set-export");
    const code = await page.evaluate(() => $("#set-code-out").value);
    ok(/^KM1-/.test(code), "Sicherungs-Code wird angezeigt");
    await page.click("#set-reset"); await page.click("#set-reset-yes");
    ok(await page.evaluate(() => S.coins === 0), "Neu anfangen löscht den Stand");
    await page.fill("#set-code-in", code); await page.click("#set-import");
    ok(await vis(page, "#set-import-confirm") && /777/.test(await txt(page, "#set-import-text")) && await page.evaluate(() => S.coins === 0), "Code laden fragt erst nach und zeigt beide Stände");
    await page.evaluate(() => { S.settings.sound = false; S.settings.pauseMin = 30; S.settings.noBuy = true; }); await page.click("#set-import-yes");
    ok(await page.evaluate(() => !S.settings.sound && S.settings.pauseMin === 30 && S.settings.noBuy), "Code laden lässt die Einstellungen des Geräts in Ruhe");
    ok(await page.evaluate(() => S.coins === 777), "Code stellt den Stand wieder her");
    await page.fill("#set-code-in", "KM1-kaputt"); await page.click("#set-import");
    ok(/Code/.test(await txt(page, "#set-msg")) && await page.evaluate(() => S.coins === 777), "Kaputter Code ändert nichts");
    for (const [sel, file] of [["#lnk-imp", "impressum.html"], ["#lnk-dat", "datenschutz.html"], ["#lnk-lic", "lizenzen.html"]]) ok((await page.getAttribute(sel, "href")) === file, `Link auf ${file}`);
    await page.click("#lnk-dat"); await page.waitForTimeout(300);
    ok(/Datenschutzerklärung/.test(await page.textContent("h1")), "Datenschutz öffnet in der App");
    await page.click("a.back"); await page.waitForTimeout(600);
    ok(await page.evaluate(() => typeof S === "object" && S.coins === 777), "Zurück führt in die App, Stand bleibt");
    await ctx.close();
  }

  /* ---------- Freier Angriff mit Steuerknopf ---------- */
  if (dran()) {
    const { ctx, page } = await open({ stick: true, save: { tutorialDone: true, settings: { pauseMin: 0, info: false } } });
    await page.waitForFunction(() => KM_MODELS.ready);
    await page.evaluate(() => {
      window.requestAnimationFrame = () => 0; window.lauf = (n, f) => { for (let i = 0; i < n && !(f && f()); i++) MATCH.step(1 / 60); };
      window.szene = (o) => { if (MATCH.active()) $("#m-quit").click(); $("#fin").hidden = true; openExtra(Object.assign({ st: 0, m: 0, tie: true, plan: "AAA", line: "" }, o), () => {}); MATCH.kickoff(); if (MATCH.G.info) $("#m-i-go").click(); };
      window.weg = () => { MATCH.G.fp.def.forEach((d) => { d.cd = 99; }); MATCH.opp.forEach((o, i) => { o.place(9 + i, 32, 0); }); }; /* Gegner aus dem Weg */
    });
    ok(await page.evaluate(() => { szene(); const s = $("#m-pad"); return S.settings.stick && MATCH.G.phase === "spiel" && !s.hidden && !$("#m-kick").hidden; }), "Steuerknopf ist voreingestellt, Knöpfe sind da");
    /* zwei Finger gleichzeitig: links laufen, rechts schießen */
    const zwei = await page.evaluate(() => {
      const st = $("#m-stick"), k = $("#m-kick"), r = st.getBoundingClientRect(), ev = (el, t, id, x, y) => el.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true })), x = r.left + 80, y = r.bottom - 90, h = MATCH.G.hero; weg(); const z0 = h.pos.z;
      ev(st, "pointerdown", 1, x, y); ev(st, "pointermove", 1, x, y - 60); lauf(60); const vor = z0 - h.pos.z; lauf(400, () => h.pos.z < 11);
      ev(k, "pointerdown", 2, 0, 0); ev(st, "pointermove", 1, x + 60, y); lauf(25); const kreuz = MATCH.B.cross.visible && MATCH.HD.aim.x > 1.5, hoch = MATCH.HD.hold; ev(k, "pointerup", 2, 0, 0); const p = MATCH.G.phase; ev(st, "pointerup", 1, x, y); lauf(200, () => MATCH.G.phase === "after");
      return { vor, kreuz, hoch, p, erg: MATCH.G.result, still: MATCH.pad.x === 0 && MATCH.pad.id == null }; });
    ok(zwei.vor > 3 && zwei.kreuz && zwei.hoch > 0.3 && zwei.p === "shot" && ["goal", "save"].includes(zwei.erg) && zwei.still, "Laufen, Zielen und Schießen mit zwei Fingern gleichzeitig " + JSON.stringify(zwei));
    /* Torwart: Der Sprung geht dahin, wohin der Daumen schiebt oder drückt, auch am Rand */
    const hecht = await page.evaluate(() => {
      const st = $("#m-stick"), cv = MATCH.B.renderer.domElement, ev = (el, t, id, x, y) => el.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true })), aus = [];
      const wer = () => { const d = MATCH.G.own.dive, x0 = MATCH.me().pos.x; if (!d) return "-"; lauf(20); return (d.side < 0) === (MATCH.me().pos.x - Math.sin(MATCH.me().roll) * 0.8 < x0) ? (d.side < 0 ? "R" : "L") : "Bild falsch"; };
      const drueck = () => { ev($("#m-kick"), "pointerdown", 2, 0, 0); ev($("#m-kick"), "pointerup", 2, 0, 0); };
      for (const plan of ["TTT", "QQQ"]) {
        const neu = () => { szene({ plan }); lauf(40); const b = $("#m-base").getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
        for (const [von, ...weg] of [[0, 40], [0, -40], [45], [-45], [45, 32], [-45, -32], [-65, -40], [-50, -30], [-65], [70, 40], [0, 60, 20], [0]]) { const [x, y] = neu(); ev(st, "pointerdown", 1, x + von, y); for (const w of weg) ev(st, "pointermove", 1, x + w, y); lauf(2); drueck(); aus.push(wer()); ev(st, "pointerup", 1, x, y); }
        /* Antippen und Wischen auf dem Spielfeld löst mit Steuerknopf keinen Sprung aus */
        for (const w of [0, 12, 60]) { const [x] = neu(), y = st.getBoundingClientRect().top - 12; ev(cv, "pointerdown", 3, x, y); ev(cv, "pointermove", 3, x + w, y); ev(cv, "pointerup", 3, x + w, y); aus.push(wer()); }
        aus.push("|");
      }
      /* Außerhalb des Tors rückt der Knopf weiter unter den Daumen */
      szene(); const r = st.getBoundingClientRect(), y = r.bottom - 90; ev(st, "pointerdown", 1, r.left + 100, y); const ruhe = MATCH.pad.x; ev(st, "pointermove", 1, r.left + 160, y); aus.push(ruhe, Math.round(MATCH.pad.x)); ev(st, "pointerup", 1, r.left + 160, y);
      return aus.join(""); });
    ok(hecht === "RLRLRLRRLLR----|".repeat(2) + "01", "Torwart hechtet immer dahin, wohin der Daumen zeigt (" + hecht + ")");
    const treu = await page.evaluate(() => { let n = 0, falsch = 0; szene({ plan: "A".repeat(20), m: 5 }); const g = MATCH.G; for (let i = 0; i < 20; i++) { MATCH.scene(i); lauf(20 + i * 6, () => g.phase !== "spiel"); if (g.phase !== "spiel") continue; const h = g.hero, to = g.fp.lead[g.fp.pick], frei = !MATCH.cutter(h.pos, to); MATCH.freePass(); lauf(150, () => g.phase !== "spiel" || !g.fp.ball); n++; if ((g.phase === "spiel" && g.hero !== h) !== frei) falsch++; } return [n, falsch]; });
    ok(treu[0] > 10 && !treu[1], "Pass: die Anzeige frei oder gedeckt stimmt immer mit dem Ergebnis überein (" + treu + ")");
    const steht = await page.evaluate(() => { szene({ m: 5 }); const g = MATCH.G; lauf(1500, () => g.phase !== "spiel"); const a = g.result, t = $("#m-task-s").textContent; szene(); weg(); let n = 0; while (g.phase === "spiel" && n++ < 3000) { weg(); MATCH.step(1 / 60); } return [a, t.includes("Kreis"), g.result, $("#m-shout").textContent]; });
    ok(steht.join() === "lost,true,lost,Zu langsam", "Stehen bleiben: Ball weg mit Tipp, ohne Gegner läuft die Zeit ab (" + steht + ")");
    const aus = await page.evaluate(() => { szene({ m: 5 }); const g = MATCH.G; lauf(600, () => g.fp.def.some((d) => d.st === 1)); const k = g.fp.def.findIndex((d) => d.st === 1), D = g.fp.def[k], o = MATCH.opp[k], h = g.hero, a = Math.atan2(D.z - o.pos.z, D.x - o.pos.x); h.pos.x -= Math.sin(a) * 2; h.pos.z += Math.cos(a) * 2; MATCH.B.ball.position.set(h.pos.x, 0.2, h.pos.z); lauf(90, () => D.st === 3); return [g.phase, D.st]; });
    ok(aus.join() === "spiel,3", "Aus dem roten Kreis gelaufen: Gegner ausgespielt (" + aus + ")");
    ok(await page.evaluate(() => { szene(); const g = MATCH.G; MATCH.pad.x = 1; MATCH.freeHold(); MATCH.pause(true); const r = MATCH.pad.x === 0 && MATCH.HD.hold < 0; MATCH.pause(false); lauf(5); return r && g.phase === "spiel"; }), "Pause lässt Steuerknopf und Schuss los");
    ok(await page.evaluate(() => { szene({ calm: true }); weg(); const g = MATCH.G; lauf(3600); return g.phase === "spiel"; }) , "Übungsmatch: keine Uhr im freien Angriff");
    const tor = await page.evaluate(() => { szene(); const g = MATCH.G; weg(); g.hero.pos.set(0, 0, 7); MATCH.B.ball.position.set(0, 0.2, 6.4); let n = 0; while (g.phase === "spiel" && n++ < 200) { weg(); const x = [-2.7, 2.7].find((v) => MATCH.judge(v, 0.8) === "goal"); if (x) MATCH.doShot(x, 0.8); else MATCH.step(1 / 60); } lauf(700, () => g.phase === "replay"); const r = [g.home, g.phase, $("#m-pad").hidden]; lauf(900, () => g.n === 1); r.push(g.n, g.phase); return r; });
    ok(tor.join() === "1,replay,true,1,spiel", "Tor aus dem freien Angriff mit Wiederholung, dann geht es weiter (" + tor + ")");
    /* Sprint, Dribbling und die übrigen Szenen mit Steuerknopf und Knöpfen */
    await page.evaluate(() => { window.drueck = (sel, t) => $(sel).dispatchEvent(new PointerEvent(t, { pointerId: 5, bubbles: true, cancelable: true })); window.stick = (x, y) => { MATCH.pad.x = x; MATCH.pad.y = y; }; });
    const spr = await page.evaluate(() => { const weit = (an) => { szene({ calm: true }); weg(); const h = MATCH.G.hero, z = h.pos.z; stick(0, -1); if (an) drueck("#m-run", "pointerdown"); lauf(90); const r = z - h.pos.z; return r; }; const a = weit(false), b = weit(true); lauf(90); const leer = MATCH.G.puste; drueck("#m-run", "pointerup"); stick(0, 0); lauf(300); return [b > a * 1.2, leer, MATCH.G.puste, MATCH.G.sta > 0.9, a.toFixed(1), b.toFixed(1)]; });
    ok(spr.slice(0, 4).join() === "true,true,false,true", "Sprint: schneller, Ausdauer leert und füllt sich (" + spr + ")");
    const drib = await page.evaluate(() => { szene({ plan: "XXX" }); const g = MATCH.G, r = [g.phase, g.fp.solo, $("#m-pass").hidden, $("#m-run").hidden]; MATCH.freePass(); r.push(!g.fp.ball); lauf(1500, () => g.phase !== "spiel"); r.push(g.result); return r; });
    ok(drib.join() === "spiel,true,true,false,true,lost", "Dribbling: frei laufen ohne Pass, wer stehen bleibt, verliert den Ball (" + drib + ")");
    /* Tricks am Gegner: richtiger Moment, Fehlversuch, Trickschule */
    await page.evaluate(() => { window.tritt = (kind, warte) => { const g = MATCH.G, b = $("#m-trick"); stick(0, -1); lauf(400, () => g.phase !== "spiel" || (kind === "tunnel" ? b.classList.contains("tunnel") : b.classList.contains("ready"))); if (g.phase !== "spiel") return false; if (warte) lauf(warte); drueck("#m-trick", "pointerdown"); if (kind !== "tunnel") { stick(kind === "links" ? -1 : kind === "rechts" ? 1 : 0, kind === "zurueck" ? 1 : 0); lauf(1); } drueck("#m-trick", "pointerup"); return !!g.fp.tk; }; });
    const tricks = await page.evaluate(() => ["links", "rechts", "zurueck", "tunnel"].map((k) => { let gut = 0; for (let i = 0; i < 12; i++) { szene({ plan: "XXX", st: i % 3, m: i % 8 }); const g = MATCH.G; if (tritt(k)) lauf(50, () => g.phase !== "spiel"); if (g.tricks === 1 && g.phase === "spiel") gut++; } stick(0, 0); return gut; }));
    ok(tricks.join() === "12,12,12,12", "Tricks: leuchtet der Knopf, sitzt der Trick, auf jeder Stufe (" + tricks + ")");
    const leer = await page.evaluate(() => { szene({ plan: "XXX" }); const g = MATCH.G; drueck("#m-trick", "pointerdown"); stick(1, 0); lauf(1); const r = [!!g.fp.tk]; MATCH.freeHold(); r.push(MATCH.HD.hold < 0); drueck("#m-trick", "pointerup"); stick(0, 0); weg(); lauf(100); r.push(g.tricks, g.fp.tk, g.phase); drueck("#m-trick", "pointerdown"); r.push(!!MATCH.pad.tr); MATCH.pause(true); r.push(MATCH.pad.tr); MATCH.pause(false); szene({ plan: "AAA" }); r.push($("#m-trick").hidden, $("#m-pass").hidden); return r; });
    ok(leer.join() === "true,true,0,,spiel,true,,false,false", "Trick ohne Gegner: zählt nicht, kein Schuss mittendrin, Pause lässt los (" + leer + ")");
    const schule = await page.evaluate(() => { if (MATCH.active()) $("#m-quit").click(); const c = S.coins, g = MATCH.G, K = { 1: "links", 2: "zurueck", 3: "tunnel" }, zeig = []; playSchool(); MATCH.kickoff(); $("#m-i-go").click(); lauf(400, () => g.fp.les.wait > 0); const wartet = !(g.fp.les.wait > 0); stick(0, -1); lauf(400, () => g.fp.les.wait > 0); const tipp = $("#m-task-t").textContent; let n = 0;
      while (MATCH.active() && n++ < 600) { if (g.info) $("#m-i-go").click(); const L = g.phase === "spiel" && g.fp.les; if (L) { zeig[g.n] = $("#m-kick").hidden && $("#m-base").dataset.zeig; if (!(L.wait > 0) && !g.fp.tk) tritt(K[g.kind]); lauf(20); } else if (g.phase === "spiel") { g.hero.pos.set(0, 0, 8); const x = [-2.7, 2.7].find((v) => MATCH.judge(v, 0.8) === "goal"); if (x) MATCH.doShot(x, 0.8); lauf(5); } else lauf(30); } stick(0, 0);
      return [wartet, tipp, zeig.join("+"), n < 600, !$("#fin").hidden, S.coins - c]; });
    ok(schule.join() === "true,Tipp,seite+zurueck+tunnel,true,true,0", "Trickschule: wartet, gibt Tipps, alle drei Tricks, nichts gewertet (" + schule + ")");
    const ecke = await page.evaluate(() => { const g = MATCH.G, geh = (i, n) => { const q = MATCH.spots[i], h = MATCH.me(); lauf(n || 240, () => { const dx = q[0] - h.pos.x, dz = q[1] - h.pos.z, l = Math.hypot(dx, dz); const f = l < 0.3 ? 0 : Math.min(1, l); stick(dx / (l || 1) * f, dz / (l || 1) * f); return g.phase !== "laufen" || g.path[g.step - 1] === i; }); stick(0, 0); };
      szene({ plan: "EEE" }); lauf(900, () => g.phase === "laufen"); const r = [g.phase, $("#m-stick").hidden]; for (const i of [...g.path]) geh(i); r.push(g.phase); lauf(300, () => g.phase === "spiel"); const z0 = g.hero.pos.z, x0 = g.hero.pos.x; stick(x0 > 0 ? -1 : 1, 0.3); lauf(20); r.push(g.phase, Math.abs(g.hero.pos.x - x0) > 0.7, $("#m-kick").hidden);
      stick(0.9, 0); drueck("#m-kick", "pointerdown"); lauf(25); drueck("#m-kick", "pointerup"); r.push(g.phase); stick(0, 0);
      szene({ plan: "EEE" }); lauf(900, () => g.phase === "laufen"); MATCH.hitSpot([0, 1, 2, 3, 4].find((i) => i !== g.path[0])); r.push(g.phase); lauf(900, () => g.phase === "laufen"); r.push(g.phase, Math.abs(MATCH.me().pos.z - 14.5) < 0.3); return r; });
    ok(ecke.join() === "laufen,false,flanke,spiel,true,false,shot,merken,laufen,true", "Ecke: Kreise abgelaufen, Flanke, selbst zum Tor laufen und schießen; nach einem Irrtum geht es von vorn (" + ecke + ")");
    const frei = await page.evaluate(() => { const g = MATCH.G; szene({ plan: "FFF" }); stick(1, 0); lauf(30); const x = g.cur.x; stick(-1, 0); drueck("#m-kick", "pointerdown"); lauf(40); const r = [g.phase, x > 1, g.cur.x === x, MATCH.HD.c < -1.5]; drueck("#m-kick", "pointerup"); r.push(g.phase, g.shot.c < -1.5); stick(0, 0); return r; });
    ok(frei.join() === "frei,true,true,true,shot,true", "Freistoß: Zielkreuz schieben, Effet mit gehaltenem Schuss (" + frei + ")");
    const halt = await page.evaluate(() => { const g = MATCH.G, r = []; for (const da of [1, 0]) { szene({ plan: "TTT" }); lauf(900, () => g.own.ft >= 0); r.push($("#m-kick").textContent.trim()); if (da) { stick(-g.own.side, 0); drueck("#m-kick", "pointerdown"); } lauf(200, () => g.phase === "after"); stick(0, 0); r.push(g.result); } return r; });
    ok(halt.join() === "Hechten,save,Hechten,concede", "Torwart: Steuerknopf und Hechten (" + halt + ")");
    const elf = await page.evaluate(() => { const g = MATCH.G, k = MATCH.keeper; szene({ plan: "PPP" }); let weit = 0, z = 0, li = 0, re = 0; for (let i = 0; i < 400; i++) { MATCH.step(1 / 60); weit = Math.max(weit, Math.abs(MATCH.keeper.pos.x)); z = Math.max(z, Math.abs(MATCH.keeper.pos.z)); li = Math.min(li, MATCH.keeper.lean); re = Math.max(re, MATCH.keeper.lean); }
      szene({ plan: "PPP" }); lauf(400, () => MATCH.keeper.lean > 0.95 && MATCH.judge(-2.6, 0.9) === "goal"); MATCH.doShot(-2.6, 0.9); lauf(75); const falsch = MATCH.keeper.roll < -0.8 && g.result === "goal"; szene({ plan: "QQQ" }); lauf(30); return [weit < 0.35, z < 0.3, li < -0.8 && re > 0.8, falsch, Math.abs(MATCH.me().pos.z) < 0.3]; });
    ok(elf.every(Boolean), "Elfmeter: Torwart steht mittig auf der Linie, verlagert sein Gewicht und springt auch in die falsche Ecke (" + elf + ")");
    const werte = await page.evaluate(() => {
      const g = MATCH.G, alt = JSON.stringify(S.skills), messe = (l, o) => { for (const k of SKILL_IDS) Object.assign(S.skills[k], { lvl: l, top: l }); const r = [];
        szene(Object.assign({ plan: "XXX" }, o)); const z = g.hero.pos.z; stick(0, -1); lauf(20); r.push(z - g.hero.pos.z); stick(0, 0);
        szene(Object.assign({ plan: "PPP" }, o)); r.push(g.free.reach, g.free.T, MATCH.lv.tol); return r; };
      const a = messe(0), b = messe(10), d = messe(10, { fair: true }), stark = perkTxt("augehand", perkPct(S.skills, "augehand"));
      S.skills.augehand.lvl = 3; const bleibt = perkPct(S.skills, "augehand"), s2 = sanitize(JSON.parse(JSON.stringify(S))).skills.augehand.top; S.skills = JSON.parse(alt);
      return [b[0] > a[0] * 1.08, b[1] < a[1] - 0.05, b[2] < a[2], b[3] > a[3] * 1.2, d.every((x, i) => Math.abs(x - a[i]) < 0.02), stark, bleibt, s2]; });
    ok(werte.join() === "true,true,true,true,true,Schusskraft +20 %,20,10", "Stufen aus dem Kopf-Profil wirken im Match, im Duell nicht, und sinken nie (" + werte + ")");
    const takt = await page.evaluate(() => { const g = MATCH.G; szene({ plan: "DDD" }); let n = 0; while (g.phase === "takt" && n++ < 3000) { if (g.hop > 0 && g.tapped == null && g.hopT >= MATCH.lv.beat) drueck("#m-pass", "pointerdown"); MATCH.step(1 / 60); } return [g.phase, g.perfect >= 3, $("#m-stick").hidden]; });
    ok(takt[0] === "trick" && takt[1], "Doppelpass mit dem Pass-Knopf (" + takt + ")");
    for (const st of [0, 1, 2]) {
      const r = await page.evaluate((st) => { $("#over").hidden = true; if (MATCH.active()) $("#m-quit").click(); S.full = true; for (let m = 0; m < 8; m++) S.career[`s${st}m${m}`] = 3; startRun({ mode: "highlight", st }); if (!MATCH.active()) return null; MATCH.kickoff(); const g = MATCH.G; let n = 0, unten = 0;
        while (MATCH.active() && n++ < 40000) { stick(0, 0);
          if (g.phase === "slalom") { const q = g.slal.list[g.slal.next]; if (q) stick(Math.max(-1, Math.min(1, (q.x - g.slal.x) * 4)), 0); }
          if (g.phase === "frei") { const C = g.cur || { x: 0, y: 1.2 }, z = st ? [0.3, 2.35] : [-1.45, 0.62], a = MATCH.HD.aim; stick(Math.max(-1, Math.min(1, (z[0] - C.x) * 3)), Math.max(-1, Math.min(1, (C.y - z[1]) * 3))); if (g.t > 1.6 && a && ["in", "bar"].includes(MATCH.judge(a.x, a.y))) { drueck("#m-kick", "pointerdown"); drueck("#m-kick", "pointerup"); } }
          MATCH.step(1 / 60); }
        return [n < 40000, g.hlN, g.plan.length]; }, st);
      ok(r && r[0] && r[1] >= (st === 2 ? 9 : 4), `Highlight ${["Torwand", "Latte", "Slalom"][st]} mit Steuerknopf (` + r + ")");
    }
    await page.evaluate(() => { $("#over").hidden = true; szene(); });
    ok(await page.evaluate(() => { $("#m-quit").click(); openSettings(); $("#set-stick [data-v='0']").click(); const a = !JSON.parse(localStorage.getItem("kickmind.save")).settings.stick; closeSettings(); szene(); const b = MATCH.G.phase === "scan" && $("#m-pad").hidden; $("#m-quit").click(); return a && b && sanitize({}).settings.stick; }), "Einstellung Wischen: der bisherige Angriff kommt zurück");
    await ctx.close();
  }

  /* ---------- Übungsmatch, Highlights in 3D, Tricks ---------- */
  /* Spielt das laufende Match zu Ende; Highlights zielen auf ein Loch oder die Latte */
  const BOT = () => {
    window.requestAnimationFrame = () => 0;
    window.bot = () => {
      MATCH.kickoff(); const M = MATCH, g = M.G, seen = {}; let n = 0;
      while (M.active() && n++ < 40000) {
        if (g.info) $("#m-i-go").click();
        seen[g.phase] = 1;
        if (g.phase === "scan") g.look = Math.sin(g.t * 1.6) * 0.6;
        if (g.phase === "pass" && g.t > 0.3 && !M.blocker(g.lead[g.freeMate])) M.doPass(g.freeMate);
        if (g.phase === "takt" && g.hop > 0 && g.tapped == null && g.hopT >= M.lv.beat) g.tapped = 0;
        if (g.phase === "laufen" && g.step < g.path.length && g.t > 0.4 + g.step * 0.5) { const q = M.spots[g.path[g.step]], p = M.B.toScreen(q[0], 0, q[1]); M.tapSpot(p.x, p.y); }
        if (g.phase === "run" && g.t > 0.3) { const x = [-2.7, 2.7].find((v) => M.judge(v, 0.8) === "goal"); if (x) M.doShot(x, 0.8); }
        if (g.phase === "dribbel") { const f = g.drib.foes[g.drib.next]; if (f && f.st === 1 && !f.fake && f.t > 0.1 && f.now === f.side && !f.done) { f.done = true; M.doDodge(-f.side); } }
        if (g.phase === "slalom") { const q = g.slal.list[g.slal.next]; if (q) g.slal.x = q.x; }
        if (g.phase === "frei" && g.t > 0.4) {
          if (g.kind === "W") M.doShot(-1.45, 0.62); else if (g.kind === "L") M.doShot(0.3, 2.35);
          else { let hit = null; for (const x of [-2.7, 2.7, -2.2, 2.2, 0]) for (const y of [0.6, 1.3, 1.9]) for (const c of [0, -2, 2, -2.6, 2.6]) if (!hit && M.judge(x, y, c) === "goal") hit = [x, y, c]; if (hit) M.doShot(...hit); }
        }
        if (g.phase === "kontra" && g.own.ft >= 0 && !g.own.dive) M.doDive(-g.own.side * 60, 0);
        if (g.phase === "replay") g.rt += 1;
        M.step(1 / 60);
      }
      return { fertig: n < 40000, seen: Object.keys(seen), hl: g.hlN, tricks: g.tricks, home: g.home };
    };
  };
  if (dran()) {
    const career = {}; for (let st = 0; st < 5; st++) for (let m = 0; m < 8; m++) career[`s${st}m${m}`] = 3;
    const { ctx, page } = await open({ save: { tutorialDone: true, career, settings: { pauseMin: 0, webFull: true } } });
    await page.waitForFunction(() => KM_MODELS.ready); await page.evaluate(BOT);
    for (let st = 0; st < 5; st++) {
      const r = await page.evaluate((st) => { startRun({ mode: "highlight", st }); if (!MATCH.active()) return null; const r = bot(); return { ...r, stars: S.career[HIGHLIGHTS[st].id] || 0, over: G.state }; }, st);
      ok(r && r.fertig && r.hl >= 3 && r.stars >= 1 && r.over === "won", `Highlight ${st + 1} in 3D: bis zum Ende gespielt, Sterne gezählt ` + JSON.stringify(r));
    }
    const lose = await page.evaluate(() => { startRun({ mode: "highlight", st: 0 }); MATCH.kickoff(); const g = MATCH.G; let n = 0; while (MATCH.active() && n++ < 40000) { if (g.info) $("#m-i-go").click(); MATCH.step(1 / 60); } return [g.hlN, G.state, S.career[HIGHLIGHTS[0].id] >= 1].join(); });
    ok(lose === "0,over,true", "Highlight verloren: kein Punkt, frühere Sterne bleiben (" + lose + ")");
    ok(await page.evaluate(() => { MATCH.on = false; startRun({ mode: "highlight", st: 0 }); const r = !MATCH.active() && G.mode === "highlight"; MATCH.on = true; showScreen("start"); return r; }), "Highlight ohne 3D: die einfache Fassung springt ein");
    await ctx.close();
  }
  if (dran()) {
    const { ctx, page } = await open({ save: { tutorialDone: true, settings: { pauseMin: 0 } } });
    await page.waitForFunction(() => KM_MODELS.ready); await page.evaluate(BOT);
    const ue = await page.evaluate(() => { const c = S.coins; playPractice(); const r = bot(); return { ...r, fin: !$("#fin").hidden, coins: S.coins - c, games: S.stats.games, stars: totalStars(), pr: S.practiced }; });
    ok(ue.fertig && ue.fin && ue.coins === 0 && ue.games === 0 && ue.stars === 0 && ue.pr && ["pass", "takt", "laufen", "frei", "kontra", "dribbel"].every((p) => ue.seen.includes(p)), "Übungsmatch: alle Szenen, nichts gewertet " + JSON.stringify(ue));
    ok(ue.tricks >= 1, "Dreimal Perfekt im Doppelpass: der gewählte Trick ist zu sehen");
    const ruhe = await page.evaluate(() => { $("#fin").hidden = true; playPractice(); MATCH.kickoff(); const g = MATCH.G; g.plan[1] = "A"; MATCH.scene(1); if (g.info) $("#m-i-go").click(); let n = 0; while (g.phase !== "pass" && n++ < 3000) MATCH.step(1 / 60); for (let i = 0; i < 7200; i++) MATCH.step(1 / 60); const r = [g.phase, MATCH.us[3].pos.z > 15]; $("#m-quit").click(); return r.join(); });
    ok(ruhe === "pass,true", "Übungsmatch wartet auch zwei Minuten lang auf den Pass, ohne wegzulaufen (" + ruhe + ")");
    ok(await page.evaluate(() => ["around", "rainbow", "neck", "spin"].every((k) => { const T = SHOP.find((i) => i.kind === k); S.owned.push(T.id); S.equip.trick = T.id; startRun({ mode: "match", st: 0, m: 0 }); MATCH.kickoff(); const g = MATCH.G; g.plan[1] = "D"; MATCH.scene(1); g.info = false; g.hero = MATCH.us[3]; MATCH.startTrick(); let n = 0, good = true; while (g.phase === "trick" && n++ < 400) { MATCH.step(1 / 60); const b = MATCH.B.ball.position; good = good && [b.x, b.y, b.z].every(Number.isFinite) && b.y > 0; } $("#m-quit").click(); return good && n > 20 && n < 400; })), "Alle vier Trickarten laufen im Match");
    /* Nichts hängt am vorigen Match; im Duell ist jede Szene unabhängig von der vorigen */
    ok(await page.evaluate(() => { $("#over").hidden = true; startRun({ mode: "match", st: 0, m: 0 }); MATCH.kickoff(); Object.assign(MATCH.G, { lastFree: 2, swap: true }); $("#m-quit").click(); startRun({ mode: "match", st: 0, m: 0 }); const g = MATCH.G; const r = g.lastFree === -1 && !g.swap; $("#m-back").click(); return r; }), "Neues Match beginnt ohne Reste des vorigen");
    await ctx.close();
  }

  /* ---------- Kauf wartet auf Freigabe, Abbruch, beschädigter Stand, Jonglieren mit Pause ---------- */
  if (dran()) {
    const { ctx, page } = await open({ save: { tutorialDone: true, settings: { pauseMin: 0 } } });
    const kauf = await page.evaluate(async () => {
      const cb = {}, w = { productUpdated(f) { cb.pu = f; return w; }, approved() { return w; }, verified() { return w; }, finished(f) { cb.fin = f; return w; }, pending(f) { cb.pend = f; return w; } }; let onErr, antwort;
      window.cordova = { platformId: "ios" };
      window.CdvPurchase = { Platform: { APPLE_APPSTORE: "a", GOOGLE_PLAY: "g" }, ProductType: { NON_CONSUMABLE: "n" }, ErrorCode: { PAYMENT_CANCELLED: 6777006 }, store: { register() {}, when: () => w, error(f) { onErr = f; }, initialize: async () => {}, owned: () => false, get: () => ({ getOffer: () => ({ order: async () => antwort() }) }) } };
      const warte = () => new Promise((r) => setTimeout(r, 40)); initIap(); await warte(); const o = {};
      antwort = () => undefined; openPaywall(); buyFull(); await warte(); o.laeuft = iap.busy; cb.pend({ products: [{ id: PRODUCT_ID }] }); o.wartet = !iap.busy && iap.pending && !$("#pw-buy").disabled && $("#pw-msg").textContent.length > 10; closePaywall();
      antwort = () => { const e = { isError: true, code: 6777006, message: "The user cancelled the order." }; onErr(e); return e; }; openPaywall(); buyFull(); await warte(); o.abbruch = !iap.busy && !iap.error;
      antwort = () => { const e = { isError: true, code: 1, message: "Something broke" }; onErr(e); return e; }; buyFull(); await warte(); o.fehler = !/Something/.test($("#paywall").textContent) && iap.error.length > 5; closePaywall();
      cb.fin({ products: [{ id: PRODUCT_ID }] }); o.voll = S.full; return o;
    });
    ok(Object.values(kauf).every(Boolean), "Kauf: wartet auf Freigabe ohne zu sperren, Abbruch ist kein Fehler, Meldungen auf Deutsch " + JSON.stringify(kauf));
    const q = await ctx.newPage(); watch(q); await q.addInitScript(() => { localStorage.setItem("kickmind.save", '{"v":1,"coins":99'); }); await q.goto(APP); await q.waitForTimeout(400);
    ok(await q.evaluate(() => HAD_SAVE === false), "Beschädigter Stand gilt als fehlend, damit die zweite Kopie zurückgeholt wird"); await q.close();
    await page.evaluate(() => { delete window.cordova; window.requestAnimationFrame = () => 0; });
    const jo = await page.evaluate(() => {
      JONG.open(); JONG.step(0.016); JONG.stage.three.renderer.render = () => {}; JONG.start(); const J = JONG.J, r = {};
      goBack(); r.pause = J.paused && !$("#j-sheet").hidden; const y = JONG.M.p.y; for (let i = 0; i < 60; i++) JONG.step(1 / 60); r.still = JONG.M.p.y === y; goBack(); r.weiter = !J.paused && J.state === "spiel";
      J.n = 12; J.state = "fällt"; const b = S.jong.best; JONG.close(); r.zaehlt = S.jong.best === Math.max(b, 12) && !JONG.active(); return r;
    });
    ok(Object.values(jo).every(Boolean), "Jonglieren: Pause hält den Ball an, Verlassen im falschen Moment verliert den Rekord nicht " + JSON.stringify(jo));
    await ctx.close();
  }
  /* „Fertig“ ist in jedem langen Fenster sofort sichtbar, Tippflächen sind groß genug */
  if (dran()) for (const [w, h] of [[320, 568], [390, 844], [844, 390]]) {
    const { ctx, page } = await open({ viewport: { width: w, height: h }, save: { tutorialDone: true } });
    for (const [auf, box, zu] of [["openSettings()", "#settings", "#set-close"], ["$('#btn-album').click()", "#album", "#alb-close"], ["$('#btn-trophies').click()", "#trophies", "#tro-close"]]) {
      await page.evaluate(auf); await page.waitForTimeout(250);
      const r = await page.evaluate(([box, zu]) => { const b = document.querySelector(zu), q = b.getBoundingClientRect(), e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); const klein = [...document.querySelectorAll(box + " button, " + box + " input, " + box + " select")].filter((x) => { const k = x.getBoundingClientRect(); return k.width && (k.height < 43.5); }).map((x) => x.id || x.className || x.textContent.trim()); return { da: q.top >= 0 && q.bottom <= innerHeight + 1 && (e === b || b.contains(e)), klein }; }, [box, zu]);
      ok(r.da && !r.klein.length, `${w}×${h} ${box}: „Fertig“ sofort sichtbar, alles gut tippbar ${r.klein.join(",")}`); await page.click(zu);
    }
    await ctx.close();
  }

  /* Ecke mit Steuerknopf: jeder Kreis lässt sich antippen, auch wo die Fläche des Steuerknopfs darüberliegt */
  if (dran()) for (const [w, h] of [[360, 640], [320, 568], [390, 844], [844, 390]]) {
    const { ctx, page } = await open({ viewport: { width: w, height: h }, stick: true, save: { tutorialDone: true } });
    await page.waitForFunction(() => KM_MODELS.ready);
    const r = [];
    for (let k = 0; k < 5; k++) {
      const p = await page.evaluate((k) => {
        window.requestAnimationFrame = () => 0; if (MATCH.active()) $("#m-quit").click(); $("#fin").hidden = true;
        openExtra({ st: 0, m: 0, tie: true, plan: "EEE", line: "" }, () => {}); MATCH.kickoff(); if (MATCH.G.info) $("#m-i-go").click();
        for (let i = 0; i < 900 && MATCH.G.phase !== "laufen"; i++) MATCH.step(1 / 60);
        MATCH.G.path = [k, (k + 1) % 5]; const q = MATCH.spots[k]; return MATCH.B.toScreen(q[0], 0, q[1]);
      }, k);
      await page.mouse.click(p.x, p.y);
      r.push(await page.evaluate((k) => { const g = MATCH.G, s = g.step; for (let i = 0; i < 90; i++) MATCH.step(1 / 60); const q = MATCH.spots[k], h = MATCH.me().pos; return s === 1 && g.step === 1 && Math.hypot(h.x - q[0], h.z - q[1]) < 0.4; }, k));
    }
    ok(r.every(Boolean), `${w}×${h}: Ecke, alle fünf Kreise antippbar, der Spieler läuft hin (${r})`);
    /* Ziehen am Steuerknopf direkt über dem Kreis bleibt Laufen und wählt nichts */
    const z = await page.evaluate(() => { MATCH.G.path = [1, 0]; MATCH.G.step = 0; MATCH.G.again = false; const q = document.querySelector("#m-stick").getBoundingClientRect(); return { x: q.left + 60, y: q.top + 20 }; });
    await page.mouse.move(z.x, z.y); await page.mouse.down(); await page.mouse.move(z.x + 40, z.y, { steps: 4 });
    const zieh = await page.evaluate(() => MATCH.pad.x > 0.5); await page.mouse.up();
    ok(zieh && await page.evaluate(() => MATCH.G.step === 0 && MATCH.G.phase === "laufen" && !MATCH.G.again && MATCH.pad.x === 0), `${w}×${h}: Ziehen am Steuerknopf zählt nicht als Tippen`);
    await ctx.close();
  }

  /* Geräusche an/aus (Einstellungen und Pause), Zoomen ist abgeschaltet */
  if (dran()) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "de-DE", hasTouch: true, isMobile: true }), page = await ctx.newPage(); watch(page);
    await page.goto(APP); await page.evaluate(() => localStorage.setItem("kickmind.save", JSON.stringify({ tutorialDone: true, practiced: true }))); await page.goto(APP); await page.waitForTimeout(600);
    await page.tap("#btn-settings"); await page.tap('#set-fx [data-v="0"]');
    ok(await page.evaluate(() => !S.settings.fx && !audio.fxOn && audio.on && audio.musicOn && $("#set-fx [data-v='0']").getAttribute("aria-pressed") === "true"), "Geräusche aus, Musik bleibt an");
    await page.goto(APP); await page.waitForTimeout(600);
    ok(await page.evaluate(() => !audio.fxOn && !S.settings.fx && S.settings.music), "Geräusche aus bleibt nach dem Neustart gespeichert");
    await page.tap("#btn-start"); await rivalCard(page); await page.evaluate(() => { MATCH.kickoff(); if (MATCH.G.info) $("#m-i-go").click(); });
    const still = await page.evaluate(() => audio.crowdOn()); await page.tap("#m-btn-pause"); await page.screenshot({ path: `${SHOTS}/pause-geraeusche.png` });
    await page.tap('#m-fx [data-v="1"]'); await page.tap("#m-resume"); const laut = await page.evaluate(() => audio.crowdOn() && S.settings.fx);
    await page.tap("#m-btn-pause"); await page.tap('#m-fx [data-v="0"]'); await page.tap("#m-resume");
    ok(!still && laut && await page.evaluate(() => !audio.crowdOn()), "Geräusche lassen sich in der Pause des Matches umschalten");
    ok(await page.evaluate(() => { setSound(false); setFx(true); return audio.on && audio.fxOn && S.settings.sound; }), "Geräusche einschalten hebt „Ton aus“ auf");
    await ctx.close();
    /* Zwei Finger auseinanderziehen: Karriere und Einstellungen bleiben, wie sie sind. Gegenprobe ohne die Sperre */
    const zoom = async (frei) => {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await c.newPage(), out = []; watch(p);
      if (frei) await p.route("**/index.html", async (r) => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace("maximum-scale=1, user-scalable=no, ", "").replace("touch-action: pan-x pan-y;", "") }); });
      await p.goto(APP); await p.evaluate(() => localStorage.setItem("kickmind.save", JSON.stringify({ tutorialDone: true, practiced: true }))); await p.goto(APP); await p.waitForTimeout(600);
      const cdp = await c.newCDPSession(p), t = (type, d) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: d ? [{ x: 195 - d, y: 500, id: 1 }, { x: 195 + d, y: 500, id: 2 }] : [] });
      for (const auf of ["openPanel('karriere')", "closePanel(); openSettings()"]) {
        await p.evaluate(auf); await p.waitForTimeout(200); await t("touchStart", 30); for (let d = 40; d <= 150; d += 10) { await t("touchMove", d); await p.waitForTimeout(16); } await t("touchEnd", 0); await p.waitForTimeout(300); out.push(await p.evaluate(() => visualViewport.scale));
      }
      await c.close(); return out;
    };
    const zu = await zoom(false), offen = await zoom(true);
    ok(zu.every((z) => z === 1) && offen[0] > 1.2, `Zoomen mit zwei Fingern ist aus (${zu}, Gegenprobe ${offen})`);
  }

  /* ---------- Englisch und kleine Displays ---------- */
  for (const [w, h, loc] of [[360, 740, "en-GB"], [320, 568, "de-DE"], [768, 1024, "en-US"]]) {
    const { ctx, page } = await open({ viewport: { width: w, height: h }, locale: loc, save: { tutorialDone: true } });
    const en = loc.startsWith("en");
    ok(await page.evaluate(() => LANG) === (en ? "en" : "de"), `${w}px: Sprache ${en ? "Englisch" : "Deutsch"} automatisch`);
    if (en) ok((await txt(page, "#btn-start")).includes("Kick-off") && (await txt(page, "#t-daily")).includes("Daily"), "Englische Startseite");
    await noOverflow(page, `${w}px Startseite`);
    await page.screenshot({ path: `${SHOTS}/06-start-${w}.png` });
    await page.click("#btn-start"); await rivalCard(page);
    const card = await page.evaluate(() => { const b = $("#m-back").getBoundingClientRect(), t = $("#m-r-day").getBoundingClientRect(); return t.top >= 0 && b.bottom <= innerHeight && b.right <= innerWidth; });
    ok(card, `${w}px: Rivalen-Karte passt auf den Bildschirm`);
    if (en) { const t = await txt(page, "#m-rival"); ok(/Concrete Kickers/.test(t) && !/[äöüß„]/.test(t), "Englisch: Rivalen-Karte übersetzt"); }
    const seen = await page.evaluate(() => { MATCH.kickoff(); MATCH.G.plan[0] = "E"; MATCH.scene(0); for (let i = 0; i < 400 && MATCH.G.phase !== "laufen"; i++) MATCH.step(1 / 60); for (let i = 0; i < 60; i++) MATCH.step(1 / 60); const r = MATCH.spots.map((q) => MATCH.B.toScreen(q[0], 0, q[1])).every((p) => p.x > 20 && p.x < innerWidth - 20 && p.y > 130 && p.y < innerHeight - 20); $("#m-quit").click(); MATCH.on = false; return r; });
    ok(seen, `${w}px: alle Punkte der Ecke sind im Bild`);
    await page.evaluate(() => startRun({ mode: "match", st: 0, m: 0 })); await page.waitForTimeout(200);
    await noOverflow(page, `${w}px Spiel`);
    await page.evaluate(() => beginPlay()); await page.waitForTimeout(300);
    const pb = await page.evaluate(() => { const r = ui.play.getBoundingClientRect(); return [r.width, r.height]; });
    ok(pb[0] >= 280 && pb[1] >= 180, `${w}px: Spielfläche groß genug (${Math.round(pb[0])}×${Math.round(pb[1])})`);
    await page.screenshot({ path: `${SHOTS}/07-spiel-${w}.png` });
    if (en) {
      const leftover = await page.evaluate(() => { const rx = /\b(und|nicht|Spieltag|Münzen|Runde|Tippe|Sterne)\b|[äöüß]/; const out = []; const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { if (n.parentElement.closest("script,style,textarea")) continue; const t = n.data.trim(); if (t && rx.test(t) && !/Deutsch/.test(t)) out.push(t.slice(0, 50)); } return out; });
      ok(!leftover.length, "Englisch: keine deutschen Reste im Spiel " + leftover.slice(0, 5).join(" | "));
    }
    await ctx.close();
  }
  /* Sprache umschalten */
  if (dran()) {
    const { ctx, page } = await open({ save: { tutorialDone: true } });
    await sub(page); await page.click("#btn-settings"); await page.click('#set-lang button[data-v="en"]'); await page.waitForTimeout(800);
    ok(await page.evaluate(() => LANG === "en" && S.settings.lang === "en") && (await txt(page, "#btn-start")).includes("Kick-off"), "Sprache auf Englisch umgestellt und gespeichert");
    await ctx.close();
  }

  ok(errors.length === 0, "Keine Fehler in der Konsole" + (errors.length ? ":\n  " + errors.join("\n  ") : ""));
  await browser.close();
  console.log(fehler ? `\n${fehler} Fehler` : "\nAlles in Ordnung");
  process.exit(fehler ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
