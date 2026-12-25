#!/usr/bin/env python3
"""Baut den spielbaren Prototyp „Ein Angriff“ als eigene Seite in angriff-build/.

    python3 tools/make-angriff.py

Eigener Code liegt in angriff/. Figuren, Töne und Schriften kommen unverändert
aus www/, die App selbst bleibt davon unberührt."""
import os
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "angriff-build")
FROM_APP = ["vendor/three.min.js", "vendor/gltf-loader.min.js", "vendor/three-LICENSE.txt",
            "js/models.js", "js/core.js", "js/data.js", "js/state.js", "js/stage.js",
            "fonts/big-shoulders-display-latin-800-normal.woff2", "fonts/big-shoulders-display-latin-900-normal.woff2",
            "fonts/barlow-latin-600-normal.woff2", "fonts/OFL-barlow.txt", "fonts/OFL-big-shoulders.txt"]

if os.path.isdir(OUT):
    shutil.rmtree(OUT)
for d in ("js", "vendor", "fonts"):
    os.makedirs(os.path.join(OUT, d))
for f in FROM_APP:
    shutil.copy(os.path.join(ROOT, "www", f), os.path.join(OUT, f))
shutil.copy(os.path.join(ROOT, "angriff", "index.html"), OUT)
for f in ("buehne.js", "angriff.js"):
    shutil.copy(os.path.join(ROOT, "angriff", f), os.path.join(OUT, "js", f))
print("Prototyp in angriff-build/ erzeugt")
