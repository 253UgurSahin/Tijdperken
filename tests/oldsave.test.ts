// Een echt opgeslagen spel uit versie 1.2.0 moet blijven laden: het dorp staat er nog, en iedereen gaat weer aan het werk.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadGame, serialize } from '../src/game/save';
import { G } from '../src/game/state';
import { play } from './help/village';

const saved = readFileSync(new URL('./files/spel-1.2.0.txt', import.meta.url), 'utf8');

describe('een spel uit versie 1.2.0', () => {
  it('laadt met alles erin, en speelt gewoon verder', () => {
    expect(loadGame(saved)).toBeTruthy();
    const kinds = G.bs.map(b => b.type);
    expect(kinds).toEqual(expect.arrayContaining(['townhall', 'campfire', 'farm', 'hut', 'watchtower']));
    expect(G.vs.map(v => v.job)).toEqual(['auto', 'wood', 'build', 'food', 'stone', 'auto', 'auto']);
    expect(G.rivals.length).toBe(2);
    const before = G.stats.gathered;
    play(60);
    expect(G.stats.gathered).toBeGreaterThan(before + 50);
    expect(G.vs.map(v => v.job).slice(0, 5)).toEqual(['auto', 'wood', 'build', 'food', 'stone']);
  });

  it('kan daarna opnieuw bewaard worden', () => {
    loadGame(saved);
    play(2);
    const town = G.bs.length;
    expect(loadGame(serialize())).toBeTruthy();
    expect(G.bs.length).toBe(town);
  });
});
