// Verdedigen: torens die hun doel kiezen, mensen in een toren, de alarmbel, en muren repareren tijdens een aanval.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Building, Foe } from '../src/types';
import { HALL_ROOM, SOLDIER_HELP, TOWER_ROOM, VILLAGER_HELP, nextAim } from '../src/data/towers';
import { UNITS, onFoot } from '../src/data/units';
import { armyOutside, groupMembers, setGroup } from '../src/game/army';
import { runCommand } from '../src/game/commands';
import { checkCommand } from '../src/game/commands/shapes';
import { crewHelp, crewRoom, freePlaces } from '../src/game/crew';
import { th } from '../src/game/events';
import { demolish } from '../src/game/demolish';
import { spawnFoe, spawnUnit } from '../src/game/entities';
import { nearestFoe } from '../src/game/military';
import { loadGame, serialize } from '../src/game/save';
import { G, bById, newGame } from '../src/game/state';
import { bMaxHp, towerRange } from '../src/game/upgrades';
import { dist } from '../src/util/math';
import { build, play, playUntil } from './help/village';

const ids = (list: { id: number }[]) => list.map(e => e.id);
const spears = (n: number, b: Building) =>
  Array.from({ length: n }, (_, k) => spawnUnit('spear', b.x + 2 + k * 0.6, b.y + 3));
const inside = (b: Building) => G.us.filter(u => u.hidden && u.tower === b.id);
/** Een vijand die blijft staan waar hij staat. */
function dummy(x: number, y: number, hp: number): Foe {
  const f = spawnFoe(1, x, y, 1);
  f.pl = 0;
  f.hp = f.mhp = hp;
  f.spd = 0;
  f.dmg = 0;
  return f;
}

beforeEach(() => {
  newGame({ seed: 1234, size: 256, rivals: 0 });
  G.practice = false;
  G.age = 2;
  G.day = 2;
  G.clock = 12;
});

describe('waar een toren op schiet', () => {
  it('kiest de dichtstbijzijnde, de sterkste of de zwakste', () => {
    const tower = build('watchtower', 7),
      x = tower.x + 0.5,
      y = tower.y + 0.5;
    G.vs = [];
    const near = dummy(x + 1.5, y, 500),
      strong = dummy(x, y + 2.5, 900),
      weak = dummy(x - 2.8, y, 200);
    /** Wie krijgt het eerste schot? */
    const shotAt = (pick: 'near' | 'strong' | 'weak') => {
      runCommand({ c: 'aim', b: tower.id, pick, all: false });
      expect(tower.pick).toBe(pick);
      G.proj = [];
      tower.cd = 0;
      const lives = [near, strong, weak].map(f => f.hp),
        hurt = () => [near, strong, weak].find((f, k) => f.hp < lives[k]);
      playUntil(() => !!hurt(), 1);
      return hurt();
    };
    expect(shotAt('near')).toBe(near);
    expect(shotAt('strong')).toBe(strong);
    expect(shotAt('weak')).toBe(weak);
    expect(nextAim('weak')).toBe('near');
  });

  it('zet met Shift alle torens tegelijk', () => {
    const a = build('watchtower', 6),
      b = build('watchtower', 9);
    runCommand({ c: 'aim', b: a.id, pick: 'weak', all: true });
    expect([a.pick, b.pick, th()!.pick]).toEqual(['weak', 'weak', 'weak']);
  });
});

