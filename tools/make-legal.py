#!/usr/bin/env python3
"""Erzeugt Datenschutz, Impressum und Lizenzen (Deutsch/Englisch) für
www/ (in der App) und docs/ (GitHub Pages). Beide Fassungen sind gleich.

    python3 tools/make-legal.py
    python3 tools/make-legal.py ../simaehlmann-cloud.github.io   (kopiert docs/ zusätzlich
                                                                  nach rechtliches/kickmind/)

Rechtstexte nur hier ändern, dann neu erzeugen. Bewusst ohne Namen von
Betriebssystemen oder App-Vertrieben: Beide Store-Prüfungen lehnen Texte ab,
die die jeweils andere Plattform nennen. validate.js prüft das.
Anbieterdaten wie bei SneakPlay."""
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
HEAD = open(os.path.join(HERE, "legal_head.txt"), encoding="utf-8").read()
STAND_DE = "Stand: Dezember 2026"
STAND_EN = "Last updated: December 2026"
MAIL = "smaehlmann.appdev@gmail.com"
# Zurück: in der App und im Prototyp zur vorigen Seite, sonst zur Startseite
BACK = 'href="index.html" onclick="if (history.length > 1) { history.back(); return false; }"'

ADDR = """<address>
    Wisdompeak Apps<br>
    {owner}: Simon Mählmann<br>
    Oderstraße 13<br>
    28844 Weyhe<br>
    {country}
  </address>"""
ADDR_DE = ADDR.format(owner="Inhaber", country="Deutschland")
ADDR_EN = ADDR.format(owner="Owner", country="Germany")

