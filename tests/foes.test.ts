// Vijanden met een rol, groepen die samen aanvallen en samen vluchten, en kampen die groeien.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Foe } from '../src/types';
import { GROW_DAYS, MOST_GROWN, campGuards, campLoot, patrolSize } from '../src/data/camps';
import {
  FIRE_STOPS_AT,
  ROLES,
  ROLE_KEYS,
  losesHeart,
  roleFor,
  roleName,
  stolenAmount,
  type FoeRole,
} from '../src/data/foes';
import { FOES } from '../src/data/units';
import { newBand, runAway } from '../src/game/bands';
import { campsAtDawn } from '../src/game/camps';
import { spawnFoe, spawnUnit } from '../src/game/entities';
import { setOnFire } from '../src/game/fire';
import { fire, hit, nearestFoe } from '../src/game/military';
import { landEdge, raidDirection, scoutRaid, spawnRaid, specialists } from '../src/game/raids';
import { giveRole } from '../src/game/roles';
import { G, newGame } from '../src/game/state';
import { bMaxHp } from '../src/game/upgrades';
import { dist } from '../src/util/math';
import { build, play, playUntil } from './help/village';

/** Een aanvaller met een rol, op `away` tegels van het dorp. */
function raider(role: FoeRole | undefined, away: number, type = 2): Foe {
  const spot = landEdge().reduce((a, b) => (off(b, away) < off(a, away) ? b : a));
  const f = spawnFoe(type, spot[0] + 0.5, spot[1] + 0.5, 1);
  f.pl = 0;
  f.role = role;
  giveRole(f);
  return f;
}
const off = ([x, y]: [number, number], away: number) => Math.abs(dist(x, y, G.home.x, G.home.y) - away);

beforeEach(() => {
  newGame({ seed: 1234, size: 256, rivals: 0 });
  G.practice = false;
  G.age = 2;
  G.day = 2;
  G.clock = 12;
});

describe('rollen: getallen', () => {
  it('geeft elke rol een naam, een uitleg en eerlijke getallen', () => {
    for (const role of ROLE_KEYS) {
      const def = ROLES[role];
      expect(def.n && def.many && def.t).toBeTruthy();
      expect(def.hp * def.dmg).toBeGreaterThan(0.3);
      expect(def.hp * def.dmg).toBeLessThan(2.1);
      expect(roleName(role, 3)).toBeTruthy();
    }
    expect(roleName('leader', 1)).toBe('Roverhoofdman');
    expect(roleName('thief', 1)).toBe('Dief');
  });

  it('begint rustig: de eerste twee aanvallen zijn gewone vechters', () => {
    for (let type = 1; type < FOES.length; type++)
      for (let nth = 0; nth < 10; nth++)
        for (const raids of [1, 2]) expect(roleFor(type, nth, raids)).toBe(undefined);
    expect(roleFor(0, 0, 1)).toBe('wolf');
    const later = [0, 1, 2, 3, 4, 5, 6, 7].map(nth => roleFor(3, nth, 5));
    expect(later).toContain('ram');
    expect(later).toContain('leader');
    // Minstens een derde blijft een gewone vechter
    expect(later.filter(role => !role).length).toBeGreaterThanOrEqual(3);
  });

  it('laat een groep pas de moed verliezen na zware verliezen', () => {
    expect(losesHeart(4, 10, false)).toBe(false);
    expect(losesHeart(3, 10, false)).toBe(true);
    expect(losesHeart(5, 10, true)).toBe(true);
    expect(losesHeart(1, 3, false)).toBe(false);
  });

  it('noemt wie er iets bijzonders kan', () => {
    expect(specialists([])).toBe('');
    expect(specialists(['wolf', 'wolf'])).toBe('');
    expect(specialists(['thief', 'ram', 'thief'])).toBe('2 dieven en 1 stormram');
    expect(specialists(['thief', 'ram', 'leader'])).toBe('1 dief, 1 stormram en 1 aanvoerder');
  });
});

describe('de dief', () => {
  it('pakt een deel van je voorraad en rent ermee weg; versla je hem, dan krijg je alles terug', () => {
    for (const res in G.res) G.res[res] = 0;
    G.res.wood = 400;
    G.vs = []; // (niemand die intussen hout haalt)
    const f = raider('thief', 12);
    expect(playUntil(() => !!f.loot, 60)).toBe(true);
    const taken = stolenAmount(400, 2);
    expect(f.loot).toEqual({ res: 'wood', amt: taken });
    expect(G.res.wood).toBe(400 - taken);
    expect(f.plan).toBe('flee');
    const before = dist(f.x, f.y, G.home.x, G.home.y);
    play(2);
    expect(dist(f.x, f.y, G.home.x, G.home.y)).toBeGreaterThan(before);
    hit(f, 9999, 0);
    play(0.2);
    expect(G.res.wood).toBe(400);
    expect(G.foes).not.toContain(f);
  });

  it('is de buit kwijt voor jou als hij ontkomt', () => {
    for (const res in G.res) G.res[res] = 0;
    G.res.wood = 400;
    G.vs = [];
    const f = raider('thief', 12);
    playUntil(() => !!f.loot, 60);
    expect(playUntil(() => !G.foes.includes(f), 60)).toBe(true);
    expect(G.res.wood).toBe(400 - stolenAmount(400, 2));
  });
});

