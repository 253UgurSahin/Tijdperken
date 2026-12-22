# Haalt de foto's voor de materialen op bij Poly Haven en ambientCG (allebei CC0).
# Gebruik: python3 scripts/textures/haal_bronnen.py <map voor de downloads>
# Zet die map buiten het project: de bronnen zijn groot en horen niet in git.
import json
import os
import subprocess
import sys
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from materialen import BOOM_BRONNEN, materialen  # noqa: E402

# Zo heten de kaarten bij ons, met ernaast de naam bij Poly Haven en bij ambientCG
PH_KAARTEN = {'kleur': 'Diffuse', 'relief': 'nor_gl', 'ruw': 'Rough', 'ao': 'AO', 'hoogte': 'Displacement'}
ACG_KAARTEN = {
    'kleur': '_Color.jpg',
    'relief': '_NormalGL.jpg',
    'ruw': '_Roughness.jpg',
    'ao': '_AmbientOcclusion.jpg',
    'hoogte': '_Displacement.jpg',
}


def haal(url, doel):
    """Eén bestand ophalen met curl (die kent de proxy en de certificaten van deze computer)."""
    if os.path.exists(doel) and os.path.getsize(doel) > 0:
        return
    subprocess.run(['curl', '-sSfL', '-m', '120', '--retry', '3', '-o', doel, url], check=True)


def haal_polyhaven(naam, doelmap):
    lijst = os.path.join(doelmap, 'bestanden.json')
    haal(f'https://api.polyhaven.com/files/{naam}', lijst)
    with open(lijst) as f:
        bestanden = json.load(f)
    for ons, hun in PH_KAARTEN.items():
        keuze = bestanden.get(hun, {}).get('1k', {})
        if 'jpg' in keuze:
            haal(keuze['jpg']['url'], os.path.join(doelmap, ons + '.jpg'))
        elif 'png' in keuze:
            haal(keuze['png']['url'], os.path.join(doelmap, ons + '.png'))


def haal_ambientcg(naam, doelmap):
    pakket = os.path.join(doelmap, 'pakket.zip')
    haal(f'https://ambientcg.com/get?file={naam}_1K-JPG.zip', pakket)
    with zipfile.ZipFile(pakket) as z:
        for ons, einde in ACG_KAARTEN.items():
            for bestand in z.namelist():
                if bestand.endswith(einde):
                    with open(os.path.join(doelmap, ons + '.jpg'), 'wb') as uit:
                        uit.write(z.read(bestand))


def haal_blad(naam, doelmap):
    """Een bladset: alle plaatjes gewoon uitpakken, want maak_bomen.py zoekt ze onder hun eigen naam."""
    pakket = os.path.join(doelmap, 'pakket.zip')
    haal(f'https://ambientcg.com/get?file={naam}_1K-JPG.zip', pakket)
    with zipfile.ZipFile(pakket) as z:
        for bestand in z.namelist():
            if bestand.endswith('.jpg'):
                with open(os.path.join(doelmap, os.path.basename(bestand)), 'wb') as uit:
                    uit.write(z.read(bestand))


def main():
    if len(sys.argv) != 2:
        sys.exit('Gebruik: python3 haal_bronnen.py <map voor de downloads>')
    nodig = set()
    for m in materialen():
        nodig.add((m['bron'], m['id']))
        if m['reliefVan']:
            nodig.add(m['reliefVan'][:2])
    for bron, naam in sorted(nodig):
        doelmap = os.path.join(sys.argv[1], f'{bron}-{naam}')
        os.makedirs(doelmap, exist_ok=True)
        (haal_polyhaven if bron == 'ph' else haal_ambientcg)(naam, doelmap)
        print(bron, naam, sorted(b for b in os.listdir(doelmap) if b.endswith(('.jpg', '.png'))))
    for naam in BOOM_BRONNEN:
        doelmap = os.path.join(sys.argv[1], f'acg-{naam}')
        os.makedirs(doelmap, exist_ok=True)
        haal_blad(naam, doelmap)
        print('blad', naam)


main()
