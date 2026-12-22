// De 3D-modellen van het stamhuis en stadhuis: voor elk tijdperk een eigen gebouw.
import * as T3 from 'three';
import { TAU } from '../config';
import { clockFace, crenelAt, shield, skin, slit, stakes, steps, timberFrame, windowGrid } from './furniture';
import { barrel, crate, logs, pot, rock, stoneRing, turned } from './goods';
import { joined } from './joined';
import {
  banner,
  bx,
  C,
  chim,
  cn,
  cy,
  CYANM,
  darker,
  detail,
  door,
  flagpole,
  gCyl,
  gIco,
  GLASS,
  gr,
  gTorus,
  mat,
  mk,
  paint,
  painted,
  pr,
  sp,
  VIOLETM,
  windowAt,
  wins,
} from './kit';
import type { ModelFn } from './modeltypes';

/** Bouwt het model van één soort gebouw in groep g; `a` is het tijdperk van de speler. */
export const TOWNHALL_MODELS: Record<string, ModelFn> = {
  townhall(g, a) {
    // Elk tijdperk krijgt een eigen stamhuis (a = nummer van het tijdperk)
    if (a === 0) {
      // Steentijd: een groot rond stamhuis van vlechtwerk en riet
      stoneRing(g, 'stamhuisvoet', 0.8, 26, 0.1);
      cy(g, 0.76, 0.42, C.clay, 0, 0, 0, 16);
      const frame = joined('stamhuispalen' + (detail ? 1 : 0), j => {
        for (let k = 0; k < 14; k++) {
          const t = ((k + 0.5) / 14) * TAU;
          j.add(gCyl(1, 1, 6), Math.sin(t) * 0.77, 0, Math.cos(t) * 0.77, 0.028, 0.44, 0.028);
        }
        // Daksparren die bij het rookgat door het riet steken
        for (let k = 0; k < 7; k++) {
          const t = (k / 7) * TAU + 0.2;
          j.add(gCyl(1, 1, 5), Math.sin(t) * 0.1, 1.42, Math.cos(t) * 0.1, 0.018, 0.34, 0.018, t, 0.42);
        }
      });
      mk(frame, mat(C.log), g, 0, 0, 0, 1, 1, 1);
      cn(g, 1.0, 1.12, C.thatch, 0, 0.38, 0, 16);
      cn(g, 0.34, 0.3, C.thatch, 0, 1.24, 0, 12);
      // Voorportaal met een eigen dakje en een huid als deur
      for (const e of [-0.22, 0.22]) cy(g, 0.03, 0.56, C.log, e, 0, 0.94, 6);
      bx(g, 0.42, 0.5, 0.2, C.clay, 0, 0, 0.74);
      bx(g, 0.25, 0.44, 0.02, C.dark, 0, 0, 0.845);
      gr(g, 0.52, 0.3, 0.6, C.thatch, 0, 0.5, 0.74, Math.PI / 2);
      skin(g, -0.07, 0.42, 0.862, 0.14, 0.4, 0, '#94775a');
      // Een rek met huiden te drogen, brandhout, potten en een kookplaats
      for (const z of [0.1, 0.74]) bx(g, 0.032, 0.56, 0.032, C.log, 0.9, 0, z);
      bx(g, 0.026, 0.026, 0.74, C.log, 0.9, 0.52, 0.42);
      skin(g, 0.9, 0.52, 0.28, 0.24, 0.34, Math.PI / 2, '#a58a68');
      skin(g, 0.9, 0.52, 0.56, 0.24, 0.3, Math.PI / 2, '#8a6e50');
      logs(g, -0.78, 0.56, 0.34, 3, 0.035, 0.5);
      pot(g, 0.42, 0, 0.88, 0.16);
      pot(g, 0.54, 0, 0.8, 0.12, darker(C.earthenware));
      if (detail) {
        rock(g, -0.86, 0.02, -0.55, 0.11);
        rock(g, 0.84, 0.02, -0.6, 0.09);
      }
      flagpole(g, -0.62, 0, 0.86, 1.25);
    } else if (a === 1) {
      // Bronstijd: een hal van leem met houten zuilen, een geverfde band en een ommuurd erf
      bx(g, 1.9, 0.05, 1.86, C.stoned, 0, 0, 0);
      bx(g, 1.56, 0.62, 0.8, C.clay, 0, 0.05, -0.36);
      bx(g, 1.575, 0.06, 0.815, '#8f4d38', 0, 0.44, -0.36); // band van rode oker
      gr(g, 1.74, 0.6, 1.02, C.thatch, 0, 0.67, -0.36);
      bx(g, 0.62, 0.52, 0.62, C.clay, 0.56, 0.05, 0.32); // zijvleugel
      gr(g, 0.78, 0.4, 0.8, C.thatch, 0.56, 0.57, 0.32, Math.PI / 2);
      // Houten zuilen met een afdak voor de ingang
      for (const x of [-0.72, -0.42, -0.12, 0.14]) {
        cy(g, 0.04, 0.5, '#8a5a3e', x, 0.05, 0.3, 8, 0.05);
        bx(g, 0.12, 0.03, 0.12, C.timber, x, 0.54, 0.3);
      }
      bx(g, 1.0, 0.05, 0.06, C.timber, -0.29, 0.57, 0.3);
      const canopy = bx(g, 1.02, 0.045, 0.42, C.thatch, -0.29, 0.63, 0.17);
      canopy.rotation.x = 0.16;
      bx(g, 0.26, 0.45, 0.03, C.timber, -0.28, 0.05, 0.05);
      for (const e of [-0.15, 0.15]) bx(g, 0.04, 0.48, 0.05, C.wood, -0.28 + e, 0.05, 0.055);
      windowAt(g, -0.62, 0.24, 0.041, 0.1, 0.14, 0, false, C.wood);
      windowAt(g, 0.56, 0.24, 0.631, 0.12, 0.15, 0, false, C.wood);
      windowAt(g, 0.871, 0.24, 0.32, 0.12, 0.15, Math.PI / 2, false, C.wood);
      // Uitstekende dakbalken langs de voor- en zijkant
      const beams = joined('leembalken', j => {
        for (let k = 0; k < 7; k++)
          j.add(gCyl(1, 1, 6), -0.7 + k * 0.2, 0.585, 0.02, 0.02, 0.07, 0.02, 0, Math.PI / 2);
        for (let k = 0; k < 3; k++)
          j.add(gCyl(1, 1, 6), 0.86, 0.5, 0.12 + k * 0.2, 0.02, 0.06, 0.02, 0, 0, -Math.PI / 2);
      });
      mk(beams, mat(C.log), g, 0, 0, 0, 1, 1, 1);
      // Het erf: een lage leemmuur, een koepeloven en voorraadkruiken
      bx(g, 1.1, 0.2, 0.09, C.clay, -0.38, 0.03, 0.88);
      bx(g, 0.09, 0.2, 0.5, C.clay, -0.9, 0.03, 0.66);
      sp(g, 0.17, C.clay, -0.66, 0.06, 0.62, 1, 0.95);
      bx(g, 0.1, 0.09, 0.03, C.dark, -0.6, 0.06, 0.765, 0.35);
      pot(g, 0.02, 0.05, 0.62, 0.2);
      pot(g, 0.13, 0.05, 0.72, 0.15, darker(C.earthenware));
      pot(g, -0.1, 0.05, 0.72, 0.14, C.clay);
      flagpole(g, 0.86, 0.05, 0.84, 1.15);
    } else if (a === 2) {
      // IJzertijd: een houten langhuis op een stenen voet, met een palissade eromheen
      cy(g, 0.95, 0.1, C.stoned, 0, 0, 0, 16);
      cy(g, 0.93, 0.02, C.soil, 0, 0.09, 0, 16);
      const ring: [number, number][] = [];
      for (let k = 0; k < 44; k++) {
        const t = (k / 44) * TAU;
        if (Math.sin(t) < 0.9) ring.push([Math.cos(t) * 0.89, Math.sin(t) * 0.89]); // (met een opening voor de poort)
      }
      stakes(g, 'langhuisring', ring, 0.42, 0.08);
      bx(g, 1.34, 0.1, 0.72, C.stoned, 0, 0.09, -0.08);
      bx(g, 1.3, 0.42, 0.66, C.wood, 0, 0.19, -0.08);
      timberFrame(g, 1.3, 0.42, 0.66, 0, 0.19, -0.08, 6);
      gr(g, 1.5, 0.68, 0.94, C.thatch, 0, 0.61, -0.08);
      // Gekruiste, uitgesneden windveren op de punten van het dak
      for (const e of [-1, 1])
        for (const lean of [-1, 1]) {
          const board = bx(g, 0.028, 0.34, 0.055, C.timber, e * 0.76, 1.18, -0.08 - lean * 0.045);
          board.rotation.x = lean * 0.62;
        }
      bx(g, 0.24, 0.07, 0.2, C.shingle, -0.1, 1.27, -0.08); // rookkap
      bx(g, 0.18, 0.05, 0.14, C.dark, -0.1, 1.23, -0.08);
      // De ingang: een portaal met een dubbele deur en treden
      for (const e of [-0.19, 0.19]) bx(g, 0.045, 0.52, 0.045, C.timber, e, 0.1, 0.46);
      gr(g, 0.42, 0.24, 0.5, C.shingle, 0, 0.62, 0.36, Math.PI / 2);
      bx(g, 0.27, 0.41, 0.03, C.woodd, 0, 0.19, 0.262);
      bx(g, 0.012, 0.41, 0.034, C.dark, 0, 0.19, 0.264);
      steps(g, 0.32, 0.18, 0, 0.28, C.stoned, 2);
      windowAt(g, 0.652, 0.43, -0.08, 0.12, 0.12, Math.PI / 2, false, C.wood);
      for (const x of [-0.5, -0.3, 0.3, 0.5])
        shield(g, x, 0.4, 0.285, 0.085, 0, 0, Math.abs(x) > 0.4 ? paint.team : C.cutwood);
      logs(g, -0.62, 0.52, 0.3, 3, 0.032, 0.4);
      barrel(g, 0.5, 0.1, 0.5, 0.2);
      flagpole(g, 0.62, 0.1, -0.6, 1.25);
      bx(g, 1.0, 0.06, 1.0, C.stoned, -0.3, 0.5, -0.3);
      for (const y of [0.35, 0.8]) bx(g, 0.06, 0.18, 0.02, '#26231f', -0.3, y, 0.18);
      bx(g, 1.1, 0.6, 0.7, C.plaster, 0.3, 0, 0.45);
      for (const x of [-0.24, 0.3, 0.84]) bx(g, 0.05, 0.6, 0.05, C.woodd, x, 0, 0.8);
      bx(g, 1.12, 0.05, 0.05, C.woodd, 0.3, 0.3, 0.8);
      gr(g, 1.2, 0.45, 0.85, C.slate, 0.3, 0.6, 0.45);
      wins(g, 1.1, 0.7, 0.3, 0.14, 3, 0.3, 0.45, 0.1);
      door(g, 1.1, 1.6, 0.26, 0.36, '#3b2a1a', 0.3);
      chim(g, 0.7, 0.75, 0.3, 0.35, C.stoned);
      flagpole(g, -0.3, 1.32, -0.3, 0.8);
    } else if (a === 3) {
      // Middeleeuwen: een donjon met kantelen en een ridderzaal van steen en vakwerk ertegenaan
      bx(g, 1.92, 0.08, 1.92, C.stoned);
      bx(g, 0.94, 1.42, 0.94, C.stone, -0.38, 0.06, -0.38);
      for (const [x, z] of [
        [-0.85, 0.09],
        [0.09, -0.85],
        [-0.85, -0.85],
      ])
        bx(g, 0.17, 1.16, 0.17, C.stoned, x, 0.06, z); // steunberen op de hoeken
      bx(g, 0.96, 0.04, 0.96, C.ashlar, -0.38, 0.94, -0.38);
      bx(g, 1.04, 0.07, 1.04, C.ashlar, -0.38, 1.46, -0.38);
      crenelAt(g, 1.04, 1.04, -0.38, 1.53, -0.38, C.stone, 5);
      slit(g, -0.62, 1.06, 0.091);
      slit(g, -0.2, 1.06, 0.091);
      slit(g, 0.091, 1.06, -0.62, Math.PI / 2);
      // Een rond traptorentje met een spits dak
      cy(g, 0.17, 1.72, C.stone, 0.06, 0.06, 0.06, 14);
      cy(g, 0.195, 0.05, C.ashlar, 0.06, 1.74, 0.06, 14);
      cn(g, 0.23, 0.42, C.slate, 0.06, 1.78, 0.06, 14);
      slit(g, 0.06, 1.34, 0.226);
      // De ridderzaal: onder steen, daarboven een uitkragende verdieping van vakwerk
      bx(g, 1.14, 0.42, 0.72, C.stone, 0.34, 0.06, 0.5);
      bx(g, 1.2, 0.36, 0.78, C.plaster, 0.34, 0.48, 0.5);
      timberFrame(g, 1.2, 0.36, 0.78, 0.34, 0.48, 0.5, 6);
      gr(g, 1.34, 0.56, 0.98, C.tile, 0.34, 0.84, 0.5);
      windowGrid(g, { x: 0.34, z: 0.891 }, [-0.3, -0.1, 0.1, 0.3], [0.7], 0.11, 0.11, false, C.timber);
      windowGrid(g, { x: 0.941, z: 0.5, ry: Math.PI / 2 }, [-0.13, 0.13], [0.7], 0.11, 0.11, false, C.timber);
      windowAt(g, 0.72, 0.2, 0.861, 0.12, 0.16);
      windowAt(g, 0.911, 0.2, 0.5, 0.12, 0.16, Math.PI / 2);
      // De poortdeur in een stenen omlijsting, met treden
      bx(g, 0.4, 0.4, 0.05, C.ashlar, 0.2, 0.06, 0.86);
      bx(g, 0.28, 0.34, 0.05, C.woodd, 0.2, 0.06, 0.872);
      if (detail) for (const y of [0.13, 0.3]) bx(g, 0.27, 0.022, 0.056, C.dmetal, 0.2, y, 0.873);
      chim(g, 0.72, 1.06, 0.34, 0.36, C.stoned);
      banner(g, -0.62, 0.9, 0.11, 0.18, 0.44);
      banner(g, -0.2, 0.9, 0.11, 0.18, 0.44);
      barrel(g, -0.3, 0.08, 0.74, 0.22);
      barrel(g, -0.52, 0.08, 0.68, 0.22);
      crate(g, -0.74, 0.08, 0.74, 0.2, 0.3);
      flagpole(g, -0.38, 1.53, -0.38, 0.95);
    } else if (a === 4) {
      // Gouden Eeuw: stadhuis van baksteen met banden van zandsteen, een trapgevel en een klokkentorentje
      const ZAND = '#cfc2a6';
      bx(g, 1.92, 0.08, 1.7, C.paving, 0, 0, -0.02);
      bx(g, 1.64, 0.94, 0.94, C.brick, 0, 0.06, -0.24);
      for (const y of [0.5, 0.97]) bx(g, 1.67, 0.035, 0.97, ZAND, 0, y, -0.24);
      gr(g, 1.76, 0.56, 1.1, C.slate, 0, 1.0, -0.24);
      windowGrid(
        g,
        { x: 0, z: 0.231 },
        [-0.68, -0.44, 0.44, 0.68],
        [0.14, 0.62],
        0.13,
        0.28,
        true,
        '#e6e0d2',
      );
      windowGrid(
        g,
        { x: 0.821, z: -0.24, ry: Math.PI / 2 },
        [-0.28, 0, 0.28],
        [0.14, 0.62],
        0.13,
        0.28,
        true,
        '#e6e0d2',
      );
      // Dakkapellen aan weerskanten van de voorgevel
      for (const x of [-0.56, 0.56]) {
        bx(g, 0.2, 0.2, 0.3, C.brick, x, 1.08, 0.06);
        gr(g, 0.34, 0.13, 0.27, C.slate, x, 1.28, 0.06, Math.PI / 2);
        windowAt(g, x, 1.11, 0.211, 0.1, 0.13, 0, false, '#e6e0d2');
      }
      // De voorbouw met de trapgevel
      bx(g, 0.66, 1.06, 0.44, C.brick, 0, 0.06, 0.34);
      for (const y of [0.5, 0.97]) bx(g, 0.69, 0.035, 0.47, ZAND, 0, y, 0.34);
      for (let i = 0; i < 4; i++) {
        const w = 0.66 - i * 0.155;
        bx(g, w, 0.15, 0.09, C.brick, 0, 1.12 + i * 0.15, 0.515);
        for (const e of [-1, 1])
          bx(g, 0.085, 0.028, 0.115, ZAND, e * (w / 2 - 0.035), 1.27 + i * 0.15, 0.515);
      }
      bx(g, 0.05, 0.14, 0.05, ZAND, 0, 1.72, 0.515);
      gr(g, 0.5, 0.5, 0.6, C.slate, 0, 1.12, 0.26, Math.PI / 2);
      windowGrid(g, { x: 0, z: 0.561 }, [-0.18, 0.18], [0.62], 0.14, 0.28, false, '#e6e0d2');
      windowAt(g, 0, 1.38, 0.561, 0.11, 0.17, 0, false, '#e6e0d2');
      clockFace(g, 0, 1.22, 0.562, 0.085);
      // Een hoge stoep met een dubbele deur en een zuiltje aan weerskanten
      bx(g, 0.52, 0.12, 0.2, C.ashlar, 0, 0, 0.64);
      steps(g, 0.36, 0.12, 0, 0.74, C.ashlar, 2);
      bx(g, 0.26, 0.34, 0.03, '#3f5145', 0, 0.12, 0.565);
      bx(g, 0.012, 0.34, 0.034, C.dark, 0, 0.12, 0.567);
      for (const e of [-0.17, 0.17]) cy(g, 0.026, 0.36, ZAND, e, 0.12, 0.6, 8);
      bx(g, 0.46, 0.05, 0.11, ZAND, 0, 0.48, 0.6);
      // Klokkentorentje met een koperen koepel en een vergulde bol
      bx(g, 0.34, 0.36, 0.34, C.white, 0, 1.4, -0.24);
      bx(g, 0.4, 0.04, 0.4, ZAND, 0, 1.75, -0.24);
      for (const [x, z] of [
        [-0.11, -0.11],
        [0.11, -0.11],
        [-0.11, 0.11],
        [0.11, 0.11],
      ])
        cy(g, 0.024, 0.22, C.white, x, 1.79, z - 0.24, 7);
      sp(g, 0.07, C.bronze, 0, 1.9, -0.24, 1);
      const dome = turned(
        'stadhuiskoepel',
        [
          [0.21, 0],
          [0.2, 0.05],
          [0.16, 0.14],
          [0.07, 0.24],
          [0.035, 0.32],
          [0.03, 0.42],
          [0, 0.52],
        ],
        12,
      );
      mk(dome, mat(painted('#6d8f80', C.metal)), g, 0, 2.01, -0.24, 1, 1, 1);
      sp(g, 0.035, '#c39a45', 0, 2.54, -0.24, 1);
      flagpole(g, 0.82, 0.08, 0.7, 1.35);
    } else if (a === 5) {
      // Industrie: een groot stadhuis van baksteen met een klokkentoren, hoge ramen en een zuilenportaal
      bx(g, 1.92, 0.07, 1.8, C.paving);
      bx(g, 1.82, 0.94, 0.86, C.brick, 0, 0.05, -0.32);
      bx(g, 1.86, 0.12, 0.9, C.ashlar, 0, 0.05, -0.32);
      for (const y of [0.52, 0.97]) bx(g, 1.87, 0.045, 0.91, C.ashlar, 0, y, -0.32);
      pr(g, 1.94, 0.42, 1.0, C.slate, 0, 1.01, -0.32);
      const bays = [-0.76, -0.54, -0.32, 0.32, 0.54, 0.76];
      windowGrid(g, { x: 0, z: 0.111 }, bays, [0.2, 0.62], 0.12, 0.28, false, '#ddd6c6');
      windowGrid(
        g,
        { x: 0.911, z: -0.32, ry: Math.PI / 2 },
        [-0.28, 0, 0.28],
        [0.2, 0.62],
        0.12,
        0.28,
        false,
        '#ddd6c6',
      );
      for (const x of [-0.43, 0.43, -0.89, 0.89]) bx(g, 0.05, 0.9, 0.035, C.ashlar, x, 0.07, 0.115); // pilasters
      for (const x of [-0.62, 0.62]) {
        bx(g, 0.2, 0.18, 0.24, C.ashlar, x, 1.02, 0.0);
        gr(g, 0.3, 0.12, 0.27, C.slate, x, 1.2, 0.0, Math.PI / 2);
        windowAt(g, x, 1.05, 0.121, 0.1, 0.12, 0, false, '#ddd6c6');
        chim(g, x * 1.2, 1.2, -0.5, 0.36, C.brick);
      }
      // De toren in het midden met een klok aan elke kant
      bx(g, 0.5, 1.62, 0.5, C.brick, 0, 0.05, 0.12);
      for (const y of [0.52, 0.97, 1.3]) bx(g, 0.53, 0.045, 0.53, C.ashlar, 0, y, 0.12);
      bx(g, 0.58, 0.06, 0.58, C.ashlar, 0, 1.66, 0.12);
      windowAt(g, 0, 0.62, 0.371, 0.2, 0.28, 0, false, '#ddd6c6');
      windowAt(g, 0, 1.06, 0.371, 0.14, 0.2, 0, false, '#ddd6c6');
      clockFace(g, 0, 1.5, 0.374, 0.12);
      clockFace(g, 0.254, 1.5, 0.12, 0.12, Math.PI / 2);
      for (const [x, z] of [
        [-0.24, -0.12],
        [0.24, -0.12],
        [-0.24, 0.36],
        [0.24, 0.36],
      ])
        pr(g, 0.09, 0.2, 0.09, C.ashlar, x, 1.72, z);
      pr(g, 0.5, 0.78, 0.5, painted('#6d8f80', C.slate), 0, 1.72, 0.12);
      cy(g, 0.012, 0.2, C.dmetal, 0, 2.48, 0.12, 5);
      // Portaal: treden, vier zuilen en een fronton
      for (let i = 0; i < 3; i++)
        bx(g, 0.78 - i * 0.06, 0.045, 0.44 - i * 0.07, C.ashlar, 0, 0.05 + i * 0.045, 0.58 - i * 0.035);
      for (const x of [-0.27, -0.13, 0.13, 0.27]) cy(g, 0.03, 0.4, C.ashlar, x, 0.18, 0.66, 10, 0.026);
      bx(g, 0.68, 0.06, 0.34, C.ashlar, 0, 0.58, 0.54);
      gr(g, 0.36, 0.15, 0.72, C.ashlar, 0, 0.64, 0.54, Math.PI / 2);
      bx(g, 0.2, 0.36, 0.03, '#4a3a2c', 0, 0.18, 0.375);
      flagpole(g, 0.84, 0.07, 0.72, 1.4);
    } else if (a === 6) {
      bx(g, 1.8, 0.15, 1.8, C.concrete);
      bx(g, 1.4, 1.6, 1.1, C.concrete, 0, 0.15, -0.15);
      for (let i = 0; i < 5; i++) bx(g, 1.42, 0.12, 1.12, GLASS, 0, 0.35 + i * 0.27, -0.15);
      bx(g, 1.44, 0.06, 1.14, '#9a9d97', 0, 1.75, -0.15);
      bx(g, 0.6, 0.4, 0.5, '#9a9d97', 0.45, 0.15, 0.55);
      bx(g, 0.7, 0.04, 0.6, C.dmetal, 0.45, 0.55, 0.55);
      for (const [x, z] of [
        [0.3, -0.4],
        [-0.3, -0.3],
      ])
        bx(g, 0.22, 0.14, 0.22, '#7d8287', x, 1.81, z);
      bx(g, 0.05, 0.6, 0.05, C.dmetal, -0.4, 1.75, -0.4);
      flagpole(g, 0.75, 0.15, 0.75, 1);
    } else if (a === 7) {
      cy(g, 0.95, 0.15, C.white, 0, 0, 0, 16);
      cy(g, 0.55, 1.9, C.white, 0, 0.15, 0, 12, 0.42);
      mk(gCyl(0.62, 0.62, 24), CYANM, g, 0, 1.2, 0, 1, 0.06, 1);
      sp(g, 0.45, '#d9e6ea', 0, 2.05, 0, 1, 0.7);
      cy(g, 0.025, 0.6, C.metal, 0, 2.3, 0, 5);
      mk(gTorus(0.95, 0.025, 4, 32), CYANM, g, 0, 0.15, 0, 1, 1, 1).rotation.x = Math.PI / 2;
      bx(g, 0.5, 0.02, 0.5, '#e8c84a', 0.55, 0.15, 0.5); // landingsplek voor drones
    } else {
      // Sterrentijdperk: een slanke witte naald met een zwevende paarse ring
      cy(g, 0.97, 0.12, '#c9cfdc', 0, 0, 0, 20);
      mk(gTorus(0.97, 0.025, 4, 32), VIOLETM, g, 0, 0.12, 0, 1, 1, 1).rotation.x = Math.PI / 2;
      cy(g, 0.55, 0.3, '#d3d8e4', 0, 0.12, 0, 10, 0.45);
      cy(g, 0.42, 2.3, C.white, 0, 0.42, 0, 8, 0.06);
      for (let k = 0; k < 3; k++) {
        const an = (k / 3) * TAU;
        bx(g, 0.06, 1.1, 0.4, '#c9cfdc', Math.sin(an) * 0.42, 0.12, Math.cos(an) * 0.42, an);
      }
      mk(gIco(0), VIOLETM, g, 0, 2.85, 0, 0.1, 0.18, 0.1);
      // Ring en losse stukken zweven om de toren en draaien langzaam rond
      const f = new T3.Group();
      f.position.y = 1.45;
      f.userData.spin = 0.35;
      const ring = mk(gTorus(0.62, 0.035, 6, 32), VIOLETM, f, 0, 0, 0, 1, 1, 1);
      ring.rotation.x = Math.PI / 2;
      for (let k = 0; k < 4; k++) {
        const an = (k / 4) * TAU;
        mk(
          gIco(0),
          mat('#e6e9f2', { m: 0.3, r: 0.4 }),
          f,
          Math.cos(an) * 0.8,
          0.25 * (k % 2),
          Math.sin(an) * 0.8,
          0.08,
          0.14,
          0.08,
        );
      }
      g.add(f);
    }
  },
};
