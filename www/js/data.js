/* KickMind – feste Daten: Aussehen, Kulissen, Spieltage, Highlights, Kabine */
'use strict';

const LOOKS = {
  jersey: { label: 'Trikot', colors: ['#e63946', '#1f6fd6', '#f2c230', '#25975a', '#7a4fd4', '#f1efe8'], names: ['Rot', 'Blau', 'Gelb', 'Grün', 'Lila', 'Weiß'] },
  shorts: { label: 'Hose', colors: ['#f1efe8', '#1b1f33', '#1f6fd6', '#e63946'], names: ['Weiß', 'Dunkel', 'Blau', 'Rot'] },
  skin:   { label: 'Hautton', colors: ['#f3d2b3', '#e0ac84', '#c68654', '#8d5a35', '#5a3a22'], names: ['Hell', 'Mittelhell', 'Mittel', 'Dunkel', 'Sehr dunkel'] },
  hair:   { label: 'Haare', colors: ['#21160f', '#6b4423', '#d9a441', '#6e7279', '#c2462e', '#9a6338'], names: ['Schwarz', 'Braun', 'Blond', 'Silbergrau', 'Rot', 'Hellbraun'] }
};
const HAIRSTYLES = [['kurz', 'Kurz'], ['buzz', 'Buzzcut'], ['locken', 'Locken'], ['afro', 'Afro'], ['zopf', 'Pferdeschwanz'], ['dutt', 'Dutt'], ['zoepfe', 'Zwei Zöpfe'], ['iro', 'Iro']];
/* Fähigkeiten fürs Kopf-Profil: jedes Mini-Spiel übt genau eine (GAMES[i].skill) */
const SKILLS = [['reaktion', 'Reaktion'], ['augehand', 'Auge-Hand'], ['timing', 'Timing'], ['gedaechtnis', 'Gedächtnis'], ['konzentration', 'Konzentration'], ['denken', 'Denken']];
const SKILL_MAX = 15;
const PARTS = ['foot', 'thigh', 'knee', 'foot2', 'thigh2', 'knee2', 'shoulder', 'head']; /* …2: das andere Bein */
const PART_LABEL = { foot: 'Fuß', thigh: 'Oberschenkel', knee: 'Knie', shoulder: 'Schulter', head: 'Kopf' };

/* ================= Kulissen =================
   need: Sterne insgesamt, ab denen die Kulisse offen ist.
   pro: gehört zur Vollversion (In-App-Kauf); im Browser-Prototyp zum Testen offen.
   sil/three: Lichtstimmung für Silhouette und 3D-Figur.
   scene: Kulissen-Bau, fx: Wetter und Effekte, crowd: Lautstärke des Publikums (0 bis 1). */
const STAGES = [
  { short: 'Bolzplatz', scene: 0, fx: 'none', crowd: 0.15, name: 'Bolzplatz im Viertel', desc: 'Zwischen Zaun und Schotter', need: 0, pro: false,
    sil: { sky: ['#14103a', '#3d2468', '#b9486a', '#ff8a4f', '#ffc46b'], sun: '#ffe2a6', skyline: '#2a1840', ground: ['#2a1631', '#0c0818'], glow: '255,160,90', rim: '#ffb56b', lights: true },
    three: { sky: ['#3d5fa8', '#8fa6d6', '#f6b38a', '#f9d39b'], fog: '#e8b796', near: 14, far: 34, ground: '#b58e66', speck: ['rgba(90,62,38,0.35)', 'rgba(240,215,180,0.3)'], hemi: ['#cfe0ff', '#8a6646', 0.85], sun: ['#ffd7a3', 1.55], exp: 1.05 } },
  { short: 'Waldrand', scene: 1, fx: 'leaves', crowd: 0.25, name: 'Sportplatz am Waldrand', desc: 'Wind in den Bäumen, erste Zuschauer', need: 12, pro: false,
    sil: { sky: ['#173a5e', '#3f7aa3', '#8fc1c9', '#f1d98a', '#ffe9a8'], sun: '#fff1c2', skyline: '#1d3b2c', ground: ['#1f3a22', '#0b160d'], glow: '255,220,140', rim: '#ffe7a8', lights: false },
    three: { sky: ['#4f86c6', '#9cc6e8', '#f3e2b0', '#f7ecc8'], fog: '#cfe3d6', near: 14, far: 36, ground: '#6f9a4c', speck: ['rgba(40,70,30,0.35)', 'rgba(170,210,120,0.3)'], hemi: ['#dff0ff', '#5d7a3c', 0.9], sun: ['#fff0cf', 1.6], exp: 1.05 } },
  { short: 'Stadion', scene: 2, fx: 'flood', crowd: 0.55, name: 'Städtisches Stadion', desc: 'Flutlicht, Tribünen und Fangesänge', need: 30, pro: true,
    sil: { sky: ['#05081a', '#0d1640', '#1e2d6b', '#3a4f9a', '#6d7fc2'], sun: '#c9d6ff', skyline: '#0a0f2a', ground: ['#14301f', '#050c08'], glow: '160,190,255', rim: '#bcd0ff', lights: true },
    three: { sky: ['#070b22', '#14214f', '#2d3f7d', '#4a5f9e'], fog: '#1d2a55', near: 12, far: 30, ground: '#3f7d3c', speck: ['rgba(20,50,20,0.35)', 'rgba(120,190,110,0.25)'], hemi: ['#9fb6ff', '#1c2a1c', 0.6], sun: ['#f3f6ff', 1.9], exp: 1.1 } },
  { short: 'Nationalstadion', scene: 3, fx: 'rain', crowd: 0.75, name: 'Nationalstadion', desc: 'Regen und volle Ränge', need: 52, pro: true,
    sil: { sky: ['#120a2e', '#3a1d6b', '#7b3b8f', '#d4608a', '#ffb070'], sun: '#ffd1a0', skyline: '#1f1240', ground: ['#1d2a1c', '#090d08'], glow: '255,150,120', rim: '#ffc09a', lights: true },
    three: { sky: ['#3a2a7a', '#8a5fb0', '#f08f8f', '#ffc78f'], fog: '#d99aa0', near: 14, far: 34, ground: '#4c8a45', speck: ['rgba(30,60,30,0.35)', 'rgba(150,210,130,0.25)'], hemi: ['#e8d6ff', '#4a3a50', 0.85], sun: ['#ffc8a0', 1.6], exp: 1.05 } },
  { short: 'Final-Arena', scene: 4, fx: 'confetti', crowd: 1, name: 'Final-Arena', desc: 'Konfetti und das lauteste Publikum', need: 76, pro: true,
    sil: { sky: ['#05040f', '#141033', '#2a1f55', '#6b4a2a', '#d4a03a'], sun: '#ffe08a', skyline: '#100b24', ground: ['#1a2414', '#060806'], glow: '255,210,110', rim: '#ffd98a', lights: true },
    three: { sky: ['#0a0820', '#1d1748', '#4a3a5a', '#b88a3c'], fog: '#2a2240', near: 12, far: 30, ground: '#3a7a3a', speck: ['rgba(20,50,20,0.35)', 'rgba(120,190,110,0.25)'], hemi: ['#ffe9b0', '#1a1a10', 0.7], sun: ['#fff2c8', 2.0], exp: 1.1 } }
];

