// Het zwaard in de steen: een gesmeed zwaard in een bemoste rots vol gloeiende barsten, in een kring van oude stenen.
import * as T3 from 'three';
import { TAU } from '../../config';
import { turned } from '../goods';
import { flowers, tuft } from '../greens';
import { beam, type Spot } from '../ironworks';
import { joined, type Joined } from '../joined';
import { C, detail, gCyl, gIco, gOct, glowsAtNight, mat, mk, painted } from '../kit';
import type { ModelFn } from '../modeltypes';
import { quad } from '../wonders/walls';
import { wobble } from '../wondermodels';
import { SUNBEAM, softBeam } from './lightbeam';
import { RUNES } from './runes';
import { GILDED, RUBY, SUNGLOW, crag, dissolve, rock } from './shared';

/** Gepolijst staal, dat 's nachts een zweem van het gouden licht houdt. */
const BLADE = glowsAtNight(mat('#f3f7fb', { m: 0.45, r: 0.18, e: '#fff3d8', ei: 0.12 }), 0.12, 0.36);
/** De gloed langs de barsten: dieper van kleur dan de felle kern (SUNGLOW). */
const EMBER = mat('#ffb347', { e: '#ff8a1c', ei: 1.25 });
const LEATHER = '#4c2520',
  MOSS = painted('#6d7b34', C.grass),
  STONES = [painted('#c6c0b1', C.rock), painted('#b1ac9f', C.rock), painted('#d0cab9', C.rock)],
  // (alles ligt hier vlak boven de grond, en daar maakt het spel muren donkerder: daarom begint het gras lichter)
  FRESH = 1.32;
/** Hoogtes: het gras in het midden, de bovenkant van de rots, en hoe lang de kling eruit steekt. */
const TURF = 0.06,
  ROCK = 0.4,
  OUT = 0.6,
  /** Het zwaard is reusachtig: zo herken je het ook van ver. */
  GIANT = 1.36;
const near = () => (detail ? 1 : 0);
/** Een deel in één materiaal, al op zijn plek gebouwd. `fill` maakt de vorm één keer (dichtbij en veraf apart). */
const lay = (g: T3.Object3D, name: string, material: T3.Material, fill: (j: Joined) => void): T3.Mesh =>
  mk(joined(`zwaardsteen-${name}-${near()}`, fill), material, g, 0, 0, 0, 1, 1, 1);

// ---- Het eilandje ----

/** Hoe ver het eilandje in elke richting reikt: niet rond, maar met bochten. */
const reach = (turn: number) =>
  1 + 0.05 * Math.sin(turn * 2 + 0.6) + 0.035 * Math.sin(turn * 5 + 2.2) + 0.02 * Math.sin(turn * 11);
/** Een lage heuvel met een rafelige rand: [straal, hoogte] van buiten naar binnen. */
function mound(j: Joined, profile: readonly (readonly [number, number])[]): void {
  const AROUND = detail ? 40 : 18,
    at = (k: number, [r, y]: readonly [number, number]): Spot => {
      const turn = (k / AROUND) * TAU;
      return [Math.cos(turn) * r * reach(turn), y, -Math.sin(turn) * r * reach(turn)];
    };
  for (let ring = 0; ring + 1 < profile.length; ring++)
    for (let k = 0; k < AROUND; k++)
      quad(
        j,
        at(k, profile[ring]),
        at(k + 1, profile[ring]),
        at(k + 1, profile[ring + 1]),
        at(k, profile[ring + 1]),
        FRESH * (0.92 + 0.16 * wobble(ring * 50 + Math.floor(k / 3) + 300)),
      );
}