describe('mensen in een toren', () => {
  it('gaan naar binnen, schieten mee, en komen er weer uit', () => {
    const tower = build('watchtower', 7),
      us = spears(2, tower);
    runCommand({ c: 'enter', b: tower.id, us: ids(us), vs: [], later: false });
    expect(playUntil(() => inside(tower).length === 2, 12)).toBe(true);
    expect(tower.crew).toBe(2);
    expect(crewHelp(tower)).toBeCloseTo(1 + 2 * SOLDIER_HELP);
    expect(armyOutside()).not.toContain(us[0]);
    // Ze zijn veilig: een vijand ziet ze niet
    expect(us.every(u => u.hidden)).toBe(true);
    runCommand({ c: 'leave', b: tower.id });
    expect(us.some(u => u.hidden || u.tower)).toBe(false);
    expect(us[0].order).toBe('guard');
    play(1);
    expect(tower.crew).toBe(0);
    expect(crewHelp(tower)).toBe(1);
  });

  it('passen er niet eindeloos in, en een ruiter helemaal niet', () => {
    const tower = build('watchtower', 7),
      us = spears(6, tower),
      rider = Object.keys(UNITS).find(k => UNITS[k].ride && UNITS[k].age <= 2)!,
      horse = spawnUnit(rider, tower.x + 2, tower.y + 4);
    expect(onFoot(UNITS[rider])).toBe(false);
    expect(crewRoom(tower)).toBe(TOWER_ROOM);
    expect(crewRoom(th()!)).toBe(HALL_ROOM);
    runCommand({ c: 'enter', b: tower.id, us: ids([horse, ...us]), vs: [], later: false });
    playUntil(() => inside(tower).length === TOWER_ROOM, 15);
    expect(inside(tower).length).toBe(TOWER_ROOM);
    expect(horse.tower).toBe(undefined);
    expect(freePlaces(tower)).toBe(0);
  });

  it('komen naar buiten als de toren verdwijnt', () => {
    const tower = build('watchtower', 7),
      us = spears(2, tower);
    runCommand({ c: 'enter', b: tower.id, us: ids(us), vs: [], later: false });
    playUntil(() => inside(tower).length === 2, 12);
    demolish(tower);
    play(0.2);
    expect(us.every(u => !u.hidden && u.tower === undefined)).toBe(true);
    expect(G.us.length).toBe(2);
  });

  it('gaan weer naar buiten als je ze ergens anders heen stuurt', () => {
    const tower = build('watchtower', 7),
      [u] = spears(1, tower);
    runCommand({ c: 'enter', b: tower.id, us: [u.id], vs: [], later: false });
    playUntil(() => !!u.hidden, 12);
    runCommand({ c: 'move', us: [u.id], x: G.home.x + 3, y: G.home.y + 4, mode: 'move' });
    expect(u.hidden).toBe(false);
    play(12);
    expect(dist(u.x, u.y, G.home.x + 3, G.home.y + 4)).toBeLessThan(2.5);
  });

  it('roept de knop "Bemannen" een soldaat, en anders een dorpeling', () => {
    const tower = build('watchtower', 7),
      [u] = spears(1, tower);
    runCommand({ c: 'man', b: tower.id });
    expect(u.order).toBe('enter');
    runCommand({ c: 'man', b: tower.id });
    const v = G.vs.find(v => v.post)!;
    expect(v).toBeTruthy();
    playUntil(() => tower.crew === 2, 20);
    play(0.6);
    expect(tower.crew).toBe(2);
    expect(crewHelp(tower)).toBeCloseTo(1 + SOLDIER_HELP + VILLAGER_HELP);
    // Hij blijft op zijn post, ook als er niets gebeurt
    play(10);
    expect(v.hidden).toBe(true);
  });

  it('horen niet bij een groep die je ergens heen stuurt', () => {
    const tower = build('watchtower', 7),
      us = spears(3, tower);
    setGroup('f1', ids(us));
    runCommand({ c: 'enter', b: tower.id, us: [us[0].id], vs: [], later: false });
    expect(groupMembers('f1').us.length).toBe(2);
  });
});

describe('de alarmbel', () => {
  it('stuurt iedereen naar binnen en weer aan het werk', () => {
    build('hut', 5);
    const hall = th()!;
    runCommand({ c: 'bell', on: true });
    expect(G.bell).toBe(true);
    expect(playUntil(() => G.vs.every(v => v.hidden), 30)).toBe(true);
    // Het stamhuis is ook een toren: wie binnen zit, schiet mee (dat wordt twee keer per seconde geteld)
    play(0.6);
    expect(hall.crew).toBeGreaterThan(0);
    expect(crewHelp(hall)).toBeGreaterThan(1);
    play(5);
    expect(G.vs.every(v => v.hidden)).toBe(true);
    runCommand({ c: 'bell', on: false });
    play(2);
    expect(G.vs.some(v => !v.hidden)).toBe(true);
    expect(G.bell).toBe(false);
  });

  it('stopt vanzelf als de aanvallers weg zijn', () => {
    build('hut', 5);
    const f = dummy(G.home.x + 14, G.home.y, 9999);
    runCommand({ c: 'bell', on: true });
    play(3);
    expect(G.bell).toBe(true);
    f.dead = true;
    play(8);
    expect(G.bell).toBe(false);
  });
});

