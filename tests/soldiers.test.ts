// Soldaten in het spel: niemand staat op elkaar, opdrachten achter elkaar, slim een doel kiezen en om muren heen.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Foe, Unit } from '../src/types';
import { H, W } from '../src/config';
import { BACK_BONUS, HILL_BONUS } from '../src/data/army';
import { UNITS } from '../src/data/units';
import { pickEnemy, placeBonus } from '../src/game/aim';
import { reachOf, roundSize, shoulder } from '../src/game/bodies';
import { runCommand } from '../src/game/commands';
import { placeBuilding, spawnFoe, spawnUnit } from '../src/game/entities';
import { G, newGame } from '../src/game/state';
import { update } from '../src/game/update';
import { canStand } from '../src/game/walking';
import { dist } from '../src/util/math';
import { findPath, tilesSearched } from '../src/world/pathfinding';
import { BIOME, biome, blk, bmap } from '../src/world/world';

function play(seconds: number): void {
  for (let k = 0; k < seconds * 30; k++) update(1 / 30);
}
const squad = (n: number, kind: string, x: number, y: number): Unit[] =>
  Array.from({ length: n }, () => spawnUnit(kind, x, y));
const ids = (us: Unit[]) => us.map(u => u.id);
/** De kleinste afstand tussen twee van deze mensen. */
function closest(list: { x: number; y: number }[]): number {
  let best = Infinity;
  list.forEach((a, k) => {
    for (const b of list.slice(k + 1)) best = Math.min(best, dist(a.x, a.y, b.x, b.y));
  });
  return best;
}

let x = 0,
  y = 0;
beforeEach(() => {
  newGame({ seed: 1234, size: 256, rivals: 0 });
  ({ x, y } = G.home);
});

describe('botsing', () => {
  it('haalt soldaten die op één punt staan uit elkaar, en daarna staan ze stil', () => {
    const us = squad(24, 'spear', x + 4, y + 5);
    play(8);
    expect(closest(us)).toBeGreaterThan(0.45);
    for (const u of us) expect(canStand(u.x, u.y)).toBe(true);
    const before = us.map(u => [u.x, u.y]);
    play(3);
    us.forEach((u, k) => expect(dist(u.x, u.y, before[k][0], before[k][1])).toBeLessThan(0.05));
  });

  it('laat een groep zonder getril in formatie aankomen, ook tussen de huizen', () => {
    placeBuilding('hut', x + 7, y + 4, true);
    placeBuilding('hut', x + 9, y + 6, true);
    const us = [...squad(8, 'spear', x + 3, y + 4), ...squad(6, 'slinger', x + 3, y + 5)];
    play(3);
    runCommand({ c: 'move', us: ids(us), x: x + 8, y: y + 5, mode: 'move' });
    play(14);
    expect(us.every(u => u.order === 'guard')).toBe(true);
    expect(closest(us)).toBeGreaterThan(0.45);
    for (const u of us) expect(bmap[(u.y | 0) * W + (u.x | 0)]).toBe(0);
    const before = us.map(u => [u.x, u.y]);
    play(3);
    us.forEach((u, k) => expect(dist(u.x, u.y, before[k][0], before[k][1])).toBeLessThan(0.05));
  });

  it('verdeelt aanvallers rond hun doel', () => {
    const f = spawnFoe(0, x + 9, y + 5, 1);
    Object.assign(f, { hp: 1e6, mhp: 1e6, dmg: 0 });
    const us = squad(7, 'spear', x + 5, y + 5);
    runCommand({ c: 'attack', us: ids(us), kind: 'foe', id: f.id });
    play(8);
    expect(us.filter(u => u.cd > 0).length).toBe(7);
    expect(closest(us)).toBeGreaterThan(0.4);
    // Aan beide kanten van de vijand staat iemand
    expect(us.some(u => u.x < f.x) && us.some(u => u.x > f.x)).toBe(true);
  });
});

