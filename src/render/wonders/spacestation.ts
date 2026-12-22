// De ruimtehaven: een raket op zijn platform, een draaiende schotel, en hoog erboven een ruimtestation dat rondjes draait.
import * as T3 from 'three';
import { TAU } from '../../config';
import { solarPanel } from '../furniture';
import { turned } from '../goods';
import { beam, beams, lattice, pipe, railing, type Spot } from '../ironworks';
import { joined } from '../joined';
import {
  C,
  CYANM,
  GB,
  WIN,
  bx,
  cy,
  detail,
  gCyl,
  gTorus,
  mat,
  mergeStatic,
  mk,
  paint,
  painted,
  sp,
} from '../kit';
import { PANEL, airUnit, antenna, dish, flatRoof, glassFacade, lampDot } from '../modernparts';
import { placed, quad, type OnWall } from './walls';

const BURNT = painted('#57534e', C.concrete),
  NOZZLE = painted('#5c5148', C.dmetal),
  TOWER = painted('#8d4a3b', C.metal);
/** Waar de raket staat, en hoe hoog zijn platform is. */
const PAD = { x: 0.62, y: 0.2, z: 0.5 };

/** De raket: een kern in delen, twee hulpraketten ernaast, vinnen en straalpijpen. De voet staat op y. */
function rocket(g: T3.Object3D, x: number, y: number, z: number): void {
  const N = detail ? 18 : 8,
    WHITE = PANEL.white;
  const body = turned(
      'raket-onder',
      [
        [0.075, 0],
        [0.095, 0.03],
        [0.095, 0.86],
        [0.09, 0.88],
      ],
      N,
    ),
    waist = turned(
      'raket-midden',
      [
        [0.09, 0],
        [0.092, 0.01],
        [0.092, 0.09],
        [0.088, 0.1],
      ],
      N,
    ),
    // De neus met de lading is iets dikker dan de rest
    nose = turned(
      'raket-neus',
      [
        [0.088, 0],
        [0.112, 0.07],
        [0.112, 0.3],
        [0.1, 0.42],
        [0.072, 0.52],
        [0.036, 0.59],
        [0, 0.62],
      ],
      N,
    );
  mk(body, mat(WHITE), g, x, y, z, 1, 1, 1);
  mk(waist, mat(PANEL.black), g, x, y + 0.88, z, 1, 1, 1);
  mk(nose, mat(WHITE), g, x, y + 0.98, z, 1, 1, 1);
  const side = turned(
      'hulpraket',
      [
        [0.045, 0],
        [0.052, 0.02],
        [0.052, 0.72],
        [0.042, 0.8],
        [0.02, 0.86],
        [0, 0.88],
      ],
      N,
    ),
    bell = turned(
      'straalpijp',
      [
        [0.045, 0],
        [0.036, 0.03],
        [0.02, 0.07],
        [0.02, 0.08],
      ],
      detail ? 12 : 6,
    );
  for (const e of [-1, 1]) {
    mk(side, mat(WHITE), g, x + e * 0.155, y + 0.01, z, 1, 1, 1);
    mk(bell, mat(NOZZLE), g, x + e * 0.155, y - 0.06, z, 0.95, 1, 0.95);
    cy(g, 0.054, 0.09, paint.team, x + e * 0.155, y + 0.56, z, N);
    for (const h of [0.12, 0.62]) bx(g, 0.05, 0.02, 0.03, PANEL.dark, x + e * 0.105, y + h, z);
  }
  mk(bell, mat(NOZZLE), g, x, y - 0.08, z, 1.3, 1.2, 1.3);
  if (!detail) return;
  // Zwarte vakken op de kern (zo zie je op film of een raket draait), en vier vinnen onderaan
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + TAU / 8,
      [c, s] = [Math.cos(a), Math.sin(a)];
    bx(g, 0.004, 0.16, 0.062, PANEL.black, x + c * 0.0925, y + 0.62, z + s * 0.0925, -a);
    const fin = joined('raketvin', j => {
      quad(j, [0, 0, 0.004], [0.1, -0.03, 0.004], [0.1, 0.03, 0.004], [0, 0.17, 0.004]);
      quad(j, [0.1, -0.03, -0.004], [0, 0, -0.004], [0, 0.17, -0.004], [0.1, 0.03, -0.004]);
    });
    mk(fin, mat(PANEL.dark), g, x + c * 0.088, y + 0.02, z + s * 0.088, 1, 1, 1, -a);
  }
  // Leidingen langs de kern
  for (const e of [-1, 1]) bx(g, 0.012, 0.8, 0.014, PANEL.grey, x + e * 0.03, y + 0.05, z + 0.094);
}

