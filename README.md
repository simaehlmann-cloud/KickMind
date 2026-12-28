# KickMind

**Fußball mit Köpfchen.** Ein Fußball-Kopfspiel: 23 kurze Mini-Spiele (darunter Eins gegen Eins gegen den Computer, Torwart-Reflex, Abseitsfalle und Freistoß) für
Reaktion, Auge-Hand, Timing, Gedächtnis, Konzentration und Denken lassen
deinen Spieler jonglieren. Jeder Treffer ist ein Ballkontakt. Dazu ein
tägliches Kopftraining (6 Übungen, Schwierigkeit je Fähigkeit) mit
Kopf-Profil, Verlauf, Wochenrückblick und Serie. Beim ersten Start gestaltet man den Spieler mit Live-Vorschau; bis zu 6
Spieler pro Gerät (Wechsel in den Einstellungen), die Vollversion gilt für alle. Karriere vom Bolzplatz bis in die Final-Arena,
Kabine mit Schuhen, Bällen, Trikots und Jubeln, Trophäenschrank und
Tages-Challenge.

Reine App (Cordova) für iPhone, iPad und Android, Deutsch und Englisch.
Offline, ohne Server, ohne Konto, ohne Werbung, ohne Tracking. Aufbau und
Workflows folgen SneakPlay.

Version 1.0.0 · versionCode 10000 · iOS-Build 10000 · Kennung `de.kickmind.app`

## Gratis und Vollversion

| Gratis (dauerhaft) | Vollversion (0,99 €, einmalig) |
|---|---|
| Bolzplatz und Waldrand: 16 Spieltage, 2 Highlights | Stadion, Nationalstadion, Final-Arena: 24 Spieltage, 3 Highlights |
| Probespiel im Stadion: 5 Szenen | |
| Freies Jonglieren dort | Tages-Challenge (40 Münzen am Tag) |
| Kopftraining und Kopf-Profil, Kabine, Trophäenschrank, Sicherungs-Code | Freies Jonglieren in allen Kulissen |

Einmaliger In-App-Kauf, Produkt-ID `de.kickmind.app.vollversion`
(`www/js/iap.js`, Plugin cordova-plugin-purchase wie bei SneakPlay). Vor
jedem Kauf steht eine Rechenaufgabe für Eltern. Im Elternbereich lassen sich
alle Kaufknöpfe ausblenden. Münzen gibt es nur durchs Spielen.

Im Browser gibt es keinen Kauf. Dort schaltet **Einstellungen → Vollversion
zum Testen** alles frei (nur im Browser sichtbar).

## Ordner

| Ordner/Datei | Inhalt |
|---|---|
| `www/` | **Die App.** `index.html`, `css/`, `js/`, `vendor/three.min.js`, `fonts/`, Rechtstexte (DE/EN) |
| `www/js/models.js` | 3D-Modelle aus Blender (Figur, Kopf, Tor, Bäume, Bank, Hütchen, Eckfahne) als eingebettete GLB-Daten, dazu die Silhouetten-Umrisse. Geladen mit `vendor/gltf-loader.min.js` (GLTFLoader aus three.js r149, MIT). Quelle: `KickMind_Modelle.blend` |
| `www/js/` | `three`-Figur und Stadion (`stage.js`), Frisuren (`haare.js`), Match, Highlights und Übungsmatch in 3D (`buehne.js` Bühne und Figuren, `zuschauer.js` Zuschauer, `match.js` Szenen und Regeln, `orte.js` Käfig und Halle, `spiel.js` freies Spiel am Stück), Liga und Duell (`liga.js`), Wochenziele und Pokal (`saison.js`), Mini-Spiele (`minigames.js`), Highlights, Kabine (`shop.js`), Klang (`klang.js` Mischung, `aufnahmen.js` gepackte Aufnahmen aus `tools/klang`), Kauf (`iap.js`), Sicherung des Spielstands außerhalb der WebView (`safe.js`), Tages-Challenge, Trophäen, Kopftraining und Kopf-Profil (`extras.js`), Übersetzung (`i18n.js`), Ablauf (`app.js`) |
| `config.xml` | Cordova: Kennung, Version, Plugins, Icons, iOS-/Android-Einstellungen |
| `hooks/ios-orientation.js` | iPhone nur hochkant, iPad alle Ausrichtungen |
| `res/` | App-Symbole und Startbild (erzeugt von `make-icons.py`) |
| `docs/` | Quelle der Seiten für Support, Datenschutz, Impressum (DE/EN), online im Repo `simaehlmann-cloud.github.io`, Ordner `rechtliches/kickmind/` |
| `store-assets/` | Store-Bilder, Vorstellungsgrafik, Prüfungs-Screenshot |
| `STORE-TEXTE.md` | Alle Texte und Angaben für App Store und Play Console |
| `.github/workflows/` | `android.yml` und `ios.yml`: Prüfen, Bauen, Hochladen |
| `tools/` | Rechtstexte, Store-Bilder und Browser-Prototyp erzeugen |
| `validate.js`, `smoketest.js` | Prüfskripte (siehe unten) |
| `prototype/` | Browser-Fassung für die Vorschau (wird erzeugt, nicht bearbeiten) |