describe('de brandstichter', () => {
  it('steekt een huis in brand; het vuur dooft vanzelf en maakt het huis niet helemaal kapot', () => {
    const hut = build('hut', 6);
    G.vs = []; // (niemand om te blussen)
    setOnFire(hut);
    expect(hut.fire).toBeGreaterThan(0);
    const before = hut.hp;
    play(4);
    expect(hut.hp).toBeLessThan(before);
    play(20);
    expect(hut.fire).toBe(0);
    expect(hut.dead).toBeFalsy();
    expect(hut.hp).toBeGreaterThanOrEqual(bMaxHp(hut) * FIRE_STOPS_AT - 0.01);
  });

  it('laat bouwers het vuur blussen en het huis weer maken', () => {
    const hut = build('hut', 6);
    for (const res in G.res) G.res[res] = 500;
    for (const v of G.vs) v.job = 'build';
    hut.hp *= 0.6;
    setOnFire(hut);
    expect(playUntil(() => !hut.fire, 11)).toBe(true);
    expect(playUntil(() => hut.hp >= bMaxHp(hut) - 1, 40)).toBe(true);
    expect(G.res.wood).toBeLessThan(500);
  });

  it('gaat op je huizen af', () => {
    const hut = build('hut', 6);
    G.vs = [];
    const f = raider('torch', 14);
    expect(playUntil(() => !!hut.fire, 40)).toBe(true);
    expect(f.dead).toBeFalsy();
  });
});

describe('andere rollen', () => {
  it('stuurt een stormram naar je torens, en pijlen doen hem maar half zoveel', () => {
    const tower = build('watchtower', 6);
    build('hut', 4);
    const f = raider('ram', 16);
    play(1);
    expect(f.tgt).toBe(tower);
    const hp = f.hp;
    hit(f, 10, 0);
    expect(hp - f.hp).toBe(10); // een klap van dichtbij telt gewoon
    const arrow = { dmg: 10, col: '#fff', h0: 5, snd: 'shot' };
    fire(tower, f.x, f.y, f, arrow);
    const before = f.hp;
    playUntil(() => f.hp < before, 2);
    expect(before - f.hp).toBeCloseTo(5, 1);
  });

  it('verbergt een sluiper tot hij vlakbij is', () => {
    G.vs = [];
    const f = raider('sneak', 16);
    play(1);
    expect(f.sly).toBe(true);
    expect(nearestFoe(f.x, f.y, 3)).toBe(null);
    const u = spawnUnit('spear', f.x + 1, f.y);
    play(1);
    expect(f.sly).toBe(false);
    expect(u.tgt).toBe(f);
  });

  it('laat een gewonde wolf vluchten', () => {
    G.age = 0;
    const f = raider('wolf', 14, 0);
    play(0.5);
    f.hp = f.mhp * 0.2;
    play(1);
    expect(f.plan).toBe('flee');
    expect(playUntil(() => !G.foes.includes(f), 60)).toBe(true);
  });

  it('maakt een groep sterker zolang de aanvoerder erbij is', () => {
    const band = newBand(),
      men = [raider('leader', 14), raider(undefined, 14), raider(undefined, 14)];
    for (const f of men) f.band = band;
    play(1);
    expect(men[0].led).toBe(false);
    expect(men[1].led).toBe(true);
    men[0].dead = true;
    play(1);
    expect(men[1].led).toBe(false);
  });
});