function islet(g: T3.Object3D): void {
  lay(g, 'gras', mat(C.grass), j =>
    mound(j, [
      [0.462, -0.015],
      [0.452, 0.014],
      [0.4, 0.034],
      [0.28, TURF],
      [0, TURF + 0.01],
    ]),
  );
  if (!detail) return;
  // Bloemen in groepjes, en polletjes gras tussen de stenen
  const spots = Array.from({ length: 22 }, (_, k): [number, number] => {
    const turn = Math.floor(k / 3) * 0.86 + 0.5 * wobble(k + 3),
      r = 0.34 + 0.11 * wobble(k + 33);
    return [Math.cos(turn) * r, Math.sin(turn) * r];
  });
  flowers(g, 'zwaardsteen', spots, ['#f4f1e6', '#efcf4a', '#d9839f'], 0.03, 0.85);
  for (let k = 0; k < 17; k++) {
    const turn = (k + 0.7 * wobble(k + 50)) * (TAU / 17),
      r = k % 3 ? 0.455 : 0.34;
    tuft(g, Math.cos(turn) * r, 0.02, Math.sin(turn) * r, 0.055 + 0.03 * wobble(k + 60), C.leaf);
  }
}

// ---- Stenen met mos ----

/** Mos op een steen: een dun groen laagje op bijna alles wat omhoog kijkt, in vlekken. `share`: 0 = niets, 1 = overal. */
function mossOn(g: T3.Object3D, name: string, stone: T3.Mesh, share: number): void {
  const spots = stone.geometry.attributes.position as T3.BufferAttribute,
    corner = [new T3.Vector3(), new T3.Vector3(), new T3.Vector3()],
    way = new T3.Vector3(),
    side = new T3.Vector3(),
    // Het laagje ligt iets buiten de steen: elk hoekpunt schuift van het midden af, zodat er geen kieren ontstaan
    middle = new T3.Vector3(0, 0.35, 0);
  stone.updateMatrix();
  middle.applyMatrix4(stone.matrix);
  lay(g, 'mos' + name, mat(MOSS), j => {
    for (let i = 0; i < spots.count; i += 3) {
      corner.forEach((c, k) => c.fromBufferAttribute(spots, i + k).applyMatrix4(stone.matrix));
      way.subVectors(corner[1], corner[0]).cross(side.subVectors(corner[2], corner[0])).normalize();
      // Vlakken die bij elkaar in de buurt liggen krijgen hetzelfde lot: zo ontstaan plekken in plaats van snippers
      const [x, y, z] = side
          .addVectors(corner[0], corner[1])
          .add(corner[2])
          .multiplyScalar(1 / 3)
          .toArray(),
        patch = wobble(Math.floor(x * 11) * 7 + Math.floor(y * 9) * 31 + Math.floor(z * 11) * 53 + 400);
      if (way.y + 0.9 * (patch - 0.5) < 1 - share) continue;
      const raised = corner.flatMap(c =>
        c.add(side.subVectors(c, middle).normalize().multiplyScalar(0.005)).toArray(),
      );
      j.triangle(raised, way.toArray(), FRESH * (0.8 + 0.3 * wobble(i + 9)));
    }
  }).castShadow = false;
}

/** De kring: negen oude stenen, de een rechtop, de ander scheef gezakt. Vooraan zijn ze lager: daar kijk je overheen. */
function circle(g: T3.Object3D): void {
  const COUNT = 9;
  for (let k = 0; k < COUNT; k++) {
    const turn = ((k + 0.25 * (wobble(k + 11) - 0.5)) / COUNT) * TAU + 0.2,
      [cs, sn] = [Math.cos(turn), Math.sin(turn)],
      // 1 = helemaal achteraan, 0 = helemaal vooraan (de camera staat op +x en +z)
      behind = 0.5 - ((cs + sn) / 2) * Math.SQRT1_2,
      tall = 0.09 + 0.1 * behind + 0.05 * wobble(k + 21),
      stone = crag(
        g,
        30 + (k % 4),
        [cs * 0.42, 0.02, sn * 0.42],
        [0.052 + 0.012 * wobble(k + 31), tall, 0.034],
        STONES[k % 3],
        0.1,
      );
    stone.rotation.set((wobble(k + 41) - 0.5) * 0.3, Math.PI / 2 - turn, (wobble(k + 51) - 0.5) * 0.34);
    if (detail) mossOn(g, 'kring' + k, stone, 0.5);
  }
}