Die Reihenfolge der Skripte in `index.html` ist fest: three, gltf-loader, models, core, i18n,
data, state, stage, minigames, highlights, shop, iap, extras, app, zuletzt
`cordova.js`. `validate.js` prüft das.

## Im Browser ausprobieren

```bash
python3 -m http.server 8765
```

Dann `http://localhost:8765/www/index.html` öffnen. Ein Handy-Format im
Entwicklermodus des Browsers (z. B. 390 × 844) zeigt die App wie auf dem
Telefon.

## Prüfen

```bash
npm install                 # einmalig: Playwright
node validate.js            # statische Prüfungen (über 1 600)
python3 -m http.server 8765 &
node smoketest.js           # klickt die App im Browser durch
```

- **validate.js** prüft unter anderem: Dateien und Skriptreihenfolge,
  Syntax, keine Browser-Funktionen, die iOS 15 nicht kennt (`color-mix`,
  Regex-Lookbehind), Versionen in `config.xml` und `app.js`, Produkt-ID,
  Workflows, Rechtstexte DE/EN, Store-Texte und deren Längen, Spieldaten
  (alle Spieltage, Sterne-Schwellen, Preise), Sicherungs-Code gegen
  manipulierte Eingaben, vollständige Übersetzung.
- **smoketest.js** spielt im echten Browser: Anleitung, Sieg und
  Niederlage, Pause, jedes Mini-Spiel und jedes Highlight, Kopftraining mit Profil und Serie, Zwei-Hand-Modus, Spieler gestalten, mehrere Spieler, Tages-Challenge,
  Trophäen, Kabine, Zahlschranke und Elternfrage (als App simuliert),
  Zurück-Taste, Sicherungs-Code, Rechtstexte, Englisch, Bildschirmbreiten
  320/360/768. Bilder landen in `smoketest-shots/`.

Die Workflows führen beide Prüfungen vor jedem Build aus.

## Erzeugte Dateien

| Befehl | Erzeugt |
|---|---|
| `python3 make-icons.py` | `res/`, `docs/icon-192.png`, `store-assets/icon-512.png` |
| `python3 tools/make-legal.py` | Datenschutz, Impressum, Lizenzen in `www/` und `docs/` |
| `node tools/screenshots.js` | Store-Bilder in `store-assets/` (Server auf 8765 muss laufen) |
| `python3 tools/make-prototype.py` | `prototype/` für die Browser-Vorschau |

## Veröffentlichen

- [`VEROEFFENTLICHEN.md`](VEROEFFENTLICHEN.md): der ganze Weg in beide Stores,
  inklusive In-App-Kauf.
- [`TESTFLIGHT.md`](TESTFLIGHT.md): iOS-Build nach TestFlight und interner
  Test bei Google Play, mit Fehlerhilfe und Testliste.

## Neue Version

`version`, `android-versionCode` und `ios-CFBundleVersion` in der
`config.xml` sowie `APP_VERSION` in `www/js/app.js` anheben. `validate.js`
meldet Abweichungen.
