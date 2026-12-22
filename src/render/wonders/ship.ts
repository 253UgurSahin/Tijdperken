// Een zeilschip van de Oost-Indische Compagnie: een ronde romp van planken, een spiegel met ramen en drie masten.
import * as T3 from 'three';
import { beam } from '../ironworks';
import { joined } from '../joined';
import { C, GB, WIN, bx, cy, detail, gCyl, mat, mk, painted } from '../kit';
import { placed, quad, type OnWall } from './walls';

const OAK = painted('#5e4630', C.woodd),
  TAR = painted('#3b2f26', C.woodd),
  OCHRE = painted('#a07c42', C.wood),
  SPAR = painted('#6b5138', C.log),
  CANVAS = painted('#efe6d0', C.plaster),
  GILT = painted('#b98f3e', C.bronze);

/** Zo lang en breed is het schip; de boeg wijst naar +x, de achterkant (de spiegel) naar -x. */
const LONG = 1.46,
  BEAM = 0.36;
const xAt = (t: number) => (t - 0.5) * LONG;

/** De halve breedte van het schip op plek t (0 = achter, 1 = de punt van de boeg). */
function halfBeam(t: number): number {
  const stern = 0.74 + 0.26 * Math.sin(Math.min(1, t / 0.45) * (Math.PI / 2)),
    bow = t <= 0.45 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.45) / 0.55) ** 2.8));
  return (BEAM / 2) * Math.min(stern, 1) * bow;
}
/** Hoe hoog de reling is: achter de hoge kajuiten, in het midden laag, voorop weer hoger. */
function railHeight(t: number): number {
  const sheer = 0.05 * (2 * t - 0.9) ** 2;
  return sheer + (t < 0.17 ? 0.4 : t < 0.37 ? 0.31 : t > 0.79 ? 0.27 : 0.2);
}
/** Waar we de romp doorsnijden; rond de sprongen in de reling liggen twee sneden vlak bij elkaar. */
const CUTS = [
  0, 0.08, 0.169, 0.171, 0.27, 0.369, 0.371, 0.47, 0.58, 0.69, 0.789, 0.791, 0.86, 0.92, 0.96, 0.985, 1,
];
const FAR_CUTS = [0, 0.169, 0.171, 0.369, 0.371, 0.58, 0.789, 0.791, 0.92, 1];
/** De lijnen langs de romp: [hoogte (deel van de reling), breedte (deel van de grootste)]. Onderin smal, dan bol. */
const LINES: readonly [number, number][] = [
  [-0.1, 0.6],
  [0.18, 0.9],
  [0.42, 1.04],
  [0.6, 1.02],
  [0.68, 1.0],
  [0.8, 0.95],
  [0.86, 0.93],
  [1, 0.9],
];
/** De kleur van elke baan tussen twee lijnen. */
const STRAKES = [TAR, OAK, OAK, TAR, OCHRE, TAR, OAK];

