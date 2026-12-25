/* KickMind – Grundbausteine: Hilfsfunktionen, Gerätespeicher, Töne, Vibration.
   Alle Skripte teilen sich den globalen Gültigkeitsbereich (klassische Skripte,
   Reihenfolge siehe kickmind.html). */
'use strict';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);
const DEG = Math.PI / 180;
const fmt = (n) => Math.round(n).toLocaleString(LANG === 'en' ? 'en-US' : 'de-DE');

function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
function luminance(hex) { const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
function pent(c, x, y, r) { c.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 72 * DEG - Math.PI / 2; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fill(); }

/* Gerätespeicher: jeder Zugriff kann scheitern (privates Fenster, gesperrter Speicher) */
const LS = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* egal */ } }
};

/* ================= Töne ================= */
const audio = {
  ctx: null, on: true,
  unlock() {
    if (!this.on) return;
    try {
      if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ctx = new AC(); }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { this.ctx = null; }
  },
  kick(q) {
    const c = this.ctx; if (!this.on || !c) return;
    try {
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(150 + 90 * q, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 + 0.2 * q, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.18);
    } catch (e) { /* Ton ist Beiwerk */ }
  },
  tone(f1, f2, d, vol) {
    const c = this.ctx; if (!this.on || !c) return;
    try {
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.02);
    } catch (e) { /* Ton ist Beiwerk */ }
  },
  /* Publikum: leises Rauschen als Dauerton, Jubel-Wellen und Klatschen im Takt */
  crowdNode: null, crowdLevel: 0,
  crowdStart(level) {
    this.crowdStop(); this.crowdLevel = level || 0;
    const c = this.ctx; if (!this.on || !c || !level) return;
    try {
      const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      let last = 0; for (let i = 0; i < n; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.04; d[i] = last * 6; }
      const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
      s.buffer = b; s.loop = true; fl.type = 'bandpass'; fl.frequency.value = 700; fl.Q.value = 0.6;
      g.gain.value = 0.0001; g.gain.exponentialRampToValueAtTime(0.05 * level, c.currentTime + 1.2);
      s.connect(fl); fl.connect(g); g.connect(c.destination); s.start();
      this.crowdNode = { s, g, fl };
    } catch (e) { this.crowdNode = null; }
  },
  crowdStop() {
    const n = this.crowdNode; this.crowdNode = null; if (!n) return;
    try { const t = this.ctx.currentTime; n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(Math.max(0.0001, n.g.gain.value), t); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); n.s.stop(t + 0.45); } catch (e) { /* schon gestoppt */ }
  },
  /* Welle: amount 0..1, z. B. bei „Perfekt“ klein, beim Sieg groß */
  crowdSwell(amount, dur) {
    const n = this.crowdNode, c = this.ctx; if (!n || !c) return;
    try {
      const t = c.currentTime, base = 0.05 * this.crowdLevel, top = base + 0.22 * amount * this.crowdLevel;
      n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(Math.max(0.0001, n.g.gain.value), t);
      n.g.gain.linearRampToValueAtTime(top, t + 0.15); n.g.gain.linearRampToValueAtTime(base, t + (dur || 1.2));
      n.fl.frequency.cancelScheduledValues(t); n.fl.frequency.setValueAtTime(700, t); n.fl.frequency.linearRampToValueAtTime(1100, t + 0.15); n.fl.frequency.linearRampToValueAtTime(700, t + (dur || 1.2));
    } catch (e) { /* Ton ist Beiwerk */ }
  },
  /* Fangesang: Klatschen im Rhythmus „lang, lang, kurz-kurz-kurz“ */
  clapChant() {
    const c = this.ctx; if (!this.on || !c || !this.crowdNode) return;
    [0, 0.5, 1.0, 1.25, 1.5].forEach((dt) => setTimeout(() => { if (this.crowdNode) this.thud(0.06 + 0.1 * this.crowdLevel, 1800); }, dt * 1000));
  },
  /* Torjubel: Rauschen wie eine Menge, die aufspringt, dazu ein kurzer Dreiklang */
  cheer(vol) {
    const c = this.ctx; if (!this.on || !c) return;
    vol = vol || 0.22;
    try {
      const t = c.currentTime, len = 1.3, n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      let last = 0; for (let i = 0; i < n; i++) { last = last * 0.9 + (Math.random() * 2 - 1) * 0.1; d[i] = last * 4; }
      const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
      fl.type = 'bandpass'; fl.frequency.setValueAtTime(800, t); fl.frequency.linearRampToValueAtTime(1300, t + 0.25); fl.Q.value = 0.5;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      s.buffer = b; s.connect(fl); fl.connect(g); g.connect(c.destination); s.start(t);
    } catch (e) { /* Ton ist Beiwerk */ }
    [[523, 0], [659, 0.09], [784, 0.18]].forEach(([f, dt]) => setTimeout(() => this.tone(f, f * 1.01, 0.22, 0.07), dt * 1000));
    this.crowdSwell(1, 2.2);
  },
  /* Parade: Klatschen des Handschuhs */
  save() { this.thud(0.4, 2200); this.kick(0.7); },
  /* Ball im eigenen Netz: dumpfer Netzton, absteigender Ton */
  conceded() { this.thud(0.32, 380); this.tone(300, 150, 0.4, 0.09); },
  /* kurzer Rauschstoß: Latte, Pfosten, Netz */
  thud(vol, f) {
    const c = this.ctx; if (!this.on || !c) return;
    try {
      const t = c.currentTime, n = Math.floor(c.sampleRate * 0.12), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
      fl.type = 'bandpass'; fl.frequency.value = f || 900; g.gain.value = vol || 0.3;
      s.buffer = b; s.connect(fl); fl.connect(g); g.connect(c.destination); s.start(t);
    } catch (e) { /* Ton ist Beiwerk */ }
  }
};
/* Sprache: Texte stehen auf Deutsch im Code, _t() sucht die englische Fassung (i18n.js) */
let LANG = 'de';
const EN = {};
function _t(s, v) { let r = (LANG === 'en' && EN[s]) || s; if (v) r = r.replace(/\{(\w+)\}/g, (m, k) => (v[k] == null ? m : v[k])); return r; }

/* Kulissen-Einfluss auf die Mini-Spiele: Regen macht Ziele kleiner, Wind lässt Bälle treiben */
const VENUE_MOD = { tap: 1, wind: 0 };
/* Vibration: Android über navigator.vibrate. Safari und damit die iPhone-App kennen das nicht,
   dort übernimmt cordova-plugin-taptic-engine. Aus der Länge wird die Stärke:
   Muster = Erfolg, ab 120 ms = Fehler, sonst ein kurzer Stoß. */
function buzz(ms) {
  try {
    const T = window.TapticEngine;
    if (T && window.cordova && window.cordova.platformId === 'ios') {
      const no = () => { /* Gerät ohne Taptic Engine */ };
      if (Array.isArray(ms)) T.notification({ type: ms[0] >= 80 ? 'error' : 'success' }, no, no);
      else if (ms >= 120) T.notification({ type: 'error' }, no, no);
      else T.impact({ style: ms < 30 ? 'light' : 'medium' }, no, no);
      return;
    }
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch (e) { /* nicht überall verfügbar */ }
}
