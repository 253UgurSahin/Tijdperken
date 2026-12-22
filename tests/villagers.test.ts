// Dorpelingen: slim werk kiezen, ieder een eigen plek, klussen met Shift, en vluchten en weer aan het werk.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Building, Camp, Foe, Villager } from '../src/types';
import { W } from '../src/config';
import { B } from '../src/data/buildings';
import { NODES } from '../src/data/nodes';
import { ELBOW_ROOM, HUNGER_FIRST, MOST_AT_SOURCE, WISH_LASTS, workPull } from '../src/data/work';
import { avail, computeAvail, computeCaches, litAt } from '../src/game/caches';
import { runCommand } from '../src/game/commands';
import { checkCommand } from '../src/game/commands/shapes';
import { demolish } from '../src/game/demolish';
import { placeBuilding, spawnFoe, spawnVillager } from '../src/game/entities';
import { isCheering } from '../src/game/joy';
import { canPlace } from '../src/game/placement';
import { loadGame, serialize } from '../src/game/save';
import { campInTheWay } from '../src/game/sources';
import { G, newGame } from '../src/game/state';
import { areaAround, findWork } from '../src/game/work';
import { farmSlots } from '../src/game/upgrades';
import { hasNoWork } from '../src/game/villagers';
import { dist } from '../src/util/math';
import { amt, isUnl, node, unreach } from '../src/world/world';
import { build, play, playUntil } from './help/village';

const ids = (vs: Villager[]) => vs.map(v => v.id);
const middle = (b: Building) => ({ x: b.x + B[b.type].size / 2, y: b.y + B[b.type].size / 2 });
/** De tegel van de bron waar hij mee bezig is, of -1. */
const sourceOf = (v: Villager): number => (v.tgt?.k === 'node' ? v.tgt.i : -1);
/** Precies n dorpelingen, naast het stamhuis. */
function people(n: number): Villager[] {
  while (G.vs.length < n) spawnVillager(G.home.x + 1 + G.vs.length * 0.3, G.home.y + 3.5);
  G.vs.length = n;
  return G.vs;
}
/** Alle bronnen van deze soort op jouw land, de dichtstbijzijnde bij het stamhuis eerst. */
function sources(res: string): number[] {
  const list: number[] = [],
    far = (i: number) => dist(i % W, (i / W) | 0, G.home.x, G.home.y);
  for (let i = 0; i < node.length; i++)
    if (node[i] && amt[i] && NODES[node[i]].res === res && isUnl(i % W, (i / W) | 0)) list.push(i);
  return list.sort((a, b) => far(a) - far(b));
}
function enemy(x: number, y: number): Foe {
  const f = spawnFoe(1, x, y, 1);
  f.pl = 0;
  f.hp = f.mhp = 9999;
  f.spd = 0;
  f.dmg = 0;
  return f;
}
const rich = (n = 5000) => {
  for (const res in G.res) G.res[res] = n;
};

beforeEach(() => {
  newGame({ seed: 1234, size: 256, rivals: 0 });
  G.practice = false;
  G.autoTrain = false;
  G.day = 2;
  G.clock = 8;
  G.res.food = 500;
  computeCaches();
  computeAvail();
});

