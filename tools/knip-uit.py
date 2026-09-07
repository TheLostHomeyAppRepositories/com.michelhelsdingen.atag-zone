#!/usr/bin/env python3
"""Maakt van een productfoto op wit een uitsnede met transparante achtergrond.

Vult vanaf de vier randen naar binnen zolang de pixel bijna wit is, zodat witte
vlakken binnen het apparaat zelf (schermtekst) blijven staan. Daarna wordt de rand
een pixel of twee zacht gemaakt.

Gebruik: python3 tools/knip-uit.py <bron.png> <doel.png>
"""
import sys
from collections import deque
from PIL import Image, ImageFilter

DREMPEL = 232          # daarboven telt een pixel als achtergrondwit

def main():
    bron, doel = sys.argv[1], sys.argv[2]
    im = Image.open(bron).convert("RGBA")
    w, h = im.size
    px = im.load()

    achtergrond = bytearray(w * h)
    rij = deque()
    for x in range(w):
        rij.append((x, 0)); rij.append((x, h - 1))
    for y in range(h):
        rij.append((0, y)); rij.append((w - 1, y))

    while rij:
        x, y = rij.popleft()
        if not (0 <= x < w and 0 <= y < h) or achtergrond[y * w + x]:
            continue
        r, g, b, _ = px[x, y]
        if min(r, g, b) < DREMPEL:
            continue
        achtergrond[y * w + x] = 1
        rij.extend(((x+1, y), (x-1, y), (x, y+1), (x, y-1)))

    masker = Image.new("L", (w, h))
    masker.putdata([0 if achtergrond[i] else 255 for i in range(w * h)])
    masker = masker.filter(ImageFilter.GaussianBlur(0.8))
    im.putalpha(masker)
    im = im.crop(masker.getbbox())
    im.save(doel)
    weg = sum(achtergrond)
    print(f"{doel}  {im.size[0]}x{im.size[1]}  achtergrond weg: {weg/(w*h):.1%}")

if __name__ == "__main__":
    main()
