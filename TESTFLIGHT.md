# KickMind testen: TestFlight (iOS) und interner Test (Android)

Stand: Version 1.0.0, Build 10000, Kennung `de.kickmind.app`, für iPhone
(nur hochkant), iPad (alle Ausrichtungen) und Android-Handys. Der Weg folgt
SneakPlay. Zertifikat, API-Schlüssel und Verträge hast du dort schon, neu sind
nur die Teile, die an der Kennung `de.kickmind.app` hängen.

| Schon vorhanden (SneakPlay/MatheSnack) | Neu für KickMind |
|---|---|
| Apple-Developer-Konto, Team-ID | App-ID `de.kickmind.app` |
| Apple-Distribution-Zertifikat (.p12) samt Passwort | App in App Store Connect |
| App-Store-Connect-API-Schlüssel (.p8, Key-ID, Issuer-ID) | App-Store-Profil für diese App-ID |
| Vertrag „Kostenpflichtige Apps“ | In-App-Kauf `de.kickmind.app.vollversion` |
| Play-Console-Entwicklerkonto | App in der Play Console, **eigener** Keystore |

Reihenfolge einhalten: Der Upload klappt nur, wenn die App in App Store Connect
schon existiert, und das Profil lässt sich erst anlegen, wenn es die App-ID gibt.

Voraussetzung: Das Repo `KickMind` liegt auf GitHub (VEROEFFENTLICHEN.md,
Schritt 1).

---

# Teil A – iOS nach TestFlight

## Schritt 0 – Die Dateien von SneakPlay bereitlegen

GitHub zeigt gespeicherte Secrets nie wieder an. Du brauchst deshalb die
**Originaldateien**:

| Datei | Wofür |
|---|---|
| `*.p12` und das Passwort | Signieren |
| `AuthKey_XXXXXXXXXX.p8` | Hochladen |
| Key-ID (10 Zeichen) und Issuer-ID (UUID) | Hochladen |

Suchen (PowerShell):

```powershell
Get-ChildItem $HOME -Recurse -Include *.p12,AuthKey_*.p8 -ErrorAction SilentlyContinue | Select FullName
```

Key-ID und Issuer-ID stehen in App Store Connect → **Benutzer und Zugriff →
Integrationen → App Store Connect API**. Fehlt die .p12 oder die .p8: In
SneakPlays `TESTFLIGHT.md`, Anhang A und B, steht, wie du sie neu erzeugst.

## Schritt 1 – App-ID anlegen

developer.apple.com → **Certificates, Identifiers & Profiles → Identifiers → +**

1. **App IDs** → **App** → Continue
2. Description `KickMind`, Bundle ID **Explicit** `de.kickmind.app`
3. Capabilities: nichts zusätzlich anhaken. „In-App Purchase“ ist bei jeder
   App-ID automatisch aktiv.
4. Continue → Register

## Schritt 2 – App in App Store Connect anlegen

appstoreconnect.apple.com → **Apps → + → Neue App**

| Feld | Wert |
|---|---|
| Plattform | iOS |
| Name | `KickMind: Fußball mit Köpfchen` (Englisch: `KickMind: Football Brain Game`) |
| Primärsprache | Deutsch |
| Bundle-ID | `de.kickmind.app` |
| SKU | `kickmind-ios` |
| Benutzerzugriff | Vollzugriff |

Danach unter **App-Informationen**:

- Kategorie **Spiele**, Unterkategorien **Sport** und **Familie**. **Nicht**
  die Kids-Kategorie (Begründung in `STORE-TEXTE.md`).
- **Englisch (USA)** und **Englisch (UK)** als Sprachen hinzufügen.
- Datenschutz-URL: `https://simaehlmann-cloud.github.io/rechtliches/kickmind/datenschutz.html`

**App-Datenschutz:** „Daten werden nicht erfasst“. **Altersfreigabe:** überall
„Nein/Keine“ → 4+.