/* ================= Spieltage =================
   games: Indizes in GAMES (minigames.js). Gewonnen ist ein Spieltag, wenn alle Mini-Spiele des Programms geschafft sind.
   Sterne: 1 = Ziel erreicht, +1 Trefferquote ≥ quote, +1 höchstens 2 Fehler. */
const MD_TEMPLATES = [
  { title: 'Aufwärmen', games: [0, 17, 2], hint: 'Auge-Hand und Reaktion' },
  { title: 'Auge-Hand-Training', games: [16, 6, 3], hint: 'Auge-Hand und Timing' },
  { title: 'Kopfarbeit', games: [1, 15, 9], hint: 'Gedächtnis und Denken' },
  { title: 'Gemischtes Training', games: [10, 21, 7, 4], hint: 'Gemischt' },
  { title: 'Tempo-Tag', games: [11, 20, 12, 3], hint: 'Reaktion und Timing' },
  { title: 'Taktik-Tag', games: [8, 18, 14, 5], hint: 'Gedächtnis und Denken' },
  { title: 'Langer Atem', games: [22, 13, 19, 6, 10, 15], hint: 'Alle Arten' },
  { title: 'Pokalspiel', games: [5, 12, 0, 7, 14, 4], hint: 'Alle Arten', pokal: true }
];
STAGES.forEach((s, st) => {
  s.matches = MD_TEMPLATES.map((t, m) => ({
    id: `s${st}m${m}`, st, m, title: t.title, hint: t.hint, games: t.games, pokal: !!t.pokal,
    rounds: t.games.length, lvl: st * 2 + Math.floor(m / 3), quote: Math.min(0.9, 0.75 + st * 0.03)
  }));
});

/* ================= Match in 3D (match.js) =================
   Rivalen je Kulisse. titles: Name jedes Spieltags, lines: ein Spruch je Spieltag */
const RIVALS = [
  { name: 'Toni Turbo', team: 'Die Betonkicker', num: 8, press: 0.9, look: { hair: 'afro', skin: '#8d5a35', hairCol: '#1f1613', acc: { kind: 'band', c: '#ffd23f' } },
    titles: ['Auftakt', 'Rückspiel', 'Staubwolke', 'Unter Druck', 'Tempo-Tag', 'Hitzeschlacht', 'Halbfinale', 'Pokalspiel'],
    style: 'Greift früh an und liebt das Tempo.',
    lines: ['Der Platz gehört uns. Seit immer.', 'Schon wieder du? Mutig.', 'Ich bin schneller als dein Schatten.', 'Heute trage ich die schnellen Schuhe.', 'Meine Oma schießt härter als du. Und die ist gut!', 'Na gut, ihr seid nicht schlecht. Aber wir sind besser.', 'Wenn ihr heute gewinnt, gebe ich ein Eis aus.', 'Um den Platz. Hier und jetzt.'],
    lost: 'Nicht schlecht. Revanche!', won: 'Übt noch ein bisschen, dann kommt ihr wieder.' },
  { name: 'Fiona Finte', team: 'Die Waldkicker', num: 10, feint: 1.6, amp: 1.12, fake: 0.45, gender: 'f', look: { hair: 'zopf', skin: '#f3d2b3', hairCol: '#b4522a', acc: { kind: 'band', c: '#4fe08a' } }, kit: '#1f8f5f',
    titles: ['Waldluft', 'Wurzelpass', 'Blätterwirbel', 'Fuchsjagd', 'Gegenwind', 'Abendsonne', 'Halbfinale', 'Pokalspiel'],
    style: 'Täuscht ständig an. Glaub ihr keine Bewegung.',
    lines: ['Links? Rechts? Rate mal.', 'Du hast nach links geschaut. Falsch!', 'Der Ball ist hier. Oder doch dort?', 'Ich habe heute drei neue Tricks dabei.', 'Sogar die Eichhörnchen fallen auf mich rein.', 'Du lernst schnell. Das wird spannend.', 'Heute keine Tricks. Ehrlich. Vielleicht.', 'Im Pokal zeige ich dir alle auf einmal.'],
    lost: 'Du hast mich durchschaut!', won: 'Schau auf den Ball, nicht auf meine Füße.' },
  { name: 'Mauer-Mika', team: 'FC Stahlhandschuh', num: 1, goalie: true, keeper: 1.16, amp: 0.94, look: { hair: 'buzz', skin: '#e0ac84', hairCol: '#3a2a26', acc: { kind: 'none' } }, kit: '#e07a1f',
    titles: ['Flutlicht an', 'Erste Mauer', 'Volle Ränge', 'Handschuhtag', 'Nachtschicht', 'Dauerdruck', 'Halbfinale', 'Pokalspiel'],
    style: 'Hinter dieser Abwehr steht ein Torwart, der fast alles hält.',
    lines: ['Zu null. Wie immer.', 'Mein Tor ist mein Zimmer. Kein Zutritt!', 'Ich habe Hände wie Bratpfannen.', 'Schieß ruhig. Ich warte.', 'Der letzte Ball, der drin war? Lange her.', 'In die Ecke? Kenne ich schon.', 'Gut, einen hast du gemacht. Aber zwei?', 'Heute halte ich sogar mit geschlossenen Augen.'],
    lost: 'Wie kam der denn rein?', won: 'Mein Kasten bleibt sauber.' },
  { name: 'Bruno Blitz', team: 'Die Sturmvögel', num: 9, press: 0.84, fly: 0.86, beat: 0.93, look: { hair: 'iro', skin: '#f3d2b3', hairCol: '#d9b13b', acc: { kind: 'band', c: '#e0394a' } }, kit: '#7a4fd4',
    titles: ['Regentanz', 'Donnerschuss', 'Rutschpartie', 'Blitzstart', 'Gewitter', 'Sturmwarnung', 'Halbfinale', 'Pokalspiel'],
    style: 'Schießt hart und sofort. Du brauchst schnelle Hände.',
    lines: ['Hörst du das? Das war mein Schuss.', 'Bei Regen werde ich erst richtig schnell.', 'Blinzeln ist verboten.', 'Eins, zwei, Tor.', 'Der Ball hat Angst vor mir.', 'Deine Handschuhe rauchen ja schon.', 'Noch ein Sieg, dann stehen wir im Finale.', 'Heute donnert es.'],
    lost: 'Schneller als der Blitz. Respekt!', won: 'Du hast geblinzelt.' },
  { name: 'Kira Krone', team: 'Die Unbesiegten', num: 7, press: 0.9, feint: 1.3, fake: 0.35, keeper: 1.08, fly: 0.92, beat: 0.96, amp: 0.95, gender: 'f', look: { hair: 'dutt', skin: '#c68654', hairCol: '#1c1a22', acc: { kind: 'band', c: '#ffd23f' } }, kit: '#f3ead2',
    titles: ['Goldregen', 'Im Rampenlicht', 'Königsspiel', 'Kopfsache', 'Nervenprobe', 'Gipfeltreffen', 'Halbfinale', 'Das große Finale'],
    style: 'Kann alles und hat noch nie verloren.',
    lines: ['Hundert Spiele, hundert Siege.', 'Du bist weit gekommen. Weiter geht es nicht.', 'Ich spiele Schach. Mit dem Ball.', 'Die Krone passt nur mir.', 'Man erzählt sich von dir. Zeig, dass es stimmt.', 'Endlich jemand, der mithalten kann.', 'Morgen ist das Finale. Schlaf gut.', 'Heute hebt nur ein Team den Pokal.'],
    lost: 'Die Krone gehört dir. Trag sie gut.', won: 'Komm wieder. Ich mag Gegner, die nicht aufgeben.' }
];
/* Zwei weitere Teams, die nur in der Liga spielen */
const LIGA_TEAMS = [
  { name: 'Rudi Rakete', team: 'SV Kometen', num: 11, amp: 1.1, look: { hair: 'locken', skin: '#e0ac84', hairCol: '#c9682c', acc: { kind: 'none' } }, kit: '#2aa8b8', style: 'Rennt viel und trifft selten.', lines: ['Drei, zwei, eins, Anstoß!', 'Heute landen wir auf Platz eins.', 'Ich habe extra gefrühstückt.'] },
  { name: 'Nora Nacht', team: 'Die Nachteulen', num: 6, feint: 1.2, amp: 1.05, gender: 'f', look: { hair: 'zoepfe', skin: '#8d5a35', hairCol: '#1f1613', acc: { kind: 'band', c: '#b49bff' } }, kit: '#5b4bb0', style: 'Wird mit jeder Minute wacher.', lines: ['Bei Flutlicht spielen wir am besten.', 'Müde? Ich doch nicht.', 'Eulen sehen jeden Fehlpass.'] }
];
/* Szenenfolge je Spieltag und Kulisse: A Angriff, D Doppelpass, E Ecke, T Tor halten,
   X Dribbling, F Freistoß. Ab dem Waldrand kommt je Kulisse etwas dazu. Die Reihenfolge wird
   vor jedem Match neu gemischt (match.js, mische). Halbfinale und Pokalspiel haben zwei
   gleich lange Halbzeiten und werden je Halbzeit gemischt. */
