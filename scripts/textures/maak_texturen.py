# Maakt van de opgehaalde foto's de bestanden die het spel laadt.
# Gebruik: python3 scripts/textures/maak_texturen.py <map met downloads> <doelmap> [maat]
#
# Elk materiaal wordt twee plaatjes:
#   <naam>.webp    de kleur, met de schaduw in de voegen erin. Gemiddeld is hij middengrijs (0,5): het spel vermenigvuldigt
#                  hem met de eigen kleur van een muur of dak. Zo kan één baksteen rood, bruin of geel zijn.
#   <naam>-d.webp  vier grijze vakken in één plaatje: de helling naar opzij en naar boven (samen de normal map),
#                  hoe ruw het is en hoe hoog. Grijs, want in kleur zou een webp de fijne lijntjes uitsmeren.
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from materialen import BOOM_BRONNEN, materialen  # noqa: E402

HELDER = np.array([0.2126, 0.7152, 0.0722])
KWALITEIT_KLEUR = 80
KWALITEIT_DATA = 72


def lees(bron, kaart, vorm='RGB'):
    """Eén kaart als getallen van 0 tot 1, of None als de bron hem niet heeft."""
    for einde in ('.jpg', '.png'):
        pad = os.path.join(bron, kaart + einde)
        if os.path.exists(pad):
            with Image.open(pad) as im:
                if vorm == 'L' and im.mode.startswith('I'):
                    a = np.asarray(im, dtype=np.float64)
                    return a / max(1.0, a.max())
                return np.asarray(im.convert(vorm), dtype=np.float64) / 255
    return None


def schaal(a, maat):
    """Verkleint een kaart netjes (per kanaal, zonder de getallen af te ronden)."""
    if a.ndim == 2:
        im = Image.fromarray(a.astype(np.float32), 'F')
        return np.asarray(im.resize((maat, maat), Image.LANCZOS), dtype=np.float64)
    return np.stack([schaal(a[..., k], maat) for k in range(a.shape[2])], axis=2)


def vervaag(a, breedte):
    """Vaag maken dat aan de randen doorloopt (de textuur herhaalt zich immers)."""
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.rfftfreq(w)[None, :]
    masker = np.exp(-2 * (np.pi * breedte * w) ** 2 * (fx**2 + fy**2))
    return np.fft.irfft2(np.fft.rfft2(a) * masker, s=a.shape)


def draai_kwart(a):
    return np.rot90(a, 1, axes=(0, 1))


def maak_kleur(m, bron):
    c = lees(bron, 'kleur')
    ao = lees(bron, 'ao', 'L')
    if ao is not None:
        c = c * (np.clip(ao, 0.02, 1)[..., None] ** (m['ao'] / 2.2))
    echt = c.reshape(-1, 3).mean(axis=0)
    licht = c @ HELDER
    c = c * ((licht.mean() / np.clip(vervaag(licht, 0.1), 0.02, None)) ** m['vlak'])[..., None]
    # Alles in verhouding tot het gemiddelde: 1 = gemiddeld, 2 = twee keer zo licht
    c = c / c.reshape(-1, 3).mean(axis=0)
    licht = (c @ HELDER)[..., None]
    c = licht + (c - licht) * m['kleur']
    c = np.clip(c, 0.01, None) ** m['contrast']
    c = c / c.reshape(-1, 3).mean(axis=0)
    # Heel lichte plekjes zacht afronden, want meer dan 2 past er niet in
    c = np.where(c > 1.5, 1.5 + (c - 1.5) / (1 + 2 * (c - 1.5)), c)
    if m['draai']:
        c = draai_kwart(c)
    return c * 0.5, echt