// ---- De rots en zijn barsten ----

/**
 * Barsten die vanaf de kling over de rots naar beneden lopen. We zoeken de wand op met een straal van buiten naar het
 * midden, zodat elk stukje barst precies op de steen ligt. `wide` is de breedte bij het zwaard, `lift` hoe ver hij boven
 * de steen ligt.
 */
function cracks(j: Joined, stone: T3.Mesh, wide: number, lift: number): void {
  const MIDDLE = new T3.Vector3(0, 0.12, 0),
    ray = new T3.Raycaster(),
    out = new T3.Vector3(),
    along = new T3.Vector3();
  stone.updateMatrixWorld();
  /** Het punt op de steen in deze richting (`down`: 0 = recht boven, 1,57 = opzij), en welke kant de wand op kijkt. */
  const onStone = (turn: number, down: number): [T3.Vector3, T3.Vector3] | null => {
    out.set(Math.sin(down) * Math.cos(turn), Math.cos(down), Math.sin(down) * Math.sin(turn));
    ray.set(MIDDLE.clone().addScaledVector(out, 2), out.clone().negate());
    const hit = ray.intersectObject(stone)[0];
    if (!hit?.face) return null;
    const way = hit.face.normal.clone().transformDirection(stone.matrixWorld);
    return [hit.point.clone().addScaledVector(way, lift), way];
  };
  /** Eén barst: hij zwenkt heen en weer, wordt smaller en krijgt onderweg zijtakken. */
  const run = (seed: number, from: number, start: number, end: number, w: number, branches: boolean) => {
    const STEPS = detail ? (branches ? 12 : 5) : 5;
    let turn = from,
      last: { left: Spot; right: Spot } | null = null,
      before = onStone(turn, start);
    for (let k = 1; k <= STEPS; k++) {
      const down = start + ((end - start) * k) / STEPS;
      turn += ((wobble(seed * 5.1 + k * 1.9) - 0.5) * 0.34) / Math.max(0.35, Math.sin(down));
      const next = onStone(turn, down);
      if (!next || !before) return;
      const half = (w / 2) * (1 - 0.86 * (k / STEPS)) * (0.75 + 0.5 * wobble(seed + k * 2.3)),
        side = along.subVectors(next[0], before[0]).cross(next[1]).normalize(),
        edge = {
          left: next[0].clone().addScaledVector(side, -half).toArray() as Spot,
          right: next[0].clone().addScaledVector(side, half).toArray() as Spot,
        };
      last ??= {
        left: before[0]
          .clone()
          .addScaledVector(side, -w / 2)
          .toArray() as Spot,
        right: before[0]
          .clone()
          .addScaledVector(side, w / 2)
          .toArray() as Spot,
      };
      quad(j, last.right, edge.right, edge.left, last.left);
      if (branches && detail && k % 3 === 2 && k < STEPS - 1)
        run(seed + k, turn, down, down + 0.3, half * 1.5, false);
      last = edge;
      before = next;
    }
  };
  const COUNT = detail ? 8 : 6;
  for (let k = 0; k < COUNT; k++)
    run(k + 3, ((k + 0.6 * wobble(k + 70)) / COUNT) * TAU, 0.05, 0.75 + 0.75 * wobble(k + 80), wide, true);
}

function boulders(g: T3.Object3D): void {
  const big = crag(g, 7, [0, TURF - 0.03, 0], [0.285, ROCK - TURF + 0.01, 0.265], STONES[0], 0.13);
  mossOn(g, 'rots', big, 0.45);
  lay(g, 'gloed', EMBER, j => cracks(j, big, 0.024, 0.004)).castShadow = false;
  lay(g, 'barst', SUNGLOW, j => cracks(j, big, 0.012, 0.007)).castShadow = false;
  // Brokken die er ooit van afgebroken zijn
  for (const [seed, x, z, size] of [
    [41, 0.22, 0.21, 0.07],
    [42, -0.2, 0.26, 0.055],
    [43, 0.29, -0.14, 0.062],
    [44, -0.29, -0.1, 0.075],
    [45, 0.32, 0.08, 0.034],
  ])
    rock(g, seed, [x, TURF, z], [size * 1.15, size * 0.75, size], STONES[seed % 3]);
}

