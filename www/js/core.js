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