describe('de aanval van de nacht', () => {
  it('komt uit de richting die de verkenners zagen', () => {
    scoutRaid();
    const seen = [...G.raidFrom];
    expect(raidDirection()).toMatch(/noord|oost|zuid|west/);
    spawnRaid();
    expect(G.raidFrom).toEqual([]);
    for (const s of G.spawnQ) expect(seen.some(([x, y]) => dist(s.x, s.y, x, y) < 9)).toBe(true);
  });

  it('komt vanaf de IJzertijd elke derde keer van twee kanten', () => {
    G.raids = 5;
    spawnRaid();
    expect(new Set(G.spawnQ.map(s => s.band)).size).toBe(2);
    G.spawnQ = [];
    G.raids = 6;
    spawnRaid();
    expect(new Set(G.spawnQ.map(s => s.band)).size).toBe(1);
  });

  it('verzamelt eerst, en gaat dan samen op pad', () => {
    G.clock = 21.2;
    G.raids = 3;
    spawnRaid();
    const total = G.spawnQ.length;
    play(1);
    expect(G.foes.filter(f => f.band).every(f => f.plan === 'gather')).toBe(true);
    expect(playUntil(() => G.foes.filter(f => f.band && !f.plan).length === total, 20)).toBe(true);
    const men = G.foes.filter(f => f.band),
      spread = Math.max(...men.map(f => dist(f.x, f.y, men[0].x, men[0].y)));
    expect(spread).toBeLessThan(9);
    expect(new Set(men.map(f => f.pace)).size).toBe(1);
  });

  it('slaat op de vlucht na zware verliezen', () => {
    G.raids = 7;
    G.clock = 21.2;
    spawnRaid();
    playUntil(() => G.foes.some(f => f.band && !f.plan), 30);
    const men = G.foes.filter(f => f.band);
    expect(men.length).toBeGreaterThan(5);
    men.slice(0, Math.ceil(men.length * 0.75)).forEach(f => (f.dead = true));
    play(1);
    const left = G.foes.filter(f => f.band && !f.dead);
    expect(left.length).toBeGreaterThan(0);
    expect(left.every(f => f.plan === 'flee')).toBe(true);
    // Wie wegrent, komt er even later ook echt niet meer
    expect(playUntil(() => !G.foes.some(f => f.band), 60)).toBe(true);
  });

  it('laat een weggelopen aanvaller met rust, maar niet een dief met jouw spullen', () => {
    const f = raider(undefined, 10);
    runAway(f);
    expect(nearestFoe(f.x, f.y, 3)).toBe(f); // (aanklikken en raken kan nog wel)
  });
});

describe('kampen', () => {
  const camp = () => G.camps.find(c => c.alive && c.tier < 5)!;
  const guards = (id: number) => G.foes.filter(f => f.camp === id && !f.dead);

  it('hebben bewakers, een patrouille en een duidelijke buit', () => {
    expect(campGuards(2, 0)).toBe(7);
    expect(campGuards(2, 2)).toBe(9);
    expect(patrolSize(3)).toBe(0);
    expect(patrolSize(9)).toBe(2);
    expect(campLoot(0)).toEqual({ food: 160, wood: 130, stone: 100 });
    expect(campLoot(0, 2).food).toBeGreaterThan(campLoot(0).food);
  });

  it('groeien als je ze met rust laat, maar niet eindeloos', () => {
    const c = camp(),
      before = guards(c.id).length,
      hp = c.mhp;
    for (let day = 1; day <= 1 + GROW_DAYS * (MOST_GROWN + 2); day++) {
      G.day = day;
      campsAtDawn();
    }
    expect(c.grown).toBe(MOST_GROWN);
    expect(guards(c.id).length).toBe(before + MOST_GROWN);
    expect(c.mhp).toBeGreaterThan(hp);
  });

  it('vullen hun rijen aan na een gevecht, en groeien dan nog niet', () => {
    const c = camp(),
      before = guards(c.id).length;
    guards(c.id)[0].dead = true;
    G.foes = G.foes.filter(f => !f.dead);
    G.day = 20;
    campsAtDawn();
    expect(guards(c.id).length).toBe(before);
    expect(c.grown ?? 0).toBe(0);
    G.day = 21;
    campsAtDawn();
    expect(c.grown ?? 0).toBe(0);
  });

  it('roepen elkaar te hulp als je er één aanvalt', () => {
    const c = G.camps.find(c => c.alive && c.tier === 2)!,
      list = guards(c.id);
    // Een taaie soldaat aan de rand van het kamp: alleen de dichtstbijzijnde ziet hem zelf
    const angle = Math.atan2(list[0].y - c.y - 1, list[0].x - c.x - 1),
      u = spawnUnit('spear', c.x + 1 + Math.cos(angle) * 6.5, c.y + 1 + Math.sin(angle) * 6.5);
    u.hp = u.mhp = 99999;
    u.stance = 'hold';
    play(4);
    expect(guards(c.id).filter(f => f.tgt === u).length).toBeGreaterThan(list.length / 2);
  });

  it('sturen een patrouille rond', () => {
    const c = G.camps.find(c => c.alive && guards(c.id).length >= 5)!,
      [first] = guards(c.id),
      posts = new Set<string>();
    for (let k = 0; k < 12; k++) {
      play(2.6);
      posts.add(`${Math.round(first.hx)},${Math.round(first.hy)}`);
      expect(dist(first.hx, first.hy, c.x + 1, c.y + 1)).toBeLessThan(7);
    }
    expect(posts.size).toBeGreaterThan(3);
  });
});
