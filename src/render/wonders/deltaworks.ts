// De Deltawerken: een stormvloedkering van betonnen pijlers en stalen schuiven, tussen twee dijken met windmolens.
import * as T3 from 'three';
import { TAU } from '../../config';
import { hash2 } from '../../util/random';
import { rock, turned } from '../goods';
import { beams, railing, type Spot } from '../ironworks';
import { joined } from '../joined';
import { C, GB, bx, cy, detail, flagpole, gCyl, gIco, mat, mergeStatic, mk, painted } from '../kit';
import { PANEL, flatRoof, glassFacade } from '../modernparts';
import { quad, quadTowards, type OnWall } from './walls';

const BASALT = painted('#64655f', C.cobble),
  STEEL = painted('#7f8b90', C.metal),
  FOAM = painted('#93a8a2', C.plaster);
const SEA = 0.035,
  /** De pijlers staan om de 0,36 tegel; de dijken beginnen bij x = 0,9. */
  PIERS = [-0.72, -0.36, 0, 0.36, 0.72],
  SHORE = 0.9,
  CROWN = 0.27,
  HALF = 1.475,
  /** Hoe hoog en waar (z) de weg over de kering ligt. */
  ROAD = 0.72,
  ROAD_Z = 0.24;

/** Een dijk: aan de zeekant basalt, met gras erop en een fietspad op de kruin. `side`: links (-1) of rechts (1). */
function dike(g: T3.Object3D, side: number): void {
  // De doorsnede van water naar land: [x, hoogte]
  const along = (name: string, from: [number, number], to: [number, number], c: string) => {
    const shape = joined(`dijk-${name}${side}`, j => {
      const at = ([x, y]: [number, number], z: number): OnWall => [side * x, y, z];
      quadTowards(j, [0, 1, 0], [at(from, HALF), at(from, -HALF), at(to, -HALF), at(to, HALF)]);
    });
    mk(shape, mat(c), g, 0, 0, 0, 1, 1, 1);
  };
  along('teen', [SHORE - 0.06, 0], [1.02, 0.17], BASALT);
  along('talud', [1.02, 0.17], [1.1, CROWN], C.grass);
  along('kruin', [1.1, CROWN], [1.3, CROWN], C.grass);
  along('achterkant', [1.3, CROWN], [HALF, 0], C.grass);
  bx(g, 0.1, 0.008, HALF * 2, C.asphalt, side * 1.2, CROWN - 0.002, 0);
  // De voor- en achterkant van de dijk dichtmaken
  for (const e of [1, -1]) {
    const end = joined(`dijk-eind${side}${e}`, j => {
      const at = (x: number, y: number): OnWall => [side * x, y, e * HALF];
      quadTowards(j, [0, 0, e], [at(SHORE - 0.06, 0), at(HALF, 0), at(1.3, CROWN), at(1.1, CROWN)], 0.9);
    });
    mk(end, mat(C.grass), g, 0, 0, 0, 1, 1, 1);
  }
  if (!detail) return;
  // Losse brokken basalt langs het water
  for (let k = 0; k < 9; k++) {
    const z = -1.35 + k * 0.33 + hash2(k, side + 2, 1) * 0.12,
      s = 0.05 + hash2(k, side + 2, 2) * 0.04;
    rock(g, side * (SHORE - 0.03 + hash2(k, side, 3) * 0.05), 0.02, z, s * 1.3, s, s, '#5d5e59');
  }
}