describe('werk kiezen', () => {
  it('trekt minder als het ver is, en meer als hij het al deed', () => {
    expect(workPull(4, 10, false)).toBeLessThan(workPull(4, 2, false));
    expect(workPull(4, 10, true)).toBeGreaterThan(workPull(4, 10, false));
  });

  it('kiest een boom dicht bij hem en bij de opslag', () => {
    const [v] = people(1),
      hall = middle(G.bs[0]);
    v.x = G.home.x + 1;
    v.y = G.home.y + 3.5;
    v.job = 'wood';
    play(1);
    const far = (i: number) => {
      const x = (i % W) + 0.5,
        y = ((i / W) | 0) + 0.5;
      return dist(x, y, G.home.x + 1, G.home.y + 3.5) + dist(x, y, hall.x, hall.y);
    };
    expect(far(sourceOf(v))).toBeLessThan(Math.min(...sources('wood').map(far)) + 1.5);
  });

  it('verdeelt het volk over wat nodig is, en niemand springt heen en weer', () => {
    people(12);
    for (const res in G.res) G.res[res] = 60;
    const last = new Map<number, string>();
    let switches = 0;
    const kinds = new Set<string>();
    for (let k = 0; k < 120; k++) {
      play(1);
      for (const v of G.vs) {
        if (v.state !== 'gather') continue;
        kinds.add(v.res!);
        if (last.has(v.id) && last.get(v.id) !== v.res) switches++;
        last.set(v.id, v.res!);
      }
    }
    expect(kinds.size).toBeGreaterThanOrEqual(3);
    expect(switches).toBeLessThan(15); // twaalf mensen, twee minuten: ieder hooguit één keer
  });

  it('zet eten voorop als er bijna niets meer is', () => {
    people(10);
    for (const res in G.res) G.res[res] = 60;
    G.res.food = 5;
    computeCaches();
    play(2);
    const food = G.vs.filter(v => v.res === 'food').length;
    expect(HUNGER_FIRST).toBeGreaterThan(1);
    expect(food).toBeGreaterThanOrEqual(4);
  });

  it('haalt eerst wat je mist voor het gebouw dat je koos', () => {
    const cost = B.storage.cost,
      short = Object.keys(cost).find(k => k !== 'food')!,
      busyWith = (res: string) => G.vs.filter(v => v.res === res).length;
    const count = (wish: boolean) => {
      newGame({ seed: 1234, size: 256, rivals: 0 });
      G.practice = false;
      G.clock = 8;
      people(12);
      for (const res in G.res) G.res[res] = 2000;
      G.res[short] = Math.floor(cost[short] / 2);
      computeCaches();
      computeAvail();
      if (wish) runCommand({ c: 'wish', type: 'storage' });
      play(2);
      return busyWith(short);
    };
    expect(count(true)).toBeGreaterThanOrEqual(count(false));
    expect(G.wish).toBeNull(); // (zonder wens)
    count(true);
    expect(G.wish?.type).toBe('storage');
    G.res[short] = 5000;
    play(1);
    expect(G.wish).toBeNull(); // je kunt het betalen: klaar met sparen
  });

  it('spaart niet eeuwig voor iets duurs', () => {
    people(4);
    for (const res in G.res) G.res[res] = 1;
    runCommand({ c: 'wish', type: 'storage' });
    expect(G.wish!.until).toBeCloseTo(G.t + WISH_LASTS, 0);
    G.wish!.until = G.t + 0.5;
    play(2);
    expect(G.wish).toBeNull();
  });

  it('slaat een boom over waar vijanden bij staan', () => {
    const [v] = people(1);
    v.job = 'wood';
    play(1);
    const first = sourceOf(v),
      x = (first % W) + 0.5,
      y = ((first / W) | 0) + 0.5;
    v.tgt = v.keep = null;
    v.state = 'idle';
    v.path = null;
    v.x = G.home.x - 9;
    v.y = G.home.y - 9;
    enemy(x + 1, y);
    playUntil(() => sourceOf(v) >= 0 && sourceOf(v) !== first, 20);
    expect(sourceOf(v)).not.toBe(first);
    expect(unreach[first]).toBeGreaterThanOrEqual(0);
  });

  it('laat een bouwer zonder bouwplaats bijspringen, tenzij jij dat uitzet', () => {
    const [v] = people(1);
    v.job = 'build';
    play(3);
    expect(v.tgt?.k === 'node' || v.tgt?.k === 'farm').toBe(true);
    expect(v.job).toBe('build');
    // Komt er een bouwplaats, dan laat hij alles vallen
    const site = build('storage', 5, false);
    expect(playUntil(() => v.tgt?.k === 'site' && v.tgt.b === site, 30)).toBe(true);
    playUntil(() => site.done, 120);
    runCommand({ c: 'selfWork', on: false });
    v.tgt = v.keep = null;
    v.state = 'idle';
    v.carry = { res: null, amt: 0 };
    play(20);
    expect(hasNoWork(v)).toBe(true);
  });
});