PAGES = {}
PAGES["datenschutz.html"] = ("de", "Datenschutz", f"""
  <h1>Datenschutzerklärung</h1>
  <p class="stand">KickMind · {STAND_DE}</p>

  <h2>1. Verantwortlicher</h2>
  <p>Verantwortlich im Sinne von Art. 4 Nr. 7 DSGVO ist:</p>
  {ADDR_DE}
  <p>E-Mail: <a href="mailto:{MAIL}">{MAIL}</a></p>
  <p>Ein Datenschutzbeauftragter ist nicht bestellt, da die Voraussetzungen des Art. 37 DSGVO und des § 38 BDSG nicht vorliegen.</p>

  <h2>2. Grundsatz: keine Datenerhebung</h2>
  <p>KickMind verarbeitet keine personenbezogenen Daten auf Servern des Anbieters. Das Spiel funktioniert vollständig offline. Es gibt keine Benutzerkonten, keine Registrierung, keinen Chat, keine Analyse- oder Trackingdienste, keine Werbung und keine Weitergabe von Daten an Dritte.</p>

  <h2>3. Welche Daten auf dem Gerät gespeichert werden</h2>
  <p>Ausschließlich im lokalen Speicher der App auf Ihrem Gerät liegen:</p>
  <ul>
    <li>der Spielername und die Rückennummer, die Sie wählen (ein Spitzname genügt), sowie das Aussehen der Spielfigur</li>
    <li>Spielstand und Statistik: Münzen, Sterne, Rekorde, Trophäen, gekaufte Sachen aus der Kabine, geschaffte Tages-Challenges, Sammelalbum sowie Ergebnisse aus Liga, Familien-Duell und Jonglieren</li>
    <li>das Kopf-Profil: die Stufen in sechs Fähigkeiten, ihr Verlauf der letzten Tage, die durchschnittliche Reaktionszeit und die Spielzeit pro Tag. Daraus entstehen der Wochenrückblick und der Pausen-Hinweis im Elternbereich</li>
    <li>diese Angaben für jeden Spieler getrennt, wenn Sie auf einem Gerät mehrere Spieler anlegen (bis zu sechs)</li>
    <li>ob die Vollversion gekauft wurde</li>
    <li>Einstellungen, etwa zu Ton, Musik, Sprache, Pausen-Hinweis und ob Kaufknöpfe ausgeblendet sind</li>
  </ul>
  <p>Die App überträgt diese Daten nicht, und sie sind für den Anbieter nicht einsehbar. Damit der Spielstand nicht verloren geht, wenn das System Speicher freigibt, legt die App im eigenen App-Speicher eine zweite Kopie ab. Sie können den Fortschritt eines Spielers in der App unter „Einstellungen → Neu anfangen“ löschen und weitere Spieler unter „Spieler wechseln“ entfernen. Beim Entfernen der App löscht das Betriebssystem die Daten auf dem Gerät.</p>
  <p>Haben Sie auf Ihrem Gerät eine Sicherung eingeschaltet (auf einem Computer oder im Onlinespeicher Ihres Kontos), kann das Betriebssystem die App-Daten darin aufnehmen und nach einer Neuinstallation wiederherstellen. Diese Sicherung steuern Sie in den Einstellungen des Geräts; der Anbieter hat darauf keinen Zugriff.</p>
  <p>Unter „Spielstand sichern“ zeigt die App auf Wunsch einen Code mit diesen Daten an. Der Code wird nicht gesendet. Sie können ihn selbst kopieren und auf einem anderen Gerät einfügen; wohin Sie ihn kopieren, entscheiden Sie. Der Code im Duell gegen Freunde besteht aus zwölf Zeichen und enthält nur die Szenen, die Schwierigkeit, das Ergebnis jeder Szene, Trikotfarbe und Rückennummer sowie eine zufällige Kennung, an der die App Freunde wiedererkennt, keinen Namen. Namen, die Sie Freunden in der App geben, bleiben auf dem Gerät.</p>

  <h2>4. Verbindungen ins Internet</h2>
  <p>Die App baut von sich aus keine Netzwerkverbindungen auf, mit Ausnahme der Verbindung zum App-Vertrieb, die das Betriebssystem für Kauf und Wiederherstellung der Vollversion herstellt (siehe Abschnitt 5). Sie lädt keine Schriftarten, Bibliotheken oder Inhalte von fremden Servern.</p>

  <h2>5. Bezug über einen App-Vertrieb und Kauf der Vollversion</h2>
  <p>Die Vollversion wird als einmaliger In-App-Kauf über den App-Vertrieb abgewickelt, über den die App installiert wurde. Vor jedem Kauf steht eine Rechenaufgabe für Erwachsene. Im Elternbereich lassen sich alle Kaufknöpfe ausblenden. Münzen im Spiel gibt es nur durchs Spielen, nie für Geld. Zahlungs- und Kontodaten verarbeitet ausschließlich der Betreiber des App-Vertriebs; der Anbieter erhält davon keine Kenntnis. Die App erfährt über die Kaufschnittstelle nur, ob der Kauf besteht, und merkt sich das im lokalen Speicher.</p>
  <p>Beim Herunterladen der App über einen App-Vertrieb verarbeitet dessen Betreiber eigenständig Daten (etwa Konto, Gerät und Zeitpunkt des Downloads). Darauf hat der Anbieter dieser App keinen Einfluss. Es gelten die Datenschutzbestimmungen des jeweiligen Betreibers. Der Anbieter erhält von dort höchstens zusammengefasste, nicht personenbezogene Statistiken (etwa Anzahl der Downloads).</p>

  <h2>6. Diese Webseite</h2>
  <p>Diese Erklärung und die Infoseite zur App werden zusätzlich über GitHub Pages bereitgestellt, einen Dienst der GitHub Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA. Beim Abruf im Browser verarbeitet GitHub technisch notwendige Verbindungsdaten wie die IP-Adresse, um die Seite auszuliefern und den Dienst abzusichern. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO; das berechtigte Interesse liegt in der zuverlässigen Bereitstellung der Seiten. GitHub ist nach dem EU-US Data Privacy Framework zertifiziert. Einzelheiten: <a href="https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement">Datenschutzerklärung von GitHub</a>. Die App selbst ruft nichts von GitHub ab.</p>

  <h2>7. Kinder</h2>
  <p>KickMind ist für Kinder geeignet. Die App erhebt von niemandem Daten, auch nicht von Kindern. Es gibt keine Werbung, keine Konten, keinen Chat und keine Kommunikation mit anderen Personen über das Internet. Käufe sind durch eine Rechenaufgabe für Erwachsene geschützt und lassen sich im Elternbereich ganz ausblenden. Als Spielername genügt ein Spitzname; der echte Name muss nicht eingegeben werden.</p>

  <h2>8. Ihre Rechte</h2>
  <p>Ihnen stehen die Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch nach Art. 15 bis 21 DSGVO zu sowie ein Beschwerderecht bei einer Aufsichtsbehörde. Da beim Anbieter keine personenbezogenen Daten gespeichert werden, laufen Auskunfts- und Löschersuchen gegenüber dem Anbieter in der Regel ins Leere. Sie können alle Daten jederzeit selbst in der App löschen.</p>

  <h2>9. Änderungen dieser Erklärung</h2>
  <p>Diese Erklärung wird angepasst, sobald sich Funktionen der App ändern, die für den Datenschutz erheblich sind. Die jeweils gültige Fassung ist in der App abrufbar.</p>

  <h2>10. Kontakt</h2>
  <p>Bei Fragen zum Datenschutz wenden Sie sich bitte an <a href="mailto:{MAIL}">{MAIL}</a>.</p>
  <div class="links">
    <a class="back" {BACK}>Zurück</a>
    <a href="impressum.html">Impressum</a>
    <a href="datenschutz-en.html">English</a>
  </div>
""")

