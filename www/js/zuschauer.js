/* KickMind – Zuschauer im Match: Figuren mit Gesicht, Frisuren, Armen und Beinen.
   Gebaut aus einfachen Formen und je Gruppe als ein Zeichenaufruf (InstancedMesh); Arme, Klatschen
   und Hüpfen rechnet die Grafikkarte. Drei Stufen, damit auch ein volles Stadion auf dem Handy läuft:
   nah am Tor mit Gesicht und Umriss, dahinter vereinfacht, ganz hinten rund 60 Dreiecke je Figur. */
'use strict';

const FAN_NAH = 28, FAN_MITTE = 110;
/* Farbfächer der Teile; aP.x sagt der Grafikkarte, welche Farbe ein Punkt bekommt */
const FAN_FARBE = { haut: 0, shirt: 1, haar: 2, hose: 3, dunkel: 4, schal: 5, weiss: 6 };
/* aP.y: -1/1 linker/rechter Arm, FAN_NUR_SCHAL ist bei Zuschauern ohne Schal unsichtbar */
const FAN_NUR_SCHAL = 9;

/* Teile [Geometrie, Farbfach, Arm, ohne Umriss] zu einer Geometrie zusammenfassen */
function fanMerge(parts) {
  let n = 0, ni = 0; for (const [g] of parts) { n += g.attributes.position.count; ni += g.index.count; }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), A = new Float32Array(n * 2), I = new Uint16Array(ni); let o = 0, k = 0;
  for (const [g, slot, arm] of parts) {
    const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < c; i++) { A[(o + i) * 2] = slot; A[(o + i) * 2 + 1] = arm || 0; }
    for (let i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + o;
    o += c;
  }
  const q = new THREE.InstancedBufferGeometry(); q.setIndex(new THREE.BufferAttribute(I, 1));
  q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.BufferAttribute(N, 3)); q.setAttribute('aP', new THREE.BufferAttribute(A, 2)); return q;
}
const fanBall = (r, a, b, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, a, b).scale(sx, sy, sz).translate(x, y, z);
/* Offenes Rohr von a nach b */
function fanRohr(a, b, r0, r1, seg) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); A.lerp(B, 0.5); return g.translate(A.x, A.y, A.z);
}
/* Höhe der Hüfte über dem Platz: sitzend auf der Bank, sonst stehen die Füße auf y = 0 */
const fanHip = (sitzt) => sitzt ? 0.05 : 0.46;