describe('ieder zijn eigen plek', () => {
  it('niemand staat op een ander als ze werken', () => {
    people(20);
    for (const res in G.res) G.res[res] = 100;
    build('farm', 4);
    let closest = Infinity;
    for (let k = 0; k < 90; k++) {
      play(1);
      const busy = G.vs.filter(v => v.state === 'gather' || v.state === 'build');
      for (const a of busy)
        for (const b of busy) if (a.id < b.id) closest = Math.min(closest, dist(a.x, a.y, b.x, b.y));
    }
    expect(closest).toBeGreaterThan(ELBOW_ROOM * 0.6);
  });

  it('bouwers staan om het gebouw heen, buiten de muur', () => {
    const vs = people(4),
      site = build('storage', 5, false),
      { size } = B[site.type];
    runCommand({ c: 'buildAt', vs: ids(vs), b: site.id });
    playUntil(() => vs.every(v => v.state === 'build'), 30);
    for (const v of vs) {
      const inside = v.x > site.x && v.x < site.x + size && v.y > site.y && v.y < site.y + size;
      expect(inside).toBe(false);
      expect(dist(v.x, v.y, middle(site).x, middle(site).y)).toBeLessThan(size);
      for (const other of vs)
        if (other !== v) expect(dist(v.x, v.y, other.x, other.y)).toBeGreaterThan(ELBOW_ROOM * 0.95);
    }
  });

  it('wie elkaar tegenkomt, loopt om elkaar heen', () => {
    const [a, b] = people(2),
      y = G.home.y + 5.5;
    a.x = G.home.x - 4;
    b.x = G.home.x + 6;
    a.y = b.y = y;
    for (let i = 0; i < node.length; i++) if (Math.abs(((i / W) | 0) - y) < 4) node[i] = 0; // vrij veld
    runCommand({ c: 'walkTo', vs: [a.id], x: b.x, y });
    runCommand({ c: 'walkTo', vs: [b.id], x: a.x, y });
    let closest = Infinity;
    playUntil(() => {
      closest = Math.min(closest, dist(a.x, a.y, b.x, b.y));
      return a.state === 'hold' && b.state === 'hold';
    }, 20);
    expect(a.x).toBeGreaterThan(b.x);
    expect(closest).toBeGreaterThan(0.2);
  });
});

describe('opdrachten voor een groep', () => {
  it('verdeelt een groep over de bomen rond je klik', () => {
    const vs = people(6),
      [tree] = sources('wood');
    runCommand({ c: 'gatherAt', vs: ids(vs), i: tree });
    play(0.5);
    const trees = vs.map(sourceOf);
    expect(new Set(trees).size).toBe(6);
    expect(trees).toContain(tree);
    for (const i of trees) expect(dist(i % W, (i / W) | 0, tree % W, (tree / W) | 0)).toBeLessThan(8);
    expect(vs.every(v => v.job === 'wood')).toBe(true);
  });

  it('zet hooguit een paar mensen bij één rots als er niet meer zijn', () => {
    const vs = people(5),
      [rock] = sources('stone');
    for (const i of sources('stone')) if (i !== rock) node[i] = 0;
    computeAvail();
    runCommand({ c: 'gatherAt', vs: ids(vs), i: rock });
    play(1);
    expect(vs.filter(v => sourceOf(v) === rock).length).toBeGreaterThanOrEqual(MOST_AT_SOURCE);
  });

  it('vult eerst deze akker en dan de volgende', () => {
    const farm = build('farm', 4),
      second = build('farm', 5),
      vs = people(farmSlots(farm) + 2);
    runCommand({ c: 'farmAt', vs: ids(vs), b: farm.id });
    const at = (b: Building) => vs.filter(v => v.errand?.id === b.id).length;
    expect(at(farm)).toBe(farmSlots(farm));
    expect(at(second)).toBe(2);
    playUntil(() => vs.every(v => v.state === 'gather'), 30);
    expect(vs.every(v => v.job === 'food')).toBe(true);
  });

  it('verdeelt bouwers over de bouwplaatsen eromheen', () => {
    const vs = people(6),
      first = build('campfire', 5, false),
      second = build('campfire', 5, false),
      third = build('campfire', 5, false);
    runCommand({ c: 'buildAt', vs: ids(vs), b: first.id });
    const at = (b: Building) => vs.filter(v => v.errand?.id === b.id).length;
    expect([at(first), at(second), at(third)]).toEqual([2, 2, 2]);
  });

  it('laat ze bij lopen niet op elkaar staan', () => {
    const vs = people(9);
    runCommand({ c: 'walkTo', vs: ids(vs), x: G.home.x + 1, y: G.home.y + 6 });
    playUntil(() => vs.every(v => v.state === 'hold'), 20);
    for (const a of vs)
      for (const b of vs) if (a.id < b.id) expect(dist(a.x, a.y, b.x, b.y)).toBeGreaterThan(0.4);
  });
});