/** Het platform met de vlamgoot: twee zware betonnen blokken met een diepe, zwartgeblakerde gleuf ertussen. */
function launchPad(g: T3.Object3D): void {
  const { x, y, z } = PAD;
  for (const e of [-1, 1]) {
    bx(g, 0.34, y, 0.94, C.concrete, x + e * 0.36, 0, z);
    bx(g, 0.012, y * 0.94, 0.9, BURNT, x + e * 0.184, 0.005, z);
    // Schuine zijkant, zodat de wagen met de raket omhoog kan rijden
    const slope = joined('platform-helling' + e, j => {
      const at = (u: number, v: number, w: number): OnWall => [e * u, v, w];
      const [a, b] = e > 0 ? [0.47, -0.47] : [-0.47, 0.47];
      quad(j, at(0.2, 0, a), at(0.2, 0, b), at(0, y, b), at(0, y, a));
      for (const w of [0.47, -0.47]) {
        const corners: [OnWall, OnWall, OnWall] = [at(0, 0, w), at(0.2, 0, w), at(0, y, w)];
        const [p, q, r] = e * w > 0 ? corners : [corners[1], corners[0], corners[2]];
        quad(j, p, q, r, r, 0.85);
      }
    });
    mk(slope, mat(C.concrete), g, x + e * 0.53, 0, z, 1, 1, 1);
  }
  // De stalen tafel waar de raket op staat, met geel-zwarte randen
  bx(g, 0.52, 0.035, 0.09, PANEL.dark, x, y, z - 0.15);
  bx(g, 0.52, 0.035, 0.09, PANEL.dark, x, y, z + 0.15);
  for (const e of [-1, 1]) bx(g, 0.05, 0.04, 0.36, PANEL.yellow, x + e * 0.23, y, z);
  // De schuine plaat die het vuur naar voren stuurt, en de zwarte veeg ervoor
  const plate = bx(g, 0.35, 0.02, 0.4, PANEL.dark, x, 0.08, z - 0.12);
  plate.rotation.x = 0.55;
  for (const [dx, dz, r, long] of [
    [0, 0.72, 0.2, 1.5],
    [0.06, 0.62, 0.3, 0.9],
    [-0.08, 0.86, 0.13, 1.2],
  ])
    mk(gCyl(1, 1, 14), mat(BURNT), g, x + dx, 0.03, z + dz * 0.9, r, 0.004, r * long * 0.6).castShadow =
      false;
  if (detail)
    for (const e of [-1, 1])
      railing(
        g,
        'platformhek' + e,
        [
          [x + e * 0.52, z - 0.46],
          [x + e * 0.2, z - 0.46],
        ],
        y,
        0.07,
        PANEL.yellow,
      );
}

