// De 3D-modellen van opslag, akkers, werkplaatsen, mijnen en fabrieken.
import * as T3 from 'three';
import { TAU } from '../config';
import {
  container,
  fieldCannon,
  handCart,
  solarPanel,
  stall,
  steps,
  styleOf,
  timberFrame,
  windowGrid,
} from './furniture';
import {
  around,
  barrel,
  basket,
  crate,
  drum,
  haystack,
  heap,
  ingots,
  logs,
  planks,
  pot,
  railFence,
  rock,
  sack,
  stoneRing,
  stones,
  turned,
} from './goods';
import { cropRows } from './greens';
import {
  beam,
  beams,
  lattice,
  pipe,
  railing,
  sawtooth,
  smokestack,
  spokedWheel,
  type Spot,
  tank,
} from './ironworks';
import { joined } from './joined';
import {
  bx,
  C,
  chim,
  cn,
  cy,
  detail,
  door,
  flagpole,
  flame,
  GB,
  gCyl,
  gIco,
  GLOWM,
  gOct,
  gr,
  gTorus,
  mat,
  mergeStatic,
  mk,
  painted,
  PINKM,
  sp,
  stack,
  VIOLETM,
  windowAt,
} from './kit';
import { airUnit, flatRoof, glassDome, glassFacade, PANEL, panelHall, planter, seams } from './modernparts';
import type { ModelFn } from './modeltypes';