describe('klussen in een rij (Shift)', () => {
  it('na het bouwen gaat hij terug naar zijn oude boom', () => {
    const [v] = people(1),
      [tree] = sources('wood');
    runCommand({ c: 'gatherAt', vs: [v.id], i: tree });
    playUntil(() => v.state === 'gather', 30);
    const site = build('campfire', 5, false);
    runCommand({ c: 'buildAt', vs: [v.id], b: site.id });
    expect(v.job).toBe('wood');
    expect(playUntil(() => site.done, 90)).toBe(true);
    expect(playUntil(() => v.state === 'gather', 60)).toBe(true);
    expect(v.job).toBe('wood');
    expect(sourceOf(v)).toBe(tree);
  });

  it('doet ze op volgorde: bouwen, nog een keer bouwen, en dan steen halen', () => {
    const [v] = people(1),
      one = build('campfire', 5, false),
      two = build('campfire', 7, false),
      [rock] = sources('stone');
    v.job = 'food';
    runCommand({ c: 'buildAt', vs: [v.id], b: one.id });
    runCommand({ c: 'buildAt', vs: [v.id], b: two.id, later: true });
    runCommand({ c: 'gatherAt', vs: [v.id], i: rock, later: true });
    expect(v.todo?.map(e => e.do)).toEqual(['build', 'gather']);
    expect(v.job).toBe('food'); // (pas steen als hij daaraan begint)
    expect(playUntil(() => one.done, 90)).toBe(true);
    expect(two.done).toBe(false);
    expect(playUntil(() => two.done, 120)).toBe(true);
    expect(playUntil(() => v.state === 'gather' && v.res === 'stone', 60)).toBe(true);
    expect(v.job).toBe('stone');
    expect(v.todo).toBeUndefined();
  });

  it('haalt één vracht als er nog iets achteraan komt', () => {
    const [v] = people(1),
      [tree] = sources('wood'),
      [rock] = sources('stone'),
      wood = G.res.wood;
    runCommand({ c: 'gatherAt', vs: [v.id], i: tree });
    runCommand({ c: 'gatherAt', vs: [v.id], i: rock, later: true });
    expect(playUntil(() => v.job === 'stone', 90)).toBe(true);
    expect(G.res.wood).toBeGreaterThan(wood);
    expect(playUntil(() => v.state === 'gather' && v.res === 'stone', 60)).toBe(true);
  });

  it('vergeet de rij als je dat zegt, of als er iets nieuws komt', () => {
    const [v] = people(1),
      site = build('campfire', 5, false),
      at = { x: G.home.x + 1, y: G.home.y + 6 };
    runCommand({ c: 'buildAt', vs: [v.id], b: site.id });
    runCommand({ c: 'walkTo', vs: [v.id], ...at, later: true });
    expect(v.todo?.length).toBe(1);
    runCommand({ c: 'forget', vs: [v.id] });
    expect(v.errand).toBeNull();
    expect(v.todo).toBeUndefined();
    runCommand({ c: 'buildAt', vs: [v.id], b: site.id });
    runCommand({ c: 'walkTo', vs: [v.id], ...at, later: true });
    runCommand({ c: 'walkTo', vs: [v.id], ...at });
    expect(v.errand?.do).toBe('walk');
    expect(v.todo).toBeUndefined();
  });

  it('brengt zijn vracht weg als jij een opslag aanwijst', () => {
    const [v] = people(1),
      wood = G.res.wood;
    v.carry = { res: 'wood', amt: 4 };
    runCommand({ c: 'dropAt', vs: [v.id], b: G.bs[0].id });
    expect(playUntil(() => !v.carry.amt, 20)).toBe(true);
    expect(G.res.wood).toBe(wood + 4);
  });

  it('bouwt op volgorde wat je met Shift neerzet', () => {
    const [v] = people(1);
    rich();
    G.age = 1;
    const spots: [number, number][] = [];
    for (const from of [5, 8]) {
      const b = build('campfire', from, false);
      spots.push([b.x, b.y]);
    }
    for (const b of G.bs.filter(b => !b.done)) demolish(b); // (we wilden alleen twee goede plekken weten)
    for (const [x, y] of spots) runCommand({ c: 'place', type: 'campfire', x, y, vs: [v.id], later: true });
    const sites = G.bs.filter(b => !b.done);
    expect(sites.length).toBe(2);
    expect(v.errand?.id).toBe(sites[0].id);
    expect(v.todo?.map(e => e.id)).toEqual([sites[1].id]);
  });
});

