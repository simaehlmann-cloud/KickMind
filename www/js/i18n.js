/* KickMind – Englisch. Der Code schreibt deutsche Texte; hier steht die
   englische Fassung. tr() übersetzt ganze Texte, auch mit Zahlen darin
   ({n} = beliebiger Teil, der selbst wieder übersetzt wird). Ein Beobachter
   übersetzt alles, was in die Seite geschrieben wird, sodass kein Text
   doppelt gepflegt werden muss. */
'use strict';

function pickLang(pref) {
  if (pref === 'de' || pref === 'en') return pref;
  const n = String((navigator.languages && navigator.languages[0]) || navigator.language || 'de').toLowerCase();
  return n.startsWith('de') ? 'de' : 'en';
}
(function () {
  let pref = 'auto';
  try { const raw = JSON.parse(localStorage.getItem('kickmind.save') || 'null'); if (raw && raw.settings && raw.settings.lang) pref = raw.settings.lang; } catch (e) { /* Standard */ }
  LANG = pickLang(pref);
  document.documentElement.lang = LANG;
})();

Object.assign(EN, {
  /* ---------- Startseite ---------- */
  'Kopf, Reflexe und Ballgefühl. Vom Bolzplatz ins große Stadion.': 'Brains, reflexes and ball control. From the street pitch to the big stadium.',
  'Ton an': 'Sound on', 'Ton aus': 'Sound off', 'Einstellungen': 'Settings', 'Dein Spieler jongliert': 'Your player keeps the ball up',
  'Deine Münzen': 'Your coins', 'Trophäen': 'Trophies', 'Kabine': 'Locker room', 'Tages-Challenge': 'Daily Challenge', 'Los': 'Go',
  'Karriere': 'Career', 'Kulissen': 'Venues', 'Vollversion': 'Full version', 'Deine Statistik': 'Your stats', 'Rekord-Serie': 'Best streak',
  'Sterne': 'Stars', 'Trefferquote': 'Hit rate', 'Dein Spieler': 'Your player', 'Name': 'Name', 'Nummer': 'Number',
  'Nummer verringern': 'Lower number', 'Nummer erhöhen': 'Raise number', 'Look': 'Look', 'Figur': 'Figure', 'Frisur': 'Hairstyle',
  'Anpfiff': 'Kick-off', 'Freies Jonglieren': 'Free juggling', "So geht's": 'How to play', 'Pause': 'Pause', 'Serie': 'Streak',
  'Rekord': 'Record', 'Einmal pro Lauf rettet dich ein Notkontakt': 'Once per run an emergency touch saves you', 'Rettung': 'Save',
  '5-mal Perfekt in Folge: dein Trick': '5 perfects in a row: your trick', 'Trick': 'Trick', 'Tricks': 'Tricks',
  'Tippen zum Sofortstart': 'Tap to start now', 'Dein Spieler hält den Ball so lange auf dem Fuß.': 'Meanwhile your player keeps the ball on the foot.',
  'Weiter': 'Next', 'Lauf beenden': 'End run', 'Ball am Boden': 'Ball down', 'Kontakte in Serie': 'touches in a row', 'Neuer Rekord': 'New record',
  'Runden': 'Rounds', 'Verdiente Münzen': 'Coins earned', 'Nochmal': 'Again', 'Zur Karriere': 'Back to career', 'Zurück': 'Back',
  'Anprobe': 'Try on', 'Fächer': 'Sections', 'Kaufen': 'Buy', 'Ton': 'Sound', 'Sprache': 'Language', 'Automatisch': 'Automatic',
  'Vollversion ansehen': 'See full version', 'Browser-Prototyp: Vollversion zum Testen': 'Browser prototype: full version for testing',
  'Vollversion testen': 'Test full version', 'Elternbereich': 'For parents',
  'KickMind hat keine Werbung, kein Konto, keinen Chat und sammelt keine Daten. Münzen gibt es nur durchs Spielen, nie für Geld. Käufe sind durch eine Rechenfrage geschützt.': 'KickMind has no ads, no account, no chat and collects no data. Coins can only be earned by playing, never bought. Purchases are protected by a maths question.',
  'Elternbereich öffnen': 'Open parent area', 'Kaufknöpfe ausblenden': 'Hide purchase buttons', 'Anleitung': 'How to play',
  "So geht's noch einmal ansehen": 'Show the tutorial again', 'Spielstand sichern': 'Back up progress',
  'Der Code enthält Münzen, Sterne, Kabine und deinen Spieler. Kopiere ihn, um auf einem anderen Gerät weiterzuspielen.': 'The code contains coins, stars, locker room and your player. Copy it to continue on another device.',
  'Code anzeigen': 'Show code', 'Dein Sicherungs-Code': 'Your backup code', 'Code kopieren': 'Copy code', 'Spielstand laden': 'Load progress',
  'Füge einen Code ein. Dein jetziger Stand wird dabei ersetzt.': 'Paste a code. Your current progress will be replaced.',
  'Code einfügen': 'Paste code', 'Code laden': 'Load code', 'Neu anfangen': 'Start over',
  'Löscht Münzen, Sterne, gekaufte Sachen und deinen Spieler auf diesem Gerät.': 'Deletes coins, stars, items and your player on this device.',
  'Spielstand löschen': 'Delete progress', 'Abbrechen': 'Cancel', 'Endgültig löschen': 'Delete for good', 'Rechtliches': 'Legal',
  'Impressum': 'Legal notice', 'Datenschutz': 'Privacy', 'Lizenzen': 'Licences', 'Fertig': 'Done', 'An': 'On', 'Aus': 'Off', 'Ja': 'Yes', 'Nein': 'No',
  'Einmal kaufen, für immer spielen. Kein Abo, keine Werbung.': 'Buy once, play forever. No subscription, no ads.',
  '✓ Vollversion ist freigeschaltet': '✓ Full version unlocked',
  'Stadion, Nationalstadion und Final-Arena': 'Stadium, National Stadium and Final Arena', 'mit 24 Spieltagen': 'with 24 matchdays',
  'Drei Highlights:': 'Three highlights:', 'Slalom, Elfmeter schießen und Elfmeter halten': 'slalom, taking penalties and saving penalties',
  'mit Münzen jeden Tag': 'with coins every day', 'in allen Kulissen': 'in every venue',
  'Gratis bleiben das tägliche Kopftraining, Bolzplatz und Waldrand mit allen Spieltagen, Highlights, der Kabine und vielen Trophäen. Münzen gibt es nur durchs Spielen.': 'Free forever: daily brain training, Street Pitch and Forest Edge with all matchdays, highlights, the locker room and many trophies. Coins can only be earned by playing.',
  'Kauf wiederherstellen': 'Restore purchase', 'Schließen': 'Close', 'Für Eltern': 'For parents',
  'Bitte löse die Aufgabe, um fortzufahren.': 'Please solve this to continue.', 'Ergebnis': 'Answer',
  'Kaufen für {p}': 'Buy for {p}', 'Preis wird geladen …': 'Loading price …',
  'Käufe sind im Elternbereich ausgeschaltet.': 'Purchases are turned off in the parent area.',
  'Browser-Prototyp: Die Vollversion ist zum Testen eingeschaltet (Einstellungen).': 'Browser prototype: the full version is switched on for testing (Settings).',
  'Browser-Prototyp: Die Vollversion ist zum Testen eingeschaltet.': 'Browser prototype: the full version is switched on for testing.',
  'Browser-Prototyp: Die Vollversion ist zum Testen ausgeschaltet.': 'Browser prototype: the full version is switched off for testing.',
  'Die Vollversion ist freigeschaltet. Danke!': 'The full version is unlocked. Thank you!',
  'Gratis: Bolzplatz und Waldrand. Die Vollversion öffnet alle Kulissen und die Tages-Challenge.': 'Free: Street Pitch and Forest Edge. The full version opens every venue and the Daily Challenge.',
  'Kaufen geht nur in der App.': 'Buying only works in the app.', 'Vollversion freigeschaltet. Danke!': 'Full version unlocked. Thank you!',
  'Der Kauf hat nicht geklappt.': 'The purchase did not go through.', 'Der Store ist gerade nicht erreichbar.': 'The store cannot be reached right now.',
  'Käufe gibt es nur in der App.': 'Purchases are only available in the app.', 'Kein Kauf gefunden.': 'No purchase found.',
  'Was ist {a} × {b}?': 'What is {a} × {b}?', 'Das stimmt leider nicht.': 'That is not right.',
  'Diese Kulisse gehört zur Vollversion (einmalig 0,99 €, keine Werbung, kein Abo).': 'This venue is part of the full version (one-off €0.99, no ads, no subscription).',
  'Dazu brauchst du {n} Sterne.': 'You also need {n} stars.', 'ansehen': 'see more', 'Weiter mit der Vollversion': 'Continue with the full version',
  'Kulisse gesperrt': 'Venue locked', 'Jonglieren: Bolzplatz': 'Juggling: Street Pitch',
  /* ---------- Tages-Challenge und Trophäen ---------- */
  '{venue} · {n} Mini-Spiele · {coins} Münzen': '{venue} · {n} mini-games · {coins} coins', 'Gehört zur Vollversion.': 'Part of the full version.',
  'Heute geschafft. Morgen gibt es eine neue.': 'Done for today. A new one comes tomorrow.',
  'Heute noch offen. Geschafft hast du bisher {n}.': 'Still open today. Completed so far: {n}.',
  'Tages-Challenge geschafft': 'Daily Challenge complete', 'Morgen wartet eine neue Tages-Challenge.': 'A new Daily Challenge is waiting tomorrow.',
  'Trophäe: {name}': 'Trophy: {name}', '{a} von {b} Trophäen': '{a} of {b} trophies', 'Trophäen: {a} von {b}': 'Trophies: {a} of {b}',
  'Belohnung': 'Reward', 'Geschafft': 'Done',
  'Tages-Challenge und Trophäen': 'Daily Challenge and trophies',
  'Jeden Tag wartet eine neue Tages-Challenge mit Extra-Münzen. Im Trophäenschrank (Pokal oben) siehst du, was du schon geschafft hast. Manche Trophäen bringen Sachen, die man nicht kaufen kann.': 'Every day there is a new Daily Challenge with bonus coins. The trophy cabinet (cup at the top) shows what you have achieved. Some trophies give items you cannot buy.',
  /* ---------- Anleitung ---------- */
  'Mini-Spiele lösen': 'Solve mini-games',
  'Jede Runde ist ein kurzes Mini-Spiel auf Zeit. Jeder Treffer ist ein Ballkontakt für deinen Spieler, und deine Serie wächst.': 'Each round is a short timed mini-game. Every hit is a touch of the ball for your player, and your streak grows.',
  'Schnell = schöner Trick': 'Fast = fancy touch',
  'Triffst du schnell und genau, gibt es Kopf oder Schulter. Knappe Treffer landen nur auf dem Fuß. Fünfmal „Perfekt“ in Folge, und dein Spieler zeigt einen Trick (Punkte oben rechts im Bild).': 'Hit fast and accurately for a header or shoulder touch. Close calls only land on the foot. Five "Perfect" in a row and your player shows a trick (dots top right).',
  'Ball nicht fallen lassen': "Don't drop the ball",
  'Ein Fehler oder abgelaufene Zeit, und der Ball fällt. Einmal pro Lauf rettet dich die Rettung (grüner Punkt oben rechts).': 'One mistake or running out of time and the ball drops. Once per run the save rescues you (green dot top right).',
  'Sterne und Münzen': 'Stars and coins',
  'Ein Spieltag besteht aus mehreren Mini-Spielen. Schaffst du alle, gibt es einen Stern, dazu je einen für hohe Trefferquote und ein Spiel ohne Rettung. Für jeden Kontakt gibt es Münzen, in der Kabine kaufst du davon Schuhe, Bälle und mehr.': 'A matchday is made of several mini-games. Clear them all for a star, plus one each for a high hit rate and for not using the save. Every touch earns coins to spend on boots, balls and more in the locker room.',
  'Schritt {a} von {b}': 'Step {a} of {b}', "Los geht's": "Let's go", 'Verstanden': 'Got it',
  /* ---------- Spiel ---------- */
  'Zum Beenden noch einmal drücken': 'Press again to exit',
  'Rettung verfügbar': 'Save available', 'Rettung verbraucht': 'Save used', '{s}. Rettung genutzt!': '{s}. Save used!',
  'Zeit um. Rettung genutzt!': 'Time up. Save used!', 'Die Zeit ist abgelaufen': 'Time ran out', 'Runde geschafft!': 'Round cleared!',
  'Runde': 'Round', 'Erledigt': 'Done', 'Runde {n}': 'Round {n}', 'Spieltag {n}': 'Matchday {n}', 'Spieltag {n}: {s}': 'Matchday {n}: {s}',
  'Highlight': 'Highlight', 'Highlight: {s}': 'Highlight: {s}', 'Weiter: {s}': 'Next: {s}',
  'Regen: Die Ziele sind etwas kleiner.': 'Rain: targets are a little smaller.', 'Wind: Die Bälle treiben zur Seite.': 'Wind: balls drift sideways.',
  'Kontakte': 'Touches', 'Geschaffte Runden': 'Rounds cleared', '{n} Tricks': '{n} tricks', 'Neuer Stern': 'New star', 'Neue Sterne': 'New stars',
  'Spieltag geschafft!': 'Matchday won!', 'Nächster Spieltag': 'Next matchday', 'Highlight geschafft': 'Highlight complete',
  'Spieltag gewonnen': 'Matchday won', 'Highlight vorbei': 'Highlight over', 'Alle {n} Mini-Spiele geschafft': 'All {n} mini-games cleared',
  'Trefferquote ab {a} % (deine: {b})': 'Hit rate {a} % or more (yours: {b})', 'Ohne Rettung': 'Without the save',
  'Kontakte: {s}': 'Touches: {s}', '{p} {n}×': '{p} {n}×', 'Neue Kulisse freigeschaltet: {s}!': 'New venue unlocked: {s}!',
  'Du hast {a} von {b} Mini-Spielen geschafft.': 'You cleared {a} of {b} mini-games.',
  'Nächste Kulisse: {s} ab {n} Sternen. Du hast {m}.': 'Next venue: {s} at {n} stars. You have {m}.',
  'Alle Kulissen sind offen.': 'All venues are open.', 'Lauf beendet': 'Run ended', 'Diesmal keine Münzen': 'No coins this time',
  'Münzen gesamt': 'Total coins', '{n}. Stern: {a} von {b} {u}': 'Star {n}: {a} of {b} {u}', '{u} von {n}': '{u} of {n}',
  'gesperrt': 'locked', 'Bonus-Spiel nach dem Pokal': 'Bonus game after the cup', 'Öffnet nach dem Pokalspiel': 'Opens after the cup match',
  'ab {n} Sternen': 'at {n} stars', '{n} Mini-Spiele': '{n} mini-games', '★ {a} von {b}': '★ {a} of {b}', '{a} von {b} Sternen': '{a} of {b} stars',
  'Gesperrt: Du brauchst {a} Sterne, du hast {b}. Hol dir Sterne auf den Spieltagen davor.': 'Locked: you need {a} stars and have {b}. Earn stars on the matchdays before.',
  'Teamfarbe (Ball-Leuchten)': 'Team colour (ball glow)', 'Trikot': 'Shirt', 'Hose': 'Shorts', 'Hautton': 'Skin tone', 'Haare': 'Hair',
  '3D wird auf diesem Gerät nicht unterstützt. Es wird die Silhouette gezeigt.': '3D is not supported on this device. The silhouette is shown instead.',
  'Die 3D-Grafik wurde vom Gerät beendet. Bis zum nächsten Start wird die Silhouette gezeigt.': 'The device stopped the 3D graphics. The silhouette is shown until the next start.',
  '3D-Grafik beendet, weiter als Silhouette': '3D graphics stopped, continuing as silhouette',
  'Code markiert. Kopiere ihn jetzt mit deinem Gerät.': 'Code selected. Copy it with your device now.', 'Code kopiert.': 'Code copied.',
  'Spielstand geladen: {a} Münzen, {b} Sterne.': 'Progress loaded: {a} coins, {b} stars.', 'Spielstand gelöscht. Viel Spaß beim Neustart!': 'Progress deleted. Have fun starting over!',
  'Das ist kein KickMind-Code. Ein Code beginnt mit KM1-.': 'This is not a KickMind code. A code starts with KM1-.',
  'Der Code ist unvollständig. Kopiere ihn bitte ganz, ohne etwas wegzulassen.': 'The code is incomplete. Please copy all of it.',
  'Der Code ließ sich nicht lesen. Kopiere ihn bitte noch einmal.': 'The code could not be read. Please copy it again.',
  'Perfekt': 'Perfect', 'Gut': 'Good', 'Knapp': 'Close', 'Rettung!': 'Saved!', '3D-Figur': '3D figure', 'Silhouette': 'Silhouette',
  'Spieler': 'Boy', 'Spielerin': 'Girl',
  /* Körperteile, Aussehen */
  'Fuß': 'Foot', 'Oberschenkel': 'Thigh', 'Knie': 'Knee', 'Schulter': 'Shoulder', 'Kopf': 'Head',
  'Rot': 'Red', 'Blau': 'Blue', 'Gelb': 'Yellow', 'Grün': 'Green', 'Lila': 'Purple', 'Weiß': 'White', 'Dunkel': 'Dark',
  'Hell': 'Light', 'Mittelhell': 'Medium light', 'Mittel': 'Medium', 'Sehr dunkel': 'Very dark', 'Schwarz': 'Black', 'Braun': 'Brown', 'Blond': 'Blonde', 'Grau': 'Grey', 'Silbergrau': 'Silver grey', 'Hellbraun': 'Light brown',
  'Kurz': 'Short', 'Buzzcut': 'Buzz cut', 'Locken': 'Curls', 'Afro': 'Afro', 'Pferdeschwanz': 'Ponytail', 'Dutt': 'Bun', 'Zwei Zöpfe': 'Two braids', 'Iro': 'Mohawk',
  /* ---------- Kulissen, Spieltage, Highlights ---------- */
  'Bolzplatz': 'Street Pitch', 'Bolzplatz im Viertel': 'Neighbourhood Street Pitch', 'Zwischen Zaun und Schotter': 'Between fence and gravel',
  'Waldrand': 'Forest Edge', 'Sportplatz am Waldrand': 'Pitch at the Forest Edge', 'Wind in den Bäumen, erste Zuschauer': 'Wind in the trees, first spectators',
  'Stadion': 'Stadium', 'Städtisches Stadion': 'City Stadium', 'Flutlicht, Tribünen und Fangesänge': 'Floodlights, stands and chants',
  'Nationalstadion': 'National Stadium', 'Regen und volle Ränge, Ziele etwas kleiner': 'Rain and packed stands, slightly smaller targets',
  'Final-Arena': 'Final Arena', 'Konfetti und das lauteste Publikum': 'Confetti and the loudest crowd',
  'Aufwärmen': 'Warm-up', 'Auge-Hand': 'Hand-eye', 'Auge-Hand-Training': 'Hand-eye training', 'Auge-Hand und Timing': 'Hand-eye and timing',
  'Kopfarbeit': 'Head work', 'Gedächtnis': 'Memory', 'Gemischtes Training': 'Mixed training', 'Gemischt': 'Mixed', 'Tempo-Tag': 'Speed day',
  'Reaktion und Timing': 'Reaction and timing', 'Taktik-Tag': 'Tactics day', 'Gedächtnis und Kombi': 'Memory and combo', 'Langer Atem': 'Long haul',
  'Alle Arten': 'All kinds', 'Pokalspiel': 'Cup match', 'Kombi': 'Combo', 'Timing': 'Timing', 'Reaktion': 'Reaction',
  'Torwandschießen': 'Target wall', 'Treffer': 'Hits', 'Lattenschießen': 'Crossbar challenge', 'Lattentreffer': 'Crossbar hits',
  'Slalomlauf': 'Slalom run', 'Tore': 'Goals', 'Elfmeter schießen': 'Taking penalties', 'Elfmeter halten': 'Saving penalties', 'Paraden': 'Saves',
  'Sechs Schüsse auf die Torwand. Tippe einmal, um die Richtung festzulegen, und ein zweites Mal für die Höhe. Unten links und oben rechts sind die Löcher.': 'Six shots at the target wall. Tap once to set the direction and a second time for the height. The holes are bottom left and top right.',
  'Fünf Versuche: Wische vom Ball nach oben. Die Richtung bestimmt das Ziel, die Länge des Wischens die Höhe. Triff die Latte!': 'Five tries: swipe up from the ball. The direction sets the aim, the length of the swipe the height. Hit the crossbar!',
  'Führe den Ball durch die Tore. Lege den Finger aufs Feld und schiebe nach links und rechts. Jedes Tor zählt, Stangen kosten Zeit.': 'Dribble the ball through the gates. Put your finger on the pitch and slide left and right. Every gate counts, poles cost time.',
  'Fünf Elfmeter. Tippe auf die Stelle im Tor, auf die du schießen willst. Der Torwart springt, die Ecken sind am sichersten, aber knapp am Pfosten.': 'Five penalties. Tap the spot in the goal you want to shoot at. The keeper dives; the corners are safest but close to the post.',
  'Jetzt stehst du im Tor. Achte auf den Anlauf und tippe die Torecke an, in die der Ball fliegt, bevor er drin ist.': 'Now you are in goal. Watch the run-up and tap the corner the ball flies to before it goes in.',
  /* ---------- Mini-Spiele ---------- */
  'Zielschuss': 'Target shot', 'Laufweg merken': 'Remember the run', 'Ball führen': 'Dribble', 'Mitspieler finden': 'Find teammates',
  'Nummern merken': 'Remember numbers', 'Farbwechsel': 'Colour switch', 'Pass in die Lücke': 'Pass into the gap', 'Torwart lesen': 'Read the keeper',
  'Taktiktafel': 'Tactics board', 'Echo': 'Echo',
  'Tippe die Bälle an, bevor der gelbe Ring sie erreicht. Je schneller und genauer, desto schöner der Trick. Rote Karten nicht berühren!': 'Tap the balls before the yellow ring reaches them. The faster and more accurate, the fancier the touch. Do not touch red cards!',
  'Präge dir den Laufweg über das Feld ein und tippe ihn in derselben Reihenfolge nach. Zwei Wege pro Runde.': 'Memorise the run across the pitch and tap it back in the same order. Two runs per round.',
  'Lege den Finger auf den Ball und folge ihm, bis die Zeit abläuft. Jede Sekunde am Ball zählt als Kontakt.': 'Put your finger on the ball and follow it until time runs out. Every second on the ball counts as a touch.',
  'Trikots flitzen über den Platz. Tippe nur die in deiner Trikotfarbe an, bevor sie verblassen. Gegner nicht berühren!': 'Shirts dash across the pitch. Tap only those in your shirt colour before they fade. Do not touch opponents!',
  'Die Anzeigetafel zeigt Rückennummern nacheinander. Tippe sie danach in derselben Reihenfolge. Zwei Folgen pro Runde.': 'The scoreboard shows shirt numbers one after another. Then tap them in the same order. Two sequences per round.',
  'Merk dir die gezeigte Farbe und tippe nur Trikots in dieser Farbe. Die Farbe wechselt alle paar Treffer, dann wird sie kurz neu gezeigt.': 'Remember the colour shown and tap only shirts in that colour. It changes every few hits and is shown again briefly.',
  'Die Abwehrkette wandert hin und her. Tippe, sobald die Lücke genau zwischen Ball und Mitspieler liegt. Je mittiger, desto schöner.': 'The back line moves to and fro. Tap as soon as the gap is right between ball and teammate. The more central, the better.',
  'Warte, bis der Torwart in eine Ecke springt, und tippe dann schnell auf die andere Seite. Vorsicht: Manchmal täuscht er an!': 'Wait for the keeper to dive into a corner, then quickly tap the other side. Careful: sometimes he fakes it!',
  'Der Trainer zeigt einen Spielzug aus Pfeilen. Merk ihn dir und tippe die Pfeile in derselben Reihenfolge nach.': 'The coach shows a move made of arrows. Remember it and tap the arrows in the same order.',
  'Vier Felder spielen eine Tonfolge mit Farbe und Zahl. Tippe sie danach in derselben Reihenfolge nach. Klappt auch ohne Ton.': 'Four pads play a sequence with colour and number. Then tap it back in the same order. Works without sound too.',
  'Bälle antippen, Rote Karten meiden': 'Tap balls, avoid red cards', 'Ball verpasst': 'Missed the ball', 'Rote Karte erwischt': 'Hit a red card',
  'Merken: Laufweg {n} von 2': 'Remember: run {n} of 2', 'Jetzt nachtippen!': 'Now tap it back!', 'Stark! Nächster Laufweg…': 'Great! Next run…',
  'Falsches Feld': 'Wrong square', 'Weg {n}/2': 'Run {n}/2', 'Finger auf den Ball legen': 'Put your finger on the ball', 'Dranbleiben!': 'Stay on it!',
  'Zurück auf den Ball!': 'Back on the ball!', 'Ball verloren': 'Lost the ball', 'Tippe nur die gemerkte Farbe': 'Tap only the remembered colour',
  'Nur dein Trikot antippen': 'Tap only your shirt', 'Richtige Farbe verpasst': 'Missed the right colour', 'Mitspieler verpasst': 'Missed a teammate',
  'Falsche Farbe': 'Wrong colour', 'Gegner angetippt': 'Tapped an opponent', 'Merken: Folge {n} von 2': 'Remember: sequence {n} of 2',
  'Jetzt in Reihenfolge tippen!': 'Now tap in order!', 'Stark! Nächste Folge…': 'Great! Next sequence…', 'Falsche Nummer': 'Wrong number',
  'Folge {n}/2': 'Sequence {n}/2', 'Folge {a}/{b} · {c}/{d}': 'Sequence {a}/{b} · {c}/{d}',
  'Tippen, wenn die Lücke vor deinem Mitspieler ist': 'Tap when the gap is in front of your teammate', 'Pass abgefangen': 'Pass intercepted',
  'Warte, bis der Torwart springt …': 'Wait for the keeper to dive …', 'Jetzt in die freie Ecke tippen!': 'Now tap the open corner!',
  'Zu langsam': 'Too slow', 'Zu früh geschossen': 'Shot too early', 'Torwart gehalten': 'Keeper saved it', 'Tor!': 'Goal!',
  'Stark! Gleich kommt die nächste Folge …': 'Great! Next sequence coming …', 'Nach vorn': 'Forward', 'Nach rechts': 'Right', 'Nach links': 'Left',
  'Vorn rechts': 'Forward right', 'Hinten rechts': 'Back right', 'Hinten links': 'Back left', 'Vorn links': 'Forward left',
  'Merken: Spielzug {n} von 2': 'Remember: move {n} of 2', 'Falscher Laufweg': 'Wrong run', 'Ton {n}': 'Tone {n}',
  'Hör zu: Folge {n} von 2': 'Listen: sequence {n} of 2', 'Falscher Ton': 'Wrong tone',
  /* Highlights im Spiel */
  'Tippe für die Richtung': 'Tap for direction', 'Tippe für die Höhe': 'Tap for height', 'Treffer!': 'Hit!', 'Knapp vorbei': 'Just wide',
  'Gegen die Wand': 'Off the wall', 'Schuss {a}/{b}': 'Shot {a}/{b}', 'Wische vom Ball nach oben': 'Swipe up from the ball', 'Latte!': 'Crossbar!',
  'Ins Tor, zu tief': 'In the goal, too low', 'Wische weiter nach oben': 'Swipe further up', 'Versuch {a}/{b}': 'Try {a}/{b}',
  'Finger aufs Feld und lenken': 'Finger on the pitch and steer', 'Stange!': 'Pole!', 'Tor verpasst': 'Missed the gate', '{a} von {b} Toren': '{a} of {b} gates',
  'Tippe ins Tor, wohin du schießt': 'Tap where in the goal you shoot', 'Pfosten!': 'Post!', 'Tippe höher, ins Tor': 'Tap higher, into the goal',
  'Elfmeter {a}/{b}': 'Penalty {a}/{b}', 'Achte auf den Anlauf': 'Watch the run-up', 'Jetzt tippen!': 'Tap now!', 'Gehalten!': 'Saved!',
  'Falsche Ecke': 'Wrong corner', 'Zu spät': 'Too late', 'Noch warten, erst der Schuss': 'Wait for the shot', 'Pfosten': 'Post', 'Drüber': 'Over',
  'Daneben': 'Wide', 'Vorbei': 'Missed', 'Gehalten': 'Saved',
  /* ---------- Kabine ---------- */
  'Basis': 'Basic', 'Selten': 'Rare', 'Episch': 'Epic', 'Legendär': 'Legendary', 'Schuhe': 'Boots', 'Bälle': 'Balls', 'Trikots': 'Kits',
  'Extras': 'Extras', 'Jubel': 'Celebrations', 'Angelegt': 'Equipped', 'Anlegen': 'Equip', 'Im Spind': 'In locker',
  'Dir fehlen {n} Münzen': 'You need {n} more coins', 'Kauf bestätigen: {n} Münzen': 'Confirm purchase: {n} coins',
  'Kaufen für {n} Münzen': 'Buy for {n} coins', '{s} gehört jetzt dir': '{s} is yours now',
  'Kommt nach 5-mal „Perfekt“ in Folge und bringt 10 Münzen.': 'Shown after 5 "Perfect" in a row, worth 10 coins.',
  'Nach gewonnenem Spieltag, Highlight oder Rekord.': 'After a won matchday, highlight or record.',
  'Klassik': 'Classic', 'Schneeweiß': 'Snow white', 'Feuerrot': 'Fire red', 'Neon': 'Neon', 'Straßen-Sneaker': 'Street sneakers',
  'Retro-Leder': 'Retro leather', 'Glitzer': 'Glitter', 'Lava': 'Lava', 'Blau-Weiß': 'Blue and white', 'Straßenball': 'Street ball',
  'Strandball': 'Beach ball', 'Nachtball': 'Night ball', 'Komet': 'Comet', 'Einfarbig': 'Plain', 'Längsstreifen': 'Stripes', 'Ringel': 'Hoops',
  'Schärpe': 'Sash', 'Zweifarbig': 'Two-tone', 'Verlauf': 'Fade', 'Sternenhimmel': 'Starry sky', 'Gold-Edition': 'Gold edition',
  'Eigene Farbe': 'Own colour', 'Pink': 'Pink', 'Eisblau': 'Ice blue', 'Platin': 'Platinum', 'Giftgrün': 'Toxic green', 'Ohne': 'None',
  'Stirnband': 'Headband', 'Schweißbänder': 'Wristbands', 'Kapitänsbinde': 'Captain armband', 'Weltumrundung': 'Around the world',
  'Regenbogen': 'Rainbow flick', 'Nackenstopp': 'Neck stall', 'Pirouette': 'Pirouette', 'Faust hoch': 'Fist pump', 'Flugzeug': 'Aeroplane',
  'Verbeugung': 'Bow', 'Herz-Hände': 'Heart hands', 'Tänzchen': 'Little dance', 'Knierutscher': 'Knee slide', 'Goldener Schuh': 'Golden boot',
  'Sternenball': 'Star ball', 'Meister-Trikot': "Champion's kit", 'Pokal stemmen': 'Lift the cup',
  'Schwarze Schuhe mit Streifen in Trikotfarbe.': 'Black boots with stripes in your shirt colour.', 'Weiß mit blauem Streifen.': 'White with a blue stripe.',
  'Rot mit weißem Streifen.': 'Red with a white stripe.', 'Leuchtgelb, nicht zu übersehen.': 'Bright yellow, impossible to miss.',
  'Hoher Schaft, roter Akzent.': 'High top, red accent.', 'Braunes Leder wie früher.': 'Brown leather like the old days.',
  'Schimmert bei jedem Kontakt.': 'Sparkles with every touch.', 'Glühende Sohlen und Funken in Orange.': 'Glowing soles and orange sparks.',
  'Der Ball vom Bolzplatz.': 'The ball from the street pitch.', 'Weiß mit blauen Flecken.': 'White with blue patches.',
  'Schwerer Lederball, nur optisch.': 'Heavy leather ball, looks only.', 'Orange und griffig.': 'Orange and grippy.', 'Bunt wie im Urlaub.': 'Colourful like a holiday.',
  'Grellgelb mit pinken Flecken, leuchtet leicht.': 'Bright yellow with pink patches, glows a little.',
  'Leuchtet im Dunkeln, ideal unter Flutlicht.': 'Glows in the dark, perfect under floodlights.', 'Goldener Ball mit Feuerschweif.': 'Golden ball with a fiery tail.',
  'Schlicht in deiner Trikotfarbe.': 'Simple, in your shirt colour.', 'Breite Streifen von oben nach unten.': 'Wide stripes from top to bottom.',
  'Quergestreift wie früher.': 'Horizontal hoops like the old days.', 'Ein schräges Band über die Brust.': 'A diagonal band across the chest.',
  'Halb Trikotfarbe, halb Kontrast.': 'Half shirt colour, half contrast.', 'Fließender Farbverlauf nach unten.': 'Smooth colour fade downwards.',
  'Kleine Sterne auf dunklem Grund.': 'Little stars on a dark background.', 'Goldene Ringe für die große Bühne.': 'Golden hoops for the big stage.',
  'Die Haarfarbe aus „Dein Spieler“.': 'The hair colour from "Your player".', 'Knallpink gefärbt.': 'Dyed bright pink.', 'Kühles Blau.': 'Cool blue.',
  'Fast weiß gebleicht.': 'Bleached almost white.', 'Grün wie der Rasen.': 'Green like the grass.', 'Kein Zubehör.': 'No accessories.',
  'Hält Haare und Schweiß aus dem Gesicht.': 'Keeps hair and sweat out of the face.', 'An beiden Handgelenken.': 'On both wrists.',
  'Gelbe Binde am linken Arm.': 'Yellow band on the left arm.', 'Der Fuß kreist einmal um den Ball.': 'The foot circles once around the ball.',
  'Mit der Hacke von hinten über den Kopf nach vorn.': 'With the heel from behind over the head to the front.',
  'Der Ball bleibt kurz im Nacken liegen.': 'The ball rests on the neck for a moment.',
  'Ball hoch, einmal um die eigene Achse drehen, weiter.': 'Ball up, a full spin, carry on.',
  'Die Faust in die Luft, ein kleiner Sprung.': 'Fist in the air and a little jump.', 'Arme ausbreiten und eine Kurve fliegen.': 'Arms wide and fly a curve.',
  'Höflich verbeugen, wie nach einer Vorstellung.': 'A polite bow, like after a show.', 'Mit den Händen ein Herz über dem Kopf.': 'A heart with the hands above the head.',
  'Hüfte links, Hüfte rechts, Arme im Takt.': 'Hip left, hip right, arms to the beat.', 'Auf die Knie, Arme weit auf.': 'Down on the knees, arms wide.',
  'Für eine Serie von 100 Kontakten.': 'For a streak of 100 touches.', 'Für alle Sterne der Karriere.': 'For every star in the career.',
  'Für den Sieg im Pokalspiel der Final-Arena.': 'For winning the cup match in the Final Arena.', 'Für 7 geschaffte Tages-Challenges.': 'For 7 completed Daily Challenges.',
  /* ---------- Trophäen ---------- */
  'Mini-Spiele': 'Mini-games', 'Warmgespielt': 'Warmed up', '10 Kontakte in Serie': '10 touches in a row', 'Ballgefühl': 'Soft touch',
  '25 Kontakte in Serie': '25 touches in a row', 'Klebefuß': 'Sticky foot', '50 Kontakte in Serie': '50 touches in a row', 'Hundert!': 'A hundred!',
  '100 Kontakte in Serie': '100 touches in a row', 'Kopfballstark': 'Header hero', '10 Kopfbälle in einem Lauf': '10 headers in one run',
  'Erster Trick': 'First trick', 'Einen Trick zeigen (5-mal Perfekt in Folge)': 'Show a trick (5 perfects in a row)', 'Trickkiste': 'Bag of tricks',
  '25 Tricks insgesamt': '25 tricks in total', 'Zauberfuß': 'Magic feet', '100 Tricks insgesamt': '100 tricks in total', 'Erster Sieg': 'First win',
  'Einen Spieltag gewinnen': 'Win a matchday', 'Ohne Netz': 'No safety net', '5 Spieltage ohne Rettung gewinnen': 'Win 5 matchdays without the save',
  'Sternensammler': 'Star collector', '10 Spieltage mit 3 Sternen': '10 matchdays with 3 stars', '50 Sterne': '50 stars',
  '50 Sterne in der Karriere': '50 career stars', '100 Sterne': '100 stars', '100 Sterne in der Karriere': '100 career stars', 'Alle Sterne': 'All the stars',
  'Alle Sterne aller Kulissen': 'Every star in every venue', 'Bolzplatz-König': 'Street Pitch king', 'Alle Spieltage am Bolzplatz gewonnen': 'Won every matchday at the Street Pitch',
  'Waldläufer': 'Forest runner', 'Alle Spieltage am Waldrand gewonnen': 'Won every matchday at the Forest Edge', 'Flutlicht-Held': 'Floodlight hero',
  'Alle Spieltage im Stadion gewonnen': 'Won every matchday in the Stadium', 'Regenspieler': 'Rain player',
  'Alle Spieltage im Nationalstadion gewonnen': 'Won every matchday in the National Stadium', 'Finalist': 'Finalist',
  'Alle Spieltage in der Final-Arena gewonnen': 'Won every matchday in the Final Arena', 'Meister': 'Champion',
  'Das Pokalspiel der Final-Arena gewinnen': 'Win the cup match in the Final Arena', 'Weltenbummler': 'Globetrotter',
  'In allen fünf Kulissen gespielt': 'Played in all five venues', 'Highlights': 'Highlights', 'Showtime': 'Showtime', 'Ein Highlight schaffen': 'Complete a highlight',
  'Alleskönner': 'All-rounder', 'Alle fünf Highlights schaffen': 'Complete all five highlights', 'Perfekte Show': 'Perfect show',
  'Ein Highlight mit 3 Sternen': 'A highlight with 3 stars', 'Neugierig': 'Curious', 
  'Heute dabei': 'In today', 'Eine Tages-Challenge schaffen': 'Complete a Daily Challenge', 'Sieben Tage': 'Seven days',
  '7 Tages-Challenges schaffen (egal wann)': 'Complete 7 Daily Challenges (any days)', 'Dauerbrenner': 'Evergreen', '30 Tages-Challenges schaffen': 'Complete 30 Daily Challenges',
  'Shopping': 'Shopping', 'Etwas in der Kabine kaufen': 'Buy something in the locker room', 'Voller Spind': 'Full locker',
  '10 Sachen in der Kabine besitzen': 'Own 10 items', 'Sammler': 'Collector', '25 Sachen in der Kabine besitzen': 'Own 25 items',
  'Sparschwein': 'Piggy bank', '1.000 Münzen erspielt': 'Earned 1,000 coins', 'Schatzkiste': 'Treasure chest', '10.000 Münzen erspielt': 'Earned 10,000 coins',

  /* ---------- Match in 3D ---------- */
  'Am Bolzplatz spielst du ganze Matches gegen Toni Turbo: Sterne gibt es für den Sieg, ohne Gegentor und für 2 Tore Vorsprung. In den anderen Kulissen zählen alle Mini-Spiele geschafft, eine hohe Trefferquote und höchstens 2 Fehler. Mit den Münzen kaufst du in der Kabine Schuhe, Bälle und mehr.': 'On the street pitch you play full matches against Toni Turbo: you get stars for winning, for a clean sheet and for a 2-goal lead. At the other venues it is all mini games cleared, a high hit rate and at most 2 mistakes. Spend your coins on boots, balls and more in the locker room.',
  'Die Betonkicker': 'The Concrete Kickers',
  'Greift früh an und liebt das Tempo.': 'Presses early and loves speed.',
  'Der Platz gehört uns. Seit immer.': 'This pitch is ours. Always has been.',
  'Schon wieder du? Mutig.': 'You again? Brave.',
  'Ich bin schneller als dein Schatten.': 'I am faster than your shadow.',
  'Heute trage ich die schnellen Schuhe.': 'I am wearing the fast boots today.',
  'Meine Oma schießt härter als du. Und die ist gut!': 'My grandma shoots harder than you. And she is good!',
  'Na gut, ihr seid nicht schlecht. Aber wir sind besser.': 'Fine, you are not bad. But we are better.',
  'Wenn ihr heute gewinnt, gebe ich ein Eis aus.': 'If you win today, the ice cream is on me.',
  'Um den Platz. Hier und jetzt.': 'For the pitch. Here and now.',
  'Nicht schlecht. Revanche!': 'Not bad. Rematch!',
  'Übt noch ein bisschen, dann kommt ihr wieder.': 'Practise a bit more, then come back.',
  'Auftakt': 'Opener',
  'Rückspiel': 'Second leg',
  'Staubwolke': 'Dust cloud',
  'Unter Druck': 'Under pressure',
  'Hitzeschlacht': 'Heat battle',
  'Halbfinale': 'Semi-final',
  'Angriff': 'Attack',
  'Ecke': 'Corner',
  'Tor halten': 'In goal',
  'Schau dich um': 'Look around',
  'Wische nach links und rechts. Wer frei steht, bekommt den Ball.': 'Swipe left and right. Whoever is open gets the ball.',
  'Pass durch die Lücke': 'Pass through the gap',
  'Wische zum freien Mitspieler, wenn der Weg offen ist.': 'Swipe to the open teammate when the lane is clear.',
  'Abschluss': 'Finish',
  'Ziehen zum Zielen, loslassen zum Schießen.': 'Drag to aim, let go to shoot.',
  'Tippe genau dann, wenn der Kreis sich schließt.': 'Tap exactly when the circle closes.',
  'Ecke: Merk dir den Laufweg': 'Corner: remember the run',
  'Die Punkte leuchten nacheinander auf.': 'The spots light up one after another.',
  'Lauf dich frei': 'Get open',
  'Tippe die Punkte in derselben Reihenfolge an.': 'Tap the spots in the same order.',
  'Du bist im Tor': 'You are in goal',
  'Wische in die Ecke, in die der Schuss geht. Vorsicht, Finten!': 'Swipe to the corner the shot goes to. Watch out for feints!',
  'Zeitlupe': 'Slow motion',
  'Frei': 'Open',
  'Gedeckt': 'Marked',
  'TOR!': 'GOAL!',
  'Latte': 'Crossbar',
  'Ball weg': 'Ball lost',
  'Abgefangen': 'Intercepted',
  'Fehlpass': 'Misplaced pass',
  'Abgegrätscht': 'Tackled',
  'Zu früh': 'Too early',
  'Nachspielzeit': 'Added time',
  'Wir': 'Us',
  'Wiederholung': 'Replay',
  'Derby! Gewinnst du, gibt es doppelte Münzen.': 'Derby! Win and you get double coins.',
  'Weiterspielen': 'Resume', 'Normal': 'Normal',
  'Match beenden': 'End match',
  'Match beendet': 'Match ended',
  'Gute Aktionen': 'Good moves',
  'Tor': 'Goal',
  'Parade': 'Save',
  'Sieg': 'Win',
  'Unentschieden': 'Draw',
  'Knapp verloren': 'Narrowly lost',
  'gegen {n}': 'vs {n}',
  'Spiel gewonnen': 'Match won',
  'Kein Gegentor': 'No goals conceded',
  'Mindestens 2 Tore Vorsprung': 'At least a 2-goal lead',
  'Endstand': 'Final score',
  'Für den nächsten Spieltag brauchst du einen Sieg.': 'You need a win to unlock the next matchday.'
});