const MATCH_PLAN = [
  ['ATDA', 'DTAEA', 'AETDA', 'DATATE', 'ATXTAD', 'EATDXA', 'ADTEATXATD', 'ATDEXATXAETD'],
  ['XTAD', 'AXTEA', 'DTXAT', 'XATEX', 'ATXDTA', 'EXTADX', 'XTAEDTXATD', 'AXTDTEXATEXD'],
  ['FTAX', 'AFTDX', 'XTFEA', 'DAFTX', 'FTXATE', 'ADTFXA', 'XFTDATEFTX', 'AFTXDTFEATXF'],
  ['TAXFT', 'DTFTA', 'XTATFE', 'TFDTXA', 'ATXTFD', 'FTETAX', 'TXAFTDEXTA', 'TAXTFDTEXAFT'],
  ['AXTFD', 'FTXAE', 'DTXTFA', 'XFTATE', 'ATFXTD', 'FXTDTAE', 'XTFADTXEFT', 'AXTFDTXFETAT']
];
/* Halbfinale und Pokalspiel: mit Steuerknopf ein freies Spiel am Stück (spiel.js), beim Wischen Szenen mit zwei Halbzeiten */
const LANG_AB = 6;
/* Freies Spiel: Stärke der Gegner je Kulisse (0 Leicht, 1 Mittel, 2 Schwer) und erlaubte Gegentore für den zweiten Stern */
const freiStufe = (st, m) => Math.min(2, st * 0.42 + (m - LANG_AB) * 0.2), FREI_GEGEN = 2;
/* Orte für Freundschaftsspiele. 0: Rasen, die Kulisse des Rivalen. Käfig und Halle haben rundum eine Bande (spiel.js, orte.js).
   W: halbe Breite, L: Länge in m, prall: Tempo nach dem Aufprall, rollen: Bremse des Balls, ton: Tonhöhe der Bande in Hz, tw: Torhüter schneller, weil aus kürzerer Entfernung geschossen wird, crowd und st: Publikum (klang.js) */
