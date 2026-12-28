/* KickMind – Bühne fürs Match: Bolzplatz oder Abendstadion, Figuren, Ball, Effekte.
   Die Figuren sind die aus der App (ThreeRenderer.rebuild in stage.js). Damit acht davon
   gleichzeitig auf einem Handy laufen, wird jede zu einem Körper mit Gelenken zusammengefasst
   (rund fünf statt achtzig Zeichenaufrufe je Figur).
   Maße: 1 Einheit = 1 Meter, Torlinie bei z = 0, das Feld liegt bei z > 0. */
'use strict';

const GOAL_W = 6.4, GOAL_H = 2.3, BALL_R = 0.2;

/* Gemeinsamer Unterbau: nutzt die Bau-Methoden der App ohne deren eigene Leinwand */
function borrow(scene, fig) {
  const o = Object.create(ThreeRenderer.prototype);
  return Object.assign(o, {
    T: THREE, scene, demo: false, figFn: () => fig, BALL_R, lost: false, ballId: fig ? fig.ball.id : '', J: { t: 0, mode: 'steht' },
    sp: new Springs(Object.fromEntries(['kHip', 'kKnee', 'kAnk', 'sHip', 'sKnee', 'sAnk', 'hipsY', 'spX', 'spZ', 'hdX', 'hdZ', 'lSh', 'rSh', 'lEl', 'rEl', 'lShX', 'rShX', 'hair'].map((k) => [k, [100, 0.6]])))
  });
}

/* Tricks im Match: Dauer in Sekunden und Ballweg (Abstand vor der Figur, Höhe) bei Fortschritt s */
const TRICK_TIME = { around: 1.15, rainbow: 1.15, neck: 1.7, spin: 1.35 };
function trickBall(kind, s) {
  const bow = (a, b, h, t) => lerp(a, b, t) + 4 * t * (1 - t) * h;
  if (kind === 'rainbow') { const t = smooth(0.12, 1, s) * 0.55 + clamp((s - 0.12) / 0.88, 0, 1) * 0.45; return [lerp(-0.42, 0.95, t), bow(BALL_R, BALL_R, 2.15, t)]; }
  if (kind === 'neck') { if (s < 0.3) { const t = s / 0.3; return [lerp(0.5, -0.12, t), bow(0.3, 1.62, 0.55, t)]; } if (s < 0.68) return [-0.12, 1.62]; const t = (s - 0.68) / 0.32; return [lerp(-0.12, 0.75, t), bow(1.62, BALL_R, 0.3, t)]; }
  if (kind === 'spin') return [0.42 + 0.25 * s, bow(0.3, BALL_R, 2.3, s)];
  return [0.52, bow(0.3, 0.3, 0.55, s)]; /* Weltumrundung */
}

const REST = { lhX: -0.08, lk: 0.14, la: -0.06, rhX: -0.08, rk: 0.14, ra: -0.06, lhZ: 0.05, rhZ: -0.05, y: -0.01, spX: 0.05, spY: 0, spZ: 0, hdX: 0, hdY: 0, lsX: -0.1, lsZ: 0.3, le: -0.4, rsX: -0.1, rsZ: -0.3, re: -0.4 };

/* Geometrie vereinfachen: Ecken, die im selben Würfel der Kantenlänge z liegen und zum selben Gelenk
   (mit colors: auch zur selben Farbe) gehören, werden eine. Zusammengefallene Dreiecke entfallen. */