Object.assign(EN, {
  /* Kopftraining: neue Mini-Spiele */
  'Spieler verfolgen': 'Track the players', 'Schiri-Pfiff': "Referee's whistle", 'Flugbahn': 'Flight path', 'Rundumblick': 'All-round view', 'Regelwechsel': 'Rule switch', 'Anzeigetafel rechnen': 'Scoreboard sums',
  'Konzentration': 'Concentration', 'Denken': 'Thinking',
  'Einige Mitspieler leuchten kurz auf. Dann laufen alle durcheinander. Behalte die markierten im Blick und tippe sie danach an.': 'A few teammates light up briefly. Then everyone runs around. Keep your eyes on the marked ones and tap them afterwards.',
  'Der Schiri hebt eine Fahne. Bei Grün tippst du so schnell du kannst irgendwo aufs Feld. Bei Gelb und Rot tippst du nicht!': 'The referee raises a flag. On green, tap anywhere on the pitch as fast as you can. On yellow or red, do not tap!',
  'Der Ball fliegt los und verschwindet unterwegs. Tippe auf die Stelle am Boden, an der er landen wird.': 'The ball takes off and disappears on the way. Tap the spot on the ground where it will land.',
  'Schau auf die Mitte. Kurz taucht am Rand dein Mitspieler auf. Tippe danach, wo er war. Später fragt der Trainer auch, was in der Mitte war.': 'Look at the centre. Your teammate briefly appears at the edge. Then tap where they were. Later the coach also asks what was in the centre.',
  'Oben steht die Regel. TEAM: Sortiere nach unserem Team oder dem Gegner. NUMMER: Sortiere nach unter oder über 5. Die Regel wechselt immer wieder!': 'The rule is shown at the top. TEAM: sort by our team or the opponent. NUMBER: sort by under or over 5. The rule keeps changing!',
  'Die Anzeigetafel zeigt eine kurze Aufgabe rund ums Spiel. Tippe das richtige Ergebnis, bevor die Zeit abläuft.': 'The scoreboard shows a short sum about the match. Tap the right answer before time runs out.',
  'Merk dir die markierten Mitspieler ({n})': 'Remember the marked teammates ({n})', 'Behalte sie im Blick …': 'Keep your eyes on them …', 'Tippe deine {n} Mitspieler an!': 'Tap your {n} teammates!',
  'Alle gefunden!': 'Found them all!', 'Falscher Spieler': 'Wrong player', 'Durchgang {a}/{b}': 'Round {a}/{b}',
  'Grün: tippen. Gelb und Rot: nicht tippen!': 'Green: tap. Yellow and red: do not tap!', 'Zu früh getippt': 'Tapped too early', 'Rote Fahne: nicht tippen': 'Red flag: do not tap', 'Gelbe Fahne: nicht tippen': 'Yellow flag: do not tap',
  'Wo landet der Ball? Tippe auf die Stelle am Boden.': 'Where will the ball land? Tap the spot on the ground.', 'Zu spät getippt': 'Tapped too late', 'Daneben geschätzt': 'Wrong guess',
  'Ball': 'Ball', 'Schuh': 'Boot', 'Schau auf die Mitte': 'Look at the centre', 'Wo war dein Mitspieler?': 'Where was your teammate?', 'Falsche Stelle': 'Wrong spot',
  'Und was war in der Mitte?': 'And what was in the centre?', 'Mitte falsch erkannt': 'Centre not recognised', 'Blick {a}/{b}': 'Glance {a}/{b}',
  'TEAM': 'TEAM', 'NUMMER': 'NUMBER', 'Unser Team': 'Our team', 'Gegner': 'Opponent', 'Unter 5': 'Under 5', 'Über 5': 'Over 5',
  'Sortiere nach der Regel oben': 'Sort by the rule at the top', 'Regel: {r}': 'Rule: {r}', 'Falsches Team': 'Wrong team',
  'Wie viele Tore insgesamt?': 'How many goals in total?', 'Nachspielzeit: Welche Minute am Ende?': 'Stoppage time: which minute at the end?', 'Wie viele Tore Vorsprung?': 'How many goals ahead?',
  'In welcher Minute ist das?': 'Which minute is that?', 'Wie viele Minuten der 2. Halbzeit sind gespielt?': 'How many minutes of the second half have been played?',
  'Sieg 3 Punkte, Unentschieden 1: Wie viele Punkte?': 'Win 3 points, draw 1: how many points?', 'Spieler mal Schüsse: Wie viele Schüsse insgesamt?': 'Players times shots: how many shots in total?',
  'Tippe das richtige Ergebnis': 'Tap the right answer', 'Falsch gerechnet': 'Wrong answer', 'Links mit links, rechts mit rechts tippen': 'Tap left with your left hand, right with your right',
  'Auge-Hand und Reaktion': 'Hand-eye and reaction', 'Gedächtnis und Denken': 'Memory and thinking',
  /* Kopftraining und Profil */
  'Kopftraining': 'Brain training', 'Kopf-Profil': 'Brain profile', 'Kopf-Profil öffnen': 'Open brain profile', 'Kopftraining starten': 'Start brain training',
  'Deine Stufen in sechs Fähigkeiten. Jedes Mini-Spiel übt eine davon.': 'Your levels in six skills. Every mini-game trains one of them.',
  'heute': 'today', 'vor einer Woche': 'a week ago', 'Diese Woche': 'This week', 'Fähigkeiten': 'Skills', 'Stufe {n}': 'Level {n}',
  'Fortschritt zur nächsten Stufe: {p} %': 'Progress to the next level: {p} %',
  '{s}: 1 Stufe höher': '{s}: 1 level up', '{s}: {n} Stufen höher': '{s}: {n} levels up',
  'Reaktion beim Schiri-Pfiff: {p} % schneller als letzte Woche ({a} ms statt {b} ms)': "Reaction at Referee's whistle: {p} % faster than last week ({a} ms instead of {b} ms)",
  'Reaktion beim Schiri-Pfiff: {a} ms (letzte Woche {b} ms)': "Reaction at Referee's whistle: {a} ms (last week {b} ms)",
  'Reaktion beim Schiri-Pfiff: im Schnitt {a} ms': "Reaction at Referee's whistle: {a} ms on average",
  '{n} Übungen · etwa 3 Minuten · {c} Münzen': '{n} exercises · about 3 minutes · {c} coins', 'Heute im Fokus: {a} und {b}': 'Today’s focus: {a} and {b}',
  'Heute geschafft. Serie: {d} in Folge.': 'Done for today. Streak: {d} in a row.', '1 Tag': '1 day', '{n} Tage': '{n} days',
  'Serie: {d} in Folge. Trainiere heute, damit sie weiterläuft.': 'Streak: {d} in a row. Train today to keep it going.',
  'Starte deine Serie: jeden Tag ein kurzes Training.': 'Start your streak: a short session every day.',
  'Diese Woche keine neue Stufe. Mit dem Kopftraining geht es schneller voran.': 'No new level this week. Brain training gets you there faster.',
  'Nach einer Woche siehst du hier, was sich verbessert hat.': 'After a week you will see here what has improved.',
  'Trainings: {a} · Serie: {b} · Beste Serie: {c}': 'Sessions: {a} · Streak: {b} · Best streak: {c}',
  'Zeit um': 'Time up', 'Kopftraining · Übung {a} von {b}': 'Brain training · Exercise {a} of {b}', '{r}. Weiter mit der nächsten Übung': '{r}. On to the next exercise',
  'Kopftraining heute': 'Brain training today', 'Kopftraining geschafft': 'Brain training done', 'Training beendet': 'Training ended',
  '{a} von {b} Übungen geschafft': '{a} of {b} exercises completed', '{s}: Stufe {a} → {b}': '{s}: level {a} → {b}',
  '{s}: Stufe {b}, nächstes Mal wieder leichter': '{s}: level {b}, a bit easier next time', '{s}: Stufe {a}': '{s}: level {a}',
  'Serie: {d} in Folge. Dein Kopf-Profil findest du auf der Startseite.': 'Streak: {d} in a row. Your brain profile is on the home screen.',
  'Übung': 'Exercise',
  'Kopftraining und Profil': 'Brain training and profile',
  'Das Kopftraining übt jeden Tag in drei Minuten deine schwächsten Fähigkeiten: Reaktion, Auge-Hand, Timing, Gedächtnis, Konzentration und Denken. Die Übungen werden mit dir schwerer. Im Kopf-Profil siehst du deine Stufen und was sich in der Woche verbessert hat.': 'Brain training spends three minutes a day on your weakest skills: reaction, hand-eye, timing, memory, concentration and thinking. The exercises get harder as you improve. Your brain profile shows your levels and what improved this week.',
  'Zwei-Hand-Modus': 'Two-hand mode',
  'Beim Zielschuss kommen die Bälle paarweise: links tippst du mit der linken Hand, rechts mit der rechten. Das übt beide Hände gleichzeitig.': 'In Target shot the balls come in pairs: tap the left one with your left hand and the right one with your right. This trains both hands at once.',
  'Alle 23 Mini-Spiele gespielt': 'Played all 23 mini-games', 'Erste Einheit': 'First session', 'Ein Kopftraining abschließen': 'Finish a brain training session',
  'Wochenserie': 'Week streak', '7 Tage in Folge trainieren': 'Train 7 days in a row', 'Trainingsweltmeister': 'Training champion', '30 Kopftrainings abschließen': 'Finish 30 brain training sessions',
  'Rundum stark': 'Strong all round', 'Alle Fähigkeiten auf Stufe 5': 'Every skill at level 5', 'Kopfmonster': 'Brainiac', 'Eine Fähigkeit auf Stufe 10': 'One skill at level 10',
  'Neon-Denker': 'Neon thinker', 'Leuchtlila für 7 Tage Kopftraining in Folge.': 'Glowing purple for 7 days of brain training in a row.'
});

