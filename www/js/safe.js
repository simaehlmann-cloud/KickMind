/* KickMind – Sicherung des Spielstands außerhalb der WebView (nur in der App)
   localStorage gehört der WebView. Wird auf dem Gerät der Speicher knapp, darf
   das System ihn leeren. Deshalb liegt eine Kopie aller Spieler im
   App-Speicher (cordova-plugin-nativestorage: UserDefaults auf iOS,
   SharedPreferences auf Android). Sie verlässt die App nicht.
   Ist localStorage beim Start leer und die Kopie da, wird sie zurückgeholt. */
'use strict';

const SAFE_KEY = 'kickmind_sicherung';
const safe = {
  on: false, timer: 0, last: '',
  /* Alle Schlüssel des Spiels als ein Paket */
  pack() {
    const keys = {};
    for (const k of [SAVE_KEY, PROF_KEY, ...PROF.ids.map(profKey)]) { const v = LS.get(k); if (v != null) keys[k] = v; }
    return JSON.stringify({ app: 'kickmind', v: 1, keys });
  },
  /* Paket prüfen: nur eigene Schlüssel, der aktive Spielstand muss lesbar sein */
  unpack(txt) {
    try {
      const o = JSON.parse(txt), out = {};
      if (!o || o.app !== 'kickmind' || !o.keys || typeof o.keys !== 'object') return null;
      for (const k of Object.keys(o.keys)) if ((k === SAVE_KEY || k === PROF_KEY || /^kickmind\.p\.p\d{1,4}$/.test(k)) && typeof o.keys[k] === 'string') out[k] = o.keys[k];
      const s = JSON.parse(out[SAVE_KEY] || 'null');
      return s && typeof s === 'object' ? out : null;
    } catch (e) { return null; }
  },
  write() {
    if (!this.on) return;
    const txt = this.pack();
    if (txt === this.last || !this.unpack(txt)) return; // unverändert, oder localStorage liefert gerade nichts
    window.NativeStorage.putString(SAFE_KEY, txt, () => { this.last = txt; }, () => { /* nächster Versuch beim nächsten Speichern */ });
  },
  /* Nach jedem Speichern: kurz sammeln, dann schreiben */
  touch() { if (!this.on) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.write(), 800); },
  flush() { if (!this.on) return; clearTimeout(this.timer); this.write(); },
  start() {
    if (!window.cordova || !window.NativeStorage) return;
    const go = () => { this.on = true; this.write(); };
    if (HAD_SAVE) { go(); return; }
    /* Leerer oder unlesbarer Speicher: erste Installation, vom System geleert oder beschädigt */
    window.NativeStorage.getString(SAFE_KEY, (txt) => {
      const keys = this.unpack(txt);
      if (!keys) { go(); return; }
      if (Object.keys(keys).every((k) => LS.set(k, keys[k]))) location.reload();
      /* Zurückholen misslungen: nicht einschalten, sonst überschreibt der leere Stand die gute Kopie */
    }, (e) => { if (e && e.code === 2) go(); /* 2 = noch nie gesichert */ });
  }
};
document.addEventListener('deviceready', () => safe.start(), false);
document.addEventListener('pause', () => safe.flush(), false);
document.addEventListener('visibilitychange', () => { if (document.hidden) safe.flush(); });