const tint = (v) => Math.max(0, Math.min(12, Math.round(v * 12)));
function thin(g, z, colors) {
  const A = g.attributes, P = A.position, N = A.normal, C = A.color, S = A.skinIndex, ix = g.index, map = new Map(), to = new Uint32Array(P.count), pos = [], nor = [], col = [], si = [], cnt = [];
  for (let i = 0; i < P.count; i++) {
    /* Schlüssel als eine Zahl (unter 2^53), viel schneller als Text: Ort je 10 Bit, Gelenk, Farbe, Richtung */
    let k = (((Math.round(P.getX(i) / z) + 512) * 1024 + Math.round(P.getY(i) / z) + 512) * 1024 + Math.round(P.getZ(i) / z) + 512) * 40 + S.getX(i);
    if (colors) k = ((((k * 13 + tint(C.getX(i))) * 13 + tint(C.getY(i))) * 13 + tint(C.getZ(i))) * 27) + (Math.round(N.getX(i)) + 1) * 9 + (Math.round(N.getY(i)) + 1) * 3 + Math.round(N.getZ(i)) + 1;
    let n = map.get(k); if (n == null) { n = cnt.length; map.set(k, n); cnt.push(0); pos.push(0, 0, 0); nor.push(0, 0, 0); col.push(C.getX(i), C.getY(i), C.getZ(i)); si.push(S.getX(i), 0, 0, 0); }
    to[i] = n; cnt[n]++; pos[n * 3] += P.getX(i); pos[n * 3 + 1] += P.getY(i); pos[n * 3 + 2] += P.getZ(i); nor[n * 3] += N.getX(i); nor[n * 3 + 1] += N.getY(i); nor[n * 3 + 2] += N.getZ(i);
  }
  const m = cnt.length, idx = [], w = new Float32Array(m * 4);
  for (let n = 0; n < m; n++) { w[n * 4] = 1; const l = Math.hypot(nor[n * 3], nor[n * 3 + 1], nor[n * 3 + 2]) || 1; for (let j = 0; j < 3; j++) { pos[n * 3 + j] /= cnt[n]; nor[n * 3 + j] /= l; } }
  for (let i = 0; i < ix.count; i += 3) { const a = to[ix.getX(i)], b = to[ix.getX(i + 1)], c = to[ix.getX(i + 2)]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  const q = new THREE.BufferGeometry(), F = (n, a, s) => q.setAttribute(n, new THREE.BufferAttribute(a, s)); q.setIndex(m > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
  F('position', new Float32Array(pos), 3); F('normal', new Float32Array(nor), 3); F('color', new Float32Array(col), 3); F('skinIndex', new Uint8Array(si), 4); F('skinWeight', w, 4); return q;
}
const FEIN = [0.03, 0.045, 0.018], SHADE_MAT = new THREE.MeshBasicMaterial(); /* Kantenlänge in m: Körper und Umrisslinie der einfachen Figuren, Umrisslinie von dir und dem Rivalen */
class Kicker {
  /* low: weniger Dreiecke, für Figuren, die nie groß im Bild sind */
  constructor(scene, look, low) {
    const fig = Object.assign(figureOf(null), look), b = borrow(scene, fig);
    HAARE.low = !!low; try { b.rebuild(); } finally { HAARE.low = false; }
    this.low = !!low; this.ch = b.ch; this.b = b; this.root = b.ch.root; this.scene = scene; this.fig = fig;
    this.cur = Object.assign({}, REST); this.tgt = Object.assign({}, REST);
    this.pos = new THREE.Vector3(); this.yaw = Math.PI; this.yawT = Math.PI; this.speed = 0; this.phase = Math.random() * 6; this.kick = -1; this.act = 'lauf'; this.actT = 0; this.roll = 0; this.lift = 0; this.jump = null;
    this.bake(); this.face('focus'); if (scene.userData.figs) scene.userData.figs.push(this);
  }
  /* Alle Teile mit ihrem Gelenk zu einem SkinnedMesh verschmelzen */
  bake() {
    const T = THREE, ch = this.ch, root = this.root;
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.updateMatrixWorld(true);
    const bones = [root, ch.J.hips, ch.Lg.hip, ch.Lg.knee, ch.Lg.ank, ch.Rg.hip, ch.Rg.knee, ch.Rg.ank, ch.J.spine, ch.La.sh, ch.La.el, ch.Ra.sh, ch.Ra.el, ch.J.head, ...ch.hair.sway];
    const keep = new Set([ch.face.smile, ch.face.open, ch.face.o]);
    const boneOf = (o) => { for (let p = o; p; p = p.parent) { const i = bones.indexOf(p); if (i >= 0) return i; } return 0; };
    const parts = { body: [], hull: [], kit: [] }, drop = [], skin = new T.Color(this.fig.skin);
    let kitMat = null, num = null;
    root.traverse((m) => {
      if (!m.isMesh) return;
      let k = m; while (k && !keep.has(k)) k = k.parent;
      if (k) return;
      const mt = m.material;
      if (mt.map && mt.transparent) { num = m; return; }
      drop.push(m);
      const col = mt.color.clone(); if (mt.transparent) col.lerpColors(skin, mt.color, mt.opacity);
      const list = mt.side === T.BackSide ? parts.hull : mt.map ? parts.kit : parts.body;
      if (mt.map) kitMat = mt;
      list.push({ m, col, bone: boneOf(m) });
    });
    /* Ecken bleiben geteilt (Index): das spart der Grafikkarte rund zwei Drittel der Rechnungen je Figur */
    const merge = (list) => {
      let n = 0, ni = 0; for (const p of list) { const g = p.m.geometry; n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), idx = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      const v = new T.Vector3(), nm = new T.Matrix3(); let o = 0, oi = 0;
      for (const p of list) {
        const g = p.m.geometry, A = g.attributes, vc = p.m.material.vertexColors && A.color, mw = p.m.matrixWorld, flip = mw.determinant() < 0, c = A.position.count, gx = g.index, ic = gx ? gx.count : c; nm.getNormalMatrix(mw);
        for (let i = 0; i < c; i++) {
          const d = o + i;
          v.fromBufferAttribute(A.position, i).applyMatrix4(mw).toArray(pos, d * 3);
          v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize().toArray(nor, d * 3);
          col[d * 3] = p.col.r * (vc ? vc.getX(i) : 1); col[d * 3 + 1] = p.col.g * (vc ? vc.getY(i) : 1); col[d * 3 + 2] = p.col.b * (vc ? vc.getZ(i) : 1);
          if (A.uv) { uv[d * 2] = A.uv.getX(i); uv[d * 2 + 1] = A.uv.getY(i); }
          si[d * 4] = p.bone; sw[d * 4] = 1;
        }
        for (let i = 0; i < ic; i++) { const s = flip ? (i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i) : i; idx[oi + i] = o + (gx ? gx.getX(s) : s); } /* gespiegelte Teile: Umlaufsinn drehen */
        o += c; oi += ic;
      }
      const g = new T.BufferGeometry(); g.setIndex(new T.BufferAttribute(idx, 1));
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
      return g;
    };
    const skel = new T.Skeleton(bones), rc = this.scene.userData.rim || '#ffffff'; if (kitMat) rimLight(kitMat, rc);
    const solid = [], put = (list, mat, shadow) => { if (!list.length) return; let g = merge(list); if (shadow) solid.push(g); if (!mat.map && (this.low || !shadow)) { const q = thin(g, this.low ? FEIN[shadow ? 0 : 1] : FEIN[2], shadow); if (!shadow) g.dispose(); g = q; } const s = new T.SkinnedMesh(g, mat); s.frustumCulled = false; s.receiveShadow = shadow; root.add(s); s.updateMatrixWorld(true); s.bind(skel, new T.Matrix4()); };
    const made = [[parts.body, rimLight(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), rc), true], [parts.kit, kitMat, true], [parts.hull, new T.MeshBasicMaterial({ color: '#1a1424', side: T.BackSide }), false]];
    const geos = made.map(([l, m, s]) => [l, m, s]);
    geos.forEach(([l, m, s]) => put(l, m, s));
    root.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    /* Den Schatten wirft eine grobe Fassung der Figur; sie ist nur beim Zeichnen der Schatten da (siehe Buehne) */
    this.shade = solid.map((g) => { const s = new T.SkinnedMesh(thin(g, 0.08, false), SHADE_MAT); s.frustumCulled = false; s.castShadow = true; s.visible = false; root.add(s); s.updateMatrixWorld(true); s.bind(skel, new T.Matrix4()); return s; });
    for (const m of drop) m.parent.remove(m);
    /* Rückennummer: die Kamera steht meist hinter der Figur */
    if (num) { if (kitMat) num.material = this.plate(); const bk = num.clone(); bk.position.set(0, 0.27, -0.137); bk.rotation.y = Math.PI; bk.scale.setScalar(1.55); num.parent.add(bk); }
    /* Ring unter der Figur, die man gerade steuert */
    this.ring = new T.Mesh(new T.RingGeometry(0.42, 0.52, 40), new T.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.9, depthWrite: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false; this.scene.add(this.ring);
  }
  /* Nummer auf einfarbigem Feld: auf Ringeln wäre sie nicht lesbar */
  plate() {
    const F = this.fig, t = this.b.tex(128, 128, (g) => { g.fillStyle = F.jersey; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.font = '900 88px "Big Shoulders Display", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.fillText(String(F.number), 64, 70); });
    return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6 });
  }
  face(m) { if (this.mood !== m) { this.mood = m; this.b.setFace(m); } }
  place(x, z, yaw) { this.pos.set(x, 0, z); if (yaw != null) this.yaw = this.yawT = yaw; this.speed = 0; this.act = 'lauf'; this.actT = 0; this.kick = -1; this.roll = 0; this.lift = 0; this.jump = null; this.look = null; this.pep = 0; this.stance = 0; this.call = 0; this.lunge = -1; this.finte = null; this.breit = 0; this.lean = 0; Object.assign(this.cur, REST); this.face('focus'); }
  /* Auf einen Punkt zulaufen; liefert den Restweg */
  runTo(x, z, v, dt, faceYaw) {
    const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz), s = Math.min(d, v * dt);
    if (d > 0.001) { this.pos.x += dx / d * s; this.pos.z += dz / d * s; }
    const now = dt > 0 ? s / dt : 0; this.speed += (now - this.speed) * Math.min(1, dt * 10);
    if (faceYaw != null) this.yawT = faceYaw; else if (d > 0.15) this.yawT = Math.atan2(dx, dz);
    return d - s;
  }
  shoot() { this.kick = 0; }
  /* Zum Punkt x, z grätschen (nur Bewegung, ob der Ball abgefangen wird, entscheidet match.js) */
  reach(x, z) { if (this.lunge >= 0) return; const dx = x - this.pos.x, dz = z - this.pos.z; this.side = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw) > 0 ? 1 : -1; this.lunge = 0; }
  animate(dt) {
    const t = this.tgt, v = Math.max(this.speed, this.pep || 0); /* pep: Trittfrequenz, damit niemand schlurft oder starr steht */
    Object.assign(t, REST); this.actT += dt;
    this.phase += dt * (3 + v * 1.9);
    const p = this.phase, a = clamp(v / 5, 0, 1), sL = Math.sin(p), sR = -sL, cL = Math.cos(p);
    if (this.act === 'lauf') {
      t.lhX = -0.1 - a * (0.15 + 0.85 * sL); t.rhX = -0.1 - a * (0.15 + 0.85 * sR);
      t.lk = 0.18 + a * (0.35 + 0.95 * Math.max(0, cL)); t.rk = 0.18 + a * (0.35 + 0.95 * Math.max(0, -cL));
      t.la = -0.08 - a * 0.1; t.ra = t.la; t.y = -0.02 - a * 0.03 + a * 0.05 * Math.abs(cL);
      t.spX = 0.06 + a * 0.2; t.spY = a * 0.22 * sL; t.hdX = -a * 0.15;
      t.lsX = -0.1 + a * 0.95 * sL; t.rsX = -0.1 + a * 0.95 * sR; t.le = t.re = -0.45 - a * 0.95; t.lsZ = 0.3 - a * 0.1; t.rsZ = -t.lsZ;
      if (v < 0.4) { const w = Math.sin(this.actT * 2.6 + this.phase * 0.1); t.lsZ += w * 0.05; t.rsZ += w * 0.05; t.spX += w * 0.02; }
    } else if (this.act === 'bereit') { /* Torwart */
      const w = Math.sin(this.actT * 7), go = clamp(v / 0.9, 0, 1), st = Math.sin(this.actT * 13), l = this.lean || 0; Object.assign(t, { lhX: -0.5, rhX: -0.5, lk: 0.85, rk: 0.85, la: -0.35, ra: -0.35, lhZ: 0.22, rhZ: -0.22, y: -0.09 + w * 0.012, spX: 0.35, hdX: -0.3, lsX: -0.5, rsX: -0.5, lsZ: 0.75 + w * 0.06, rsZ: -0.75 - w * 0.06, le: -0.55, re: -0.55 });
      /* Seitwärts: kurze Schritte, die Füße gehen abwechselnd auf und zu, statt zu gleiten */
      t.lhZ += go * 0.13 * st; t.rhZ -= go * 0.13 * st; t.lk += go * 0.55 * Math.max(0, st); t.lhX -= go * 0.3 * Math.max(0, st); t.rk += go * 0.55 * Math.max(0, -st); t.rhX -= go * 0.3 * Math.max(0, -st); t.y += go * 0.02 * Math.abs(st);
      /* Gewicht auf einer Seite: dieses Knie beugt sich, das andere Bein streckt sich weg */
      const q = Math.abs(l), nah = l > 0 ? 'l' : 'r', fern = l > 0 ? 'r' : 'l'; t[nah + 'k'] += q * 0.4; t[nah + 'hX'] -= q * 0.25; t[fern + 'k'] -= q * 0.12; t[fern + 'hX'] += q * 0.05; t[fern + 'hZ'] += (l > 0 ? -1 : 1) * q * 0.2; t.y += q * 0.015;
    } else if (this.act === 'hecht') {
      /* j.load: in die Knie, j.fly: gestreckt, j.land: auf der Seite abrollen. Das Bein auf der Sprungseite drückt ab, das andere schwingt mit */
      const j = this.jump || { sg: 1, near: true, load: 0, fly: 1, land: 0, low: 0 }, l = j.sg > 0, near = l ? 'l' : 'r', far = l ? 'r' : 'l', q = l ? 1 : -1, mix = (o, f) => { for (const k in o) t[k] = lerp(t[k], o[k], f); };
      Object.assign(t, { lhX: -0.45, rhX: -0.45, lk: 0.8, rk: 0.8, la: -0.3, ra: -0.3, lhZ: 0.2, rhZ: -0.2, y: -0.08, spX: 0.32, hdX: -0.28, lsX: -0.5, rsX: -0.5, lsZ: 0.75, rsZ: -0.75, le: -0.55, re: -0.55 });
      mix({ [near + 'hX']: -0.95, [near + 'k']: 1.55, [near + 'a']: -0.6, [near + 'hZ']: q * 0.42, [far + 'hX']: -0.6, [far + 'k']: 1.05, y: -0.2, spX: 0.5, spZ: -q * 0.3, lsX: 0.35, rsX: 0.35, lsZ: 0.55, rsZ: -0.55, le: -0.9, re: -0.9 }, j.load);
      if (j.near) mix(j.low > 0.55 ? { lhX: -1.5, rhX: -1.5, lk: 2.1, rk: 2.1, la: -0.6, ra: -0.6, lhZ: 0.35, rhZ: -0.35, y: -0.42, spX: 0.75, lsX: -0.9, rsX: -0.9, lsZ: 0.12, rsZ: -0.12, le: -0.25, re: -0.25, hdX: -0.5 } : { lhX: -0.15, rhX: -0.35, lk: 0.3, rk: 0.6, y: -0.02, spX: 0.05, lsX: lerp(-2.7, -1.5, j.low * 1.8), rsX: lerp(-2.7, -1.5, j.low * 1.8), lsZ: 0.12, rsZ: -0.12, le: -0.25, re: -0.25, hdX: -0.15 }, j.fly);
      else {
        mix({ [near + 'hX']: 0.22, [near + 'k']: 0.12, [near + 'a']: 0.55, [near + 'hZ']: q * 0.05, [far + 'hX']: -0.95, [far + 'k']: 1.35, [far + 'a']: 0.3, [far + 'hZ']: -q * 0.12, y: 0, spX: -0.08, spY: q * 0.3, spZ: -q * 0.16, hdX: -0.12, hdY: q * 0.25, [near + 'sZ']: q * 2.95, [far + 'sZ']: -q * 2.6, [near + 'sX']: -0.1, [far + 'sX']: -0.45, le: -0.08, re: -0.12 }, j.fly);
        mix({ [near + 'hX']: -0.55, [near + 'k']: 0.95, [far + 'hX']: -0.8, [far + 'k']: 1.15, la: 0.2, ra: 0.2, spX: 0.3, spY: q * 0.1, spZ: q * 0.12, hdX: -0.25, [near + 'sZ']: q * 2.3, [far + 'sZ']: -q * 1.5, [far + 'sX']: -1.1, [far + 'e']: -0.8, [near + 'e']: -0.4 }, j.land);
      }
    } else if (this.act === 'jubel') {
      const h = Math.abs(Math.sin(this.actT * 6.5)); this.lift = h * 0.28;
      Object.assign(t, { lsZ: 2.6 + h * 0.2, rsZ: -2.6 - h * 0.2, lsX: -0.1, rsX: -0.1, le: -0.25, re: -0.25, hdX: -0.35, lhX: -0.3 * h, rhX: -0.1, lk: 0.7 * h, rk: 0.35 * h, spX: -0.1 });
    } else if (this.act === 'flieger') {
      const w = Math.sin(this.actT * 2.8); this.lift = 0;
      Object.assign(t, { lhX: -0.1 - 0.8 * sL * a, rhX: -0.1 - 0.8 * sR * a, lk: 0.3 + a * Math.max(0, cL), rk: 0.3 + a * Math.max(0, -cL), lsZ: 1.55, rsZ: -1.55, lsX: 0, rsX: 0, le: 0, re: 0, spX: 0.25, spZ: w * 0.3, hdX: -0.3 });
    } else if (this.act === 'enttaeuscht') {
      Object.assign(t, { spX: 0.35, hdX: 0.45, lsZ: 0.75, rsZ: -0.75, lsX: -0.5, rsX: -0.5, le: -1.9, re: -1.9 });
    }
    else if (this.act === 'trick' && this.trick) {
      const K = this.trick, s = clamp(this.actT / K.dur, 0, 1), up = (a, b) => smooth(a, a + 0.15, s) * (1 - smooth(b - 0.12, b, s)), mix = (o, f) => { for (const k in o) t[k] = lerp(t[k], o[k], f); }; this.lift = 0;
      Object.assign(t, { lsZ: 0.9, rsZ: -0.9, le: -0.5, re: -0.5 });
      if (K.kind === 'rainbow') { mix({ rhX: 0.75, rk: 1.75, lhX: -0.15, spX: 0.4 }, up(0, 0.4)); t.hdX = -0.5 * smooth(0.3, 0.6, s); }
      else if (K.kind === 'neck') mix({ spX: 0.95, hdX: 0.1, lsZ: 1.65, rsZ: -1.65, le: 0, re: 0, lk: 0.6, rk: 0.6, lhX: -0.55, rhX: -0.55, y: -0.05 }, up(0.18, 0.74));
      else if (K.kind === 'spin') { mix({ lsZ: 1.45, rsZ: -1.45, le: -0.1, re: -0.1, rk: 0.9, rhX: -0.5 }, up(0.1, 0.9)); this.yaw = this.yawT + smooth(0.12, 0.85, s) * Math.PI * 2; this.lift = 0.16 * Math.sin(Math.PI * smooth(0.12, 0.85, s)); }
      else { const ph = smooth(0.08, 0.8, s) * Math.PI * 2; mix({ rhX: -0.85 - Math.sin(ph) * 0.5, rk: 0.7 + Math.cos(ph) * 0.55, rhZ: -0.15 - Math.sin(ph) * 0.35, spX: -0.05, hdX: 0.25 }, up(0.02, 0.92)); }
    }
    if (this.act === 'lauf' && this.stance) { /* Abwehrhaltung: tief, Arme breit */
      const q = this.stance * (1 - clamp((this.speed - 2) / 3, 0, 0.8)), w = Math.sin(this.actT * 8 + this.phase * 0.2);
      for (const [k, x] of [['lhZ', 0.24], ['rhZ', -0.24], ['spX', 0.38], ['hdX', -0.32], ['lsZ', 0.95 + w * 0.08], ['rsZ', -0.95 - w * 0.08], ['le', -0.5], ['re', -0.5], ['y', -0.08 + w * 0.012]]) t[k] = lerp(t[k], x, q);
    }
    if (this.call) { t.rsZ = lerp(t.rsZ, -2.65 + Math.sin(this.actT * 9) * 0.22, this.call); t.rsX = lerp(t.rsX, 0, this.call); t.re = lerp(t.re, -0.15, this.call); } /* „Hier!“ */
    if (this.lean) { t.spZ -= this.lean * 0.34; t.lhZ += this.lean * 0.18; t.rhZ += this.lean * 0.18; t.hdX -= 0.1; } /* Gewicht auf eine Seite */
    if (this.lunge >= 0) { /* Ausfallschritt zum Ball, seite 1 = eigenes linkes Bein */
      this.lunge += dt; const q = smooth(0, 0.12, this.lunge) * (1 - smooth(0.42, 0.75, this.lunge)), l = this.side > 0;
      for (const [k, x] of [[l ? 'lhZ' : 'rhZ', l ? 1.05 : -1.05], [l ? 'lk' : 'rk', 0.05], [l ? 'rk' : 'lk', 1.25], [l ? 'rhX' : 'lhX', -0.75], ['spZ', l ? 0.4 : -0.4], ['y', -0.24], ['lsZ', 1.4], ['rsZ', -1.4]]) t[k] = lerp(t[k], x, q);
      if (this.lunge > 0.75) this.lunge = -1;
    }
    if (this.breit) { t.lhZ = 0.5; t.rhZ = -0.5; t.lk = t.rk = 0.25; t.lhX = t.rhX = -0.25; t.y = -0.1; t.spX = 0.5; t.hdX = 0.35; } /* getunnelt: Beine weit auf, Blick nach unten */
    if (this.finte) { /* Trick am Gegner, sg 1 = Ausweg zur eigenen rechten Seite (mit Blick zum Tor) */
      const K = this.finte, s = clamp((K.t += dt) / K.dur, 0, 1), q = smooth(0, 0.12, s) * (1 - smooth(0.82, 1, s)), mix = (o, f) => { for (const k in o) t[k] = lerp(t[k], o[k], f); };
      if (K.kind === 'seite') { /* Das Bein der falschen Seite kreist um den Ball, der Körper täuscht mit, dann geht es zur anderen */
        const l = K.sg > 0, z = l ? 1 : -1, near = l ? 'l' : 'r', far = l ? 'r' : 'l', ph = smooth(0, 0.46, s) * Math.PI, a = 1 - smooth(0.4, 0.55, s), e = smooth(0.45, 0.6, s);
        mix({ [near + 'hX']: -0.35 - 0.75 * Math.sin(ph), [near + 'hZ']: z * (-0.25 + 1.05 * smooth(0.12, 0.42, s)), [near + 'k']: 0.35 + 0.3 * Math.sin(ph), [far + 'k']: 0.55, [far + 'hX']: -0.3, spZ: z * 0.42, spY: z * 0.3, y: -0.11, lsZ: 1.25, rsZ: -1.25, le: -0.5, re: -0.5 }, q * a);
        mix({ [near + 'hZ']: z * 0.6, [near + 'k']: 0.15, [near + 'hX']: 0.1, [far + 'hX']: -0.7, [far + 'k']: 0.9, spZ: -z * 0.4, spX: 0.35, y: -0.1, lsZ: 0.9, rsZ: -0.9 }, q * e);
      } else if (K.kind === 'zurueck') { const e = smooth(0.15, 0.6, s); mix({ rhX: lerp(-1.05, 0.15, e), rk: lerp(0.75, 0.7, e), ra: 0.25, lk: 0.5, lhX: -0.25, spX: lerp(0.05, 0.3, e), hdX: 0.3, y: -0.08, lsZ: 1.1, rsZ: -1.1, le: -0.4, re: -0.4 }, q); }
      else mix({ spX: 0.32, lsZ: 0.9, rsZ: -0.9 }, q);
      if (s >= 1) this.finte = null;
    }
    if (this.kick >= 0) { /* Schuss: ausholen, durchziehen, auspendeln (rechtes Bein) */
      this.kick += dt; const k = this.kick, back = smooth(0, 0.09, k) * (1 - smooth(0.09, 0.15, k)), thru = smooth(0.09, 0.17, k) * (1 - smooth(0.26, 0.5, k));
      t.rhX = lerp(t.rhX, 0.85, back); t.rk = lerp(t.rk, 1.5, back); t.rhX = lerp(t.rhX, -1.25, thru); t.rk = lerp(t.rk, 0.12, thru);
      t.lsX = lerp(t.lsX, -0.9, Math.max(back, thru)); t.rsX = lerp(t.rsX, 0.7, Math.max(back, thru)); t.spX = lerp(t.spX, 0.22, thru); t.spY = lerp(t.spY, back * -0.35 + thru * 0.4, Math.max(back, thru));
      if (k > 0.55) this.kick = -1;
    }
    if (this.look != null) t.hdY = clamp(this.look, -1.15, 1.15);
    const f = 1 - Math.exp(-dt * (this.kick >= 0 ? 45 : this.finte ? 32 : this.act === 'hecht' ? 26 : 20)), c = this.cur; for (const k in REST) c[k] += (t[k] - c[k]) * f;
    if (this.act !== 'jubel' && this.act !== 'hecht' && this.act !== 'trick') this.lift *= Math.exp(-dt * 10);
    let dy = this.yawT - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (!(this.act === 'trick' && this.trick && this.trick.kind === 'spin')) this.yaw += dy * (1 - Math.exp(-dt * 11));
    this.apply();
  }
  apply() {
    const { J, Lg, Rg, La, Ra } = this.ch, c = this.cur;
    Lg.hip.rotation.set(c.lhX, 0, c.lhZ); Lg.knee.rotation.x = c.lk; Lg.ank.rotation.x = c.la;
    Rg.hip.rotation.set(c.rhX, 0, c.rhZ); Rg.knee.rotation.x = c.rk; Rg.ank.rotation.x = c.ra;
    J.hips.position.y = 0.8 + c.y; J.spine.rotation.set(c.spX, c.spY, c.spZ); J.head.rotation.set(c.hdX, c.hdY, 0);
    La.sh.rotation.set(c.lsX, 0, c.lsZ); La.el.rotation.set(c.le, 0, 0.1); Ra.sh.rotation.set(c.rsX, 0, c.rsZ); Ra.el.rotation.set(c.re, 0, -0.1);
    for (const s of this.ch.hair.sway) s.rotation.x = 0.25 + Math.sin(this.phase * 2) * 0.18 * clamp(this.speed / 5, 0.1, 1);
    this.root.rotation.set(0, this.yaw, this.roll); this.root.position.set(this.pos.x, this.lift, this.pos.z);
    this.ring.position.set(this.pos.x, 0.025, this.pos.z);
  }
  /* Aufzeichnung für die Wiederholung */
  snap() { const c = this.cur, a = [this.pos.x, this.pos.z, this.lift, this.yaw, this.roll]; for (const k in REST) a.push(c[k]); return a; }
  load(a, b, f) {
    const L = (i) => a[i] + (b[i] - a[i]) * f; let d = b[3] - a[3]; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.pos.x = L(0); this.pos.z = L(1); this.lift = L(2); this.yaw = a[3] + d * f; this.roll = L(4); let i = 5; for (const k in REST) this.cur[k] = L(i++); this.apply();
  }
}

