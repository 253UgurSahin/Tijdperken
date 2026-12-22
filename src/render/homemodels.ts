// De 3D-modellen van de woonhuizen, van hut tot arcologie (de extra's per welvaart staan in homes.ts).
import { TAU } from '../config';
import { B } from '../data/buildings';
import { windowGrid } from './furniture';
import { barrel, logs, pot, stoneRing } from './goods';
import { bush, hedge } from './greens';
import { homeExtras, homeGradeOf } from './homes';
import { joined } from './joined';
import {
  BEACONM,
  bx,
  C,
  chim,
  cn,
  cy,
  darker,
  detail,
  door,
  GB,
  gCyl,
  gr,
  mat,
  mk,
  painted,
  VIOLETM,
  WIN,
  windowAt,
} from './kit';
import { airUnit, antenna, balcony, flatRoof, glassFacade, lampDot, PANEL, planter } from './modernparts';
import type { ModelFn } from './modeltypes';

/** Bouwt het model van één soort gebouw in groep g; `a` is het tijdperk van de speler. */
export const HOME_MODELS: Record<string, ModelFn> = {
  hut(g, _a, b) {
    cy(g, 0.35, 0.42, C.clay, 0, 0, 0, 14);
    // Staande palen in de lemen wand, en keien langs de voet
    const posts = joined('hutpalen' + (detail ? 1 : 0), j => {
      for (let k = 0; k < 9; k++) {
        const t = ((k + 0.5) / 9) * TAU;
        j.add(gCyl(1, 1, 5), Math.sin(t) * 0.353, 0, Math.cos(t) * 0.353, 0.018, 0.42, 0.018);
      }
    });
    mk(posts, mat(C.log), g, 0, 0, 0, 1, 1, 1);
    if (detail) stoneRing(g, 'hutvoet', 0.375, 17, 0.045);
    cn(g, 0.48, 0.6, C.thatch, 0, 0.39, 0, 14);
    bx(g, 0.18, 0.34, 0.03, C.timber, 0, 0, 0.345);
    for (const e of [-0.1, 0.1]) bx(g, 0.028, 0.37, 0.05, C.log, e, 0, 0.35);
    bx(g, 0.25, 0.03, 0.055, C.log, 0, 0.355, 0.35);
    // Stokken door de punt van het dak, brandhout tegen de wand
    for (const lean of [-0.35, 0.35]) cy(g, 0.012, 0.16, C.log, 0, 0.93, 0, 4).rotation.z = lean;
    logs(g, 0.36, 0.0, 0.2, 3, 0.022, Math.PI / 2);
    homeExtras(g, 'hut', homeGradeOf(b), B.hut.size);
  },
  house(g, _a, b) {
    bx(g, 0.78, 0.06, 0.66, C.stoned);
    bx(g, 0.74, 0.44, 0.62, C.clay, 0, 0.04, 0);
    gr(g, 0.86, 0.42, 0.8, C.thatch, 0, 0.48, 0);
    bx(g, 0.16, 0.32, 0.03, C.timber, -0.15, 0.04, 0.312);
    for (const e of [-0.095, 0.095]) bx(g, 0.028, 0.35, 0.045, C.wood, -0.15 + e, 0.04, 0.315);
    bx(g, 0.25, 0.032, 0.05, C.wood, -0.15, 0.38, 0.315);
    windowAt(g, 0.17, 0.2, 0.311, 0.12, 0.13, 0, true, C.wood);
    windowAt(g, 0.371, 0.2, 0.04, 0.11, 0.13, Math.PI / 2, false, C.wood);
    // De ronde balken van het plafond steken door de muur
    const beams = joined('huisbalken', j => {
      for (let k = 0; k < 5; k++)
        j.add(gCyl(1, 1, 6), -0.3 + k * 0.15, 0.435, 0.3, 0.016, 0.05, 0.016, 0, Math.PI / 2);
    });
    if (detail) mk(beams, mat(C.log), g, 0, 0, 0, 1, 1, 1);
    bx(g, 0.24, 0.035, 0.12, C.stoned, -0.15, 0, 0.375);
    chim(g, 0.24, 0.62, -0.1, 0.3, C.stoned);
    pot(g, 0.31, 0, 0.39, 0.14);
    if (detail) {
      pot(g, 0.22, 0, 0.4, 0.1, darker(C.earthenware));
      logs(g, 0.415, -0.22, 0.18, 3, 0.022, Math.PI / 2);
    }
    homeExtras(g, 'house', homeGradeOf(b), B.house.size);
  },
  stonehouse(g, _a, b) {
    bx(g, 0.84, 0.07, 0.74, C.stoned);
    bx(g, 0.8, 0.62, 0.7, C.stone);
    gr(g, 0.9, 0.42, 0.84, C.slate, 0, 0.62, 0);
    door(g, 0, 0.7, 0.17, 0.36, C.woodd, -0.16);
    windowAt(g, 0.19, 0.26, 0.351, 0.13, 0.17, 0, true);
    windowAt(g, 0.401, 0.26, 0.0, 0.13, 0.17, Math.PI / 2, true);
    windowAt(g, 0.401, 0.68, 0.0, 0.09, 0.12, Math.PI / 2);
    windowAt(g, -0.401, 0.26, 0.0, 0.13, 0.17, -Math.PI / 2);
    windowAt(g, 0.0, 0.26, -0.351, 0.13, 0.17, Math.PI);
    chim(g, -0.25, 0.78, -0.12, 0.34, C.stoned);
    if (detail) {
      logs(g, 0.44, -0.22, 0.2, 3, 0.022, Math.PI / 2);
      barrel(g, 0.36, 0, 0.42, 0.18);
    }
    homeExtras(g, 'stonehouse', homeGradeOf(b), B.stonehouse.size);
  },
  canalhouse(g, _a, b) {
    // Smal en hoog grachtenpand met een trapgevel, hoge ramen en een hijsbalk
    const BRICK = painted('#a56a53', C.brick),
      SAND = '#d5c9ae',
      FRAME = '#e6e0d2';
    bx(g, 0.58, 1.45, 0.78, BRICK, 0, 0, -0.06);
    bx(g, 0.6, 0.1, 0.8, C.ashlar, 0, 0, -0.06);
    for (const y of [0.42, 0.78, 1.12]) bx(g, 0.595, 0.022, 0.795, SAND, 0, y, -0.06);
    for (let i = 0; i < 4; i++) {
      const w = 0.58 - i * 0.14;
      bx(g, w, 0.14, 0.08, BRICK, 0, 1.45 + i * 0.14, 0.29);
      for (const e of [-1, 1]) bx(g, 0.08, 0.026, 0.1, SAND, e * (w / 2 - 0.032), 1.585 + i * 0.14, 0.29);
    }
    bx(g, 0.05, 0.11, 0.05, SAND, 0, 2.0, 0.29);
    gr(g, 0.76, 0.5, 0.58, C.slate, 0, 1.45, -0.1, Math.PI / 2);
    windowGrid(g, { x: 0, z: 0.331 }, [-0.165, 0, 0.165], [0.5, 0.85, 1.18], 0.105, 0.2, false, FRAME);
    windowGrid(
      g,
      { x: 0.291, z: -0.06, ry: Math.PI / 2 },
      [-0.22, 0.02, 0.24],
      [0.5, 0.85, 1.18],
      0.105,
      0.2,
      false,
      FRAME,
    );
    windowGrid(g, { x: 0.291, z: -0.06, ry: Math.PI / 2 }, [-0.22, 0.02], [0.17], 0.105, 0.19, false, FRAME);
    windowAt(g, 0, 1.52, 0.331, 0.12, 0.2, 0, false, FRAME);
    windowAt(g, 0.12, 0.15, 0.331, 0.2, 0.22, 0, false, FRAME);
    // Een hoge stoep met treden, een groene voordeur en een bovenlicht
    bx(g, 0.24, 0.09, 0.14, C.ashlar, -0.14, 0, 0.4);
    bx(g, 0.2, 0.045, 0.08, C.ashlar, -0.14, 0, 0.49);
    bx(g, 0.17, 0.3, 0.02, FRAME, -0.14, 0.09, 0.332);
    bx(g, 0.125, 0.225, 0.03, '#3d5648', -0.14, 0.09, 0.333);
    mk(GB, WIN, g, -0.14, 0.335, 0.337, 0.12, 0.04, 0.02).castShadow = false;
    // De hijsbalk boven in de gevel, met een touw
    bx(g, 0.035, 0.035, 0.22, C.timber, 0, 1.86, 0.42);
    cy(g, 0.005, 0.24, C.sack, 0, 1.62, 0.5, 5);
    chim(g, 0.12, 1.72, -0.34, 0.3, BRICK);
    homeExtras(g, 'canalhouse', homeGradeOf(b), B.canalhouse.size);
  },
  rowhouse(g, _a, b) {
    // Twee arbeiderswoningen onder één leien dak: elk een voordeur, schuiframen en een eigen schoorsteen
    const SAND = '#cabfa8';
    bx(g, 0.9, 0.82, 0.62, C.brick);
    bx(g, 0.93, 0.04, 0.65, SAND, 0, 0.79, 0);
    bx(g, 0.915, 0.022, 0.635, SAND, 0, 0.42, 0);
    gr(g, 1.0, 0.34, 0.78, C.slate, 0, 0.82, 0);
    for (const x of [-0.22, 0.22]) {
      door(g, 0, 0.62, 0.12, 0.27, x < 0 ? '#3f5145' : '#5a3a34', x);
      windowAt(g, x + (x < 0 ? -0.15 : 0.15), 0.13, 0.311, 0.1, 0.18, 0, false, '#ddd6c6');
      bx(g, 0.16, 0.03, 0.1, C.ashlar, x, 0, 0.36);
    }
    windowAt(g, 0, 0.13, 0.311, 0.13, 0.18, 0, false, '#ddd6c6');
    windowGrid(g, { x: 0, z: 0.311 }, [-0.3, 0, 0.3], [0.5], 0.11, 0.2, false, '#ddd6c6');
    windowGrid(
      g,
      { x: 0.451, z: 0, ry: Math.PI / 2 },
      [-0.13, 0.13],
      [0.13, 0.5],
      0.1,
      0.19,
      false,
      '#ddd6c6',
    );
    for (const x of [-0.38, 0.02, 0.38]) chim(g, x, 1.0, -0.08, 0.24, C.brick);
    // Dakgoot en regenpijpen
    bx(g, 0.98, 0.025, 0.03, C.dmetal, 0, 0.8, 0.355);
    for (const x of [-0.435, 0.435]) cy(g, 0.012, 0.8, C.dmetal, x, 0, 0.325, 6);
    if (detail) barrel(g, 0.42, 0, 0.42, 0.16);
    homeExtras(g, 'rowhouse', homeGradeOf(b), B.rowhouse.size);
  },
  apartment(g, _a, b) {
    // Een flat van zes verdiepingen: gestucte gevel, een glazen trappenhuis en balkons met een hekje
    const WALL = painted('#cfc5b2', C.plaster),
      FLOOR = 0.28;
    bx(g, 0.86, 1.85, 0.86, WALL);
    bx(g, 0.88, 0.16, 0.88, C.concrete);
    for (let i = 1; i < 6; i++) bx(g, 0.875, 0.02, 0.875, C.concrete, 0, 0.12 + i * FLOOR, 0);
    const heights = [0, 1, 2, 3, 4, 5].map(i => 0.19 + i * FLOOR);
    windowGrid(g, { x: 0, z: 0.431 }, [-0.31], heights.slice(1), 0.12, 0.15, false, '#dcdad2');
    windowGrid(g, { x: 0.431, z: 0, ry: Math.PI / 2 }, [-0.28, 0.26], heights, 0.13, 0.15, false, '#dcdad2');
    windowGrid(
      g,
      { x: -0.431, z: 0, ry: -Math.PI / 2 },
      [-0.26, 0.26],
      heights,
      0.13,
      0.15,
      false,
      '#dcdad2',
    );
    windowGrid(
      g,
      { x: 0, z: -0.431, ry: Math.PI },
      [-0.26, 0.05, 0.3],
      heights,
      0.12,
      0.15,
      false,
      '#dcdad2',
    );
    // Het trappenhuis: een smalle strook glas van boven tot onder
    glassFacade(g, { x: -0.12, y: 0.32, z: 0.4, w: 0.13, h: 1.5, d: 0.1 }, 10, 0.07, PANEL.white);
    // Balkons met een brede pui erachter
    for (let i = 0; i < 6; i++) {
      const y = 0.14 + i * FLOOR;
      windowAt(g, 0.18, y + 0.03, 0.431, 0.26, 0.19, 0, false, '#dcdad2');
      if (i) balcony(g, 0.18, y, 0.43, 0.34, 0, 0.12);
    }
    for (const i of [1, 2, 3, 4, 5]) balcony(g, 0.43, 0.14 + i * FLOOR, -0.01, 0.24, Math.PI / 2, 0.09);
    windowGrid(
      g,
      { x: 0.431, z: 0.01, ry: Math.PI / 2 },
      [0],
      heights.slice(1).map(y => y - 0.02),
      0.14,
      0.19,
      false,
      '#dcdad2',
    );
    // De ingang met een luifel
    bx(g, 0.16, 0.23, 0.02, PANEL.dark, -0.12, 0, 0.436);
    mk(GB, WIN, g, -0.12, 0.02, 0.445, 0.12, 0.18, 0.01).castShadow = false;
    bx(g, 0.26, 0.022, 0.14, C.concrete, -0.12, 0.25, 0.49);
    flatRoof(g, { x: 0, y: 0, z: 0, w: 0.86, h: 1.85, d: 0.86 }, 0.05, C.concrete);
    bx(g, 0.24, 0.16, 0.26, WALL, 0.24, 1.85, -0.22);
    airUnit(g, 0.24, 1.86, 0.12, 0.13);
    antenna(g, 0.24, 2.0, -0.22, 0.34);
    homeExtras(g, 'apartment', homeGradeOf(b), B.apartment.size);
  },
  towerblock(g, _a, b) {
    // Een woontoren van glas met witte vloerranden en balkons op de hoeken, op een open begane grond
    bx(g, 1.34, 0.03, 1.34, C.paving);
    glassFacade(g, { x: 0, y: 0.03, z: 0, w: 1.02, h: 0.3, d: 1.02 }, 1, 0.17, PANEL.grey);
    for (const x of [-0.56, 0.56])
      for (const z of [-0.56, 0.56]) bx(g, 0.07, 0.32, 0.07, C.concrete, x, 0.02, z);
    const TOWER = { x: 0, y: 0.36, z: 0, w: 1.16, h: 2.62, d: 1.16 },
      FLOORS = 11;
    glassFacade(g, TOWER, FLOORS, 0.166, PANEL.grey);
    for (let f = 0; f <= FLOORS; f++)
      bx(g, 1.22, 0.034, 1.22, PANEL.white, 0, 0.33 + (f * TOWER.h) / FLOORS, 0);
    // Een witte kern tegen de gevel, en balkons op de voorste hoek
    for (const [x, z, w, d] of [
      [-0.36, 0.585, 0.2, 0.05],
      [0.585, -0.36, 0.05, 0.2],
    ])
      bx(g, w, TOWER.h, d, PANEL.white, x, TOWER.y, z);
    for (let f = 1; f < FLOORS; f++) {
      const y = 0.345 + (f * TOWER.h) / FLOORS;
      balcony(g, 0.42, y, 0.6, 0.34, 0, 0.1);
      balcony(g, 0.6, y, 0.42, 0.34, Math.PI / 2, 0.1);
    }
    // Het dak: een tuin, een machinekamer en een helikopterlicht
    flatRoof(g, { ...TOWER, h: 2.65 }, 0.06, PANEL.white);
    bx(g, 0.44, 0.2, 0.4, PANEL.grey, -0.26, 3.0, -0.26);
    airUnit(g, 0.16, 3.02, -0.34, 0.18);
    airUnit(g, 0.38, 3.02, -0.34, 0.15);
    bx(g, 0.5, 0.05, 0.4, C.concrete, 0.24, 3.01, 0.26);
    for (const [x, z] of [
      [0.12, 0.2],
      [0.34, 0.32],
      [0.38, 0.16],
    ])
      bush(g, 0.085, x, 3.1, z, C.leaf);
    antenna(g, -0.3, 3.2, -0.3, 0.5);
    lampDot(g, BEACONM, -0.3, 3.71, -0.3);
    planter(g, -0.72, 0.36, 0.22, 0.22);
    planter(g, 0.72, -0.4, 0.22, 0.22);
    homeExtras(g, 'towerblock', homeGradeOf(b), B.towerblock.size);
  },
  arcology(g, _a, b) {
    // Een getrapte woonberg: elke laag een glazen gevel met een tuin op het dak eronder
    const LAYERS = 4;
    for (let i = 0; i < LAYERS; i++) {
      const w = 1.7 - i * 0.34,
        y = i * 0.6,
        half = w / 2;
      glassFacade(g, { x: 0, y: y + 0.02, z: 0, w: w - 0.06, h: 0.55, d: w - 0.06 }, 2, 0.17, PANEL.white);
      bx(g, w + 0.02, 0.05, w + 0.02, PANEL.white, 0, y + 0.55, 0);
      // Witte vinnen op de hoeken
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          bx(g, 0.09, 0.58, 0.09, PANEL.white, x * (half - 0.05), y, z * (half - 0.05));
      if (i === LAYERS - 1) break;
      // Het terras: gras, een haag langs de rand en een paar boompjes
      const step = 0.17;
      bx(g, w - 0.03, 0.02, w - 0.03, C.grass, 0, y + 0.595, 0);
      hedge(g, w - 0.12, 0.06, 0.05, 0, y + 0.61, half - 0.05);
      hedge(g, w - 0.12, 0.06, 0.05, half - 0.05, y + 0.61, 0, Math.PI / 2);
      for (const u of [-0.32, 0.08, 0.42]) {
        const r = 0.055 + (Math.abs(u) % 0.1) * 0.2;
        bush(g, r, u * w, y + 0.68, half - step * 0.62, u < 0.1 ? C.leaf : C.leafdark, 1.2);
        bush(g, r, half - step * 0.62, y + 0.68, -u * w, u > 0.1 ? C.leaf : C.leafdark, 1.2);
      }
    }
    flatRoof(g, { x: 0, y: 1.8, z: 0, w: 0.68, h: 0.6, d: 0.68 }, 0.05, PANEL.white);
    bx(g, 0.34, 0.02, 0.34, C.grass, 0.08, 2.41, 0.08);
    antenna(g, -0.2, 2.41, -0.2, 0.62);
    lampDot(g, VIOLETM, -0.2, 3.04, -0.2, 0.022);
    bx(g, 0.34, 0.3, 0.05, PANEL.dark, 0, 0, 0.83);
    mk(GB, WIN, g, 0, 0.02, 0.855, 0.26, 0.24, 0.008).castShadow = false;
    bx(g, 0.46, 0.025, 0.16, PANEL.white, 0, 0.3, 0.89);
    homeExtras(g, 'arcology', homeGradeOf(b), B.arcology.size);
  },
};