const ORTE = [
  { name: 'Rasen' },
  { name: 'Käfig', scene: 5, W: 8.5, L: 28, prall: 0.78, rollen: 3, ton: 520, tw: 1.3, crowd: 0.3, st: 0 },
  { name: 'Halle', scene: 6, W: 9.5, L: 32, prall: 0.84, rollen: 2.2, ton: 300, tw: 1.2, crowd: 0.45, st: 2, pro: true }
];
/* Freundschaftsspiel: Stufen und Münzen je Sieg. Wenige, damit sich die Karriere mehr lohnt */
const FREUND_STUFEN = ['Leicht', 'Mittel', 'Schwer'], FREUND_COINS = [5, 10, 15];
/* Kurze Info vor jeder Aufgabe im Match */
const SCENE_INFO = {
  A: [['👀', 'Wische nach links und rechts, bis du einen freien Mitspieler siehst.'], ['👉', 'Wische zu ihm, sobald kein Gegner im Weg steht.'], ['⚽', 'Vor dem Tor: Ziehen zum Zielen, loslassen zum Schießen.']],
  D: [['🔁', 'Der Ball fliegt zwischen dir und deinem Mitspieler hin und her.'], ['🟢', 'Der Kreis am Fuß wird grün? Dann tippe sofort auf den Bildschirm.'], ['⏳', 'Solange er gelb ist, ist es noch zu früh.']],
  E: [['👀', 'Kreise auf dem Feld leuchten nacheinander auf: 1, 2, 3.'], ['👆', 'Danach tippst du sie in derselben Reihenfolge an.'], ['⚽', 'Stimmt alles, kommt die Flanke und du schießt aufs Tor.']],
  T: [['🧤', 'Du stehst im Tor, ein Gegner schießt.'], ['👉', 'Wische in die Ecke, in die der Ball fliegt.'], ['⚠️', 'Manche täuschen einen Schuss nur an. Warte, bis der Ball fliegt.']],
  X: [['👀', 'Ein Gegner nach dem anderen stellt sich dir in den Weg.'], ['👉', 'Macht er einen Schritt zur Seite, wische auf die andere Seite.'], ['⚽', 'Bist du an allen vorbei, schießt du aufs Tor.']],
  F: [['🧱', 'Eine Mauer steht zwischen dir und dem Tor.'], ['🎯', 'Ziehen zum Zielen, loslassen zum Schießen.'], ['🌀', 'Ziehst du im Bogen, fliegt der Ball um die Mauer herum.']],
  P: [['🎯', 'Zieh mit dem Finger, um zu zielen.'], ['👀', 'Der Torwart verlagert sein Gewicht. Lehnt er sich nach links, ist rechts frei.'], ['⚽', 'Loslassen heißt schießen.']],
  Q: [['🧤', 'Jetzt schießt der Gegner, du hältst.'], ['👉', 'Wische in die Ecke, in die der Ball fliegt.']]
};
/* Mit Steuerknopf wird der Angriff frei gespielt */
const SCENE_INFO_STICK = {
  A: [['🕹️', 'Links läufst du. Roter Kreis? Dort grätscht der Gegner hin: Lauf drum herum oder halte „Trick“ und lenk zur Seite.'], ['👉', '„Pass“ spielt zum Mitspieler, auf den der Pfeil zeigt.'], ['⚡', '„Sprint“ halten macht dich schneller, solange der Ring voll ist.'], ['⚽', '„Schuss“ halten für mehr Höhe, mit dem Steuerknopf zielen, loslassen.']],
  X: [['🕹️', 'Lauf mit dem Steuerknopf an allen Gegnern vorbei.'], ['🔴', 'Roter Kreis? Dort grätscht der Gegner hin. Lauf drum herum oder trickse ihn aus.'], ['✨', '„Trick“ halten und Steuerknopf zur Seite oder zurück. Steht „Tunnel“ da, nur kurz antippen.'], ['⚽', 'Freie Bahn? „Schuss“ halten, zielen, loslassen.']],
  D: [['🔁', 'Der Ball fliegt zwischen dir und deinem Mitspieler hin und her.'], ['🟢', 'Der Kreis am Fuß wird grün? Dann drück sofort „Pass“.'], ['⏳', 'Solange er gelb ist, ist es noch zu früh.'], ['🕹️', 'Danach läufst du mit dem Steuerknopf zum Tor und schießt.']],
  E: [['👀', 'Kreise auf dem Feld leuchten nacheinander auf: 1, 2, 3.'], ['🕹️', 'Tippe sie in derselben Reihenfolge an oder lauf hinein und bleib in jedem kurz stehen. Durchlaufen zählt nicht.'], ['⚽', 'Stimmt alles, kommt die Flanke. Dann läufst du zum Tor und schießt.']],
  T: [['🧤', 'Du stehst im Tor, ein Gegner schießt.'], ['🕹️', 'Halte den Steuerknopf in die Ecke, in die der Ball fliegt, und drück „Hechten“.'], ['⚠️', 'Manche täuschen einen Schuss nur an. Warte, bis der Ball fliegt.']],
  F: [['🕹️', 'Schieb das Zielkreuz mit dem Steuerknopf und drück „Schuss“.'], ['🌀', '„Schuss“ halten und zur Seite lenken: Der Ball fliegt um die Mauer herum. Loslassen heißt schießen.']],
  P: [['🕹️', 'Schieb das Zielkreuz mit dem Steuerknopf in eine Ecke.'], ['👀', 'Der Torwart verlagert sein Gewicht. Lehnt er sich nach links, ist rechts frei.'], ['⚽', 'Drück „Schuss“ im richtigen Moment.']],
  Q: [['🧤', 'Jetzt schießt der Gegner, du hältst.'], ['🕹️', 'Halte den Steuerknopf in die Ecke, in die der Ball fliegt, und drück „Hechten“.']],
  W: [['🕹️', 'Schieb das Zielkreuz mit dem Steuerknopf zu einem der beiden Löcher.'], ['🎯', 'Das Kreuz schwankt. Drück „Schuss“, wenn es im Loch ist.'], ['⏱️', 'In der Zeitlupe schwankt es weniger, und Grün heißt Treffer.']],
  L: [['🕹️', 'Schieb das Zielkreuz mit dem Steuerknopf zur Latte.'], ['🎯', 'Das Kreuz schwankt. Drück „Schuss“, wenn es genau auf der Latte ist.'], ['⏱️', 'In der Zeitlupe schwankt es weniger, und Grün heißt Treffer.']],
  S: [['🕹️', 'Lenke mit dem Steuerknopf nach links und rechts. Dein Spieler läuft von selbst.'], ['🟡', 'Gelbe Stangen sind das nächste Tor. Führ den Ball genau dazwischen durch.'], ['💥', 'Triffst du eine Stange, wirst du kurz langsamer.']],
  /* Trickschule */
  1: [['👟', 'Lauf auf den Gegner zu, bis er ausholt.'], ['🟢', 'Der rote Kreis erscheint und „Trick“ leuchtet grün: Das ist der richtige Moment.'], ['🕹️', 'Halte „Trick“ und drück den Steuerknopf nach links oder rechts. Der Gegner springt zur falschen Seite.']],
  2: [['👟', 'Lauf auf den Gegner zu, bis er ausholt.'], ['🕹️', 'Leuchtet „Trick“ grün, halte ihn und zieh den Steuerknopf nach unten.'], ['💨', 'Du ziehst den Ball mit der Sohle zurück, der Gegner grätscht ins Leere.']],
  3: [['👟', 'Lauf gerade auf den Gegner zu.'], ['⏳', 'Beim Tunnel ist der Moment kürzer: Erst wenn der Gegner die Beine aufmacht, wird der Knopf gelb und zeigt „Tunnel“.'], ['👆', 'Tipp den Knopf dann kurz an und lauf weiter nach vorn. Der Ball geht durch seine Beine.']]
};
/* Kurze Anleitung der Highlights mit Steuerknopf */
const HL_STICK = {
  torwand: 'Sechs Schüsse auf die Torwand. Schieb das Zielkreuz mit dem Steuerknopf und drück „Schuss“, wenn es in einem Loch ist.',
  latte: 'Fünf Versuche: Schieb das Zielkreuz mit dem Steuerknopf und drück „Schuss“, wenn es auf der Latte ist.',
  slalom: 'Lenke mit dem Steuerknopf durch die Stangentore. Gelb ist immer das nächste. Stangen kosten Zeit.',
  elfer: 'Fünf Elfmeter. Schieb das Zielkreuz mit dem Steuerknopf und drück „Schuss“. In der Zeitlupe zeigt dir Grün, wo der Torwart nicht hinkommt.',
  keeper: 'Jetzt stehst du im Tor. Halte den Steuerknopf in die Ecke, in die der Schuss geht, und drück „Hechten“.'
};
Object.assign(SCENE_INFO, { /* Highlights */
  W: [['👆', 'Halte den Finger auf dem Feld und zieh in Richtung Torwand. Ein Kreuz zeigt, wohin der Ball fliegt.'], ['🎯', 'Das Kreuz schwankt. Lass los, wenn es in einem der beiden Löcher ist.'], ['⏱️', 'In der Zeitlupe schwankt es weniger, und Grün heißt Treffer.']],
  L: [['👆', 'Halte den Finger auf dem Feld und zieh in Richtung Tor. Ein Kreuz zeigt, wohin der Ball fliegt.'], ['🎯', 'Das Kreuz schwankt. Lass los, wenn es genau auf der Latte ist.'], ['⏱️', 'In der Zeitlupe schwankt es weniger, und Grün heißt Treffer.']],
  S: [['👆', 'Leg den Finger aufs Feld und schieb ihn nach links oder rechts. Dein Spieler läuft mit.'], ['🟡', 'Gelbe Stangen sind das nächste Tor. Führ den Ball genau dazwischen durch.'], ['💥', 'Triffst du eine Stange, wirst du kurz langsamer.']]
});
for (const k of [1, 2, 3]) SCENE_INFO[k] = SCENE_INFO_STICK[k]; /* die Trickschule gibt es nur mit Steuerknopf */
const SCENE_NAME = { A: 'Angriff', D: 'Doppelpass', E: 'Ecke', T: 'Tor halten', X: 'Dribbling', F: 'Freistoß', P: 'Elfmeter', Q: 'Elfmeter halten', W: 'Torwandschießen', L: 'Lattenschießen', S: 'Slalomlauf', 1: 'Übersteiger', 2: 'Sohlenzieher', 3: 'Tunnel' };
/* Mini-Spiel, das hinter einer Szene steckt (für Kopf-Profil, Album und Erklärung beim ersten Mal) */
const SCENE_GAME = { A: 6, D: 20, E: 1, T: 17, X: 22, F: 19, P: 19, Q: 17 };
/* Spielzüge, die das Kopftraining freischaltet: je Fähigkeit einer ab Stufe 5 */
const MOVE_LEVEL = 5;
const MOVES = {
  reaktion: ['Lupfer', 'Kommt der Torwart raus, hebst du den Ball über ihn.'],
  augehand: ['Effet', 'Wische beim Schuss im Bogen, und der Ball dreht sich um den Torwart.'],
  timing: ['Turbo-Takt', 'Jedes „Perfekt“ lädt die Zeitlupe doppelt auf.'],
  gedaechtnis: ['Spickzettel', 'Bei der Ecke leuchtet der erste Punkt noch einmal auf.'],
  konzentration: ['Langer Atem', 'Deine Zeitlupe hält länger.'],
  denken: ['Passgespür', 'Zu Beginn siehst du kurz, welche Passwege offen sind.']
};