/* Beispiele, Eins gegen Eins, Torwart-Reflex, Spieler gestalten, mehrere Spieler */
Object.assign(EN, {
  'Ein Ball erscheint, ein gelber Ring zieht sich um ihn zusammen.': 'A ball appears and a yellow ring closes in around it.',
  'Tippe den Ball an, solange der Ring noch weit ist.': 'Tap the ball while the ring is still wide.',
  'Rote Karten nie antippen.': 'Never tap red cards.',
  'Punkte auf dem Feld leuchten nacheinander auf: 1, 2, 3.': 'Spots on the pitch light up one after another: 1, 2, 3.',
  'Danach tippst du sie in derselben Reihenfolge: 1, 2, 3.': 'Then tap them in the same order: 1, 2, 3.',
  'Leg den Finger auf den Ball.': 'Put your finger on the ball.',
  'Zieh mit, wohin er rollt, bis die Zeit abläuft. Nicht loslassen.': 'Follow it wherever it rolls until time runs out. Do not let go.',
  'Trikots in deiner Farbe sind deine Mitspieler.': 'Shirts in your colour are your teammates.',
  'Tippe nur die in deiner Farbe an.': 'Tap only the ones in your colour.',
  'Trikots in anderen Farben: Finger weg.': 'Shirts in other colours: hands off.',
  'Die Tafel zeigt zum Beispiel 7, dann 3, dann 9.': 'The board shows, for example, 7, then 3, then 9.',
  'Danach tippst du 7, 3, 9.': 'Then you tap 7, 3, 9.',
  'Oben wird eine Farbe gezeigt, zum Beispiel Blau.': 'A colour is shown at the top, for example blue.',
  'Tippe nur blaue Trikots an.': 'Tap only blue shirts.',
  'Wird eine neue Farbe gezeigt, gilt ab dann nur die.': 'When a new colour is shown, only that one counts from then on.',
  'Die Abwehrkette wandert hin und her.': 'The defensive line moves back and forth.',
  'Tippe, wenn die Lücke genau zwischen Ball und Mitspieler steht.': 'Tap when the gap is right between the ball and your teammate.',
  'Der Torwart springt nach links.': 'The keeper dives to the left.',
  'Tippe schnell auf die rechte Seite.': 'Quickly tap the right side.',
  'Springt er nicht richtig, sondern täuscht nur an: warten.': 'If he only fakes the dive: wait.',
  'Pfeile erscheinen nacheinander auf der Tafel.': 'Arrows appear on the board one after another.',
  'Danach tippst du dieselben Pfeile in derselben Reihenfolge.': 'Then you tap the same arrows in the same order.',
  'Felder leuchten nacheinander auf, zum Beispiel 2, 4, 1.': 'Pads light up one after another, for example 2, 4, 1.',
  'Danach tippst du 2, 4, 1.': 'Then you tap 2, 4, 1.',
  'Zwei Mitspieler leuchten kurz auf.': 'Two teammates light up briefly.',
  'Dann laufen alle durcheinander. Lass die zwei nicht aus den Augen.': 'Then everyone runs around. Keep your eyes on those two.',
  'Wenn alle stehen, tippst du die zwei an.': 'When everyone stops, tap those two.',
  'Grüne Fahne: sofort irgendwo aufs Feld tippen.': 'Green flag: tap anywhere on the pitch right away.',
  'Gelbe Fahne: nicht tippen, abwarten.': 'Yellow flag: do not tap, wait.',
  'Rote Fahne: nicht tippen, abwarten.': 'Red flag: do not tap, wait.',
  'Der Ball fliegt los und verschwindet mitten im Flug.': 'The ball takes off and disappears in mid-air.',
  'Tippe auf die Stelle am Boden, an der er landet.': 'Tap the spot on the ground where it will land.',
  'Schau auf die Mitte des Felds.': 'Look at the centre of the pitch.',
  'Am Rand blitzt kurz ein Mitspieler auf.': 'A teammate flashes up briefly at the edge.',
  'Danach tippst du die Stelle, an der er war.': 'Then tap the spot where he was.',
  'Regel TEAM: Trikot in deiner Farbe? Dann „Unser Team“ tippen.': 'Rule TEAM: shirt in your colour? Then tap "Our team".',
  'Regel NUMMER: Nummer 8? Dann „Über 5“ tippen.': 'Rule NUMBER: number 8? Then tap "Over 5".',
  'Die Regel oben wechselt. Schau vor jedem Tipp hin.': 'The rule at the top changes. Check it before every tap.',
  'Die Tafel zeigt zum Beispiel 12′ + 5.': 'The board shows, for example, 12′ + 5.',
  'Tippe das Ergebnis: 17′.': 'Tap the result: 17′.',
  'Eins gegen Eins': 'One on one',
  'Steuere deinen Spieler mit dem Finger und schieß den Ball ins Tor oben. Der Computer verteidigt und greift an. Ein Gegentor kostet dich den Ball.': 'Steer your player with your finger and shoot the ball into the goal at the top. The computer defends and attacks. Conceding a goal makes you drop the ball.',
  'Tippe oder wische aufs Feld: Dein Spieler läuft dorthin.': 'Tap or swipe on the pitch: your player runs there.',
  'Lauf in den Ball, dann fliegt er. Je schneller, desto fester.': 'Run into the ball to shoot. The faster you run, the harder the shot.',
  'Triff das Tor oben und pass auf dein Tor unten auf.': 'Score in the goal at the top and guard your goal at the bottom.',
  'Torwart-Reflex': 'Keeper reflex',
  'Du bist der Torwart. Wische, um die Handschuhe zu bewegen, und halte jeden Ball. Die Schüsse werden schneller und haben immer mehr Effet.': 'You are the keeper. Swipe to move your gloves and save every ball. The shots get faster and curl more and more.',
  'Wische nach links und rechts: Die Handschuhe folgen.': 'Swipe left and right: the gloves follow.',
  'Halte jeden Ball. Er kommt immer schneller zurück.': 'Save every ball. It comes back faster each time.',
  'Bälle mit Effet ziehen zur Seite. Geh mit!': 'Balls with spin curl to the side. Move with them!',
  'Kreisliga': 'Sunday league', 'Profiliga': 'Pro league', 'Weltklasse': 'World class',
  'Gegner: {n} · Lauf in den Ball!': 'Opponent: {n} · Run into the ball!',
  'Gegentor': 'Goal conceded', 'Du': 'You', 'Anstoß': 'Kick-off', 'KI': 'CPU',
  'Wische, um die Handschuhe zu bewegen': 'Swipe to move the gloves', 'Ball im Tor': 'Ball in the net',
  'Beispiel': 'Example', 'Beispiel zeigen': 'Show example',
  'Vorschau': 'Preview', 'Vorschau deines Spielers': 'Preview of your player',
  'Neuer Spieler! Gestalte deine Figur. Du siehst jede Änderung sofort.': 'New player! Design your figure. You see every change right away.',
  'Willkommen bei KickMind! Gestalte zuerst deinen Spieler. Du siehst jede Änderung sofort. Alles lässt sich später ändern.': 'Welcome to KickMind! First design your player. You see every change right away, and you can change everything later.',
  'Figur, Frisur und Farben': 'Figure, hairstyle and colours', 'Gestalten': 'Design',
  'Spieler wechseln': 'Switch player', 'Spieler hinzufügen': 'Add player', 'Spieler wechseln oder hinzufügen': 'Switch or add player',
  'Spieler {a} von {b} auf diesem Gerät': 'Player {a} of {b} on this device',
  '★ {s} · {c} Münzen': '★ {s} · {c} coins', 'spielt gerade': 'playing now',
  '{n} löschen': 'Delete {n}', 'Löschen': 'Delete',
  '{n} mit Karriere, Münzen und Kopf-Profil löschen? Das lässt sich nicht rückgängig machen.': 'Delete {n} with career, coins and brain profile? This cannot be undone.',
  'Alle 6 Plätze sind belegt. Lösche einen Spieler, um Platz zu schaffen.': 'All 6 slots are taken. Delete a player to make room.',
  'Der Wechsel hat nicht geklappt. Ist der Speicher voll?': 'Switching did not work. Is the storage full?',
  'Hallo {n}!': 'Hi {n}!', 'Wer spielt?': "Who's playing?",
  '{n} spielt gerade. {a} von {b} Plätzen belegt.': '{n} is playing. {a} of {b} slots taken.',
  'Bis zu 6 Spieler auf diesem Gerät. Jeder hat eigene Figur, Karriere, Münzen und Kopf-Profil. Die Vollversion gilt für alle.': 'Up to 6 players on this device. Each has their own figure, career, coins and brain profile. The full version counts for everyone.',
  '+ Neuer Spieler': '+ New player',
  'Der Code enthält Münzen, Sterne, Kabine, Kopf-Profil und deinen Spieler. Kopiere ihn, um auf einem anderen Gerät weiterzuspielen.': 'The code contains coins, stars, locker room, brain profile and your player. Copy it to continue on another device.',
  'Füge einen Code ein. Der Stand dieses Spielers wird dabei ersetzt.': "Paste a code. This player's progress will be replaced.",
  'Löscht Münzen, Sterne, gekaufte Sachen und das Kopf-Profil dieses Spielers. Andere Spieler auf dem Gerät bleiben, wie sie sind.': "Deletes this player's coins, stars, bought items and brain profile. Other players on the device stay as they are."
});


