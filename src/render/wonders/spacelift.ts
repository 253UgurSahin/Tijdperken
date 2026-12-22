// De ruimtelift: een ranke toren met een kabel tot in de ruimte, cabines onderweg en een draaiend station bovenaan.
import * as T3 from 'three';
import { TAU } from '../../config';
import { turned } from '../goods';
import { beam, beams, railing, type Spot } from '../ironworks';
import { joined } from '../joined';
import {
  C,
  GB,
  VIOLETM,
  WIN,
  bx,
  cy,
  detail,
  flagpole,
  gCyl,
  gTorus,
  mat,
  mergeStatic,
  mk,
  paint,
  painted,
} from '../kit';
import { PANEL, lampDot, planter, roundGlass } from '../modernparts';

const CABLE = painted('#3d4045', C.dmetal);
const GROUND = 0.12,
  HALL = 0.34,
  /** De hoogte waar de toren ophoudt en de kabel begint, en waar het station hangt. */
  TOWER_TOP = 1.75,
  STATION = 4.5;

/** De straal van de toren op hoogte t (0 = op het dak van de hal, 1 = de top): onderaan breed, dan snel slank. */
const towerRadius = (t: number) => 0.06 + 0.5 * (1 - t) ** 2.4;

/** De toren: twaalf gebogen ribben die naar elkaar toe lopen, met ringen ertussen en een liftschacht in het midden. */
function tower(g: T3.Object3D): void {
  const RIBS = detail ? 12 : 6,
    STEPS = detail ? 9 : 4,
    foot = GROUND + HALL + 0.04,
    high = TOWER_TOP - foot;
  const ribs = joined('liftribben' + RIBS, j => {
    const at = (k: number, t: number): Spot => {
      const a = ((k + 0.5) / RIBS) * TAU,
        r = towerRadius(t);
      return [Math.cos(a) * r, foot + t * high, Math.sin(a) * r];
    };
    for (let k = 0; k < RIBS; k++) {
      for (let s = 0; s < STEPS; s++)
        beam(j, at(k, s / STEPS), at(k, (s + 1) / STEPS), 0.026 - (s / STEPS) * 0.01);
      for (const t of detail ? [0.12, 0.3, 0.52, 0.78] : [0.3]) beam(j, at(k, t), at(k + 1, t), 0.014);
    }
  });
  mk(ribs, mat(PANEL.white), g, 0, 0, 0, 1, 1, 1);
  cy(g, 0.055, high + 0.02, PANEL.dark, 0, foot, 0, detail ? 12 : 6);
  // De kop: een bordes met een hek, waar de cabines vertrekken
  cy(g, 0.17, 0.035, PANEL.white, 0, TOWER_TOP - 0.04, 0, detail ? 20 : 8, 0.2);
  cy(g, 0.1, 0.1, PANEL.dark, 0, TOWER_TOP, 0, detail ? 14 : 6, 0.05);
  if (!detail) return;
  const rim = Array.from({ length: 13 }, (_, k): [number, number] => [
    Math.cos((k / 12) * TAU) * 0.185,
    Math.sin((k / 12) * TAU) * 0.185,
  ]);
  railing(g, 'liftbordes', rim, TOWER_TOP - 0.005, 0.06, PANEL.grey);
}

/** Een cabine: een ronde capsule met ramen, koelribben en wielen die zich aan de kabel vastklemmen. */
function climber(g: T3.Object3D, y: number, s: number): void {
  const N = detail ? 18 : 8;
  const shell = turned(
    'liftcabine',
    [
      [0.03, 0],
      [0.09, 0.02],
      [0.125, 0.07],
      [0.13, 0.12],
      [0.13, 0.2],
      [0.115, 0.26],
      [0.07, 0.31],
      [0.03, 0.33],
    ],
    N,
  );
  mk(shell, mat(PANEL.white), g, 0, y, 0, s, s, s);
  mk(gCyl(1, 1, N), WIN, g, 0, y + 0.13 * s, 0, 0.132 * s, 0.045 * s, 0.132 * s).castShadow = false;
  for (const h of [-0.05, 0.33]) cy(g, 0.045 * s, 0.05 * s, PANEL.dark, 0, y + h * s, 0, 8);
  cy(g, 0.134 * s, 0.018 * s, paint.team, 0, y + 0.09 * s, 0, N);
  if (!detail) return;
  const fins = joined('liftvinnen', j => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      j.add(GB, Math.cos(a) * 0.14, 0.02, Math.sin(a) * 0.14, 0.05, 0.05, 0.012, -a);
      j.add(GB, Math.cos(a) * 0.12, 0.25, Math.sin(a) * 0.12, 0.05, 0.05, 0.012, -a);
    }
  });
  mk(fins, mat(PANEL.dark), g, 0, y, 0, s, s, s);
}