/* Aussehen je Kulisse: Himmel, Licht, Boden, Bauten, Wetter */
const THEMES = [
  { build: 'yard', fog: ['#f0b08c', 45, 150], sky: [[0, '#2f5aa8'], [0.3, '#5f8fd6'], [0.41, '#b9b4dd'], [0.47, '#ffc296'], [0.5, '#ffdca0'], [1, '#ffdca0']], hemi: ['#cfe0ff', '#a8764e', 0.72], key: ['#fff1d6', 1.7], back: ['#ff9d6b', 0.75], rim: '#ffd9a8', chalk: 0.55 },
  { build: 'wald', fog: ['#cfe6dc', 45, 140], sky: [[0, '#2f74c8'], [0.3, '#69abe6'], [0.43, '#b9dcf0'], [0.5, '#f4efcf'], [1, '#f4efcf']], hemi: ['#e2f2ff', '#5d7a3c', 0.8], key: ['#fff3cf', 1.85], back: ['#d8f0c0', 0.4], grass: ['#4d9440', '#3f8437', '#a5d46a'], rim: '#fff6d0', chalk: 0.8, fall: 'laub' },
  { build: 'stands', fog: ['#101a40', 45, 150], sky: [[0, '#03061a'], [0.3, '#0a1338'], [0.42, '#18275f'], [0.5, '#33498e'], [1, '#33498e']], hemi: ['#a9bcff', '#1f4a2c', 0.6], key: ['#f2f6ff', 1.95], back: ['#7f9bff', 0.8], grass: ['#1f7a3e', '#166634', '#78c85a'], rim: '#bcd0ff', chalk: 0.9, rows: 0.6, conc: '#333c66', roof: false, beams: true },
  { build: 'stands', fog: ['#4a3a72', 55, 170], sky: [[0, '#141a4a'], [0.3, '#2f3180'], [0.4, '#7a4a9c'], [0.46, '#e0708a'], [0.5, '#ffb36b'], [1, '#ffb36b']], hemi: ['#b9c4ff', '#3d6b3a', 0.75], key: ['#fff1d6', 1.7], back: ['#ff9d6b', 0.75], grass: ['#237a3c', '#1a6a33', '#78c85a'], rim: '#ffc09a', chalk: 0.85, rows: 1, conc: '#4a4d78', roof: true, fall: 'regen', wet: true },
  { build: 'stands', fog: ['#2a1c44', 55, 170], sky: [[0, '#070414'], [0.3, '#180f3a'], [0.42, '#3d2356'], [0.48, '#8a5a3c'], [0.5, '#e0a848'], [1, '#e0a848']], hemi: ['#ffe9c0', '#2a5a30', 0.72], key: ['#fff4d0', 2], back: ['#ffc24a', 1], grass: ['#22803f', '#186d35', '#92d85a'], rim: '#ffe08a', chalk: 0.95, rows: 1, conc: '#3a2c5c', roof: true, fall: 'konfetti', beams: true, gold: true, screens: true }
];
/* Lichtkante an den Figuren: hebt sie vom Hintergrund ab */
function rimLight(mat, col) {
  const c = new THREE.Color(col), old = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => { if (old) old(sh, r); sh.uniforms.uRim = { value: c }; sh.fragmentShader = 'uniform vec3 uRim;\n' + sh.fragmentShader.replace('#include <output_fragment>', 'float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6); outgoingLight += uRim * rimF * 0.42 * (0.35 + 0.65 * clamp(normal.y * 0.5 + 0.5, 0.0, 1.0));\n#include <output_fragment>'); };
  mat.customProgramCacheKey = () => 'rand'; return mat;
}

