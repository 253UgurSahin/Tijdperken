// Tests voor het soort oppervlak bij een kleur: baksteen wordt metselwerk, bruin wordt hout, en een draak blijft effen.
import { describe, expect, it } from 'vitest';
import { PAINT, SURFACE, sameSurfaceAs, surfaceOfHex } from '../src/util/surfacekind';

describe('soort oppervlak bij een kleur', () => {
  it('kent de vaste kleuren van de bouwdoos', () => {
    expect(surfaceOfHex(PAINT.brick)).toBe(SURFACE.masonry);
    expect(surfaceOfHex(PAINT.wood)).toBe(SURFACE.wood);
    expect(surfaceOfHex(PAINT.slate)).toBe(SURFACE.tiles);
    expect(surfaceOfHex(PAINT.thatch)).toBe(SURFACE.thatch);
    expect(surfaceOfHex(PAINT.plaster)).toBe(SURFACE.plaster);
    expect(surfaceOfHex(PAINT.metal)).toBe(SURFACE.metal);
    expect(surfaceOfHex(PAINT.soil)).toBe(SURFACE.plain); // aarde is bruin, maar geen hout
  });

  it('maakt geen verschil tussen hoofdletters, kleine letters en het hekje', () => {
    expect(surfaceOfHex(PAINT.brick.slice(1).toUpperCase())).toBe(SURFACE.masonry);
    expect(surfaceOfHex(PAINT.brick.toUpperCase())).toBe(SURFACE.masonry);
  });

  it('raadt onbekende kleuren naar hun tint', () => {
    expect(surfaceOfHex('#3b2a1a')).toBe(SURFACE.wood); // donkerbruin
    expect(surfaceOfHex('#9a9d97')).toBe(SURFACE.masonry); // neutraal grijs
    expect(surfaceOfHex('#f4f1e8')).toBe(SURFACE.plaster); // bijna wit
  });

  it('laat felle en donkere kleuren effen: geen bakstenen op een draak of een vlag', () => {
    expect(surfaceOfHex('#a8322a')).toBe(SURFACE.plain); // drakenrood
    expect(surfaceOfHex('#2f6fd6')).toBe(SURFACE.plain); // teamblauw
    expect(surfaceOfHex('#4d7d38')).toBe(SURFACE.plain); // blad
    expect(surfaceOfHex('#26231f')).toBe(SURFACE.plain); // bijna zwart
  });

  it('een afgeleide tint krijgt het oppervlak van zijn basiskleur', () => {
    sameSurfaceAs('#82442f', PAINT.brick); // de donkere plint van een bakstenen muur
    expect(surfaceOfHex('#82442f')).toBe(SURFACE.masonry);
  });

  it('een afgeleide tint overschrijft nooit een vaste kleur', () => {
    sameSurfaceAs(PAINT.wood, PAINT.brick);
    expect(surfaceOfHex(PAINT.wood)).toBe(SURFACE.wood);
  });

  it('onzin geeft een effen oppervlak in plaats van een fout', () => {
    expect(surfaceOfHex('geen kleur')).toBe(SURFACE.plain);
  });
});
