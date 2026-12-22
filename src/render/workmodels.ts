// De 3D-modellen van opslag, akkers, werkplaatsen, mijnen en fabrieken.
import * as T3 from 'three';
import { TAU } from '../config';
import {
  container,
  fieldCannon,
  handCart,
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
import { beam, beams, pipe, railing, sawtooth, smokestack, spokedWheel, type Spot, tank } from './ironworks';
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
  gDod,
  gIco,
  GLOWM,
  gOct,
  gr,
  gTorus,
  mat,
  mergeStatic,
  mk,
  PINKM,
  sp,
  stack,
  VIOLETM,
  windowAt,
  wins,
} from './kit';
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
    bx(g, 0.82, 0.08, 0.82, C.concrete);
    bx(g, 0.08, 0.55, 0.08, C.dmetal, -0.08, 0.08, 0);
    bx(g, 0.08, 0.55, 0.08, C.dmetal, 0.08, 0.08, 0);
    const p = new T3.Group();
    p.position.set(0, 0.66, 0);
    bx(p, 0.85, 0.08, 0.08, '#d8a33a', 0, -0.04, 0);
    bx(p, 0.12, 0.22, 0.1, '#d8a33a', 0.42, -0.15, 0);
    g.add(p);
    p.userData.pump = 1;
    bx(g, 0.18, 0.25, 0.18, C.dmetal, -0.3, 0.08, 0.25);
  },
  refinery(g) {
    bx(g, 1.92, 0.06, 1.92, C.concrete);
    for (const [x, z, r] of [
      [-0.5, -0.5, 0.32],
      [0.1, -0.6, 0.26],
      [-0.55, 0.2, 0.28],
    ]) {
      cy(g, r, 0.55, C.white, x, 0, z, 14);
      cy(g, r * 1.02, 0.04, C.metal, x, 0.55, z, 14);
    }
    cy(g, 0.1, 1.9, C.metal, 0.5, 0, 0.1, 8);
    cy(g, 0.08, 1.5, C.metal, 0.75, 0, 0.45, 8);
    // De fakkel op de hoge pijp is een open vuur; uit de lagere pijp komt stoom
    stack(g, 0.75, 1.5, 0.45, 'steam');
    for (const y of [0.6, 1.1, 1.5]) bx(g, 0.22, 0.04, 0.22, C.dmetal, 0.5, y, 0.1);
    bx(g, 1, 0.06, 0.06, C.dmetal, 0, 0.5, 0.3);
    bx(g, 0.06, 0.06, 0.8, C.dmetal, -0.3, 0.3, -0.1);
    for (const x of [-0.5, 0.1]) cy(g, 0.04, 0.5, '#d8a33a', x, 0, 0.3, 6);
    bx(g, 0.3, 0.3, 0.3, '#9a9d97', 0.1, 0, 0.65);
    flame(g, 0.5, 1.9, 0.1, 0.6);
  },
  silicaworks(g) {
    bx(g, 1.6, 0.6, 1.2, C.white, 0, 0, -0.2);
    sp(g, 0.32, '#c9d4da', -0.4, 0.6, -0.2, 1, 0.6);
    sp(g, 0.32, '#c9d4da', 0.35, 0.6, -0.2, 1, 0.6);
    bx(g, 1.62, 0.1, 1.22, mat('#3a6f8e'), 0, 0.42, -0.2);
    bx(g, 0.4, 0.3, 0.5, C.concrete, 0.6, 0, 0.6);
    door(g, 1.6, 1.2 - 0.4, 0.3, 0.3, '#3d4247', 0);
    sp(g, 0.28, '#d8c184', -0.55, 0.0, 0.65, 0, 0.55); // zandhoop
    bx(g, 0.7, 0.04, 0.12, C.dmetal, -0.15, 0.25, 0.6, -0.3); // lopende band
    for (const x of [-0.4, 0.1]) bx(g, 0.04, 0.25, 0.04, C.dmetal, x, 0, 0.6);
    // Geen schoorsteen: alleen wat zandstof waar de band de zandhoop afschept
    stack(g, -0.5, 0.15, 0.62, 'dust');
  },
  oilplant(g) {
    bx(g, 1.3, 0.8, 1, C.concrete, -0.2, 0, 0.2);
    wins(g, 1.3, 1, 0.4, 0.18, 4, -0.2, 0.2, 0.14);
    cy(g, 0.15, 2, '#a9a99f', 0.6, 0, -0.55, 10, 0.11);
    stack(g, 0.6, 2.0, -0.55, 'coal');
    for (const [x, z] of [
      [0.6, 0.4],
      [0.6, 0.75],
    ])
      cy(g, 0.18, 0.4, C.white, x, 0, z, 10);
    bx(g, 0.4, 0.2, 0.4, '#d8a33a', -0.6, 0.8, -0.1);
    bx(g, 0.06, 0.06, 0.4, C.dmetal, 0.6, 0.3, 0.2);
    bx(g, 1.32, 0.05, 1.02, '#9a9d97', -0.2, 0.8, 0.2);
    bx(g, 0.3, 0.38, 0.03, '#3d4247', -0.2, 0, 0.715);
  },
  chipfab(g) {
    bx(g, 1.75, 0.62, 1.35, '#f2f4f5');
    bx(g, 1.77, 0.14, 1.37, mat('#2f6fd6', { r: 0.3, m: 0.2 }), 0, 0.3, 0);
    for (let k = 0; k < 4; k++) bx(g, 0.16, 0.18, 0.16, C.metal, -0.6 + k * 0.4, 0.62, -0.3);
    door(g, 1.75, 1.35, 0.36, 0.3, '#3d4247');
    for (let k = 0; k < 4; k++) cy(g, 0.06, 0.04, '#5a6066', -0.6 + k * 0.4, 0.8, -0.3, 8);
    bx(g, 1.4, 0.05, 0.05, C.metal, 0, 0.66, 0.3);
    bx(g, 0.3, 0.3, 0.2, '#d9dde0', 0.7, 0, 0.78);
  },
  batteryfab(g) {
    bx(g, 1.2, 0.6, 1.1, '#dfe3e4', -0.3, 0, -0.3);
    bx(g, 1.22, 0.08, 1.12, mat('#77bf40'), -0.3, 0.42, -0.3);
    for (let k = 0; k < 4; k++) {
      cy(g, 0.13, 0.5, '#77bf40', 0.75, 0, -0.7 + k * 0.38, 10);
      cy(g, 0.05, 0.06, C.metal, 0.75, 0.5, -0.7 + k * 0.38, 6);
    }
    bx(g, 0.04, 0.04, 1.2, C.dmetal, 0.55, 0.45, -0.13);
    bx(g, 0.4, 0.4, 0.03, '#3d4247', -0.3, 0, 0.255);
    for (const x of [-0.6, -0.1]) bx(g, 0.16, 0.12, 0.16, '#77bf40', x, 0, 0.6);
  },
  solar(g) {
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 2; c++) {
        const x = -0.45 + c * 0.9,
          z = -0.6 + r * 0.6;
        bx(g, 0.05, 0.2, 0.05, C.metal, x, 0, z);
        const p = bx(g, 0.8, 0.03, 0.45, mat('#1f3f6e', { r: 0.2, m: 0.5 }), x, 0.2, z);
        p.rotation.x = -0.45;
      }
  },
  starforge(g) {
    // Donkere smelterij met een paars gloeiende smeltkroes voor sterrenmetaal
    // (Geen rook: de paarse gloed laat al zien dat hij werkt; sterrenmetaal smelt zonder kolen)
    bx(g, 1.92, 0.05, 1.92, '#4a4c56');
    bx(g, 1.4, 0.75, 1.1, '#34363f', -0.2, 0, -0.3);
    bx(g, 1.44, 0.06, 1.14, '#565a66', -0.2, 0.75, -0.3);
    bx(g, 1.41, 0.05, 1.11, VIOLETM, -0.2, 0.5, -0.3);
    bx(g, 0.4, 0.45, 0.03, '#1e1f24', -0.4, 0, 0.255);
    for (const [x, z] of [
      [-0.6, -0.6],
      [-0.2, -0.6],
      [0.2, -0.6],
    ]) {
      cy(g, 0.1, 0.4, '#2a2c34', x, 0.81, z, 8);
      mk(gCyl(0.07, 0.07, 8), VIOLETM, g, x, 1.21, z, 1, 0.03, 1);
    }
    // De smeltkroes
    cy(g, 0.36, 0.12, '#2a2c34', 0.55, 0, 0.5, 10);
    cy(g, 0.3, 0.42, '#3a3c46', 0.55, 0.12, 0.5, 10, 0.34);
    mk(gCyl(0.29, 0.29, 10), VIOLETM, g, 0.55, 0.53, 0.5, 1, 0.03, 1);
    bx(g, 0.5, 0.05, 0.05, C.dmetal, 0.25, 0.7, 0.2, 0.8);
    // Een brok meteoriet dat nog gesmolten moet worden
    mk(gDod(), mat('#2b2830'), g, -0.55, 0.12, 0.6, 0.22, 0.16, 0.2);
    mk(gOct(), VIOLETM, g, -0.5, 0.28, 0.6, 0.06, 0.12, 0.06);
    mk(gOct(), VIOLETM, g, -0.66, 0.22, 0.68, 0.04, 0.08, 0.04);
  },
  fusionplant(g) {
    // Fusiereactor: een ring (tokamak) met een roze kern onder een glazen koepel
    cy(g, 0.97, 0.15, C.white, 0, 0, 0, 16);
    // Dunne gloeiende rand om de voet (een volle schijf gloeit veel te fel)
    mk(gTorus(0.97, 0.025, 4, 32), PINKM, g, 0, 0.15, 0, 1, 1, 1).rotation.x = Math.PI / 2;
    const t = mk(gTorus(0.42, 0.13, 8, 24), mat('#9aa2ac', { m: 0.5, r: 0.4 }), g, 0, 0.45, 0, 1, 1, 1);
    t.rotation.x = Math.PI / 2;
    for (let k = 0; k < 8; k++) {
      const an = (k / 8) * TAU;
      bx(g, 0.08, 0.36, 0.2, '#3d4450', Math.cos(an) * 0.42, 0.27, Math.sin(an) * 0.42, -an);
    }
    sp(g, 0.16, PINKM, 0, 0.45, 0, 1);
    const pr2 = mk(gTorus(0.42, 0.05, 6, 24), PINKM, g, 0, 0.45, 0, 1, 1, 1);
    pr2.rotation.x = Math.PI / 2;
    sp(g, 0.8, mat('#cdeaff', { t: 1, o: 0.28, r: 0.1 }), 0, 0.15, 0, 1, 0.95).castShadow = false;
    // Koelbuizen naar een bijgebouwtje
    bx(g, 0.4, 0.4, 0.35, '#dfe3e8', 0.68, 0.15, -0.68);
    for (const y of [0.25, 0.4]) bx(g, 0.05, 0.05, 0.5, C.metal, 0.6, y, -0.4, -0.8);
    cy(g, 0.12, 0.6, '#dfe3e8', -0.75, 0.15, -0.6, 10, 0.09);
    stack(g, -0.75, 0.75, -0.6, 'steam');
  },
};