describe('gevaar', () => {
  it('vlucht niet langs de vijand, en gaat daarna terug naar dezelfde boom', () => {
    const [v] = people(1),
      [tree] = sources('wood');
    build('hut', 5);
    runCommand({ c: 'gatherAt', vs: [v.id], i: tree });
    playUntil(() => v.state === 'gather', 30);
    v.carry = { res: 'wood', amt: 3 };
    const f = enemy(v.x + 3, v.y);
    expect(playUntil(() => v.hidden, 30)).toBe(true);
    expect(v.carry.amt).toBe(3); // hij laat niets vallen
    f.dead = true;
    G.foes = [];
    expect(playUntil(() => v.state === 'gather', 40)).toBe(true);
    expect(sourceOf(v)).toBe(tree);
  });

  it('weet na de alarmbel nog wat hij moest doen', () => {
    const [v] = people(1),
      site = build('campfire', 5, false),
      [rock] = sources('stone');
    runCommand({ c: 'buildAt', vs: [v.id], b: site.id });
    runCommand({ c: 'gatherAt', vs: [v.id], i: rock, later: true });
    play(1);
    runCommand({ c: 'bell', on: true });
    expect(playUntil(() => v.hidden, 30)).toBe(true);
    runCommand({ c: 'bell', on: false });
    expect(playUntil(() => site.done, 90)).toBe(true);
    expect(playUntil(() => v.res === 'stone' && v.state === 'gather', 60)).toBe(true);
  });

  it('gaat ’s avonds naar binnen en ’s ochtends verder met zijn klus', () => {
    const [v] = people(1),
      site = build('campfire', 12, false);
    G.clock = 20.5;
    runCommand({ c: 'buildAt', vs: [v.id], b: site.id });
    play(3);
    expect(v.errand?.id).toBe(site.id);
    G.clock = 7;
    expect(playUntil(() => site.done, 90)).toBe(true);
  });
});