class Buehne {
  constructor(cv, scene, ball, col, rain, gast) {
    const th = THEMES[scene] || THEMES[3]; this.th = rain ? Object.assign({}, th, { fall: 'regen', wet: true }) : th; this.col = col || '#2f7fe8'; this.gast = gast || '#e0394a';
    this.sceneId = scene; const T = THREE, r = this.renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    if (T.ColorManagement) T.ColorManagement.legacyMode = false;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    const sm = r.shadowMap, cast = sm.render, shade = (on) => { for (const f of this.figs) for (const s of f.shade) s.visible = on; };
    sm.render = (...a) => { shade(true); cast.apply(sm, a); shade(false); };
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(55, 0.5, 0.1, 220); this.camera.position.set(0, 5, 30);
    this.time = { value: 0 }; this.hype = { value: 0.25 }; this.pr = 2; this.spar = new Spar(SPAR.match, 4);
    this.glowTex = this.tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, 'rgba(255,250,225,1)'); r.addColorStop(0.18, 'rgba(255,240,200,0.55)'); r.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
    this.scene.userData.rim = this.th.rim; this.figs = this.scene.userData.figs = [];
    this.world();
    this.kit = borrow(this.scene, null); this.kit.makeBall(ball); this.ball = this.kit.ball; this.ball.castShadow = true;
    this.trail(); this.marks(); this.confetti(); this.stufe(SPAR.match.st, true);
  }
  resize(w, h) { this.w = w; this.h = h; this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pr)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }
  world() {
    const T = THREE, S = this.scene, H = this.th, std = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o || {})), bolz = H.build === 'yard';
    S.fog = new T.Fog(...H.fog);
    /* Himmel kurz nach Sonnenuntergang */
    const sky = new T.Mesh(new T.SphereGeometry(190, 24, 16), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, toneMapped: false, map: this.tex(4, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); H.sky.forEach(([o, c]) => q.addColorStop(o, c)); g.fillStyle = q; g.fillRect(0, 0, w, h); }) })); S.add(sky);
    S.add(new T.HemisphereLight(...H.hemi));
    const key = this.key = new T.DirectionalLight(...H.key); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -11, right: 11, top: 13, bottom: -13, near: 1, far: 60 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03; S.add(key, key.target);
    const warm = new T.DirectionalLight(...H.back); warm.position.set(-20, 8, -30); S.add(warm);
    const fill = new T.DirectionalLight('#ffffff', 0.4); fill.position.set(2, 2, 30); S.add(fill);
    /* Rasen mit Mähstreifen (5 m) */
    const rnd = seeded(7), gt = this.tex(512, 512, (g, w, h) => { if (bolz) { this.sand(g, w, h, rnd); return; } if (H.boden) { this[H.boden](g, w, h, rnd); return; } /* orte.js */ g.fillStyle = H.grass[0]; g.fillRect(0, 0, w, h); g.fillStyle = H.grass[1]; g.fillRect(0, 0, w, h / 2); for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(120,200,90,0.13)' : 'rgba(6,46,24,0.2)'; g.fillRect(rnd() * w, rnd() * h, 1.5, 4 + rnd() * 6); } });
    gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(12, 14); gt.anisotropy = 8;
    const ground = new T.Mesh(new T.PlaneGeometry(120, 140), std('#ffffff', { map: gt, roughness: H.wet ? 0.7 : 0.95, metalness: 0 })); ground.rotation.x = -Math.PI / 2; ground.position.z = 30; ground.receiveShadow = true; S.add(ground);
    /* Linien */
    const chalk = new T.MeshBasicMaterial({ color: H.linie || '#f2f6ee', transparent: true, opacity: H.chalk, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const line = (x, z, w, d) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), chalk); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); S.add(m); };
    line(0, 0, 44, 0.12); line(-22, 30, 0.12, 60); line(22, 30, 0.12, 60); line(0, 60, 44, 0.12); line(0, 32, 44, 0.12);
    line(0, 16.5, 28, 0.12); line(-14, 8.25, 0.12, 16.5); line(14, 8.25, 0.12, 16.5); line(0, 5.5, 14, 0.12); line(-7, 2.75, 0.12, 5.5); line(7, 2.75, 0.12, 5.5);
    const arc = (z, r, a, l) => { const m = new T.Mesh(new T.RingGeometry(r - 0.06, r + 0.06, 48, 1, a, l), chalk); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.012, z); S.add(m); };
    arc(11, 9.15, Math.PI + 0.64, Math.PI - 1.28); arc(32, 9.15, 0, Math.PI * 2);
    const spot = new T.Mesh(new T.CircleGeometry(0.14, 16), chalk); spot.rotation.x = -Math.PI / 2; spot.position.set(0, 0.012, 11); S.add(spot);
    this.goal(); if (bolz) this.yard(); else if (H.build !== 'stands') this[H.build](); else { this.stands(); this.boards(); }
    if (H.fall) this.fall(H.fall); if (H.beams) this.beams(); if (H.screens) this.screens(); this.blobs();
  }
  goal() {
    const T = THREE, S = this.scene, w = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.15 }), D = 1.9;
    const bar = (a, b, r) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), m = new T.Mesh(new T.CylinderGeometry(r, r, A.distanceTo(B) + r, 12), w); m.position.lerpVectors(A, B, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.castShadow = true; S.add(m); };
    const X = GOAL_W / 2 + 0.06, Y = GOAL_H + 0.06;
    bar([-X, 0, 0], [-X, Y, 0], 0.065); bar([X, 0, 0], [X, Y, 0], 0.065); bar([-X, Y, 0], [X, Y, 0], 0.065);
    for (const s of [-X, X]) { bar([s, Y, 0], [s, Y - 0.15, -D * 0.55], 0.03); bar([s, 0, -D], [s, Y - 0.15, -D * 0.55], 0.03); }
    const nt = this.tex(64, 64, (g) => { g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 5; g.strokeRect(0, 0, 64, 64); }); nt.wrapS = nt.wrapT = T.RepeatWrapping; nt.anisotropy = 4;
    const nm = new T.MeshBasicMaterial({ map: nt, transparent: true, opacity: 0.6, side: T.DoubleSide, depthWrite: false });
    /* Netz als Tuch: hinten und oben ein Stück, das beim Treffer nachgibt */
    const nx = 32, ny = 20, prof = (v) => { const L1 = D * 0.55, L2 = Y; const s = v * (L1 + L2); return s < L1 ? [Y - 0.15 * s / L1, -s] : [(Y - 0.15) * (1 - (s - L1) / L2), -L1 - (D - L1) * (s - L1) / L2]; };
    const g = new T.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = 1 - uv.getY(i), [y, z] = prof(v); p.setXYZ(i, (u - 0.5) * 2 * X, y, z); uv.setXY(i, u * 42, v * 24); }
    this.net = new T.Mesh(g, nm); this.net.frustumCulled = false; S.add(this.net); this.net.userData.base = p.array.slice(); this.netHit = null;
    for (const s of [-X, X]) { const sg = new T.BufferGeometry(); const a = [s, Y, 0], b = [s, Y - 0.15, -D * 0.55], c = [s, 0, -D], d = [s, 0, 0]; sg.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); const q = ([, y, z]) => [z * 6.5, y * 6.5]; sg.setAttribute('uv', new T.Float32BufferAttribute([...q(a), ...q(b), ...q(c), ...q(a), ...q(c), ...q(d)], 2)); S.add(new T.Mesh(sg, nm)); }
  }
  hitNet(x, y) { this.netHit = { x, y, t: 0 }; }
  stepNet(dt) {
    const h = this.netHit; if (!h) return; h.t += dt;
    const p = this.net.geometry.attributes.position, b = this.net.userData.base, k = h.t > 2.2 ? 0 : 0.75 * Math.exp(-h.t * 2.2) * Math.cos(h.t * 7) * smooth(0, 0.07, h.t);
    for (let i = 0; i < p.count; i++) { const dx = b[i * 3] - h.x, dy = b[i * 3 + 1] - h.y, w = Math.exp(-(dx * dx + dy * dy) * 0.9) * clamp(-b[i * 3 + 2] * 0.8, 0, 1); p.array[i * 3 + 2] = b[i * 3 + 2] - k * w; }
    p.needsUpdate = true; if (!k) this.netHit = null;
  }
  sand(g, w, h, rnd) {
    g.fillStyle = '#b0794a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? 'rgba(214,160,104,0.16)' : 'rgba(120,74,42,0.13)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 30 + rnd() * 70, 16 + rnd() * 34, rnd() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 6000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(236,190,136,0.3)' : 'rgba(92,56,32,0.28)'; const s = 1 + rnd() * 2; g.fillRect(rnd() * w, rnd() * h, s, s); }
  }
  /* Bolzplatz: bemalte Mauer hinterm Tor, Zaun, Bäume, Häuser, Kinder aus dem Viertel auf den Bänken */
  yard() {
    const T = THREE, S = this.scene, rnd = seeded(5), std = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, flatShading: true }, o || {}));
    const box = (w, h, d, m, x, y, z, ry) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (ry) b.rotation.y = ry; S.add(b); return b; };
    const wall = this.tex(1024, 128, (g, w, h) => {
      g.fillStyle = '#8c8ea6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(20,20,50,0.07)'; g.fillRect(rnd() * w, rnd() * h, 10 + rnd() * 30, 3 + rnd() * 8); }
      const blob = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
      [[90, 70, 52, '#ff7a59'], [180, 40, 36, '#ffd23f'], [250, 92, 44, '#38b6a8'], [800, 60, 56, '#7a5ae0'], [890, 96, 40, '#ff7a59'], [960, 44, 46, '#38b6a8']].forEach((b) => blob(...b));
      g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px "Big Shoulders Display", Impact, sans-serif'; g.lineWidth = 16; g.strokeStyle = '#1b1a2e'; g.strokeText('BOLZPLATZ', 520, 70); g.fillStyle = '#ffd23f'; g.fillText('BOLZPLATZ', 520, 70);
      g.lineWidth = 6; g.strokeStyle = '#f7f3e6'; g.beginPath(); g.arc(128, 66, 30, 0, 7); g.moveTo(852, 28); g.lineTo(868, 60); g.lineTo(902, 64); g.lineTo(876, 86); g.lineTo(884, 118); g.lineTo(852, 100); g.lineTo(822, 118); g.lineTo(830, 86); g.lineTo(804, 64); g.lineTo(838, 60); g.closePath(); g.stroke();
    });
    const wm = std('#8c8ea6'), front = new T.MeshStandardMaterial({ map: wall, roughness: 0.9 }); const w = new T.Mesh(new T.BoxGeometry(22, 2.5, 0.4), [wm, wm, wm, wm, front, wm]); w.position.set(0, 1.25, -8.6); w.receiveShadow = true; S.add(w);
    /* Maschendraht über der Mauer und an den Seiten */
    const ft = this.tex(64, 64, (g) => { g.strokeStyle = 'rgba(226,230,240,0.85)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke(); }); ft.wrapS = ft.wrapT = T.RepeatWrapping;
    const post = std('#69718a', { metalness: 0.3 }), posts = [], fence = (cx, cz, len, ry, y0, h) => {
      const t = ft.clone(); t.needsUpdate = true; t.repeat.set(len * 2.2, h * 2.2); const f = new T.Mesh(new T.PlaneGeometry(len, h), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false })); f.position.set(cx, y0 + h / 2, cz); f.rotation.y = ry; S.add(f);
      for (let d = -len / 2; d <= len / 2 + 0.01; d += len / Math.round(len / 4)) posts.push([cx + Math.cos(ry) * d, (y0 + h) / 2, cz - Math.sin(ry) * d, y0 + h]);
      box(len, 0.08, 0.08, post, cx, y0 + h, cz, ry);
    };
    fence(0, -8.6, 22, 0, 2.5, 2); fence(-14.5, -8.6, 7, 0, 0, 4.5); fence(14.5, -8.6, 7, 0, 0, 4.5); fence(-18, 18, 53, Math.PI / 2, 0, 4); fence(18, 18, 53, Math.PI / 2, 0, 4); fence(0, 44.5, 36, 0, 0, 4);
    const pi = new T.InstancedMesh(new T.CylinderGeometry(0.07, 0.07, 1, 6), post, posts.length), m4 = new T.Matrix4(), q = new T.Quaternion(); posts.forEach(([x, y, z, h], i) => pi.setMatrixAt(i, m4.compose(new T.Vector3(x, y, z), q, new T.Vector3(1, h, 1)))); pi.frustumCulled = false; S.add(pi);
    /* Bäume und Häuser */
    const KM = window.KM_MODELS, leaf = [std('#4f9a4a'), std('#3f8650'), std('#7fae4c')], trunk = std('#6b4a32');
    const tree = (x, z, s, i) => {
      const o = KM && KM.get(i % 2 ? 'baum_b' : 'baum_a'); if (o) { o.position.set(x, 0, z); o.rotation.y = i * 1.7; o.scale.setScalar(s * 1.7); o.traverse((k) => { if (k.isMesh) k.castShadow = false; }); S.add(o); return; }
      const a = new T.Mesh(new T.CylinderGeometry(0.16 * s, 0.24 * s, 1.8 * s, 6), trunk); a.position.set(x, 0.9 * s, z); const b = new T.Mesh(new T.IcosahedronGeometry(1.5 * s, 0), leaf[i % 3]); b.position.set(x, 2.6 * s, z); S.add(a, b);
    };
    for (let i = 0; i < 9; i++) tree(-17 + i * 4.3 + (rnd() - 0.5) * 1.6, -12 - rnd() * 3, 1.05 + rnd() * 0.5, i);
    for (let i = 0; i < 6; i++) { tree(-22 - rnd() * 3, -4 + i * 8.5, 1.1 + rnd() * 0.6, i); tree(22 + rnd() * 3, -2 + i * 8.5, 1.1 + rnd() * 0.6, i + 1); }
    const win = this.tex(128, 128, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { g.fillStyle = (x * 7 + y * 5) % 4 ? '#5b6488' : '#ffe19a'; g.fillRect(14 + x * 38, 14 + y * 38, 24, 26); } });
    const hc = ['#d98463', '#e6b074', '#9fb0cc', '#cf7274', '#8fb9a0'], roof = std('#6d4a5c');
    const house = (x, z, w0, h, ry, i) => { box(w0, h, 7, new T.MeshStandardMaterial({ map: win, color: hc[i % 5], roughness: 0.9 }), x, h / 2, z, ry); const r = new T.Mesh(new T.CylinderGeometry(0.1, w0 * 0.72, 2.6, 4), roof); r.position.set(x, h + 1.3, z); r.rotation.y = ry + Math.PI / 4; S.add(r); };
    for (let i = 0; i < 7; i++) house(-33 + i * 11, -27 - (i % 2) * 4, 8, 7 + rnd() * 5, 0, i);
    for (let i = 0; i < 5; i++) { house(-37, -8 + i * 13, 8, 7 + rnd() * 5, Math.PI / 2, i + 2); house(37, -8 + i * 13, 8, 7 + rnd() * 5, Math.PI / 2, i); house(-26 + i * 13, 62, 8, 7 + rnd() * 5, 0, i + 1); }
    for (const [x, z] of [[-8, 1.5], [8.6, 0.4], [-9.4, 9]]) { const o = KM && KM.get('requisiten/Huetchen'); if (o) { o.position.set(x, 0, z); o.scale.setScalar(1.5); S.add(o); } }
    /* Zuschauer: Kinder aus dem Viertel auf zwei Reihen Bänken an den Seiten und vor der Mauer */
    const seats = [], wood = std('#a5693c'), bench = (x, z, ry, n, y) => { box(n * 0.75, 0.12, 0.5, wood, x, y, z, ry); for (let i = 0; i < n; i++) if (rnd() < 0.86) { const d = (i - (n - 1) / 2) * 0.75; seats.push([new T.Vector3(x + Math.cos(ry) * d, y + 0.06, z - Math.sin(ry) * d), ry, rnd() < 0.62, true]); } };
    for (let i = 0; i < 5; i++) { bench(-15.2, 2 + i * 7, Math.PI / 2, 7, 0.5); bench(-16.3, 2 + i * 7, Math.PI / 2, 7, 1.05); bench(15.2, 2 + i * 7, -Math.PI / 2, 7, 0.5); bench(16.3, 2 + i * 7, -Math.PI / 2, 7, 1.05); }
    bench(-6.5, -7.2, 0, 7, 0.5); bench(6.5, -7.2, 0, 7, 0.5); this.fansAt(seats, rnd); /* fansAt: zuschauer.js */
  }
  /* Sportplatz am Waldrand: Wald rundum, Holzzaun, kleine Holztribüne, Vereinsheim */
  wald() {
    const T = THREE, S = this.scene, rnd = seeded(9), KM = window.KM_MODELS, std = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.9, flatShading: true }, o || {}));
    const box = (w, h, d, m, x, y, z, ry) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (ry) b.rotation.y = ry; S.add(b); return b; };
    /* Wald: vorn echte Bäume, dahinter gestaffelte Tannen als ein Zeichenaufruf */
    const pts = []; for (let i = 0; i < 230; i++) { const a = rnd() * Math.PI * 2, d = 32 + rnd() * 30; const x = Math.sin(a) * d * 0.95, z = 20 + Math.cos(a) * d * 1.05; if (Math.abs(x) > 25 || z < -13 || z > 56) pts.push([x, z, 0.8 + rnd() * 0.8]); }
    const cone = new T.InstancedMesh(new T.ConeGeometry(2.1, 7.5, 7), std('#ffffff'), pts.length * 2), stem = new T.InstancedMesh(new T.CylinderGeometry(0.28, 0.36, 2, 6), std('#6b4a32'), pts.length), m4 = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), gr = ['#2f6b3a', '#3b7d40', '#4d8f45', '#28603c'];
    pts.forEach(([x, z, k], i) => { for (let j = 0; j < 2; j++) { m4.compose(new T.Vector3(x, (4.4 + j * 2.6) * k, z), q, new T.Vector3(k * (1 - j * 0.28), k * (1 - j * 0.2), k * (1 - j * 0.28))); cone.setMatrixAt(i * 2 + j, m4); cone.setColorAt(i * 2 + j, c.set(gr[(i + j) % 4])); } m4.compose(new T.Vector3(x, k, z), q, new T.Vector3(k, k, k)); stem.setMatrixAt(i, m4); });
    cone.frustumCulled = stem.frustumCulled = false; S.add(cone, stem);
    for (let i = 0; i < 12; i++) { const o = KM && KM.get(i % 2 ? 'baum_b' : 'baum_a'); if (o) { const l = i < 6; o.position.set(l ? -16 + i * 6.4 : (i % 2 ? 22 : -22) + rnd() * 2, 0, l ? -11.5 - rnd() * 2 : -4 + (i - 6) * 8); o.rotation.y = i * 1.9; o.scale.setScalar(1.8 + rnd() * 1.1); S.add(o); } }
    /* Holzzaun */
    const wood = std('#b98a5a'), dark = std('#8a5f3a'), rail = (cx, cz, len, ry) => { box(len, 0.1, 0.06, wood, cx, 0.95, cz, ry); box(len, 0.1, 0.06, wood, cx, 0.5, cz, ry); for (let d = -len / 2; d <= len / 2 + 0.01; d += 2.5) box(0.14, 1.15, 0.14, dark, cx + Math.cos(ry) * d, 0.57, cz - Math.sin(ry) * d, 0); };
    rail(0, -6.4, 35, 0); rail(-17.5, 18.6, 50, Math.PI / 2); rail(17.5, 18.6, 50, Math.PI / 2);
    /* Banner am Zaun */
    const bt = this.tex(1024, 96, (g, w, h) => { g.fillStyle = '#f7f3e6'; g.fillRect(0, 0, w, h); g.fillStyle = this.col; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); g.font = '900 66px "Big Shoulders Display", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1b1a2e'; g.fillText('KICKMIND  ·  ' + _t('Waldrand').toUpperCase(), w / 2, h / 2 + 4); });
    const bn = new T.Mesh(new T.PlaneGeometry(11, 1.03), new T.MeshStandardMaterial({ map: bt, roughness: 0.9 })); bn.position.set(0, 0.72, -6.32); S.add(bn);
    /* Vereinsheim links hinterm Tor */
    const hs = box(9, 3.2, 5, std('#e8dcc0'), -16.5, 1.6, -13, 0.25); const roof = new T.Mesh(new T.CylinderGeometry(0.1, 6.6, 2.4, 4), std('#a5483a')); roof.rotation.y = 0.25 + Math.PI / 4; roof.position.set(hs.position.x, 4.4, hs.position.z); roof.scale.z = 0.72; S.add(roof);
    for (let i = -1; i <= 1; i++) box(1.2, 1.1, 0.1, std('#ffe19a', { emissive: '#ffce70', emissiveIntensity: 0.35 }), -16.5 + i * 2.6 + 0.62, 1.8, -10.52 - i * 0.66, 0.25);
    /* Holztribüne mit drei Reihen an beiden Seiten, davor stehende Zuschauer */
    const seats = [], row = (x, z, ry, len, y) => { box(len, 0.14, 0.7, wood, x, y, z, ry); for (let d = -len / 2 + 0.4; d < len / 2; d += 0.74) if (rnd() < 0.72) seats.push([new T.Vector3(x + Math.cos(ry) * d, y + 0.07, z - Math.sin(ry) * d), ry, rnd() < 0.6, true]); };
    for (let k = 0; k < 3; k++) for (const z of [6, 18, 30]) { row(-19 - k * 0.95, z, Math.PI / 2, 10, 0.45 + k * 0.5); row(19 + k * 0.95, z, -Math.PI / 2, 10, 0.45 + k * 0.5); }
    for (let i = 0; i < 26; i++) { const x = -15 + i * 1.2 + rnd() * 0.5; if (Math.abs(x) > 3.6) seats.push([new T.Vector3(x, 0, -7.2 - rnd() * 0.6), 0, rnd() < 0.6]); }
    this.fansAt(seats, rnd);
  }
  /* Laub, Regen oder Konfetti: ein Zeichenaufruf, die Grafikkarte bewegt alles */
  fall(kind) {
    const T = THREE, rnd = seeded(3), K = { laub: [70, 0.2, 0.15, 1.1, 1.6, ['#d98a2b', '#c9562c', '#e6b83c', '#8f9f3a']], regen: [750, 0.018, 0.85, 17, 0, ['#cfe0ff']], konfetti: [240, 0.13, 0.2, 1.5, 0.9, ['#ffd23f', '#fff3c4', '#e0a030', '#ffffff']] }[kind];
    const m = new T.InstancedMesh(new T.PlaneGeometry(K[1], K[2]), new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: kind === 'regen', opacity: kind === 'regen' ? 0.34 : 1, depthWrite: kind !== 'regen' }), K[0]), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color();
    m.material.onBeforeCompile = (sh) => { sh.uniforms.uT = this.time; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition; { float ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z; mat3 im = mat3(instanceMatrix); vec3 w = im * transformed; ${kind === 'regen' ? '' : 'float a = uT * 2.4 + ph; w = vec3(w.x * cos(a) + w.z * sin(a), w.y * cos(a * 0.8) + w.z * 0.3, w.z * cos(a) - w.x * sin(a));'} vec3 o = instanceMatrix[3].xyz; o.y = mod(o.y - uT * ${K[3].toFixed(1)}, 14.0); o.x += sin(uT * 0.9 + ph) * ${K[4].toFixed(1)}; mvPosition = modelViewMatrix * vec4(o + w, 1.0); gl_Position = projectionMatrix * mvPosition; }`); };
    for (let i = 0; i < K[0]; i++) { if (kind === 'regen') q.setFromEuler(e.set(0, 0, 0.05)); else q.setFromEuler(e.set(rnd() * 6, rnd() * 6, rnd() * 6)); m4.compose(new T.Vector3((rnd() - 0.5) * 34, rnd() * 14, -8 + rnd() * 46), q, new T.Vector3(1, 1, 1)); m.setMatrixAt(i, m4); m.setColorAt(i, c.set(K[5][i % K[5].length])); }
    m.frustumCulled = false; this.scene.add(m);
  }
  /* Lichtkegel der Flutlichter */
  beams() {
    const T = THREE, t = this.tex(4, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(255,255,255,0.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    for (const [x, z] of [[-29, -13], [29, -13], [-31, 66], [31, 66]]) { const geo = new T.CylinderGeometry(1.6, 9, 40, 14, 1, true); geo.translate(0, -20, 0); geo.rotateX(-Math.PI / 2); const b = new T.Mesh(geo, new T.MeshBasicMaterial({ map: t, color: this.th.gold ? '#ffe2a0' : '#cfdcff', transparent: true, opacity: 0.16, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false })); b.position.set(x, 28, z); b.lookAt(x * 0.1, 0, z < 0 ? 12 : 30); this.scene.add(b); }
  }
  /* Anzeigetafeln über den Toren (Final-Arena) */
  screens() {
    const T = THREE, cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; this.board = { cv, t };
    const m = new T.Mesh(new T.PlaneGeometry(15, 5.6), new T.MeshBasicMaterial({ map: t, toneMapped: false, fog: false })); m.position.set(0, 14.4, -13.5); m.rotation.x = 0.16; const f = new T.Mesh(new T.BoxGeometry(15.8, 6.4, 0.5), new T.MeshStandardMaterial({ color: '#17122e' })); f.position.set(0, 14.4, -13.85); f.rotation.x = 0.16; this.scene.add(f, m); this.score('0:0');
  }
  score(txt) {
    if (!this.board) return; const g = this.board.cv.getContext('2d'); g.fillStyle = '#120d28'; g.fillRect(0, 0, 512, 192); g.strokeStyle = '#ffd23f'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 180);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd23f'; g.font = '900 128px "Big Shoulders Display", Impact, sans-serif'; g.fillText(txt, 256, 106); this.board.t.needsUpdate = true;
  }
  /* Weicher Schatten direkt unter Figuren und Ball: gibt Standfestigkeit und zeigt die Ballhöhe */
  blobs() {
    const T = THREE, t = this.tex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(20,12,30,0.62)'); q.addColorStop(1, 'rgba(20,12,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
    this.blob = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 12); this.blob.frustumCulled = false; this.blob.renderOrder = 1; this.scene.add(this.blob); this.bm = new T.Matrix4();
  }
  stepBlobs() {
    const B = this.blob, m = this.bm; let n = 0; const put = (x, z, r) => { if (n < 12) B.setMatrixAt(n++, m.makeScale(r, 1, r).setPosition(x, 0.016, z)); };
    for (const k of this.figs) if (k.root.visible) put(k.pos.x - Math.sin(k.roll) * 0.8, k.pos.z, 1.05 / (1 + k.lift * 0.8)); const b = this.ball; if (b && b.visible) put(b.position.x, b.position.z, 0.62 / (1 + b.position.y * 0.35)); B.count = n; B.instanceMatrix.needsUpdate = true;
  }
  /* Flugbahn beim Freistoß: Punkte, die kleiner werden */
  arc(fn, n, col) {
    if (!this.dots) { this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.95, depthTest: false }), 22); this.dots.frustumCulled = false; this.dots.renderOrder = 4; this.scene.add(this.dots); }
    this.dots.visible = !!fn; if (!fn) return; const v = new THREE.Vector3(); this.dots.count = n; for (let i = 0; i < n; i++) { fn((i + 1) / 22, v); const k = 1 + 0.5 * Math.sin(this.time.value * 9 - i * 0.7) * 0.35; this.dots.setMatrixAt(i, this.bm.makeScale(k, k, k).setPosition(v.x, v.y, v.z)); } this.dots.instanceMatrix.needsUpdate = true; this.dots.material.color.set(col);
  }
  /* Tribünen rundum: Stufen, Dach, Lichter und Plätze der Zuschauer */
  stands() {
    const T = THREE, S = this.scene, rnd = seeded(21), seats = [];
    const H = this.th, R = (n) => Math.round(n * H.rows), conc = new T.MeshStandardMaterial({ color: H.conc, roughness: 0.95 }), roofM = new T.MeshStandardMaterial({ color: H.gold ? '#5a4320' : '#3b3d78', roughness: 0.8, emissive: H.gold ? '#4a3410' : '#23254f', emissiveIntensity: 0.6 }), lamp = new T.MeshBasicMaterial({ color: '#fff6d8', toneMapped: false, fog: false });
    const steps = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), conc, 80), m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0); let sn = 0;
    const stand = (cx, cz, yaw, len, rows, home) => {
      const g = new T.Group(); g.position.set(cx, 0, cz); g.rotation.y = yaw; S.add(g); g.updateMatrixWorld(true); q.setFromAxisAngle(up, yaw);
      for (let k = 0; k < rows; k++) {
        const y = 1.1 + k * 0.62, z = -k * 0.85; m4.compose(new T.Vector3(0, y / 2, z).applyMatrix4(g.matrixWorld), q, new T.Vector3(len, y, 0.86)); steps.setMatrixAt(sn++, m4);
        for (let x = -len / 2 + 0.5; x < len / 2 - 0.3; x += 0.78) if (rnd() < 0.9) seats.push([new T.Vector3(x + (rnd() - 0.5) * 0.2, y, z + 0.05).applyMatrix4(g.matrixWorld), yaw, rnd() < home]);
      }
      const ry = 1.1 + rows * 0.62 + 4.2, rz = -rows * 0.85;
      const roof = new T.Mesh(new T.BoxGeometry(len + 1, 0.4, rows * 0.85 + 1), roofM); roof.position.set(0, ry, rz * 0.5 - 1.5); roof.rotation.x = 0.1; if (H.roof) g.add(roof);
      const bh = H.roof ? ry : ry - 2.8, back = new T.Mesh(new T.BoxGeometry(len + 1, bh, 0.4), roofM); back.position.set(0, bh / 2, rz - 0.9); g.add(back);
      const strip = new T.Mesh(new T.BoxGeometry(len * 0.96, 0.14, 0.14), lamp); strip.position.set(0, ry - 0.55, rz * 0.02 - 1.0); if (H.roof) g.add(strip);
    };
    stand(0, -8.5, 0, 50, R(17), 0.78); stand(-28, 27, Math.PI / 2, 66, R(12), 0.55); stand(28, 27, -Math.PI / 2, 66, R(12), 0.4); stand(0, 66, Math.PI, 50, R(10), 0.25);
    steps.count = sn; S.add(steps);
    this.fansAt(seats, rnd);
    /* Flutlichtmasten mit Schein */
    const glow = this.glowTex;
    for (const [x, z] of [[-29, -13], [29, -13], [-31, 66], [31, 66]]) {
      const pole = new T.Mesh(new T.CylinderGeometry(0.3, 0.5, 27, 8), roofM); pole.position.set(x, 13.5, z); S.add(pole);
      const pan = new T.Mesh(new T.BoxGeometry(6, 3.4, 0.4), lamp); pan.position.set(x, 28, z); pan.lookAt(0, 0, 15); S.add(pan);
      const gl = new T.Sprite(new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); gl.position.set(x * 0.97, 27.6, z * 0.98); gl.scale.setScalar(26); S.add(gl);
    }
  }
  boards() {
    const T = THREE, cols = this.th.gold ? [['#1b1230', '#ffd23f'], ['#ffd23f', '#1b1230'], ['#1b1230', '#fff3c4'], ['#e0a030', '#1b1230']] : [['#2f7fe8', '#ffffff'], ['#ffd23f', '#1b1a2e'], ['#e0394a', '#ffffff'], ['#f4f1e6', '#1b1a2e']], t = this.tex(1024, 64, (g, w, h) => { cols.forEach(([b, f], i) => { g.fillStyle = b; g.fillRect(i * 256, 0, 256, h); g.fillStyle = f; g.font = '900 50px "Big Shoulders Display", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('KICKMIND', i * 256 + 128, h / 2 + 3); }); });
    t.wrapS = T.RepeatWrapping; const mk = (x, z, yaw, len) => { const tx = t.clone(); tx.needsUpdate = true; tx.repeat.x = len / 16; const m = new T.Mesh(new T.PlaneGeometry(len, 0.95), new T.MeshBasicMaterial({ map: tx, side: T.DoubleSide, color: '#d8d8e6' })); m.position.set(x, 0.48, z); m.rotation.y = yaw; this.scene.add(m); };
    mk(0, -5.2, 0, 48); mk(-24.5, 29, Math.PI / 2, 62); mk(24.5, 29, -Math.PI / 2, 62);
  }
  trail() {
    const T = THREE; this.tr = [];
    for (let i = 0; i < 16; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: this.glowTex, color: '#fff3c4', transparent: true, opacity: 0.5 * (1 - i / 16), blending: T.AdditiveBlending, depthWrite: false })); s.scale.setScalar(0.62 * (1 - i / 20)); s.visible = false; this.scene.add(s); this.tr.push(s); }
    this.trPos = [];
  }
  /* soft: flacher Pass, nur ein leichter Schweif; voll beim Torschuss */
  stepTrail(on, soft) {
    if (on) { this.trPos.unshift(this.ball.position.clone()); if (this.trPos.length > 16) this.trPos.pop(); } else if (this.trPos.length) this.trPos.pop();
    this.tr.forEach((s, i) => { const p = this.trPos[i]; s.visible = !!p; if (p) { s.position.copy(p); s.material.opacity = (soft ? 0.16 : 0.5) * (1 - i / 16); s.scale.setScalar((soft ? 0.42 : 0.62) * (1 - i / 20)); } });
  }
  /* Staub: kleine Wolke beim Antritt und bei der Ballannahme */
  puff(x, z, n) { for (let i = 0; i < n; i++) { const d = this.dust[this.di = (this.di + 1) % this.dust.length], a = Math.random() * 6.28; d.t = 0; d.s.position.set(x, 0.08, z); d.vx = Math.cos(a) * rand(0.3, 1.1); d.vz = Math.sin(a) * rand(0.3, 1.1); } }
  stepDust(dt) { for (const d of this.dust) { d.t += dt; const q = d.t / 0.55; d.s.visible = q < 1; if (q < 1) { d.s.position.x += d.vx * dt; d.s.position.z += d.vz * dt; d.s.position.y += dt * 0.5; d.s.scale.setScalar(0.3 + q * 0.75); d.s.material.opacity = 0.6 * (1 - q); } } }
  marks() {
    const T = THREE;
    this.di = 0; this.dust = Array.from({ length: 24 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: this.glowTex, color: this.sceneId === 0 ? '#e9c694' : this.th.wet ? '#dbe8ff' : '#cfe3c4', transparent: true, depthWrite: false })); s.visible = false; this.scene.add(s); return { s, t: 9, vx: 0, vz: 0 }; });
    /* Passweg: flaches Band mit laufenden Pfeilen */
    const at = this.tex(64, 64, (g) => { g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(6, 0, 52, 64); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(32, 8); g.lineTo(56, 38); g.lineTo(56, 54); g.lineTo(32, 26); g.lineTo(8, 54); g.lineTo(8, 38); g.closePath(); g.fill(); });
    at.wrapT = T.RepeatWrapping;
    this.lanes = [0, 1, 2].map(() => { const tx = at.clone(); tx.needsUpdate = true; const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false })); m.geometry.rotateX(-Math.PI / 2); m.visible = false; m.renderOrder = 2; this.scene.add(m); return m; });
    /* Zielkreuz in der Torebene */
    const ct = this.tex(128, 128, (g) => { g.strokeStyle = '#ffffff'; g.lineWidth = 11; g.beginPath(); g.arc(64, 64, 44, 0, 7); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 9, 0, 7); g.fill(); });
    this.cross = new T.Mesh(new T.PlaneGeometry(1.15, 1.15), new T.MeshBasicMaterial({ map: ct, transparent: true, depthTest: false, toneMapped: false, fog: false })); this.cross.visible = false; this.cross.renderOrder = 5; this.scene.add(this.cross);
  }
  /* Kreise am Boden: Laufweg-Punkte bei der Ecke, Takt beim Doppelpass */
  spot(i, x, z, r, col, op) {
    this.spots = this.spots || []; let m = this.spots[i]; if (x == null) { if (m) m.visible = false; return; }
    if (!m) { m = this.spots[i] = new THREE.Mesh(new THREE.RingGeometry(0.84, 1, 44), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; this.scene.add(m); }
    m.visible = true; m.position.set(x, 0.03 + i * 0.002, z); m.scale.set(r, r, 1); m.material.color.set(col); m.material.opacity = op == null ? 1 : op;
  }
  /* Torwand (Highlight): Holzwand vor dem Tor mit zwei Löchern, einmal gebaut */
  wand(on) {
    if (!on && !this.wandG) return; const T = THREE;
    if (!this.wandG) {
      const g = this.wandG = new T.Group(), X = GOAL_W / 2, sh = new T.Shape(); sh.moveTo(-X, 0.02); sh.lineTo(X, 0.02); sh.lineTo(X, GOAL_H); sh.lineTo(-X, GOAL_H); sh.closePath();
      for (const [x, y] of [[-1.45, 0.62], [1.45, 1.66]]) { const p = new T.Path(); p.absarc(x, y, 0.52, 0, Math.PI * 2, true); sh.holes.push(p); const r = new T.Mesh(new T.TorusGeometry(0.55, 0.055, 10, 40), new T.MeshStandardMaterial({ color: '#2a63c9', roughness: 0.5 })); r.position.set(x, y, 0.1); g.add(r); }
      const w = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false, curveSegments: 28 }), new T.MeshStandardMaterial({ color: '#ece7da', roughness: 0.8 })); w.castShadow = w.receiveShadow = true; g.add(w);
      const t = this.tex(512, 128, (c, W, H) => { c.fillStyle = '#ece7da'; c.fillRect(0, 0, W, H); c.fillStyle = '#2a63c9'; c.font = '900 104px "Big Shoulders Display", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('KICKMIND', W / 2, H / 2 + 6); }), l = new T.Mesh(new T.PlaneGeometry(1.9, 0.475), new T.MeshStandardMaterial({ map: t, roughness: 0.8 })); l.position.set(-1.55, 1.85, 0.085); g.add(l);
      this.scene.add(g);
    }
    this.wandG.visible = on; this.net.visible = true;
  }
  /* Slalom: Stangenpaare; gelb ist das nächste Tor, grün geschafft, rot verpasst */
  gates(list, next) {
    if (!list) { if (this.poles) this.poles.visible = this.feet.visible = false; return; } const T = THREE, n = list.length * 2;
    if (!this.poles) {
      this.poles = new T.InstancedMesh(new T.CylinderGeometry(0.055, 0.055, 1.35, 10).translate(0, 0.675, 0), new T.MeshStandardMaterial({ roughness: 0.45 }), 32); this.feet = new T.InstancedMesh(new T.CylinderGeometry(0.2, 0.26, 0.08, 14).translate(0, 0.04, 0), new T.MeshStandardMaterial({ color: '#1b1a2e', roughness: 0.8 }), 32);
      for (const m of [this.poles, this.feet]) { m.frustumCulled = false; m.castShadow = true; this.scene.add(m); }
    }
    const c = new T.Color(), nx = next || 0; this.poles.visible = this.feet.visible = true; this.poles.count = this.feet.count = n;
    list.forEach((g, i) => { const col = g.st === 1 ? '#4fe08a' : g.st === 2 ? '#d42f42' : i === nx ? '#ffd23f' : i % 2 ? '#2f7fe8' : '#f4f1e6'; [-1, 1].forEach((s, k) => { this.bm.makeTranslation(g.x + s * g.w / 2, 0, g.z); this.poles.setMatrixAt(i * 2 + k, this.bm); this.feet.setMatrixAt(i * 2 + k, this.bm); this.poles.setColorAt(i * 2 + k, c.set(col)); }); });
    this.poles.instanceMatrix.needsUpdate = this.feet.instanceMatrix.needsUpdate = true; this.poles.instanceColor.needsUpdate = true;
  }
  clearSpots() { (this.spots || []).forEach((m) => { m.visible = false; }); }
  dispose() {
    const seen = new Set(), free = (x) => { if (x && x.dispose && !seen.has(x)) { seen.add(x); x.dispose(); } };
    this.scene.traverse((o) => { if (o.geometry && !o.userData.shared) free(o.geometry); for (const m of [].concat(o.material || [])) { free(m.map); free(m); } if (o.isInstancedMesh) o.dispose(); if (o.skeleton) free(o.skeleton); });
    this.renderer.dispose(); try { this.renderer.forceContextLoss(); } catch (e) { /* egal */ }
  }
  lane(i, a, b, col, op) {
    const m = this.lanes[i]; if (!a) { m.visible = false; return; }
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), l = Math.max(0.5, d - 1.1); m.visible = true;
    m.position.set(a.x + dx / d * (0.6 + l / 2), 0.03, a.z + dz / d * (0.6 + l / 2)); m.scale.set(0.62, 1, l); m.rotation.y = Math.atan2(-dx, -dz);
    m.material.map.repeat.y = l / 1.1; m.material.map.offset.y = -this.time.value * 1.6 % 1; m.material.color.set(col); m.material.opacity = op;
  }
  confetti() {
    const T = THREE, n = 260; this.conf = new T.InstancedMesh(new T.PlaneGeometry(0.13, 0.2), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), n); this.conf.frustumCulled = false; this.conf.visible = false;
    const c = new T.Color(), cols = [this.col, '#ffd23f', '#f7f3e6', this.col]; this.cp = [];
    for (let i = 0; i < n; i++) { this.conf.setColorAt(i, c.set(cols[i % 4])); this.cp.push({ p: new T.Vector3(), v: new T.Vector3(), r: Math.random() * 6 }); }
    this.scene.add(this.conf); this.cd = new T.Object3D(); this.ct = 0;
  }
  burst() { this.ct = 6; this.conf.visible = true; for (const o of this.cp) { const s = Math.random() < 0.5 ? -1 : 1; o.p.set(s * 5.2, 0.4, -1.5); o.v.set(-s * rand(-1, 5), rand(6, 13), rand(0, 6)); } }
  stepConf(dt) {
    if (!(this.ct > 0)) return; this.ct -= dt; if (this.ct <= 0) { this.conf.visible = false; return; }
    this.cp.forEach((o, i) => { o.v.y = Math.max(-1.5, o.v.y - 9 * dt); o.v.x *= 1 - dt; o.v.z *= 1 - dt; o.p.addScaledVector(o.v, dt); if (o.p.y < 0.03) { o.p.y = 0.03; o.v.set(0, 0, 0); } o.r += dt * 6; this.cd.position.copy(o.p); this.cd.rotation.set(o.r, o.r * 0.7, i); this.cd.updateMatrix(); this.conf.setMatrixAt(i, this.cd.matrix); }); this.conf.instanceMatrix.needsUpdate = true;
  }
  light(x, z) { this.key.target.position.set(x, 0, z); this.key.position.set(x + 9, 22, z + 11); }
  /* Bildschirmpunkt eines Ortes und umgekehrt */
  toScreen(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.camera); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, front: v.z < 1 }; }
  ray(sx, sy) { const r = this.rc || (this.rc = new THREE.Raycaster()); r.setFromCamera({ x: sx / this.w * 2 - 1, y: 1 - sy / this.h * 2 }, this.camera); return r.ray; }
  onPlane(sx, sy, axis, at) { const { origin: o, direction: d } = this.ray(sx, sy); const k = (at - o[axis]) / d[axis]; return k > 0 && isFinite(k) ? o.clone().addScaledVector(d, k) : null; }
  render() { this.stepBlobs(); this.renderer.render(this.scene, this.camera); }
  /* Langsames Gerät: erst Auflösung senken, dann Umrisse der Fans aus, zuletzt die Schatten.
     Im laufenden Match bleibt das Schattenlicht an und die Schattenkarte nur leer: das Licht umzuschalten
     hieße, alle Farbprogramme neu zu übersetzen, und das Bild stünde kurz still. */
  watch(ms) { if (!this.spar.watch(ms)) return; this.stufe(SPAR.match.st); this.render(); /* neue Größe leert die Leinwand: gleich wieder füllen */ }
  stufe(n, neu) {
    this.pr = [2, 1.5, 1][Math.min(n, 2)]; for (const o of this.fanRand || []) o.visible = n < 3; if (this.w) this.resize(this.w, this.h);
    const r = this.renderer, sm = r.shadowMap, map = this.key.shadow.map;
    if (neu) this.key.castShadow = n < 4;
    else if (n < 4) sm.autoUpdate = true;
    else if (sm.autoUpdate && map) { const c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setClearColor('#ffffff', 1); r.setRenderTarget(map); r.clear(); r.setRenderTarget(null); r.setClearColor(c, a); sm.autoUpdate = false; }
  }
  /* Vor dem Anpfiff einmal alles zeichnen, auch was noch verborgen ist: sonst übersetzt die Grafikkarte
     Kreise, Flugbahn, Ballspur und Konfetti erst beim ersten Auftritt, und das Bild hakt */
  warm() {
    for (let i = 0; i < 3; i++) this.spot(i, 0, 0, 1, '#ffffff'); this.arc((u, v) => v.set(0, 1, 0), 1, '#ffffff');
    /* Alle Schatten mit derselben Seite zeichnen: sonst hängt es von der Kamera ab, welches Schattenprogramm zuerst dran ist */
    this.scene.traverse((o) => { if (o.castShadow && o.material && o.material.side === THREE.DoubleSide) o.material.shadowSide = THREE.BackSide; });
    const grob = new Set(this.figs.flatMap((f) => f.shade)), weg = [], cull = [];
    this.scene.traverse((o) => { if (grob.has(o)) return; if (!o.visible) { weg.push(o); o.visible = true; } if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
    try { this.render(); } finally { for (const o of weg) o.visible = false; for (const o of cull) o.frustumCulled = true; this.clearSpots(); this.arc(null); }
  }
}
