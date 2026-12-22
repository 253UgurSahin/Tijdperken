// Controleert de figuren: gave vormen, voeten op de grond en bewegingen die netjes rondlopen.
import { beforeAll, describe, expect, it } from 'vitest';
import { ROW_SIZE, clip, clipNames, poseRows, rowAt } from '../src/render/figures/bake';
import { bakeAllClips } from '../src/render/figures/clips';
import { figureNames, figureShape, newActor } from '../src/render/figures/draw';
import { villagerLook } from '../src/render/figures/dress';
import '../src/render/figures/gear';
import '../src/render/figures/people';
import '../src/render/figures/foes';
import '../src/render/figures/riders';
import '../src/render/figures/beasts';
import '../src/render/figures/mech';
import '../src/render/figures/cartshapes';
import '../src/render/figures/dragon';
import '../src/render/figures/ghostship';
import '../src/render/figures/worldtree';
import { BEAST, HORSE, OX, WOLF } from '../src/render/figures/beastrig';
import { riderOf } from '../src/render/figures/mounts';
import { boneMoves } from '../src/render/figures/pose';
import { BONE_SLOTS, HUMAN, JOINT, mirror } from '../src/render/figures/rig';
import type { Lod } from '../src/render/figures/shape';
import { sculpt } from '../src/render/figures/statue';
import { fighterLook, foeFigure, uniformOf } from '../src/render/figures/uniforms';
import { MACHINES } from '../src/render/figures/vehicles';
import { BLOWS } from '../src/render/figures/fightclips';
import { roleFor } from '../src/data/foes';
import { FOES, UNITS } from '../src/data/units';

beforeAll(() => {
  bakeAllClips();
});

describe('standbeelden', () => {
  it('geven een figuur op ware grootte, met de voeten op de grond', () => {
    const a = newActor(villagerLook(7, 3, 'wood').kind);
    a.row = rowAt(clip('idle'), 0);
    a.size = 1;
    a.x = 2;
    const g = sculpt(a, 1);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    expect(min.y).toBeGreaterThan(-0.03);
    expect(min.y).toBeLessThan(0.03);
    expect(max.y).toBeGreaterThan(1.65);
    expect(max.y).toBeLessThan(2);
    expect((min.x + max.x) / 2).toBeCloseTo(2, 0);
  });
  it('laten losse delen weg die het figuur niet draagt', () => {
    const a = newActor(villagerLook(7, 3, 'wood').kind),
      bare = sculpt(a, 2).attributes.position.count;
    a.parts = 1;
    expect(sculpt(a, 2).attributes.position.count).toBeGreaterThan(bare);
  });
});

describe('vormen van figuren', () => {
  it('heeft voor elke soort en elk detail een gave vorm', () => {
    for (const name of figureNames())
      for (const lod of [0, 1, 2] as Lod[]) {
        const s = figureShape(name, lod),
          points = s.positions.length / 3;
        expect(points, name).toBeGreaterThan(20);
        expect(
          s.positions.every(v => Number.isFinite(v)),
          name + ' plekken',
        ).toBe(true);
        expect(
          s.normals.every(v => Number.isFinite(v)),
          name + ' licht',
        ).toBe(true);
        expect(
          s.index.every(i => i < points),
          name + ' driehoeken',
        ).toBe(true);
        // (één oordeel per vorm: duizenden losse controles maken de test traag)
        let strange = 0;
        for (let i = 0; i < points; i++)
          if (s.bones[i * 4] >= BONE_SLOTS || s.bones[i * 4 + 1] >= BONE_SLOTS || s.bones[i * 4 + 3] >= 24)
            strange++;
        expect(strange, name + ' botten').toBe(0);
      }
  });

  it('wordt verder weg veel eenvoudiger', () => {
    for (const name of figureNames()) {
      const [near, mid, far] = ([0, 1, 2] as Lod[]).map(l => figureShape(name, l).index.length / 3),
        // (een tank is veel groter dan een mens, en er zijn er minder)
        machine = name.startsWith('machine-') || name.startsWith('kar-'),
        // (een legende is zo groot als een gebouw, en er is er maar één van)
        legend = name.startsWith('legende-');
      expect(near, name).toBeLessThan(legend ? 15000 : machine ? 8000 : 6500);
      expect(mid, name).toBeLessThan(near * (machine ? 0.7 : 0.62));
      expect(far, name).toBeLessThan(mid);
      expect(far, name).toBeLessThan(legend ? 1800 : machine ? 1150 : 700);
    }
  });
});