/** De toren naast de raket: vakwerk met een lift, armen naar de raket en een bliksemafleider. */
function serviceTower(g: T3.Object3D): void {
  const x = PAD.x - 0.44,
    z = PAD.z,
    HIGH = 1.72;
  lattice(g, x, PAD.y, z, 0.24, 0.2, HIGH, 9, TOWER, 0.02);
  bx(g, 0.09, HIGH, 0.09, PANEL.grey, x, PAD.y, z);
  for (const h of detail ? [0.38, 0.76, 1.14, 1.52] : [0.76, 1.52])
    bx(g, 0.24, 0.016, 0.24, PANEL.dark, x, PAD.y + h, z);
  // Armen met een loopbrug en slangen naar de raket
  for (const [h, long] of [
    [0.5, 0.2],
    [0.96, 0.3],
    [1.3, 0.27],
  ]) {
    bx(g, long, 0.012, 0.06, PANEL.dark, x + 0.1 + long / 2, PAD.y + h, z);
    if (!detail) continue;
    beams(
      g,
      'arm' + long,
      [
        [
          [0, 0.07, 0.03],
          [long, 0.07, 0.03],
        ],
        [
          [0, 0.07, -0.03],
          [long, 0.07, -0.03],
        ],
        [
          [0, 0, 0.03],
          [long / 2, 0.07, 0.03],
        ],
        [
          [long / 2, 0.07, 0.03],
          [long, 0, 0.03],
        ],
        [
          [0, 0, -0.03],
          [long / 2, 0.07, -0.03],
        ],
        [
          [long / 2, 0.07, -0.03],
          [long, 0, -0.03],
        ],
      ] as [Spot, Spot][],
      0.008,
      TOWER,
      x + 0.1,
      PAD.y + h,
      z,
    );
  }
  antenna(g, x, PAD.y + HIGH, z, 0.42);
  lampDot(g, CYANM, x, PAD.y + HIGH + 0.44, z, 0.014);
}

/** De grote schotel, die langzaam rondkijkt (zie sync.ts: spin). */
function bigDish(g: T3.Object3D, x: number, z: number): void {
  cy(g, 0.2, 0.05, C.concrete, x, 0.03, z, 16);
  cy(g, 0.12, 0.26, PANEL.white, x, 0.08, z, 14, 0.09);
  bx(g, 0.06, 0.13, 0.01, PANEL.dark, x, 0.08, z + 0.115);
  const head = new T3.Group();
  head.position.set(x, 0.34, z);
  head.userData.spin = 0.2;
  cy(head, 0.1, 0.04, PANEL.grey, 0, 0, 0, 14);
  for (const e of [-1, 1]) bx(head, 0.035, 0.2, 0.09, PANEL.grey, e * 0.1, 0.03, 0);
  placed(head, 0, 0.2, 0, 0, bowl => {
    const N = detail ? 28 : 12;
    // (de rand loopt van de achterkant over de rand terug naar binnen: zo is de kom van twee kanten te zien)
    const shell = turned(
      'grote-schotel',
      [
        [0.06, -0.05],
        [0.13, -0.004],
        [0.26, 0.05],
        [0.37, 0.128],
        [0.428, 0.186],
        [0.42, 0.194],
        [0.36, 0.146],
        [0.25, 0.074],
        [0.12, 0.026],
        [0, 0.014],
      ],
      N,
    );
    const front = mk(shell, mat(PANEL.white), bowl, 0, 0, 0, 1, 1, 1);
    const struts = joined('schotel-stangen', j => {
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU;
        beam(j, [Math.cos(a) * 0.3, 0.1, Math.sin(a) * 0.3], [0, 0.4, 0], 0.008);
      }
      j.add(gCyl(0.7, 1, 8), 0, 0.37, 0, 0.03, 0.06, 0.03);
    });
    const feed = mk(struts, mat(PANEL.dark), bowl, 0, 0, 0, 1, 1, 1);
    for (const part of [front, feed]) part.rotation.x = 0.7;
  });
  g.add(mergeStatic(head));
}

/** Het gebouw van de vluchtleiding: glas en wit plaatwerk, met schotels en zonnepanelen op het dak. */
function missionControl(g: T3.Object3D, x: number, z: number): void {
  const low = { x, y: 0.03, z, w: 1.3, h: 0.34, d: 0.5 },
    high = { x: x + 0.36, y: 0.37, z: z - 0.02, w: 0.46, h: 0.22, d: 0.38 };
  glassFacade(g, low, 2, 0.108, PANEL.white);
  flatRoof(g, low, 0.04, PANEL.white);
  glassFacade(g, high, 1, 0.115, PANEL.white);
  flatRoof(g, high, 0.035, PANEL.white);
  bx(g, 0.26, 0.025, 0.2, PANEL.white, x - 0.2, 0.24, z + 0.33);
  for (const e of [-1, 1]) bx(g, 0.015, 0.21, 0.015, PANEL.grey, x - 0.2 + e * 0.11, 0.03, z + 0.41);
  mk(GB, WIN, g, x - 0.2, 0.03, z + 0.252, 0.15, 0.18, 0.012).castShadow = false;
  dish(g, x + 0.28, 0.6, z, 0.1, 0.5, 0.8);
  antenna(g, x + 0.52, 0.6, z - 0.1, 0.34);
  for (const u of [-0.5, -0.2]) solarPanel(g, x + u, 0.385, z, 0.26, 0.3, 0.35);
  if (detail) airUnit(g, x + 0.05, 0.385, z - 0.1, 0.1, 0);
}

