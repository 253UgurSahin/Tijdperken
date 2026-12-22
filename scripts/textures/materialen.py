# De lijst met materialen: van welke foto's elke laag gemaakt is.
# De volgorde en de namen horen bij MATERIALS in src/data/materials.ts.
#
#   bron     'ph' = Poly Haven, 'acg' = ambientCG (allebei CC0: vrij te gebruiken, ook zonder naam erbij)
#   id       de naam van de textuur op die site
#   draai    True = een kwart gedraaid (dan lopen planken en nerf van links naar rechts)
#   vlak     0..1: hoe sterk grote lichte en donkere vlekken weggehaald worden. Zo zie je minder dat het zich herhaalt.
#   kleur    0..1: hoeveel kleurverschil binnen de textuur blijft (de grondkleur zelf komt uit het spel)
#   contrast hoe sterk licht en donker verschillen (1 = zoals op de foto)
#   relief   hoe diep de textuur lijkt (sterkte van de normal map)
#   ao       hoe sterk de schaduw in voegen en kieren in de kleur gebakken wordt
#   reliefVan een andere textuur voor alleen het reliëf: (bron, id, hoe vaak herhaald)

STANDAARD = dict(draai=False, vlak=0.5, kleur=0.8, contrast=1.0, relief=1.0, ao=1.0, reliefVan=None)

MATERIALEN = [
    # Muren
    dict(naam='veldsteen', bron='ph', id='stone_wall', vlak=0.6, ao=1.3),
    dict(naam='blokken', bron='ph', id='sandstone_blocks_05', vlak=0.5, ao=1.2, kleur=0.6),
    dict(naam='hardsteen', bron='ph', id='medieval_blocks_03', vlak=0.5, ao=1.2),
    dict(naam='baksteen', bron='ph', id='medieval_red_brick', vlak=0.6, ao=1.2, kleur=0.7),
    dict(naam='pleister', bron='ph', id='plastered_wall_03', vlak=0.3, kleur=0.6, reliefVan=('ph', 'patterned_clay_plaster', 2)),
    dict(naam='beton', bron='ph', id='concrete_wall_008', vlak=0.4, contrast=1.2),
    # Hout
    dict(naam='planken', bron='ph', id='wooden_planks', vlak=0.3, contrast=1.3, ao=1.5),
    dict(naam='balk', bron='ph', id='rough_wood', draai=True, vlak=0.5, kleur=0.6),
    dict(naam='schors', bron='acg', id='Bark001', vlak=0.4, kleur=0.7),
    # Daken
    dict(naam='riet', bron='ph', id='thatch_roof_angled', vlak=0.5, contrast=1.3, ao=1.2),
    dict(naam='dakpan', bron='ph', id='roof_09', vlak=0.6, kleur=0.6, ao=1.1),
    dict(naam='leisteen', bron='ph', id='grey_roof_01', vlak=0.7, kleur=0.7),
    dict(naam='shingel', bron='ph', id='roof_slates_02', vlak=0.7, kleur=0.7, ao=1.2),
    # Metaal en techniek
    dict(naam='golfplaat', bron='ph', id='corrugated_iron_02', vlak=0.3, ao=1.4),
    dict(naam='staal', bron='ph', id='metal_plate_02', vlak=0.5, kleur=0.7),
    dict(naam='verf', bron='ph', id='blue_metal_plate', vlak=0.6, kleur=0.4),
    dict(naam='zonnepaneel', bron='acg', id='SolarPanel003', vlak=0.2, kleur=1.0),
    # Grond
    dict(naam='gras', bron='acg', id='Grass004', vlak=0.8, kleur=0.9),
    dict(naam='wei', bron='acg', id='Ground037', vlak=0.5, kleur=0.9),
    dict(naam='bos', bron='ph', id='forest_leaves_03', vlak=0.8, kleur=0.6, contrast=0.6),
    dict(naam='aarde', bron='acg', id='Ground103', vlak=0.7, kleur=0.7),
    dict(naam='grind', bron='acg', id='Gravel041', vlak=0.8, kleur=0.8),
    dict(naam='kei', bron='ph', id='cobblestone_floor_08', vlak=0.6, kleur=0.7, ao=1.3),
    dict(naam='tegel', bron='ph', id='rock_tile_floor', vlak=0.6, kleur=0.7, ao=1.2),
    dict(naam='asfalt', bron='ph', id='aerial_asphalt_01', vlak=0.5, kleur=0.4),
    dict(naam='zand', bron='acg', id='Ground080', vlak=0.7, kleur=0.7, contrast=1.2),
    dict(naam='rots', bron='acg', id='Rock028', vlak=0.5, kleur=0.6),
    dict(naam='sneeuw', bron='acg', id='Snow010A', vlak=0.6, kleur=0.6),
    dict(naam='akker', bron='ph', id='farm_soil', vlak=0.6, kleur=0.7),
    dict(naam='zout', bron='ph', id='mud_cracked_dry_03', vlak=0.6, kleur=0.6),
    dict(naam='puin', bron='ph', id='rocks_ground_01', vlak=0.6, kleur=0.7),
]


# De foto's van blad, naalden en schors voor maak_bomen.py (ambientCG)
BOOM_BRONNEN = ['LeafSet002', 'LeafSet014', 'LeafSet016', 'LeafSet019', 'LeafSet024', 'Foliage001', 'Foliage006',
                'Bark004', 'Bark012']


def materialen():
    """De lijst met alle standaardwaarden ingevuld."""
    return [{**STANDAARD, **m} for m in MATERIALEN]