/* TestFlight-Runde 2: neue Mini-Spiele, Ereignisse, Album, Elternbereich */
Object.assign(EN, {
  'Grüne Fahne mit Haken: sofort irgendwo aufs Feld tippen.': 'Green flag with a tick: tap anywhere on the pitch right away.',
  'Gelbe Fahne mit Kreuz: nicht tippen, abwarten.': 'Yellow flag with a cross: don\'t tap, wait.',
  'Rote Fahne mit Kreuz: nicht tippen, abwarten.': 'Red flag with a cross: don\'t tap, wait.',
  'Abseitsfalle': 'Offside Trap',
  'Beim Pass friert das Bild ein. Steht der markierte Stürmer näher am Tor als der letzte Abwehrspieler? Dann ist es Abseits. Der Torwart zählt hier nicht mit. Entscheide schnell!': 'The picture freezes at the pass. Is the marked striker closer to the goal than the last defender? Then it\'s offside. The keeper doesn\'t count here. Decide quickly!',
  'Das Bild bleibt stehen, sobald der Ball gespielt wird.': 'The picture freezes as soon as the ball is played.',
  'Schau auf den Stürmer mit dem gelben Ring und den letzten Abwehrspieler.': 'Look at the striker with the yellow ring and the last defender.',
  'Ist der Stürmer weiter vorn als der Abwehrspieler: „Abseits“ tippen, sonst „Kein Abseits“.': 'Striker further forward than the defender: tap "Offside", otherwise "Not offside".',
  'Freistoß': 'Free Kick',
  'Wische vom Ball nach oben und mach dabei eine Kurve. Der Ball fliegt genau diese Kurve, um die Mauer herum. Ziel ist die helle Ecke. Später kommen Wind, eine springende Mauer und kleinere Ecken dazu.': 'Swipe up from the ball in a curve. The ball flies exactly that curve, around the wall. Aim for the bright corner. Later come wind, a jumping wall and smaller corners.',
  'Wische nach oben in einem Bogen, an der Mauer vorbei.': 'Swipe up in an arc, past the wall.',
  'Triff die helle Ecke. Bei Wind ein Stück dagegen zielen.': 'Hit the bright corner. In wind, aim a little against it.',
  'Doppelpass': 'One-Two',
  'Dein Mitspieler spielt den Ball immer wieder zurück. Tippe genau, wenn er bei dir ankommt, dann ist der Ring grün. Achtung: Das Tempo wechselt!': 'Your teammate keeps playing the ball back. Tap exactly when it reaches you, when the ring is green. Watch out: the tempo changes!',
  'Der Ball kommt vom Mitspieler zu dir.': 'The ball comes from your teammate to you.',
  'Tippe, wenn der Ring an deinem Fuß klein und grün ist.': 'Tap when the ring at your foot is small and green.',
  'Bei „Schneller!“ oder „Langsamer!“ ändert sich der Takt.': 'At "Faster!" or "Slower!" the beat changes.',
  'Trikot-Paare': 'Shirt Pairs',
  'Am Anfang siehst du kurz alle Karten. Dann deckst du immer zwei auf und suchst gleiche Trikots mit gleicher Nummer. Später werden Karten vertauscht, also gut hinschauen!': 'At the start you briefly see all cards. Then turn over two at a time and find matching shirts with the same number. Later cards get swapped, so watch closely!',
  'Alle Karten werden kurz gezeigt. Merk dir, wo welches Trikot liegt.': 'All cards are shown briefly. Remember where each shirt is.',
  'Tippe zwei Karten an. Gleiches Trikot und gleiche Nummer: Paar gefunden.': 'Tap two cards. Same shirt and same number: pair found.',
  'Werden Karten getauscht, folge ihnen mit den Augen.': 'When cards are swapped, follow them with your eyes.',
  'Dribbel-Parcours': 'Dribble Course',
  'Zieh den Ball mit dem Finger durch die Hütchen-Tore, der Reihe nach von 1 an. Hütchen nicht berühren! Der Ball folgt deinem Finger mit etwas Verzögerung.': 'Drag the ball with your finger through the cone gates, in order from 1. Don\'t touch the cones! The ball follows your finger with a little delay.',
  'Leg den Finger aufs Feld, der Ball rollt hinterher.': 'Put your finger on the pitch, the ball rolls after it.',
  'Fahre von unten durch Tor 1, dann Tor 2 und so weiter.': 'Go up through gate 1, then gate 2 and so on.',
  'Hütchen nicht berühren.': 'Don\'t touch the cones.',
  'Steht der markierte Stürmer im Abseits?': 'Is the marked striker offside?',
  'Abseits': 'Offside', 'Kein Abseits': 'Not offside', 'Das war Abseits': 'That was offside', 'Das war kein Abseits': 'That wasn\'t offside', 'Standbild': 'Freeze frame',
  'Wische eine Kurve um die Mauer in die helle Ecke': 'Swipe a curve around the wall into the bright corner',
  'In die Mauer': 'Into the wall', 'Gehalten': 'Saved', 'Vorbei': 'Wide', 'Wind': 'Wind',
  'Wische vom Ball nach oben, mit Kurve': 'Swipe up from the ball, with a curve',
  'Tippe, wenn der Ball bei dir ankommt': 'Tap when the ball reaches you',
  'Schneller!': 'Faster!', 'Langsamer!': 'Slower!', 'Pass verpasst': 'Pass missed', 'Mitspieler': 'Teammate',
  'Merken!': 'Remember!', 'Fehlversuche frei: {n}': 'Free misses left: {n}', 'Jetzt kostet jeder Fehlversuch': 'Every miss counts now',
  'Aufpassen: Karten werden getauscht!': 'Watch out: cards are being swapped!', 'Falsches Paar': 'Wrong pair',
  'Zieh den Ball durch die Tore 1, 2, 3 …': 'Drag the ball through gates 1, 2, 3 …', 'Stark! Nächster Parcours …': 'Great! Next course …', 'Hütchen berührt': 'Cone touched',
  'Üben': 'Practice', 'Üben · Durchgang {a} von {b}': 'Practice · Go {a} of {b}', 'Üben beendet': 'Practice over',
  '{g}: {a} von {b} Durchgängen geschafft': '{g}: {a} of {b} goes completed',
  'Verlauf der letzten zwei Wochen': 'Last two weeks', '{g} üben, Gegner: {t}': 'Practise {g}, opponent: {t}', '{g} üben': 'Practise {g}',
  'Tippe auf ein Mini-Spiel, um es direkt zu üben.': 'Tap a mini-game to practise it directly.',
  'Mehr Mini-Spiele zum Üben findest du im Kopf-Profil.': 'You\'ll find more mini-games to practise in your brain profile.',
  'gesammelt': 'collected', 'Noch offen': 'Not yet', 'Sammelalbum': 'Sticker Album', '{a} von {b} Stickern': '{a} of {b} stickers',
  'Neue Sticker im Album: {s}.': 'New stickers in your album: {s}.',
  'Mini-Spiele': 'Mini-games', 'Pokale': 'Cups', 'Spieltage': 'Matchdays', 'Einmal geschafft': 'Completed once', 'Pokalspiel gewonnen': 'Cup match won',
  'Derbysieger': 'Derby Winner', 'Regenkämpfer': 'Rain Fighter', 'Nachspielzeit-Held': 'Stoppage-Time Hero',
  'Ein Derby gewonnen': 'Won a derby', 'Ein Regenspiel gewonnen': 'Won a rain match', 'Eine Bonusrunde geschafft': 'Completed a bonus round', 'Stufe 5 erreicht': 'Reached level 5',
  'Trainer: „{s}“': 'Coach: "{s}"',
  'Drei Sterne! So spielt ein Profi.': 'Three stars! That\'s how a pro plays.', 'Perfekter Spieltag. Ich bin sprachlos.': 'Perfect matchday. I\'m speechless.', 'Das kommt in die Zusammenfassung!': 'That\'s going in the highlights!',
  'Gewonnen! Den nächsten Stern holen wir auch noch.': 'Won! We\'ll get the next star too.', 'Sieg ist Sieg. Stark gekämpft!': 'A win is a win. Great fight!', 'Gut gemacht. Mit ruhiger Hand klappt es noch genauer.': 'Well done. With a steady hand it gets even more precise.',
  'So knapp! Nur ein Mini-Spiel hat gefehlt.': 'So close! Just one mini-game short.', 'Fast geschafft. Gleich nochmal, du hast es drauf.': 'Almost there. Again right away, you\'ve got this.',
  'Kopf hoch! Jeder Profi hat mal klein angefangen.': 'Chin up! Every pro started small.', 'Ruhig bleiben, genau hinschauen. Du schaffst das.': 'Stay calm, look closely. You can do it.', 'Schau dir das Beispiel noch einmal an, dann klappt es.': 'Look at the example again, then it\'ll work.',
  'Neuer Rekord! Das schreibe ich an die Taktiktafel.': 'New record! I\'m writing that on the tactics board.', 'Rekord! Die Zuschauer stehen auf.': 'Record! The crowd is on its feet.',
  'Schöne Serie. Wie weit kommst du noch?': 'Nice streak. How far can you go?', 'Saubere Ballkontakte. Weiter so!': 'Clean touches. Keep it up!',
  'Gut trainiert. Morgen geht es weiter.': 'Good training. More tomorrow.', 'Starke Einheit! Deine Serie wächst.': 'Strong session! Your streak is growing.',
  'Üben lohnt sich. Noch eine Runde?': 'Practice pays off. One more go?', 'Mit jeder Runde wird es leichter.': 'It gets easier with every go.',
  'Highlight! Das Publikum tobt.': 'Highlight! The crowd goes wild.', 'Was für ein Auftritt!': 'What a performance!', 'Highlights sind schwer. Nochmal versuchen!': 'Highlights are tough. Try again!',
  'Tages-Challenge geschafft. Bis morgen!': 'Daily challenge done. See you tomorrow!',
  'Du spielst schon {m} Minuten am Stück. Zeit für eine kurze Pause: Augen ausruhen, etwas trinken, kurz bewegen.': 'You\'ve been playing for {m} minutes in a row. Time for a short break: rest your eyes, have a drink, move a little.',
  'Kurze Pause?': 'Short break?', 'Pause machen': 'Take a break', 'Noch eine Runde': 'One more round',
  'Nachspielzeit · Bonusrunde': 'Stoppage time · Bonus round', 'Nachspielzeit!': 'Stoppage time!',
  '⏱️ Bonusrunde: 30 Münzen extra. Ein Fehler kostet hier nichts, der Sieg bleibt.': '⏱️ Bonus round: 30 extra coins. A mistake costs nothing here, the win stays.',
  'Bonusrunde geschafft!': 'Bonus round done!', 'Bonusrunde vorbei. Der Sieg zählt.': 'Bonus round over. The win counts.', 'Nachspielzeit-Bonus': 'Stoppage-time bonus', 'Derby: doppelte Münzen': 'Derby: double coins',
  '🔥 Derby! Gewinnst du, gibt es doppelte Münzen.': '🔥 Derby! Win it for double coins.', '🌧️ Regenspiel! Die Ziele sind etwas kleiner.': '🌧️ Rain match! The targets are a bit smaller.', '⏱️ Nachspielzeit! Gewinnst du, wartet noch eine Bonusrunde.': '⏱️ Stoppage time! Win and a bonus round awaits.',
  '{m} Min.': '{m} min', '{h} Std. {m} Min.': '{h} h {m} min', 'Spielzeit in den letzten 7 Tagen: {t} an {n} Tagen': 'Play time in the last 7 days: {t} on {n} days', 'Kopftrainings insgesamt: {n}': 'Brain trainings in total: {n}',
  'Pokalsieger!': 'Cup winners!', 'Pausen-Hinweis nach Minuten Spielzeit am Stück': 'Break reminder after minutes of continuous play', 'Pausen-Hinweis': 'Break reminder', 'Wochenrückblick (bleibt auf diesem Gerät)': 'Weekly review (stays on this device)'
});