Für TestFlight reicht das. Texte und Screenshots brauchst du erst beim
Einreichen.

## Schritt 3 – App-Store-Profil erstellen

developer.apple.com → **Profiles → +**

1. **Distribution → App Store Connect** → Continue
2. App ID `de.kickmind.app` → Continue
3. Das Distribution-Zertifikat wählen, **zu dem deine .p12 gehört** (dasselbe
   wie bei SneakPlay).
4. Name `KickMind App Store` → Generate → **Download**

In base64 umwandeln (PowerShell im Ordner Downloads):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\KickMind_App_Store.mobileprovision")) | Set-Clipboard
```

## Schritt 4 – Secrets im Repo anlegen

GitHub → Repo **KickMind** → **Settings → Secrets and variables → Actions →
New repository secret**. Jeden Wert einzeln, mit genau diesem Namen:

| Name | Inhalt |
|---|---|
| `IOS_PROVISIONING_PROFILE` | Profil aus Schritt 3 (base64), **neu** |
| `IOS_CERTIFICATE_P12_BASE64` | Zertifikat (base64), wie bei SneakPlay |
| `IOS_CERTIFICATE_PASSWORD` | Passwort der .p12 |
| `ASC_KEY_ID` | Key-ID |
| `ASC_ISSUER_ID` | Issuer-ID |
| `ASC_KEY_P8` | **gesamter** Text der .p8, inklusive der Zeilen `-----BEGIN PRIVATE KEY-----` und `-----END PRIVATE KEY-----` |

Zertifikat in base64 (PowerShell im Ordner der .p12, Dateinamen anpassen):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\distribution.p12")) | Set-Clipboard
```

Optional: `IOS_TEAM_ID` (sonst aus dem Profil gelesen) und
`IOS_SIGNING_IDENTITY` (sonst `Apple Distribution`). Kein Leerzeichen vor
oder nach dem Wert; jeden Eintrag als **Repository secret** anlegen.

## Schritt 5 – In-App-Kauf anlegen

App Store Connect → KickMind → **Monetarisierung → In-App-Käufe → +**

| Feld | Wert |
|---|---|
| Typ | **Nicht-Verbrauchsartikel** |
| Referenzname | `Vollversion` |
| Produkt-ID | **`de.kickmind.app.vollversion`** (exakt so, steht fest in der App) |
| Preis | 0,99 € (Preisplan → Deutschland → 0,99 €, andere Länder automatisch) |
| Familienfreigabe | **an** (lässt sich später nicht mehr ausschalten) |
| Lokalisierung Deutsch | `Vollversion`, Beschreibung `Alle Kulissen und die Tages-Challenge` |
| Lokalisierung Englisch (USA, UK) | `Full version`, `All venues and the Daily Challenge` |
| Prüfungsinformationen | Screenshot `store-assets/review-paywall-en.png`, Notiz: Prüfungsanmerkungen aus `STORE-TEXTE.md` |

Ziel ist der Status **„Bereit zur Einreichung“**. Steht dort „Fehlende
Metadaten“, zeigt die App beim Kaufknopf dauerhaft „Preis wird geladen …“.
Unter **Geschäftliches → Vereinbarungen** muss der Vertrag „Kostenpflichtige
Apps“ **aktiv** sein (gilt fürs ganze Konto, bei SneakPlay schon erledigt).

## Schritt 6 – Build starten

GitHub → Repo KickMind → **Actions → Build KickMind (iOS) → Run workflow**
(Branch `main`) → **Run workflow**.

Nur der **manuelle** Start lädt hoch. Ein normaler Push baut und prüft nur und
verbraucht keine Build-Nummer. Der Lauf dauert etwa 15–25 Minuten. Im
Protokoll siehst du:

- **„Erzeugtes Projekt bestätigen“**: Bundle-ID `de.kickmind.app`, Version
  1.0.0, Build-Nummer, „iPhone und iPad“, Plugins (statusbar, purchase),
  StoreKit eingebunden, Privacy-Manifest vorhanden
