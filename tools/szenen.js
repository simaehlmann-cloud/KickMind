/* KickMind – Szenen für Store-Bilder und Vorschauvideos (nicht Teil der App).
   Gemeinsam genutzt von tools/screenshots.js und tools/video/capture.js:
   vorbereiteter Spielstand, Uhr von Hand und ein Spieler, der das freie Spiel (spiel.js) selbst steuert.
   Gezeigt wird immer das echte Spiel, gesteuert über dieselben Knöpfe wie am Handy. */
"use strict";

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

/* Läuft in der Seite: legt window.SZ mit allen Helfern an und hält die Uhr der App an */
function inDerSeite() {
  window.requestAnimationFrame = () => 0;
  const zufall = Math.random, saat = (n) => { Math.random = seeded(n * 7919 + 17); };
  const knopf = (sel, an) => { const n = $(sel); if (n) n.style.background = an ? "#4a4f8c" : ""; };

  /* ---------- Freies Spiel: wer steuert, sieht aus wie ein Daumen ---------- */
  function stick(x, y) {
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } SPIEL.pad.x = x; SPIEL.pad.y = y;
    $("#s-knob").style.transform = `translate(${x * 46}px, ${y * 46}px)`; $("#s-stick").classList.toggle("an", l > 0.1);
  }
  const druck = {}; /* Knopf leuchtet kurz auf */
  const tippe = (sel, fn) => { druck[sel] = 0.22; fn(); };
  let A = null;
  function denke(h) {
    const M = SPIEL, g = M.G, b = M.b, ich = M.ich; A.t += h; for (const k in druck) { druck[k] -= h; knopf(k, druck[k] > 0); }
    if (g.phase !== "spiel" || !ich) { stick(0, 0); return; }
    if (g.ruh) { stick(0, 0); if (g.ruh.p === ich && g.ruh.da && g.ruh.t > 0.35) { if (g.ruh.art === "anstoss") stick(0, -1); else tippe("#s-b", M.tasteB); } return; }
    const p = ich.k.pos, foes = M.team[1].filter((f) => !f.gk && !(f.stun > 0)), nah = foes.map((f) => ({ f, d: Math.hypot(f.k.pos.x - p.x, f.k.pos.z - p.z), vorn: f.k.pos.z < p.z + 0.4 })).filter((q) => q.vorn).sort((a, c) => a.d - c.d)[0];
    if (b.flanke && b.zu === ich) { stick(0, 0); if (!g.wunsch && b.flanke.T - b.flanke.t < 0.75) tippe("#s-a", M.tasteA); return; }
    if (b.own === ich) {
      A.ball += h; if (g.halt >= 0) { stick(A.ecke, -0.4); druck["#s-a"] = 0.1; if (g.halt > A.kraft) { M.losA(); } return; }
      if (ich.tk) return;
      if (A.art === "flanke") { /* an den Flügel, dann hoch in die Mitte */
        if (M.flankeMoeglich() && p.z < 9.5) { stick(0, 0); tippe("#s-b", M.tasteB); return; }
        const s = p.x >= 0 ? 1 : -1, zx = s * 7.6 - p.x, zz = 6.5 - p.z; let x = zx * 0.35, y = -1; if (Math.abs(zx) < 0.5) x = 0; if (zz > 0) y = 0; if (nah && nah.d < 2 && Math.abs(p.x) > 6.8) x = s; stick(x, y); return;
      }
      const weit = A.weit, frei = Math.min(9, ...foes.map((f) => Math.hypot(f.k.pos.x - p.x, f.k.pos.z - p.z)));
      if (p.z < weit && Math.abs(p.x) < 6.5 && (frei > 1 || p.z < 7)) { A.ecke = (M.team[1][M.team[1].length - 1].k.pos.x > 0 ? -1 : 1) * 0.9; stick(A.ecke, -0.4); tippe("#s-a", M.tasteA); return; }
      if (nah && nah.d < 2.1 && A.ball > 0.5 && A.t - A.trick > 2.2 && !(ich.trickR > 0)) { A.trick = A.t; const s = nah.f.k.pos.x > p.x ? -1 : 1; druck["#s-trick"] = 0.3; M.trickAn(); stick(s, 0); return; }
      const w = M.passWahl(ich, null); if (w && A.ball > A.pass && w.frei > 1.1 && w.m.k.pos.z < p.z - 1 && nah && nah.d < 4) { A.ball = 0; stick(0, 0); tippe("#s-b", M.tasteB); return; }
      let x = -p.x * 0.06, y = -1; if (nah && nah.d < 4) x += (p.x - nah.f.k.pos.x >= 0 ? 1 : -1) * (4 - nah.d) * 0.4; if (Math.abs(p.x) > M.W - 2) x = -Math.sign(p.x) * 0.5; M.pad.run = nah ? nah.d > 4 : true; stick(x, y); return;
    }
    A.ball = 0; M.pad.run = false; if (b.own && b.own.t === 0) { stick(0, 0); return; }
    const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || 1; stick(dx / d, dz / d);
  }
  /* Neuer Anpfiff mit fester Saat: stand 1:1 kurz vor Schluss, wir haben Anstoß */
  function anstoss(o, n) {
    const M = SPIEL, g = M.G; saat(n); for (const p of [...M.team[0], ...M.team[1]]) { p.denk = 0.2; p.ox = p.oz = 0; p.wahl = (p.i + 0.5) / 5; p.s = null; p.k.act = "lauf"; p.k.finte = p.k.look = null; p.k.roll = p.k.lift = 0; p.k.root.visible = true; }
    g.zeit = 0; g.lupe = 1; g.wunsch = null; g.idle = 0; g.fest = 0; g.netz = false; g.phase = "info"; $("#s-shout").hidden = true; $("#s-wdh").hidden = true; $("#s-flash").className = "m-flash"; M.B.ct = 0.01; M.B.stepConf(0.02); $("#s-go").click();
    g.half = 2; g.uhr = o.uhr == null ? 52 : o.uhr; g.stand = (o.stand || [1, 1]).slice(); $("#s-score").textContent = g.stand.join(":"); M.B.score(g.stand.join(":"));
    const r = seeded(n + 3); A = { t: 0, ball: 0, trick: -9, ecke: 0.9, art: o.art || "sturm", weit: (o.ort ? 9 : 11) + r() * 5, kraft: 0.25 + r() * 0.25, pass: 0.5 + r() * 1.2 };
  }
  function schritt(h) { denke(h); SPIEL.step(h); }
  /* Spielen, bis eine Saat die gewünschte Szene liefert. Gibt Saat und Zeitpunkte zurück (s seit Anpfiff) */
  function suche(o) {
    const H = 1 / 30, M = SPIEL, g = M.G; let gut = null;
    for (let n = o.ab || 1; n < (o.ab || 1) + (o.max || 400); n++) {
      anstoss(o, n); const e = { n, tor: 0, trick: 0, akro: 0, schuss: 0, weg: 0, wand: 0, paesse: 0 }; let t = 0, st = g.stat[0];
      while (t < (o.bis || 22)) {
        schritt(H); t += H; if (!e.trick && st.stehen > 0) e.trick = t; if (o.ort && !e.wand && t > 1 && M.b.own === M.ich && M.ich) { const x = M.pad.x, y = M.pad.y, l = Math.hypot(x, y), w = g.halt < 0 && $("#s-shout").hidden ? M.passWahl(M.ich, l > 0.25 ? [x / l, y / l] : null) : null; if (w && w.wand && Math.min(...M.team[1].map((f) => Math.hypot(f.k.pos.x - M.ich.k.pos.x, f.k.pos.z - M.ich.k.pos.z))) > 1.7) e.wand = t; } const a = M.alleAkro(); if (a && !e.akro) e.akro = t; if (!e.schuss && M.b.schuss && M.b.last && M.b.last.t === 0) e.schuss = t;
        if (g.phase === "tor") { if (g.torT === 0) e.tor = t; else e.weg = t; break; } if (g.phase !== "spiel") break;
        if (g.stat[1].besitz > 2.5) break;
      }
      e.paesse = st.an; if (e.tor >= (o.ab_t || 0.1) && (!o.will || o.will.every((k) => e[k]))) { gut = e; break; }
    }
    return gut;
  }
  /* Szene mit bekannter Saat ohne Bild bis zur Zeit t vorspulen */
  function spule(o, n, t) { anstoss(o, n); const k = Math.round(t * 30); for (let i = 0; i < k; i++) schritt(1 / 30); }
  function frei(o) { MATCH.close(); if (SPIEL.active()) SPIEL.schluss(); G.state = "menu"; openSpiel(Object.assign({ stufe: 1, onDone() {}, onFail() {} }, o)); }

  /* CSS-Bewegungen laufen mit unserer Uhr statt mit der echten Zeit */
  function css(h) { for (const a of document.getAnimations()) { try { if (a.playState !== "paused") a.pause(); const T = a.effect.getComputedTiming().endTime, t = (a.currentTime || 0) + h * 1000; if (isFinite(T) && t >= T) a.finish(); else a.currentTime = t; } catch (e) { /* schon weg */ } } }
  /* Kleiner Hinweis, wenn das Bild einen Teil der Vollversion zeigt (Vorgabe des App Store für gekaufte Inhalte) */
  function voll(an) { let n = $("#sz-voll"); if (!n) { n = el("div"); n.id = "sz-voll"; n.style.cssText = "position:fixed;left:12px;top:66px;z-index:999;padding:6px 11px;border-radius:999px;background:#14162e;color:#ffd23f;font:700 13px/1.2 Barlow,sans-serif"; document.body.append(n); } n.textContent = LANG === "en" ? "Full version (in-app purchase)" : "Vollversion (In-App-Kauf)"; n.hidden = !an; }
  /* Jonglieren: bis Kontakt n richtig tippen */
  function jong(h) { const M = JONG.M, J = JONG.J; if (M && M.v < 0 && J.state === "spiel") { const w = J.task ? J.task.want(J.n + 1, J.last)[0] : ["foot", "knee", "head"][J.n % 3]; if (Math.abs(M.p.y - JONG.stage.three.ch.contacts[w].y) < 0.1) JONG.tap(w); } JONG.step(h); }
  function jongStart(n) { S.uiStage = 0; saat(5); JONG.open(); JONG.step(0.016); JONG.start(); const J = JONG.J, R = JONG.stage.three.renderer, malen = R.render; R.render = () => {}; let k = 0; while (J.n < n && k++ < 9000) jong(1 / 60); R.render = malen; }

  window.SZ = { css, voll, jong, jongStart, stick, saat, anstoss, schritt, suche, spule, frei, zufall: () => { Math.random = zufall; }, get A() { return A; },
    /* Match-Szene k in Kulisse st */
    match: (st, k, m) => { if (SPIEL.active()) SPIEL.schluss(); startRun({ mode: "match", st, m: m || 3 }); MATCH.kickoff(); const g = MATCH.G; g.home = 2; g.away = 1; g.charge = 1; g.plan[1] = k; S.cnt.games = GAMES.map((x, i) => i); MATCH.scene(1); g.home = 2; g.away = 1; $("#m-score").textContent = "2:1"; },
    lauf: (s) => { for (let i = 0; i < Math.round(s * 60); i++) MATCH.step(1 / 60); MATCH.B.render(); } };
}

const CHROM = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
module.exports = { demoSave, inDerSeite, CHROM };
