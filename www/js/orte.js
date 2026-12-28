/* KickMind – Kulissen mit Bande für Freundschaftsspiele: Bolzplatzkäfig und Halle.
   Maße kommen aus ORTE (data.js), gespielt wird in spiel.js. Aussehen wie die Stadien in buehne.js:
   Die Bühne ruft den Bauplan (build) und den Bodenbelag (boden) über ihren Namen auf. */
'use strict';

THEMES.push(
  { build: 'kaefig', boden: 'tartan', fog: ['#5a4a86', 50, 160], sky: [[0, '#12183f'], [0.3, '#2f2f78'], [0.41, '#7d4c9a'], [0.47, '#e8747c'], [0.5, '#ffb877'], [1, '#ffb877']], hemi: ['#c6ccff', '#4a4668', 0.75], key: ['#fff0d2', 1.75], back: ['#ff9d6b', 0.75], rim: '#ffcfa0', chalk: 0.9 },
  { build: 'halle', boden: 'parkett', fog: ['#e8dcc6', 60, 200], sky: [[0, '#d9d3c6'], [1, '#d9d3c6']], hemi: ['#fff8ea', '#b98a55', 0.85], key: ['#fff6e4', 1.55], back: ['#cfe0ff', 0.45], rim: '#fff4dc', chalk: 0.85, linie: '#1f4fa8' }
);

