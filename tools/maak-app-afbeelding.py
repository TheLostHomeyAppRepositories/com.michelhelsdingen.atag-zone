#!/usr/bin/env python3
"""Bouwt de app-afbeelding voor ATAG Zone: een kamer bij avondlicht, met een raam
als lichtbron, een radiator eronder en de thermostaat aan de muur.

Alles wordt in code getekend; het enige fotomateriaal is de uitsnede van de
thermostaat zelf. Verlopen worden klein berekend en daarna opgeschaald, dat is
snel en geeft een zachte overgang zonder banding.

Twee varianten:
  kamer   de hele kamer met raam en radiator
  detail  ingezoomd op de thermostaat, met alleen muur en licht eromheen

Gebruik: python3 tools/maak-app-afbeelding.py <uitsnede.png> [uitvoermap] [kamer|detail]
"""
import sys, math, random
from PIL import Image, ImageDraw, ImageFilter

S = 2                                  # tekenen op dubbele grootte
B, H = 1000 * S, 700 * S

WARM   = (0xF8, 0xE6, 0xCB)            # muur waar het licht valt
MUUR   = (0xC2, 0xA4, 0x86)            # muur in halfschaduw
DIEP   = (0x1B, 0x33, 0x4E)            # schaduw, familie van brandColor #0072BC
HOUT   = (0x54, 0x3A, 0x2A)
KOZIJN = (0xF2, 0xE9, 0xDD)

RAAM = (60*S, 74*S, 330*S, 432*S)      # links, boven, rechts, onder
LAMP = (205*S, 250*S)                  # waar het licht vandaan lijkt te komen
VLOER_Y = 606*S

def meng(a, b, t):
    t = 0.0 if t < 0 else (1.0 if t > 1 else t)
    return tuple(int(round(a[i] + (b[i]-a[i])*t)) for i in range(3))