/* Werte im Match: jede Stufe über der ersten bringt so viele Prozent. Es zählt die beste je erreichte Stufe,
   ein schwacher Tag macht den Spieler also nie schlechter. Text: [mit Steuerknopf, beim Wischen] */
const PERKS = {
  reaktion: ['Antritt', 1.5, 'Du läufst schneller.', 'Du hast mehr Zeit, bis der Gegner da ist.'],
  augehand: ['Schusskraft', 2, 'Dein Ball fliegt schneller, der Torwart kommt schlechter hin.'],
  timing: ['Ballgefühl', 3, 'Beim Doppelpass bleibt der Kreis länger grün.'],
  gedaechtnis: ['Überblick', 3, 'Bei der Ecke hast du mehr Zeit zum Merken und Laufen.'],
  konzentration: ['Ausdauer', 4, 'Du kannst länger sprinten.', 'Deine Zeitlupe hält länger.'],
  denken: ['Passschärfe', 1.5, 'Deine Pässe sind schneller und schwerer abzufangen.']
};

/* ================= Highlights =================
   Nach dem Pokalspiel jeder Kulisse wartet ein Highlight. Sterne zählen mit. */
const HIGHLIGHTS = [
  { kind: 'torwand', name: 'Torwandschießen', type: 'Highlight', hint: 'Sechs Schüsse auf die Torwand. Tippe einmal, um die Richtung festzulegen, und ein zweites Mal für die Höhe. Unten links und oben rechts sind die Löcher.', shots: 6, thr: [1, 2, 4], unit: 'Treffer' },
  { kind: 'latte', name: 'Lattenschießen', type: 'Highlight', hint: 'Fünf Versuche: Wische vom Ball nach oben. Die Richtung bestimmt das Ziel, die Länge des Wischens die Höhe. Triff die Latte!', shots: 5, thr: [1, 2, 4], unit: 'Lattentreffer' },
  { kind: 'slalom', name: 'Slalomlauf', type: 'Highlight', hint: 'Führe den Ball durch die Tore. Lege den Finger aufs Feld und schiebe nach links und rechts. Jedes Tor zählt, Stangen kosten Zeit.', gates: 12, thr: [6, 9, 11], unit: 'Tore' },
  { kind: 'elfer', name: 'Elfmeter schießen', type: 'Highlight', hint: 'Fünf Elfmeter. Tippe auf die Stelle im Tor, auf die du schießen willst. Der Torwart springt, die Ecken sind am sichersten, aber knapp am Pfosten.', shots: 5, thr: [2, 3, 5], unit: 'Tore' },
  { kind: 'keeper', name: 'Elfmeter halten', type: 'Highlight', hint: 'Jetzt stehst du im Tor. Achte auf den Anlauf und tippe die Torecke an, in die der Ball fliegt, bevor er drin ist.', shots: 5, thr: [1, 2, 4], unit: 'Paraden' }
];
/* Kurze Anleitung der Highlights auf der 3D-Bühne */
const HL_3D = {
  torwand: 'Sechs Schüsse auf die Torwand. Zieh zum Zielen und lass los, wenn das Zielkreuz in einem der beiden Löcher ist.',
  latte: 'Fünf Versuche: Zieh zum Zielen und lass los, wenn das Zielkreuz auf der Latte ist.',
  slalom: 'Lenke mit dem Finger durch die Stangentore. Gelb ist immer das nächste. Stangen kosten Zeit.',
  elfer: 'Fünf Elfmeter. Zieh zum Zielen und lass los. In der Zeitlupe zeigt dir Grün, wo der Torwart nicht hinkommt.',
  keeper: 'Jetzt stehst du im Tor. Wische in die Ecke, in die der Schuss geht.'
};
HIGHLIGHTS.forEach((h, st) => { h.id = `s${st}h`; h.st = st; });

/* ================= Kabine =================
   Preise fest, nie zufällig. Münzen gibt es nur durchs Spielen. */
