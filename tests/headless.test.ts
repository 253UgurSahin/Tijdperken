// Speelt het spel zonder browser: zo weten we dat de spelregels ook op een server draaien.
import { beforeAll, describe, expect, it } from 'vitest';
import { runCommand } from '../src/game/commands';
import { checkCommand } from '../src/game/commands/shapes';
import { loadGame, serialize } from '../src/game/save';
import { G, newGame } from '../src/game/state';
import { placeBuilding, spawnUnit } from '../src/game/entities';
import { canPlace } from '../src/game/placement';
import { CX, CY } from '../src/config';
import { play, playLong } from './help/village';

/** Een plek dicht bij het stamhuis waar dit gebouw kan staan. */
function freeSpot(type: string): [number, number] {
  for (let r = 3; r < 14; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) if (!canPlace(type, CX + dx, CY + dy, true)) return [CX + dx, CY + dy];
  throw new Error('geen plek voor ' + type);
}

describe('het spel zonder browser', () => {
  beforeAll(() => {
    newGame({ seed: 4321, rivals: 2, map: 'continent', diff: 1 });
  });

  it('begint met een dorp en dorpelingen', () => {
    expect(G.bs.some(b => b.type === 'townhall')).toBe(true);
    expect(G.vs.length).toBeGreaterThanOrEqual(5);
    expect(G.rivals.length).toBe(2);
  });

  it('laat dorpelingen grondstoffen halen', () => {
    play(60);
    expect(G.t).toBeGreaterThan(59);
    expect(G.stats.gathered).toBeGreaterThan(0);
  });

  it('voert bevelen uit: een huis bouwen en soldaten laten lopen', () => {
    for (const r in G.res) G.res[r] = 1000;
    const [x, y] = freeSpot('hut');
    const before = G.bs.length;
    runCommand({ c: 'place', type: 'hut', x, y, vs: [] });
    expect(G.bs.length).toBe(before + 1);
    const u = spawnUnit('spear', CX + 1, CY + 4);
    runCommand({ c: 'move', us: [u.id], x: CX + 5.5, y: CY + 4.5, mode: 'move' });
    expect(u.order).toBe('move');
    play(8);
    expect(Math.hypot(u.x - (CX + 5.5), u.y - (CY + 4.5))).toBeLessThan(2.5);
  });

  it('weigert kapotte bevelen', () => {
    expect(checkCommand({ c: 'place', type: 'house', x: 'nee', y: 3, vs: [] })).toBeNull();
    expect(checkCommand({ c: 'bestaatniet' })).toBeNull();
    // Een muur van een miljard tegels: daar zou de server nooit mee klaar zijn
    expect(checkCommand({ c: 'demolishLine', x: 5, y: 5, x2: 1e300, y2: 5 })).toBeNull();
    expect(checkCommand({ c: 'placeLine', type: 'wall', x: 5, y: 5, x2: 1e9, y2: 5, vs: [] })).toBeNull();
    // Op elke lijst staat een 'toString', maar het is geen grondstof
    expect(checkCommand({ c: 'gift', to: 1, res: 'toString', n: 10 })).toBeNull();
    expect(checkCommand({ c: 'gift', to: 1, res: 'wood', n: 10 })).toEqual({
      c: 'gift',
      to: 1,
      res: 'wood',
      n: 10,
    });
    expect(checkCommand(null)).toBeNull();
    expect(checkCommand({ c: 'stop', us: [1, 2] })).toEqual({ c: 'stop', us: [1, 2] });
  });

  it('bewaart en laadt een spel', () => {
    const hall = G.bs.find(b => b.type === 'townhall')!;
    placeBuilding('campfire', ...freeSpot('campfire'), true);
    const text = serialize({ x: 5, y: 6, z: 1 });
    const people = G.vs.length,
      buildings = G.bs.length;
    newGame({ seed: 1 });
    expect(loadGame(text)?.view).toEqual({ x: 5, y: 6, z: 1 });
    expect(G.vs.length).toBe(people);
    expect(G.bs.length).toBe(buildings);
    expect(G.bs.some(b => b.id === hall.id && b.type === 'townhall')).toBe(true);
    play(5);
  });

  it('houdt drie dagen vol zonder fouten', async () => {
    // (Vredig, zodat het dorp zeker blijft staan: dit gaat om de regels, niet om de uitkomst)
    newGame({ seed: 77, rivals: 3, diff: 0 });
    await playLong(60 * 12);
    expect(G.day).toBeGreaterThan(1);
    for (const r in G.res) expect(Number.isFinite(G.res[r])).toBe(true);
  }, 180_000);
});