/* Nahe und mittlere Stufe. Liefert Figur und (nur nah) die Umrisslinie */
function fanFigur(sitzt, frisur, fein) {
  const h = fanHip(sitzt), s = fein ? 8 : 5, K = h + 0.62, R = 0.205, L = [], add = (g, slot, arm, glatt) => L.push([g, slot, arm, glatt]);
  add(new THREE.CylinderGeometry(0.105, 0.165, 0.4, s, 1, true).scale(1.12, 1, 0.82).translate(0, h + 0.22, 0), FAN_FARBE.shirt);
  if (fein) add(fanBall(0.107, 8, 3, 0, h + 0.41, 0, 1.12, 0.45, 0.82), FAN_FARBE.shirt);
  add(fanBall(R, fein ? 10 : 6, fein ? 7 : 4, 0, K, 0, 1, 1.02, 0.96), FAN_FARBE.haut);
  for (const k of [-1, 1]) {
    if (sitzt) {
      add(fanRohr([k * 0.075, h + 0.05, 0], [k * 0.1, h + 0.06, 0.3], 0.085, 0.075, s - 2), FAN_FARBE.hose); if (fein) add(fanBall(0.075, 6, 4, k * 0.1, h + 0.06, 0.3), FAN_FARBE.hose);
      add(fanRohr([k * 0.1, h, 0.312], [k * 0.1, h - 0.3, 0.33], 0.055, 0.045, s - 2), FAN_FARBE.haut); add(fanBall(0.065, 6, 4, k * 0.1, h - 0.33, 0.37, 1, 0.75, 1.55), FAN_FARBE.dunkel);
      if (fein) add(fanRohr([k * 0.1, h - 0.17, 0.322], [k * 0.1, h - 0.3, 0.33], 0.056, 0.056, 6), FAN_FARBE.weiss, 0, true);
    } else {
      add(fanRohr([k * 0.075, h + 0.06, 0], [k * 0.085, h - 0.17, 0], 0.085, 0.082, s - 2), FAN_FARBE.hose); add(fanRohr([k * 0.085, h - 0.15, 0], [k * 0.085, 0.05, 0], 0.055, 0.048, s - 2), FAN_FARBE.haut);
      if (fein) { add(fanBall(0.065, 6, 4, k * 0.085, 0.045, 0.04, 1, 0.75, 1.55), FAN_FARBE.dunkel); add(fanRohr([k * 0.085, 0.17, 0], [k * 0.085, 0.05, 0], 0.057, 0.057, 6), FAN_FARBE.weiss, 0, true); }
    }
    /* Der Arm hängt hier gerade herunter, gedreht wird er um die Schulter (siehe FAN_KOPF) */
    const X = k * 0.135, Y = h + 0.37;
    add(fanRohr([X, Y, 0], [X, Y - 0.15, 0], 0.056, 0.062, s - 2), FAN_FARBE.shirt, k); add(fanRohr([X, Y - 0.14, 0], [X, Y - 0.29, 0], 0.04, 0.036, s - 2), FAN_FARBE.haut, k);
    if (fein) { add(fanBall(0.056, 6, 4, X, Y, 0), FAN_FARBE.shirt, k); add(fanBall(0.052, 6, 5, X, Y - 0.32, 0), FAN_FARBE.haut, k); add(fanBall(0.045, 5, 4, k * R * 0.98, K - 0.01, 0, 0.6, 1, 1), FAN_FARBE.haut, 0, true); }
  }
  /* Haare: Kappe über dem Hinterkopf, vorn bleibt das Gesicht frei */
  const a = fein ? 10 : 7, b = fein ? 4 : 3, kappe = (r, th, tilt) => new THREE.SphereGeometry(r, a, b, 0, Math.PI * 2, 0, th).rotateX(tilt).translate(0, K, 0);
  if (frisur === 'muetze') { add(kappe(R * 1.1, 1.5, -0.12), FAN_FARBE.shirt); add(new THREE.CylinderGeometry(0.15, 0.15, 0.02, a, 1).scale(1, 1, 0.85).rotateX(0.16).translate(0, K + 0.065, 0.2), FAN_FARBE.shirt); add(kappe(R * 1.05, 1.9, -0.62), FAN_FARBE.haar, 0, true); }
  else if (frisur === 'locken') { add(kappe(R * 1.12, 1.75, -0.55), FAN_FARBE.haar); for (let i = 0; i < 9; i++) { const w = i / 9 * 6.283; add(fanBall(0.085, 6, 4, Math.sin(w) * 0.15, K + (i % 2 ? 0.1 : 0.15), Math.cos(w) * 0.13 - 0.045), FAN_FARBE.haar); } add(fanBall(0.12, 7, 5, 0, K + 0.18, -0.03), FAN_FARBE.haar); }
  else if (frisur === 'zopf') { add(kappe(R * 1.1, 1.85, -0.6), FAN_FARBE.haar); add(fanBall(0.06, 6, 4, 0, K + 0.07, -0.25), FAN_FARBE.schal, 0, true); add(fanRohr([0, K + 0.07, -0.27], [0, K - 0.24, -0.31], 0.075, 0.03, 6), FAN_FARBE.haar); add(fanBall(0.078, 6, 4, 0, K + 0.04, -0.28), FAN_FARBE.haar); }
  else if (frisur === 'lang') { add(kappe(R * 1.11, 1.85, -0.58), FAN_FARBE.haar); for (const k of [-1, 1]) add(fanRohr([k * 0.165, K + 0.06, -0.05], [k * 0.17, K - 0.2, -0.03], 0.075, 0.05, 5), FAN_FARBE.haar); add(fanRohr([0, K + 0.03, -0.12], [0, K - 0.2, -0.1], 0.15, 0.15, 7), FAN_FARBE.haar); }
  else { add(kappe(R * 1.1, 1.75, -0.62), FAN_FARBE.haar); if (fein) for (let i = -1; i <= 1; i++) add(new THREE.ConeGeometry(0.075, 0.15, 5).rotateX(0.75).rotateZ(-i * 0.5).translate(i * 0.095, K + 0.175, 0.09), FAN_FARBE.haar); }
  if (fein) {
    for (const k of [-1, 1]) { add(fanBall(0.036, 7, 5, k * 0.078, K + 0.012, R * 0.9, 0.85, 1.35, 0.4), FAN_FARBE.dunkel, 0, true); add(fanBall(0.011, 4, 3, k * 0.078 + 0.012, K + 0.032, R * 0.9 + 0.015, 1, 1, 0.5), FAN_FARBE.weiss, 0, true); }
    add(new THREE.TorusGeometry(0.045, 0.011, 4, 7, Math.PI).rotateZ(Math.PI).rotateX(-0.25).translate(0, K - 0.075, R * 0.9), FAN_FARBE.dunkel, 0, true); add(fanBall(0.024, 5, 4, 0, K - 0.03, R * 0.97), FAN_FARBE.haut, 0, true);
    add(new THREE.TorusGeometry(0.118, 0.042, 5, 9).rotateX(Math.PI / 2).scale(1.08, 1, 0.95).translate(0, h + 0.435, 0.005), FAN_FARBE.schal, FAN_NUR_SCHAL); add(fanRohr([0.05, h + 0.42, 0.12], [0.065, h + 0.14, 0.155], 0.044, 0.05, 5), FAN_FARBE.schal, FAN_NUR_SCHAL); add(fanRohr([0.065, h + 0.2, 0.155], [0.067, h + 0.14, 0.158], 0.052, 0.054, 5), FAN_FARBE.weiss, FAN_NUR_SCHAL, true);
  }
  const out = [fanMerge(L), fein ? fanMerge(L.filter((x) => !x[3])) : null]; for (const [g] of L) g.dispose(); return out;
}
/* Ganz hinten: nur Rumpf, Kopf, Haare und zwei bewegte Arme */
function fanFern(sitzt) {
  const h = fanHip(sitzt), K = h + 0.62, L = [[new THREE.CylinderGeometry(0.12, 0.17, sitzt ? 0.4 : 0.62, 5, 1, true).translate(0, h + (sitzt ? 0.22 : 0.11), 0), FAN_FARBE.shirt], [new THREE.SphereGeometry(0.21, 5, 3).translate(0, K, 0), FAN_FARBE.haut], [new THREE.SphereGeometry(0.235, 5, 2, 0, Math.PI * 2, 0, 1.75).rotateX(-0.55).translate(0, K, 0), FAN_FARBE.haar]];
  for (const k of [-1, 1]) L.push([fanRohr([k * 0.135, h + 0.37, 0], [k * 0.135, h + 0.05, 0], 0.055, 0.045, 3), FAN_FARBE.haut, k]);
  const g = fanMerge(L); for (const [x] of L) x.dispose(); return [g, null];
}