const TIERS = { basis: 'Basis', selten: 'Selten', episch: 'Episch', legende: 'Legendär' };
const SHOP_CATS = [['shoes', 'Schuhe'], ['ball', 'Bälle'], ['kit', 'Trikots'], ['hair', 'Haare'], ['acc', 'Extras'], ['trick', 'Tricks'], ['cheer', 'Jubel']];
const SHOP = [
  { id: 's_classic', cat: 'shoes', name: 'Klassik', price: 0, tier: 'basis', c: '#24252f', a: null, desc: 'Schwarze Schuhe mit Streifen in Trikotfarbe.' },
  { id: 's_white', cat: 'shoes', name: 'Schneeweiß', price: 100, tier: 'basis', c: '#eceae4', a: '#1f6fd6', desc: 'Weiß mit blauem Streifen.' },
  { id: 's_red', cat: 'shoes', name: 'Feuerrot', price: 150, tier: 'basis', c: '#d8342b', a: '#ffffff', desc: 'Rot mit weißem Streifen.' },
  { id: 's_neon', cat: 'shoes', name: 'Neon', price: 400, tier: 'selten', c: '#d7ff2f', a: '#1b1f33', desc: 'Leuchtgelb, nicht zu übersehen.' },
  { id: 's_street', cat: 'shoes', name: 'Straßen-Sneaker', price: 500, tier: 'selten', c: '#f2efe6', a: '#e63946', desc: 'Hoher Schaft, roter Akzent.' },
  { id: 's_retro', cat: 'shoes', name: 'Retro-Leder', price: 600, tier: 'selten', c: '#5b3a22', a: '#e9d9b8', desc: 'Braunes Leder wie früher.' },
  { id: 's_glitter', cat: 'shoes', name: 'Glitzer', price: 1200, tier: 'episch', c: '#b9a3ff', a: '#ffffff', shine: true, desc: 'Schimmert bei jedem Kontakt.' },
  { id: 's_lava', cat: 'shoes', name: 'Lava', price: 2800, tier: 'legende', c: '#2a1210', a: '#ff6a1a', glow: '#ff5a10', desc: 'Glühende Sohlen und Funken in Orange.' },

  { id: 'b_classic', cat: 'ball', name: 'Klassik', price: 0, tier: 'basis', base: '#f7f5ee', patch: '#141418', desc: 'Der Ball vom Bolzplatz.' },
  { id: 'b_blue', cat: 'ball', name: 'Blau-Weiß', price: 100, tier: 'basis', base: '#f7f5ee', patch: '#1f6fd6', desc: 'Weiß mit blauen Flecken.' },
  { id: 'b_retro', cat: 'ball', name: 'Retro-Leder', price: 200, tier: 'basis', base: '#c08a4f', patch: '#6b4423', desc: 'Schwerer Lederball, nur optisch.' },
  { id: 'b_street', cat: 'ball', name: 'Straßenball', price: 450, tier: 'selten', base: '#e2552f', patch: '#1b1b1b', desc: 'Orange und griffig.' },
  { id: 'b_beach', cat: 'ball', name: 'Strandball', price: 500, tier: 'selten', base: '#ffffff', patch: '#e63946', multi: ['#e63946', '#f2c230', '#1f6fd6', '#25975a'], desc: 'Bunt wie im Urlaub.' },
  { id: 'b_neon', cat: 'ball', name: 'Neon', price: 1100, tier: 'episch', base: '#d7ff2f', patch: '#ff2fa8', glow: '#d7ff2f', desc: 'Grellgelb mit pinken Flecken, leuchtet leicht.' },
  { id: 'b_night', cat: 'ball', name: 'Nachtball', price: 1400, tier: 'episch', base: '#bff8ff', patch: '#1d4a6b', glow: '#7ef9ff', desc: 'Leuchtet im Dunkeln, ideal unter Flutlicht.' },
  { id: 'b_comet', cat: 'ball', name: 'Komet', price: 3000, tier: 'legende', base: '#fff3c4', patch: '#d89a1c', glow: '#ffd23f', trail: '#ffb347', desc: 'Goldener Ball mit Feuerschweif.' },

  { id: 'k_plain', cat: 'kit', name: 'Einfarbig', price: 0, tier: 'basis', pattern: 'plain', desc: 'Schlicht in deiner Trikotfarbe.' },
  { id: 'k_stripes', cat: 'kit', name: 'Längsstreifen', price: 150, tier: 'basis', pattern: 'stripes', desc: 'Breite Streifen von oben nach unten.' },
  { id: 'k_hoops', cat: 'kit', name: 'Ringel', price: 200, tier: 'basis', pattern: 'hoops', desc: 'Quergestreift wie früher.' },
  { id: 'k_sash', cat: 'kit', name: 'Schärpe', price: 450, tier: 'selten', pattern: 'sash', desc: 'Ein schräges Band über die Brust.' },
  { id: 'k_half', cat: 'kit', name: 'Zweifarbig', price: 500, tier: 'selten', pattern: 'half', desc: 'Halb Trikotfarbe, halb Kontrast.' },
  { id: 'k_fade', cat: 'kit', name: 'Verlauf', price: 1000, tier: 'episch', pattern: 'fade', desc: 'Fließender Farbverlauf nach unten.' },
  { id: 'k_stars', cat: 'kit', name: 'Sternenhimmel', price: 1300, tier: 'episch', pattern: 'stars', desc: 'Kleine Sterne auf dunklem Grund.' },
  { id: 'k_gold', cat: 'kit', name: 'Gold-Edition', price: 2600, tier: 'legende', pattern: 'gold', c2: '#e8b931', desc: 'Goldene Ringe für die große Bühne.' },

  { id: 'h_none', cat: 'hair', name: 'Eigene Farbe', price: 0, tier: 'basis', c: null, desc: 'Die Haarfarbe aus „Dein Spieler“.' },
  { id: 'h_pink', cat: 'hair', name: 'Pink', price: 200, tier: 'basis', c: '#ff5fa2', desc: 'Knallpink gefärbt.' },
  { id: 'h_blue', cat: 'hair', name: 'Eisblau', price: 200, tier: 'basis', c: '#4fa3ff', desc: 'Kühles Blau.' },
  { id: 'h_platin', cat: 'hair', name: 'Platin', price: 400, tier: 'selten', c: '#f1ecd9', desc: 'Fast weiß gebleicht.' },
  { id: 'h_green', cat: 'hair', name: 'Giftgrün', price: 400, tier: 'selten', c: '#3fd16a', desc: 'Grün wie der Rasen.' },

  { id: 'a_none', cat: 'acc', name: 'Ohne', price: 0, tier: 'basis', kind: 'none', desc: 'Kein Zubehör.' },
  { id: 'a_band', cat: 'acc', name: 'Stirnband', price: 150, tier: 'basis', kind: 'band', c: '#f1efe8', desc: 'Hält Haare und Schweiß aus dem Gesicht.' },
  { id: 'a_wrist', cat: 'acc', name: 'Schweißbänder', price: 250, tier: 'basis', kind: 'wrist', c: '#f1efe8', desc: 'An beiden Handgelenken.' },
  { id: 'a_captain', cat: 'acc', name: 'Kapitänsbinde', price: 600, tier: 'selten', kind: 'captain', c: '#ffd23f', desc: 'Gelbe Binde am linken Arm.' },

  /* Tricks: kommen nach 5 „Perfekt“ in Folge, jeder Trick bringt Bonus-Münzen */
  { id: 't_around', cat: 'trick', name: 'Weltumrundung', price: 0, tier: 'basis', kind: 'around', c: '#7fd1ff', desc: 'Der Fuß kreist einmal um den Ball.' },
  { id: 't_rainbow', cat: 'trick', name: 'Regenbogen', price: 500, tier: 'selten', kind: 'rainbow', c: '#ff8ad8', desc: 'Mit der Hacke von hinten über den Kopf nach vorn.' },
  { id: 't_neck', cat: 'trick', name: 'Nackenstopp', price: 900, tier: 'episch', kind: 'neck', c: '#ffd23f', desc: 'Der Ball bleibt kurz im Nacken liegen.' },
  { id: 't_spin', cat: 'trick', name: 'Pirouette', price: 1600, tier: 'legende', kind: 'spin', c: '#b48cff', desc: 'Ball hoch, einmal um die eigene Achse drehen, weiter.' },

  /* Jubel nach gewonnenem Spieltag, geschafftem Highlight oder neuem Rekord */
  { id: 'j_fist', cat: 'cheer', name: 'Faust hoch', price: 0, tier: 'basis', kind: 'fist', c: '#ffd23f', desc: 'Die Faust in die Luft, ein kleiner Sprung.' },
  { id: 'j_plane', cat: 'cheer', name: 'Flugzeug', price: 300, tier: 'basis', kind: 'plane', c: '#7fd1ff', desc: 'Arme ausbreiten und eine Kurve fliegen.' },
  { id: 'j_bow', cat: 'cheer', name: 'Verbeugung', price: 400, tier: 'basis', kind: 'bow', c: '#f1efe8', desc: 'Höflich verbeugen, wie nach einer Vorstellung.' },
  { id: 'j_heart', cat: 'cheer', name: 'Herz-Hände', price: 600, tier: 'selten', kind: 'heart', c: '#ff5f7e', desc: 'Mit den Händen ein Herz über dem Kopf.' },
  { id: 'j_dance', cat: 'cheer', name: 'Tänzchen', price: 1000, tier: 'episch', kind: 'dance', c: '#3fd16a', desc: 'Hüfte links, Hüfte rechts, Arme im Takt.' },
  { id: 'j_slide', cat: 'cheer', name: 'Knierutscher', price: 2000, tier: 'legende', kind: 'slide', c: '#ff9b4f', desc: 'Auf die Knie, Arme weit auf.' },

  /* Nur über Trophäen zu haben, nicht käuflich */
  { id: 's_gold', cat: 'shoes', name: 'Goldener Schuh', price: 0, trophy: 'rec100', tier: 'legende', c: '#e8b931', a: '#fff3c4', shine: true, desc: 'Für eine Serie von 100 Kontakten.' },
  { id: 'b_star', cat: 'ball', name: 'Sternenball', price: 0, trophy: 'stars_all', tier: 'legende', base: '#1b1f33', patch: '#ffd23f', glow: '#ffd23f', desc: 'Für alle Sterne der Karriere.' },
  { id: 'k_champ', cat: 'kit', name: 'Meister-Trikot', price: 0, trophy: 'final', tier: 'legende', pattern: 'gold', c2: '#e8b931', desc: 'Für den Sieg im Pokalspiel der Final-Arena.' },
  { id: 'j_cup', cat: 'cheer', name: 'Pokal stemmen', price: 0, trophy: 'daily7', tier: 'episch', kind: 'cup', c: '#e8b931', desc: 'Für 7 geschaffte Tages-Challenges.' },
  { id: 'h_brain', cat: 'hair', name: 'Neon-Denker', price: 0, trophy: 'train7', tier: 'episch', c: '#b06bff', desc: 'Leuchtlila für 7 Tage Kopftraining in Folge.' },
  { id: 'a_ziel', cat: 'acc', name: 'Wochen-Stirnband', price: 0, trophy: 'woche3', tier: 'selten', kind: 'band', c: '#ff8a1f', desc: 'Leuchtorange, für 3 Wochenziele.' },
  { id: 's_komet', cat: 'shoes', name: 'Sternschnuppe', price: 0, trophy: 'woche10', tier: 'episch', c: '#1a1f5c', a: '#7ef9ff', glow: '#39d5ff', shine: true, desc: 'Nachtblau mit leuchtendem Streifen, für 10 Wochenziele.' },
  { id: 'k_blitz', cat: 'kit', name: 'Blitz-Trikot', price: 0, trophy: 'woche25', tier: 'legende', pattern: 'blitz', c2: '#ffd23f', desc: 'Goldene Zacken auf der Brust, für 25 Wochenziele.' },
  { id: 'a_auf', cat: 'acc', name: 'Aufsteiger-Binde', price: 0, trophy: 'liga_up', tier: 'selten', kind: 'captain', c: '#3fd16a', desc: 'Grüne Binde für deinen ersten Aufstieg.' },
  { id: 'k_karo', cat: 'kit', name: 'Topliga-Trikot', price: 0, trophy: 'liga_champ', tier: 'legende', pattern: 'karo', desc: 'Karos für den Meister der Topliga.' },
  { id: 'a_medal', cat: 'acc', name: 'Goldmedaille', price: 0, trophy: 'pokal1', tier: 'episch', kind: 'medal', c: '#e8b931', desc: 'Für deinen ersten Pokalsieg.' },
  { id: 'b_pokal', cat: 'ball', name: 'Finalball', price: 0, trophy: 'pokal3', tier: 'legende', base: '#f6d873', patch: '#ffffff', glow: '#e8b931', trail: '#ffe9a3', desc: 'Goldener Endspielball für 3 Pokalsiege.' }
];
/* ================= Trophäen =================
   Erfolge ohne Druck: nichts verfällt, nichts muss täglich erledigt werden. */
