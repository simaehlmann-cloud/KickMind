#!/usr/bin/env python3
"""Baut aus www/ den Browser-Prototyp (eine Seite ohne <head>, wie sie als
Artifact veröffentlicht wird) in prototype/.

    python3 tools/make-prototype.py

Die App-Quelle ist immer www/. Der Prototyp lässt cordova.js und die
Content-Security-Policy weg; im Browser ist die Vollversion zum Testen
schaltbar (Einstellungen), Käufe gibt es dort nicht."""
import os
import re
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "www")
OUT = os.path.join(ROOT, "prototype")

html = open(os.path.join(SRC, "index.html"), encoding="utf-8").read()
head = re.search(r"<head>(.*?)</head>", html, re.S).group(1)
body = re.search(r"<body>(.*?)</body>", html, re.S).group(1)
style = re.search(r"<style>.*?</style>", head, re.S).group(0)
body = body.replace('<script src="cordova.js"></script>', "").strip()
page = ('<title>KickMind</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n'
        + style + "\n" + body + "\n")

if os.path.isdir(OUT):
    shutil.rmtree(OUT)
os.makedirs(OUT)
with open(os.path.join(OUT, "kickmind.html"), "w", encoding="utf-8") as fh:
    fh.write(page)
for d in ("js", "vendor", "fonts"):
    shutil.copytree(os.path.join(SRC, d), os.path.join(OUT, d))
for f in os.listdir(SRC):
    if f.endswith(".html") and f != "index.html":
        shutil.copy(os.path.join(SRC, f), os.path.join(OUT, f))
print("Prototyp in prototype/ erzeugt:", len(page), "Zeichen")