/** Bouwt het model van één soort gebouw in groep g; `a` is het tijdperk van de speler. */
export const WORK_MODELS: Record<string, ModelFn> = {
  storage(g, a) {
    const style = styleOf(a);
    if (style === 0) {
      // Een voorraadschuur op korte palen: riet, wanden van boomstammen en zakken graan onder het afdak
      for (const x of [-0.38, 0.38]) for (const z of [-0.34, 0.34]) cy(g, 0.036, 0.62, C.log, x, 0, z, 7);
      bx(g, 0.86, 0.045, 0.8, C.wood, 0, 0.1, 0);
      const walls = joined('schuurwand', j => {
        for (let k = 0; k < 5; k++) {
          j.add(gCyl(1, 1, 7), 0.42, 0.18 + k * 0.078, -0.34, 0.04, 0.84, 0.04, 0, 0, Math.PI / 2);
          j.add(gCyl(1, 1, 7), -0.38, 0.2 + k * 0.078, -0.38, 0.04, 0.76, 0.04, 0, Math.PI / 2);
          if (k < 2) j.add(gCyl(1, 1, 7), 0.38, 0.2 + k * 0.078, -0.38, 0.04, 0.76, 0.04, 0, Math.PI / 2);
        }
      });
      if (detail) mk(walls, mat(C.log), g, 0, 0, 0, 1, 1, 1);
      else {
        bx(g, 0.84, 0.4, 0.06, C.wood, 0, 0.14, -0.34);
        bx(g, 0.06, 0.4, 0.76, C.wood, -0.38, 0.14, 0);
      }
      gr(g, 0.98, 0.42, 1.0, C.thatch, 0, 0.6, 0);
      sack(g, -0.22, 0.145, 0.16, 0.2);
      sack(g, -0.06, 0.145, 0.22, 0.18, '#a08a62');
      sack(g, -0.15, 0.145, 0.0, 0.2);
      basket(g, 0.14, 0.145, 0.24, 0.08);
      crate(g, 0.2, 0.145, 0.02, 0.18, 0.2);
      if (detail) {
        pot(g, 0.3, 0.145, 0.26, 0.15);
        basket(g, -0.34, 0, 0.45, 0.06, '#8f4a3a');
      }
      steps(g, 0.26, 0.12, 0.02, 0.4, C.wood, 2);
    } else if (style === 1) {
      // Een vakwerkschuur op een stenen voet, met grote deuren en een hijsbalk
      bx(g, 0.86, 0.12, 0.76, C.stoned);
      bx(g, 0.82, 0.42, 0.72, C.plaster, 0, 0.1, 0);
      timberFrame(g, 0.82, 0.42, 0.72, 0, 0.12, 0, 4);
      gr(g, 0.94, 0.5, 0.9, C.shingle, 0, 0.52, 0);
      bx(g, 0.36, 0.38, 0.03, C.wood, -0.08, 0.06, 0.365);
      bx(g, 0.012, 0.38, 0.036, C.dark, -0.08, 0.06, 0.367);
      for (const y of [0.13, 0.34]) bx(g, 0.35, 0.025, 0.036, C.timber, -0.08, y, 0.37);
      bx(g, 0.2, 0.2, 0.02, C.woodd, 0.415, 0.62, 0); // luik in de topgevel, met de hijsbalk erboven
      bx(g, 0.24, 0.04, 0.04, C.timber, 0.5, 0.87, 0);
      cy(g, 0.006, 0.34, C.hay, 0.58, 0.54, 0, 4);
      sack(g, 0.58, 0.4, 0, 0.16);
      barrel(g, 0.29, 0, 0.45, 0.22);
      sack(g, 0.14, 0, 0.44, 0.18);
      crate(g, -0.36, 0, 0.45, 0.16, 0.2);
    } else if (style === 2) {
      // Een bakstenen pakhuis met een laadperron en een schuifdeur
      bx(g, 0.88, 0.1, 0.9, C.concrete);
      bx(g, 0.82, 0.5, 0.66, C.brick, 0, 0.1, -0.1);
      gr(g, 0.9, 0.24, 0.76, C.corrugated, 0, 0.6, -0.1);
      bx(g, 0.86, 0.04, 0.7, C.ashlar, 0, 0.56, -0.1);
      bx(g, 0.3, 0.36, 0.025, C.corrugated, -0.12, 0.1, 0.235);
      bx(g, 0.5, 0.025, 0.03, C.dmetal, -0.06, 0.47, 0.245);
      windowAt(g, 0.27, 0.32, 0.231, 0.16, 0.13);
      windowAt(g, 0.411, 0.32, -0.1, 0.16, 0.13, Math.PI / 2);
      crate(g, 0.18, 0.1, 0.34, 0.17, 0.1);
      crate(g, 0.33, 0.1, 0.33, 0.14, -0.2);
      drum(g, -0.36, 0.1, 0.32, '#5d6f63', 0.2);
      steps(g, 0.2, 0.1, -0.12, 0.45, C.concrete, 2);
    } else {
      // Zeecontainers op een betonnen plaat, onder een licht stalen afdak
      bx(g, 0.92, 0.05, 0.92, C.concrete);
      container(g, 0, 0.05, -0.22, 0.86, '#6d7f88');
      container(g, 0, 0.05, 0.14, 0.86, '#8a5a48');
      container(g, -0.04, 0.38, -0.04, 0.86, '#a3a49c');
      drum(g, 0.34, 0.05, 0.39, '#54707a', 0.2);
      crate(g, -0.3, 0.05, 0.39, 0.13, 0.1);
    }
  },
  farm(g, a, b) {
    // Een akker met rijen gewas. Om en om (naar het nummer van de boerderij) graan of kool.
    const grain = !b || b.id % 2 === 0;
    const rows = [-0.66, -0.4, -0.14, 0.12, 0.38, 0.64];
    bx(g, 1.92, 0.04, 1.92, C.field);
    for (const z of rows) bx(g, 1.62, 0.03, 0.15, C.soil, 0, 0.035, z); // de opgehoogde voren
    if (detail) cropRows(g, 'akker' + (grain ? 'graan' : 'kool'), rows, 1.56, 0.06, grain);
    else for (const z of rows) bx(g, 1.6, grain ? 0.14 : 0.07, 0.13, grain ? '#a8955a' : C.leaf, 0, 0.05, z);
    // Het hek eromheen, met een opening als toegang (later een stalen draadhek)
    const wire = styleOf(a) >= 2;
    const posts = around(0.94, 0.47, () => false);
    railFence(g, 'akkerhek', [...posts, posts[0]], 0.25, wire ? C.dmetal : C.woodd, wire ? C.metal : C.wood);
    // Vogelverschrikker: een kruis van latten met een oude jas, een hoofd van stro en een hoed
    bx(g, 0.026, 0.56, 0.026, C.timber, 0.62, 0.03, -0.82);
    bx(g, 0.36, 0.024, 0.024, C.timber, 0.62, 0.42, -0.82);
    bx(g, 0.13, 0.2, 0.07, '#7a6350', 0.62, 0.25, -0.82);
    for (const e of [-0.12, 0.12]) bx(g, 0.13, 0.05, 0.05, '#7a6350', 0.62 + e, 0.405, -0.82);
    sp(g, 0.052, C.hay, 0.62, 0.53, -0.82, 1);
    cy(g, 0.09, 0.012, C.wicker, 0.62, 0.565, -0.82, 10);
    cy(g, 0.05, 0.06, C.wicker, 0.62, 0.57, -0.82, 8, 0.035);
    // Waterbak en hooischoven in de hoeken
    bx(g, 0.3, 0.12, 0.16, C.woodd, -0.68, 0.03, -0.83);
    bx(g, 0.26, 0.01, 0.12, C.water, -0.68, 0.145, -0.83);
    haystack(g, -0.72, 0.84, 0.1, 0.24);
    haystack(g, -0.52, 0.85, 0.08, 0.2);
  },
  quarry(g) {
    // Een open groeve: trapvormig uitgehakte rotswanden rond een vloer vol steengruis, met een hijsbok en een kar
    cy(g, 0.94, 0.025, C.rubble, 0, 0, 0, 11);
    stoneRing(g, 'groeverand', 0.9, 21, 0.1);
    for (const [x, z, sx, sy, sz] of [
      [-0.66, -0.7, 0.34, 0.5, 0.26],
      [-0.2, -0.78, 0.3, 0.6, 0.2],
      [0.26, -0.8, 0.28, 0.44, 0.18],
      [-0.8, -0.22, 0.2, 0.42, 0.3],
      [-0.84, 0.28, 0.16, 0.3, 0.26],
      [0.7, -0.74, 0.24, 0.3, 0.22],
    ])
      rock(g, x, sy * 0.35, z, sx, sy, sz);
    // De uitgehakte treden: rechte blokken tegen de rots aan
    bx(g, 1.1, 0.26, 0.26, C.ashlar, -0.3, 0, -0.5);
    bx(g, 0.28, 0.16, 0.86, C.ashlar, -0.56, 0, 0.0);
    bx(g, 0.7, 0.12, 0.2, C.ashlar, -0.08, 0, -0.3);
    stones(g, 0.5, 0.62, 0.12, 3, 0.2);
    stones(g, -0.34, 0.72, 0.11, 2, -0.3);
    // Hijsbok: drie schuine palen met een katrol, een touw en een stenen blok eraan
    const legs = joined('hijsbok', j => {
      for (let k = 0; k < 3; k++) {
        const t = (k / 3) * TAU + 0.5;
        j.add(gCyl(1, 1, 6), Math.sin(t) * 0.36, 0, Math.cos(t) * 0.36, 0.028, 1.12, 0.028, t, -0.325);
      }
    });
    mk(legs, mat(C.log), g, 0.18, 0, -0.02, 1, 1, 1);
    cy(g, 0.05, 0.03, C.dmetal, 0.18, 0.93, -0.02, 10).rotation.x = Math.PI / 2;
    cy(g, 0.007, 0.5, C.hay, 0.18, 0.44, -0.02, 4);
    bx(g, 0.2, 0.15, 0.16, C.ashlar, 0.18, 0.3, -0.02, 0.4);
    // Kar met brokken steen
    handCart(g, 0.62, 0.12, 0.5);
    for (const [x, z, s] of [
      [0.56, 0.1, 0.075],
      [0.68, 0.14, 0.065],
    ])
      rock(g, x, 0.24, z, s);
    if (detail) heap(g, -0.02, 0.5, 0.18, 0.09, C.rubble, 14);
    // Steenstof dat laag uit de groeve opwaait zolang er gehakt wordt
    stack(g, -0.1, 0.12, 0.05, 'dust');
  },
  mineshaft(g) {
    // Een houten schachttoren met een kabelwiel, een lierhuisje, een kar op rails en hopen erts
    bx(g, 0.76, 0.12, 0.76, C.stoned, -0.06, 0, -0.06);
    bx(g, 0.44, 0.02, 0.44, C.dark, -0.06, 0.11, -0.06);
    const tower = joined('schachttoren' + (detail ? 1 : 0), j => {
      const TOP = 1.22;
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          j.add(gCyl(0.8, 1, 7), x * 0.32, 0.1, z * 0.32, 0.042, TOP, 0.042, 0, -z * 0.13, x * 0.13);
      for (let side = 0; side < 4; side++) {
        const turn = (side * Math.PI) / 2,
          cs = Math.cos(turn),
          sn = Math.sin(turn);
        const put = (u: number, v: number, out: number, long: number, lean: number, thick: number) =>
          j.add(gCyl(1, 1, 5), cs * u + sn * out, v, -sn * u + cs * out, thick, long, thick, turn, 0, lean);
        for (const v of [0.5, 0.9])
          put(0.3 - v * 0.09, v, 0.325 - v * 0.12, 0.6 - v * 0.18, Math.PI / 2, 0.02);
        if (!detail) continue;
        put(-0.29, 0.14, 0.31, 0.62, -0.9, 0.015);
        put(0.29, 0.14, 0.31, 0.62, 0.9, 0.015);
      }
      for (const z of [-0.12, 0.12]) j.add(GB, 0, TOP + 0.08, z, 0.46, 0.05, 0.05);
    });
    mk(tower, mat(C.log), g, -0.06, 0, -0.06, 1, 1, 1);
    gr(g, 0.6, 0.24, 0.56, C.shingle, -0.06, 1.5, -0.06);
    for (const x of [-0.18, 0.18])
      for (const z of [-0.14, 0.14]) bx(g, 0.03, 0.2, 0.03, C.timber, x - 0.06, 1.32, z - 0.06);
    // Het kabelwiel (draait: userData.spin), met de kabel naar beneden
    const wheel = new T3.Group();
    wheel.position.set(-0.06, 1.22, 0.2);
    wheel.userData.spin = 2;
    wheel.userData.axis = 'z';
    const spokes = joined('kabelwiel', j => {
      for (let k = 0; k < 14; k++) {
        const t = (k / 14) * TAU;
        j.add(GB, Math.sin(t) * 0.17, -Math.cos(t) * 0.17, 0, 0.08, 0.022, 0.03, 0, 0, t);
        if (k % 2 === 0) j.add(GB, 0, 0, 0, 0.012, 0.17, 0.014, 0, 0, t);
      }
      j.add(gCyl(1, 1, 8), 0, 0, -0.03, 0.025, 0.06, 0.025, 0, Math.PI / 2);
    });
    mk(spokes, mat(C.dmetal), wheel, 0, 0, 0, 1, 1, 1);
    g.add(wheel);
    cy(g, 0.006, 1.1, C.dark, 0.1, 0.12, 0.2, 4);
    // Het lierhuisje ernaast
    bx(g, 0.34, 0.34, 0.3, C.wood, -0.3, 0, 0.4);
    gr(g, 0.44, 0.18, 0.42, C.shingle, -0.3, 0.34, 0.4);
    bx(g, 0.12, 0.26, 0.02, C.dark, -0.3, 0, 0.555);
    // Een kar vol erts op een stukje rails
    for (const e of [-0.06, 0.06]) bx(g, 0.014, 0.02, 0.62, C.dmetal, 0.34 + e, 0.025, 0.2);
    for (let k = 0; k < 6; k++) bx(g, 0.2, 0.022, 0.035, C.woodd, 0.34, 0, -0.06 + k * 0.105);
    bx(g, 0.17, 0.13, 0.24, C.dmetal, 0.34, 0.075, 0.28);
    for (const z of [0.2, 0.36])
      for (const e of [-0.065, 0.065])
        cy(g, 0.034, 0.016, C.dark, 0.34 + e, 0.045, z, 8).rotation.z = Math.PI / 2;
    heap(g, 0.34, 0.28, 0.1, 0.25, '#8a6a4c', 8);
    heap(g, 0.4, -0.3, 0.13, 0.12, '#8a6a4c');
    heap(g, 0.1, 0.44, 0.09, 0.08, '#6f716c', 7);
    stack(g, 0, 0.22, 0.4, 'dust'); // stof uit de schacht
  },
  foundry(g) {
    bx(g, 1.2, 0.6, 0.86, C.stone, -0.28, 0, -0.38);
    gr(g, 1.34, 0.48, 1.04, C.shingle, -0.28, 0.6, -0.38);
    bx(g, 0.26, 0.42, 0.02, C.dark, -0.5, 0, 0.055);
    for (const e of [-0.15, 0.15]) bx(g, 0.04, 0.45, 0.05, C.timber, -0.5 + e, 0, 0.06);
    bx(g, 0.36, 0.04, 0.06, C.timber, -0.5, 0.43, 0.06);
    windowAt(g, 0.0, 0.26, 0.051, 0.14, 0.16, 0, false, C.wood);
    windowAt(g, 0.321, 0.26, -0.38, 0.14, 0.16, Math.PI / 2, false, C.wood);
    // De smeltoven: een gemetselde kegel met een vuurmond, blaasbalg en een hoge schoorsteen
    const oven = turned(
      'smeltoven',
      [
        [0.36, 0],
        [0.35, 0.16],
        [0.31, 0.42],
        [0.22, 0.66],
        [0.17, 0.72],
        [0.17, 1.36],
        [0.2, 1.38],
        [0.2, 1.44],
        [0.12, 1.44],
        [0.12, 1.3],
      ],
      14,
    );
    mk(oven, mat(C.stoned), g, 0.52, 0, 0.42, 1, 1, 1);
    for (const y of [0.3, 1.0]) cy(g, y < 0.5 ? 0.345 : 0.18, 0.03, C.dmetal, 0.52, y, 0.42, 14);
    bx(g, 0.24, 0.24, 0.06, C.ashlar, 0.52, 0.03, 0.75);
    bx(g, 0.15, 0.14, 0.02, GLOWM, 0.52, 0.06, 0.785);
    stack(g, 0.52, 1.46, 0.42, 'coal');
    const bellows = bx(g, 0.26, 0.09, 0.18, C.woodd, 0.08, 0.1, 0.48);
    bellows.rotation.z = -0.15;
    bx(g, 0.1, 0.03, 0.03, C.dmetal, 0.21, 0.1, 0.48);
    // Baren brons, koper- en tinerts, houtskool en brandhout
    ingots(g, -0.32, 0.62, C.bronze);
    ingots(g, -0.08, 0.72, C.bronze, 1.2);
    heap(g, -0.68, 0.72, 0.17, 0.14, '#7d6a4c');
    heap(g, -0.82, 0.4, 0.13, 0.11, '#6b7568');
    heap(g, 0.8, -0.28, 0.16, 0.13, C.coal);
    logs(g, 0.52, -0.62, 0.36, 3, 0.04, 0.1);
    flagpole(g, -0.86, 0, 0.14, 1.15);
  },
  smithy(g) {
    // Een vakwerkhuis met een open smidse ernaast: vuurplaats, blaasbalg, aambeeld en gereedschap
    bx(g, 1.14, 0.12, 0.84, C.stoned, -0.32, 0, -0.38);
    bx(g, 1.1, 0.54, 0.8, C.plaster, -0.32, 0.08, -0.38);
    timberFrame(g, 1.1, 0.52, 0.8, -0.32, 0.1, -0.38, 5);
    gr(g, 1.24, 0.56, 0.98, C.shingle, -0.32, 0.62, -0.38);
    bx(g, 0.2, 0.38, 0.02, C.woodd, -0.54, 0.05, 0.03);
    windowAt(g, -0.1, 0.4, 0.021, 0.13, 0.14, 0, false, C.timber);
    chim(g, -0.62, 0.86, -0.5, 0.36, C.stoned);
    // De open smidse onder een eigen dak
    for (const [x, z] of [
      [0.2, 0.82],
      [0.86, 0.12],
      [0.86, 0.82],
    ])
      bx(g, 0.05, 0.62, 0.05, C.timber, x, 0, z);
    for (const z of [0.12, 0.82]) bx(g, 0.72, 0.045, 0.045, C.timber, 0.52, 0.6, z);
    gr(g, 0.86, 0.34, 0.9, C.shingle, 0.53, 0.64, 0.47, Math.PI / 2);
    // Vuurplaats met een kap die in de schoorsteen uitkomt
    bx(g, 0.34, 0.26, 0.28, C.brick, 0.6, 0, 0.26);
    bx(g, 0.36, 0.03, 0.3, C.stoned, 0.6, 0.25, 0.26);
    cy(g, 0.09, 0.012, GLOWM, 0.6, 0.275, 0.28, 9);
    chim(g, 0.6, 0.62, 0.2, 0.56, C.brick);
    const bellows = bx(g, 0.24, 0.08, 0.15, C.woodd, 0.32, 0.2, 0.26);
    bellows.rotation.z = -0.12;
    cy(g, 0.07, 0.17, C.log, 0.5, 0, 0.6, 9); // blok onder het aambeeld
    bx(g, 0.05, 0.05, 0.06, C.dmetal, 0.5, 0.17, 0.6);
    bx(g, 0.18, 0.04, 0.07, C.dmetal, 0.5, 0.22, 0.6);
    cn(g, 0.03, 0.09, C.dmetal, 0.63, 0.24, 0.6, 6).rotation.z = -Math.PI / 2;
    barrel(g, 0.76, 0, 0.62, 0.2);
    cy(g, 0.075, 0.008, C.water, 0.76, 0.192, 0.62, 10);
    ingots(g, 0.3, 0.72, C.metal, 0.5);
    heap(g, 0.8, -0.2, 0.15, 0.12, C.coal);
    logs(g, -0.86, 0.4, 0.36, 3, 0.04, 0.3);
    if (detail) handCart(g, -0.3, 0.52, 0.2);
  },
  market(g) {
    // Een marktplein van keien: kramen met gestreepte zeilen rond een stenen marktkruis
    bx(g, 1.9, 0.02, 1.5, C.cobble);
    bx(g, 1.5, 0.022, 1.9, C.cobble);
    bx(g, 1.74, 0.024, 1.74, C.cobble);
    const linen = '#c6baa0';
    stall(g, -0.5, -0.6, 0, ['#84443a', linen], ['apples', 'cabbages', 'bread']);
    stall(g, 0.4, -0.6, 0, ['#465668', linen], ['cheese', 'onions', 'bread']);
    stall(g, -0.62, 0.3, Math.PI / 2, ['#5b664a', linen], ['fish', 'onions', 'cabbages']);
    stall(g, 0.5, 0.5, 0, ['#8f764c', linen], ['bread', 'apples', 'cheese']);
    // Het marktkruis: een zuil op een achthoekige trap
    for (let i = 0; i < 3; i++) cy(g, 0.21 - i * 0.05, 0.045, C.ashlar, 0.02, 0.02 + i * 0.045, -0.02, 7);
    cy(g, 0.034, 0.46, C.ashlar, 0.02, 0.15, -0.02, 8, 0.024);
    bx(g, 0.1, 0.05, 0.1, C.ashlar, 0.02, 0.61, -0.02);
    sp(g, 0.036, C.ashlar, 0.02, 0.69, -0.02, 1);
    handCart(g, -0.12, 0.76, 0.25);
    barrel(g, 0.85, 0.02, -0.28, 0.2);
    barrel(g, 0.84, 0.02, -0.06, 0.2);
    crate(g, 0.62, 0.02, -0.16, 0.16, 0.3);
    sack(g, -0.86, 0.02, -0.18, 0.15);
    sack(g, -0.74, 0.02, -0.12, 0.13);
    basket(g, 0.06, 0.02, 0.46, 0.075, C.hay);
    basket(g, -0.9, 0.02, 0.82, 0.08, '#8c3b2e');
    pot(g, 0.12, 0.02, -0.76, 0.13);
  },
  windmill(g) {
    // Hollandse stellingmolen: een voet van baksteen, een rieten lijf, een houten stelling en vier draaiende wieken
    cy(g, 0.42, 0.09, C.stoned, 0, 0, 0, 12);
    cy(g, 0.37, 0.52, C.brick, 0, 0.07, 0, 12, 0.32);
    cy(g, 0.335, 0.035, C.ashlar, 0, 0.58, 0, 12);
    cy(g, 0.315, 0.78, C.thatch, 0, 0.61, 0, 12, 0.2);
    const deck = joined('stelling' + (detail ? 1 : 0), j => {
      const SIDES = 12,
        R = 0.475;
      j.add(gCyl(1, 1, 12), 0, 0.535, 0, 0.49, 0.022, 0.49);
      for (let k = 0; k < SIDES; k++) {
        const a = (k / SIDES) * TAU,
          b = ((k + 1) / SIDES) * TAU,
          rim = (t: number, y: number, r = R): Spot => [Math.sin(t) * r, y, Math.cos(t) * r];
        beam(j, rim(a, 0.28, 0.35), rim(a, 0.54), 0.016); // schoor onder de stelling
        if (!detail) continue;
        beam(j, rim(a, 0.55), rim(a, 0.64), 0.011);
        beam(j, rim(a, 0.64), rim(b, 0.64), 0.011);
      }
    });
    mk(deck, mat(C.woodd), g, 0, 0, 0, 1, 1, 1);
    door(g, 0, 0.7, 0.15, 0.27, '#4d5f4c');
    windowAt(g, 0.352, 0.3, 0.0, 0.09, 0.11, Math.PI / 2);
    windowAt(g, 0, 0.72, 0.308, 0.08, 0.11);
    windowAt(g, 0.262, 0.95, 0, 0.08, 0.1, Math.PI / 2);
    // De kap: een rieten bootje op de romp, met een staart om hem naar de wind te draaien
    cy(g, 0.225, 0.045, C.woodd, 0, 1.38, 0, 12);
    const cap = joined('molenkap', j => {
      j.add(gIco(2), 0, 0, 0, 0.225, 0.235, 0.29);
    });
    mk(cap, mat(C.thatch), g, 0, 1.41, 0, 1, 1, 1);
    beams(
      g,
      'staart',
      [
        [
          [0, 1.5, -0.2],
          [0, 0.62, -0.47],
        ],
        [
          [-0.2, 1.42, -0.12],
          [0, 0.72, -0.44],
        ],
        [
          [0.2, 1.42, -0.12],
          [0, 0.72, -0.44],
        ],
      ],
      0.026,
      C.woodd,
    );
    const s = new T3.Group();
    s.position.set(0, 1.46, 0.3);
    s.userData.spin = 0.9;
    s.userData.axis = 'z';
    const LONG = 0.83;
    const wood = joined('wiekhout' + (detail ? 1 : 0), j => {
      j.add(gCyl(1, 1, 8), 0, 0, -0.1, 0.045, 0.17, 0.045, 0, Math.PI / 2);
      for (let k = 0; k < 4; k++) {
        const t = (k / 4) * TAU + 0.35,
          // Een plek op de wiek: `u` opzij en `v` naar buiten
          at = (u: number, v: number, z: number): Spot => [
            Math.cos(t) * u - Math.sin(t) * v,
            Math.sin(t) * u + Math.cos(t) * v,
            z,
          ];
        beam(j, at(0, 0, 0.05), at(0, LONG, 0.05), 0.032);
        beam(j, at(0.17, 0.16, 0.062), at(0.17, LONG, 0.062), 0.011);
        if (!detail) continue;
        beam(j, at(0.085, 0.16, 0.062), at(0.085, LONG, 0.062), 0.009);
        for (let i = 0; i < 9; i++)
          beam(j, at(-0.045, 0.16 + i * 0.083, 0.058), at(0.18, 0.16 + i * 0.083, 0.058), 0.009);
      }
    });
    mk(wood, mat(C.timber), s, 0, 0, 0, 1, 1, 1);
    const sails = joined('wiekdoek', j => {
      for (let k = 0; k < 4; k++) {
        const t = (k / 4) * TAU + 0.35,
          u = 0.088,
          v = 0.19;
        j.add(
          GB,
          Math.cos(t) * u - Math.sin(t) * v,
          Math.sin(t) * u + Math.cos(t) * v,
          0.074,
          0.15,
          0.6,
          0.006,
          0,
          0,
          t,
        );
      }
    });
    mk(sails, mat('#cfc3a4'), s, 0, 0, 0, 1, 1, 1);
    mergeStatic(s);
    g.add(s);
    sack(g, 0.4, 0, 0.36, 0.13);
    sack(g, 0.28, 0, 0.44, 0.12);
  },
  powdermill(g) {
    // Een stenen molenhuis aan een gemetselde beek; het waterrad drijft de stampers aan
    bx(g, 1.02, 0.66, 0.84, C.stone, -0.4, 0, -0.34);
    gr(g, 1.14, 0.46, 1.0, C.tile, -0.4, 0.66, -0.34);
    bx(g, 0.24, 0.38, 0.02, C.woodd, -0.6, 0, 0.085);
    bx(g, 0.3, 0.04, 0.03, C.timber, -0.6, 0.38, 0.09);
    windowAt(g, -0.18, 0.26, 0.081, 0.15, 0.18, 0, true, C.timber);
    windowAt(g, 0.111, 0.28, -0.06, 0.12, 0.16, Math.PI / 2, false, C.timber);
    windowAt(g, 0.111, 0.76, -0.34, 0.1, 0.13, Math.PI / 2, false, C.timber);
    chim(g, -0.68, 0.86, -0.52, 0.4, C.stoned);
    // De beek met zijn stenen kanten
    for (const x of [0.2, 0.64]) bx(g, 0.08, 0.07, 1.9, C.stoned, x, 0, 0);
    bx(g, 0.38, 0.03, 1.88, C.water, 0.42, 0, 0);
    const wheel = new T3.Group();
    wheel.position.set(0.36, 0.38, -0.36);
    wheel.userData.spin = 0.8;
    wheel.userData.axis = 'x';
    const paddles = joined('waterrad' + (detail ? 1 : 0), j => {
      const N = detail ? 16 : 8;
      for (let k = 0; k < N; k++) {
        const t = (k / N) * TAU,
          y = Math.cos(t),
          z = Math.sin(t);
        for (const e of [-0.085, 0.085]) {
          j.add(GB, e, y * 0.31, z * 0.31, 0.018, 0.04, (TAU * 0.33) / N, 0, t);
          if (k % 2 === 0) j.add(GB, e, 0, 0, 0.016, 0.33, 0.022, 0, t);
        }
        j.add(GB, 0, y * 0.29, z * 0.29, 0.17, 0.085, 0.014, 0, t);
      }
      j.add(gCyl(1, 1, 8), -0.24, 0, 0, 0.026, 0.38, 0.026, 0, 0, -Math.PI / 2);
    });
    mk(paddles, mat(C.log), wheel, 0, 0, 0, 1, 1, 1);
    g.add(wheel);
    // De houten goot die het water boven op het rad brengt
    beams(
      g,
      'molengoot',
      [
        [
          [0.36, 0.79, -0.98],
          [0.36, 0.76, -0.4],
        ],
        [
          [0.28, 0.0, -0.92],
          [0.28, 0.8, -0.92],
        ],
        [
          [0.46, 0.0, -0.92],
          [0.46, 0.8, -0.92],
        ],
      ],
      0.045,
      C.woodd,
    );
    planks(g, 0.42, 0.06, 0.56, 0.6, 1, 0); // een bruggetje
    // Onder een afdak staan de kruitvaten droog
    for (const x of [-0.86, -0.02]) bx(g, 0.045, 0.42, 0.045, C.timber, x, 0, 0.6);
    const shed = bx(g, 0.98, 0.03, 0.6, C.shingle, -0.44, 0.47, 0.36);
    shed.rotation.x = 0.24;
    for (const [x, z] of [
      [-0.74, 0.32],
      [-0.52, 0.34],
      [-0.3, 0.32],
      [-0.63, 0.5],
      [-0.41, 0.5],
    ])
      barrel(g, x, 0, z, 0.21);
    heap(g, 0.84, 0.3, 0.13, 0.12, C.coal);
    heap(g, 0.84, 0.66, 0.11, 0.09, '#a8975a');
    sack(g, 0.04, 0, 0.72, 0.14);
  },
  blastfurnace(g) {
    // Een hoogoven van baksteen met ijzeren banden, drie luchtverhitters, een gietloods en een schuine lift voor erts
    const X = -0.36,
      Z = -0.36;
    cy(g, 0.42, 0.26, C.stoned, X, 0, Z, 16);
    cy(g, 0.34, 0.5, C.brick, X, 0.26, Z, 16, 0.39);
    cy(g, 0.39, 0.92, C.brick, X, 0.76, Z, 16, 0.25);
    for (const [y, r] of [
      [0.42, 0.36],
      [0.74, 0.396],
      [1.02, 0.354],
      [1.3, 0.312],
    ])
      cy(g, r, 0.03, C.dmetal, X, y, Z, 16);
    // Het bordes bovenop, met de vulmond
    cy(g, 0.36, 0.03, C.dmetal, X, 1.66, Z, 12);
    const rim = Array.from({ length: 13 }, (_, k): [number, number] => [
      X + Math.sin((k / 12) * TAU) * 0.345,
      Z + Math.cos((k / 12) * TAU) * 0.345,
    ]);
    railing(g, 'hoogoven', rim, 1.69, 0.11, C.dmetal);
    cy(g, 0.2, 0.26, C.dmetal, X, 1.69, Z, 12, 0.13);
    stack(g, X, 1.96, Z, 'coal');
    // Luchtverhitters: hoge ijzeren cilinders, met buizen naar de oven
    for (const [x, z] of [
      [0.3, -0.72],
      [0.6, -0.6],
      [0.82, -0.36],
    ])
      tank(g, x, 0, z, 0.125, 1.08, '#75706a');
    pipe(
      g,
      'ovengas',
      [
        [X + 0.12, 1.8, Z - 0.1],
        [0.12, 1.62, -0.62],
        [0.12, 0.9, -0.72],
        [0.3, 0.9, -0.72],
      ],
      0.045,
      '#6a6660',
    );
    pipe(
      g,
      'ovenwind',
      [
        [0.82, 0.3, -0.36],
        [0.3, 0.3, -0.3],
        [X + 0.34, 0.36, Z],
      ],
      0.04,
      '#6a6660',
    );
    // De schuine lift
    beams(
      g,
      'ertslift',
      [
        ...[-0.07, 0.07].map((e): [Spot, Spot] => [
          [-0.84 + e, 0.05, 0.74],
          [-0.5 + e, 1.74, -0.2],
        ]),
        ...[0.12, 0.3, 0.48, 0.66, 0.84].map((t): [Spot, Spot] => [
          [-0.91 + 0.34 * t, 0.05 + 1.69 * t, 0.74 - 0.94 * t],
          [-0.77 + 0.34 * t, 0.05 + 1.69 * t, 0.74 - 0.94 * t],
        ]),
        [
          [-0.78, 0.86, 0.29],
          [-0.8, 0, 0.12],
        ],
        [
          [-0.64, 0.86, 0.29],
          [-0.6, 0, 0.12],
        ],
      ],
      0.028,
      C.dmetal,
    );
    const skip = bx(g, 0.13, 0.1, 0.12, C.dmetal, -0.72, 0.68, 0.42);
    skip.rotation.x = -1.05;
    // De gietloods: hier loopt het gloeiende ijzer in de mallen
    bx(g, 0.84, 0.42, 0.6, C.brick, 0.46, 0, 0.26);
    gr(g, 0.96, 0.24, 0.74, C.corrugated, 0.46, 0.42, 0.26);
    bx(g, 0.3, 0.3, 0.02, C.dark, 0.36, 0, 0.555);
    windowAt(g, 0.7, 0.16, 0.561, 0.13, 0.16);
    windowGrid(g, { x: 0.881, z: 0.26, ry: Math.PI / 2 }, [-0.15, 0.15], [0.16], 0.12, 0.16);
    bx(g, 0.18, 0.2, 0.05, C.dark, X + 0.06, 0.02, 0.05);
    bx(g, 0.07, 0.07, 0.03, GLOWM, X + 0.06, 0.03, 0.07);
    bx(g, 0.09, 0.018, 0.62, C.coal, X + 0.06, 0, 0.36);
    bx(g, 0.022, 0.022, 0.3, GLOWM, X + 0.06, 0, 0.22);
    // De mallen waarin het ijzer afkoelt
    for (const z of [0.4, 0.48, 0.56, 0.64]) bx(g, 0.26, 0.024, 0.036, '#5e4a42', X + 0.06, 0, z);
    heap(g, -0.74, 0.86, 0.14, 0.13, '#7c5340');
    heap(g, -0.2, 0.84, 0.14, 0.11, C.coal);
    ingots(g, 0.2, 0.78, C.metal, 0.2);
    ingots(g, 0.56, 0.82, C.metal, -0.15);
  },
  powerplant(g) {
    // Een kolencentrale: een turbinehal met hoge boogramen, twee schoorstenen en een lopende band voor de kolen
    bx(g, 1.24, 0.84, 0.92, C.brick, -0.3, 0, 0.1);
    bx(g, 1.28, 0.05, 0.96, C.ashlar, -0.3, 0.84, 0.1);
    gr(g, 1.32, 0.28, 1.02, C.corrugated, -0.3, 0.88, 0.1);
    bx(g, 0.8, 0.09, 0.16, C.dmetal, -0.3, 1.12, 0.1); // luchtkap op de nok
    for (const x of [-0.89, -0.59, -0.3, -0.01, 0.29]) bx(g, 0.06, 0.84, 0.03, C.ashlar, x, 0, 0.565);
    windowGrid(g, { x: -0.3, z: 0.561 }, [-0.44, 0.15, 0.44], [0.24], 0.17, 0.46, false, '#cfc8b8');
    windowGrid(
      g,
      { x: 0.321, z: 0.1, ry: Math.PI / 2 },
      [-0.27, 0, 0.27],
      [0.24],
      0.15,
      0.46,
      false,
      '#cfc8b8',
    );
    windowAt(g, -0.445, 0.56, 0.561, 0.17, 0.14, 0, false, '#cfc8b8');
    bx(g, 0.2, 0.36, 0.02, '#46525a', -0.445, 0, 0.565);
    // Het ketelhuis met de schoorstenen erachter
    bx(g, 0.62, 0.6, 0.56, C.brick, 0.6, 0, -0.42);
    bx(g, 0.66, 0.04, 0.6, C.ashlar, 0.6, 0.6, -0.42);
    smokestack(g, 0.42, -0.5, 2.1, 0.13, C.brick, 'coal');
    smokestack(g, 0.78, -0.5, 2.1, 0.13, C.brick, 'coal');
    windowGrid(g, { x: 0.911, z: -0.42, ry: Math.PI / 2 }, [-0.13, 0.13], [0.2], 0.13, 0.24);
    // De lopende band van de kolenberg naar het ketelhuis
    beams(
      g,
      'kolenband',
      [
        [
          [0.7, 0.1, 0.72],
          [0.7, 0.72, -0.2],
        ],
        [
          [0.62, 0, 0.24],
          [0.68, 0.42, 0.24],
        ],
        [
          [0.78, 0, 0.24],
          [0.72, 0.42, 0.24],
        ],
      ],
      0.05,
      C.dmetal,
    );
    const belt = bx(g, 0.13, 0.03, 1.1, C.corrugated, 0.7, 0.42, 0.26);
    belt.rotation.x = 0.594;
    heap(g, 0.66, 0.78, 0.19, 0.17, C.coal, 12);
    // Transformatoren met witte isolatoren
    for (const x of [-0.78, -0.5]) {
      bx(g, 0.18, 0.2, 0.13, '#5f6c66', x, 0.03, 0.8);
      bx(g, 0.22, 0.03, 0.18, C.concrete, x, 0, 0.8);
      for (const e of [-0.05, 0, 0.05]) cy(g, 0.012, 0.07, '#ddd8cc', x + e, 0.23, 0.8, 6);
      if (detail)
        for (let k = 0; k < 5; k++) bx(g, 0.012, 0.15, 0.17, '#55615c', x - 0.07 + k * 0.035, 0.05, 0.8);
    }
    tank(g, -0.72, 0, -0.68, 0.16, 0.5, '#7b776f');
  },
  workshop(g) {
    // Een fabriekshal met zaagtanddak: hier staan kanonnen en later tanks in aanbouw
    bx(g, 1.6, 0.58, 1.06, C.brick, -0.12, 0, -0.34);
    bx(g, 1.64, 0.045, 1.1, C.ashlar, -0.12, 0.57, -0.34);
    sawtooth(g, -0.12, 0.61, -0.34, 1.6, 1.06, 0.27, 4, C.corrugated);
    for (const x of [-0.9, -0.5, -0.1, 0.3, 0.66]) bx(g, 0.05, 0.56, 0.03, C.ashlar, x, 0, 0.198);
    bx(g, 0.34, 0.44, 0.02, C.dark, -0.3, 0, 0.192);
    bx(g, 0.19, 0.44, 0.03, '#4f5d58', -0.09, 0, 0.21); // schuifdeur, half open
    bx(g, 0.44, 0.03, 0.035, C.dmetal, -0.2, 0.45, 0.21);
    windowGrid(g, { x: 0, z: 0.191 }, [-0.7, 0.1, 0.48], [0.18], 0.2, 0.24, false, '#b9b4a8');
    windowGrid(
      g,
      { x: 0.681, z: -0.34, ry: Math.PI / 2 },
      [-0.34, 0, 0.34],
      [0.18],
      0.2,
      0.24,
      false,
      '#b9b4a8',
    );
    smokestack(g, 0.82, -0.72, 1.35, 0.085, C.brick, 'coal');
    // Een rijdende kraan op de werkplaats
    beams(
      g,
      'portaalkraan',
      [
        ...[0.34, 0.9].flatMap((z): [Spot, Spot][] => [
          [
            [0.12, 0, z],
            [0.18, 0.62, z],
          ],
          [
            [0.26, 0, z],
            [0.2, 0.62, z],
          ],
        ]),
        [
          [0.19, 0.63, 0.28],
          [0.19, 0.63, 0.96],
        ],
        [
          [0.19, 0.62, 0.62],
          [0.19, 0.4, 0.62],
        ],
      ],
      0.036,
      '#a88a3c',
    );
    fieldCannon(g, 0, 0.62, -0.32, 0.62);
    for (const z of [0.42, 0.6]) spokedWheel(g, 0.44, 0.12, z, 0.12, C.woodd);
    crate(g, 0.72, 0, 0.42, 0.2, 0.1);
    crate(g, 0.74, 0, 0.7, 0.18, 0.35);
    drum(g, 0.5, 0, 0.84, '#5d6b52', 0.2);
    drum(g, 0.64, 0, 0.88, '#5d6b52', 0.2);
    ingots(g, -0.78, 0.52, C.metal, 0.1);
    flagpole(g, -0.86, 0, 0.8, 1.2);
  },
  oilpump(g) {
    // Een jaknikker: een bok met een wip erop, een motor met contragewicht en de put aan de andere kant
    bx(g, 0.86, 0.05, 0.5, C.concrete);
    beams(
      g,
      'jaknikkerbok',
      [-0.11, 0.11].flatMap((z): [Spot, Spot][] => [
        [
          [-0.18, 0, z * 1.5],
          [0, 0.6, z * 0.4],
        ],
        [
          [0.18, 0, z * 1.5],
          [0, 0.6, z * 0.4],
        ],
        [
          [-0.1, 0.27, z],
          [0.1, 0.27, z],
        ],
      ]),
      0.034,
      PANEL.dark,
      0.02,
      0.05,
      0,
    );
    const p = new T3.Group();
    p.position.set(0.02, 0.68, 0);
    p.userData.pump = 1;
    bx(p, 0.76, 0.055, 0.06, PANEL.yellow, -0.02, -0.03, 0);
    bx(p, 0.7, 0.012, 0.09, PANEL.yellow, -0.02, 0.025, 0);
    // De "paardenkop": een gebogen stuk waar de stang aan hangt
    const head = joined('paardenkop', j => {
      for (let k = 0; k < 6; k++) {
        const t = -0.62 + k * 0.22;
        j.add(GB, 0.3 + Math.cos(t) * 0.11, Math.sin(t) * 0.2 - 0.04, 0, 0.08, 0.07, 0.075, 0, 0, t);
      }
    });
    mk(head, mat(PANEL.yellow), p, 0.02, 0, 0, 1, 1, 1);
    bx(p, 0.12, 0.13, 0.1, PANEL.dark, -0.38, -0.09, 0);
    mergeStatic(p);
    g.add(p);
    cy(g, 0.008, 0.52, C.metal, 0.44, 0.1, 0, 5);
    cy(g, 0.05, 0.12, PANEL.red, 0.44, 0.04, 0, 10);
    pipe(
      g,
      'putleiding',
      [
        [0.44, 0.1, 0],
        [0.44, 0.1, 0.34],
        [-0.42, 0.1, 0.34],
      ],
      0.018,
      PANEL.grey,
    );
    bx(g, 0.2, 0.17, 0.2, PANEL.green, -0.32, 0.05, 0.02);
    spokedWheel(g, -0.32, 0.17, 0.14, 0.09, PANEL.dark, Math.PI / 2);
    drum(g, -0.38, 0, -0.36, PANEL.red, 0.17);
    drum(g, -0.24, 0, -0.38, PANEL.blue, 0.17);
  },
  refinery(g) {
    // Een raffinaderij: tanks in een bak van beton, destillatiekolommen met bordessen, een buizenbrug en een fakkel
    for (const [x, z, r] of [
      [-0.58, -0.56, 0.31],
      [0.1, -0.62, 0.25],
      [-0.62, 0.14, 0.26],
    ]) {
      cy(g, r * 1.22, 0.035, C.concrete, x, 0, z, 18);
      tank(g, x, 0.03, z, r, 0.46, PANEL.white);
    }
    // De kolommen
    for (const [x, z, r, h] of [
      [0.52, 0.08, 0.1, 1.62],
      [0.8, 0.28, 0.075, 1.24],
      [0.78, -0.16, 0.06, 0.96],
    ]) {
      cy(g, r * 1.5, 0.08, C.concrete, x, 0, z, 12);
      cy(g, r, h, PANEL.grey, x, 0.06, z, 14);
      sp(g, r, PANEL.grey, x, 0.06 + h, z, 1, 0.6);
      for (const t of detail ? [0.36, 0.62, 0.88] : [0.62]) {
        cy(g, r + 0.055, 0.014, PANEL.dark, x, h * t, z, 14);
        const rim = Array.from({ length: 9 }, (_, k): [number, number] => [
          x + Math.sin((k / 8) * TAU) * (r + 0.05),
          z + Math.cos((k / 8) * TAU) * (r + 0.05),
        ]);
        if (detail) railing(g, `kolom${x}${t}`, rim, h * t + 0.01, 0.07, PANEL.yellow);
      }
    }
    stack(g, 0.8, 1.32, 0.28, 'steam');
    // De fakkel: een vakwerkmast met een open vlam
    lattice(g, 0.2, 0, 0.12, 0.09, 0.035, 1.72, 7, PANEL.dark, 0.014);
    cy(g, 0.026, 1.86, PANEL.grey, 0.2, 0, 0.12, 8);
    flame(g, 0.2, 1.86, 0.12, 0.42);
    // De buizenbrug
    beams(
      g,
      'buizenbrug',
      [-0.62, -0.18, 0.26, 0.7].flatMap((x): [Spot, Spot][] => [
        [
          [x, 0, 0.52],
          [x, 0.36, 0.52],
        ],
        [
          [x, 0, 0.7],
          [x, 0.36, 0.7],
        ],
        [
          [x, 0.35, 0.48],
          [x, 0.35, 0.74],
        ],
      ]),
      0.022,
      PANEL.dark,
    );
    for (const [k, c] of [PANEL.grey, PANEL.yellow, PANEL.grey, PANEL.blue].entries())
      pipe(
        g,
        'raffbuis' + k,
        [
          [-0.72 - k * 0.03, 0.05, 0.52 + k * 0.055],
          [-0.72 - k * 0.03, 0.39, 0.52 + k * 0.055],
          [0.52 + k * 0.09, 0.39, 0.52 + k * 0.055],
          [0.52 + k * 0.09, 0.39, 0.16 + k * 0.04],
        ],
        0.02,
        c,
      );
    panelHall(g, { x: -0.1, y: 0, z: 0.84, w: 0.5, h: 0.24, d: 0.16 }, PANEL.grey, 0.12, 0.24);
    drum(g, 0.44, 0, 0.88, PANEL.blue, 0.17);
    drum(g, 0.56, 0, 0.86, PANEL.red, 0.17);
  },
  silicaworks(g) {
    // Van zand naar silicium: een zandberg, een lopende band omhoog, silo's en een hal met smeltovens
    const hall = { x: -0.26, y: 0, z: -0.42, w: 1.3, h: 0.58, d: 0.88 };
    panelHall(g, hall, PANEL.white, 0.216, 0.29);
    windowGrid(g, { x: -0.26, z: 0.022 }, [-0.44, -0.22, 0.22, 0.44], [0.34], 0.16, 0.12, false, PANEL.dark);
    windowGrid(
      g,
      { x: 0.391, z: -0.42, ry: Math.PI / 2 },
      [-0.26, 0, 0.26],
      [0.34],
      0.16,
      0.12,
      false,
      PANEL.dark,
    );
    bx(g, 0.3, 0.36, 0.02, PANEL.blue, -0.26, 0, 0.026);
    for (const x of [-0.62, -0.26, 0.1]) {
      cy(g, 0.085, 0.24, PANEL.grey, x, 0.58, -0.5, 12);
      cy(g, 0.105, 0.03, PANEL.dark, x, 0.82, -0.5, 12);
    }
    airUnit(g, -0.44, 0.6, -0.2, 0.15);
    airUnit(g, 0.08, 0.6, -0.2, 0.15);
    for (const z of [-0.66, -0.3, 0.06]) tank(g, 0.72, 0.12, z, 0.16, 0.74, PANEL.grey);
    beams(
      g,
      'silopoten',
      [-0.66, -0.3, 0.06].flatMap(z =>
        [-0.11, 0.11].flatMap((x): [Spot, Spot][] => [
          [
            [0.72 + x, 0, z - 0.1],
            [0.72 + x, 0.14, z - 0.1],
          ],
          [
            [0.72 + x, 0, z + 0.1],
            [0.72 + x, 0.14, z + 0.1],
          ],
        ]),
      ),
      0.026,
      PANEL.dark,
    );
    // De lopende band van de zandberg naar de silo's
    beams(
      g,
      'zandband',
      [
        [
          [-0.34, 0.14, 0.62],
          [0.72, 1.06, 0.1],
        ],
        [
          [-0.3, 0.14, 0.7],
          [0.76, 1.06, 0.18],
        ],
        [
          [0.2, 0, 0.42],
          [0.2, 0.6, 0.39],
        ],
        [
          [0.24, 0, 0.5],
          [0.24, 0.6, 0.43],
        ],
        [
          [0.5, 0, 0.3],
          [0.5, 0.86, 0.24],
        ],
      ],
      0.026,
      PANEL.yellow,
    );
    heap(g, -0.5, 0.66, 0.3, 0.3, C.sand, 0);
    heap(g, -0.8, 0.8, 0.14, 0.12, C.sand, 0);
    // Een beetje zandstof waar de band de zandberg afschept
    stack(g, -0.4, 0.24, 0.62, 'dust');
    crate(g, 0.5, 0, 0.78, 0.18, 0.2);
    crate(g, 0.74, 0, 0.74, 0.16, 0.4);
  },
  oilplant(g) {
    // Een oliecentrale: een betonnen turbinehal, een hoge pijp met rode banden, tanks en transformatoren
    const hall = { x: -0.3, y: 0, z: -0.02, w: 1.2, h: 0.78, d: 0.8 };
    bx(g, hall.w, hall.h, hall.d, C.concrete, hall.x, 0, hall.z);
    seams(g, hall, 0.3, 0.39, painted('#8b8980', C.concrete));
    flatRoof(g, hall, 0.06, C.concrete);
    for (const u of [-0.45, -0.15, 0.15, 0.45]) {
      const y = u === -0.15 ? 0.5 : 0.18;
      windowAt(g, hall.x + u, y, 0.381, 0.19, 0.68 - y, 0, false, PANEL.dark);
    }
    windowGrid(
      g,
      { x: 0.301, z: -0.02, ry: Math.PI / 2 },
      [-0.26, 0, 0.26],
      [0.18],
      0.17,
      0.5,
      false,
      PANEL.dark,
    );
    bx(g, 0.24, 0.4, 0.02, PANEL.blue, -0.45, 0, 0.386);
    for (const x of [-0.6, -0.3, 0]) airUnit(g, x, 0.8, -0.14, 0.18);
    // De schoorsteen
    cy(g, 0.17, 0.1, C.concrete, 0.6, 0, -0.62, 14);
    cy(g, 0.135, 1.94, C.concrete, 0.6, 0.06, -0.62, 16, 0.09);
    for (const [y, r] of [
      [1.42, 0.106],
      [1.7, 0.099],
      [1.92, 0.094],
    ])
      cy(g, r, 0.08, PANEL.red, 0.6, y, -0.62, 16);
    stack(g, 0.6, 2.0, -0.62, 'coal');
    pipe(
      g,
      'rookkanaal',
      [
        [0.28, 0.6, -0.3],
        [0.6, 0.6, -0.3],
        [0.6, 0.6, -0.56],
      ],
      0.06,
      PANEL.grey,
    );
    // Brandstoftanks in een betonnen bak
    bx(g, 0.5, 0.06, 0.88, C.concrete, 0.68, 0, 0.44);
    tank(g, 0.68, 0.05, 0.22, 0.18, 0.36, PANEL.white);
    tank(g, 0.68, 0.05, 0.64, 0.18, 0.36, PANEL.white);
    pipe(
      g,
      'oliebuis',
      [
        [0.52, 0.12, 0.64],
        [0.4, 0.12, 0.64],
        [0.4, 0.12, 0.1],
        [0.28, 0.12, 0.1],
      ],
      0.022,
      PANEL.yellow,
    );
    for (const x of [-0.78, -0.5, -0.22]) {
      bx(g, 0.19, 0.2, 0.14, PANEL.green, x, 0.03, 0.72);
      bx(g, 0.23, 0.03, 0.2, C.concrete, x, 0, 0.72);
      for (const e of [-0.05, 0, 0.05]) cy(g, 0.012, 0.08, '#d2cdc0', x + e, 0.23, 0.72, 6);
    }
  },
  chipfab(g) {
    // Een chipfabriek: een witte hal zonder ramen (stof is de vijand), met veel luchtfilters en een glazen kantoor
    panelHall(g, { x: -0.1, y: 0, z: -0.3, w: 1.6, h: 0.56, d: 1.12 }, PANEL.white, 0.23, 0.19);
    glassFacade(g, { x: 0.5, y: 0, z: 0.44, w: 0.72, h: 0.44, d: 0.52 }, 2, 0.12, PANEL.white);
    flatRoof(g, { x: 0.5, y: 0, z: 0.44, w: 0.72, h: 0.45, d: 0.52 }, 0.04, PANEL.white);
    bx(g, 0.34, 0.02, 0.16, PANEL.white, 0.34, 0.24, 0.76);
    // Rijen luchtfilters met een grote verzamelbuis
    for (let k = 0; k < 5; k++) airUnit(g, -0.74 + k * 0.3, 0.58, -0.62, 0.2);
    for (let k = 0; k < 4; k++) airUnit(g, -0.6 + k * 0.3, 0.58, -0.1, 0.16);
    pipe(
      g,
      'filterbuis',
      [
        [-0.8, 0.66, -0.36],
        [0.56, 0.66, -0.36],
        [0.56, 0.5, -0.36],
      ],
      0.05,
      PANEL.grey,
    );
    // Gastanks en een laadperron
    for (const z of [-0.7, -0.44, -0.18]) tank(g, 0.84, 0.03, z, 0.09, 0.62, PANEL.white);
    bx(g, 0.24, 0.04, 0.8, C.concrete, 0.84, 0, -0.44);
    bx(g, 0.7, 0.08, 0.14, C.concrete, -0.46, 0, 0.32);
    for (const x of [-0.66, -0.3]) bx(g, 0.22, 0.26, 0.02, PANEL.blue, x, 0.08, 0.266);
    container(g, -0.52, 0, 0.62, 0.5, PANEL.blue);
    planter(g, 0.16, 0.86, 0.5, 0.11);
    planter(g, 0.78, 0.86, 0.3, 0.11);
  },
  batteryfab(g) {
    // Een accufabriek: een lange hal, zuurtanks in een bak en rijen grote accu's klaar voor vervoer
    panelHall(g, { x: -0.3, y: 0, z: -0.4, w: 1.2, h: 0.56, d: 0.96 }, PANEL.grey, 0.2, 0.28);
    windowGrid(g, { x: -0.3, z: 0.081 }, [-0.45, -0.25, 0.25, 0.45], [0.34], 0.15, 0.1, false, PANEL.dark);
    windowGrid(
      g,
      { x: 0.301, z: -0.4, ry: Math.PI / 2 },
      [-0.3, -0.1, 0.1, 0.3],
      [0.34],
      0.15,
      0.1,
      false,
      PANEL.dark,
    );
    bx(g, 0.32, 0.36, 0.02, PANEL.green, -0.3, 0, 0.086);
    bx(g, 1.21, 0.05, 0.97, PANEL.green, -0.3, 0.5, -0.4);
    for (let k = 0; k < 3; k++) airUnit(g, -0.66 + k * 0.36, 0.58, -0.56, 0.2);
    for (let k = 0; k < 3; k++) solarPanel(g, -0.66 + k * 0.36, 0.56, -0.18, 0.32, 0.26);
    // De tanks
    bx(g, 0.44, 0.06, 1.3, C.concrete, 0.68, 0, -0.26);
    for (const z of [-0.72, -0.4, -0.08, 0.24]) tank(g, 0.68, 0.04, z, 0.125, 0.5, PANEL.white);
    pipe(
      g,
      'zuurbuis',
      [
        [0.5, 0.12, 0.28],
        [0.5, 0.4, 0.28],
        [0.5, 0.4, -0.76],
      ],
      0.022,
      PANEL.green,
    );
    // Accu's: kasten met een groene deur
    for (const [x, z] of [
      [-0.72, 0.42],
      [-0.42, 0.42],
      [-0.12, 0.42],
      [-0.72, 0.76],
      [-0.42, 0.76],
    ]) {
      bx(g, 0.24, 0.26, 0.17, PANEL.white, x, 0.02, z);
      bx(g, 0.25, 0.02, 0.18, PANEL.dark, x, 0.28, z);
      for (const e of [-0.055, 0.055]) bx(g, 0.095, 0.21, 0.008, PANEL.green, x + e, 0.04, z + 0.086);
    }
    crate(g, 0.2, 0, 0.7, 0.2, 0.2);
    container(g, 0.58, 0, 0.72, 0.5, PANEL.green);
  },
  solar(g) {
    // Een zonnepark: drie rijen panelen, een kastje met de omvormer en een hek van gaas
    for (const z of [-0.62, -0.06, 0.5])
      for (const x of [-0.72, -0.24, 0.24, 0.72]) solarPanel(g, x, 0.03, z, 0.46, 0.4, 0.42);
    for (const z of [-0.62, -0.06, 0.5]) bx(g, 1.86, 0.02, 0.02, PANEL.dark, 0, 0.06, z + 0.16);
    bx(g, 0.2, 0.2, 0.13, PANEL.green, 0.78, 0, 0.84);
    bx(g, 0.22, 0.02, 0.15, PANEL.dark, 0.78, 0.2, 0.84);
    const posts = around(0.95, 0.475, (x, z) => z > 0.9 && x > 0.2 && x < 0.6);
    railFence(g, 'zonnehek', [...posts, posts[0]], 0.2, PANEL.dark, PANEL.grey);
  },
  starforge(g) {
    // Een smelterij voor sterrenmetaal: donkere hal, een kraan met een gloeiende smeltkroes en een brok meteoriet
    // (Geen rook: sterrenmetaal smelt zonder kolen)
    const hall = { x: -0.26, y: 0, z: -0.42, w: 1.32, h: 0.7, d: 0.92 };
    panelHall(g, hall, PANEL.dark, 0.22, 0.35);
    bx(g, 0.42, 0.5, 0.02, PANEL.black, -0.42, 0, 0.046);
    bx(g, 0.36, 0.016, 0.026, VIOLETM, -0.42, 0.52, 0.05);
    windowGrid(
      g,
      { x: 0.401, z: -0.42, ry: Math.PI / 2 },
      [-0.3, 0, 0.3],
      [0.44],
      0.18,
      0.12,
      false,
      PANEL.black,
    );
    windowGrid(g, { x: -0.26, z: 0.041 }, [0.22, 0.46], [0.44], 0.16, 0.12, false, PANEL.black);
    for (const x of [-0.66, -0.26, 0.14]) {
      cy(g, 0.1, 0.34, PANEL.black, x, 0.7, -0.62, 14, 0.085);
      cy(g, 0.07, 0.012, VIOLETM, x, 1.036, -0.62, 12);
      cy(g, 0.108, 0.03, PANEL.grey, x, 0.96, -0.62, 14);
    }
    pipe(
      g,
      'sterrenbuis',
      [
        [-0.66, 0.8, -0.4],
        [0.3, 0.8, -0.4],
        [0.3, 0.8, -0.1],
        [0.3, 0.6, 0.06],
      ],
      0.035,
      PANEL.grey,
    );
    // De smeltkroes onder een portaalkraan
    cy(g, 0.33, 0.07, C.concrete, 0.56, 0, 0.48, 16);
    cy(g, 0.21, 0.3, PANEL.black, 0.56, 0.07, 0.48, 16, 0.27);
    cy(g, 0.285, 0.03, PANEL.grey, 0.56, 0.34, 0.48, 16);
    cy(g, 0.245, 0.012, VIOLETM, 0.56, 0.362, 0.48, 16);
    beams(
      g,
      'sterrenkraan',
      [
        ...[0.2, 0.92].flatMap((x): [Spot, Spot][] => [
          [
            [x, 0, 0.3],
            [x, 0.8, 0.44],
          ],
          [
            [x, 0, 0.66],
            [x, 0.8, 0.52],
          ],
        ]),
        [
          [0.16, 0.82, 0.48],
          [0.96, 0.82, 0.48],
        ],
        [
          [0.56, 0.8, 0.48],
          [0.56, 0.56, 0.48],
        ],
      ],
      0.036,
      PANEL.yellow,
    );
    // Een brok meteoriet met paarse kristallen, dat nog gesmolten moet worden
    rock(g, -0.5, 0.05, 0.58, 0.24, 0.2, 0.2, '#4a4650');
    for (const [x, y, z, s] of [
      [-0.46, 0.2, 0.62, 0.06],
      [-0.62, 0.15, 0.66, 0.045],
      [-0.36, 0.12, 0.7, 0.04],
    ])
      mk(gOct(), VIOLETM, g, x, y, z, s * 0.45, s, s * 0.45, x * 9).rotation.z = x;
    ingots(g, -0.08, 0.66, PANEL.grey, 0.2);
    ingots(g, -0.12, 0.84, PANEL.grey, -0.1);
  },
  fusionplant(g) {
    // Fusiereactor: een ring van spoelen (de tokamak) onder een koepel van glas en staal
    cy(g, 0.95, 0.09, C.concrete, 0, 0, 0, 20);
    cy(g, 0.84, 0.14, PANEL.white, 0, 0.08, 0, 20);
    mk(gTorus(0.845, 0.009, 4, 40), PINKM, g, 0, 0.2, 0, 1, 1, 1).rotation.x = Math.PI / 2;
    const ring = mk(gTorus(0.4, 0.125, 10, detail ? 32 : 16), mat(PANEL.grey), g, 0, 0.42, 0, 1, 1, 1);
    ring.rotation.x = Math.PI / 2;
    const COILS = detail ? 14 : 7;
    for (let k = 0; k < COILS; k++) {
      const an = (k / COILS) * TAU;
      bx(g, 0.055, 0.33, 0.32, PANEL.dark, Math.cos(an) * 0.4, 0.255, Math.sin(an) * 0.4, -an);
      bx(g, 0.06, 0.03, 0.33, C.bronze, Math.cos(an) * 0.4, 0.4, Math.sin(an) * 0.4, -an);
    }
    cy(g, 0.1, 0.5, PANEL.grey, 0, 0.2, 0, 14);
    sp(g, 0.115, PINKM, 0, 0.62, 0, 1, 0.6);
    glassDome(g, 0, 0.2, 0, 0.8);
    // Koeltorens en leidingen naast de koepel
    tank(g, 0.74, 0.08, -0.7, 0.13, 0.5, PANEL.white);
    tank(g, -0.76, 0.08, 0.66, 0.13, 0.5, PANEL.white);
    cy(g, 0.13, 0.6, C.concrete, -0.72, 0.08, -0.66, 16, 0.095);
    stack(g, -0.72, 0.7, -0.66, 'steam');
    pipe(
      g,
      'koelbuis',
      [
        [0.74, 0.2, -0.58],
        [0.74, 0.2, 0.0],
        [0.6, 0.2, 0.42],
      ],
      0.026,
      PANEL.blue,
    );
  },
};