def verloop(w, h, functie):
    """Berekent een verloop op lage resolutie en schaalt het zacht op."""
    klein = Image.new("RGB", (w//10, h//10))
    px = klein.load()
    for y in range(klein.height):
        for x in range(klein.width):
            px[x, y] = functie(x/(klein.width-1), y/(klein.height-1))
    return klein.resize((w, h), Image.BICUBIC)

def muur():
    lx, ly = LAMP[0]/B, LAMP[1]/H
    def f(u, v):
        d = math.hypot((u-lx)*1.0, (v-ly)*0.72) / 0.95
        return meng(WARM, MUUR, d*1.35) if d < 0.74 else meng(MUUR, DIEP, (d-0.74)*2.6)
    return verloop(B, H, f)

def raam(beeld):
    l, b, r, o = RAAM
    lucht = verloop(r-l, o-b, lambda u, v: meng((0x3E, 0x74, 0xB4), (0xFF, 0xB4, 0x52), v**1.45))
    beeld.paste(lucht, (l, b))
    t = ImageDraw.Draw(beeld, "RGBA")
    d = int(9*S)
    for i, (x0, y0, x1, y1) in enumerate([(l, b, r, o)]):
        t.rectangle([x0-d, y0-d, x1+d, y1+d], outline=KOZIJN + (255,), width=d)
    mx, my = (l+r)//2, b + int((o-b)*0.42)
    t.rectangle([mx-int(3.5*S), b, mx+int(3.5*S), o], fill=KOZIJN + (255,))
    t.rectangle([l, my-int(3.5*S), r, my+int(3.5*S)], fill=KOZIJN + (255,))
    t.rectangle([l-int(16*S), o+d, r+int(16*S), o+int(16*S)], fill=meng(KOZIJN, MUUR, .18) + (255,))
    return beeld

def gloed(beeld):
    """Zacht warm licht dat vanuit het raam over de muur en de vloer strijkt."""
    l, b, r, o = RAAM
    laag = Image.new("L", (B, H), 0)
    t = ImageDraw.Draw(laag)
    t.rectangle([l-int(70*S), b-int(70*S), r+int(70*S), o+int(70*S)], fill=95)
    t.polygon([(l, o), (r, o), (r+int(250*S), H), (l-int(40*S), H)], fill=120)
    laag = laag.filter(ImageFilter.GaussianBlur(38*S))
    # het raam zelf buiten de gloed houden, anders bleekt de lucht weg
    ImageDraw.Draw(laag).rectangle([l, b, r, o], fill=0)
    return Image.composite(Image.new("RGB", (B, H), (0xFF, 0xEA, 0xC9)), beeld, laag)

def gordijn(beeld):
    """Linnen gordijn rechts van het raam. Vult het gat naar de thermostaat en
    geeft diepte; de plooien zijn verticale banden met wisselende helderheid."""
    l = RAAM[2] + int(16*S)
    r = l + int(96*S)
    boven, onder = int(46*S), VLOER_Y - int(6*S)
    laag = Image.new("RGBA", (B, H), (0, 0, 0, 0))
    t = ImageDraw.Draw(laag)
    n, br = 7, (r-l)/7
    for i in range(n):
        x0 = l + i*br
        k = 0.30 + 0.34*abs(math.sin(i*1.15 + 0.6))       # plooi licht of donker
        t.rectangle([x0, boven, x0+br+1, onder], fill=meng(MUUR, KOZIJN, k) + (242,))
    t.rectangle([l-int(5*S), boven-int(9*S), r+int(5*S), boven+int(6*S)],
                fill=meng(MUUR, KOZIJN, .58) + (255,))     # roede
    laag = laag.filter(ImageFilter.GaussianBlur(int(1.6*S)))
    schaduw = Image.new("RGBA", (B, H), (0, 0, 0, 0))
    ImageDraw.Draw(schaduw).rectangle([r, boven+int(10*S), r+int(30*S), onder],
                                      fill=(20, 34, 52, 70))
    schaduw = schaduw.filter(ImageFilter.GaussianBlur(int(16*S)))
    beeld = Image.alpha_composite(beeld.convert("RGBA"), schaduw)
    return Image.alpha_composite(beeld, laag).convert("RGB")

def vloer(beeld):
    t = ImageDraw.Draw(beeld, "RGBA")
    for y in range(VLOER_Y, H):
        k = (y-VLOER_Y)/(H-VLOER_Y)
        t.line([(0, y), (B, y)], fill=meng(meng(HOUT, WARM, .40), HOUT, k**0.5) + (255,))
    for i in range(9):                                  # plankverdeling
        x = int(B*0.04 + i*B*0.125)
        t.line([(x, VLOER_Y), (x - int(60*S*(i-4)/4), H)], fill=meng(HOUT, (0,0,0), .3) + (60,))
    plas = Image.new("L", (B, H), 0)
    ImageDraw.Draw(plas).polygon([(RAAM[0], VLOER_Y), (RAAM[2]+int(60*S), VLOER_Y),
                                  (RAAM[2]+int(230*S), H), (RAAM[0]-int(50*S), H)], fill=185)
    plas = plas.filter(ImageFilter.GaussianBlur(30*S))
    beeld = Image.composite(Image.new("RGB", (B, H), (0xFF, 0xD2, 0x8E)), beeld, plas)
    ImageDraw.Draw(beeld, "RGBA").rectangle(
        [0, VLOER_Y-int(19*S), B, VLOER_Y], fill=meng(KOZIJN, MUUR, .22) + (255,))
    return beeld

def radiator(beeld):
    t = ImageDraw.Draw(beeld, "RGBA")
    x0, y0, ho = int(78*S), int(450*S), int(112*S)
    br, tus, n = int(11*S), int(24*S), 10
    t.rounded_rectangle([x0-int(8*S), y0-int(9*S), x0+(n-1)*tus+br+int(8*S), y0+int(2*S)],
                        radius=int(5*S), fill=meng(MUUR, KOZIJN, .40) + (255,))
    for i in range(n):
        x = x0 + i*tus
        k = .48 - i*.038
        t.rounded_rectangle([x, y0, x+br, y0+ho], radius=br//2,
                            fill=meng(MUUR, KOZIJN, k) + (255,))
        t.line([(x+int(2*S), y0+int(6*S)), (x+int(2*S), y0+ho-int(6*S))],
               fill=meng(KOZIJN, (255,255,255), .5) + (150,), width=int(2*S))
    t.rounded_rectangle([x0-int(8*S), y0+ho-int(2*S), x0+(n-1)*tus+br+int(8*S), y0+ho+int(9*S)],
                        radius=int(5*S), fill=meng(MUUR, KOZIJN, .34) + (255,))
    for x in (x0+int(6*S), x0+(n-1)*tus+br-int(14*S)):
        t.rectangle([x, y0+ho+int(9*S), x+int(7*S), int(588*S)], fill=meng(MUUR, DIEP, .3) + (255,))
    return beeld

def thermostaat(beeld, pad):
    app = Image.open(pad).convert("RGBA")
    br = int(152*S)
    app = app.resize((br, int(br*app.height/app.width)), Image.LANCZOS)
    x, y = int(630*S), int(232*S)
    schaduw = Image.new("RGBA", (B, H), (0, 0, 0, 0))
    vorm = Image.new("RGBA", app.size, (0, 0, 0, 0))
    vorm.paste((12, 26, 42, 165), (0, 0), app)
    schaduw.paste(vorm, (x+int(13*S), y+int(17*S)), vorm)
    schaduw = schaduw.filter(ImageFilter.GaussianBlur(13*S))
    beeld = Image.alpha_composite(beeld.convert("RGBA"), schaduw)
    beeld.paste(app, (x, y), app)
    return beeld.convert("RGB")

def detail(pad):
    """Close-up: de thermostaat groot in beeld tegen een muur met echt licht.
    De muur krijgt grofkorrelige vlekken zodat het pleisterwerk lijkt en niet
    plastic, het licht komt van linksboven en rechts staat de aanzet van een
    wandhoek. Dat laatste maakt er een plek van in plaats van een productfoto."""
    SCHADUW = meng(DIEP, (0x4B, 0x36, 0x28), 0.62)
    lx, ly = 0.16, 0.10
    def f(u, v):
        d = math.hypot((u-lx), (v-ly)*0.80) / 1.14
        return meng(WARM, MUUR, d*1.22) if d < 0.72 else meng(MUUR, SCHADUW, (d-0.72)*1.45)
    beeld = verloop(B, H, f)

    # strijklicht uit een raam buiten beeld; de randen vallen buiten het kader
    laag = Image.new("L", (B, H), 0)
    ImageDraw.Draw(laag).polygon(
        [(int(-.34*B), int(-.12*H)), (int(.40*B), int(-.22*H)),
         (int(.88*B), int(1.22*H)), (int(.02*B), int(1.26*H))], fill=116)
    laag = laag.filter(ImageFilter.GaussianBlur(int(76*S)))
    beeld = Image.composite(Image.new("RGB", (B, H), (0xFF, 0xF0, 0xD8)), beeld, laag)

    # pleisterwerk: grove vlekken, veel zachter dan de korrel in afwerking()
    random.seed(19)
    vlek = Image.new("L", (B//26, H//26))
    vlek.putdata([random.gauss(128, 26) for _ in range(vlek.width*vlek.height)])
    vlek = vlek.resize((B, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(int(3*S)))
    beeld = Image.blend(beeld, Image.merge("RGB", (vlek, vlek, vlek)), 0.055)

    # aanzet van de wandhoek rechts: geeft de muur diepte en maakt het een plek
    hoek = int(0.845*B)
    zij = Image.new("RGBA", (B, H), (0, 0, 0, 0))
    tz = ImageDraw.Draw(zij)
    for i in range(B - hoek):
        k = i / max(1, B - hoek)
        # de wegdraaiende muur wordt snel donker, zo leest de knik als een hoek
        tz.line([(hoek+i, 0), (hoek+i, H)], fill=meng(MUUR, SCHADUW, 0.42 + (k**0.55)*0.52) + (255,))
    # de hoeklijst zelf vangt nog een streepje licht
    tz.line([(hoek, 0), (hoek, H)], fill=meng(MUUR, WARM, 0.55) + (255,), width=int(3*S))
    zij = zij.filter(ImageFilter.GaussianBlur(int(3*S)))
    beeld = Image.alpha_composite(beeld.convert("RGBA"), zij).convert("RGB")

    app = Image.open(pad).convert("RGBA")
    br = int(408*S)
    app = app.resize((br, int(br*app.height/app.width)), Image.LANCZOS)
    x, y = int(178*S), int(146*S)

    # twee schaduwen: een brede zachte en een smalle contactschaduw, zodat het
    # apparaat op de muur zit en er niet voor zweeft
    beeld = beeld.convert("RGBA")
    for verspring, vervaag, dekking in ((int(30*S), int(30*S), 150), (int(7*S), int(7*S), 120)):
        vorm = Image.new("RGBA", app.size, (0, 0, 0, 0))
        vorm.paste((10, 24, 40, dekking), (0, 0), app)
        vlak = Image.new("RGBA", (B, H), (0, 0, 0, 0))
        vlak.paste(vorm, (x+verspring, y+int(verspring*1.25)), vorm)
        beeld = Image.alpha_composite(beeld, vlak.filter(ImageFilter.GaussianBlur(vervaag)))
    beeld.paste(app, (x, y), app)
    return beeld.convert("RGB")

def afwerking(beeld):
    masker = Image.new("L", (B, H), 0)
    ImageDraw.Draw(masker).ellipse([-int(.26*B), -int(.30*H), int(1.26*B), int(1.30*H)], fill=255)
    masker = masker.filter(ImageFilter.GaussianBlur(80*S))
    beeld = Image.composite(beeld, Image.new("RGB", (B, H), meng(DIEP, (0,0,0), .5)),
                            masker.point(lambda v: int(78 + v*.694)))
    random.seed(7)                                       # lichte korrel tegen het plastic effect
    ruis = Image.new("L", (B//4, H//4))
    ruis.putdata([random.gauss(128, 7) for _ in range(ruis.width*ruis.height)])
    ruis = ruis.resize((B, H), Image.BICUBIC)
    return Image.blend(beeld, Image.merge("RGB", (ruis, ruis, ruis)), 0.035)

def main():
    bron = sys.argv[1]
    uit = sys.argv[2] if len(sys.argv) > 2 else "."
    variant = sys.argv[3] if len(sys.argv) > 3 else "kamer"

    if variant == "detail":
        beeld = detail(bron)
        voorvoegsel = "app-detail"
    else:
        beeld = muur()
        beeld = raam(beeld)
        beeld = gloed(beeld)
        beeld = vloer(beeld)
        beeld = radiator(beeld)
        beeld = thermostaat(beeld, bron)
        voorvoegsel = "app"
    beeld = afwerking(beeld)

    for br, ho, naam in ((1000, 700, "xlarge"), (500, 350, "large"), (250, 175, "small")):
        beeld.resize((br, ho), Image.LANCZOS).save(f"{uit}/{voorvoegsel}-{naam}.png")
        print(f"{voorvoegsel}-{naam}.png  {br}x{ho}")

if __name__ == "__main__":
    main()
