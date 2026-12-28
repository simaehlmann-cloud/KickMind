# KickMind veröffentlichen

Stand: Version 1.0.0, Build 10000. Der Weg folgt SneakPlay. Zertifikat,
API-Schlüssel, Verträge und Entwicklerkonten hast du schon.

Die ausführlichen Schritte für die Testversionen stehen in
[`TESTFLIGHT.md`](TESTFLIGHT.md). Hier die ganze Reihenfolge bis in die
Stores.

## 1. Repo und GitHub Pages

1. Neues Repo **`KickMind`** unter `simaehlmann-cloud` anlegen, den Inhalt
   dieser ZIP hochladen (Branch `main`). `node_modules/`,
   `smoketest-shots/` und `prototype/` nicht mit hochladen (stehen in der
   `.gitignore`).
2. Die Seiten für Support und Datenschutz liegen im Repo
   **`simaehlmann-cloud.github.io`**, Ordner `rechtliches/kickmind/`. So bleiben sie
   erreichbar, wenn dieses Repo privat ist. Quelle ist `docs/`: nach einer
   Änderung `python3 tools/make-legal.py ../simaehlmann-cloud.github.io`
   ausführen und dort hochladen. **Pages in diesem Repo nicht
   einschalten**, sonst verdeckt es die ausgelagerten Seiten.
3. Nach 1–2 Minuten prüfen:
   - `https://simaehlmann-cloud.github.io/rechtliches/kickmind/` (Support-URL)
   - `https://simaehlmann-cloud.github.io/rechtliches/kickmind/datenschutz.html`
   - `https://simaehlmann-cloud.github.io/rechtliches/kickmind/impressum.html`

Der erste Push startet beide Workflows. Android liefert sofort ein
Debug-APK; iOS prüft und baut, lädt aber noch nichts hoch.

## 2. iOS: App, Profil, Secrets, TestFlight

[`TESTFLIGHT.md`](TESTFLIGHT.md), Teil A, Schritte 0 bis 7.

## 3. In-App-Kauf „Vollversion“ in beiden Stores

| | App Store Connect | Play Console |
|---|---|---|
| Wo | KickMind → Monetarisierung → In-App-Käufe → + | Monetarisieren → Produkte → Einmalkäufe |
| Typ | Nicht-Verbrauchsartikel | Einmalkauf |
| Produkt-ID | `de.kickmind.app.vollversion` | `de.kickmind.app.vollversion` |
| Preis | 0,99 € | 0,99 € |
| Wann | sofort nach Anlegen der App | erst nach dem ersten AAB-Upload (interner Test) |
| Fertig, wenn | Status „Bereit zur Einreichung“ | Status „Aktiv“ |

Namen, Beschreibungen und Prüfungs-Screenshot stehen in `STORE-TEXTE.md`.
**Wichtig bei Apple:** Den Kauf beim **ersten** Einreichen der App-Version
mit auswählen (Versionsseite → „In-App-Käufe und Abonnements“). Sonst wird
er nicht mitgeprüft und bleibt in der Live-App unsichtbar.

Die Produkt-ID steht fest in `www/js/iap.js`. Wenn du sie in einer Konsole
anders schreibst, findet die App den Kauf nicht.

## 4. Android: Keystore, Secrets, interner Test

[`TESTFLIGHT.md`](TESTFLIGHT.md), Teil B. Bei neuen Privatkonten verlangt die
Play Console vor der Produktion einen **geschlossenen Test mit mindestens 12
Testern über 14 Tage**. Früh starten (Familie, Freunde, Verein).

## 5. Play Console: App-Inhalte

Werte in `STORE-TEXTE.md`:

- Datenschutz-URL, App-Zugriff „keine Einschränkungen“
- Werbung „nein“, Werbe-ID „nein“
- Datensicherheit „keine Daten erhoben oder geteilt“
- Einstufung (IARC): alle Fragen „Nein“ → USK 0 / PEGI 3
- Behörden-, Finanz-, Gesundheits-Apps „nein“

## 6. Zielgruppe (deine Entscheidung)

KickMind spricht auch Kinder an. Zwei Wege:

| | Zielgruppe nur 13+ | Zielgruppe mit unter 13 (z. B. 9–12 und 13+) |
|---|---|---|
| Ehrlich? | nur, wenn die App sich nicht an Kinder richtet | ja |
| Folge | schnellere Prüfung | Familien-Richtlinien gelten, Prüfung dauert länger |
| Passt KickMind? | Google kann nachfragen, wenn Grafik und Texte kindlich wirken | ja: keine Werbung, keine Daten, kein Chat, Kauf nur mit Elternfrage |

Meine Empfehlung: **mit unter 13**, weil das zur App passt und spätere
Nachfragen vermeidet. Bei Apple bleibt es bei 4+ **ohne** Kids-Kategorie
(Begründung in `STORE-TEXTE.md`).

## 7. Store-Einträge

- **Texte:** `STORE-TEXTE.md` (DE und EN, Längen von `validate.js` geprüft)
- **App Store:** `store-assets/screens/phone63-*` (iPhone 6,3″, Pflicht),
  `phone69-*` (iPhone 6,9″) und `ipad13-*` (iPad 13″, Pflicht), je Sprache
  8 Bilder. Dazu die Vorschauvideos (freiwillig, siehe
  `tools/video/README.md`)
- **Play Store:** Symbol `store-assets/icon-512.png`, Vorstellungsgrafik
  `store-assets/feature-graphic.png`, Bilder `store-assets/screens/play-*`

Die Bilder entstehen mit `node tools/screenshots.js` neu, wenn sich die
App sichtbar ändert.

## 8. Vor dem Einreichen testen

Testliste in [`TESTFLIGHT.md`](TESTFLIGHT.md), Teil C. Am wichtigsten: Kauf,
Wiederherstellen, Elternbereich, App-Wechsel, Zurück-Taste, Englisch.

## 9. Einreichen

- **App Store Connect:** Version 1.0.0 → Build wählen → Texte und Bilder →
  In-App-Kauf „Vollversion“ auswählen → App-Datenschutz „Daten werden nicht
  erfasst“ → Altersfreigabe 4+ → Prüfungsanmerkungen aus `STORE-TEXTE.md`
  → „Zur Prüfung einreichen“.
- **Play Console:** nach dem geschlossenen Test → Produktion → neues Release
  mit demselben AAB → Länder wählen → zur Prüfung senden.

## Was ich angenommen habe (bitte prüfen)

- **Impressum:** dieselben Angaben wie bei SneakPlay (Wisdompeak Apps,
  Simon Mählmann, Weyhe, USt-IdNr.). Ändern in `tools/make-legal.py`, dann
  `python3 tools/make-legal.py`.
- **Kennung** `de.kickmind.app`: nach der ersten Veröffentlichung nicht mehr
  änderbar. Wenn du eine andere willst, jetzt in `config.xml`,
  `www/js/iap.js` und den Workflows ändern (`validate.js` prüft, dass alles
  zusammenpasst).
- **Pages-Adresse** `simaehlmann-cloud.github.io/rechtliches/kickmind/`.
- **Name im Store:** „KickMind: Fußball mit Köpfchen“ (Englisch „KickMind: Football Brain Game“), auf dem Handy unter dem Symbol nur „KickMind“. Vorher kurz prüfen,
  ob „KickMind“ als Marke oder App-Name schon belegt ist.

## Nächste Builds

Vor jedem Upload die Version anheben (siehe README, „Neue Version“). Jede
iOS-Build-Nummer und jeder Android-versionCode ist dauerhaft belegt.