/** Het station aan het eind van de kabel: een ring met verlichte ramen, spaken en zonnepanelen. Het draait langzaam. */
function skyStation(g: T3.Object3D): void {
  const top = new T3.Group();
  top.position.set(0, STATION, 0);
  top.userData.spin = 0.3;
  const R = 0.52,
    N = detail ? 44 : 18;
  mk(gTorus(R, 0.055, detail ? 10 : 6, N), mat(PANEL.white), top, 0, 0, 0, 1, 1, 1).rotation.x = Math.PI / 2;
  const hub = turned(
    'lifthub',
    [
      [0.04, -0.22],
      [0.09, -0.2],
      [0.11, -0.12],
      [0.16, -0.07],
      [0.16, 0.07],
      [0.12, 0.12],
      [0.12, 0.24],
      [0.06, 0.3],
      [0, 0.32],
    ],
    detail ? 16 : 8,
  );
  mk(hub, mat(PANEL.white), top, 0, 0, 0, 1, 1, 1);
  cy(top, 0.163, 0.025, PANEL.dark, 0, -0.012, 0, detail ? 16 : 8);
  const arms = joined('liftarmen' + (detail ? 1 : 0), j => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU,
        at = (r: number, h: number): Spot => [Math.cos(a) * r, h, Math.sin(a) * r];
      beam(j, at(0.12, 0), at(R, 0), 0.032, gCyl(1, 1, 6));
      if (!detail) continue;
      beam(j, at(0.12, 0.2), at(R - 0.02, 0.03), 0.009);
      beam(j, at(0.1, -0.17), at(R - 0.02, -0.03), 0.009);
      // Een donkere naad en een koppelpoort per deel van de ring
      j.add(GB, Math.cos(a) * R, -0.057, Math.sin(a) * R, 0.116, 0.114, 0.012, -a);
      const b = a + TAU / 12;
      j.add(gCyl(1, 1, 8), Math.cos(b) * R, 0.045, Math.sin(b) * R, 0.026, 0.035, 0.026);
    }
  });
  mk(arms, mat(PANEL.grey), top, 0, 0, 0, 1, 1, 1);
  // Zonnepanelen op twee masten, boven de ring
  for (const e of [-1, 1]) {
    bx(top, 0.02, 0.02, 0.62, PANEL.grey, 0, 0.21, e * 0.42);
    for (const u of [-0.14, 0.14]) bx(top, 0.24, 0.008, 0.42, C.solar, u, 0.216, e * 0.5);
  }
  mergeStatic(top);
  const panes = joined('liftramen' + (detail ? 1 : 0), j => {
    const count = detail ? 24 : 12;
    for (let k = 0; k < count; k++) {
      const a = ((k + 0.5) / count) * TAU;
      j.add(GB, Math.cos(a) * (R + 0.049), -0.013, Math.sin(a) * (R + 0.049), 0.014, 0.024, 0.05, -a);
    }
  });
  mk(panes, WIN, top, 0, 0, 0, 1, 1, 1).castShadow = false;
  g.add(top);
}

/** De kabel: drie donkere strengen om een lichtgevende kern, met hier en daar een klem. */
function cable(g: T3.Object3D): void {
  const long = STATION - TOWER_TOP;
  mk(gCyl(1, 1, 6), VIOLETM, g, 0, TOWER_TOP, 0, 0.009, long, 0.009).castShadow = false;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU;
    cy(g, 0.007, long, CABLE, Math.cos(a) * 0.022, TOWER_TOP, Math.sin(a) * 0.022, 5);
  }
  for (let y = TOWER_TOP + 0.35; y < STATION - 0.3; y += 0.45) cy(g, 0.034, 0.03, CABLE, 0, y, 0, 8);
}

/** Een kleine zeecontainer met een donker frame en deuren aan de rechterkant. */
function freight(g: T3.Object3D, x: number, y: number, z: number, c: string): void {
  bx(g, 0.36, 0.14, 0.15, painted(c, C.corrugated), x, y + 0.004, z);
  for (const e of [-1, 1]) bx(g, 0.014, 0.148, 0.156, PANEL.dark, x + e * 0.176, y, z);
  if (detail) bx(g, 0.006, 0.12, 0.13, painted(c, PANEL.white), x + 0.184, y + 0.014, z);
}