/** Een landhoofd: waar de weg op de dijk ligt, met een betonnen wand aan het water en grasbermen aan weerskanten. */
function abutment(g: T3.Object3D, side: number): void {
  const TOP = ROAD - 0.03,
    SLOPE = 0.52;
  bx(g, 0.56, TOP - 0.02, 0.28, C.concrete, side * (HALF - 0.28), 0, ROAD_Z);
  const berm = joined('delta-berm' + side, j => {
    const at = (x: number, y: number, z: number): OnWall => [side * x, y, ROAD_Z + z];
    for (const e of [-1, 1]) {
      const near = e * 0.13,
        foot = e * (0.13 + SLOPE);
      quadTowards(
        j,
        [0, 1, 0],
        [at(1.0, TOP, near), at(HALF, TOP, near), at(HALF, 0, foot), at(1.0, 0, foot)],
      );
      for (const x of [1.0, HALF])
        quadTowards(
          j,
          [x > 1.2 ? side : -side, 0, 0],
          [at(x, TOP, near), at(x, 0, near), at(x, 0, foot), at(x, 0, foot)],
          0.85,
        );
    }
  });
  mk(berm, mat(C.grass), g, 0, 0, 0, 1, 1, 1);
  // Het fietspad van de dijk loopt over de berm omhoog naar de weg
  const path = joined('delta-fietspad' + side, j => {
    const low = 0.13 + SLOPE * (1 - CROWN / TOP);
    for (const e of [-1, 1])
      quadTowards(
        j,
        [0, 1, 0],
        [
          [side * 1.15, TOP + 0.012, ROAD_Z + e * 0.12],
          [side * 1.25, TOP + 0.012, ROAD_Z + e * 0.12],
          [side * 1.25, CROWN + 0.008, ROAD_Z + e * low],
          [side * 1.15, CROWN + 0.008, ROAD_Z + e * low],
        ],
      );
  });
  mk(path, mat(C.asphalt), g, 0, 0, 0, 1, 1, 1);
}

/** Een pijler: een brede voet onder water, een schacht met ronde neuzen en bovenop de cilinders van de schuif. */
function pier(g: T3.Object3D, x: number): void {
  bx(g, 0.2, 0.09, 0.78, C.concrete, x, 0, 0);
  bx(g, 0.1, 0.66, 0.42, C.concrete, x, 0, 0);
  for (const z of [-0.21, 0.21]) cy(g, 0.05, 0.66, C.concrete, x, 0, z, 12);
  bx(g, 0.15, 0.07, 0.58, C.concrete, x, 0.64, 0);
  // De twee cilinders die de schuiven omhoog trekken, met een bordes en een geel hek
  for (const e of [-0.045, 0.045]) {
    cy(g, 0.022, 0.34, PANEL.white, x + e, 0.71, -0.1, 10);
    cy(g, 0.026, 0.03, PANEL.dark, x + e, 1.04, -0.1, 10);
  }
  bx(g, 0.13, 0.1, 0.13, PANEL.grey, x, 0.71, 0.18);
  if (detail)
    railing(
      g,
      'pijlerhek' + x,
      [
        [x - 0.07, -0.28],
        [x + 0.07, -0.28],
        [x + 0.07, 0.28],
        [x - 0.07, 0.28],
        [x - 0.07, -0.28],
      ].map(([px, pz]): [number, number] => [px, pz]),
      0.71,
      0.07,
      PANEL.yellow,
    );
}

/** Een stalen schuif tussen twee pijlers, half opgetrokken: een plaat met een vakwerk van buizen ervoor. */
function gate(g: T3.Object3D, x: number): void {
  const LOW = 0.2,
    HIGH = 0.3;
  bx(g, 0.255, HIGH, 0.022, STEEL, x, LOW, -0.1);
  const frame: [Spot, Spot][] = [];
  for (const y of [0.03, 0.15, 0.27])
    frame.push([
      [-0.125, y, 0.06],
      [0.125, y, 0.06],
    ]);
  for (const u of [-0.12, -0.04, 0.04, 0.12]) {
    frame.push([
      [u, 0.03, 0],
      [u, 0.03, 0.06],
    ]);
    frame.push([
      [u, 0.27, 0],
      [u, 0.27, 0.06],
    ]);
  }
  for (const [a, b] of [
    [-0.12, -0.04],
    [0.04, -0.04],
    [0.04, 0.12],
  ])
    frame.push([
      [a, 0.03, 0.06],
      [b, 0.27, 0.06],
    ]);
  if (detail) beams(g, 'schuif', frame, 0.012, STEEL, x, LOW, -0.09);
  bx(g, 0.255, 0.02, 0.09, PANEL.dark, x, LOW + HIGH, -0.08);
  bx(g, 0.26, 0.06, 0.34, C.concrete, x, 0, 0); // de drempel onder water
}

