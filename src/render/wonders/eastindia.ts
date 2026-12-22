// Het Oost-Indisch Huis: het kantoor van de handel over zee, met een kade, een hijskraan en een schip in de haven.
import * as T3 from 'three';
import { clockFace, handCart, windowGrid } from '../furniture';
import { barrel, crate, sack, turned } from '../goods';
import { beams } from '../ironworks';
import { joined } from '../joined';
import {
  C,
  GB,
  bx,
  cy,
  detail,
  door,
  flagpole,
  gCyl,
  gIco,
  gr,
  mat,
  mk,
  painted,
  pr,
  windowAt,
} from '../kit';
import { indiaman } from './ship';
import { placed } from './walls';

const TRIM = '#ddd4bf',
  STONE = painted('#c6b99f', C.ashlar),
  VERDIGRIS = painted('#6d8f80', C.bronze),
  GOLD = painted('#c39a45', C.bronze);
/** Hoe hoog de kade is, en waar hij ophoudt (daarvoor ligt het water). */
const QUAY = 0.13,
  EDGE = 0.24;

/** De kade van natuursteen, en het havenwater met een lage rand eromheen. */
function harbour(g: T3.Object3D): void {
  bx(g, 2.95, QUAY, EDGE + 1.475, C.cobble, 0, 0, (EDGE - 1.475) / 2);
  bx(g, 2.95, QUAY + 0.012, 0.09, C.ashlar, 0, 0, EDGE);
  bx(g, 2.86, 0.03, 1.475 - EDGE, C.water, 0, 0, (EDGE + 1.475) / 2);
  for (const [x, z, w, d] of [
    [0, 1.44, 2.95, 0.08],
    [-1.44, 0.86, 0.08, 1.2],
    [1.44, 0.86, 0.08, 1.2],
  ])
    bx(g, w, 0.07, d, C.stoned, x, 0, z);
  // Meerpalen en ijzeren bolders waar de schepen aan vastliggen
  for (const x of [-1.2, -0.42, 0.42, 1.2]) cy(g, 0.03, 0.08, C.dmetal, x, QUAY, EDGE - 0.03, 8, 0.036);
  for (const x of [-0.98, 1.06]) cy(g, 0.032, 0.24, C.log, x, 0, EDGE + 0.12, 7);
  // Een trap naar het water, en een roeiboot
  for (let k = 0; k < 4; k++) bx(g, 0.3, QUAY - k * 0.03, 0.05, C.ashlar, -1.2, 0, EDGE + 0.06 + k * 0.05);
  const boat = joined('roeiboot', j => {
    for (const e of [-1, 1]) {
      j.add(GB, 0, 0.0, e * 0.055, 0.24, 0.05, 0.012, 0, e * 0.25);
      j.add(GB, 0.145, 0.0, e * 0.028, 0.08, 0.055, 0.012, e * 0.75);
    }
    j.add(GB, -0.12, 0, 0, 0.012, 0.05, 0.11);
    j.add(GB, 0, 0.005, 0, 0.26, 0.008, 0.1);
    for (const x of [-0.05, 0.06]) j.add(GB, x, 0.036, 0, 0.03, 0.008, 0.12);
  });
  mk(boat, mat(C.wood), g, -0.98, 0.02, 1.18, 1.1, 1.1, 1.1, 0.5);
}