function hull(g: T3.Object3D): void {
  const cuts = detail ? CUTS : FAR_CUTS;
  const spot = (t: number, line: number, side: number): OnWall => {
    const [up, wide] = LINES[line],
      // Onder water loopt de romp voor en achter smal toe
      pinch = line === 0 ? Math.min(1, 0.3 + t * 3) : line === 1 ? Math.min(1, 0.7 + t * 1.6) : 1,
      rake = t > 0.9 ? (1 - up) * -0.07 * ((t - 0.9) / 0.1) : 0;
    return [xAt(t) + rake, railHeight(t) * up, side * halfBeam(t) * wide * pinch];
  };
  for (const colour of [...new Set(STRAKES)]) {
    const shape = joined(`schip-romp${colour}${detail ? 1 : 0}`, j => {
      for (let k = 1; k < cuts.length; k++)
        STRAKES.forEach((c, line) => {
          if (c !== colour) return;
          const [t0, t1] = [cuts[k - 1], cuts[k]];
          for (const side of [1, -1]) {
            const [a, b] = side > 0 ? [t0, t1] : [t1, t0],
              shade = line === 0 ? 0.7 : 0.92 + (line % 2) * 0.08;
            quad(
              j,
              spot(a, line, side),
              spot(b, line, side),
              spot(b, line + 1, side),
              spot(a, line + 1, side),
              shade,
            );
          }
        });
    });
    mk(shape, mat(colour), g, 0, 0, 0, 1, 1, 1);
  }
  // Het dek, een stukje onder de reling, en de binnenkant van de reling
  const deck = joined('schip-dek' + (detail ? 1 : 0), j => {
    for (let k = 1; k < cuts.length; k++) {
      const [t0, t1] = [cuts[k - 1], cuts[k]],
        at = (t: number, side: number, low: number): OnWall => [
          xAt(t),
          railHeight(t) - low,
          side * halfBeam(t) * 0.88,
        ];
      quad(j, at(t0, 1, 0.04), at(t1, 1, 0.04), at(t1, -1, 0.04), at(t0, -1, 0.04), 1.05);
      quad(j, at(t1, 1, 0.04), at(t0, 1, 0.04), at(t0, 1, 0), at(t1, 1, 0), 0.7);
      quad(j, at(t0, -1, 0.04), at(t1, -1, 0.04), at(t1, -1, 0), at(t0, -1, 0), 0.7);
    }
  });
  mk(deck, mat(C.wood), g, 0, 0, 0, 1, 1, 1);
  for (const [x, w] of [
    [xAt(0.17), 0.33],
    [xAt(0.37), 0.35],
    [xAt(0.79), 0.3],
  ])
    bx(g, 0.02, 0.1, w * 0.9, OCHRE, x, railHeight(0.5) - 0.02, 0); // de voorkant van een kajuit
  if (!detail) return;
  // Geschutspoorten in de zijkant, en een paar luiken op het dek
  const ports = joined('schip-poorten', j => {
    for (const t of [0.24, 0.34, 0.44, 0.54, 0.64, 0.74])
      for (const side of [1, -1]) {
        const z = side * halfBeam(t) * 1.04;
        j.add(GB, xAt(t), railHeight(t) * 0.42, z, 0.045, 0.04, 0.012);
      }
    for (const t of [0.45, 0.62]) j.add(GB, xAt(t), railHeight(t) - 0.04, 0, 0.11, 0.012, 0.12);
  });
  mk(ports, mat(C.dark), g, 0, 0, 0, 1, 1, 1);
}

/** De spiegel: de platte achterkant met twee rijen ramen, vergulde lijsten en drie lantaarns. */
function stern(g: T3.Object3D): void {
  const back = xAt(0) - 0.004,
    top = railHeight(0),
    wide = BEAM * 0.72;
  bx(g, 0.02, top * 0.94, wide * 0.94, OAK, back, 0.02, 0);
  bx(g, 0.05, 0.02, wide * 1.06, GILT, back - 0.01, top * 0.44, 0);
  bx(g, 0.05, 0.02, wide * 1.04, GILT, back - 0.01, top * 0.7, 0);
  bx(g, 0.04, 0.022, wide, GILT, back - 0.01, top * 0.98, 0);
  for (const y of [top * 0.52, top * 0.77])
    for (let k = 0; k < 5; k++)
      mk(GB, WIN, g, back - 0.012, y, (k - 2) * wide * 0.19, 0.012, top * 0.14, wide * 0.13).castShadow =
        false;
  if (!detail) return;
  // Zijgalerijen met een rond dakje
  for (const side of [1, -1]) {
    const z = side * halfBeam(0.07) * 1.06;
    bx(g, 0.14, top * 0.3, 0.03, OCHRE, xAt(0.07), top * 0.46, z);
    mk(GB, WIN, g, xAt(0.07), top * 0.54, z + side * 0.015, 0.09, top * 0.13, 0.008).castShadow = false;
    bx(g, 0.16, 0.014, 0.045, GILT, xAt(0.07), top * 0.76, z);
  }
  for (const z of [-0.1, 0, 0.1]) {
    cy(g, 0.006, 0.05, GILT, back, top, z, 5);
    mk(gCyl(0.7, 1, 6), WIN, g, back, top + 0.05, z, 0.017, 0.04, 0.017).castShadow = false;
  }
}