/* Drei Versuche pro Mini-Spiel, Pass in die Lücke */
Object.assign(EN, {
  'Die Abwehrkette wandert hin und her. Tippe, wenn die Lücke vor dem Ball steht und er durchpasst. Zu früh getippt: Der Pass wird abgefangen. Je mittiger, desto schöner.': 'The defensive line moves back and forth. Tap when the gap is in front of the ball and it fits through. Tap too early and the pass is intercepted. The more central, the better.',
  'Tippe, wenn der Ball durch die Lücke passt. Auf den ersten Stufen leuchtet die Passlinie dann grün.': 'Tap when the ball fits through the gap. On the first levels the passing line lights up green then.',
  'Zu früh getippt: Der Pass wird abgefangen.': 'Tapped too early: the pass is intercepted.',
  'Tippe, wenn die Lücke vor dem Ball steht': 'Tap when the gap is in front of the ball',
  '5 Spieltage ohne Fehler gewinnen': 'Win 5 matchdays without a mistake',
  '{r}. Letzter Versuch!': '{r}. Last try!', '{r}. Noch {n} Versuche': '{r}. {n} tries left',
  'Zeit um. Letzter Versuch!': 'Time\'s up. Last try!', 'Zeit um. Noch {n} Versuche': 'Time\'s up. {n} tries left',
  'Versuche übrig: {n} von {m}': 'Tries left: {n} of {m}', 'Versuche': 'Tries', 'Drei Versuche pro Mini-Spiel': 'Three tries per mini-game',
  'Höchstens 2 Fehler (deine: {n})': 'At most 2 mistakes (yours: {n})',
  'Ein Fehler oder abgelaufene Zeit kostet einen Versuch. Jedes Mini-Spiel hat drei Versuche (grüne Punkte oben rechts). Erst wenn alle weg sind, fällt der Ball.': 'A mistake or running out of time costs a try. Every mini-game has three tries (green dots top right). Only when all are gone does the ball drop.',
  'Ein Spieltag besteht aus mehreren Mini-Spielen. Schaffst du alle, gibt es einen Stern, dazu je einen für hohe Trefferquote und für höchstens 2 Fehler im ganzen Spieltag. Für jeden Kontakt gibt es Münzen, in der Kabine kaufst du davon Schuhe, Bälle und mehr.': 'A matchday is made of several mini-games. Complete them all for a star, plus one each for a high hit rate and for at most 2 mistakes in the whole matchday. Every touch earns coins, which you spend in the locker room on boots, balls and more.'
});