/** Schuim: lichte strepen op het water, in de richting waarin het door de kering stroomt. */
function foam(g: T3.Object3D): void {
  const spots = joined('delta-schuim' + (detail ? 1 : 0), j => {
    const patch = (x: number, z: number, r: number, long: number, seed: number) =>
      j.add(gCyl(1, 1, 7), x, 0, z, r, 0.006, r * long, (hash2(seed, 1, 5) - 0.5) * 0.5);
    for (const [k, x] of PIERS.entries()) {
      patch(x - 0.05, 0.42, 0.026, 3, k);
      patch(x + 0.04, 0.46, 0.02, 4, k + 9);
      if (!detail || k === PIERS.length - 1) continue;
      for (let n = 0; n < 7; n++)
        patch(
          x + 0.08 + hash2(n, k, 6) * 0.2,
          0.22 + n * 0.09 + hash2(n, k, 7) * 0.05,
          0.019 - n * 0.0015,
          3 + hash2(n, k, 8) * 3,
          n * 7 + k,
        );
    }
  });
  mk(spots, mat(FOAM), g, 0, SEA, 0, 1, 1, 1).castShadow = false;
}

/** Een windmolen van nu: een slanke paal, een gondel en drie bladen die draaien (zie sync.ts: spin). */
function windTurbine(g: T3.Object3D, x: number, z: number, high: number): void {
  const y = CROWN;
  cy(g, 0.07, 0.03, C.concrete, x, y - 0.01, z, 12);
  cy(g, 0.034, high, PANEL.white, x, y, z, 12, 0.018);
  const head = new T3.Group();
  head.position.set(x, y + high + 0.02, z);
  head.rotation.y = 0.75;
  bx(head, 0.06, 0.06, 0.17, PANEL.white, 0, -0.03, -0.02);
  const rotor = new T3.Group();
  rotor.position.set(0, 0, 0.09);
  rotor.userData.spin = 1.1;
  rotor.userData.axis = 'z';
  const blade = joined('molenblad', j => {
    // De breedte van het blad langs de lengte: smal bij de naaf, dan breed en naar de punt toe weer smal
    const CHORD = [
      [0, 0.016],
      [0.07, 0.022],
      [0.16, 0.052],
      [0.32, 0.038],
      [0.5, 0.024],
      [0.62, 0.008],
    ];
    for (let k = 1; k < CHORD.length; k++) {
      const [v0, w0] = CHORD[k - 1],
        [v1, w1] = CHORD[k];
      quad(j, [-w0 * 0.3, v0, 0], [w0 * 0.7, v0, 0.01], [w1 * 0.7, v1, 0.01], [-w1 * 0.3, v1, 0]);
      quad(
        j,
        [w0 * 0.7, v0, 0.006],
        [-w0 * 0.3, v0, -0.006],
        [-w1 * 0.3, v1, -0.006],
        [w1 * 0.7, v1, 0.006],
        0.9,
      );
    }
  });
  for (let k = 0; k < 3; k++) mk(blade, mat(PANEL.white), rotor, 0, 0, 0, 1, 1, 1).rotation.z = (k / 3) * TAU;
  const nose = turned(
    'molenneus',
    [
      [0.034, 0],
      [0.032, 0.03],
      [0.02, 0.055],
      [0, 0.065],
    ],
    10,
  );
  mk(nose, mat(PANEL.white), rotor, 0, 0, -0.01, 1, 1, 1).rotation.x = Math.PI / 2;
  head.add(mergeStatic(rotor));
  g.add(mergeStatic(head));
}