const TROPHIES = [
  { id: 'streak10', g: 'Serie', name: 'Warmgespielt', desc: '10 Kontakte in Serie' },
  { id: 'streak25', g: 'Serie', name: 'Ballgefühl', desc: '25 Kontakte in Serie' },
  { id: 'streak50', g: 'Serie', name: 'Klebefuß', desc: '50 Kontakte in Serie' },
  { id: 'rec100', g: 'Serie', name: 'Hundert!', desc: '100 Kontakte in Serie', reward: 's_gold' },
  { id: 'head10', g: 'Serie', name: 'Kopfballstark', desc: '10 Kopfbälle in einem Lauf' },
  { id: 'trick1', g: 'Tricks', name: 'Erster Trick', desc: 'Einen Trick zeigen: am Gegner, mit 3-mal Perfekt im Doppelpass oder 5-mal in Folge in Mini-Spielen' },
  { id: 'tricks25', g: 'Tricks', name: 'Trickkiste', desc: '25 Tricks insgesamt' },
  { id: 'tricks100', g: 'Tricks', name: 'Zauberfuß', desc: '100 Tricks insgesamt' },
  { id: 'md1', g: 'Karriere', name: 'Erster Sieg', desc: 'Einen Spieltag gewinnen' },
  { id: 'clean5', g: 'Karriere', name: 'Ohne Netz', desc: '5 Spieltage ohne Gegentor gewinnen' },
  { id: 'three10', g: 'Karriere', name: 'Sternensammler', desc: '10 Spieltage mit 3 Sternen' },
  { id: 'stars50', g: 'Karriere', name: '50 Sterne', desc: '50 Sterne in der Karriere' },
  { id: 'stars100', g: 'Karriere', name: '100 Sterne', desc: '100 Sterne in der Karriere' },
  { id: 'stars_all', g: 'Karriere', name: 'Alle Sterne', desc: 'Alle Sterne aller Kulissen', reward: 'b_star' },
  { id: 'stage0', g: 'Kulissen', name: 'Bolzplatz-König', desc: 'Alle Spieltage am Bolzplatz gewonnen' },
  { id: 'stage1', g: 'Kulissen', name: 'Waldläufer', desc: 'Alle Spieltage am Waldrand gewonnen' },
  { id: 'stage2', g: 'Kulissen', name: 'Flutlicht-Held', desc: 'Alle Spieltage im Stadion gewonnen' },
  { id: 'stage3', g: 'Kulissen', name: 'Regenspieler', desc: 'Alle Spieltage im Nationalstadion gewonnen' },
  { id: 'stage4', g: 'Kulissen', name: 'Finalist', desc: 'Alle Spieltage in der Final-Arena gewonnen' },
  { id: 'final', g: 'Kulissen', name: 'Meister', desc: 'Das Pokalspiel der Final-Arena gewinnen', reward: 'k_champ' },
  { id: 'venues', g: 'Kulissen', name: 'Weltenbummler', desc: 'In allen fünf Kulissen gespielt' },
  { id: 'hl1', g: 'Highlights', name: 'Showtime', desc: 'Ein Highlight schaffen' },
  { id: 'hl_all', g: 'Highlights', name: 'Alleskönner', desc: 'Alle fünf Highlights schaffen' },
  { id: 'hl3', g: 'Highlights', name: 'Perfekte Show', desc: 'Ein Highlight mit 3 Sternen' },
  { id: 'liga_up', g: 'Liga und Duell', name: 'Aufsteiger', desc: 'In der Liga aufsteigen', reward: 'a_auf' },
  { id: 'liga_champ', g: 'Liga und Duell', name: 'Ligameister', desc: 'Die Topliga gewinnen', reward: 'k_karo' },
  { id: 'pokal1', g: 'Liga und Duell', name: 'Pokalheld', desc: 'Den Pokal gewinnen', reward: 'a_medal' },
  { id: 'pokal3', g: 'Liga und Duell', name: 'Pokalschreck', desc: 'Den Pokal 3-mal gewinnen', reward: 'b_pokal' },
  { id: 'duell1', g: 'Liga und Duell', name: 'Familienkönig', desc: 'Ein Duell gewinnen' },
  { id: 'jong30', g: 'Jonglieren', name: 'Ballkünstler', desc: '30 Kontakte beim Jonglieren' },
  { id: 'jongtask', g: 'Jonglieren', name: 'Kopf und Fuß', desc: '10 Denkaufgaben beim Jonglieren lösen' },
  { id: 'games', g: 'Mini-Spiele', name: 'Neugierig', desc: 'Alle 23 Mini-Spiele gespielt' },
  { id: 'train1', g: 'Kopftraining', name: 'Erste Einheit', desc: 'Ein Kopftraining abschließen' },
  { id: 'train7', g: 'Kopftraining', name: 'Wochenserie', desc: '7 Tage in Folge trainieren', reward: 'h_brain' },
  { id: 'train30', g: 'Kopftraining', name: 'Trainingsweltmeister', desc: '30 Kopftrainings abschließen' },
  { id: 'skill5', g: 'Kopftraining', name: 'Rundum stark', desc: 'Alle Fähigkeiten auf Stufe 5' },
  { id: 'skill10', g: 'Kopftraining', name: 'Kopfmonster', desc: 'Eine Fähigkeit auf Stufe 10' },
  { id: 'daily1', g: 'Tages-Challenge', name: 'Heute dabei', desc: 'Eine Tages-Challenge schaffen' },
  { id: 'daily7', g: 'Tages-Challenge', name: 'Sieben Tage', desc: '7 Tages-Challenges schaffen (egal wann)', reward: 'j_cup' },
  { id: 'daily30', g: 'Tages-Challenge', name: 'Dauerbrenner', desc: '30 Tages-Challenges schaffen' },
  { id: 'woche3', g: 'Wochenziele', name: 'Auf Kurs', desc: '3 Wochenziele schaffen (egal wann)', woche: 3, reward: 'a_ziel' },
  { id: 'woche10', g: 'Wochenziele', name: 'Zielstrebig', desc: '10 Wochenziele schaffen (egal wann)', woche: 10, reward: 's_komet' },
  { id: 'woche25', g: 'Wochenziele', name: 'Unaufhaltsam', desc: '25 Wochenziele schaffen (egal wann)', woche: 25, reward: 'k_blitz' },
  { id: 'buy1', g: 'Kabine', name: 'Shopping', desc: 'Etwas in der Kabine kaufen' },
  { id: 'items10', g: 'Kabine', name: 'Voller Spind', desc: '10 Sachen in der Kabine besitzen' },
  { id: 'items25', g: 'Kabine', name: 'Sammler', desc: '25 Sachen in der Kabine besitzen' },
  { id: 'coins1k', g: 'Kabine', name: 'Sparschwein', desc: '1.000 Münzen erspielt' },
  { id: 'coins10k', g: 'Kabine', name: 'Schatzkiste', desc: '10.000 Münzen erspielt' }
];
/* Wochenziele: aus jeder Gruppe g kommt eines je Woche. key ist das gezählte Ereignis, d3 braucht die 3D-Ansicht */
const WOCHEN_ZIELE = [
  { id: 'tore', g: 0, key: 'tore', n: 10, d3: true, text: 'Schieße {n} Tore im Match' },
  { id: 'siege', g: 0, key: 'siege', n: 4, text: 'Gewinne {n} Spiele' },
  { id: 'paraden', g: 0, key: 'paraden', n: 5, d3: true, text: 'Halte {n} Schüsse im Tor' },
  { id: 'szenen', g: 0, key: 'szenen', n: 20, d3: true, text: 'Schaffe {n} Szenen im Match' },
  { id: 'train', g: 1, key: 'train', n: 3, text: 'Mach {n}-mal das Kopftraining' },
  { id: 'uebung', g: 1, key: 'uebung', n: 15, text: 'Löse {n} Übungen im Kopftraining' },
  { id: 'jong', g: 2, key: 'jong', n: 80, d3: true, text: 'Sammle {n} Kontakte beim Jonglieren' },
  { id: 'liga', g: 2, key: 'liga', n: 3, d3: true, text: 'Spiele {n}-mal in Liga oder Pokal' },
  { id: 'tricks', g: 2, key: 'tricks', n: 3, text: 'Zeige {n} Tricks' }
];
const ITEM = Object.fromEntries(SHOP.map((i) => [i.id, i]));
const DEFAULT_EQUIP = { shoes: 's_classic', ball: 'b_classic', kit: 'k_plain', hair: 'h_none', acc: 'a_none', trick: 't_around', cheer: 'j_fist' };