/** Een zeil dat bol staat in de wind (naar voren, +x): `top` en `foot` zijn de breedtes boven en onder. */
function sail(g: T3.Object3D, x: number, y: number, top: number, foot: number, high: number): void {
  const ACROSS = detail ? 6 : 2,
    UP = detail ? 4 : 2;
  const shape = joined(`zeil${top}-${foot}-${high}-${ACROSS}`, j => {
    const at = (a: number, b: number, back: number): OnWall => {
      const u = a / ACROSS - 0.5,
        v = b / UP,
        bulge = Math.cos(u * Math.PI) * Math.sin((0.15 + v * 0.75) * Math.PI) * 0.09;
      return [bulge - back, v * high + (1 - v) * 0.03 * Math.cos(u * Math.PI), u * (foot + (top - foot) * v)];
    };
    for (let a = 0; a < ACROSS; a++)
      for (let b = 0; b < UP; b++) {
        const shade = 0.9 + ((a + b) % 2) * 0.06;
        quad(j, at(a + 1, b, 0), at(a, b, 0), at(a, b + 1, 0), at(a + 1, b + 1, 0), shade);
        quad(
          j,
          at(a, b, 0.004),
          at(a + 1, b, 0.004),
          at(a + 1, b + 1, 0.004),
          at(a, b + 1, 0.004),
          shade * 0.9,
        );
      }
  });
  mk(shape, mat(CANVAS), g, x, y, 0, 1, 1, 1);
}

/** Drie masten met ra's, zeilen en touwen, en de driekleur bovenin. */
function rigging(g: T3.Object3D): void {
  const MASTS = [
    { t: 0.2, high: 0.98, sails: [[0.2, 0.24, 0.16, 0.62]] },
    {
      t: 0.5,
      high: 1.28,
      sails: [
        [0.34, 0.4, 0.3, 0.42],
        [0.22, 0.32, 0.26, 0.78],
      ],
    },
    {
      t: 0.79,
      high: 1.12,
      sails: [
        [0.3, 0.36, 0.26, 0.42],
        [0.2, 0.28, 0.22, 0.74],
      ],
    },
  ] as const;
  const base = 0.16;
  for (const { t, high, sails } of MASTS) {
    const x = xAt(t);
    cy(g, 0.017, high, SPAR, x, base, 0, 7, 0.007);
    cy(g, 0.03, 0.018, OAK, x, base + high * 0.55, 0, 8, 0.045);
    for (const [top, foot, tall, y] of sails) {
      sail(g, x + 0.024, y, top, foot, tall);
      const yard = cy(g, 0.008, top + 0.08, SPAR, x + 0.018, y + tall, (top + 0.08) / 2, 5);
      yard.rotation.x = -Math.PI / 2;
    }
    // De vlag van de Compagnie: oranje, wit en blauw
    ['#c0692f', '#d9d4c6', '#3c5a80'].forEach((c, k) =>
      bx(g, 0.1, 0.018, 0.004, c, x - 0.055, base + high - 0.02 - k * 0.018, 0),
    );
  }
  const spars = joined('schip-boegspriet', j => {
    beam(j, [xAt(0.93), 0.25, 0], [xAt(1) + 0.24, 0.42, 0], 0.018, gCyl(0.5, 1, 6));
    // De schuine ra met het driehoekige achterzeil
    beam(j, [xAt(0.2) - 0.3, 0.86, 0.02], [xAt(0.2) + 0.22, 0.5, 0.02], 0.011);
  });
  mk(spars, mat(SPAR), g, 0, 0, 0, 1, 1, 1);
  if (!detail) return;
  const ropes = joined('schip-touwen', j => {
    MASTS.forEach(({ t, high }, k) => {
      const x = xAt(t),
        y = base + high * 0.56;
      for (const side of [1, -1])
        for (const e of [-0.07, -0.02, 0.03]) {
          const foot = t + e / LONG;
          beam(j, [x + e, railHeight(foot), side * halfBeam(foot) * 0.92], [x, y, 0], 0.004);
        }
      // Van mast naar mast, en van de voorste naar de boegspriet
      const next = MASTS[k + 1];
      if (next) beam(j, [x, base + high * 0.9, 0], [xAt(next.t), base + next.high * 0.56, 0], 0.004);
      else beam(j, [x, base + high * 0.9, 0], [xAt(1) + 0.23, 0.41, 0], 0.004);
    });
  });
  mk(ropes, mat(C.dark), g, 0, 0, 0, 1, 1, 1).castShadow = false;
}

/** Het hele schip, met de waterlijn op hoogte y; ry is de richting van de boeg. */
export function indiaman(g: T3.Object3D, x: number, y: number, z: number, ry = 0): void {
  placed(g, x, y, z, ry, ship => {
    hull(ship);
    stern(ship);
    rigging(ship);
  });
}