PAGES["datenschutz-en.html"] = ("en", "Privacy", f"""
  <h1>Privacy Policy</h1>
  <p class="stand">KickMind · {STAND_EN}</p>

  <h2>1. Controller</h2>
  <p>The controller within the meaning of Art. 4(7) GDPR is:</p>
  {ADDR_EN}
  <p>Email: <a href="mailto:{MAIL}">{MAIL}</a></p>
  <p>No data protection officer has been appointed, as the requirements of Art. 37 GDPR and Section 38 of the German Federal Data Protection Act (BDSG) are not met.</p>

  <h2>2. Principle: no data collection</h2>
  <p>KickMind does not process any personal data on servers operated by the provider. The game works entirely offline. There are no user accounts, no registration, no chat, no analytics or tracking services, no advertising and no sharing of data with third parties.</p>

  <h2>3. Data stored on your device</h2>
  <p>The following is stored exclusively in the app’s local storage on your device:</p>
  <ul>
    <li>the player name and shirt number you choose (a nickname is enough) and the look of the player figure</li>
    <li>progress and statistics: coins, stars, records, trophies, items from the locker room, completed Daily Challenges, the sticker album and results from the league, Family Duel and juggling</li>
    <li>the brain profile: levels in six skills, how they changed over recent days, average reaction time and playing time per day. The weekly review and the break reminder in the parent area are based on this</li>
    <li>the same information for each player separately if you create several players on one device (up to six)</li>
    <li>whether the full version has been bought</li>
    <li>settings such as sound, music, language, break reminder and whether purchase buttons are hidden</li>
  </ul>
  <p>The app does not transmit this data and the provider cannot see it. So that progress is not lost when the system frees up storage, the app keeps a second copy in its own app storage. You can delete a player’s progress in the app under “Settings → Start over” and remove further players under “Switch player”. When you remove the app, the operating system deletes the data on the device.</p>
  <p>If you have switched on a backup on your device (to a computer or to the online storage of your account), the operating system may include the app’s data in it and restore it after reinstalling. You control this backup in your device settings; the provider has no access to it.</p>
  <p>Under “Back up progress” the app can show a code containing this data. The code is not sent anywhere. You can copy it yourself and paste it on another device; you decide where to copy it. The code for duels with friends has twelve characters and contains only the scenes, the difficulty, the result of each scene, shirt colour and number and a random identifier that lets the app recognise friends, no name. Names you give to friends in the app stay on the device.</p>

  <h2>4. Internet connections</h2>
  <p>The app does not open any network connections on its own, except the connection to the app distribution service that the operating system opens to buy or restore the full version (see section 5). It does not load fonts, libraries or content from third-party servers.</p>

  <h2>5. Downloading through an app distribution service and buying the full version</h2>
  <p>The full version is a one-time in-app purchase handled by the app distribution service the app was installed from. Every purchase is preceded by a maths question for adults. All purchase buttons can be hidden in the parent area. In-game coins can only be earned by playing and are never sold for money. Payment and account data are processed exclusively by the operator of the app distribution service; the provider never sees them. Through the purchase interface the app only learns whether the purchase exists and remembers this in local storage.</p>
  <p>When you download the app through an app distribution service, its operator processes data on its own responsibility (such as your account, device and time of download). The provider of this app has no influence on this. The operator’s privacy policy applies. The provider receives at most aggregated, non-personal statistics (such as the number of downloads).</p>

  <h2>6. This website</h2>
  <p>This policy and the app’s information page are also provided via GitHub Pages, a service of GitHub Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA. When you open them in a browser, GitHub processes technically necessary connection data such as your IP address in order to deliver and secure the pages. The legal basis is Art. 6(1)(f) GDPR; the legitimate interest is the reliable provision of the pages. GitHub is certified under the EU-US Data Privacy Framework. Details: <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub Privacy Statement</a>. The app itself does not retrieve anything from GitHub.</p>

  <h2>7. Children</h2>
  <p>KickMind is suitable for children. The app collects no data from anyone, including children. There is no advertising, no accounts, no chat and no communication with other people over the internet. Purchases are protected by a maths question for adults and can be hidden completely in the parent area. A nickname is enough as the player name; no real name needs to be entered.</p>

  <h2>8. Your rights</h2>
  <p>You have the rights of access, rectification, erasure, restriction of processing, data portability and objection under Art. 15 to 21 GDPR, as well as the right to lodge a complaint with a supervisory authority. As the provider stores no personal data, requests for access or erasure addressed to the provider will generally have nothing to act on. You can delete all data yourself in the app at any time.</p>

  <h2>9. Changes to this policy</h2>
  <p>This policy will be updated whenever app features relevant to data protection change. The current version is always available in the app.</p>

  <h2>10. Contact</h2>
  <p>For any questions about data protection, please write to <a href="mailto:{MAIL}">{MAIL}</a>.</p>
  <div class="links">
    <a class="back" {BACK}>Back</a>
    <a href="impressum-en.html">Legal notice</a>
    <a href="datenschutz.html">Deutsch</a>
  </div>
""")