/** Bolvormige tanks met koude brandstof, op poten en met een leiding naar het platform. */
function fuelTanks(g: T3.Object3D): void {
  for (const [x, z] of [
    [-1.12, -0.3],
    [-1.12, -0.82],
  ]) {
    cy(g, 0.24, 0.02, C.concrete, x, 0.03, z, 16);
    const legs = joined('tankpoten' + (detail ? 1 : 0), j => {
      const N = detail ? 7 : 4;
      for (let k = 0; k < N; k++) {
        const a = (k / N) * TAU;
        beam(
          j,
          [Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18],
          [Math.cos(a) * 0.17, 0.26, Math.sin(a) * 0.17],
          0.014,
        );
      }
      j.add(gCyl(1, 1, 14), 0, 0.235, 0, 0.192, 0.014, 0.192);
    });
    mk(legs, mat(PANEL.grey), g, x, 0.04, z, 1, 1, 1);
    sp(g, 0.185, PANEL.white, x, 0.3, z, detail ? 3 : 1);
    bx(g, 0.05, 0.03, 0.05, PANEL.dark, x, 0.475, z);
  }
  pipe(
    g,
    'brandstofleiding',
    [
      [-1.12, 0.1, -0.56],
      [-0.62, 0.1, -0.56],
      [-0.62, 0.1, 0.3],
      [0.04, 0.1, 0.3],
    ],
    0.022,
    PANEL.grey,
  );
}

/** Een ring van het station, met een donkere naad per deel. */
function ring(g: T3.Object3D, r: number, thick: number): void {
  const N = detail ? 48 : 20;
  mk(gTorus(r, thick, detail ? 10 : 6, N), mat(PANEL.white), g, 0, 0, 0, 1, 1, 1).rotation.x = Math.PI / 2;
  if (!detail) return;
  const seams = joined(`stationnaden${r}`, j => {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      j.add(GB, Math.cos(a) * r, -thick * 1.04, Math.sin(a) * r, thick * 2.1, thick * 2.08, 0.01, -a);
    }
  });
  mk(seams, mat(PANEL.dark), g, 0, 0, 0, 1, 1, 1);
}