- **„Signierschlüssel einrichten“**: „Profil gilt für: …de.kickmind.app“
- **„In App Store Connect hochladen“**: „Hochgeladen.“

Nach 5–30 Minuten Verarbeitung erscheint der Build unter **TestFlight**.

## Schritt 7 – Installieren

1. App Store Connect → KickMind → **TestFlight → Interne Tests → +** → Gruppe
   `Ich` → dich als Tester → Build zuweisen.
2. Die Frage nach der Exportverschlüsselung erscheint nicht, sie ist in der
   App beantwortet.
3. Auf iPhone (und gern iPad) die App **TestFlight** laden → KickMind →
   **Installieren**.

---

# Teil B – Android: interner Test

## Schritt 1 – Eigenen Keystore erzeugen

Nie den von SneakPlay oder MatheSnack verwenden: Schlüssel und Kennung sind
dauerhaft verknüpft.

```bash
keytool -genkeypair -v -storetype PKCS12 -keystore kickmind.keystore \
  -alias kickmind -keyalg RSA -keysize 2048 -validity 10000
```

Keystore und Passwort sicher aufbewahren (Passwort-Manager und Backup). Geht
er verloren, kannst du keine Updates mehr hochladen.

In base64 (PowerShell im Ordner des Keystores):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\kickmind.keystore")) | Set-Clipboard
```

## Schritt 2 – Secrets im Repo

| Name | Inhalt |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Keystore (base64) |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore-Passwort |
| `ANDROID_KEY_ALIAS` | `kickmind` |
| `ANDROID_KEY_PASSWORD` | Schlüssel-Passwort (bei PKCS12 meist dasselbe) |

## Schritt 3 – Bauen

Jeder Push auf `main` (oder **Actions → Build KickMind (Android) → Run
workflow**) baut. Ohne Secrets gibt es nur `KickMind-debug-apk`, mit Secrets
zusätzlich `KickMind-release-apk` und **`KickMind-release-aab`** (für die
Play Console). Die Dateien liegen im Lauf unten unter **Artifacts**.

Schnell aufs eigene Handy: das Debug-APK herunterladen, entpacken, auf dem
Handy öffnen und „Installation aus unbekannten Quellen“ erlauben. Kaufen geht
damit nicht (dafür braucht es den Play-Store-Weg unten).

## Schritt 4 – Interner Test in der Play Console

1. Play Console → **App erstellen**: Name `KickMind: Fußball mit Köpfchen`,
   Standardsprache Deutsch, **Spiel**, **kostenlos**.
2. **Testen → Interner Test → Neuen Release erstellen** → AAB hochladen →
   Tester-Liste mit deiner Google-Adresse → Link öffnen → Teilnehmen →
   im Play Store installieren.
3. Erst jetzt lässt sich der **In-App-Kauf** anlegen: Monetarisieren →
   Produkte → **Einmalkäufe** → Produkt `de.kickmind.app.vollversion`,
   Preis 0,99 €, Namen und Beschreibung aus `STORE-TEXTE.md`, **aktivieren**.
4. **Einstellungen → Lizenztests** → deine Google-Adresse eintragen. Dann
   kostet der Testkauf nichts.

---

# Teil C – Testliste (auf echten Geräten)

Was der Browser-Test nicht prüfen kann:

1. **Erster Start:** Anleitung mit 5 Schritten, dann Spieltag 1. Figur,
   Stadion und Ball laufen flüssig (kein Ruckeln über längere Zeit).
2. **Kauf:** Zahnrad → „Vollversion ansehen“ → Rechenfrage → Kaufen.
   TestFlight und Lizenztester zahlen nichts. Danach sind Stadion,
   Nationalstadion, Final-Arena und die Tages-Challenge offen.
3. **Wiederherstellen:** App löschen, neu installieren → „Kauf
   wiederherstellen“ (auf Android oft schon automatisch beim Start).
4. **Elternbereich:** Kaufknöpfe ausblenden → keine Kaufknöpfe mehr
   sichtbar, gesperrte Kulissen zeigen nur noch einen Hinweis.
5. **App-Wechsel:** mitten im Mini-Spiel zum Startbildschirm und zurück → das
   Spiel ist pausiert, „Weiter“ setzt fort; Stadionton ist aus.
6. **Zurück-Taste (Android):** im Spiel pausiert sie, in Fenstern schließt
   sie das Fenster, auf der Startseite fragt ein Hinweis „Zum Beenden noch
   einmal drücken“.
7. **Ton:** am iPhone den Lautlos-Schalter beachten (Systemverhalten).
   **Vibration** gibt es nur auf Android.
8. **Sprache:** Einstellungen → English → alles auf Englisch, auch im
   Spielfeld (Banner, Werbebanden bleiben „KickMind“).
9. **Sicherungs-Code:** Einstellungen → Code kopieren, „Alles löschen“, Code
   einfügen → Spielstand ist zurück. Der Kauf hängt am Store-Konto, nicht am
   Code.
10. **iPad:** drehen (quer und hoch), Split View. Am iPhone bleibt die App
    beim Drehen hochkant.
11. **Notch und Home-Leiste:** oben nichts unter der Uhrzeit, unten der
    Anpfiff-Knopf frei über der Home-Leiste.
12. **Ältere Geräte:** wenn möglich einmal auf einem iPhone mit iOS 15/16 und
    einem einfachen Android-Handy spielen.

Schick mir bei Auffälligkeiten einen Screenshot.

---

## Wenn etwas schiefgeht

| Meldung | Ursache und Lösung |
|---|---|
| „Kein Zertifikat hinterlegt – signierter Build wird übersprungen“ | `IOS_CERTIFICATE_P12_BASE64` oder `IOS_PROVISIONING_PROFILE` fehlt oder hat einen Tippfehler im Namen |
| „Das Zertifikat ließ sich nicht dekodieren“ | base64 unvollständig kopiert, Befehl erneut ausführen |
| `MAC verification failed` | falsches Passwort der .p12 |
| „Das Profil gehört zu '…sneakplay…'“ | versehentlich das SneakPlay-Profil eingefügt, Schritt 3 wiederholen |
| `doesn't include signing certificate` | Profil und .p12 passen nicht zusammen: Profil mit genau diesem Zertifikat neu erzeugen |
| `Authentication failed` / `401` beim Hochladen | `ASC_KEY_ID`, `ASC_ISSUER_ID` oder `ASC_KEY_P8` falsch; beim .p8 die BEGIN/END-Zeilen mitkopieren |
| `No suitable application records were found` | Schritt A2 fehlt, oder die Bundle-ID dort ist nicht `de.kickmind.app` |
| `The bundle version must be higher …` | Nummer schon benutzt: `ios-CFBundleVersion` in der `config.xml` um 100 erhöhen |
| „Preis wird geladen …“ bleibt stehen | In-App-Kauf nicht „Bereit zur Einreichung“ bzw. in Play nicht aktiv, oder Vertrag nicht aktiv; nach der Änderung bis zu 1 Stunde warten |
| Android: „Secret für KEY_PW fehlt“ | eines der vier Android-Secrets fehlt |
| Android: „nicht mit dem erwarteten Schlüssel signiert“ | Alias oder Passwort passen nicht zum Keystore |

## Nächste Builds

Einfach erneut **Run workflow** starten. Die iOS-Build-Nummer zählt der
Workflow selbst hoch (Wert aus der `config.xml` plus Laufnummer). Bei einer
neuen Version (z. B. 1.0.1) änderst du `version`, `android-versionCode` und
`ios-CFBundleVersion` in der `config.xml` sowie `APP_VERSION` in
`www/js/app.js`. `validate.js` meldet Abweichungen.