def maak_relief(m, bron, downloads):
    herhaal = 1
    if m['reliefVan']:
        soort, naam, herhaal = m['reliefVan']
        bron = os.path.join(downloads, f'{soort}-{naam}')
    n = lees(bron, 'relief') * 2 - 1
    hoogte = lees(bron, 'hoogte', 'L')
    if hoogte is None:
        hoogte = lees(bron, 'kleur') @ HELDER
    laag, hoog = np.percentile(hoogte, [1, 99])
    if hoog - laag < 0.02:
        # Deze bron heeft een lege hoogtekaart: dan nemen we hoe licht de foto is (voegen zijn donker)
        hoogte = lees(bron, 'kleur') @ HELDER
        laag, hoog = np.percentile(hoogte, [1, 99])
    hoogte = np.clip((hoogte - laag) / max(1e-3, hoog - laag), 0, 1)
    if herhaal > 1:
        n = np.tile(n, (herhaal, herhaal, 1))
        hoogte = np.tile(hoogte, (herhaal, herhaal))
    if m['draai']:
        n = draai_kwart(n)
        # De pijltjes zelf draaien mee: opzij wordt omhoog, omhoog wordt naar links
        n = np.stack([-n[..., 1], n[..., 0], n[..., 2]], axis=2)
        hoogte = draai_kwart(hoogte)
    n = n * np.array([m['relief'], m['relief'], 1])
    return n, hoogte


def bewaar(a, pad, kwaliteit):
    Image.fromarray(np.clip(np.round(a * 255), 0, 255).astype(np.uint8)).save(pad, quality=kwaliteit, method=6)
    return os.path.getsize(pad)


PAGINA = {
    'ph': ('Poly Haven', 'https://polyhaven.com/a/{}'),
    'acg': ('ambientCG', 'https://ambientcg.com/view?id={}'),
}


def schrijf_bronnen(doel):
    """De lijst met waar elk plaatje vandaan komt."""
    regels = [
        '# Bronnen van de texturen',
        '',
        'Alle plaatjes in deze map zijn gemaakt van foto-texturen van [Poly Haven](https://polyhaven.com/license) en',
        '[ambientCG](https://docs.ambientcg.com/license/). Die zijn **CC0**: iedereen mag ze gratis gebruiken en',
        'aanpassen, ook zonder naamsvermelding. Dank aan de makers.',
        '',
        'Deze lijst en de plaatjes worden gemaakt door `scripts/textures/maak_texturen.py`.',
        '',
        '| Bestand | Bron |',
        '| --- | --- |',
    ]
    for m in materialen():
        bronnen = [(m['bron'], m['id'])]
        if m['reliefVan']:
            bronnen.append(m['reliefVan'][:2])
        links = ', '.join(f'[{PAGINA[b][0]}: {i}]({PAGINA[b][1].format(i)})' for b, i in bronnen)
        regels.append(f"| {m['naam']} | {links} |")
    links = ', '.join(f'[ambientCG: {i}]({PAGINA["acg"][1].format(i)})' for i in BOOM_BRONNEN)
    regels.append(f'| bomen (gemaakt met `maak_bomen.py`) | {links} |')
    with open(os.path.join(doel, 'BRONNEN.md'), 'w') as f:
        f.write('\n'.join(regels) + '\n')


def main():
    if len(sys.argv) < 3:
        sys.exit('Gebruik: python3 maak_texturen.py <map met downloads> <doelmap> [maat]')
    downloads, doel = sys.argv[1], sys.argv[2]
    maat = int(sys.argv[3]) if len(sys.argv) > 3 else 512
    os.makedirs(doel, exist_ok=True)
    totaal = 0
    for m in materialen():
        bron = os.path.join(downloads, f"{m['bron']}-{m['id']}")
        kleur, echt = maak_kleur(m, bron)
        n, hoogte = maak_relief(m, bron, downloads)
        ruw = lees(bron, 'ruw', 'L')
        if m['draai']:
            ruw = draai_kwart(ruw)
        kleur = schaal(kleur, maat)
        n = schaal(n, maat)
        n = n / np.linalg.norm(n, axis=2, keepdims=True)
        vakken = np.block([
            [n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5],
            [schaal(ruw, maat), schaal(hoogte, maat)],
        ])
        a = bewaar(kleur, os.path.join(doel, m['naam'] + '.webp'), KWALITEIT_KLEUR)
        b = bewaar(vakken, os.path.join(doel, m['naam'] + '-d.webp'), KWALITEIT_DATA)
        totaal += a + b
        hexkleur = '#' + ''.join(f'{int(round(v * 255)):02x}' for v in echt)
        print(f"{m['naam']:12s} {hexkleur}  ruw {ruw.mean():.2f}  {a // 1024:4d} + {b // 1024:4d} kB")
    schrijf_bronnen(doel)
    print(f'samen {totaal / 1e6:.1f} MB')


main()