describe('bewegingen', () => {
  it('heeft overal bruikbare getallen', () => {
    const { rows, count } = poseRows();
    expect(count).toBeGreaterThan(500);
    let ok = true;
    for (let i = 0; i < count * ROW_SIZE; i++) if (!Number.isFinite(rows[i])) ok = false;
    expect(ok).toBe(true);
  });

  /** Waar een punt van een voet is, in stap k van een beweging. */
  const footPoint = (name: string, k: number, bone: number, side: number, forward: number) => {
    const { rows } = poseRows(),
      c = clip(name),
      ankle = side > 0 ? JOINT.ankle : mirror(JOINT.ankle);
    return boneMoves(rows, (c.row + k) * ROW_SIZE, bone, [ankle[0], 0, ankle[2] + forward]);
  };

  it('loopt rond: de laatste stap past weer op de eerste', () => {
    const { rows } = poseRows();
    for (const name of clipNames()) {
      const c = clip(name);
      if (!c.loop) continue;
      let far = 0;
      // (de tabel bewaart na de laatste stap nog een keer de eerste)
      for (let i = 0; i < ROW_SIZE; i++)
        far = Math.max(far, Math.abs(rows[c.row * ROW_SIZE + i] - rows[(c.row + c.steps) * ROW_SIZE + i]));
      expect(far, name).toBeLessThan(1e-5);
    }
  });

  it('zet de voeten op de grond en laat ze niet schuiven bij het lopen', () => {
    for (const name of ['walk', 'jog', 'walkTool', 'jogFront', 'spearMarch', 'gunMarch', 'swordRush']) {
      const c = clip(name);
      for (const [bone, side] of [
        [HUMAN.footL, 1],
        [HUMAN.footR, -1],
      ]) {
        let lowest = 9;
        const slides: number[] = [];
        for (let k = 0; k < c.steps; k++) {
          const heel = footPoint(name, k, bone, side, -0.05),
            ball = footPoint(name, k, bone, side, 0.11);
          lowest = Math.min(lowest, heel[1], ball[1]);
          const next = footPoint(name, k + 1, bone, side, 0.11);
          // Staat de bal van de voet op de grond, dan gaat hij precies zo hard naar achteren als het lijf vooruit
          if (ball[1] < 0.004 && next[1] < 0.004) slides.push(next[2] - ball[2] + c.stride / c.steps);
        }
        expect(lowest, name).toBeGreaterThan(-0.03);
        expect(lowest, name).toBeLessThan(0.01);
        expect(slides.length, name).toBeGreaterThan(2);
        for (const s of slides) expect(Math.abs(s), name).toBeLessThan(0.012);
      }
    }
  });
});

describe('dieren en ruiters', () => {
  it('laat hoeven en poten niet schuiven bij stappen, draven en rennen', () => {
    const { rows } = poseRows();
    for (const [frame, names] of [
      [HORSE, ['horseWalk', 'horseTrot', 'horseGallop']],
      [OX, ['oxWalk']],
      [WOLF, ['wolfWalk', 'wolfTrot', 'wolfRun']],
    ] as const)
      for (const name of names) {
        const c = clip(name);
        for (const [bone, end] of [
          [BEAST.foreL, frame.fore[2]],
          [BEAST.hindL, frame.hind[2]],
        ] as const) {
          // (de punt van de hoef: daar kantelt hij om)
          const toe = (k: number) =>
            boneMoves(rows, (c.row + k) * ROW_SIZE, bone + 2, [end[0], 0, end[2] + end[1] * 0.75]);
          let lowest = 9,
            worst = 0,
            standing = 0;
          for (let k = 0; k < c.steps; k++) {
            lowest = Math.min(lowest, toe(k)[1]);
            if (toe(k)[1] > 0.004 || toe(k + 1)[1] > 0.004) continue;
            standing++;
            worst = Math.max(worst, Math.abs(toe(k + 1)[2] - toe(k)[2] + c.stride / c.steps));
          }
          expect(lowest, name).toBeGreaterThan(-0.01);
          expect(standing, name).toBeGreaterThan(1);
          expect(worst, name).toBeLessThan(0.03);
        }
      }
  });

  it('heeft voor elke ruiter een vorm en alle bewegingen te paard', () => {
    for (const key of ['knight', 'cuirassier', 'raider', 'baas3']) {
      const rider = riderOf(key)!;
      expect(figureNames(), key).toContain(rider.kind);
      for (const move of ['Guard', 'Ride', 'Gallop', 'Charge', 'Fight'])
        expect(clipNames(), key).toContain(rider.weapon + move);
    }
  });
});