Object.assign(Buehne.prototype, {
  /* Bodenbeläge, eine Kachel ist 10 m groß */
  tartan(g, w, h, rnd) {
    g.fillStyle = '#2f5f9e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(130,175,235,0.16)' : 'rgba(10,24,58,0.18)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(12,26,60,0.07)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 50, 8 + rnd() * 18, rnd() * 3, 0, 7); g.fill(); }
  },
  parkett(g, w, h, rnd) {
    const n = 32, b = w / n; for (let x = 0; x < n; x++) { let y = -rnd() * 160; while (y < h) { const l = 90 + rnd() * 90, t = rnd(); g.fillStyle = `rgb(${Math.round(186 + t * 20)},${Math.round(128 + t * 18)},${Math.round(72 + t * 16)})`; g.fillRect(x * b, y, b, l); g.fillStyle = 'rgba(90,50,20,0.28)'; g.fillRect(x * b, y, b, 1.5); y += l; } g.fillStyle = 'rgba(90,50,20,0.2)'; g.fillRect(x * b, 0, 1, h); }
  },
  /* Bande rundum mit Öffnung für beide Tore. mal(g, w, h) bemalt 8 m Bande, hoch: Höhe in m */
  bandeRundum(o, hoch, mal, kante) {
    const T = THREE, S = this.scene, { W, L } = o, D = 0.14, t = this.tex(1024, 128, mal), auf = POST_B, stuecke = [[-W - D / 2, L / 2, L + 2 * D, Math.PI / 2], [W + D / 2, L / 2, L + 2 * D, -Math.PI / 2]], b = W - auf;
    t.wrapS = T.RepeatWrapping; t.anisotropy = 4; const oben = new T.MeshStandardMaterial({ color: kante, roughness: 0.5 });
    for (const z of [-D / 2, L + D / 2]) for (const s of [-1, 1]) stuecke.push([s * (auf + b / 2), z, b, z < 0 ? 0 : Math.PI]);
    for (const [x, z, len, ry] of stuecke) {
      const u = t.clone(); u.needsUpdate = true; u.repeat.x = len / 8; const m = new T.MeshStandardMaterial({ map: u, roughness: 0.6 }), w = new T.Mesh(new T.BoxGeometry(len, hoch, D), [oben, oben, oben, oben, m, m]); w.position.set(x, hoch / 2, z); w.rotation.y = ry; w.receiveShadow = true; S.add(w);
      const k = new T.Mesh(new T.BoxGeometry(len + 0.04, 0.07, D + 0.05), oben); k.position.set(x, hoch + 0.03, z); k.rotation.y = ry; S.add(k);
    }
    return stuecke;
  },
  /* Gitter oder Fangnetz von y0 bis y1 über der Bande, über den Toren ab Lattenhöhe */
  gitter(stuecke, o, y0, y1, zeichne, deckung, masche) {
    const T = THREE, S = this.scene, t = this.tex(64, 64, zeichne); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
    const feld = (x, z, len, ry, a, b) => { const u = t.clone(); u.needsUpdate = true; u.repeat.set(len / masche, (b - a) / masche); const m = new T.Mesh(new T.PlaneGeometry(len, b - a), new T.MeshBasicMaterial({ map: u, transparent: true, opacity: deckung, side: T.DoubleSide, depthWrite: false })); m.position.set(x, (a + b) / 2, z); m.rotation.y = ry; S.add(m); };
    for (const [x, z, len, ry] of stuecke) feld(x, z, len, ry, y0, y1); for (const z of [-0.07, o.L + 0.07]) feld(0, z, POST_B * 2, 0, GOAL_H + 0.12, y1);
  },
  pfosten(liste, r, h, mat) {
    const T = THREE, m4 = new T.Matrix4(), P = new T.InstancedMesh(new T.CylinderGeometry(r, r, h, 6), mat, liste.length); liste.forEach(([x, z], i) => P.setMatrixAt(i, m4.makeTranslation(x, h / 2, z))); P.frustumCulled = false; this.scene.add(P);
  },
  schrift(g, t, x, y, gr, c, rand) { g.font = `900 ${gr}px "Big Shoulders Display", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (rand) { g.lineJoin = 'round'; g.lineWidth = gr / 7; g.strokeStyle = rand; g.strokeText(t, x, y); } g.fillStyle = c; g.fillText(t, x, y); },

  /* Bolzplatzkäfig zwischen Hochhäusern: Holzbande mit Graffiti, Gitter, vier Lampen, das Viertel schaut durch den Zaun zu */
  kaefig() {
    const T = THREE, S = this.scene, o = ORTE[1], { W, L } = o, rnd = seeded(31), HOCH = 4.2, std = (c, x) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85 }, x || {}));
    const st = this.bandeRundum(o, 1.1, (g, w, h) => {
      const f = ['#e0554a', '#f0b23c', '#2fa58f', '#7a5ae0']; for (let i = 0; i < 8; i++) { g.fillStyle = f[i % 4]; g.fillRect(i * w / 8, 0, w / 8, h); g.fillStyle = 'rgba(20,16,40,0.35)'; g.fillRect(i * w / 8, 0, 4, h); }
      for (let y = 1; y < 4; y++) { g.fillStyle = 'rgba(20,16,40,0.2)'; g.fillRect(0, y * h / 4, w, 3); } for (let i = 0; i < 260; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(20,16,40,0.09)'; g.fillRect(rnd() * w, rnd() * h, 8 + rnd() * 30, 2); }
      this.schrift(g, 'KICKMIND', w * 0.28, h * 0.52, 92, '#f7f3e6', '#1b1a2e'); this.schrift(g, '★', w * 0.58, h * 0.52, 90, '#ffd23f', '#1b1a2e'); this.schrift(g, _t('Käfig').toUpperCase(), w * 0.8, h * 0.52, 92, '#ffd23f', '#1b1a2e');
    }, '#3a3f5c');
    this.gitter(st, o, 1.14, HOCH, (g) => { g.strokeStyle = 'rgba(222,228,245,0.95)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke(); }, 0.42, 0.42);
    const stahl = std('#59607e', { metalness: 0.35, roughness: 0.5 }), p = []; for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) p.push([s * (W + 0.16), i * L / 8]); for (const z of [-0.16, L + 0.16]) for (const x of [-W * 0.7, -POST_B, POST_B, W * 0.7]) p.push([x, z]); this.pfosten(p, 0.06, HOCH, stahl);
    const holm = (x, z, len, ry) => { const m = new T.Mesh(new T.BoxGeometry(len, 0.09, 0.09), stahl); m.position.set(x, HOCH, z); m.rotation.y = ry; S.add(m); }; holm(-W - 0.16, L / 2, L, Math.PI / 2); holm(W + 0.16, L / 2, L, Math.PI / 2); holm(0, -0.16, 2 * W, 0); holm(0, L + 0.16, 2 * W, 0);
    /* Pflaster rund um den Käfig */
    const pt = this.tex(256, 256, (g, w, h) => { g.fillStyle = '#74738c'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = Math.round(rnd() * 16); g.fillStyle = `rgb(${112 + v},${111 + v},${136 + v})`; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 32 + 1, 30, 30); } }); pt.wrapS = pt.wrapT = T.RepeatWrapping; pt.anisotropy = 4;
    const pm = (x, z, w, d) => { const u = pt.clone(); u.needsUpdate = true; u.repeat.set(w / 4, d / 4); const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map: u, roughness: 0.95 })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.006, z); m.receiveShadow = true; S.add(m); }; pm(-W - 20.2, L / 2, 40, 100); pm(W + 20.2, L / 2, 40, 100); pm(0, -20.2, 2 * W + 0.4, 40); pm(0, L + 20.2, 2 * W + 0.4, 40);
    /* Hochhäuser mit Licht in den Fenstern */
    const win = this.tex(128, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g.fillStyle = rnd() < 0.42 ? '#ffd98a' : '#3b4266'; g.fillRect(9 + x * 30, 9 + y * 31, 20, 19); } }); const hc = ['#a8607a', '#6d6fae', '#c98a63', '#5f8aa8', '#8f6fa8'], dach = std('#3d3a58');
    const haus = (x, z, w, h, ry, i) => { const m = new T.Mesh(new T.BoxGeometry(w, h, 9), std(hc[i % 5], { map: win, emissive: '#ffb75e', emissiveIntensity: 0.05 })); m.position.set(x, h / 2, z); m.rotation.y = ry; S.add(m); const d = new T.Mesh(new T.BoxGeometry(w + 0.6, 0.5, 9.6), dach); d.position.set(x, h + 0.25, z); d.rotation.y = ry; S.add(d); };
    for (let i = 0; i < 6; i++) haus(-32 + i * 13, -24 - (i % 2) * 5, 10.5, 13 + rnd() * 10, 0, i); for (let i = 0; i < 4; i++) { haus(-29, -6 + i * 14, 10.5, 13 + rnd() * 9, Math.PI / 2, i + 1); haus(29, -6 + i * 14, 10.5, 13 + rnd() * 9, -Math.PI / 2, i + 3); haus(-20 + i * 13, L + 25, 10.5, 12 + rnd() * 8, Math.PI, i); }
    const KM = window.KM_MODELS; for (const [x, z, s] of [[-14, -9, 2.1], [13.5, -10, 2.4], [-18, 8, 2.2], [18.5, 15, 2.3], [-17.5, 24, 2.1], [5, -11.5, 1.9]]) { const b = KM && KM.get(x < 0 ? 'baum_a' : 'baum_b'); if (b) { b.position.set(x, 0, z); b.rotation.y = x; b.scale.setScalar(s); b.traverse((k) => { if (k.isMesh) k.castShadow = false; }); S.add(b); } }
    this.lampen([[-W - 1.2, 3], [W + 1.2, 3], [-W - 1.2, L - 3], [W + 1.2, L - 3]], 8.5, stahl);
    /* Kinder und Nachbarn: vorn stehend am Gitter, dahinter auf Bänken */
    const seats = [], holz = std('#a5693c'), steh = (x, z, ry) => seats.push([new T.Vector3(x, 0, z), ry, rnd() < 0.6]); for (let z = 1.5; z < L - 1; z += 0.95) for (const s of [-1, 1]) { if (rnd() < 0.62) steh(s * (W + 0.95 + rnd() * 0.3), z, s < 0 ? Math.PI / 2 : -Math.PI / 2); if (rnd() < 0.35) steh(s * (W + 1.9 + rnd() * 0.5), z + 0.4, s < 0 ? Math.PI / 2 : -Math.PI / 2); }
    for (let x = -W + 0.6; x < W; x += 0.95) if (Math.abs(x) > POST_B + 0.3 && rnd() < 0.8) steh(x, -1 - rnd() * 0.5, 0);
    for (const x of [-6.3, 0, 6.3]) { const b = new T.Mesh(new T.BoxGeometry(5.2, 0.12, 0.5), holz); b.position.set(x, 0.5, -4.2); S.add(b); for (let i = 0; i < 6; i++) if (rnd() < 0.85) seats.push([new T.Vector3(x - 2.1 + i * 0.84, 0.56, -4.2), 0, rnd() < 0.6, true]); }
    this.fansAt(seats, rnd);
  },
  /* Lampen an Masten mit Schein */
  lampen(liste, h, mat) {
    const T = THREE, S = this.scene, licht = new T.MeshBasicMaterial({ color: '#fff6d8', toneMapped: false, fog: false }); this.pfosten(liste, 0.1, h, mat);
    for (const [x, z] of liste) { const k = new T.Mesh(new T.BoxGeometry(1.5, 0.35, 0.6), licht); k.position.set(x - Math.sign(x) * 0.5, h, z); S.add(k); const s = new T.Sprite(new T.SpriteMaterial({ map: this.glowTex, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, opacity: 0.75 })); s.position.set(x - Math.sign(x) * 0.5, h, z); s.scale.setScalar(5); S.add(s); }
  },

  /* Halle: Parkett, weiße Bande, Fangnetz, Tribüne an den Seiten, Hallendach mit Lichtbändern.
     Wände und Dach zeigen nur nach innen: Steht die Kamera draußen, sieht man durch sie hindurch */
  halle() {
    const T = THREE, S = this.scene, o = ORTE[2], { W, L } = o, rnd = seeded(47), H = 11, X = W + 7.2, Z0 = -7.5, Z1 = L + 7.5, std = (c, x) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85 }, x || {}));
    const st = this.bandeRundum(o, 1.05, (g, w, h) => { [['#f7f5ee', this.col], ['#2f7fe8', '#ffffff'], ['#f7f5ee', '#1b1a2e'], ['#ffd23f', '#1b1a2e']].forEach(([b, f], i) => { g.fillStyle = b; g.fillRect(i * w / 4, 0, w / 4, h); if (b === '#f7f5ee' && luminance(f) > 0.7) f = '#1b1a2e'; this.schrift(g, i % 2 ? _t('Halle').toUpperCase() : 'KICKMIND', (i + 0.5) * w / 4, h * 0.53, 72, f); }); g.fillStyle = 'rgba(30,30,60,0.3)'; g.fillRect(0, h - 8, w, 8); }, '#d42f42');
    this.gitter(st, o, 1.1, 4.6, (g) => { g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 3; g.strokeRect(0, 0, 64, 64); }, 0.26, 0.3);
    /* Wände mit Holz unten und Fensterband oben */
    const wt = this.tex(512, 512, (g, w, h) => { g.fillStyle = '#ece4d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#c08a55'; g.fillRect(0, h * 0.62, w, h * 0.38); for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(80,44,16,0.22)'; g.fillRect(i * w / 16, h * 0.62, 3, h * 0.38); } g.fillStyle = '#d42f42'; g.fillRect(0, h * 0.58, w, h * 0.035); for (let i = 0; i < 4; i++) { g.fillStyle = '#7f8ba6'; g.fillRect(i * w / 4 + 8, h * 0.1, w / 4 - 16, h * 0.24); g.fillStyle = '#cfe6f8'; g.fillRect(i * w / 4 + 14, h * 0.115, w / 4 - 28, h * 0.21); } }); wt.wrapS = T.RepeatWrapping;
    const wand = (x, z, len, ry) => { const u = wt.clone(); u.needsUpdate = true; u.repeat.x = len / 12; const m = new T.Mesh(new T.PlaneGeometry(len, H), std('#ffffff', { map: u })); m.position.set(x, H / 2, z); m.rotation.y = ry; S.add(m); }, tief = Z1 - Z0; wand(0, Z0, 2 * X, 0); wand(0, Z1, 2 * X, Math.PI); wand(-X, L / 2, tief, Math.PI / 2); wand(X, L / 2, tief, -Math.PI / 2);
    const dach = new T.Mesh(new T.PlaneGeometry(2 * X, tief), std('#b9b2a4', { side: T.FrontSide })); dach.rotation.x = Math.PI / 2; dach.position.set(0, H, L / 2); S.add(dach);
    /* Träger und Lichtbänder hängen unter dem Dach. Die Spielkamera steht darüber: auch sie zeigen nur nach unten */
    const nachUnten = (x, y, z, w, d, m) => { const q = new T.Mesh(new T.PlaneGeometry(w, d), m); q.rotation.x = Math.PI / 2; q.position.set(x, y, z); S.add(q); }, traeger = std('#8a5f3a'), licht = new T.MeshBasicMaterial({ color: '#fffbe8', toneMapped: false, fog: false });
    for (let i = 0; i < 7; i++) nachUnten(0, H - 0.4, Z0 + (i + 0.5) * tief / 7, 2 * X, 0.5, traeger); for (let i = 0; i < 6; i++) for (const x of [-9, -3, 3, 9]) nachUnten(x, H - 0.3, Z0 + (i + 1) * tief / 7, 2.6, 0.6, licht);
    /* Sprossenwand und Banner hinter dem Tor */
    const holz = std('#b9824e'); for (const x of [-W - 3.6, W + 3.6]) { const n = 11, sp = new T.InstancedMesh(new T.BoxGeometry(2.4, 0.07, 0.07), holz, n), m4 = new T.Matrix4(); for (let i = 0; i < n; i++) sp.setMatrixAt(i, m4.makeTranslation(x, 0.4 + i * 0.28, Z0 + 0.25)); sp.frustumCulled = false; S.add(sp); for (const k of [-1.2, 1.2]) { const b = new T.Mesh(new T.BoxGeometry(0.1, 3.5, 0.16), holz); b.position.set(x + k, 1.75, Z0 + 0.2); S.add(b); } }
    const bt = this.tex(1024, 160, (g, w, h) => { g.fillStyle = '#1b1a2e'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); this.schrift(g, 'KICKMIND CUP', w / 2, h / 2 + 4, 116, '#ffd23f'); }), bn = new T.Mesh(new T.PlaneGeometry(9.6, 1.5), new T.MeshBasicMaterial({ map: bt, color: '#e6e2da' })); bn.position.set(0, 5.3, Z0 + 0.1); S.add(bn);
    /* Drei Reihen an jeder Seite, dazu eine Bank hinterm Tor */
    const seats = [], stufe = std('#8a93b4'), reihe = (x, z, len, ry, y) => { const b = new T.Mesh(new T.BoxGeometry(len, y, 0.9), stufe); b.position.set(x, y / 2, z); b.rotation.y = ry; b.receiveShadow = true; S.add(b); for (let d = -len / 2 + 0.5; d < len / 2 - 0.2; d += 0.8) if (rnd() < 0.82) seats.push([new T.Vector3(x + Math.cos(ry) * d, y, z - Math.sin(ry) * d), ry, rnd() < (x < 0 ? 0.75 : 0.4), true]); };
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) reihe(s * (W + 2.2 + k * 0.95), L / 2, L - 2, s < 0 ? Math.PI / 2 : -Math.PI / 2, 0.5 + k * 0.5); reihe(0, -4.6, 2 * W - 3, 0, 0.5); this.fansAt(seats, rnd);
  }
});
const POST_B = GOAL_W / 2 + 0.14; /* halbe Toröffnung in der Bande */
