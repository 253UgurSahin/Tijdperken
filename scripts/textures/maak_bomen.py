#!/usr/bin/env python3
# Maakt public/textures/bomen.webp: één plaatje met blad, naalden, kale takken, bloesem en schors voor alle bomen.
#
# Gebruik:  python3 scripts/textures/maak_bomen.py <map met bronnen> <uitvoermap>
#   De bronnen zijn bladfoto's van ambientCG (CC0), elk uitgepakt in een eigen map 'acg-<naam>' (1K-JPG).
#   Halen kan met haal_bronnen.py; de lijst staat in materialen.py (BOOM_BRONNEN).
#
# Het plaatje bestaat uit 4 bij 4 vakken van 256 pixels. De volgorde is dezelfde als CELL in src/render/treeatlas.ts.
# De kleuren zijn genormaliseerd: gemiddeld half grijs, want de echte kleur (en dus het seizoen) komt uit het spel.
# Alleen bloesem, kale takken en berkenschors houden hun eigen kleur.
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

VAK = 256
GROOT = 1024  # we tekenen elk vak vier keer zo groot en verkleinen het daarna: dat geeft zachte randen
VAKKEN = ['eik1', 'eik2', 'berk1', 'berk2',
          'spar1', 'spar2', 'den', 'struik',
          'kaal1', 'kaal2', 'bloesem', 'dicht',
          'schors-eik', 'schors-berk', 'schors-den', 'gras']


def lees(bron, naam):
    """Kleur en doorzichtigheid van een bladset als één RGBA-plaatje."""
    pad = os.path.join(bron, f'acg-{naam}', f'{naam}_1K-JPG_')
    kleur = Image.open(pad + 'Color.jpg').convert('RGB')
    if not os.path.exists(pad + 'Opacity.jpg'):
        return kleur
    kleur.putalpha(Image.open(pad + 'Opacity.jpg').convert('L').resize(kleur.size))
    return kleur