// ---- Het zwaard ----

/**
 * De kling: twee slijpvlakken aan elke kant, met de bloedgroef in het midden. Zo vangt elk vlak het licht anders.
 * Elk punt van de doorsnede is [opzij, naar voren], als deel van de halve breedte en de dikte.
 */
const SECTION: readonly (readonly [number, number])[] = [
  [-1, 0],
  [-0.55, 1],
  [-0.34, 1],
  [-0.22, 0.25],
  [0.22, 0.25],
  [0.34, 1],
  [0.55, 1],
  [1, 0],
];
function blade(j: Joined): void {
  const THICK = 0.0125,
    at = (y: number, half: number, [u, v]: readonly [number, number], front: number): Spot => [
      u * half,
      y,
      v * THICK * front,
    ];
  // Bij het gevest is de kling het breedst; vlak ervoor springt hij iets in
  const LEVELS: [number, number][] = [
    [-0.08, 0.031],
    [OUT * 0.5, 0.037],
    [OUT - 0.05, 0.042],
    [OUT - 0.035, 0.034],
    [OUT, 0.034],
  ];
  for (let n = 0; n + 1 < LEVELS.length; n++) {
    const [low, high] = [LEVELS[n], LEVELS[n + 1]];
    for (let k = 0; k + 1 < SECTION.length; k++) {
      const [p, q] = [SECTION[k], SECTION[k + 1]];
      quad(j, at(...low, p, 1), at(...low, q, 1), at(...high, q, 1), at(...high, p, 1));
      quad(j, at(...low, q, -1), at(...low, p, -1), at(...high, p, -1), at(...high, q, -1));
    }
  }
}
/** Gloeiende runen in de bloedgroef, aan beide kanten. */
function bladeRunes(j: Joined): void {
  const COUNT = 6;
  for (const front of [-1, 1])
    for (let k = 0; k < COUNT; k++)
      for (const [u0, v0, u1, v1] of RUNES[(k * 5 + 2) % RUNES.length]) {
        const at = (u: number, v: number): Spot => [
          (u - 1) * 0.0072 * front,
          0.15 + k * 0.062 + v * 0.0145,
          0.0052 * front,
        ];
        beam(j, at(u0, v0), at(u1, v1), 0.0032);
      }
}
/** De pareerstang: een staaf die naar de punten toe breder wordt en een beetje naar de kling buigt. */
function guard(j: Joined): void {
  const STEPS = detail ? 12 : 4,
    // De doorsnede is een achthoek
    corner = (t: number, k: number): Spot => {
      const s = t * 2 - 1,
        a = ((k + 0.5) / 8) * TAU,
        high = 0.0165 + 0.012 * Math.pow(Math.abs(s), 5),
        deep = 0.02 - 0.007 * Math.abs(s);
      return [s * 0.142, OUT + 0.012 - 0.034 * s * s + Math.sin(a) * high, Math.cos(a) * deep];
    };
  for (let n = 0; n < STEPS; n++)
    for (let k = 0; k < 8; k++)
      quad(
        j,
        corner(n / STEPS, k),
        corner((n + 1) / STEPS, k),
        corner((n + 1) / STEPS, k + 1),
        corner(n / STEPS, k + 1),
      );
  for (const e of [-1, 1]) j.add(gIco(near()), e * 0.148, OUT - 0.022, 0, 0.019, 0.026, 0.019);
  // Het blokje in het midden, waar de kling in vastzit
  j.add(gCyl(0.8, 1, 8), 0, OUT - 0.012, 0, 0.036, 0.05, 0.03);
}

