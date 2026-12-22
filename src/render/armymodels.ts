// De 3D-modellen van kazernes, torens en geschut.
import * as T3 from 'three';
import { TAU } from '../config';
import { hash2 } from '../util/random';
import {
  archeryTarget,
  cannonballs,
  container,
  crenelAt,
  fieldCannon,
  ladder,
  sandbags,
  shield,
  slit,
  solarPanel,
  stakes,
  steps,
  strawDummy,
  styleOf,
  timberFrame,
  weaponRack,
  windowGrid,
} from './furniture';
import { around, barrel, crate, drum, logs, planks, railFence, rock, stoneRing, turned } from './goods';
import { bush } from './greens';
import { beam, beams, lattice, type Spot } from './ironworks';
import { joined } from './joined';
import {
  banner,
  BEACONM,
  bx,
  C,
  chim,
  cn,
  cy,
  CYANM,
  detail,
  door,
  flagpole,
  GB,
  gCyl,
  gr,
  mat,
  mergeStatic,
  mk,
  paint,
  pr,
  sp,
  VCMAT,
  VIOLETM,
  windowAt,
} from './kit';
import {
  airUnit,
  antenna,
  archRoof,
  dish,
  glassFacade,
  lampDot,
  PANEL,
  panelHall,
  roundGlass,
} from './modernparts';
import type { ModelFn } from './modeltypes';
import { soldierStatue } from './figures/statue';

/**
 * Een draaibaar stuk geschut bovenop een toren (zie render/turrets.ts): alles wat je erin zet, draait mee naar
 * de vijand. `forward` zegt waar de loop in het model naartoe wijst: 1 = naar voren (+z), -1 = naar achteren.
 * Na het vullen: turretDone, dan worden de blokjes samengevoegd (minder om te tekenen).
 */
function turret(g: T3.Object3D, forward: 1 | -1): T3.Group {
  const t = new T3.Group();
  t.userData.turret = forward;
  g.add(t);
  return t;
}
const turretDone = (t: T3.Group) => mergeStatic(t);

