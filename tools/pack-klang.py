#!/usr/bin/env python3
"""Packt tools/klang/*.mp3 und *.wav als Base64 in www/js/aufnahmen.js.
So lädt die App die Klänge ohne Netz-Anfrage, auch unter file: und in der WebView."""
import base64, pathlib
here = pathlib.Path(__file__).resolve().parent
files = sorted(f for f in (here / "klang").iterdir() if f.suffix in (".mp3", ".wav"))
out = ["/* KickMind – Aufnahmen als Base64, erzeugt von tools/pack-klang.py. Quellen: tools/klang/QUELLEN.md */", '"use strict";', "const AUFNAHMEN = {"]
out += [f"  {f.stem}: '{base64.b64encode(f.read_bytes()).decode()}'," for f in files]
(here.parent / "www/js/aufnahmen.js").write_text("\n".join(out) + "\n};\n", encoding="utf-8")
print(len(files), "Klänge,", sum(f.stat().st_size for f in files) // 1024, "KB")