PAGES["impressum.html"] = ("de", "Impressum", f"""
  <h1>Impressum</h1>
  <p class="stand">KickMind · {STAND_DE}</p>

  <h2>Angaben gemäß § 5 DDG</h2>
  {ADDR_DE}

  <h2>Kontakt</h2>
  <p>E-Mail: <a href="mailto:{MAIL}">{MAIL}</a></p>

  <h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
  <p>Simon Mählmann, Anschrift wie oben.</p>

  <h2>Umsatzsteuer</h2>
  <p>Umsatzsteuer-Identifikationsnummer gemäß § 27 a UStG: DE430437820</p>
  <p>Kleinunternehmer gemäß § 19 UStG. Es wird keine Umsatzsteuer ausgewiesen und kein Vorsteuerabzug geltend gemacht.</p>

  <h2>Verbraucherstreitbeilegung</h2>
  <p>Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>

  <h2>Haftung für Inhalte</h2>
  <p>Die Inhalte dieser App wurden mit Sorgfalt erstellt. Für die Richtigkeit, Vollständigkeit und Aktualität der Inhalte kann jedoch keine Gewähr übernommen werden.</p>

  <h2>Haftung für Links</h2>
  <p>Die Datenschutzerklärung enthält vereinzelt Verweise auf externe Websites Dritter, auf deren Inhalte kein Einfluss besteht. Für diese Inhalte ist stets der jeweilige Anbieter verantwortlich. Zum Zeitpunkt der Verlinkung waren keine Rechtsverstöße erkennbar. Bei Bekanntwerden von Rechtsverletzungen werden entsprechende Links umgehend entfernt.</p>

  <h2>Urheberrecht und Lizenzen</h2>
  <p>Die durch den Anbieter erstellten Inhalte, Texte, Grafiken und Spielideen dieser App unterliegen dem deutschen Urheberrecht. Für die technische Grundlage nutzt die App quelloffene Bausteine und Schriften; ihre Lizenzen stehen unter <a href="lizenzen.html">Lizenzen</a>.</p>
  <div class="links">
    <a class="back" {BACK}>Zurück</a>
    <a href="datenschutz.html">Datenschutz</a>
    <a href="impressum-en.html">English</a>
  </div>
""")

PAGES["impressum-en.html"] = ("en", "Legal notice", f"""
  <h1>Legal Notice</h1>
  <p class="stand">KickMind · {STAND_EN}</p>

  <h2>Information pursuant to Section 5 DDG (German Digital Services Act)</h2>
  {ADDR_EN}

  <h2>Contact</h2>
  <p>Email: <a href="mailto:{MAIL}">{MAIL}</a></p>

  <h2>Responsible for content pursuant to Section 18(2) MStV</h2>
  <p>Simon Mählmann, address as above.</p>

  <h2>VAT</h2>
  <p>VAT identification number pursuant to Section 27a of the German VAT Act: DE430437820</p>
  <p>Small business pursuant to Section 19 of the German VAT Act. No VAT is charged and no input tax is deducted.</p>

  <h2>Consumer dispute resolution</h2>
  <p>We are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board.</p>

  <h2>Liability for content</h2>
  <p>The content of this app has been created with care. However, no guarantee can be given for its accuracy, completeness or timeliness.</p>

  <h2>Liability for links</h2>
  <p>The privacy policy contains a few links to external third-party websites whose content we cannot influence. The respective provider is always responsible for that content. No legal violations were apparent at the time of linking. Should we become aware of any infringements, such links will be removed immediately.</p>

  <h2>Copyright and licences</h2>
  <p>The content, texts, graphics and game ideas created by the provider are subject to German copyright law. The app is built on open-source components and fonts; their licences are listed under <a href="lizenzen-en.html">Licences</a>.</p>
  <div class="links">
    <a class="back" {BACK}>Back</a>
    <a href="datenschutz-en.html">Privacy</a>
    <a href="impressum.html">Deutsch</a>
  </div>
""")