/** Het ruimtestation: een ring waarin je gewoon kunt lopen omdat hij draait, met een kern en zonnevleugels. */
function station(g: T3.Object3D, x: number, y: number, z: number): void {
  const st = new T3.Group();
  st.position.set(x, y, z);
  st.userData.spin = 0.25;
  const R = 0.66,
    N = detail ? 16 : 8;
  ring(st, R, 0.062);
  // De kern: een rij ronde kamers boven elkaar, met een koppelpoort aan elke kant
  const core = turned(
    'stationkern',
    [
      [0.03, -0.3],
      [0.05, -0.29],
      [0.05, -0.25],
      [0.1, -0.22],
      [0.1, -0.06],
      [0.15, -0.03],
      [0.15, 0.08],
      [0.1, 0.11],
      [0.1, 0.25],
      [0.05, 0.28],
      [0.05, 0.33],
      [0.03, 0.34],
    ],
    N,
  );
  mk(core, mat(PANEL.white), st, 0, 0, 0, 1, 1, 1);
  for (const h of [-0.15, 0.17]) cy(st, 0.103, 0.02, PANEL.dark, 0, h, 0, N);
  // Vier spaken: een buis met vakwerk ertegenaan
  const spokes = joined('stationspaken' + (detail ? 1 : 0), j => {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU,
        at = (r: number, h: number): Spot => [Math.cos(a) * r, h, Math.sin(a) * r];
      beam(j, at(0.12, 0.02), at(R, 0), 0.05, gCyl(1, 1, 8));
      if (!detail) continue;
      for (const h of [-0.05, 0.07]) beam(j, at(0.14, h * 1.4), at(R - 0.04, h * 0.7), 0.01);
      for (let n = 0; n < 5; n++) beam(j, at(0.17 + n * 0.09, -0.06), at(0.26 + n * 0.09, 0.08), 0.007);
    }
  });
  mk(spokes, mat(PANEL.grey), st, 0, 0, 0, 1, 1, 1);
  // De zonnevleugels aan een lange mast, en witte koelplaten ertussen
  bx(st, 0.025, 0.025, 2.5, PANEL.grey, 0, 0.29, 0);
  for (const e of [-1, 1]) {
    for (const u of [-0.2, 0.2]) {
      bx(st, 0.34, 0.01, 0.62, C.solar, u, 0.297, e * 0.9);
      bx(st, 0.36, 0.006, 0.02, PANEL.white, u, 0.3, e * 0.6);
      bx(st, 0.36, 0.006, 0.02, PANEL.white, u, 0.3, e * 1.21);
    }
    bx(st, 0.16, 0.008, 0.2, PANEL.white, 0, 0.27, e * 0.3);
  }
  mergeStatic(st);
  // Verlichte ramen in de ring
  const panes = joined('stationramen' + (detail ? 1 : 0), j => {
    const count = detail ? 32 : 12;
    for (let k = 0; k < count; k++) {
      if (k % 4 === 0) continue;
      const a = (k / count) * TAU;
      j.add(GB, Math.cos(a) * (R + 0.056), -0.014, Math.sin(a) * (R + 0.056), 0.014, 0.026, 0.05, -a);
    }
  });
  mk(panes, WIN, st, 0, 0, 0, 1, 1, 1).castShadow = false;
  g.add(st);
}

export function spacestation(g: T3.Group): void {
  // Een betonnen vlakte met naden, een gele lijn en een grindbaan waarover de raket naar buiten komt
  bx(g, 2.95, 0.03, 2.95, C.concrete);
  bx(g, 0.5, 0.034, 1.3, C.gravel, PAD.x, 0, -0.62);
  if (detail)
    for (const v of [-0.9, -0.3, 0.3, 0.9]) {
      bx(g, 0.012, 0.032, 2.94, PANEL.dark, v, 0, 0).castShadow = false;
      bx(g, 2.94, 0.032, 0.012, PANEL.dark, 0, 0, v).castShadow = false;
    }
  for (const [x, z, w, d] of [
    [PAD.x, 1.42, 1.5, 0.02],
    [-0.12, 0.72, 0.02, 1.4],
  ])
    bx(g, w, 0.034, d, PANEL.yellow, x, 0, z);
  launchPad(g);
  serviceTower(g);
  rocket(g, PAD.x, PAD.y + 0.035, PAD.z);
  bigDish(g, -0.82, 0.82);
  missionControl(g, 0.72, -1.14);
  fuelTanks(g);

  // De zender die het station hierboven in de gaten houdt, met een dunne straal omhoog
  const [sx, sz] = [-0.45, -0.95];
  cy(g, 0.13, 0.12, PANEL.grey, sx, 0.03, sz, 12, 0.1);
  mk(gCyl(1, 0.4, 12), mat(PANEL.white), g, sx, 0.15, sz, 0.1, 0.05, 0.1);
  mk(gCyl(1, 1, 6), CYANM, g, sx, 0.2, sz, 0.006, 2.2, 0.006).castShadow = false;
  station(g, sx, 2.75, sz);

  // Lichtmasten op de hoeken
  for (const [x, z] of [
    [1.38, 1.36],
    [-0.28, 1.36],
    [1.38, -0.5],
  ]) {
    cy(g, 0.014, 0.8, PANEL.grey, x, 0.03, z, 6);
    bx(g, 0.12, 0.04, 0.05, PANEL.dark, x, 0.82, z, Math.atan2(PAD.x - x, PAD.z - z));
    lampDot(g, WIN, x, 0.81, z, 0.022);
  }
}
