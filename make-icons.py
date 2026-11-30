#!/usr/bin/env python3
"""Erzeugt alle App-Icons und den Startbildschirm für KickMind.

    python3 make-icons.py

Motiv: Fußball unter Flutlicht auf nachtblauem Grund, gelber Lichtkranz und
ein kleiner Stern (Kopf + Kick). iOS-Icons ohne Alphakanal (Transparenz wird
beim Upload abgelehnt). Android: klassische Icons je Dichte und adaptive
Icons (Vordergrund transparent, Hintergrundfarbe aus res/android/colors.xml).
Beide Workflows rufen dieses Skript vor dem Build auf. Aufbau wie bei SneakPlay."""
import math
import os
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
BG_TOP = (38, 52, 104)
BG_BOT = (16, 20, 40)
GLOW = (255, 210, 63)
BALL = (250, 248, 240)
INK = (22, 24, 34)
BG_HEX = "#1A2147"


def gradient(W):
    g = Image.new("RGB", (1, 256))
    for y in range(256):
        f = y / 255
        g.putpixel((0, y), tuple(round(BG_TOP[i] * (1 - f) + BG_BOT[i] * f) for i in range(3)))
    return g.resize((W, W), Image.BICUBIC)


def poly(cx, cy, r, rot=-math.pi / 2, n=5):
    return [(cx + r * math.cos(rot + 2 * math.pi * k / n), cy + r * math.sin(rot + 2 * math.pi * k / n)) for k in range(n)]


def art(size, pad=0.0, transparent=False):
    S = 4
    W = size * S
    im = Image.new("RGBA", (W, W), (0, 0, 0, 0)) if transparent else gradient(W).convert("RGBA")
    inner = W * (1 - 2 * pad)
    off = W * pad

    def P(x, y):                       # Koordinaten im Raum 0..100
        return (off + x / 100 * inner, off + y / 100 * inner)

    def R(v):
        return v / 100 * inner

    cx, cy, r = 50, 54, 30
    # Lichtkranz (Flutlicht)
    if not transparent:
        glow = Image.new("L", (W, W), 0)
        ImageDraw.Draw(glow).ellipse([*P(cx - r - 9, cy - r - 9), *P(cx + r + 9, cy + r + 9)], fill=150)
        glow = glow.filter(ImageFilter.GaussianBlur(W / 28))
        im.paste(Image.new("RGBA", (W, W), GLOW + (255,)), (0, 0), glow)
    ring = Image.new("L", (W, W), 0)
    rd = ImageDraw.Draw(ring)
    rd.ellipse([*P(cx - r - 6, cy - r - 6), *P(cx + r + 6, cy + r + 6)], fill=255)
    rd.ellipse([*P(cx - r - 2.6, cy - r - 2.6), *P(cx + r + 2.6, cy + r + 2.6)], fill=0)
    im.paste(Image.new("RGBA", (W, W), GLOW + (255,)), (0, 0), ring)
    # Ball mit Schatten
    ball = Image.new("L", (W, W), 0)
    ImageDraw.Draw(ball).ellipse([*P(cx - r, cy - r), *P(cx + r, cy + r)], fill=255)
    sh = ball.filter(ImageFilter.GaussianBlur(W / 70))
    im.paste(Image.new("RGBA", (W, W), (6, 8, 20, 160)), (0, round(W * 0.02)), sh)
    im.paste(Image.new("RGBA", (W, W), BALL + (255,)), (0, 0), ball)
    # Flecken: Fünfeck in der Mitte, fünf angeschnittene am Rand (nur im Ball)
    patch = Image.new("L", (W, W), 0)
    pd = ImageDraw.Draw(patch)
    pd.polygon([P(*q) for q in poly(cx, cy, r * 0.36)], fill=255)
    for k in range(5):
        a = -math.pi / 2 + 2 * math.pi * k / 5 + math.pi / 5
        px, py = cx + math.cos(a) * r * 1.02, cy + math.sin(a) * r * 1.02
        pd.polygon([P(*q) for q in poly(px, py, r * 0.4, rot=a + math.pi)], fill=255)
    lines = Image.new("L", (W, W), 0)
    ld = ImageDraw.Draw(lines)
    lw = max(2, round(R(2.2)))
    for k in range(5):
        a1 = -math.pi / 2 + 2 * math.pi * k / 5
        p1 = (cx + math.cos(a1) * r * 0.36, cy + math.sin(a1) * r * 0.36)
        p2 = (cx + math.cos(a1) * r * 0.86, cy + math.sin(a1) * r * 0.86)
        ld.line([P(*p1), P(*p2)], fill=255, width=lw)
    both = Image.composite(patch, Image.new("L", (W, W), 0), ball)
    lines = Image.composite(lines, Image.new("L", (W, W), 0), ball)
    im.paste(Image.new("RGBA", (W, W), INK + (255,)), (0, 0), both)
    im.paste(Image.new("RGBA", (W, W), INK + (255,)), (0, 0), lines)
    # Glanz
    hl = Image.new("L", (W, W), 0)
    ImageDraw.Draw(hl).ellipse([*P(cx - r * 0.7, cy - r * 0.85), *P(cx - r * 0.1, cy - r * 0.45)], fill=90)
    hl = Image.composite(hl.filter(ImageFilter.GaussianBlur(W / 90)), Image.new("L", (W, W), 0), ball)
    im.paste(Image.new("RGBA", (W, W), (255, 255, 255, 255)), (0, 0), hl)
    # Stern oben rechts
    dd = ImageDraw.Draw(im)
    sx, sy, sr = 82, 17, 9
    pts = []
    for k in range(10):
        a = math.pi / 5 * k - math.pi / 2
        rr = sr if k % 2 == 0 else sr * 0.45
        pts.append(P(sx + rr * math.cos(a), sy + rr * math.sin(a)))
    dd.polygon(pts, fill=GLOW)
    return im.resize((size, size), Image.LANCZOS)


def save(im, *parts):
    path = os.path.join(HERE, *parts)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if parts[0] == "res" and parts[1] == "ios":  # iOS: ohne Alphakanal
        im = im.convert("RGB")
    im.save(path, optimize=True)


# App-Symbol für die Infoseite (GitHub Pages) und den Store
save(art(192, 0.06), "docs", "icon-192.png")
save(art(512, 0.0), "store-assets", "icon-512.png")
for s in (20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024):
    save(art(s, 0.0), "res", "ios", f"icon-{s}.png")

splash = Image.new("RGB", (2732, 2732), BG_BOT)
motif = art(640, 0.0, transparent=True)
splash.paste(motif, ((2732 - 640) // 2, (2732 - 640) // 2), motif)
save(splash, "res", "ios", "Default@2x~universal~anyany.png")

DICHTEN = {"ldpi": 0.75, "mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
for name, f in DICHTEN.items():
    save(art(round(48 * f), 0.06), "res", "android", f"icon_{name}.png")
    save(art(round(108 * f), 0.2, transparent=True), "res", "android", f"icon_fg_{name}.png")
with open(os.path.join(HERE, "res", "android", "colors.xml"), "w", encoding="utf-8") as fh:
    fh.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
             f'    <color name="kickmind_icon_background">{BG_HEX}</color>\n</resources>\n')
print("Icons erzeugt")