LIB = """
  <ul>
    <li><b>Apache Cordova</b> – Apache License 2.0 – <a href="https://cordova.apache.org">cordova.apache.org</a></li>
    <li><b>cordova-plugin-statusbar</b> (Apache Software Foundation) – Apache License 2.0</li>
    <li><b>cordova-plugin-nativestorage</b> (Gilles Callebaut) – Apache License 2.0</li>
    <li><b>cordova-plugin-taptic-engine</b> (Eddy Verbruggen) – Vibration / haptics – MIT License</li>
    <li><b>cordova-plugin-purchase</b> (Jean-Christophe Hoelt) – In-App-Kauf / in-app purchase – MIT License</li>
    <li><b>three.js</b> (three.js authors) – 3D-Grafik / 3D graphics – MIT License – <a href="https://threejs.org">threejs.org</a></li>
    <li><b>Big Shoulders Display</b> (The Big Shoulders Project Authors) – Schrift / font – SIL Open Font License 1.1</li>
    <li><b>Barlow</b> (The Barlow Project Authors) – Schrift / font – SIL Open Font License 1.1</li>
  </ul>
"""
MIT = """MIT License

Copyright © 2010-2023 three.js authors (three.js); Copyright (c) Jean-Christophe Hoelt (cordova-plugin-purchase); Copyright (c) Eddy Verbruggen (cordova-plugin-taptic-engine)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE."""
APACHE = """Licensed under the Apache License, Version 2.0 (the "License"); you may not use these files except in compliance with the License. You may obtain a copy of the License at

    https://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License."""
def esc(t): return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
FONTS = os.path.join(ROOT, "www", "fonts")
OFL_BS = esc(open(os.path.join(FONTS, "OFL-big-shoulders.txt"), encoding="utf-8").read().strip())
OFL_BA = esc(open(os.path.join(FONTS, "OFL-barlow.txt"), encoding="utf-8").read().strip())

def lic(lang):
    de = lang == "de"
    intro = ("Spiel, Texte, Figuren und Gestaltung von KickMind stammen vom Anbieter. Als technische Grundlage nutzt die App diese quelloffenen Bausteine und Schriften:"
             if de else "The game, texts, figures and design of KickMind were created by the provider. The app is built on these open-source components and fonts:")
    links = (f'<a class="back" {BACK}>Zurück</a>\n    <a href="impressum.html">Impressum</a>\n    <a href="lizenzen-en.html">English</a>' if de
             else f'<a class="back" {BACK}>Back</a>\n    <a href="impressum-en.html">Legal notice</a>\n    <a href="lizenzen.html">Deutsch</a>')
    return (lang, "Lizenzen" if de else "Licences", f"""
  <h1>{"Lizenzen" if de else "Licences"}</h1>
  <p class="stand">KickMind</p>
  <p>{intro}</p>
  {LIB}
  <h2>MIT License</h2>
  <pre>{MIT}</pre>
  <h2>Apache License 2.0</h2>
  <pre>{APACHE}</pre>
  <h2>SIL Open Font License 1.1 – Big Shoulders Display</h2>
  <pre>{OFL_BS}</pre>
  <h2>SIL Open Font License 1.1 – Barlow</h2>
  <pre>{OFL_BA}</pre>
  <div class="links">
    {links}
  </div>
""")
PAGES["lizenzen.html"] = lic("de")
PAGES["lizenzen-en.html"] = lic("en")

for name, (lang, title, body) in PAGES.items():
    html = HEAD.replace("{LANG}", lang).replace("{TITLE}", title) + body.strip("\n") + "\n</main>\n</body>\n</html>\n"
    for folder in ("www", "docs"):
        os.makedirs(os.path.join(ROOT, folder), exist_ok=True)
        with open(os.path.join(ROOT, folder, name), "w", encoding="utf-8") as fh:
            fh.write(html)
print(f"{len(PAGES)} Rechtstexte in www/ und docs/ erzeugt")

if len(sys.argv) > 1:
    if not os.path.isdir(sys.argv[1]):
        sys.exit("Ordner nicht gefunden: " + sys.argv[1])
    ziel = os.path.join(sys.argv[1], "rechtliches", "kickmind")
    os.makedirs(ziel, exist_ok=True)
    for name in sorted(os.listdir(os.path.join(ROOT, "docs"))):
        if not name.startswith("."):
            shutil.copyfile(os.path.join(ROOT, "docs", name), os.path.join(ziel, name))
    print("Kopiert nach " + ziel)
