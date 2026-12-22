// De 3D-modellen van het stamhuis en stadhuis: voor elk tijdperk een eigen gebouw.
import * as T3 from 'three';
import { TAU } from '../config';
import { shield, skin, stakes, steps, timberFrame } from './furniture';
import { barrel, logs, pot, rock, stoneRing } from './goods';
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
  flagpole,
  gCyl,
  gIco,
  GLASS,
  gr,
  gTorus,
  mat,
  mk,
  paint,
  pr,
  sp,
  VIOLETM,
  WIN,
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
    } else if (a === 4) {
      // Gouden Eeuw: stadhuis van baksteen met witte randen, trapgevel en een klokkentorentje
      const wit = '#efe9dc';
      bx(g, 1.9, 0.1, 1.5, C.stoned, 0, 0, -0.05);
      bx(g, 1.6, 0.9, 0.9, C.brick, 0, 0.1, -0.15);
      for (const y of [0.1, 0.52, 0.98]) bx(g, 1.62, 0.05, 0.92, wit, 0, y, -0.15);
      gr(g, 1.62, 0.45, 0.95, C.slate, 0, 1.0, -0.15);
      // Voorbouw met de trapgevel
      bx(g, 0.62, 1.0, 0.45, C.brick, 0, 0.1, 0.35);
      for (let i = 0; i < 4; i++) {
        const w = 0.62 - i * 0.15;
        bx(g, w, 0.15, 0.08, C.brick, 0, 1.1 + i * 0.15, 0.54);
        bx(g, w + 0.04, 0.03, 0.1, wit, 0, 1.25 + i * 0.15, 0.54);
      }
      gr(g, 0.45, 0.55, 0.6, C.slate, 0, 1.1, 0.32, Math.PI / 2);
      // Ramen met witte kozijnen
      for (const y of [0.22, 0.62]) {
        for (const x of [-0.6, -0.4, 0.4, 0.6]) {
          bx(g, 0.14, 0.26, 0.02, wit, x, y, 0.305);
          bx(g, 0.09, 0.2, 0.02, WIN, x, y + 0.03, 0.315);
        }
        for (const z of [-0.45, -0.15, 0.15]) {
          bx(g, 0.02, 0.26, 0.14, wit, 0.805, y, z);
          bx(g, 0.02, 0.2, 0.09, WIN, 0.815, y + 0.03, z);
        }
        bx(g, 0.14, 0.26, 0.02, wit, 0, y + 0.18, 0.58);
        bx(g, 0.09, 0.2, 0.02, WIN, 0, y + 0.21, 0.59);
      }
      bx(g, 0.22, 0.32, 0.03, '#3b2a1a', 0, 0.1, 0.58);
      bx(g, 0.28, 0.04, 0.04, wit, 0, 0.42, 0.59);
      bx(g, 0.4, 0.05, 0.2, C.stone, 0, 0.05, 0.66);
      // Klokkentorentje met vergulde top
      bx(g, 0.3, 0.3, 0.3, C.brick, 0, 1.25, -0.2);
      cy(g, 0.15, 0.25, wit, 0, 1.55, -0.2, 8);
      cn(g, 0.18, 0.32, '#4f7a6a', 0, 1.8, -0.2, 8);
      sp(g, 0.05, mat('#e8c048', { m: 0.6, r: 0.3 }), 0, 2.14, -0.2);
      flagpole(g, 0.75, 0.1, 0.55, 1.0);
    } else if (a === 5) {
      bx(g, 1.8, 0.8, 1, C.brick, 0, 0, 0);
      bx(g, 1.82, 0.05, 1.02, '#d8cfbe', 0, 0.8, 0);
      gr(g, 1.9, 0.5, 1.15, C.slate, 0, 0.8, 0);
      bx(g, 0.45, 1.5, 0.45, C.brick, 0, 0, 0.35);
      pr(g, 0.55, 0.5, 0.55, C.slate, 0, 1.5, 0.35);
      bx(g, 0.26, 0.26, 0.02, '#f1ecdc', 0, 1.15, 0.585);
      wins(g, 1.8, 1, 0.4, 0.22, 5, 0, 0, 0.11);
      door(g, 0, 1.6, 0.3, 0.4, '#3b2a1a');
      bx(g, 0.5, 0.06, 0.2, C.stone, 0, 0, 0.85);
      for (const x of [-0.6, 0.6]) chim(g, x, 1.0, -0.2, 0.35, C.brick);
      flagpole(g, 0.7, 0.8, 0.3, 0.8);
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
