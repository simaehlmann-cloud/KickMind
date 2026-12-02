# KickMind – Update 4: Grafik aus Blender

Dateien in diesem Ordner 1:1 ins Repo kopieren (gleiche Pfade, vorhandene Dateien ersetzen).
Danach im Repo: `node validate.js` und `node smoketest.js` – beide laufen ohne Fehler durch
(2447 Prüfungen, 139 Tests).

## Neu
- **3D-Figur aus Blender:** Körper, Arme, Beine, Schuhe (Sohle, Stollen, Streifen) und Kopf
  (Kinn, Ohren, Nase) als modellierte Teile. Trikot mit Ärmeln, Kragen und Saum, Shorts mit
  Rand, Stutzen mit Bündchen, Hände mit Daumen, Umrisslinie wie bisher.
  Gelenke, Animationen, Tricks, Jubel, Ball-Kontaktpunkte, Frisuren, Gesichter, Farben,
  Trikotmuster und Zubehör bleiben unverändert.
- **Silhouette:** Umrisse aus der Blender-Figur abgeleitet (Ärmel, Shorts, Waden, Schuhe mit
  Seitenansicht beim Anheben), Säume leuchten fein in Teamfarbe.
- **Kulissen:** Tor mit Tiefe, Netzbügeln und Netz; Bäume mit mehrteiliger Krone; Bank,
  Hütchen und Eckfahnen je nach Spielort.

## Technisch
- `www/js/models.js`: Modelle als eingebettete GLB-Daten (offline, kein Netzwerk, ~365 KB),
  dazu die Silhouetten-Umrisse.
- `www/vendor/gltf-loader.min.js`: GLTFLoader aus three.js r149 (MIT, gleiche Lizenz wie
  three.js), als klassisches Skript gebündelt, Ziel Safari 15.
- Fehlen die Modelle, baut die App automatisch die alte Figur und Kulisse.
- `index.html`: zwei neue Skripte direkt nach three.min.js; `validate.js` kennt die neue
  Reihenfolge; README ergänzt.
- `smoketest.js`: an die Regel „drei Versuche pro Mini-Spiel“ angepasst (die steckte schon im
  Artifact-Stand, die alten Tests erwarteten noch die einmalige Rettung).
- Enthält außerdem den neuesten Artifact-Stand von app.js, data.js, i18n.js, minigames.js.

## Noch offen
- Store-Screenshots (`store-assets/screens`) zeigen noch den alten Look.
- Blender-Quelldatei: `Grafik-Test/models/KickMind_Modelle.blend` (nicht im Repo nötig).