/* iM: x Zufall, y Art (0 ruhig, 1 klatscht, 2 jubelt ab und zu, 3 hält eine Fahne), z Sprunghöhe, w Schal.
   Bei guter Stimmung (uH) reißen nach und nach alle die Arme hoch. */
const FAN_KOPF = `attribute vec2 aP; attribute vec3 iS, iT, iH, iP; attribute vec4 iM; uniform float uT, uH, uB; uniform vec3 uC; varying vec3 vF;
vec3 fanArm(vec3 p, float k, bool ort) {
  if (abs(k) < 0.5 || abs(k) > 5.0) return p;
  vec3 o = vec3(k * 0.135, uB + 0.37, 0.0); if (ort) p -= o;
  bool halt = iM.y > 2.5 && k < 0.0;
  float w = uT * (6.0 + iM.x * 3.0) + iM.x * 6.28, los = smoothstep(0.35 + iM.x * 0.35, 0.75 + iM.x * 0.3, uH);
  float jub = halt ? 1.0 : max(los, iM.y > 1.5 && iM.y < 2.5 ? smoothstep(-0.2, 0.5, sin(uT * 0.7 + iM.x * 40.0)) : 0.0), kl = iM.y > 0.5 && iM.y < 1.5 ? 1.0 - jub : 0.0;
  float ax = mix(mix(-0.75, -1.35, kl), -0.15, jub), az = mix(mix(0.16, -0.24 + 0.24 * sin(w * 1.6), kl), 2.55 + (halt ? 0.0 : 0.28 * sin(w)), jub) * k;
  float c = cos(ax), s = sin(ax); p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  c = cos(az); s = sin(az); p = vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
  return ort ? p + o : p;
}
`;
const FAN_ORT = `#include <begin_vertex>
  transformed = fanArm(transformed RAND, aP.y, true); if (aP.y > 5.0) transformed *= iM.w;
  transformed.x += max(0.0, transformed.y - uB) * sin(uT * 1.3 + iM.x * 30.0) * 0.05; transformed.y += abs(sin(uT * (5.0 + iM.x * 2.5) + iM.x * 6.28)) * uH * iM.z;
  vF = aP.x < 0.5 ? iS : aP.x < 1.5 ? iT : aP.x < 2.5 ? iH : aP.x < 3.5 ? iP : aP.x < 4.5 ? vec3(0.012, 0.009, 0.02) : aP.x < 5.5 ? uC : vec3(0.85);`;