describe('repareren', () => {
  it('doen bouwers uit zichzelf, en het kost hout en steen', () => {
    const wall = build('palisade', 6);
    for (const res in G.res) G.res[res] = 500;
    G.vs[0].job = 'build';
    wall.hp = bMaxHp(wall) * 0.3;
    expect(playUntil(() => wall.hp >= bMaxHp(wall) - 1, 60)).toBe(true);
    expect(G.stats).toBeTruthy();
  });

  it('kan ook als opdracht: dan gaat precies wie je stuurt', () => {
    const tower = build('watchtower', 8),
      [v] = G.vs;
    for (const res in G.res) G.res[res] = 500;
    v.job = 'wood';
    tower.hp = bMaxHp(tower) * 0.9; // (zo weinig schade dat niemand er vanzelf op afgaat)
    play(2);
    expect(tower.hp).toBeLessThan(bMaxHp(tower) * 0.91);
    runCommand({ c: 'fixAt', vs: [v.id], b: tower.id });
    expect(playUntil(() => tower.hp >= bMaxHp(tower) - 1, 40)).toBe(true);
    expect(v.job).toBe('wood');
    expect(playUntil(() => v.tgt?.k === 'node' || !!v.carry.amt, 20)).toBe(true);
  });

  it('gaat door tijdens een aanval, tot een vijand echt bij hem is', () => {
    const tower = build('watchtower', 8),
      [v] = G.vs;
    G.vs = [v];
    for (const res in G.res) G.res[res] = 500;
    v.job = 'build';
    tower.hp = bMaxHp(tower) * 0.4;
    playUntil(() => v.state === 'build', 20);
    expect(v.tgt?.k).toBe('fix');
    const f = dummy(v.x + 4, v.y, 9999);
    play(1);
    expect(v.state).toBe('build');
    f.x = v.x + 0.8;
    f.y = v.y;
    playUntil(() => v.on === 'shelter' || v.hidden, 3);
    expect(v.on === 'shelter' || v.hidden).toBe(true);
  });
});

describe('bevelen en bewaren', () => {
  it('weigert onzin', () => {
    expect(checkCommand({ c: 'aim', b: 3, pick: 'all', all: false })).toBeNull();
    expect(checkCommand({ c: 'bell', on: 'ja' })).toBeNull();
    expect(checkCommand({ c: 'enter', b: 'x', us: [], vs: [] })).toBeNull();
    expect(checkCommand({ c: 'fixAt', vs: [1], b: 2 })).toEqual({ c: 'fixAt', vs: [1], b: 2 });
  });

  it('bewaart wie er in een toren zit, waar hij op mikt, en of de bel luidt', () => {
    const tower = build('watchtower', 7),
      us = spears(2, tower);
    runCommand({ c: 'enter', b: tower.id, us: ids(us), vs: [], later: false });
    playUntil(() => inside(tower).length === 2, 12);
    runCommand({ c: 'aim', b: tower.id, pick: 'strong', all: false });
    runCommand({ c: 'bell', on: true });
    const text = serialize({ x: 1, y: 1, z: 1 });
    newGame({ seed: 5 });
    loadGame(text);
    const again = bById.get(tower.id)!;
    expect(again.pick).toBe('strong');
    expect(G.bell).toBe(true);
    expect(inside(again).length).toBe(2);
    play(1);
    expect(again.crew).toBeGreaterThanOrEqual(2);
    runCommand({ c: 'leave', b: again.id });
    expect(G.us.every(u => !u.hidden)).toBe(true);
  });

  it('ziet een vijand binnen het bereik van een toren', () => {
    const tower = build('watchtower', 7);
    const f = dummy(tower.x + towerRange(tower) - 0.5, tower.y + 0.5, 100);
    play(0.1);
    expect(nearestFoe(tower.x, tower.y, 8)).toBe(f);
  });
});