describe('een plek waar niemand kan komen', () => {
  /** Een stukje eigen land van 5 bij 5 met een dichte muur eromheen, zonder poort. */
  function walledIn(): { x: number; y: number; walls: Building[] } {
    const spot = build('hut', 9, false),
      { x, y } = spot,
      walls: Building[] = [];
    demolish(spot);
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const i = (y + dy) * W + x + dx;
        if (node[i]) [node[i], amt[i]] = [0, 0];
        if (Math.max(Math.abs(dx), Math.abs(dy)) === 3)
          walls.push(placeBuilding('palisade', x + dx, y + dy, true));
      }
    return { x, y, walls };
  }

  it('daar mag je niet bouwen, en je hoort waarom', () => {
    const { x, y } = walledIn();
    expect(canPlace('hut', x, y, true)).toBe('Hier kunnen je dorpelingen niet komen');
  });

  it('een bouwplaats die er al staat, legt het dorp niet stil', () => {
    people(6);
    const { x, y, walls } = walledIn(),
      site = placeBuilding('hut', x, y, false);
    play(25);
    expect(G.vs.some(v => v.tgt?.k === 'site')).toBe(false);
    expect(G.vs.filter(v => v.state === 'gather' || v.state === 'walk').length).toBeGreaterThan(4);
    // Gaat de muur open, dan bouwen ze hem alsnog
    walls.forEach(demolish);
    expect(playUntil(() => site.done, 60)).toBe(true);
  });

  it('een bron waar je niet bij kunt, telt niet mee', () => {
    const { x, y, walls } = walledIn();
    for (const i of sources('stone')) amt[i] = 0;
    const rock = NODES.findIndex(n => n?.res === 'stone'),
      i = y * W + x + 1;
    [node[i], amt[i]] = [rock, 50];
    computeAvail();
    expect(avail.stone).toBeFalsy();
    demolish(walls[0]);
    demolish(walls[1]);
    computeAvail();
    expect(avail.stone).toBeTruthy();
  });
});

describe('een kamp bij de bron', () => {
  /** Alleen nog steen bij elkaar, met een kamp ernaast. */
  function stoneWithCamp(): { camp: Camp; at: number } {
    const [at, ...others] = sources('stone'),
      x = at % W,
      y = (at / W) | 0;
    for (const i of others) if (dist(i % W, (i / W) | 0, x, y) > 4) amt[i] = 0;
    const camp: Camp = { id: 9001, kind: 'c', x: x + 5, y, tier: 0, hp: 500, mhp: 500, alive: true };
    G.camps.push(camp);
    computeAvail();
    return { camp, at };
  }

  it('gaat niemand uit zichzelf steen halen, tot het kamp verslagen is', () => {
    const { camp } = stoneWithCamp(),
      [v] = people(1);
    expect(avail.stone).toBeFalsy();
    expect(campInTheWay('stone')).toBe(camp);
    expect(findWork(v, 'stone', false)).toBeNull();
    camp.alive = false;
    computeAvail();
    expect(avail.stone).toBeTruthy();
    expect(campInTheWay('stone')).toBeNull();
    expect(findWork(v, 'stone', false)).not.toBeNull();
  });

  it('mag je er zelf wel iemand heen sturen', () => {
    const { at } = stoneWithCamp(),
      [v] = people(1);
    expect(findWork(v, 'stone', false, areaAround(at % W, (at / W) | 0))).not.toBeNull();
  });

  it('een kamp verder weg houdt niemand tegen', () => {
    const [near] = sources('wood');
    G.camps.push({
      id: 9002,
      kind: 'c',
      x: (near % W) + 30,
      y: (near / W) | 0,
      tier: 0,
      hp: 1,
      mhp: 1,
      alive: true,
    });
    computeAvail();
    expect(avail.wood).toBeTruthy();
  });
});