describe('opdrachten', () => {
  it('doet met Shift alles achter elkaar', () => {
    const [u] = squad(1, 'spear', x + 4, y + 5);
    runCommand({ c: 'move', us: [u.id], x: x + 8, y: y + 5, mode: 'move' });
    runCommand({ c: 'move', us: [u.id], x: x + 8, y: y + 9, mode: 'move', later: true });
    runCommand({ c: 'move', us: [u.id], x: x + 4, y: y + 9, mode: 'amove', later: true });
    expect(u.todo?.length).toBe(2);
    play(2.5);
    expect(u.todo?.length).toBe(1);
    play(6);
    expect(u.order).toBe('guard');
    expect(dist(u.x, u.y, x + 4, y + 9)).toBeLessThan(1);
  });

  it('vergeet de rij opdrachten bij een gewone nieuwe opdracht of bij Stop', () => {
    const [u] = squad(1, 'spear', x + 4, y + 5);
    const go = (later: boolean) =>
      runCommand({ c: 'move', us: [u.id], x: x + 8, y: y + 5, mode: 'move', later });
    go(false);
    go(true);
    go(false);
    expect(u.todo).toEqual([]);
    go(true);
    runCommand({ c: 'stop', us: [u.id] });
    expect([u.todo, u.order]).toEqual([[], 'guard']);
  });

  it('gaat na een verslagen vijand door met de volgende', () => {
    const [u] = squad(1, 'spear', x + 4, y + 5),
      foes = [spawnFoe(0, x + 6, y + 5, 1), spawnFoe(0, x + 6, y + 8, 1)];
    for (const f of foes) Object.assign(f, { hp: 10, dmg: 0, spd: 0 });
    runCommand({ c: 'attack', us: [u.id], kind: 'foe', id: foes[0].id });
    runCommand({ c: 'attack', us: [u.id], kind: 'foe', id: foes[1].id, later: true });
    play(8);
    expect(foes.map(f => !!f.dead)).toEqual([true, true]);
  });

  it('zet een getrokken rij precies op de lijn neer', () => {
    const us = squad(5, 'spear', x + 5, y + 5);
    runCommand({ c: 'row', us: ids(us), x: x + 3, y: y + 9, x2: x + 7, y2: y + 9, mode: 'move' });
    play(8);
    for (const u of us) expect(Math.abs(u.y - (y + 9))).toBeLessThan(0.6);
    expect(Math.max(...us.map(u => u.x)) - Math.min(...us.map(u => u.x))).toBeGreaterThan(3);
  });

  it('gaat in de gekozen opstelling staan', () => {
    const us = squad(10, 'spear', x + 5, y + 7);
    play(5);
    runCommand({ c: 'formation', us: ids(us), form: 'loose' });
    play(6);
    expect(closest(us)).toBeGreaterThan(1.2);
  });
});

describe('slim vechten', () => {
  const enemy = (type: number, dx: number, extra: Partial<Foe> = {}): Foe =>
    Object.assign(spawnFoe(type, x + 5 + dx, y + 5, 1), { spd: 0, dmg: 0 }, extra);

  it('kiest de tegenhanger als die ongeveer even ver weg is', () => {
    const [u] = squad(1, 'spear', x + 5, y + 5);
    enemy(0, 2);
    const rider = enemy(0, -2.5, { ride: true });
    expect(pickEnemy(u, 8)).toBe(rider);
  });

  it('maakt een zwakke vijand eerst af, maar loopt er niet ver voor om', () => {
    const [u] = squad(1, 'spear', x + 5, y + 5);
    const strong = enemy(0, 2),
      weak = enemy(0, -2.5);
    weak.hp = weak.mhp * 0.1;
    expect(pickEnemy(u, 8)).toBe(weak);
    weak.x = x - 1;
    expect(pickEnemy(u, 8)).toBe(strong);
  });

  it('verdeelt een groep over de vijanden in plaats van allemaal op één', () => {
    const us = squad(6, 'slinger', x + 5, y + 5);
    // Twee slingeraars zijn genoeg voor elk van deze drie
    [3, 3.1, 3.2].forEach(dx => enemy(0, dx, { hp: 9 }));
    for (const u of us) u.tgt = pickEnemy(u, 8);
    expect(new Set(us.map(u => u.tgt?.id)).size).toBe(3);
  });

  it('geeft voordeel op een heuvel en in de rug', () => {
    const [shooter] = squad(1, 'slinger', x + 5, y + 5),
      [fighter, friend] = squad(2, 'spear', x + 8, y + 5),
      f = enemy(0, 2);
    const here = (shooter.y | 0) * W + (shooter.x | 0),
      there = (f.y | 0) * W + (f.x | 0);
    biome[here] = biome[there] = BIOME.GRASS;
    expect(placeBonus(shooter, f)).toBe(1);
    biome[here] = BIOME.HILLS;
    expect(placeBonus(shooter, f)).toBe(HILL_BONUS);
    // De vijand vecht naar links; wie rechts van hem staat, slaat in zijn rug
    friend.x = f.x - 0.8;
    f.tgt = friend;
    fighter.x = f.x + 0.8;
    expect(placeBonus(fighter, f)).toBe(BACK_BONUS);
    expect(placeBonus(friend, f)).toBe(1);
  });
});