/** Het gevest: waar het begint, hoe lang het is en hoe vaak het leer eromheen gaat. */
const GRIP = OUT + 0.034,
  LONG = 0.15,
  TURNS = 9;
/** De knop in doorsnede, van onder naar boven: [straal, hoogte]. */
const POMMEL: readonly (readonly [number, number])[] = [
  [0, -0.5],
  [0.72, -0.5],
  [0.8, -0.36],
  [1, -0.24],
  [1, 0.24],
  [0.8, 0.36],
  [0.72, 0.5],
  [0, 0.5],
];

function sword(g: T3.Object3D): void {
  const part = new T3.Group();
  // De platte kant naar de camera, en een beetje scheef: zoals iemand hem er ooit in stak
  part.position.set(0, ROCK, 0);
  part.scale.setScalar(GIANT);
  part.rotation.set(0.05, Math.PI / 4, -0.13, 'YXZ');
  lay(part, 'kling', BLADE, blade);
  lay(part, 'tekens', SUNGLOW, bladeRunes).castShadow = false;
  // Het gevest: leer, strak omwikkeld, met gouddraad in de groeven
  const ribbed = Array.from({ length: TURNS * 2 + 1 }, (_, k): [number, number] => {
    const t = k / (TURNS * 2);
    return [(0.0165 + 0.004 * Math.sin(t * Math.PI)) * (k % 2 ? 1.1 : 0.9), GRIP + LONG * t];
  });
  mk(turned('zwaardgreep', ribbed, detail ? 12 : 6), mat(LEATHER), part, 0, 0, 0, 1, 1, 1);
  lay(part, 'goud', GILDED, j => {
    guard(j);
    if (detail)
      for (let k = 0; k <= TURNS; k++)
        j.add(gCyl(1, 1, 10), 0, GRIP + (LONG * k) / TURNS - 0.0015, 0, 0.0185, 0.003, 0.0185);
    // De knop: een dikke schijf op zijn kant, tegenwicht voor de kling
    const pommel = turned('zwaardknop', POMMEL, detail ? 18 : 8);
    j.add(pommel, 0, GRIP + LONG + 0.032, 0, 0.038, 0.038, 0.038, 0, Math.PI / 2);
    j.add(gIco(near()), 0, GRIP + LONG + 0.074, 0, 0.011, 0.011, 0.011);
  });
  // Robijnen: in de knop en midden op de pareerstang, aan beide kanten
  lay(part, 'robijn', RUBY, j => {
    for (const e of [-1, 1]) {
      j.add(gIco(near()), 0, GRIP + LONG + 0.032, e * 0.018, 0.02, 0.02, 0.009);
      j.add(gOct(), 0, OUT + 0.012, e * 0.03, 0.017, 0.022, 0.009);
    }
  });
  dissolve(g, part);
}

/** Vonken licht die langzaam om het zwaard heen draaien. */
function motes(g: T3.Object3D): void {
  const part = new T3.Group();
  part.position.y = 1;
  Object.assign(part.userData, { spin: 0.3, float: 0.035, floatSpeed: 0.8 });
  lay(part, 'vonken', SUNGLOW, j => {
    for (let k = 0; k < (detail ? 12 : 6); k++) {
      const turn = k * 2.4,
        r = 0.13 + 0.13 * wobble(k + 130),
        size = 0.006 + 0.008 * Math.pow(wobble(k + 140), 2);
      j.add(
        gOct(),
        Math.cos(turn) * r,
        (wobble(k + 150) - 0.5) * 0.95,
        Math.sin(turn) * r,
        size,
        size * 1.6,
        size,
      );
    }
  }).castShadow = false;
  g.add(part);
}

export const swordstone: ModelFn = (g, _age, b) => {
  islet(g);
  circle(g);
  boulders(g);
  sword(g);
  motes(g);
  if (b?.done) softBeam(g, SUNBEAM, 0, 0.05, 0, 0.56, 3.4);
};