/** Het kantoor: drie verdiepingen baksteen met banden van natuursteen, en een middenstuk met zuilen. */
function office(g: T3.Object3D): void {
  const Z = -0.86,
    FRONT = Z + 0.4,
    HIGH = 1.0;
  bx(g, 2.3, HIGH, 0.8, C.brick, 0, QUAY, Z);
  for (const y of [0.35, 0.68]) bx(g, 2.33, 0.026, 0.83, STONE, 0, QUAY + y, Z);
  bx(g, 2.4, 0.055, 0.9, STONE, 0, QUAY + HIGH - 0.02, Z);
  const rows = [0.12, 0.44, 0.75].map(y => QUAY + y),
    axes = [-0.98, -0.72, -0.46, 0.46, 0.72, 0.98];
  windowGrid(g, { x: 0, z: FRONT + 0.001 }, axes, [rows[0]], 0.13, 0.19, true, TRIM);
  windowGrid(g, { x: 0, z: FRONT + 0.001 }, axes, [rows[1]], 0.13, 0.19, false, TRIM);
  windowGrid(g, { x: 0, z: FRONT + 0.001 }, axes, [rows[2]], 0.13, 0.17, false, TRIM);
  windowGrid(g, { x: 1.151, z: Z, ry: Math.PI / 2 }, [-0.24, 0, 0.24], rows, 0.12, 0.18, false, TRIM);
  windowGrid(g, { x: -1.151, z: Z, ry: -Math.PI / 2 }, [-0.24, 0.24], rows, 0.12, 0.18, false, TRIM);
  windowGrid(
    g,
    { x: 0, z: Z - 0.401, ry: Math.PI },
    [-0.9, -0.54, -0.18, 0.18, 0.54, 0.9],
    rows,
    0.12,
    0.18,
    false,
    TRIM,
  );

  // Het dak van leisteen, met dakkapellen en schoorstenen
  pr(g, 2.42, 0.5, 0.92, C.slate, 0, QUAY + HIGH + 0.03, Z);
  for (const x of [-0.78, -0.46, 0.46, 0.78]) {
    bx(g, 0.17, 0.18, 0.2, STONE, x, QUAY + HIGH + 0.06, Z + 0.3);
    windowAt(g, x, QUAY + HIGH + 0.09, Z + 0.401, 0.09, 0.11, 0, false, TRIM);
    gr(g, 0.24, 0.08, 0.22, C.slate, x, QUAY + HIGH + 0.24, Z + 0.3, Math.PI / 2);
  }
  for (const x of [-0.62, 0.62]) {
    bx(g, 0.12, 0.3, 0.1, C.brick, x, QUAY + HIGH + 0.38, Z - 0.1);
    bx(g, 0.15, 0.03, 0.13, STONE, x, QUAY + HIGH + 0.67, Z - 0.1);
  }

  // Het middenstuk van natuursteen, met pilasters, een driehoekig fronton en een brede deur
  bx(g, 0.6, HIGH + 0.02, 0.1, STONE, 0, QUAY, FRONT + 0.04);
  for (const x of [-0.27, -0.095, 0.095, 0.27]) {
    bx(g, 0.05, HIGH * 0.62, 0.03, TRIM, x, QUAY + 0.36, FRONT + 0.1);
    bx(g, 0.07, 0.03, 0.04, TRIM, x, QUAY + HIGH - 0.05, FRONT + 0.1);
  }
  bx(g, 0.66, 0.05, 0.15, TRIM, 0, QUAY + HIGH, FRONT + 0.05);
  gr(g, 0.16, 0.19, 0.64, STONE, 0, QUAY + HIGH + 0.05, FRONT + 0.05, Math.PI / 2);
  cy(g, 0.055, 0.012, GOLD, 0, QUAY + HIGH + 0.11, FRONT + 0.125, 14).rotation.x = Math.PI / 2;
  windowGrid(g, { x: 0, z: FRONT + 0.091 }, [-0.18, 0, 0.18], [rows[1], rows[2]], 0.09, 0.19, false, TRIM);
  door(g, 1, (FRONT + 0.092) * 2, 0.2, 0.27, '#3f5147');
  for (const [k, d] of [0.12, 0.2].entries())
    bx(g, 0.4 + k * 0.08, 0.05 - k * 0.025, d, STONE, 0, QUAY, FRONT + 0.14);
  bx(g, 0.36, 0.022, 0.12, TRIM, 0, QUAY + 0.32, FRONT + 0.14);

  // Het torentje: een open koepel met een klok en een windvaan in de vorm van een schip
  const y = QUAY + HIGH + 0.42;
  bx(g, 0.3, 0.18, 0.3, STONE, 0, y, Z);
  clockFace(g, 0, y + 0.1, Z + 0.152, 0.065, 0);
  clockFace(g, 0.152, y + 0.1, Z, 0.065, Math.PI / 2);
  const posts = joined('koepelzuilen', j => {
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      j.add(gCyl(1, 1, 6), Math.sin(a) * 0.115, 0, Math.cos(a) * 0.115, 0.014, 0.17, 0.014);
    }
    j.add(gCyl(1, 1, 12), 0, 0, 0, 0.14, 0.02, 0.14);
    j.add(gCyl(1, 1, 12), 0, 0.165, 0, 0.145, 0.022, 0.145);
  });
  mk(posts, mat(TRIM), g, 0, y + 0.18, Z, 1, 1, 1);
  const dome = turned(
    'koepeldak',
    [
      [0.15, 0],
      [0.145, 0.05],
      [0.11, 0.1],
      [0.05, 0.14],
      [0.028, 0.17],
      [0.03, 0.2],
      [0, 0.24],
    ],
    detail ? 14 : 8,
  );
  mk(dome, mat(VERDIGRIS), g, 0, y + 0.365, Z, 1, 1, 1);
  cy(g, 0.006, 0.2, GOLD, 0, y + 0.58, Z, 5);
  mk(gIco(1), mat(GOLD), g, 0, y + 0.63, Z, 0.018, 0.018, 0.018);
  bx(g, 0.12, 0.04, 0.006, GOLD, 0.01, y + 0.73, Z);
}

