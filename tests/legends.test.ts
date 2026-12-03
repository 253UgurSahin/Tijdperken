// Tests voor de legendarische monumenten: de gegevens kloppen en je kunt er van elk maar één hebben.
import { describe, expect, it } from 'vitest';
import { B } from '../src/data/buildings';
import { LEGENDS, legendBlocked, legendsOwned, theLegend } from '../src/data/legends';
import { RES } from '../src/data/resources';

describe('legendarische monumenten', () => {
  it('er zijn er zes, van oud naar nieuw', () => {
    expect(LEGENDS).toHaveLength(6);
    const ages = LEGENDS.map(k => B[k].age);
    expect(ages).toEqual([...ages].sort((a, b) => a - b));
  });

  it('elk monument is versiering met veel sfeer, een lidwoord en een beschrijving', () => {
    for (const k of LEGENDS) {
      const d = B[k];
      expect(d.cat, k).toBe('deco');
      expect(d.article, k).toMatch(/^(de|het)$/);
      expect(d.desc, k).toBeTruthy();
      expect(d.charm!.v, k).toBeGreaterThanOrEqual(4);
      expect(d.charm!.r, k).toBeGreaterThanOrEqual(5);
    }
  });

  it('de kosten bestaan uit grondstoffen die je in dat tijdperk al kunt hebben', () => {
    for (const k of LEGENDS)
      for (const r of Object.keys(B[k].cost)) {
        expect(RES[r], `${k}: ${r}`).toBeTruthy();
        expect(RES[r].age ?? 0, `${k}: ${r}`).toBeLessThanOrEqual(B[k].age);
      }
  });

  it('latere monumenten geven meer sfeer dan eerdere', () => {
    const charm = LEGENDS.map(k => B[k].charm!.v);
    expect(charm).toEqual([...charm].sort((a, b) => a - b));
  });

  it('je kunt er van elk maar één hebben', () => {
    expect(legendBlocked('dragon', [])).toBeNull();
    expect(legendBlocked('dragon', [{ type: 'worldtree' }])).toBeNull();
    expect(legendBlocked('dragon', [{ type: 'dragon' }])).toContain('maar één');
  });

  it('gewone gebouwen mag je vaker neerzetten', () => {
    expect(legendBlocked('house', [{ type: 'house' }, { type: 'house' }])).toBeNull();
  });

  it('noemt het monument met het goede lidwoord', () => {
    expect(theLegend('worldtree')).toBe('de Wereldboom');
    expect(legendBlocked('starcrystal', [{ type: 'starcrystal' }])).toContain('het Sterrenkristal');
  });

  it('telt hoeveel monumenten er staan', () => {
    expect(legendsOwned([])).toBe(0);
    expect(legendsOwned([{ type: 'house' }, { type: 'dragon' }, { type: 'clockwork' }])).toBe(2);
  });
});
