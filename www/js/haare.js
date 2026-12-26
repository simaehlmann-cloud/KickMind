/* KickMind – Frisuren der 3D-Figur.
   Jede Frisur besteht aus geschwungenen Haarsträhnen, die der Kopfform folgen: am Ansatz dunkler,
   zur Spitze heller, mit einem Lichtband am Oberkopf. Darunter liegt eine Kopfhaut mit weichem
   Haaransatz. Alles wird zu einem Körper je Gelenk zusammengefasst (Farben je Ecke). */
'use strict';

const HAARE = (() => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), GOLD = 2.399963;
  /* Haaransatz rund um den Kopf: Winkel von vorn (0) nach hinten (π) gegen Höhe, um die Ohren herum ausgespart */
  const LINE = [[0, 0.64], [0.4, 0.64], [0.75, 0.55], [1.02, 0.3], [1.14, -0.02], [1.3, -0.06], [1.42, 0.17], [1.72, 0.2], [1.95, -0.08], [2.4, -0.32], [3.2, -0.4]];
  const lineAt = (a) => { for (let i = 1; i < LINE.length; i++) if (a <= LINE[i][0]) { const [a0, y0] = LINE[i - 1], [a1, y1] = LINE[i], t = (a - a0) / (a1 - a0); return y0 + (y1 - y0) * t * t * (3 - 2 * t); } return -0.4; };
  const above = (v) => v.y - lineAt(Math.atan2(Math.abs(v.x), v.z)); // > 0: hier wachsen Haare
  const fib = (n) => { const o = []; for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, q = Math.sqrt(1 - y * y), a = i * GOLD; o.push(V(Math.cos(a) * q, y, Math.sin(a) * q)); } return o; };
  const slerp = (a, b, t) => { const w = Math.acos(clamp(a.dot(b), -1, 1)), s = Math.sin(w); return s < 1e-4 ? a.clone() : a.clone().multiplyScalar(Math.sin((1 - t) * w) / s).addScaledVector(b, Math.sin(t * w) / s); };
  const tangent = (d, v) => d.addScaledVector(v, -d.dot(v)).normalize();
  const cells = fib(520);
  const afroShapes = {};

  /* Sammelt Dreiecke mit Farbe */
  class Mesh3 {
    constructor(col, rnd) { this.p = []; this.n = []; this.c = []; this.i = []; this.col = new THREE.Color(col); this.rnd = rnd; }
    /* Ecke anlegen, liefert ihre Nummer */
    push(p, n, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); return this.p.length / 3 - 1; }
    vert(p, n, c) { this.i.push(this.push(p, n, c)); }
    /* Strähne entlang der Punkte. w, th: halbe Breite und Dicke an der dicksten Stelle; opt.out: Richtung „nach außen“ je Punkt */
    lock(pts, w, th, opt) {
      const o = opt || {}, at = [], step = api.low && pts.length > 3 ? 2 : 1; for (let i = 0; i < pts.length - 1; i += step) at.push(i); at.push(pts.length - 1); /* einfache Fassung: halb so viele Ringe, Dreieck statt Fünfeck */
      if (step > 1) pts = at.map((i) => pts[i]);
      const m = pts.length - 1, K = api.low ? 3 : o.sides || 5, tone = (o.tone || 1) * (0.86 + this.rnd() * 0.26), root = o.root == null ? 0.45 : o.root, rings = [], t = V(), b = V();
      for (let i = 0; i <= m; i++) {
        const s = i / m, p = pts[i]; t.copy(pts[Math.min(m, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
        const n = tangent((o.out ? o.out(at[i], s) : p.clone().normalize()).clone(), t); b.crossVectors(t, n);
        const f = (root + (1 - root) * Math.sin(Math.min(1, s * 2.4) * Math.PI / 2)) * Math.pow(1 - Math.pow(s, o.tip || 2.6), 0.75) + 0.02;
        const lit = tone * (0.6 + 0.42 * Math.min(1, s * 1.7)) * (1 + (o.shine == null ? 0.3 : o.shine) * Math.exp(-Math.pow((n.y - 0.66) / 0.16, 2))) , ring = [];
        for (let k = 0; k < K; k++) {
          const a = k / K * Math.PI * 2 + Math.PI / 2, cx = Math.cos(a), sy = Math.sin(a);
          ring.push(this.push(p.clone().addScaledVector(b, cx * w * f).addScaledVector(n, sy * th * f), V().addScaledVector(b, cx * 0.75).addScaledVector(n, sy * 0.8 + 0.45).normalize(), this.col.clone().multiplyScalar(lit * (sy < -0.2 ? 0.7 : 1))));
        }
        rings.push(ring);
      }
      for (let i = 0; i < m; i++) for (let k = 0; k < K; k++) { const a = rings[i][k], b2 = rings[i][(k + 1) % K], c = rings[i + 1][k], d = rings[i + 1][(k + 1) % K]; this.i.push(a, c, b2, b2, c, d); }
    }
    /* Kopfhaut: kugelförmige Kappe bis zum Haaransatz; fade: wie weich sie in die Haut übergeht */
    scalp(R, skin, fade, dark, part) {
      const g = api.low ? new THREE.SphereGeometry(1, 30, 20) : new THREE.SphereGeometry(1, 56, 36), a = g.attributes.position, gi = g.index, sk = new THREE.Color(skin), hc = this.col.clone().multiplyScalar(dark), all = [], nr = [];
      const at = (i) => { const v = V().fromBufferAttribute(a, i).normalize(), q = above(v); let k = clamp((q + 0.015) / fade, 0, 1); k = k * k * (3 - 2 * k); if (part && Math.abs(v.x) < 0.045 && v.z > -0.75 && v.y > 0) k *= 0.25; const nz = 0.9 + 0.2 * Math.abs(Math.sin(v.x * 91 + v.y * 57) * Math.cos(v.z * 83 - v.y * 31)); return { v, q, c: sk.clone().lerp(hc.clone().multiplyScalar(nz), k) }; };
      for (let i = 0; i < a.count; i++) all.push(at(i));
      for (let i = 0; i < gi.count; i += 3) {
        const tri = [gi.getX(i), gi.getX(i + 1), gi.getX(i + 2)]; if (Math.max(...tri.map((k) => all[k].q)) < -0.03) continue;
        for (const k of tri) { const t = all[k]; if (nr[k] == null) nr[k] = this.push(t.v.clone().multiplyScalar(R * (1 - 0.02 * clamp(-t.q / 0.06, 0, 1))), t.v, t.c); this.i.push(nr[k]); }
      }
      g.dispose();
    }
    geo() { const g = new THREE.BufferGeometry(); g.setIndex(this.i); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
  }

  /* Strähne, die ab Punkt v einem Strömungsfeld über den Kopf folgt */
  function flow(v, comb, len, r, lift, steps) {
    const pts = [], d = v.clone(), st = len / steps / r;
    for (let i = 0; i <= steps; i++) { const s = i / steps; pts.push(d.clone().multiplyScalar(r * lift(s))); d.addScaledVector(tangent(comb(d), d), st).normalize(); }
    return pts;
  }

  const api = {
    low: false, /* einfache Fassung mit weniger Dreiecken (Mitspieler und Gegner im Match) */
    fib, above,
    build(self, kind, head, F, tieM, r) {
      const T = THREE, out = { top: r * 1.12, sway: [] }, rnd = seeded(17), col = F.hairCol, skin = F.skin, mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.56 });
      const M = new Mesh3(col, rnd), jit = (k) => (rnd() - 0.5) * k;
      const put = (m, parent) => { const q = self.add(parent, m.geo(), mat); q.userData.noHull = true; /* ohne Umrisslinie, die Strähnen zeichnen selbst */ return q; };
      const torus = (parent, R, t, pos, rot) => self.add(parent, new T.TorusGeometry(R, t, 8, 20), tieM, pos, rot);
      const L = lineAt;
      /* Punkte am Haaransatz entlang, seite -1 | 1 | 0 = ganz herum */
      const rim = (n, from, to) => { const o = []; for (let i = 0; i < n; i++) { const a = from + (to - from) * (i + 0.5) / n, y = clamp(L(Math.abs(a)) + 0.02, -0.9, 0.95), q = Math.sqrt(1 - y * y); o.push(V(Math.sin(a) * q, y, Math.cos(a) * q)); } return o; };
      /* Haare straff zu einem Zopfansatz ziehen, in zwei Lagen */
      const pull = (goal, starts, w, bulge) => { for (const s of starts) { const pts = [], n = 8, e = goal.clone().add(V(jit(0.09), jit(0.09), jit(0.09))).normalize(), bow = V(jit(0.05), jit(0.05), jit(0.05)); for (let i = 0; i <= n; i++) { const t = i / n, d = slerp(s, e, t).addScaledVector(bow, Math.sin(t * Math.PI)).normalize(); pts.push(d.multiplyScalar(r * (1.02 + bulge * Math.sin(Math.min(1, t * 1.5) * Math.PI / 2)))); } M.lock(pts, w, 0.011, { root: 0.6, tip: 9 }); } };
      /* Lose Strähne vor dem Ohr */
      const wisp = () => { for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const pts = []; for (let i = 0; i <= 7; i++) { const t = i / 7; pts.push(V(s * (r * (0.74 + 0.2 * Math.sin(t * 2.2)) + k * 0.008), r * (0.62 - t * (0.78 + k * 0.2)), r * (0.72 - 0.3 * t + k * 0.05) + Math.sin(t * 5) * 0.006)); } M.lock(pts, 0.011, 0.007, { tip: 2 }); } };

      switch (kind) {
        case 'buzz': {
          M.scalp(r * 1.024, skin, 0.24, 0.72);
          const down = (v) => V(v.x * 0.3, -0.35, v.y > 0.6 ? 0.8 : -0.4);
          for (const v of fib(1100)) { const q = above(v); if (q < 0.04 || rnd() > 0.5 + q) continue; M.lock(flow(v, down, 0.026, r, (s) => 1.022 + 0.022 * s, 2), 0.0055, 0.004, { sides: 3, tone: 1.05, root: 1 }); }
          break;
        }
        case 'locken': {
          M.scalp(r * 1.03, skin, 0.12, 0.55);
          for (const v of fib(250)) {
            const q = above(v); if (q < 0.03 || (v.y < 0 && q < 0.1)) continue;
            const len = 0.105 + rnd() * 0.06, ph = rnd() * 6.3, dir = rnd() < 0.5 ? 1 : -1, side = tangent(V(jit(1), jit(1), jit(1)), v), b = V().crossVectors(v, side), pts = [], n = 15, cs = [];
            for (let i = 0; i <= n; i++) {
              const t = i / n, a = ph + dir * t * 11.5, R = 0.0215 * Math.min(1, t * 4) * (1 - 0.25 * t);
              const c = v.clone().multiplyScalar(r * 1.0 + len * 0.72 * Math.sin(t * 1.9)).add(V(v.x * 0.02 * t, -0.085 * t * t, v.z * 0.02 * t)); cs.push(c);
              pts.push(c.clone().addScaledVector(side, Math.cos(a) * R).addScaledVector(b, Math.sin(a) * R));
            }
            M.lock(pts, 0.0125, 0.0125, { sides: 4, tip: 5, shine: 0.22, out: (i) => pts[i].clone().sub(cs[i]).addScaledVector(v, 0.012) });
          }
          out.top = r * 1.3; break;
        }
        case 'afro': {
          M.scalp(r * 1.03, skin, 0.12, 0.6);
          const fein = api.low ? 9 : 17; let afroShape = afroShapes[fein]; if (!afroShape) { /* einmal rechnen: runde Wolke aus vielen kleinen Büscheln, Gesicht und Ohren frei */
            const g = new T.IcosahedronGeometry(1, fein), a = g.attributes.position, S = afroShape = afroShapes[fein] = [];
            for (let i = 0; i < a.count; i++) {
              const v = V().fromBufferAttribute(a, i).normalize(); let best = -1, near = null; for (const c of cells) { const d = c.dot(v); if (d > best) { best = d; near = c; } }
              const e = Math.acos(Math.min(1, best)) / 0.09, m = clamp((above(v) + 0.16) / 0.95, 0, 1), k = Math.sqrt(m) * smooth(0, 0.16, m), bump = Math.max(0, 1 - e * e * 0.62), grain = Math.sin(v.x * 71) * Math.sin(v.y * 67) * Math.sin(v.z * 73);
              S.push({ v, k, R: 0.93 + k * (0.6 + 0.085 * bump + 0.03 * grain), n: v.clone().addScaledVector(v.clone().sub(near), 3).normalize(), c: 0.5 + 0.55 * bump + 0.14 * grain });
            }
            g.dispose();
          }
          const A = new Mesh3(col, rnd), off = V(0, r * 0.05, -r * 0.05);
          for (let i = 0; i < afroShape.length; i += 3) { if (afroShape[i].k + afroShape[i + 1].k + afroShape[i + 2].k < 0.02) continue; for (let j = 0; j < 3; j++) { const q = afroShape[i + j]; A.vert(q.v.clone().multiplyScalar(q.R * r).addScaledVector(off, q.k), q.n, A.col.clone().multiplyScalar(q.c * (0.95 + 0.25 * Math.max(0, q.v.y)))); } }
          put(A, head);
          for (const v of fib(520)) { if (above(v) < 0.75) continue; const R = r * 1.55, s = tangent(V(jit(1), jit(1), jit(1)), v), b = V().crossVectors(v, s), c = v.clone().multiplyScalar(R).add(off), pts = []; for (let i = 0; i <= 5; i++) { const a = i / 5 * 4.4; pts.push(c.clone().addScaledVector(s, Math.cos(a) * 0.013).addScaledVector(v, Math.sin(a) * 0.016).addScaledVector(b, i * 0.003)); } M.lock(pts, 0.005, 0.005, { sides: 3, tip: 6, shine: 0, tone: 0.8, out: () => v }); }
          out.top = r * 1.55; break;
        }
        case 'zopf': {
          M.scalp(r * 1.03, skin, 0.1, 0.62); const goal = V(0, 0.5, -0.87).normalize();
          pull(goal, rim(74, -Math.PI, Math.PI), 0.02, 0.05); pull(goal, fib(150).filter((v) => above(v) > 0.14 && v.dot(goal) < 0.9), 0.017, 0.062); wisp();
          const p = self.grp(head, [goal.x * r * 1.08, goal.y * r * 1.08, goal.z * r * 1.08]), H = new Mesh3(col, rnd); torus(p, 0.036, 0.015, [0, 0.004, -0.012], [0.5, 0, 0]);
          for (let k = 0; k < 34; k++) { const a = k * GOLD, q = Math.sqrt((k + 0.5) / 34), ox = Math.cos(a) * q, oz = Math.sin(a) * q, len = 0.4 + rnd() * 0.09, pts = [], wv = rnd() * 0.7; for (let i = 0; i <= 11; i++) { const t = i / 11, sp = 0.022 + 0.05 * Math.sin(Math.min(1, t * 1.35) * Math.PI * 0.86); pts.push(V(ox * sp + Math.sin(t * 6 + wv) * 0.014 * t, 0.045 * Math.sin(Math.min(1, t * 3.2) * Math.PI) - len * Math.pow(t, 1.25), -0.012 - 0.085 * Math.sin(Math.min(1, t * 2.2) * Math.PI / 2) + oz * sp + Math.cos(t * 6 + wv) * 0.01 * t)); } H.lock(pts, 0.017, 0.012, { tip: 3.2, tone: 0.8 + 0.25 * q, shine: 0.15, out: () => V(ox, 0.25, oz - 0.35).normalize() }); }
          put(H, p); out.sway.push(p); break;
        }
        case 'dutt': {
          M.scalp(r * 1.03, skin, 0.1, 0.62); const goal = V(0, 0.86, -0.51).normalize();
          pull(goal, rim(74, -Math.PI, Math.PI), 0.02, 0.05); pull(goal, fib(150).filter((v) => above(v) > 0.14 && v.dot(goal) < 0.9), 0.017, 0.062); wisp();
          const c = goal.clone().multiplyScalar(r * 1.38), B = new Mesh3(col, rnd), s = tangent(V(1, 0, 0), goal), b = V().crossVectors(goal, s), R = 0.092;
          const on = (th, ph, q) => c.clone().addScaledVector(goal, Math.cos(th) * q * 0.86).addScaledVector(s, Math.sin(th) * Math.cos(ph) * q).addScaledVector(b, Math.sin(th) * Math.sin(ph) * q);
          for (let k = 0; k < 19; k++) { const p0 = k / 19 * Math.PI * 2 + jit(0.2), pts = [], n = 13, hi = 0.25 + rnd() * 0.35; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(on(2.5 - (2.5 - hi) * t, p0 + t * 3.4, R * (1 + 0.05 * Math.sin(k * 5 + t * 3)))); } B.lock(pts, 0.023, 0.016, { tip: 7, root: 0.7, shine: 0.25, out: (i) => pts[i].clone().sub(c).normalize() }); }
          for (let k = 0; k < 5; k++) { const a = k * 1.26 + 0.4, pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push(on(1.0 + t * 0.55, a + t * 0.5, R * (1.08 + 0.3 * t))); } B.lock(pts, 0.006, 0.005, { sides: 3, tip: 2, out: (i) => pts[i].clone().sub(c).normalize() }); }
          put(B, head); const tie = torus(head, r * 0.29, 0.016, goal.clone().multiplyScalar(r * 1.1).toArray()); tie.quaternion.setFromUnitVectors(V(0, 0, 1), goal); out.top = r * 1.6; break;
        }
        case 'zoepfe': {
          M.scalp(r * 1.03, skin, 0.1, 0.62, true);
          for (const sd of [-1, 1]) {
            const goal = V(sd * 0.9, -0.16, -0.42).normalize(), st = [];
            for (let i = 0; i < 30; i++) { const a = 0.86 - i / 29 * 2.75; st.push(V(sd * 0.05, Math.cos(a) * 0.998, Math.sin(a) * 0.998).normalize()); }
            pull(goal, st.filter((v) => above(v) > 0), 0.024, 0.055); pull(goal, rim(20, sd * 0.25, sd * 1.12), 0.018, 0.045); pull(goal, rim(14, sd * 1.9, sd * 3.0), 0.02, 0.045); pull(goal, fib(130).filter((v) => above(v) > 0.12 && v.x * sd > 0.16 && v.dot(goal) < 0.93), 0.018, 0.062);
            const g = self.grp(head, [goal.x * r * 1.1, goal.y * r * 1.1, goal.z * r * 1.1]), Z = new Mesh3(col, rnd), len = 0.36, n = 30;
            for (let k = 0; k < 3; k++) for (const e of [-1, 1]) { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, a = t * 15 + k * Math.PI * 2 / 3, q = 1 - 0.4 * t; pts.push(V(Math.sin(a) * 0.027 * q + sd * 0.012 * t + e * 0.007 * q * Math.cos(a), -len * t, Math.sin(a * 2) * 0.014 * q)); } Z.lock(pts, 0.0165, 0.0155, { tip: 14, root: 0.8, shine: 0.1, out: (i) => V(pts[i].x * 3, 0.1, pts[i].z * 30 + 0.02).normalize() }); }
            for (let k = 0; k < 9; k++) { const a = k * GOLD, pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push(V(sd * 0.012 + Math.cos(a) * 0.02 * Math.sin(t * 2.4), -len - t * 0.085, Math.sin(a) * 0.02 * Math.sin(t * 2.4))); } Z.lock(pts, 0.01, 0.008, { sides: 4, tip: 2.4, out: () => V(Math.cos(a), 0.1, Math.sin(a)) }); }
            put(Z, g); torus(g, 0.02, 0.01, [sd * 0.012, -len, 0], [Math.PI / 2, 0, 0]); torus(g, 0.027, 0.011, [0, -0.002, 0], [Math.PI / 2, 0, 0]); out.sway.push(g);
          }
          break;
        }
        case 'iro': {
          M.scalp(r * 1.024, skin, 0.75, 0.62); const C = new Mesh3(col, rnd);
          for (const v of fib(1000)) { const q = above(v); if (q < 0.1 || Math.abs(v.x) < 0.2 || rnd() > 0.3 + q * 0.6) continue; M.lock(flow(v, () => V(0, -0.6, -0.8), 0.022, r, (s) => 1.022 + 0.018 * s, 2), 0.005, 0.004, { sides: 3, root: 1 }); }
          const N = 30; for (let i = 0; i < N; i++) for (let k = -2; k <= 2; k++) {
            const t = (i + (k & 1) * 0.5) / (N - 1), a = 0.8 - t * 2.75, base = V(k * 0.075, Math.cos(a), Math.sin(a)).normalize(), h = (0.075 + 0.135 * Math.sin(Math.pow(clamp(t, 0, 1), 0.7) * Math.PI)) * (1 - Math.abs(k) * 0.13) * (0.86 + rnd() * 0.28);
            const pts = [], back = V(0, Math.cos(a - 1.57), Math.sin(a - 1.57)); for (let j = 0; j <= 5; j++) { const s = j / 5; pts.push(base.clone().multiplyScalar(r * 1.0 + h * s).addScaledVector(back, h * 0.42 * s * s + jit(0.006) * s).add(V(-k * 0.007 * s, 0, 0))); }
            C.lock(pts, 0.02, 0.015, { tip: 2.1, root: 1, shine: 0.1, tone: 1.02, out: () => V(k * 0.6 + 0.001, 0.2, 0.5).normalize() });
          }
          put(C, head); out.top = r * 1.6; break;
        }
        default: { /* kurz: oben länger und zur Seite gelegt, Seiten kurz */
          M.scalp(r * 1.03, skin, 0.16, 0.6);
          const comb = (v) => { const top = smooth(0.3, 0.62, v.y), f = smooth(0.35, 0.75, v.z); return V(0.75 * top + v.x * 0.2 + f * 0.5, -(1 - top) * 1.1 + f * 0.25, top * (0.85 - f * 0.55) - (1 - top) * 0.35); };
          for (const v of fib(560)) {
            const q = above(v); if (q < 0.025) continue; const top = smooth(0.36, 0.66, v.y), front = top * smooth(0.3, 0.6, v.z);
            if (top < 0.5 && rnd() < 0.12) continue; if (top > 0.5 && rnd() < 0.45) continue;
            const hi = 0.03 + top * (0.13 + rnd() * 0.07) + front * 0.11, len = (0.05 + top * 0.105 + front * 0.035) * (0.85 + rnd() * 0.3);
            M.lock(flow(v, comb, len, r, (s) => 1.022 + hi * Math.sin(Math.min(1, s * 1.25) * Math.PI * 0.62), 6), 0.013 + top * 0.011, 0.007 + top * 0.007, { tip: 2.2, root: 0.7 });
          }
          out.top = r * 1.2;
        }
      }
      put(M, head); return out;
    }
  };
  return api;
})();
ThreeRenderer.prototype.hair = function (kind, head, hm, tieMat, r, F) { hm.dispose(); return HAARE.build(this, kind, head, F, tieMat, r); };
