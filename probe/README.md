# Probe: durchgehendes Spiel am Stück

`spiel.js` ist ein freies Spiel, vier gegen vier plus Torwart, mit zwei Halbzeiten zu je 90 Sekunden.
Es ist **nicht Teil der App**: `www/index.html` lädt die Datei nicht, sie läuft nur auf der Testseite.

- Lädt nach `app.js`, nutzt `Buehne` und `Kicker` aus `www/js/buehne.js` und den Klang der App.
- Start: `SPIEL.open({ st: 2, stufe: 1, onEnd })`. `st` ist die Kulisse (0 bis 4), `stufe` 0 bis 2 für Leicht, Mittel, Schwer.
- Tests ohne Bild: `SPIEL.open({ still: true })`, dann `SPIEL.step(1 / 30)` in einer Schleife. Steuern über `SPIEL.pad.x`, `SPIEL.pad.y`, `SPIEL.pad.run`, `tasteA()`, `losA()`, `tasteB()`, `trickAn()`, `trickLos()`.
- Schwierigkeit steht oben in `STUFEN`, das eigene Team in `UNS`.
- Tastatur zum Ausprobieren am PC: Pfeile oder WASD, Leertaste (Schuss, Grätsche), X (Pass, Flanke, Wechsel), C (Trick), Umschalt (Sprint), Escape (Pause).
