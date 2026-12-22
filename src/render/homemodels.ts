// De 3D-modellen van de woonhuizen, van hut tot arcologie (de extra's per welvaart staan in homes.ts).
import { TAU } from '../config';
import { B } from '../data/buildings';
import { windowGrid } from './furniture';
import { barrel, logs, pot, stoneRing } from './goods';
import { homeExtras, homeGradeOf } from './homes';
import { joined } from './joined';
import {
  bx,
  C,
  chim,
  cn,
  cy,
  CYANM,
  darker,
  detail,
  door,
  GB,
  gCyl,
  gIco,
  GLASS,
  gr,
  mat,
  mk,
  painted,
  sp,
  VIOLETM,
  WIN,
  windowAt,
} from './kit';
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
    bx(g, 0.86, 1.85, 0.86, '#cfc5b2');
    for (let i = 0; i < 6; i++) bx(g, 0.88, 0.11, 0.88, GLASS, 0, 0.2 + i * 0.28, 0);
    bx(g, 0.3, 0.2, 0.3, '#9a9d97', 0.1, 1.85, -0.1);
    door(g, 0, 0.86, 0.18, 0.22, '#2b2f35');
    for (let i = 1; i < 6; i += 2) {
      bx(g, 0.3, 0.03, 0.12, C.concrete, 0.2, 0.14 + i * 0.28, 0.48); // balkon
      bx(g, 0.3, 0.08, 0.02, C.dmetal, 0.2, 0.17 + i * 0.28, 0.535);
    }
    bx(g, 0.9, 0.04, 0.9, '#9a9d97', 0, 1.85, 0);
    homeExtras(g, 'apartment', homeGradeOf(b), B.apartment.size);
  },
  towerblock(g, _a, b) {
    bx(g, 1.2, 3, 1.2, '#e8edf0');
    for (let i = 0; i < 10; i++) bx(g, 1.22, 0.18, 1.22, GLASS, 0, 0.25 + i * 0.27, 0);
    bx(g, 1.3, 0.1, 1.3, C.white, 0, 3, 0);
    sp(g, 0.25, '#6fae58', 0.2, 3.05, 0.2, 0, 0.6);
    mk(gCyl(0.04, 0.04, 6), CYANM, g, -0.4, 3, -0.4, 1, 0.5, 1);
    bx(g, 0.6, 0.25, 0.1, GLASS, 0, 0, 0.62); // lobby
    bx(g, 0.7, 0.04, 0.2, C.white, 0, 0.25, 0.65);
    for (const [x, z] of [
      [0.5, 0.85],
      [-0.5, 0.85],
    ])
      sp(g, 0.12, '#6fae58', x, 0.1, z, 0, 1.1);
    homeExtras(g, 'towerblock', homeGradeOf(b), B.towerblock.size);
  },
  arcology(g, _a, b) {
    // Getrapte woontoren met groene tuinen op elk terras en banden van glas
    const lagen = 4;
    for (let i = 0; i < lagen; i++) {
      const w = 1.7 - i * 0.34,
        y = i * 0.6;
      bx(g, w, 0.6, w, '#e8edf0', 0, y, 0);
      bx(g, w + 0.02, 0.2, w + 0.02, GLASS, 0, y + 0.25, 0);
      bx(g, w - 0.04, 0.04, w - 0.04, '#6fae58', 0, y + 0.6, 0);
      if (i < lagen - 1) {
        const r = w / 2 - 0.1;
        for (const [x, z] of [
          [r, r],
          [-r, r],
          [r, -r],
        ])
          sp(g, 0.08, '#4f8a3c', x, y + 0.68, z, 0, 1.2);
      }
    }
    cy(g, 0.03, 0.6, C.metal, 0, 2.44, 0, 5);
    mk(gIco(0), VIOLETM, g, 0, 3.06, 0, 0.06, 0.06, 0.06);
    bx(g, 0.3, 0.3, 0.03, '#2b2f35', 0, 0, 0.855);
    homeExtras(g, 'arcology', homeGradeOf(b), B.arcology.size);
  },
};
