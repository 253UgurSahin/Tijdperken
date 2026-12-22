// De 3D-modellen van kazernes, torens en geschut.
import * as T3 from 'three';
import { TAU } from '../config';
import { hash2 } from '../util/random';
import {
  archeryTarget,
  crenelAt,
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
} from './furniture';
import { around, barrel, crate, logs, railFence, rock, stoneRing, turned } from './goods';
import { bush } from './greens';
import { joined } from './joined';
import {
  banner,
  bx,
  C,
  chim,
  cn,
  crenel,
  cy,
  CYANM,
  detail,
  door,
  flagpole,
  GB,
  gCyl,
  gIco,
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
    if (style >= 2) bx(g, 1.92, 0.03, 1.92, C.gravel);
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
    bx(g, 0.82, 1.55, 0.82, C.stone);
    bx(g, 0.9, 0.1, 0.9, C.stoned, 0, 1.5, 0);
    crenel(g, 0.9, 0.9, 1.6, C.stone, 3);
    for (const y of [0.5, 1.05]) bx(g, 0.06, 0.2, 0.02, '#26231f', 0, y, 0.415);
    bx(g, 0.02, 0.2, 0.06, '#26231f', 0.415, 0.8, 0);
    bx(g, 0.86, 0.06, 0.86, C.stoned, 0, 0.75, 0);
    bx(g, 0.2, 0.32, 0.03, '#3b2a1a', 0.2, 0, 0.415);
    banner(g, -0.22, 1.21, 0.42);
    flagpole(g, 0, 1.72, 0, 0.5);
  },
  siegeworks(g) {
    // Timmerwerf met een half afgebouwde blijde en stapels boomstammen
    bx(g, 1.92, 0.03, 1.92, '#8d7856');
    bx(g, 0.95, 0.55, 0.7, C.wood, -0.45, 0, -0.55);
    gr(g, 1.05, 0.36, 0.85, '#6e4429', -0.45, 0.55, -0.55);
    bx(g, 0.5, 0.4, 0.02, '#3b2a1a', -0.45, 0, -0.195);
    for (const x of [-0.9, 0]) bx(g, 0.05, 0.55, 0.05, C.woodd, x, 0, -0.2);
    // Het geraamte van de blijde: twee A-bokken met een as
    for (const z of [0.0, 0.42]) {
      bx(g, 0.06, 0.95, 0.06, C.wood, 0.15, 0, z).rotation.z = -0.33;
      bx(g, 0.06, 0.95, 0.06, C.wood, 0.77, 0, z).rotation.z = 0.33;
      bx(g, 0.8, 0.06, 0.07, C.woodd, 0.46, 0, z);
      bx(g, 0.5, 0.05, 0.05, C.woodd, 0.46, 0.4, z);
    }
    const ax = cy(g, 0.035, 0.6, C.dmetal, 0.46, 0.88, -0.09, 6);
    ax.rotation.x = Math.PI / 2;
    bx(g, 0.07, 0.06, 0.55, C.woodd, 0.46, 0, 0.21);
    bx(g, 1.15, 0.06, 0.06, C.woodd, 0.25, 0.03, 0.78, 0.1); // werparm ligt nog op de grond
    bx(g, 0.24, 0.22, 0.24, '#6b5a44', 0.78, 0, 0.75);
    // Boomstammen en een zaagbok
    for (const [y, z] of [
      [0.06, 0.25],
      [0.06, 0.4],
      [0.06, 0.55],
      [0.18, 0.32],
      [0.18, 0.47],
    ]) {
      const l = cy(g, 0.065, 0.6, '#7a5a36', -0.45, y, z, 7);
      l.rotation.z = Math.PI / 2;
      l.position.x = -0.15;
    }
    bx(g, 0.4, 0.04, 0.08, C.wood, -0.6, 0.22, 0.8);
    for (const x of [-0.76, -0.44]) bx(g, 0.04, 0.22, 0.12, C.woodd, x, 0, 0.8);
    banner(g, -0.75, 0.51, -0.18);
    flagpole(g, -0.85, 0, 0.85, 0.9);
  },
  cannon(g) {
    cy(g, 0.46, 0.22, '#9a8e74', 0, 0, 0, 10);
    cy(g, 0.34, 0.06, '#6e6656', 0, 0.22, 0, 10);
    // Het kanon met zijn wielen draait mee naar de vijand
    const t = turret(g, 1);
    const c = cy(t, 0.07, 0.7, '#2e3236', 0, 0.38, 0.05, 8);
    c.rotation.x = 1.2;
    c.position.z = -0.1;
    for (const x of [-0.16, 0.16]) {
      const w = cy(t, 0.14, 0.04, C.woodd, x, 0.3, 0, 10);
      w.rotation.z = Math.PI / 2;
    }
    turretDone(t);
  },
  bastion(g) {
    // Laag vijfhoekig vestingwerk met een kanon bovenop
    cy(g, 0.5, 0.36, C.stone, 0, 0, 0, 5, 0.44);
    cy(g, 0.44, 0.04, C.stoned, 0, 0.36, 0, 5);
    const ap = 0.44 * Math.cos(Math.PI / 5),
      len = 2 * 0.44 * Math.sin(Math.PI / 5);
    for (let k = 0; k < 5; k++) {
      const ph = ((k + 0.5) / 5) * TAU;
      bx(g, len * 0.92, 0.12, 0.07, C.stone, Math.sin(ph) * ap, 0.4, Math.cos(ph) * ap, ph);
    }
    for (let k = 0; k < 5; k++) {
      const an = (k / 5) * TAU;
      bx(g, 0.05, 0.36, 0.05, C.stoned, Math.sin(an) * 0.47, 0, Math.cos(an) * 0.47, an);
    }
    // Kanon op een houten affuit: draait mee naar de vijand
    const t = turret(g, 1);
    bx(t, 0.22, 0.08, 0.3, C.woodd, 0, 0.4, 0);
    for (const x of [-0.13, 0.13]) {
      const w = cy(t, 0.08, 0.03, C.woodd, x, 0.48, 0.06, 10);
      w.rotation.z = Math.PI / 2;
      w.position.x = x > 0 ? x + 0.03 : x;
    }
    const c = cy(t, 0.05, 0.45, '#2e3236', 0, 0.52, -0.08, 8, 0.04);
    c.rotation.x = Math.PI / 2 - 0.2;
    turretDone(t);
    for (const [x, z] of [
      [-0.2, -0.22],
      [-0.13, -0.24],
      [-0.17, -0.16],
    ])
      sp(g, 0.035, '#222426', x, 0.44, z);
    flagpole(g, 0.25, 0.4, -0.2, 0.5);
  },
  hangar(g) {
    bx(g, 1.92, 0.05, 1.92, '#7d8287');
    const a = mk(gCyl(0.85, 0.85, 16, Math.PI), mat('#9aa2a8', { m: 0.3 }), g, 0, 0, -0.2, 1, 1.5, 1);
    a.rotation.z = Math.PI / 2;
    a.rotation.y = Math.PI / 2;
    a.position.set(-0.75, 0, -0.2);
    a.scale.set(1, 1.5, 1);
    bx(g, 1.5, 0.02, 0.5, '#e8c84a', 0, 0.05, 0.7);
    bx(g, 1.3, 0.02, 0.4, '#7d8287', 0, 0.06, 0.7);
    cy(g, 0.02, 0.6, C.metal, 0.75, 0.05, -0.75, 5);
    sp(g, 0.08, '#dfe6ea', 0.75, 0.65, -0.75, 0, 0.5);
    for (const x of [-0.7, 0.7]) mk(gIco(0), CYANM, g, x, 0.08, 0.95, 0.04, 0.04, 0.04);
  },
  aa(g) {
    bx(g, 0.84, 0.16, 0.84, C.concrete);
    cy(g, 0.3, 0.2, C.dmetal, 0, 0.16, 0, 10);
    // Het geschut met twee lopen draait mee (de lopen wijzen in het model naar achteren)
    const t = turret(g, -1);
    bx(t, 0.36, 0.24, 0.3, '#5b6644', 0, 0.36, 0);
    for (const x of [-0.08, 0.08]) {
      const b = cy(t, 0.035, 0.6, C.dmetal, x, 0.5, 0, 6);
      b.rotation.x = -0.7;
      b.position.z = -0.05;
    }
    turretDone(t);
  },
  laser(g) {
    cy(g, 0.42, 0.25, C.concrete, 0, 0, 0, 12);
    sp(g, 0.36, '#dfe6ea', 0, 0.25, 0, 1, 0.7);
    cy(g, 0.06, 0.45, C.metal, 0, 0.45, 0, 8);
    mk(gIco(0), CYANM, g, 0, 0.92, 0, 0.09, 0.09, 0.09);
    mk(gCyl(0.43, 0.43, 12), CYANM, g, 0, 0.2, 0, 1, 0.03, 1);
    for (let k = 0; k < 3; k++) {
      const an = (k / 3) * TAU;
      bx(g, 0.04, 0.3, 0.04, C.metal, Math.cos(an) * 0.12, 0.6, Math.sin(an) * 0.12);
    }
  },
  command(g) {
    bx(g, 1.95, 0.12, 1.95, C.concrete);
    cy(g, 0.85, 0.6, C.white, 0, 0.12, 0, 8, 0.75);
    cy(g, 0.45, 1.6, '#dfe6ea', 0, 0.72, 0, 8, 0.3);
    mk(gCyl(0.5, 0.5, 16), CYANM, g, 0, 1.3, 0, 1, 0.05, 1);
    const d = sp(g, 0.3, C.white, 0.55, 0.95, 0.45, 1, 0.35);
    d.rotation.x = 0.6;
    cy(g, 0.03, 0.6, C.metal, 0, 2.3, 0, 5);
    mk(gIco(0), CYANM, g, 0, 2.9, 0, 0.07, 0.07, 0.07);
    const d2 = sp(g, 0.22, C.white, -0.6, 0.75, -0.55, 1, 0.35);
    d2.rotation.x = -0.6;
    bx(g, 0.04, 0.6, 0.04, C.metal, -0.6, 0.12, -0.55);
    for (const x of [-0.5, 0.5]) bx(g, 0.5, 0.02, 0.3, '#e8c84a', x, 0.12, 0.75);
    flagpole(g, -0.75, 0.12, 0.75, 1);
  },
  railgun(g) {
    // Geschutskoepel met twee lange rails waartussen een paarse gloed loopt
    cy(g, 0.45, 0.18, C.concrete, 0, 0, 0, 8);
    cy(g, 0.32, 0.1, '#3a3d48', 0, 0.18, 0, 12);
    // De koepel met de rails draait mee naar de vijand
    const t = turret(g, 1);
    bx(t, 0.42, 0.26, 0.44, '#4a4e5a', 0, 0.28, -0.05);
    for (const x of [-0.25, 0.25]) {
      bx(t, 0.08, 0.2, 0.3, '#3a3d48', x, 0.28, -0.1);
      bx(t, 0.085, 0.03, 0.25, VIOLETM, x, 0.42, -0.1);
    }
    turretDone(t);
    const r = new T3.Group();
    r.position.set(0, 0.5, -0.05);
    r.rotation.x = -0.32;
    for (const x of [-0.08, 0.08]) {
      bx(r, 0.05, 0.06, 1.05, '#2e3236', x, 0, 0.35);
      bx(r, 0.02, 0.03, 0.95, VIOLETM, x * 0.55, 0.015, 0.38);
    }
    for (const z of [0.05, 0.35, 0.65]) bx(r, 0.26, 0.12, 0.05, '#4a4e5a', 0, -0.03, z);
    mergeStatic(r);
    t.add(r);
  },
  mechbay(g) {
    // Werf voor lopende robots: hal met een gele stelling waarin een mech hangt
    bx(g, 1.92, 0.05, 1.92, '#7d8287');
    bx(g, 1.3, 0.95, 0.75, '#9aa2a8', -0.3, 0, -0.55);
    bx(g, 1.34, 0.06, 0.79, '#6f777e', -0.3, 0.95, -0.55);
    bx(g, 0.8, 0.75, 0.02, '#2e3236', -0.3, 0, -0.17);
    bx(g, 1.32, 0.05, 0.77, VIOLETM, -0.3, 0.78, -0.55);
    for (const x of [-0.75, 0.15]) bx(g, 0.04, 0.75, 0.04, '#e8c84a', x, 0, -0.16);
    // Gele stelling
    const geel = '#e0b240';
    for (const [x, z] of [
      [0.25, 0.25],
      [0.9, 0.25],
      [0.25, 0.9],
      [0.9, 0.9],
    ])
      bx(g, 0.06, 1.35, 0.06, geel, x, 0, z);
    for (const y of [0.7, 1.32]) {
      bx(g, 0.71, 0.05, 0.05, geel, 0.575, y, 0.25);
      bx(g, 0.71, 0.05, 0.05, geel, 0.575, y, 0.9);
      bx(g, 0.05, 0.05, 0.71, geel, 0.25, y, 0.575);
      bx(g, 0.05, 0.05, 0.71, geel, 0.9, y, 0.575);
    }
    bx(g, 0.2, 0.03, 0.65, C.dmetal, 0.32, 0.72, 0.575);
    // De mech in de stelling is een stilstaand beeld van het figuur dat je straks kunt bouwen
    const shape = soldierStatue('mech', parseInt(paint.team.slice(1), 16), detail ? 1 : 2);
    shape.userData.merged = true; // (hoort bij dit ene gebouw, zie disposeMerged)
    const m = new T3.Mesh(shape, VCMAT);
    m.castShadow = m.receiveShadow = true;
    m.position.set(0.6, 0.05, 0.58);
    m.rotation.y = 0.6;
    m.scale.setScalar(0.9);
    g.add(m);
    for (const [x, z] of [
      [-0.8, 0.4],
      [-0.6, 0.4],
    ])
      bx(g, 0.16, 0.16, 0.16, '#5b6670', x, 0.05, z);
    bx(g, 1.5, 0.02, 0.06, '#e8c84a', -0.1, 0.05, 0.05);
  },
};
