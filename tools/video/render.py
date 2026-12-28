#!/usr/bin/env python3
"""KickMind – App-Vorschauvideos aus den Aufnahmen von capture.js bauen (nicht Teil der App).

    python3 render.py phone de     # → out/vorschau-iphone-de.mp4 (886 × 1920)
    python3 render.py ipad en      # → out/vorschau-ipad-en.mp4  (1200 × 1600)

Vorgaben von Apple: 15 bis 30 s, höchstens 30 Bilder/s, H.264 High 4.0, 10 bis 12 Mbit/s,
Stereo-AAC mit 256 kbit/s. Der Ton nutzt nur die eigenen Aufnahmen aus tools/klang (alle CC0).
"""
import json, os, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
KLANG = os.path.join(HERE, "..", "klang")
SZENEN = ["start", "arena", "fall", "wdh", "kaefig", "jong", "profil"]
# Grundgeräusch je Szene (Datei, Lautstärke) wie in klang.js
BETT = {"start": None, "arena": ("stadion", .34), "fall": ("bolzplatz", .26), "wdh": ("bolzplatz", .26),
        "kaefig": ("bolzplatz", .26), "jong": ("bolzplatz", .18), "profil": None}
MASS = {"phone": (886, 1920, 220, "iphone"), "ipad": (1200, 1600, 180, "ipad")}
FPS, SR = 30, 48000
_bank = {}


def lade(name):
    if name not in _bank:
        f = next(p for p in (os.path.join(KLANG, name + e) for e in (".mp3", ".wav")) if os.path.exists(p))
        roh = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], check=True, capture_output=True).stdout
        _bank[name] = np.frombuffer(roh, np.float32).reshape(-1, 2)
    return _bank[name]


def dazu(mix, name, t, vol, laenge=None, aus=0.05):
    a, i = lade(name), int(t * SR)
    if laenge:
        a = a[:int(laenge * SR)]
    n = min(len(a), len(mix) - i)
    if n <= 0:
        return
    h = np.ones(n, np.float32)
    k = min(n, int(aus * SR))
    h[-k:] *= np.linspace(1, 0, k)
    mix[i:i + n] += a[:n] * vol * h[:, None]


def bett(mix, name, von, bis, vol):
    a = lade(name)[int(.1 * SR):-int(.3 * SR)]
    i, n = int(von * SR), int((bis - von) * SR)
    s = np.resize(a, (n, 2)) * vol
    k = int(.15 * SR)
    s[:k] *= np.linspace(0, 1, k)[:, None]
    s[-k:] *= np.linspace(1, 0, k)[:, None]
    mix[i:i + n] += s[:len(mix) - i]


def ton(mix, t, k, a, gross):
    """Ein Klang der App, Lautstärken nach klang.js"""
    if k == "kick":
        q = a[0] if a else .6
        dazu(mix, "touch" if q < .45 else "kick", t, .25 + q * .7 if q < .45 else .35 + .4 * q)
    elif k == "whistle": dazu(mix, "whistle", t, .13, .6)
    elif k == "save": dazu(mix, "glove", t, .6)
    elif k == "post": dazu(mix, "post", t, .4)
    elif k in ("net", "goal"):
        dazu(mix, "net", t, .4)
        if k == "goal": dazu(mix, "tor" if gross else "tor_klein", t, .7 if gross else .42, aus=1.2)
    elif k in ("cheer", "clap"): dazu(mix, "applaus" if gross else "klatschen", t, .28, aus=.6)
    elif k == "tone":  # kleine Signaltöne
        f1, f2, d, v = a[:4]; n = int(d * SR); x = np.arange(n) / SR
        ph = 2 * np.pi * np.cumsum(f1 * (f2 / f1) ** (x / d)) / SR; w = 2 / np.pi * np.arcsin(np.sin(ph)) * v * np.exp(-5 * x / d); i = int(t * SR)
        m = min(n, len(mix) - i); mix[i:i + m] += w[:m, None].astype(np.float32)


def main(ziel, lang):
    B, H, oben, name = MASS[ziel]
    fr, out, tmp = os.path.join(HERE, "frames", f"{ziel}-{lang}"), os.path.join(HERE, "out"), os.path.join(HERE, "tmp")
    os.makedirs(out, exist_ok=True); os.makedirs(tmp, exist_ok=True)
    n = {s: len([f for f in os.listdir(os.path.join(fr, s)) if f.endswith(".jpg")]) for s in SZENEN}
    start, t = {}, 0.0
    for s in SZENEN:
        start[s] = t; t += n[s] / FPS
    assert 15 <= t <= 30, f"Länge {t:.1f} s passt nicht zu den Vorgaben"
    # Ton
    mix = np.zeros((int(t * SR), 2), np.float32)
    for s in SZENEN:
        ende = start[s] + n[s] / FPS
        if BETT[s]: bett(mix, BETT[s][0], start[s], ende, BETT[s][1])
        for z, k, *a in json.load(open(os.path.join(fr, s, "ton.json"))): ton(mix, start[s] + z, k, a, s == "arena")
    dazu(mix, "klavier", 0, .5, start["arena"] + .4, .8)
    dazu(mix, "klavier", start["jong"], .4, t - start["jong"], 1.2)
    mix = np.tanh(mix * 1.5) * .8
    wav = os.path.join(tmp, f"{ziel}-{lang}.f32"); mix.astype(np.float32).tofile(wav)
    # Bild: je Szene die Aufnahme unter ihre Überschrift, dann aneinander
    ein, fil = [], []
    for i, s in enumerate(SZENEN):
        ein += ["-framerate", str(FPS), "-i", os.path.join(fr, s, "%04d.jpg"), "-loop", "1", "-framerate", str(FPS), "-t", f"{n[s] / FPS:.4f}", "-i", os.path.join(fr, "titel", s + ".png")]
        fil.append(f"[{2*i+1}]scale={B}:{oben},format=yuv420p[t{i}];[{2*i}]scale={B}:{H-oben}:out_color_matrix=bt709:out_range=tv,format=yuv420p[a{i}];[t{i}][a{i}]vstack=shortest=1,setsar=1[v{i}]")
    fil.append("".join(f"[v{i}]" for i in range(len(SZENEN))) + f"concat=n={len(SZENEN)}:v=1:a=0[v]")
    ziel_datei = os.path.join(out, f"vorschau-{name}-{lang}.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", *ein, "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", wav, "-filter_complex", ";".join(fil), "-map", "[v]", "-map", f"{2*len(SZENEN)}:a",
                    "-c:v", "libx264", "-profile:v", "high", "-level", "4.0", "-preset", "medium", "-b:v", "11M", "-minrate", "10M", "-maxrate", "12M", "-bufsize", "12M", "-r", str(FPS), "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                    "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", ziel_datei], check=True)
    print(ziel_datei, f"{t:.1f} s", round(os.path.getsize(ziel_datei) / 1e6, 1), "MB")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
