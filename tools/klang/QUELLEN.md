# Quellen der Aufnahmen

Alle fremden Aufnahmen stehen unter CC0 1.0 (frei nutzbar, auch gewerblich, ohne Namensnennung).
Lizenz auf der Seite des Anbieters geprüft am 27.12.2026.

| Datei | Quelle |
| --- | --- |
| `bolzplatz.mp3` | bigsoundbank.com, „School Playground, Football“ (s1072) |
| `sportplatz.mp3` | freesound.org/s/868982, Vogyik |
| `stadion.mp3`, `tor.mp3` | freesound.org/s/675063, craigsmith |
| `ohh.mp3` | freesound.org/s/494362, Sandermotions |
| `tor_klein.mp3` | freesound.org/s/264377, HowardV |
| `applaus.mp3` | freesound.org/s/432333, jentlemen |
| `klatschen.mp3` | freesound.org/s/462362, Breviceps |
| `klavier.mp3` | opengameart.org, „Happy Clappy Loop“, OwlishMedia |
| `sieg.mp3` | opengameart.org, „Children's March Theme“, CleytonKauffman (Anfang) |

Selbst berechnet: `kick`, `touch`, `net`, `glove`, `post`, `whistle`, `regen`, `niederlage`.

Kurze Klänge sind WAV, weil MP3 vorn eine kleine Pause anhängt und der Schuss sonst zu spät käme.
Die Schleifen `bolzplatz`, `sportplatz`, `stadion` und `regen` enthalten am Ende noch einmal ihre ersten
0,2 Sekunden, damit `klang.js` sie ohne Knacken wiederholen kann.
Nach einer Änderung: `python3 tools/pack-klang.py`.