describe('brede soldaten: paarden en machines', () => {
  /** Zoveel ruimte hebben twee van deze soldaten samen nodig. */
  const together = (a: Unit | Foe, b: Unit | Foe) => shoulder(a) + shoulder(b);

  it('laat een ridder en een roofridder elkaar raken zonder in elkaar te staan', () => {
    const u = spawnUnit('knight', x + 4, y + 5),
      f = spawnFoe(3, x + 8, y + 5, 1);
    f.pl = 0;
    u.hp = u.mhp = f.hp = f.mhp = 5000;
    runCommand({ c: 'attack', us: [u.id], kind: 'foe', id: f.id });
    play(12);
    expect(u.hp).toBeLessThan(4950);
    expect(f.hp).toBeLessThan(4950);
    expect(dist(u.x, u.y, f.x, f.y)).toBeGreaterThan(together(u, f) - 0.12);
  });

  it('zet vier mechs naast elkaar zonder dat ze in elkaar staan', () => {
    const us = squad(4, 'mech', x + 4, y + 5);
    play(3);
    runCommand({ c: 'move', us: ids(us), x: x + 9, y: y + 5, mode: 'move' });
    play(14);
    expect(closest(us)).toBeGreaterThan(together(us[0], us[1]) - 0.12);
    // Ook in een rij die je zelf trekt, al is die eigenlijk te kort
    runCommand({ c: 'row', us: ids(us), x: x + 5, y: y + 7, x2: x + 7.5, y2: y + 7, mode: 'move' });
    play(14);
    expect(closest(us)).toBeGreaterThan(together(us[0], us[1]) - 0.12);
  });

  it('houdt het bereik van twee soldaten te voet zoals het was', () => {
    const spear = spawnUnit('spear', x + 4, y + 5),
      foe = spawnFoe(1, x + 8, y + 5, 1),
      knight = spawnUnit('knight', x + 5, y + 6);
    expect(reachOf(spear) + roundSize(foe)).toBeCloseTo(UNITS.spear.r + 0.25);
    expect(reachOf(knight)).toBeGreaterThan(UNITS.knight.r);
    // Een schutter schiet niet verder omdat hij breed is
    const gun = Object.keys(UNITS).find(k => UNITS[k].splash && UNITS[k].r > 3)!;
    expect(reachOf(spawnUnit(gun, x + 6, y + 6))).toBe(UNITS[gun].r);
  });
});

describe('routes', () => {
  it('weet meteen dat er geen weg is naar een dichtgebouwd stuk', () => {
    // Een ring van muren: binnenin kan een vijand niet komen, jouw soldaat wel door de poort
    for (let d = -2; d <= 2; d++)
      for (const [px, py] of [
        [x + 8 + d, y + 6],
        [x + 8 + d, y + 10],
        [x + 6, y + 8 + d],
        [x + 10, y + 8 + d],
      ])
        if (!bmap[py * W + px])
          placeBuilding(px === x + 6 && py === y + 8 ? 'gate' : 'palisade', px, py, true);
    expect(blk[(y + 8) * W + x + 6]).toBe(2);
    expect(findPath(x + 3, y + 8, x + 8, y + 8, 2)).toBeNull();
    const route = findPath(x + 3, y + 8, x + 8, y + 8, true)!;
    expect(route.some(([px, py]) => px === x + 6 && py === y + 8)).toBe(true);
  });

  it('verdeelt het zoeken over meer speltikken als er heel veel routes nodig zijn', () => {
    const us = squad(150, 'spear', x + 4, y + 5);
    play(4);
    const far = { x: Math.min(W - 20, x + 60), y: Math.min(H - 20, y + 40) };
    runCommand({ c: 'move', us: ids(us), ...far, mode: 'move' });
    let busiest = 0;
    for (let k = 0; k < 60; k++) {
      update(1 / 30);
      busiest = Math.max(busiest, tilesSearched());
    }
    // We tellen het werk en niet de tijd: die hangt af van hoe druk de computer het heeft. Alles in één tik zou
    // honderdduizenden tegels kosten; nu is het de grens per tik, plus hooguit het laatste zoekwerk dat al bezig was.
    expect(busiest).toBeGreaterThan(0);
    expect(busiest).toBeLessThan(30000);
    expect(us.filter(u => dist(u.x, u.y, x + 4, y + 5) > 2).length).toBeGreaterThan(100);
  });
});