def losse_bladeren(plaatje, minimaal=1500):
    """Knip elk los blad uit een bladset (aaneengesloten stukken die niet doorzichtig zijn)."""
    klein = plaatje.resize((plaatje.width // 4, plaatje.height // 4), Image.BILINEAR)
    vol = np.asarray(klein)[..., 3] > 60
    gezien = np.zeros(vol.shape, bool)
    stukken = []
    for y, x in zip(*np.nonzero(vol)):
        if gezien[y, x]:
            continue
        stapel, x0, y0, x1, y1, n = [(y, x)], x, y, x, y, 0
        gezien[y, x] = True
        while stapel:
            cy, cx = stapel.pop()
            n += 1
            x0, x1, y0, y1 = min(x0, cx), max(x1, cx), min(y0, cy), max(y1, cy)
            for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                if 0 <= ny < vol.shape[0] and 0 <= nx < vol.shape[1] and vol[ny, nx] and not gezien[ny, nx]:
                    gezien[ny, nx] = True
                    stapel.append((ny, nx))
        if n * 16 >= minimaal:
            stukken.append(plaatje.crop((max(0, x0 * 4 - 4), max(0, y0 * 4 - 4), x1 * 4 + 8, y1 * 4 + 8)))
    return stukken


class Doek:
    """Een leeg vak waarop bladeren over elkaar geplakt worden; elk blad geeft schaduw op wat eronder ligt."""

    def __init__(self):
        self.kleur = np.zeros((GROOT, GROOT, 3), np.float32)
        self.dekking = np.zeros((GROOT, GROOT), np.float32)

    def plak(self, blad, x, y, hoek, lengte, licht, schaduw=0.45):
        """Plak een blad met zijn steel op (x, y), wijzend naar `hoek` (0 = omhoog, met de klok mee)."""
        schaal = lengte / blad.height
        blad = blad.resize((max(2, int(blad.width * schaal)), max(2, int(lengte))), Image.LANCZOS)
        kant = int(max(blad.size) * 2) + 8
        vel = Image.new('RGBA', (kant, kant))
        vel.paste(blad, (kant // 2 - blad.width // 2, kant // 2 - blad.height))  # steel in het midden
        vel = vel.rotate(-math.degrees(hoek), Image.BICUBIC)
        links, boven = int(x - kant / 2), int(y - kant / 2)
        a = np.asarray(vel, np.float32) / 255
        self._leg(a[..., :3] * licht, a[..., 3], links, boven, schaduw)

    def _leg(self, rgb, alfa, links, boven, schaduw):
        x0, y0 = max(0, links), max(0, boven)
        x1, y1 = min(GROOT, links + alfa.shape[1]), min(GROOT, boven + alfa.shape[0])
        if x1 <= x0 or y1 <= y0:
            return
        stuk = np.s_[y0:y1, x0:x1]
        bron = np.s_[y0 - boven:y1 - boven, x0 - links:x1 - links]
        if schaduw:
            zacht = Image.fromarray((alfa * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9))
            donker = np.asarray(zacht, np.float32) / 255
            donker = np.roll(donker, (10, 4), (0, 1))  # het licht komt van boven
            self.kleur[stuk] *= (1 - schaduw * donker[bron])[..., None]
        a = alfa[bron][..., None]
        self.kleur[stuk] = self.kleur[stuk] * (1 - a) + rgb[bron] * a
        self.dekking[stuk] = np.maximum(self.dekking[stuk], alfa[bron])

    def lijn(self, punten, dikte, kleur):
        """Een takje: een lijn die naar het eind dunner wordt."""
        vel = Image.new('RGBA', (GROOT, GROOT))
        d = ImageDraw.Draw(vel)
        for i in range(len(punten) - 1):
            w = max(1, dikte * (1 - 0.6 * i / len(punten)))
            d.line([punten[i], punten[i + 1]], fill=kleur, width=int(round(w)))
        a = np.asarray(vel, np.float32) / 255
        self._leg(a[..., :3], a[..., 3], 0, 0, 0)

    def klaar(self):
        return self.kleur, self.dekking


def pluk(bladeren, seed, aantal, lengte, straal=420, spreiding=0.9):
    """Een pluk blad: bladeren die vanuit het midden naar alle kanten wijzen, de achterste het donkerst."""
    r = random.Random(seed)
    doek = Doek()
    bochten = [r.uniform(0.72, 1.0) for _ in range(9)]
    for i in range(aantal):
        t = i / (aantal - 1)  # 0 = achteraan, 1 = vooraan
        hoek = r.uniform(0, math.tau)
        k = hoek / math.tau * 9
        rand = bochten[int(k) % 9] * (1 - k % 1) + bochten[(int(k) + 1) % 9] * (k % 1)
        ver = straal * rand * math.sqrt(r.random()) * (1 - 0.35 * t)
        x, y = 512 + math.sin(hoek) * ver, 512 - math.cos(hoek) * ver
        maat = lengte * r.uniform(0.75, 1.2)
        # Niet buiten het vak: daar zou een blad recht afgesneden zijn
        # In het midden wijst blad alle kanten op, aan de rand naar buiten
        wijst = hoek + r.uniform(-spreiding, spreiding) * (1 + 2.5 * max(0, 1 - ver / (straal * 0.5)))
        eind = max(abs(x + math.sin(wijst) * maat - 512), abs(y - math.cos(wijst) * maat - 512))
        if eind > 470:
            maat *= 0.6
        doek.plak(r.choice(bladeren), x, y, wijst, maat, (0.42 + 0.68 * t) * r.uniform(0.86, 1.14))
    return doek.klaar()


def dicht(bladeren, seed, lengte):
    """Een vol vlak blad zonder gaten, voor het donkere binnenste van een kruin."""
    r = random.Random(seed)
    doek = Doek()
    doek.kleur[:] = 0.12
    doek.dekking[:] = 1
    for i in range(420):
        t = i / 419
        doek.plak(r.choice(bladeren), r.uniform(-20, 1044), r.uniform(-20, 1100), r.uniform(-1.2, 1.2),
                  lengte * r.uniform(0.8, 1.2), (0.4 + 0.6 * t) * r.uniform(0.85, 1.15))
    return doek.klaar()


def sparretak(takken, seed):
    """Een brede sparrentak: de aanhechting onderaan, zijtakken die naar buiten en omhoog wijzen."""
    r = random.Random(seed)
    doek = Doek()
    delen = []
    for h, l in ((0.1, 0.56), (0.24, 0.54), (0.38, 0.48), (0.52, 0.4), (0.66, 0.3)):
        for kant in (-1, 1):
            delen.append((h, kant * r.uniform(0.75, 1.05), l * r.uniform(0.9, 1.1)))
    delen.sort(key=lambda d: d[0])
    for i, (h, hoek, l) in enumerate(delen):
        doek.plak(r.choice(takken), 512, 1000 - h * 960, hoek, l * 960, 0.6 + 0.4 * i / len(delen))
    doek.plak(takken[-1], 512, 1005, r.uniform(-0.06, 0.06), 960, 1.1)
    return doek.klaar()


def dennenpluk(seed):
    """Bosjes lange naalden, zoals bij een grove den."""
    r = random.Random(seed)
    doek = Doek()
    for i in range(40):
        t = i / 39
        hoek, ver = r.uniform(0, math.tau), 375 * math.sqrt(r.random()) * (1 - 0.3 * t)
        x, y = 512 + math.sin(hoek) * ver, 512 - math.cos(hoek) * ver
        vel = Image.new('RGBA', (GROOT, GROOT))
        d = ImageDraw.Draw(vel)
        licht = (0.45 + 0.6 * t) * r.uniform(0.85, 1.15)
        for _ in range(64):
            a, l = r.uniform(0, math.tau), r.uniform(90, 165)
            g = licht * r.uniform(0.7, 1.25)
            d.line([(x, y), (x + math.sin(a) * l, y - math.cos(a) * l)],
                   fill=(int(min(255, 92 * g)), int(min(255, 118 * g)), int(min(255, 62 * g)), 255), width=5)
        a = np.asarray(vel, np.float32) / 255
        doek._leg(a[..., :3], a[..., 3], 0, 0, 0.35)
    return doek.klaar()


def kale_takken(seed):
    """Takjes in de winter: ze groeien vanuit het midden naar buiten en splitsen zich steeds."""
    r = random.Random(seed)
    doek = Doek()

    def groei(x, y, hoek, lengte, dikte):
        punten = [(x, y)]
        for _ in range(4):
            hoek += r.uniform(-0.22, 0.22)
            x, y = x + math.sin(hoek) * lengte / 4, y - math.cos(hoek) * lengte / 4
            punten.append((x, y))
        g = r.uniform(0.75, 1.15)
        doek.lijn(punten, dikte, (int(92 * g), int(78 * g), int(66 * g), 255))
        if dikte < 5:
            return
        for k in (1, 2, 3, 4):
            px, py = punten[k]
            kant = r.choice((-1, 1))
            groei(px, py, hoek + kant * r.uniform(0.4, 0.9), lengte * r.uniform(0.45, 0.65), dikte * 0.62)

    for i in range(6):
        groei(512, 512, i / 6 * math.tau + r.uniform(-0.3, 0.3), r.uniform(270, 340), 15)
    return doek.klaar()


def bloesem(bladeren, seed):
    """Trosjes witte en lichtroze bloemen met vijf blaadjes, met hier en daar een jong blad."""
    r = random.Random(seed)
    doek = Doek()
    for i in range(230):
        t = i / 229
        hoek, ver = r.uniform(0, math.tau), 400 * math.sqrt(r.random()) * (1 - 0.25 * t)
        x, y = 512 + math.sin(hoek) * ver, 512 - math.cos(hoek) * ver
        if r.random() < 0.16:
            doek.plak(r.choice(bladeren), x, y, hoek + r.uniform(-1, 1), 90, 0.45 + 0.4 * t)
            continue
        vel = Image.new('RGBA', (140, 140))
        d = ImageDraw.Draw(vel)
        licht = (0.62 + 0.4 * t) * r.uniform(0.92, 1.05)
        roze = r.uniform(0.8, 0.95)
        kleur = tuple(int(min(255, 255 * licht * k)) for k in (0.97, roze, (roze + 1) / 2)) + (255,)
        draai, maat = r.uniform(0, 1), r.uniform(17, 25)
        for k in range(5):
            a = (k + draai) / 5 * math.tau
            cx, cy = 70 + math.sin(a) * maat, 70 - math.cos(a) * maat
            d.ellipse([cx - maat * 0.8, cy - maat * 0.8, cx + maat * 0.8, cy + maat * 0.8], fill=kleur)
        d.ellipse([64, 64, 76, 76], fill=(int(200 * licht), int(150 * licht), int(90 * licht), 255))
        a = np.asarray(vel, np.float32) / 255
        doek._leg(a[..., :3], a[..., 3], int(x - 70), int(y - 70), 0.3)
    return doek.klaar()


def graspol(sprieten, seed):
    """Een pol hoog gras: sprieten die onderaan bij elkaar komen en naar buiten waaieren."""
    r = random.Random(seed)
    doek = Doek()
    for i in range(46):
        t = i / 45
        hoek = r.gauss(0, 0.36)
        doek.plak(r.choice(sprieten), 512 + r.gauss(0, 60), 1015, hoek, r.uniform(480, 940) * (1 - abs(hoek) * 0.4),
                  (0.5 + 0.6 * t) * r.uniform(0.85, 1.15), 0.25)
    return doek.klaar()


def berkenschors(seed):
    """Witte schors met donkere streepjes dwars op de stam."""
    r = random.Random(seed)
    ruis = np.random.default_rng(seed).normal(0, 1, (64, 64)).astype(np.float32)
    vlek = np.asarray(Image.fromarray(ruis).resize((GROOT, GROOT), Image.BICUBIC))
    kleur = np.repeat((0.8 + vlek * 0.035)[..., None], 3, 2) * np.array([1.0, 0.985, 0.95], np.float32)
    vel = Image.new('L', (GROOT, GROOT))
    d = ImageDraw.Draw(vel)
    for _ in range(85):
        x, y, w, h = r.uniform(0, 1024), r.uniform(0, 1024), r.uniform(30, 210), r.uniform(5, 16)
        d.ellipse([x - w / 2, y - h / 2, x + w / 2, y + h / 2], fill=int(r.uniform(120, 240)))
    for _ in range(9):  # oude takken: grote donkere vlekken
        x, y, w = r.uniform(0, 1024), r.uniform(0, 1024), r.uniform(60, 130)
        d.polygon([(x - w, y + w * 0.3), (x, y - w * 0.6), (x + w, y + w * 0.3), (x, y + w * 0.1)], fill=235)
    streep = np.asarray(vel.filter(ImageFilter.GaussianBlur(2)), np.float32)[..., None] / 255
    kleur = kleur * (1 - streep) + np.array([0.13, 0.12, 0.11], np.float32) * streep
    return kleur, np.ones((GROOT, GROOT), np.float32)


def schors(plaatje):
    """Een vierkant stuk schors uit een foto."""
    kant = min(plaatje.size)
    beeld = plaatje.convert('RGB').crop((0, 0, kant, kant)).resize((GROOT, GROOT), Image.LANCZOS)
    return np.asarray(beeld, np.float32) / 255, np.ones((GROOT, GROOT), np.float32)


def verklein(kleur, dekking):
    """Van groot naar klein, waarbij doorzichtige pixels de kleur niet donker maken."""
    k = GROOT // VAK
    a = dekking.reshape(VAK, k, VAK, k).mean((1, 3))
    c = (kleur * dekking[..., None]).reshape(VAK, k, VAK, k, 3).mean((1, 3))
    return c / np.maximum(a, 1e-4)[..., None], a


def normaliseer(kleur, dekking, kleurverschil=0.45, contrast=0.9):
    """Gemiddeld half grijs; van het kleurverschil binnen het plaatje blijft een deel over."""
    gewicht = dekking / dekking.sum()
    gemiddeld = (kleur * gewicht[..., None]).sum((0, 1))
    verhouding = kleur / np.maximum(gemiddeld, 1e-3)
    grijs = verhouding.mean(2, keepdims=True)
    verhouding = grijs + (verhouding - grijs) * kleurverschil
    return np.clip(0.5 * (1 + (verhouding - 1) * contrast), 0, 1)


def vervaag(vlak, straal):
    """Een vlak getallen zacht uitsmeren, eerst opzij en dan omhoog."""
    k = np.exp(-0.5 * (np.arange(-2 * straal, 2 * straal + 1) / straal) ** 2)
    k /= k.sum()
    for as_ in (0, 1):
        vlak = np.apply_along_axis(lambda rij: np.convolve(rij, k, mode='same'), as_, vlak)
    return vlak


def vul_rand(kleur, dekking):
    """Geef doorzichtige pixels de kleur van het blad ernaast: anders krijgt blad een lichte of donkere rand."""
    uit, klaar = kleur.copy(), dekking > 0.02
    for straal in (1, 2, 4, 8, 16):
        gewicht = vervaag(dekking, straal)
        nieuw = np.stack([vervaag(kleur[..., k] * dekking, straal) for k in range(3)], 2)
        raak = ~klaar & (gewicht > 1e-3)
        uit[raak] = (nieuw / np.maximum(gewicht, 1e-6)[..., None])[raak]
        klaar |= raak
    uit[~klaar] = 0.5
    return uit


def main():
    bron, uit = sys.argv[1], sys.argv[2]
    eik = losse_bladeren(lees(bron, 'LeafSet016'))
    berk = losse_bladeren(lees(bron, 'LeafSet014')) + losse_bladeren(lees(bron, 'LeafSet024'))
    struik = losse_bladeren(lees(bron, 'LeafSet002'))
    # De sparrentakken liggen op de foto met hun aanhechting rechts: draaien, zodat die onderaan komt
    takken = sorted((t.rotate(-90, expand=True) for t in losse_bladeren(lees(bron, 'LeafSet019'), 6000)),
                    key=lambda t: t.height)
    halmen = losse_bladeren(lees(bron, 'Foliage001'), 900) + losse_bladeren(lees(bron, 'Foliage006'), 900)
    sprieten = [h if h.height > h.width else h.rotate(90, expand=True) for h in halmen]
    print('bladeren:', len(eik), len(berk), len(struik), len(takken), len(sprieten))
    vakken = {
        'eik1': pluk(eik, 1, 150, 140),
        'eik2': pluk(eik, 2, 135, 148, 435),
        'berk1': pluk(berk, 3, 210, 100),
        'berk2': pluk(berk, 4, 185, 108, 435),
        'spar1': sparretak(takken, 5),
        'spar2': sparretak(takken, 6),
        'den': dennenpluk(7),
        'struik': pluk(struik, 8, 120, 170, 420),
        'kaal1': kale_takken(9),
        'kaal2': kale_takken(10),
        'bloesem': bloesem(berk, 11),
        'dicht': dicht(berk, 12, 150),
        'schors-eik': schors(lees(bron, 'Bark012')),
        'schors-berk': berkenschors(13),
        'schors-den': schors(lees(bron, 'Bark004')),
        'gras': graspol(sprieten, 14),
    }
    eigen_kleur = {'bloesem', 'kaal1', 'kaal2', 'schors-berk'}
    vel = np.zeros((VAK * 4, VAK * 4, 4), np.float32)
    for i, naam in enumerate(VAKKEN):
        kleur, dekking = verklein(*vakken[naam])
        if naam not in eigen_kleur:
            kleur = normaliseer(kleur, dekking, 0.15 if naam in ('gras', 'spar1', 'spar2') else 0.45)
        rij, kolom = divmod(i, 4)
        plek = np.s_[rij * VAK:(rij + 1) * VAK, kolom * VAK:(kolom + 1) * VAK]
        vel[plek][..., :3] = vul_rand(np.clip(kleur, 0, 1), dekking)
        vel[plek][..., 3] = dekking
    beeld = Image.fromarray((np.clip(vel, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    os.makedirs(uit, exist_ok=True)
    doel = os.path.join(uit, 'bomen.webp')
    beeld.save(doel, quality=84, alpha_quality=90, method=6, exact=True)
    print(doel, os.path.getsize(doel) // 1000, 'kB')


if __name__ == '__main__':
    main()