/** Bouwt het model van één soort gebouw in groep g; `a` is het tijdperk van de speler. */
export const ARMY_MODELS: Record<string, ModelFn> = {
  barracks(g, a) {
    const style = styleOf(a);
    if (style === 3) bx(g, 1.92, 0.03, 1.92, C.concrete);
    if (style === 0) {
      // Een langhuis van hout met een oefenplaats achter een palissade
      bx(g, 1.3, 0.1, 0.78, C.stoned, -0.24, 0, -0.46);
      bx(g, 1.24, 0.46, 0.72, C.wood, -0.24, 0.08, -0.46);
      timberFrame(g, 1.24, 0.44, 0.72, -0.24, 0.1, -0.46, 5);
      gr(g, 1.4, 0.58, 0.96, C.shingle, -0.24, 0.54, -0.46);
      bx(g, 0.26, 0.4, 0.03, C.timber, -0.24, 0.03, -0.094);
      for (const e of [-0.155, 0.155]) bx(g, 0.04, 0.44, 0.05, C.wood, -0.24 + e, 0.03, -0.09);
      bx(g, 0.37, 0.04, 0.06, C.wood, -0.24, 0.46, -0.09);
      shield(g, -0.24, 0.66, -0.0, 0.1);
      banner(g, -0.68, 0.52, -0.06);
      banner(g, 0.2, 0.52, -0.06);
      windowAt(g, 0.382, 0.36, -0.46, 0.13, 0.12, Math.PI / 2, false, C.wood);
      const ring: [number, number][] = [];
      for (let k = 0; k < 14; k++) ring.push([0.92, -0.9 + k * 0.137]);
      for (let k = 0; k < 14; k++) if (k < 5 || k > 7) ring.push([-0.9 + k * 0.137, 0.92]);
      stakes(g, 'kazernehek', ring, 0.36, 0.075);
      weaponRack(g, 0.62, -0.3, 0.2);
      strawDummy(g, 0.3, 0.42, 0.3);
      archeryTarget(g, 0.66, 0.42, -0.4);
      logs(g, -0.86, 0.5, 0.36, 2, 0.045, 0.2);
      if (detail) barrel(g, -0.82, 0, 0.18, 0.22);
      flagpole(g, 0.72, 0, -0.76, 1.3);
    } else if (style === 1) {
      // Een stenen kazerne met pannendak en een vierkante toren met kantelen
      bx(g, 1.2, 0.68, 0.76, C.stone, -0.28, 0, -0.46);
      gr(g, 1.32, 0.5, 0.96, C.tile, -0.28, 0.68, -0.46);
      bx(g, 0.5, 1.18, 0.5, C.stone, 0.56, 0, -0.5);
      bx(g, 0.56, 0.06, 0.56, C.ashlar, 0.56, 1.14, -0.5);
      crenelAt(g, 0.56, 0.56, 0.56, 1.2, -0.5, C.stone, 3);
      for (const y of [0.45, 0.85]) slit(g, 0.56, y, -0.249);
      slit(g, 0.811, 0.7, -0.5, Math.PI / 2);
      door(g, 0, -0.16, 0.26, 0.42, C.woodd, -0.28);
      for (const x of [-0.68, 0.12]) {
        windowAt(g, x, 0.3, -0.079, 0.12, 0.18, 0, true);
        banner(g, x + 0.2, 0.62, -0.05);
      }
      weaponRack(g, 0.5, 0.12, 0.1);
      strawDummy(g, 0.12, 0.5, 0.3);
      archeryTarget(g, 0.62, 0.62, -0.4);
      railFence(
        g,
        'kazernehek2',
        around(0.92, 0.46, (x, z) => z < -0.5 || (Math.abs(x) < 0.3 && z > 0.8)),
        0.26,
      );
      barrel(g, -0.8, 0, 0.12, 0.22);
      flagpole(g, 0.56, 1.2, -0.5, 0.7);
    } else if (style === 2) {
      // Een bakstenen kazerne van twee lagen met een schilddak, zandzakken en een appèlplaats
      bx(g, 1.62, 0.98, 0.72, C.brick, 0, 0, -0.5);
      bx(g, 1.66, 0.045, 0.76, C.ashlar, 0, 0.5, -0.5);
      bx(g, 1.68, 0.05, 0.78, C.ashlar, 0, 0.96, -0.5);
      pr(g, 1.78, 0.42, 0.88, C.slate, 0, 1.01, -0.5);
      for (const y of [0.16, 0.62])
        for (const x of [-0.62, -0.38, 0.38, 0.62]) windowAt(g, x, y, -0.139, 0.12, 0.24);
      windowAt(g, 0, 0.62, -0.139, 0.16, 0.24);
      for (const y of [0.16, 0.62])
        for (const z of [-0.66, -0.36]) windowAt(g, 0.811, y, z, 0.12, 0.24, Math.PI / 2);
      door(g, 0, -0.28, 0.26, 0.42, '#46524a');
      banner(g, -0.2, 0.98, -0.11);
      banner(g, 0.2, 0.98, -0.11);
      chim(g, -0.5, 1.22, -0.5, 0.3, C.brick);
      sandbags(g, 'kazerne', [
        [-0.5, 0.78],
        [-0.1, 0.84],
        [0.3, 0.78],
      ]);
      crate(g, 0.72, 0.03, 0.2, 0.2, 0.1);
      crate(g, 0.74, 0.03, 0.44, 0.16, 0.3);
      weaponRack(g, -0.66, 0.1, 0.1);
      flagpole(g, 0.72, 0, 0.74, 1.5);
    } else {
      // Een licht gepantserd blok met een garagedeur, zonnepanelen en een mast
      bx(g, 1.7, 0.08, 1.2, C.concrete, 0, 0, -0.28);
      bx(g, 1.56, 0.72, 0.96, C.metal, 0, 0.08, -0.36);
      for (const x of [-0.78, -0.26, 0.26, 0.78]) bx(g, 0.05, 0.78, 1.02, C.dmetal, x, 0.06, -0.36);
      bx(g, 1.66, 0.06, 1.06, C.dmetal, 0, 0.8, -0.36);
      bx(g, 0.42, 0.46, 0.03, C.corrugated, 0, 0.08, 0.125);
      for (const x of [-0.52, 0.52]) windowAt(g, x, 0.42, 0.122, 0.3, 0.12);
      windowAt(g, 0.782, 0.42, -0.36, 0.3, 0.12, Math.PI / 2);
      bx(g, 1.58, 0.03, 0.98, paint.team, 0, 0.66, -0.36);
      for (const x of [-0.5, 0.05]) solarPanel(g, x, 0.86, -0.36, 0.44, 0.6);
      cy(g, 0.014, 0.6, C.metal, 0.62, 0.86, -0.6, 5);
      cy(g, 0.13, 0.03, C.metal, 0.62, 1.2, -0.56, 12).rotation.x = 0.9;
      crate(g, 0.7, 0.03, 0.62, 0.2, 0.1);
      sandbags(g, 'kazerne2', [
        [-0.6, 0.74],
        [-0.1, 0.8],
      ]);
      flagpole(g, -0.8, 0, 0.8, 1.4);
    }
  },
  watchtower(g) {
    // Vier licht schuine palen met schoren, een uitkijk met borstwering en een dakje
    const TOP = 1.1;
    const frame = joined('wachttoren' + (detail ? 1 : 0), j => {
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          j.add(gCyl(0.8, 1, 7), x * 0.33, 0, z * 0.33, 0.042, TOP + 0.02, 0.042, 0, -z * 0.075, x * 0.075);
          j.add(gCyl(1, 1, 6), x * 0.31, TOP, z * 0.31, 0.026, 0.46, 0.026);
        }
      // Liggers en kruisen tussen de palen
      for (let side = 0; side < 4; side++) {
        const turn = (side * Math.PI) / 2,
          cs = Math.cos(turn),
          sn = Math.sin(turn);
        const put = (u: number, v: number, out: number, long: number, lean: number, thick: number) =>
          j.add(gCyl(1, 1, 5), cs * u + sn * out, v, -sn * u + cs * out, thick, long, thick, turn, 0, lean);
        put(0.32, 0.5, 0.31, 0.64, Math.PI / 2, 0.022);
        if (!detail) continue;
        put(-0.31, 0.06, 0.325, 0.74, -0.93, 0.017);
        put(0.31, 0.06, 0.325, 0.74, 0.93, 0.017);
        put(-0.29, 0.54, 0.295, 0.74, -0.8, 0.017);
        put(0.29, 0.54, 0.295, 0.74, 0.8, 0.017);
      }
    });
    mk(frame, mat(C.log), g, 0, 0, 0, 1, 1, 1);
    bx(g, 0.78, 0.045, 0.78, C.wood, 0, TOP, 0);
    // Borstwering van staande planken, elk net iets anders hoog
    const rail = joined('borstwering' + (detail ? 1 : 0), j => {
      for (let side = 0; side < 4; side++) {
        const turn = (side * Math.PI) / 2;
        for (let k = 0; k < 8; k++) {
          const u = -0.33 + k * 0.094,
            tall = detail ? 0.17 + hash2(k, side, 81) * 0.035 : 0.18;
          j.add(
            GB,
            Math.cos(turn) * u + Math.sin(turn) * 0.36,
            0,
            -Math.sin(turn) * u + Math.cos(turn) * 0.36,
            0.086,
            tall,
            0.022,
            turn,
          );
        }
      }
    });
    mk(rail, mat(C.wood), g, 0, TOP + 0.03, 0, 1, 1, 1);
    pr(g, 0.88, 0.42, 0.88, C.shingle, 0, TOP + 0.45, 0);
    ladder(g, 0.05, 0, 0.42, 1.14, 0, 0.06);
    if (detail) {
      stoneRing(g, 'wachttorenvoet', 0.44, 12, 0.07);
      barrel(g, -0.02, 0, -0.05, 0.2);
      shield(g, 0.375, TOP + 0.13, 0, 0.085, Math.PI / 2);
    }
    banner(g, -0.2, TOP - 0.02, 0.41);
    flagpole(g, 0, TOP + 0.84, 0, 0.42);
  },
  bronzetower(g) {
    // Een ronde stenen toren met een houten omloop, een kegeldak en banden van brons
    const body = turned(
      'bronzen-toren',
      [
        [0.42, 0],
        [0.4, 0.1],
        [0.35, 0.16],
        [0.31, 0.7],
        [0.3, 1.12],
        [0, 1.12],
      ],
      16,
    );
    mk(body, mat(C.stone), g, 0, 0, 0, 1, 1, 1);
    for (const y of [0.46, 0.8]) cy(g, 0.328 - y * 0.012, 0.035, C.bronze, 0, y, 0, 16);
    // De omloop: een houten vloer op schoren met een hek van planken
    cy(g, 0.42, 0.04, C.wood, 0, 1.06, 0, 16);
    const gallery = joined('omloop' + (detail ? 1 : 0), j => {
      for (let k = 0; k < 20; k++) {
        const t = (k / 20) * TAU;
        j.add(
          GB,
          Math.sin(t) * 0.405,
          1.09,
          Math.cos(t) * 0.405,
          0.12,
          0.15 + hash2(k, 1, 82) * 0.03,
          0.02,
          t,
        );
      }
      for (let k = 0; k < 8; k++) {
        const t = ((k + 0.5) / 8) * TAU;
        if (detail) j.add(GB, Math.sin(t) * 0.31, 0.9, Math.cos(t) * 0.31, 0.03, 0.2, 0.03, t, 0.5);
        j.add(GB, Math.sin(t) * 0.36, 1.09, Math.cos(t) * 0.36, 0.03, 0.34, 0.03, t);
      }
    });
    mk(gallery, mat(C.woodd), g, 0, 0, 0, 1, 1, 1);
    cy(g, 0.26, 0.3, C.stone, 0, 1.1, 0, 14);
    cn(g, 0.48, 0.52, C.shingle, 0, 1.4, 0, 16);
    cn(g, 0.06, 0.14, C.bronze, 0, 1.88, 0, 10);
    slit(g, 0, 0.62, 0.313);
    slit(g, 0.313, 0.5, 0, Math.PI / 2);
    bx(g, 0.2, 0.38, 0.04, C.timber, 0, 0.0, 0.37);
    for (const e of [-0.12, 0.12]) bx(g, 0.045, 0.4, 0.07, C.ashlar, e, 0, 0.365);
    bx(g, 0.29, 0.05, 0.075, C.ashlar, 0, 0.39, 0.365);
    shield(g, 0.0, 0.94, 0.42, 0.09, 0, 0.15);
    flagpole(g, 0, 1.9, 0, 0.36);
  },
  hillfort(g) {
    // Stenen uitkijkpost op een begroeide aarden wal met een houten ring
    const mound = turned(
      'wal',
      [
        [0.5, 0],
        [0.46, 0.12],
        [0.4, 0.23],
        [0.3, 0.27],
        [0, 0.28],
      ],
      16,
    );
    mk(mound, mat(C.grass), g, 0, 0, 0, 1, 1, 1);
    const ring: [number, number][] = [];
    for (let k = 0; k < 26; k++) {
      const t = (k / 26) * TAU;
      if (Math.sin(t) < 0.88) ring.push([Math.cos(t) * 0.38, Math.sin(t) * 0.38]);
    }
    stakes(g, 'walpalen', ring, 0.26, 0.07, 0.2);
    bx(g, 0.36, 0.78, 0.36, C.stone, 0, 0.24, -0.03);
    bx(g, 0.39, 0.04, 0.39, C.ashlar, 0, 0.66, -0.03);
    bx(g, 0.46, 0.06, 0.46, C.stoned, 0, 1.0, -0.03);
    crenelAt(g, 0.46, 0.46, 0, 1.06, -0.03, C.stone, 3);
    slit(g, 0, 0.78, 0.151);
    slit(g, 0.181, 0.8, -0.03, Math.PI / 2);
    bx(g, 0.16, 0.32, 0.03, C.timber, 0, 0.26, 0.152);
    for (const e of [-0.1, 0.1]) bx(g, 0.035, 0.34, 0.05, C.ashlar, e, 0.26, 0.155);
    steps(g, 0.18, 0.26, 0, 0.24, C.stoned, 4);
    if (detail) {
      bush(g, 0.07, -0.42, 0.1, 0.2, C.leafdark);
      rock(g, 0.44, 0.03, 0.2, 0.07);
    }
    flagpole(g, 0.12, 1.06, -0.13, 0.5);
  },
  castletower(g) {
    // Een kasteeltoren met een uitkragende weergang op stenen consoles
    bx(g, 0.92, 0.14, 0.92, C.stoned);
    bx(g, 0.78, 1.42, 0.78, C.stone, 0, 0.08, 0);
    for (const y of [0.72, 1.18]) bx(g, 0.81, 0.03, 0.81, C.ashlar, 0, y, 0);
    const corbels = joined('kasteelconsoles', j => {
      for (let side = 0; side < 4; side++) {
        const turn = (side * Math.PI) / 2;
        for (let k = 0; k < 5; k++) {
          const u = -0.32 + k * 0.16;
          for (const [out, y, h] of [
            [0.405, 1.34, 0.08],
            [0.43, 1.41, 0.09],
          ])
            j.add(
              GB,
              Math.cos(turn) * u + Math.sin(turn) * out,
              y,
              -Math.sin(turn) * u + Math.cos(turn) * out,
              0.06,
              h,
              0.09,
              turn,
            );
        }
      }
    });
    if (detail) mk(corbels, mat(C.ashlar), g, 0, 0, 0, 1, 1, 1);
    bx(g, 0.96, 0.09, 0.96, C.stone, 0, 1.49, 0);
    bx(g, 0.84, 0.02, 0.84, C.wood, 0, 1.575, 0);
    crenelAt(g, 0.96, 0.96, 0, 1.58, 0, C.stone, 4);
    slit(g, 0.2, 0.82, 0.391);
    slit(g, 0.391, 0.42, 0.0, Math.PI / 2);
    slit(g, 0.391, 0.86, 0.0, Math.PI / 2);
    // De deur zit hoog, met een houten trap ervoor
    bx(g, 0.28, 0.38, 0.03, C.ashlar, 0.14, 0.14, 0.385);
    bx(g, 0.19, 0.32, 0.03, C.woodd, 0.14, 0.14, 0.392);
    steps(g, 0.24, 0.14, 0.14, 0.5, C.ashlar, 2);
    banner(g, -0.2, 1.16, 0.405, 0.18, 0.44);
    flagpole(g, 0, 1.6, 0, 0.6);
  },
  siegeworks(g) {
    // Een timmerwerf: een open werkplaats van vakwerk, een blijde in aanbouw en stapels hout en stenen kogels
    bx(g, 0.98, 0.1, 0.72, C.stoned, -0.44, 0, -0.56);
    bx(g, 0.94, 0.5, 0.68, C.plaster, -0.44, 0.08, -0.56);
    timberFrame(g, 0.94, 0.5, 0.68, -0.44, 0.08, -0.56, 5);
    gr(g, 1.1, 0.48, 0.88, C.shingle, -0.44, 0.58, -0.56);
    bx(g, 0.42, 0.4, 0.02, C.dark, -0.34, 0.04, -0.215);
    for (const e of [-0.24, 0.24]) bx(g, 0.05, 0.44, 0.04, C.timber, -0.34 + e, 0.02, -0.205);
    windowAt(g, 0.031, 0.3, -0.56, 0.12, 0.13, Math.PI / 2, false, C.timber);
    banner(g, -0.78, 0.52, -0.2, 0.15, 0.36);
    // De blijde: twee bokken met de as ertussen, de werparm en de bak met stenen als tegengewicht
    const frame = joined('blijde', j => {
      for (const z of [-0.19, 0.19]) {
        beam(j, [-0.42, 0.03, z], [0, 0.92, z], 0.05);
        beam(j, [0.42, 0.03, z], [0, 0.92, z], 0.05);
        beam(j, [-0.5, 0.03, z], [0.5, 0.03, z], 0.06);
        beam(j, [-0.24, 0.42, z], [0.24, 0.42, z], 0.035);
        beam(j, [0, 0.03, z], [0, 0.9, z], 0.035);
      }
      for (const x of [-0.42, 0, 0.42]) beam(j, [x, 0.03, -0.24], [x, 0.03, 0.24], 0.05);
      beam(j, [0, 0.92, -0.24], [0, 0.92, 0.24], 0.045, gCyl(1, 1, 8));
      beam(j, [-0.44, 0.08, 0], [0.16, 1.22, 0], 0.045);
    });
    mk(frame, mat(C.wood), g, 0.4, 0, 0.12, 1, 1, 1);
    bx(g, 0.22, 0.24, 0.2, C.woodd, 0.6, 0.92, 0.12);
    bx(g, 0.18, 0.02, 0.16, C.rubble, 0.6, 1.16, 0.12);
    for (const y of [0.98, 1.1]) bx(g, 0.23, 0.02, 0.21, C.dmetal, 0.6, y, 0.12);
    // Hout, een zaagbok en stenen kogels
    logs(g, -0.62, 0.22, 0.7, 3, 0.055, 0);
    planks(g, -0.58, 0, 0.62, 0.6, 4, 0.08);
    beams(
      g,
      'zaagbok',
      [-0.13, 0.13].flatMap((x): [Spot, Spot][] => [
        [
          [x, 0, -0.08],
          [x, 0.24, 0.05],
        ],
        [
          [x, 0, 0.08],
          [x, 0.24, -0.05],
        ],
      ]),
      0.022,
      C.woodd,
      0.02,
      0,
      0.78,
    );
    const log = cy(g, 0.045, 0.5, C.log, 0.02, 0.2, 0.78, 8);
    log.rotation.z = Math.PI / 2;
    log.position.x = 0.27;
    for (const [x, z] of [
      [0.62, 0.74],
      [0.76, 0.7],
      [0.7, 0.85],
      [0.84, 0.82],
    ])
      sp(g, 0.065, C.stone, x, 0.06, z, 1);
    sp(g, 0.065, C.stone, 0.73, 0.16, 0.78, 1);
    ladder(g, -0.93, 0, -0.18, 0.7, 0, 0.25);
    flagpole(g, -0.86, 0, 0.86, 1.0);
  },
  cannon(g) {
    // Een geschutstelling: een houten vloer achter een wal van zandzakken
    cy(g, 0.47, 0.06, C.gravel, 0, 0, 0, 11);
    cy(g, 0.33, 0.05, C.wood, 0, 0.05, 0, 12);
    const wall = Array.from({ length: 11 }, (_, k): [number, number] => {
      const a = -1.9 + (k / 10) * 3.8;
      return [Math.sin(a) * 0.41, Math.cos(a) * 0.41];
    });
    sandbags(g, 'batterij', wall);
    cannonballs(g, -0.27, 0.06, -0.32);
    barrel(g, 0.2, 0.05, -0.38, 0.17);
    // Het kanon met zijn wielen draait mee naar de vijand
    const t = turret(g, 1);
    fieldCannon(t, 0.1, 0.72);
    turretDone(t);
  },
  bastion(g) {
    // Een vijfhoekig vestingwerk: schuine muren van baksteen, een rand van zandsteen en een aarden borstwering
    const SIDES = 5;
    cy(g, 0.5, 0.36, C.brick, 0, 0, 0, SIDES, 0.44);
    cy(g, 0.46, 0.035, C.ashlar, 0, 0.35, 0, SIDES);
    cy(g, 0.43, 0.02, C.gravel, 0, 0.375, 0, SIDES);
    const ap = 0.4 * Math.cos(Math.PI / SIDES),
      len = 2 * 0.42 * Math.sin(Math.PI / SIDES);
    for (let k = 0; k < SIDES; k++) {
      const turn = ((k + 0.5) / SIDES) * TAU,
        corner = (k / SIDES) * TAU;
      // Elke kant heeft twee stukken wal met een schietopening ertussen
      for (const e of [-1, 1]) {
        const u = e * len * 0.31;
        bx(
          g,
          len * 0.36,
          0.1,
          0.09,
          C.grass,
          Math.sin(turn) * ap + Math.cos(turn) * u,
          0.385,
          Math.cos(turn) * ap - Math.sin(turn) * u,
          turn,
        );
      }
      bx(g, 0.055, 0.35, 0.055, C.ashlar, Math.sin(corner) * 0.465, 0, Math.cos(corner) * 0.465, corner);
    }
    slit(g, Math.sin(TAU / 10) * 0.385, 0.08, Math.cos(TAU / 10) * 0.385, TAU / 10);
    // Kanon op een houten affuit: draait mee naar de vijand
    const t = turret(g, 1);
    fieldCannon(t, 0.395, 0.56);
    turretDone(t);
    cannonballs(g, -0.2, 0.395, -0.18, 0.024);
    flagpole(g, 0.16, 0.39, -0.26, 0.62);
  },
  hangar(g) {
    // Een loods met een boogdak voor drones, met een open deur, een landingsplaats en een kleine verkeerstoren
    bx(g, 1.9, 0.03, 1.9, C.concrete);
    const R = 0.66,
      LONG = 1.16,
      X = -0.26,
      Z = -0.34;
    archRoof(g, X, 0.03, Z, R, LONG, C.corrugated);
    // De achterwand en het donkere binnenste
    const inside = joined('hangarwand', j => {
      const N = 12;
      for (let k = 0; k < N; k++) {
        const a = (k / N) * Math.PI,
          b = ((k + 1) / N) * Math.PI;
        j.triangle([0, 0, 0, Math.cos(a), Math.sin(a), 0, Math.cos(b), Math.sin(b), 0], [0, 0, 1]);
        j.triangle([0, 0, 0, Math.cos(b), Math.sin(b), 0, Math.cos(a), Math.sin(a), 0], [0, 0, -1]);
      }
    });
    mk(inside, mat(C.dark), g, X, 0.03, Z + LONG / 2 - 0.3, R - 0.01, R - 0.01, 1);
    mk(inside, mat(C.corrugated), g, X, 0.03, Z - LONG / 2 + 0.02, R - 0.01, R - 0.01, 1);
    // Schuifdeuren, half open
    for (const e of [-1, 1]) {
      bx(g, 0.2, 0.5, 0.03, PANEL.grey, X + e * 0.5, 0.03, Z + LONG / 2 - 0.03);
      bx(g, 0.14, 0.12, 0.03, PANEL.grey, X + e * 0.42, 0.42, Z + LONG / 2 - 0.02);
    }
    bx(g, 1.2, 0.05, 0.05, PANEL.dark, X, 0.5, Z + LONG / 2);
    // De landingsplaats met een witte cirkel en lampjes
    cy(g, 0.33, 0.012, C.asphalt, 0.5, 0.03, 0.56, 20);
    cy(g, 0.28, 0.004, '#d2cebf', 0.5, 0.042, 0.56, 20);
    cy(g, 0.25, 0.006, C.asphalt, 0.5, 0.042, 0.56, 20);
    for (const [w, d, x] of [
      [0.035, 0.2, -0.065],
      [0.035, 0.2, 0.065],
      [0.13, 0.035, 0],
    ])
      bx(g, w, 0.003, d, '#d2cebf', 0.5 + x, 0.049, 0.56);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      lampDot(g, CYANM, 0.5 + Math.sin(a) * 0.33, 0.055, 0.56 + Math.cos(a) * 0.33, 0.014);
    }
    // Een drone op zijn plek
    const drone = joined('drone', j => {
      j.add(GB, 0, 0.05, 0, 0.1, 0.035, 0.14);
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          beam(j, [0, 0.07, 0], [x * 0.11, 0.075, z * 0.11], 0.012);
          j.add(gCyl(1, 1, 8), x * 0.11, 0.085, z * 0.11, 0.052, 0.005, 0.052);
          j.add(GB, x * 0.05, 0, z * 0.06, 0.008, 0.06, 0.008);
        }
    });
    mk(drone, mat(PANEL.black), g, 0.5, 0.05, 0.56, 1, 1, 1, 0.5);
    // De verkeerstoren
    bx(g, 0.2, 0.62, 0.2, C.concrete, 0.7, 0.03, -0.66);
    glassFacade(g, { x: 0.7, y: 0.65, z: -0.66, w: 0.29, h: 0.14, d: 0.29 }, 1, 0.097, PANEL.white);
    bx(g, 0.34, 0.03, 0.34, PANEL.white, 0.7, 0.79, -0.66);
    antenna(g, 0.7, 0.82, -0.66, 0.4);
    lampDot(g, BEACONM, 0.7, 1.23, -0.66);
    drum(g, 0.72, 0.03, -0.24, PANEL.red, 0.17);
    drum(g, 0.84, 0.03, -0.18, PANEL.blue, 0.17);
    crate(g, -0.76, 0.03, 0.6, 0.18, 0.2, 0.7);
  },
  aa(g) {
    // Luchtafweer: een dubbelloops snelvuurkanon in een ring van zandzakken, met een kleine radar
    cy(g, 0.46, 0.06, C.concrete, 0, 0, 0, 12);
    const wall = Array.from({ length: 10 }, (_, k): [number, number] => {
      const a = 0.5 + (k / 9) * 4.6;
      return [Math.sin(a) * 0.41, Math.cos(a) * 0.41];
    });
    sandbags(g, 'luchtafweer', wall);
    cy(g, 0.2, 0.1, PANEL.dark, 0, 0.05, 0, 14, 0.16);
    // Het geschut draait mee (de lopen wijzen in het model naar achteren)
    const t = turret(g, -1);
    cy(t, 0.17, 0.05, PANEL.olive, 0, 0.15, 0, 14);
    for (const e of [-1, 1]) {
      bx(t, 0.035, 0.24, 0.24, PANEL.olive, e * 0.145, 0.18, 0.02);
      const barrelShape = joined('afweerloop' + (detail ? 1 : 0), j => {
        j.add(gCyl(1, 1, 8), 0, 0, 0, 0.026, 0.3, 0.026);
        j.add(gCyl(1, 1, 8), 0, 0.28, 0, 0.015, 0.36, 0.015);
        j.add(gCyl(1.2, 0.9, 8), 0, 0.6, 0, 0.022, 0.05, 0.022);
      });
      const b = mk(barrelShape, mat(PANEL.black), t, e * 0.06, 0.34, 0.1, 1, 1, 1);
      b.rotation.x = -0.75;
      const shieldPlate = bx(t, 0.13, 0.2, 0.014, PANEL.olive, e * 0.085, 0.28, -0.06);
      shieldPlate.rotation.x = 0.3;
    }
    bx(t, 0.2, 0.14, 0.2, PANEL.olive, 0, 0.24, 0.08);
    bx(t, 0.12, 0.03, 0.1, PANEL.black, 0, 0.22, 0.24); // stoeltje van de schutter
    turretDone(t);
    dish(g, 0.32, 0.05, -0.28, 0.08, 0.7, 0.6);
    crate(g, -0.3, 0.05, 0.22, 0.13, 0.3, 0.6);
  },
  laser(g) {
    // Een koepel met een lens die meedraait naar het doel, op een voet met koelribben
    cy(g, 0.46, 0.06, C.concrete, 0, 0, 0, 16);
    cy(g, 0.36, 0.2, PANEL.white, 0, 0.05, 0, 18, 0.33);
    for (let k = 0; k < (detail ? 12 : 0); k++) {
      const a = (k / 12) * TAU;
      bx(g, 0.03, 0.17, 0.05, PANEL.dark, Math.sin(a) * 0.35, 0.06, Math.cos(a) * 0.35, a);
    }
    cy(g, 0.345, 0.02, PANEL.dark, 0, 0.25, 0, 18);
    const t = turret(g, 1);
    const shell = turned(
      'laserkoepel',
      [
        [1, 0],
        [0.99, 0.16],
        [0.88, 0.45],
        [0.66, 0.7],
        [0.36, 0.87],
        [0, 0.94],
      ],
      detail ? 24 : 10,
    );
    mk(shell, mat(PANEL.white), t, 0, 0.27, 0, 0.32, 0.32, 0.32);
    // De gleuf in de koepel met de loop erin
    bx(t, 0.15, 0.22, 0.2, PANEL.black, 0, 0.3, 0.2);
    const tube = cy(t, 0.052, 0.36, PANEL.grey, 0, 0.42, 0.12, 14, 0.044);
    tube.rotation.x = 1.25;
    const lens = cy(t, 0.036, 0.012, CYANM, 0, 0.532, 0.462, 12);
    lens.rotation.x = 1.25;
    for (const z of [0.22, 0.34]) {
      const collar = cy(t, 0.066, 0.03, PANEL.dark, 0, 0.42 + (z - 0.12) * 0.33, z, 14);
      collar.rotation.x = 1.25;
    }
    turretDone(t);
    bx(g, 0.14, 0.18, 0.12, PANEL.green, -0.36, 0.04, -0.3, 0.7);
  },
  command(g) {
    // Commandocentrum: een schuine bunkervoet, een glazen verkeersring en een dak vol antennes en schotels
    cy(g, 0.97, 0.05, C.concrete, 0, 0, 0, 8);
    cy(g, 0.86, 0.44, C.concrete, -0.06, 0.04, -0.06, 8, 0.7);
    cy(g, 0.72, 0.05, PANEL.dark, -0.06, 0.48, -0.06, 8);
    cy(g, 0.42, 0.8, PANEL.white, -0.06, 0.5, -0.06, 16, 0.34);
    roundGlass(g, -0.06, 1.3, -0.06, 0.5, 0.2, PANEL.dark);
    cy(g, 0.56, 0.05, PANEL.white, -0.06, 1.26, -0.06, 20);
    cy(g, 0.57, 0.05, PANEL.white, -0.06, 1.5, -0.06, 20, 0.52);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + 0.39;
      bx(g, 0.045, 0.78, 0.09, PANEL.grey, -0.06 + Math.sin(a) * 0.4, 0.5, -0.06 + Math.cos(a) * 0.4, a);
    }
    dish(g, -0.02, 1.55, 0.0, 0.26, 0.7, 0.9);
    lattice(g, -0.32, 1.54, -0.3, 0.07, 0.02, 0.86, 5, PANEL.dark, 0.012);
    lampDot(g, BEACONM, -0.32, 2.42, -0.3, 0.02);
    antenna(g, 0.14, 1.54, -0.36, 0.6);
    airUnit(g, -0.38, 1.55, 0.06, 0.13);
    // De ingang met een stalen deur, een lichtstreep en betonblokken
    bx(g, 0.46, 0.34, 0.2, C.concrete, -0.06, 0.04, 0.72);
    bx(g, 0.28, 0.27, 0.02, PANEL.blue, -0.06, 0.04, 0.825);
    bx(g, 0.28, 0.012, 0.024, CYANM, -0.06, 0.325, 0.83);
    for (const x of [-0.42, 0.3, 0.46]) bx(g, 0.12, 0.09, 0.07, C.concrete, x, 0.04, 0.86, 0.1);
    dish(g, 0.72, 0.05, 0.42, 0.16, 0.9, 0.7);
    container(g, 0.62, 0.04, -0.62, 0.42, PANEL.olive);
    flagpole(g, -0.7, 0.05, 0.7, 1.3);
  },
  railgun(g) {
    // Een geschutskoepel met twee lange rails waartussen een paarse gloed loopt
    cy(g, 0.47, 0.1, C.concrete, 0, 0, 0, 16);
    cy(g, 0.36, 0.09, PANEL.black, 0, 0.09, 0, 18, 0.32);
    // De koepel met de rails draait mee naar de vijand
    const t = turret(g, 1);
    cy(t, 0.29, 0.06, PANEL.dark, 0, 0.18, -0.02, 18);
    bx(t, 0.4, 0.2, 0.42, PANEL.grey, 0, 0.23, -0.06);
    bx(t, 0.3, 0.08, 0.34, PANEL.grey, 0, 0.42, -0.08);
    for (const x of [-0.22, 0.22]) {
      bx(t, 0.07, 0.17, 0.3, PANEL.dark, x, 0.24, -0.08);
      bx(t, 0.074, 0.012, 0.24, VIOLETM, x, 0.36, -0.08);
    }
    bx(t, 0.16, 0.12, 0.12, PANEL.dark, 0.08, 0.5, -0.2);
    turretDone(t);
    const r = new T3.Group();
    r.position.set(0, 0.42, 0.02);
    r.rotation.x = -0.26;
    for (const x of [-0.055, 0.055]) {
      bx(r, 0.045, 0.075, 1.0, PANEL.black, x, 0, 0.42);
      bx(r, 0.01, 0.026, 0.94, VIOLETM, x * 0.55, 0.026, 0.42);
    }
    for (const z of detail ? [0.08, 0.24, 0.4, 0.56, 0.72, 0.88] : [0.24, 0.6])
      bx(r, 0.19, 0.12, 0.045, PANEL.grey, 0, -0.022, z);
    mergeStatic(r);
    t.add(r);
  },
  mechbay(g) {
    // Werf voor lopende robots: een hoge hal en een gele stelling waarin een mech in elkaar wordt gezet
    const hall = { x: -0.32, y: 0, z: -0.54, w: 1.24, h: 0.92, d: 0.72 };
    panelHall(g, hall, PANEL.grey, 0.2, 0.3);
    bx(g, 0.76, 0.76, 0.02, PANEL.black, -0.32, 0, -0.176);
    for (const y of [0.56, 0.62, 0.68]) bx(g, 0.76, 0.05, 0.03, PANEL.dark, -0.32, y, -0.172); // roldeur, half open
    for (const e of [-0.4, 0.4]) bx(g, 0.05, 0.8, 0.05, PANEL.yellow, -0.32 + e, 0, -0.165);
    bx(g, 0.86, 0.05, 0.05, PANEL.yellow, -0.32, 0.78, -0.165);
    bx(g, 0.5, 0.014, 0.03, VIOLETM, -0.32, 0.84, -0.17);
    windowGrid(
      g,
      { x: 0.301, z: -0.54, ry: Math.PI / 2 },
      [-0.2, 0.05],
      [0.56],
      0.18,
      0.14,
      false,
      PANEL.dark,
    );
    airUnit(g, -0.66, 0.94, -0.6, 0.18);
    airUnit(g, -0.3, 0.94, -0.6, 0.18);
    // De stelling met een loopbrug
    lattice(g, 0.575, 0, 0.575, 0.325, 0.325, 1.36, 3, PANEL.yellow, 0.03);
    bx(g, 0.18, 0.024, 0.64, PANEL.dark, 0.32, 0.72, 0.575);
    // De mech in de stelling is een stilstaand beeld van het figuur dat je straks kunt bouwen
    const shape = soldierStatue('mech', parseInt(paint.team.slice(1), 16), detail ? 1 : 2);
    shape.userData.merged = true; // (hoort bij dit ene gebouw, zie disposeMerged)
    const m = new T3.Mesh(shape, VCMAT);
    m.castShadow = m.receiveShadow = true;
    m.position.set(0.6, 0.02, 0.58);
    m.rotation.y = 0.6;
    m.scale.setScalar(0.9);
    g.add(m);
    container(g, -0.56, 0, 0.62, 0.46, PANEL.blue);
    crate(g, -0.1, 0, 0.74, 0.18, 0.2);
    drum(g, -0.12, 0, 0.44, PANEL.red, 0.17);
    drum(g, 0.02, 0, 0.42, PANEL.blue, 0.17);
  },
};