/** Schapen houden het gras op de dijk kort. */
function sheep(g: T3.Object3D, x: number, y: number, z: number, ry: number): void {
  const wool = joined('schaap-wol', j => j.add(gIco(1), 0, 0.075, 0, 0.05, 0.042, 0.068));
  const dark = joined('schaap-poten', j => {
    for (const e of [-0.022, 0.022]) for (const w of [-0.035, 0.035]) j.add(GB, e, 0, w, 0.011, 0.045, 0.011);
    j.add(GB, 0, 0.075, 0.07, 0.03, 0.034, 0.045);
  });
  mk(wool, mat('#cfc8b6'), g, x, y, z, 1, 1, 1, ry);
  mk(dark, mat(C.dark), g, x, y, z, 1, 1, 1, ry);
}

export function deltaworks(g: T3.Group): void {
  bx(g, SHORE * 2, SEA, HALF * 2, C.water);
  for (const side of [-1, 1]) dike(g, side);
  // Een drempel van basaltblokken waar het water van de plek af loopt
  for (const e of [-1, 1]) {
    bx(g, SHORE * 2 - 0.08, 0.06, 0.07, BASALT, 0, 0, e * (HALF - 0.035));
    if (detail)
      for (let k = 0; k < 10; k++) {
        const s = 0.045 + hash2(k, e + 5, 1) * 0.035;
        rock(
          g,
          -0.78 + k * 0.172,
          0.03,
          e * (HALF - 0.05 - hash2(k, e + 5, 2) * 0.05),
          s * 1.4,
          s,
          s,
          '#5d5e59',
        );
      }
  }
  for (const x of PIERS) pier(g, x);
  for (let k = 1; k < PIERS.length; k++) gate(g, (PIERS[k - 1] + PIERS[k]) / 2);
  foam(g);

  // De weg over de kering, van rand tot rand: een betonnen brug met asfalt, strepen en hekken
  bx(g, HALF * 2, 0.07, 0.24, C.concrete, 0, ROAD - 0.06, ROAD_Z);
  bx(g, HALF * 2, 0.012, 0.2, C.asphalt, 0, ROAD + 0.01, ROAD_Z);
  for (const side of [-1, 1]) abutment(g, side);
  if (detail) {
    for (let k = 0; k < 11; k++) bx(g, 0.1, 0.003, 0.012, '#d8d5ca', -1.38 + k * 0.276, ROAD + 0.022, ROAD_Z);
    for (const z of [ROAD_Z - 0.105, ROAD_Z + 0.105])
      railing(
        g,
        'brughek' + z,
        [-1.46, -1.1, -0.73, -0.36, 0, 0.36, 0.73, 1.1, 1.46].map((x): [number, number] => [x, z]),
        ROAD + 0.02,
        0.06,
        PANEL.grey,
      );
  }

  // Het gebouw van de sluiswachters op de dijk
  const post = { x: 1.24, y: CROWN - 0.04, z: 0.98, w: 0.36, h: 0.34, d: 0.46 };
  glassFacade(g, post, 2, 0.092, PANEL.white);
  flatRoof(g, post, 0.04, PANEL.white);
  bx(g, 0.12, 0.2, 0.14, C.concrete, 1.34, post.y + post.h, 0.86);
  flagpole(g, 1.12, post.y + post.h, 0.8, 0.5, '#b23a34');
  windTurbine(g, -1.2, 1.0, 1.55);
  windTurbine(g, 1.22, -0.98, 1.35);
  if (!detail) return;
  for (const [x, z, turn] of [
    [-1.32, 1.3, 0.4],
    [-1.12, -0.66, 2.1],
    [-1.36, -0.9, 1.2],
    [1.34, -0.62, 0.2],
    [1.13, -0.74, 3],
  ])
    sheep(g, x, Math.abs(x) > 1.3 ? CROWN - (Math.abs(x) - 1.3) * 1.5 : CROWN, z, turn);
}
