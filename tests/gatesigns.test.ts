// De tekens op de sluitingen van de Sterrenpoort: voor elk tijdperk één, en netjes gevormd.
import { describe, expect, it } from 'vitest';
import { AGES } from '../src/data/ages';
import { AGE_SIGNS } from '../src/render/wonders/gatesigns';

describe('tekens op de Sterrenpoort', () => {
  it('er is precies één teken per tijdperk', () => {
    expect(AGE_SIGNS).toHaveLength(AGES.length);
    for (const sign of AGE_SIGNS) expect(sign.length).toBeGreaterThan(0);
  });

  it('elk stukje past in zijn vak', () => {
    for (const [u, v] of AGE_SIGNS.flat(2)) expect(Math.max(Math.abs(u), Math.abs(v))).toBeLessThan(1.2);
  });

  it('elk stukje loopt tegen de klok in (anders kijk je tegen de onzichtbare achterkant)', () => {
    for (const piece of AGE_SIGNS.flat()) {
      let turn = 0;
      piece.forEach(([u, v], k) => {
        const [nextU, nextV] = piece[(k + 1) % piece.length];
        turn += u * nextV - nextU * v;
      });
      expect(turn).toBeGreaterThan(0);
    }
  });
});