function fanMat(B, hip, rand) {
  const m = rand ? new THREE.MeshBasicMaterial({ color: '#1a1424', side: THREE.BackSide }) : new THREE.MeshStandardMaterial({ roughness: 0.8 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = B.time; sh.uniforms.uH = B.hype; sh.uniforms.uB = { value: hip }; sh.uniforms.uC = { value: new THREE.Color(B.col) };
    sh.vertexShader = FAN_KOPF + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = fanArm(objectNormal, aP.y, false);').replace('#include <begin_vertex>', FAN_ORT.replace('RAND', rand ? '+ normal * 0.013' : ''));
    if (!rand) sh.fragmentShader = 'varying vec3 vF;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vF;');
  };
  if (!rand) rimLight(m, new THREE.Color(B.th.rim).multiplyScalar(0.35));
  m.customProgramCacheKey = () => rand ? 'fan-umriss' : 'fan'; return m;
}

/* seats: [Ort, Blickrichtung, Heimfan, sitzt] */
Buehne.prototype.fansAt = function (seats, rnd) {
  const T = THREE, S = this.scene, m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), c = new T.Color(), base = new T.Color(this.col), pick = (L) => L[(rnd() * L.length) | 0];
  const homeC = [base, base, base.clone().multiplyScalar(0.55), '#f4f1e6', base.clone().lerp(new T.Color('#ffffff'), 0.4), '#ffd23f'], mix = ['#e0394a', '#f4f1e6', '#f2a23a', '#7a4fd4', '#2aa866', '#3f8fd8', '#ff8fb0'];
  const skins = ['#f6d3b4', '#eab98f', '#cf935f', '#97613b', '#684028'], hair = ['#2a1c18', '#4a2c1c', '#7a4a26', '#c98f45', '#e8c471', '#a8431f', '#1c1a22'], pants = ['#1b2140', '#3b5a8c', '#6b5a48', '#2c2c36', '#5f6675'];
  /* Rang nach Abstand zum Tor: dort schaut die Kamera hin */
  const rang = []; seats.map(([p], i) => [Math.hypot(p.x * 0.8, p.z + 4) + p.y * 1.5, i]).sort((a, b) => a[0] - b[0]).forEach(([, i], n) => { rang[i] = n; });
  /* Eine Gruppe je Stufe, Frisur und Tribüne: was hinter der Kamera liegt, fällt als Ganzes weg */
  const G = new Map(), flags = []; let nf = 0;
  seats.forEach(([p, yaw, home, sitzt], i) => {
    const st = rang[i] < FAN_NAH ? 0 : rang[i] < FAN_NAH + FAN_MITTE ? 1 : 2, fr = st === 0 ? pick(['kurz', 'zopf', 'muetze', 'locken', 'lang']) : st === 1 ? pick(['kurz', 'muetze', 'lang']) : '';
    const k = [st, fr, !!sitzt, st === 0 ? p.x < 0 : Math.round(yaw * 10) + (Math.abs(p.x) > 14 && p.z > 27 ? 'b' : 'a')].join('|');
    const fahne = home && nf < 70 && rnd() < 0.09; if (fahne) nf++;
    if (!G.has(k)) G.set(k, { st, fr, sitzt: !!sitzt, L: [] }); G.get(k).L.push([p, yaw, home, fahne]);
  });
  this.fanRand = [];
  for (const { st, fr, sitzt, L } of G.values()) {
    const [geo, hull] = st === 2 ? fanFern(sitzt) : fanFigur(sitzt, fr, st === 0), n = L.length, hip = fanHip(sitzt), A = { iS: new Float32Array(n * 3), iT: new Float32Array(n * 3), iH: new Float32Array(n * 3), iP: new Float32Array(n * 3), iM: new Float32Array(n * 4) };
    const im = new T.InstancedMesh(geo, fanMat(this, hip, false), n);
    L.forEach(([p, yaw, home, fahne], i) => {
      const s = 1 + rnd() * 0.22; m4.compose(p, q.setFromAxisAngle(up, yaw + (rnd() - 0.5) * 0.5), v.set(s, s, s)); im.setMatrixAt(i, m4);
      c.set(pick(skins)).toArray(A.iS, i * 3); c.set(pick(home ? homeC : mix)).toArray(A.iT, i * 3); c.set(pick(hair)).toArray(A.iH, i * 3); c.set(pick(pants)).toArray(A.iP, i * 3);
      const r = rnd(); A.iM.set([rnd(), fahne ? 3 : r < 0.45 ? 0 : r < 0.75 ? 1 : 2, fahne ? 0 : sitzt ? 0.1 + rnd() * 0.12 : 0.2 + rnd() * 0.5, home && rnd() < 0.4 ? 1 : 0], i * 4);
      if (fahne) flags.push([m4.clone(), hip]);
    });
    const bs = new T.Sphere().setFromPoints(L.map((x) => x[0])); bs.radius += 2.5;
    for (const g of [geo, hull]) if (g) { for (const a in A) g.setAttribute(a, new T.InstancedBufferAttribute(A[a], a === 'iM' ? 4 : 3)); g.boundingSphere = bs; }
    S.add(im);
    if (hull) { const o = new T.InstancedMesh(hull, fanMat(this, hip, true), n); o.instanceMatrix = im.instanceMatrix; S.add(o); this.fanRand.push(o); }
  }
  this.fans = seats.length; if (flags.length) this.fanFlags(flags, homeC);
};
/* Fahnen in deiner Trikotfarbe, die Stange steckt in der erhobenen Hand */
Buehne.prototype.fanFlags = function (flags, homeC) {
  const T = THREE, n = flags.length, m4 = new T.Matrix4(), c = new T.Color();
  const wave = (mat, tuch) => { mat.onBeforeCompile = (sh) => { sh.uniforms.uT = this.time; sh.uniforms.uH = this.hype; sh.vertexShader = 'uniform float uT; uniform float uH;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z;' + (tuch ? ' float q = position.x + 0.31; transformed.z += sin(uT * 7.0 + ph + q * 4.5) * 0.13 * q;' : '') + ' transformed.x += (position.y - 0.25) * sin(uT * (1.8 + ph * 0.01) + ph) * (0.06 + 0.12 * min(uH, 1.0));'); }; mat.customProgramCacheKey = () => tuch ? 'fan-tuch' : 'fan-stange'; return mat; };
  const ft = this.tex(96, 64, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 96, 64); g.fillStyle = 'rgba(20,20,46,0.28)'; g.fillRect(0, 22, 96, 20); });
  /* y = 0 liegt hier auf der Hüfte, die Hand bei x = -0.31, y = 0.64 */
  const F = new T.InstancedMesh(new T.PlaneGeometry(1.2, 0.75, 7, 1).translate(0.29, 1.62, 0.04), wave(new T.MeshBasicMaterial({ map: ft, side: T.DoubleSide }), true), n), pole = new T.InstancedMesh(new T.CylinderGeometry(0.02, 0.02, 1.55, 4).translate(-0.31, 1.225, 0.04), wave(new T.MeshBasicMaterial({ color: '#d8d2c4' }), false), n);
  flags.forEach(([m, hip], i) => { m4.makeTranslation(0, hip, 0).premultiply(m); F.setMatrixAt(i, m4); pole.setMatrixAt(i, m4); F.setColorAt(i, c.set(homeC[i % 3 === 2 ? 5 : i % 2 ? 2 : 0])); }); F.frustumCulled = pole.frustumCulled = false; this.scene.add(F, pole);
};