describe('wagens, geschut en machines', () => {
  it('heeft voor elke machine een vorm, alle bewegingen en een complete bemanning', () => {
    for (const [key, m] of Object.entries(MACHINES)) {
      expect(figureNames(), key).toContain(m.kind);
      for (const move of ['Roll', 'Fire', 'Wait', 'Wreck'])
        expect(clipNames(), key).toContain(m.moves + move);
      for (const c of m.crew ?? []) {
        expect(figureNames(), key).toContain(c.wears.kind);
        for (const name of [c.fires, c.waits, c.rides]) expect(clipNames(), key).toContain(name);
      }
    }
  });

  it('kent een figuur voor elke soldaat, elke vijand en elke kampioen', () => {
    const drawn = (key: string) =>
      !!uniformOf(key) || !!riderOf(key) || key in MACHINES || figureNames().includes('machine-' + key);
    for (const key of Object.keys(UNITS)) expect(drawn(key), key).toBe(true);
    for (const key of ['plunder', 'barbarian', 'raider', 'pirate', 'merc', 'armored', 'drone', 'spacepirate'])
      expect(drawn(key), key).toBe(true);
    for (let boss = 1; boss <= 7; boss++) expect(drawn('baas' + boss), 'baas ' + boss).toBe(true);
  });
});

describe('rollen van vijanden', () => {
  it('heeft voor elke rol van elke soort vijand een figuur', () => {
    for (let type = 0; type < FOES.length; type++)
      for (let nth = 0; nth < 10; nth++) {
        const role = roleFor(type, nth, 9),
          key = foeFigure(type, role);
        expect(
          key === 'wolf' ||
            !!uniformOf(key) ||
            !!riderOf(key) ||
            key in MACHINES ||
            figureNames().includes('machine-' + key),
          `${type} ${role}: ${key}`,
        ).toBe(true);
      }
  });
});

describe('kleding van dorpelingen', () => {
  it('geeft hetzelfde nummer altijd hetzelfde uiterlijk, en genoeg verschil', () => {
    expect(villagerLook(12, 3, 'wood')).toEqual(villagerLook(12, 3, 'wood'));
    for (let age = 0; age < 9; age++) {
      const looks = Array.from({ length: 60 }, (_, i) => villagerLook(1000 + i, age, 'wood'));
      expect(
        new Set(looks.map(l => `${l.parts} ${l.clothA} ${l.skin}`)).size,
        'tijdperk ' + age,
      ).toBeGreaterThan(35);
      const women = looks.filter(l => l.woman).length;
      expect(women).toBeGreaterThan(12);
      expect(women).toBeLessThan(45);
    }
  });
});

describe('soldaten te voet', () => {
  it('heeft voor elk tenue een vorm en alle bewegingen van het wapen', () => {
    for (const key of [
      ...Object.keys(UNITS),
      'plunder',
      'barbarian',
      'pirate',
      'merc',
      'spacepirate',
      'baas1',
    ]) {
      const uniform = uniformOf(key);
      if (!uniform) continue; // (ruiters en machines hebben een eigen figuur)
      expect(figureNames(), key).toContain(uniform.kind);
      for (const move of ['Guard', 'March', 'Rush', 'Run', 'Fight'])
        expect(clipNames(), key).toContain(uniform.weapon + move);
      expect(BLOWS[uniform.weapon], key).toBeGreaterThan(0);
    }
  });

  it('geeft een hoge rang een mantel, en verandert verder niets aan de soldaat', () => {
    const uniform = uniformOf('spear')!,
      fresh = fighterLook(uniform, 77, 0),
      hero = fighterLook(uniform, 77, 3);
    expect(hero.parts & ~fresh.parts).not.toBe(0);
    expect(hero.parts & fresh.parts).toBe(fresh.parts);
    expect(hero.skin).toBe(fresh.skin);
    expect(hero.clothA).toBe(fresh.clothA);
  });

  it('laat de eerste dorpelingen van een nieuw dorp van elkaar verschillen', () => {
    const first = [1, 2, 3, 4, 5].map(id => villagerLook(id, 0, 'food'));
    expect(new Set(first.map(look => look.hair)).size).toBeGreaterThan(3);
    expect(new Set(first.map(look => look.clothA)).size).toBeGreaterThan(2);
    expect(new Set(first.map(look => look.woman)).size).toBe(2);
  });
});