/* ---------- Übersetzen ---------- */
const TR_TPL = Object.keys(EN).filter((k) => k.includes('{')).map((k) => {
  const names = [], lit = k.replace(/\{(\w+)\}/g, '').length;
  const src = k.split(/(\{\w+\})/).map((part) => { const m = /^\{(\w+)\}$/.exec(part); if (m) { names.push(m[1]); return '(.+?)'; } return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('');
  return { re: new RegExp('^' + src + '$'), names, out: EN[k], lit, multi: /[.!?] ./.test(k) };
}).sort((a, b) => b.lit - a.lit);
const HAS_WORD = /[A-Za-zÄÖÜäöüß]{2}/;
function tr(s) {
  if (LANG !== 'en' || typeof s !== 'string' || !HAS_WORD.test(s)) return s;
  const t = s.trim(); if (!t) return s;
  const res = trCore(t, 0);
  return res === t ? s : s.slice(0, s.indexOf(t)) + res + s.slice(s.indexOf(t) + t.length);
}
function trTpl(t, depth, multi) {
  for (const T of TR_TPL) {
    if (T.multi !== multi) continue;
    const m = T.re.exec(t);
    if (m) { const v = {}; T.names.forEach((n, i) => { v[n] = trCore(m[i + 1], depth + 1); }); return T.out.replace(/\{(\w+)\}/g, (x, k) => (v[k] == null ? x : v[k])); }
  }
  return null;
}
/* Reihenfolge: ganzer Text, Symbol vorn, Teile mit „ · “, Vorlagen aus mehreren
   Sätzen, einzelne Sätze, Vorlagen, „Name: Wert“, Satzzeichen am Ende */
function trCore(t, depth) {
  if (EN[t]) return EN[t];
  if (depth > 6 || !HAS_WORD.test(t)) return t;
  const sym = /^([★☆🏆✓○•]\s*)(.+)$/u.exec(t);
  if (sym) return sym[1] + trCore(sym[2], depth + 1);
  if (t.includes(' · ')) return t.split(' · ').map((p) => trCore(p, depth + 1)).join(' · ');
  let r = trTpl(t, depth, true); if (r != null) return r;
  if (/[.!?] ./.test(t)) return t.replace(/([.!?]) /g, '$1\n').split('\n').map((p) => trCore(p, depth + 1)).join(' ');
  r = trTpl(t, depth, false); if (r != null) return r;
  const c = t.indexOf(': ');
  if (c > 0) return trCore(t.slice(0, c), depth + 1) + ': ' + trCore(t.slice(c + 2), depth + 1);
  const p = /^(.*?[^!.…])([!.…]+)$/.exec(t);
  if (p && EN[p[1]]) return EN[p[1]] + p[2];
  return t;
}

/* ---------- Seite übersetzen und beobachten ---------- */
const TR_ATTR = ['aria-label', 'placeholder', 'title'];
function trNode(n) {
  if (n.nodeType === 3) { const v = tr(n.data); if (v !== n.data) n.data = v; return; }
  if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
  for (const a of TR_ATTR) { const o = n.getAttribute(a); if (o) { const v = tr(o); if (v !== o) n.setAttribute(a, v); } }
  if (n.tagName === 'TEXTAREA') return;
  for (let c = n.firstChild; c; c = c.nextSibling) trNode(c);
}
/* Zitat in den Anführungszeichen der Sprache */
const quote = (t) => (LANG === 'en' ? '“' + _t(t) + '”' : '„' + t + '“');
if (LANG === 'en') {
  trNode(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') trNode(m.target);
      else if (m.type === 'attributes') trNode(m.target);
      else for (const n of m.addedNodes) trNode(n);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: TR_ATTR });
}