export function spacelift(g: T3.Group): void {
  // Het anker: een zeshoekig plein van beton met een lagere rand en lampjes op de hoeken
  cy(g, 1.47, 0.06, C.concrete, 0, 0, 0, 6);
  cy(g, 1.28, GROUND, C.paving, 0, 0, 0, 6);
  cy(g, 1.31, GROUND - 0.03, PANEL.grey, 0, 0, 0, 6);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU,
      [x, z] = [Math.sin(a) * 1.37, Math.cos(a) * 1.37];
    cy(g, 0.03, 0.16, PANEL.dark, x, 0.05, z, 8);
    lampDot(g, WIN, x, 0.22, z, 0.026);
  }
  // De hal onderaan: een ronde zaal van glas met een overstekend dak
  roundGlass(g, 0, GROUND, 0, 0.6, HALL, PANEL.white);
  cy(g, 0.68, 0.04, PANEL.white, 0, GROUND + HALL, 0, detail ? 32 : 12);
  cy(g, 0.6, 0.02, PANEL.grey, 0, GROUND + HALL + 0.035, 0, detail ? 32 : 12);
  for (const a of [Math.PI / 2, 0]) {
    // Een ingang met een luifel, aan de voorkant en rechts
    const [x, z, ry] = [Math.cos(a) * 0.66, Math.sin(a) * 0.66, Math.PI / 2 - a];
    bx(g, 0.3, 0.24, 0.16, PANEL.dark, x, GROUND, z, ry);
    bx(g, 0.36, 0.025, 0.24, PANEL.white, x, GROUND + 0.24, z, ry);
    mk(GB, WIN, g, Math.cos(a) * 0.745, GROUND, Math.sin(a) * 0.745, 0.22, 0.2, 0.01, ry).castShadow = false;
  }
  tower(g);
  cable(g);
  climber(g, 2.15, 1);
  climber(g, 3.35, 0.9);
  skyStation(g);

  // Drie spankabels met een zwaar blok beton als anker
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.55,
      [c, s] = [Math.cos(a), Math.sin(a)];
    bx(g, 0.26, 0.16, 0.18, C.concrete, c * 1.1, GROUND - 0.02, s * 1.1, -a);
    bx(g, 0.1, 0.05, 0.08, PANEL.dark, c * 1.08, GROUND + 0.14, s * 1.08, -a);
    const stay = joined('spankabel' + k, j => {
      for (const e of [-0.02, 0.02])
        beam(
          j,
          [c * 1.08 - s * e, GROUND + 0.17, s * 1.08 + c * e],
          [c * 0.1, TOWER_TOP - 0.16, s * 0.1],
          0.009,
        );
    });
    mk(stay, mat(CABLE), g, 0, 0, 0, 1, 1, 1);
  }

  // De vracht: containers met een portaalkraan eroverheen
  const [bx0, bz0] = [0.72, 0.92];
  freight(g, bx0, GROUND, bz0 - 0.09, '#8a4438');
  freight(g, bx0, GROUND, bz0 + 0.09, '#4a6480');
  freight(g, bx0, GROUND + 0.15, bz0 - 0.09, paint.team);
  const legs: [Spot, Spot][] = [];
  for (const u of [-0.26, 0.26]) {
    for (const w of [-0.24, 0.24])
      legs.push([
        [u, 0, w],
        [u, 0.52, w * 0.8],
      ]);
    legs.push([
      [u, 0.52, -0.26],
      [u, 0.52, 0.26],
    ]);
    legs.push([
      [u, 0.2, -0.22],
      [u, 0.2, 0.22],
    ]);
  }
  legs.push([
    [-0.28, 0.54, 0],
    [0.28, 0.54, 0],
  ]);
  beams(g, 'portaalkraan', legs, 0.026, PANEL.yellow, bx0, GROUND, bz0);
  bx(g, 0.09, 0.06, 0.08, PANEL.dark, bx0 + 0.05, GROUND + 0.47, bz0);
  bx(g, 0.006, 0.17, 0.006, C.dark, bx0 + 0.05, GROUND + 0.31, bz0 - 0.03);
  freight(g, -0.95, GROUND, 0.5, '#9c7a3c');
  freight(g, -0.76, GROUND, 0.72, '#5d6f5a');
  // Groen, en een vlag
  planter(g, -0.42, 1.02, 0.34, 0.14, GROUND);
  planter(g, 1.02, -0.36, 0.14, 0.34, GROUND);
  planter(g, -0.98, -0.42, 0.14, 0.34, GROUND);
  flagpole(g, 0.14, GROUND, 1.12, 0.95);
}