/** De houten hijskraan op de kade, met een kist aan de haak boven het ruim van het schip. */
function crane(g: T3.Object3D, x: number, z: number): void {
  beams(
    g,
    'kadekraan',
    [
      [
        [-0.12, 0, -0.1],
        [0, 0.86, 0],
      ],
      [
        [0.12, 0, -0.1],
        [0, 0.86, 0],
      ],
      [
        [0, 0, 0.1],
        [0, 0.86, 0],
      ],
      [
        [0, 0.52, -0.02],
        [0, 1.06, 0.52],
      ],
      [
        [0, 0.88, 0],
        [0, 1.0, 0.44],
      ],
      [
        [-0.09, 0.3, -0.06],
        [0.09, 0.3, -0.06],
      ],
    ],
    0.032,
    C.woodd,
    x,
    QUAY,
    z,
  );
  // Het rad waar je in loopt om te hijsen
  const wheel = joined('hijsrad' + (detail ? 1 : 0), j => {
    const N = detail ? 14 : 8;
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2;
      j.add(
        GB,
        0,
        Math.sin(a) * 0.15,
        Math.cos(a) * 0.15,
        0.1,
        0.012,
        (Math.PI * 0.31) / N,
        0,
        Math.PI / 2 - a,
      );
      if (k % 2 === 0) j.add(GB, 0, Math.sin(a) * 0.07, Math.cos(a) * 0.07, 0.016, 0.012, 0.15, 0, -a);
    }
  });
  mk(wheel, mat(C.wood), g, x + 0.17, QUAY + 0.2, z - 0.04, 1, 1, 1);
  bx(g, 0.006, 0.42, 0.006, C.dark, x, QUAY + 0.62, z + 0.5);
  crate(g, x, QUAY + 0.48, z + 0.5, 0.13, 0.4, 0.8);
}

export function eastindia(g: T3.Group): void {
  harbour(g);
  office(g);
  indiaman(g, 0.16, 0.03, 0.86, Math.PI);
  crane(g, -0.86, 0.04);
  // Handelswaar op de kade: kisten, vaten en zakken met specerijen
  for (const [x, z, s, turn] of [
    [0.62, 0.0, 0.17, 0.2],
    [0.8, 0.04, 0.15, 0.7],
    [0.68, -0.18, 0.16, 1.2],
  ])
    crate(g, x, QUAY, z, s, turn);
  for (const [x, z] of [
    [1.06, 0.06],
    [1.18, 0.0],
    [1.1, -0.1],
  ])
    barrel(g, x, QUAY, z, 0.18);
  for (const [x, z] of [
    [-0.38, 0.06],
    [-0.27, 0.1],
    [-0.31, 0.0],
  ])
    sack(g, x, QUAY, z, 0.13, x > -0.3 ? '#a08a5c' : C.sack);
  placed(g, 0.3, QUAY, -0.06, 0.5, part => handCart(part, 0, 0));
  flagpole(g, 1.32, QUAY, -0.28, 0.95);
}