describe('de avond en het feest', () => {
  it('staan ze op een rustige avond bij het vuur, en daarna gaan ze slapen', () => {
    const vs = people(8),
      fire = build('campfire', 5),
      { x, y } = middle(fire);
    G.day = 1; // (de eerste nacht komt er geen aanval)
    G.clock = 19.2;
    for (const v of vs) v.job = 'wood';
    computeCaches();
    // In het licht van het dorp is niets te halen
    for (let i = 0; i < node.length; i++) if (litAt((i % W) + 0.5, ((i / W) | 0) + 0.5)) node[i] = 0;
    computeAvail();
    const atFire = () => vs.filter(v => v.on === 'evening' && v.state === 'idle' && dist(v.x, v.y, x, y) < 4);
    expect(playUntil(() => atFire().length >= 5, 12)).toBe(true);
    for (const a of atFire())
      for (const b of atFire()) if (a.id < b.id) expect(dist(a.x, a.y, b.x, b.y)).toBeGreaterThan(0.5);
    expect(atFire().some(hasNoWork)).toBe(false); // (vrij is iets anders dan zonder werk zitten)
    G.clock = 22.2;
    expect(playUntil(() => vs.every(v => v.hidden && v.state === 'sleep'), 25)).toBe(true);
  });

  it('neemt wie bij het licht werkt een korte pauze, en gaat daarna verder', () => {
    const vs = people(8);
    build('campfire', 3);
    G.day = 1;
    G.clock = 18.9;
    for (const v of vs) v.job = 'wood';
    computeCaches();
    const resting = new Set<number>(),
      after = new Set<number>();
    for (let k = 0; k < 24; k++) {
      play(1);
      for (const v of vs) if (v.on === 'evening' && v.state === 'idle') resting.add(v.id);
    }
    expect(resting.size).toBeGreaterThanOrEqual(3);
    expect(resting.size).toBeLessThanOrEqual(6); // (een kwart werkt door)
    for (let k = 0; k < 12; k++) {
      play(1);
      for (const v of vs) if (v.state === 'gather') after.add(v.id);
    }
    expect([...resting].filter(id => after.has(id)).length).toBeGreaterThanOrEqual(3);
  });

  it('gaan ze meteen naar binnen als er vannacht een aanval komt', () => {
    const vs = people(4);
    build('campfire', 5);
    for (const v of vs) v.job = 'build';
    G.selfWork = false;
    G.day = 2;
    G.clock = 19.5;
    play(12);
    expect(vs.every(v => v.on === 'sleep' || v.hidden)).toBe(true);
  });

  it('juicht het dorp na een doorstane nacht, maar het werk gaat door', () => {
    const [v] = people(1);
    v.job = 'wood';
    G.stats.raidDay = G.day;
    G.clock = 5.9;
    playUntil(() => G.day === 3 && G.clock > 6.31, 10);
    expect(isCheering(0)).toBe(true);
    const wood = G.res.wood;
    play(30);
    expect(isCheering(0)).toBe(false);
    expect(G.res.wood).toBeGreaterThan(wood);
  });
});

describe('bewaren en bevelen', () => {
  it('bewaart de klussen, en laadt ook een spel zonder klussen', () => {
    const [v] = people(1),
      site = build('campfire', 5, false),
      [rock] = sources('stone');
    runCommand({ c: 'buildAt', vs: [v.id], b: site.id });
    runCommand({ c: 'gatherAt', vs: [v.id], i: rock, later: true });
    runCommand({ c: 'selfWork', on: false });
    const saved = serialize();
    expect(loadGame(saved)).toBeTruthy();
    expect(G.vs[0].errand?.do).toBe('build');
    expect(G.vs[0].todo?.map(e => e.do)).toEqual(['gather']);
    expect(G.selfWork).toBe(false);
    // Een spel uit versie 1.2.0 kent dit allemaal nog niet
    const old = JSON.parse(saved);
    for (const p of [old, ...(old.players ?? [])]) for (const o of p.vs ?? []) delete o.er;
    delete old.G?.selfWork;
    expect(loadGame(JSON.stringify(old))).toBeTruthy();
    expect(G.vs[0].errand ?? null).toBeNull();
    play(5);
    expect(G.vs[0].tgt).toBeTruthy();
  });

  it('weigert onzin', () => {
    expect(checkCommand({ c: 'buildAt', vs: [1], b: 2 })).toEqual({ c: 'buildAt', vs: [1], b: 2 });
    expect(checkCommand({ c: 'buildAt', vs: [1], b: 2, later: true })).toEqual({
      c: 'buildAt',
      vs: [1],
      b: 2,
      later: true,
    });
    expect(checkCommand({ c: 'gatherAt', vs: [1], i: 2, later: 'ja' })).toBeNull();
    expect(checkCommand({ c: 'selfWork', on: 1 })).toBeNull();
    expect(checkCommand({ c: 'dropAt', vs: 'x', b: 1 })).toBeNull();
    runCommand({ c: 'wish', type: 'constructor' });
    expect(G.wish).toBeNull();
    runCommand({ c: 'gatherAt', vs: [G.vs[0].id], i: 999999999 });
    runCommand({ c: 'dropAt', vs: [G.vs[0].id], b: 999999 });
  });
});
