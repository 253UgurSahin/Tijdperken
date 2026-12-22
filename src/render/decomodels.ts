// De 3D-modellen van versiering: bloemperk, totem, waterput, tempel, standbeeld, fontein, tulpenveld, park en meer.
import * as T3 from 'three';
import { TAU } from '../config';
import { hash2 } from '../util/random';
import { bench } from './furniture';
import { pot, rock, stoneRing, turned } from './goods';
import { bush, flowers, hedge, yardTree } from './greens';
import { joined } from './joined';
import {
  bx,
  C,
  cn,
  cy,
  CYANM,
  detail,
  door,
  flame,
  GB,
  gCyl,
  gr,
  gTorus,
  mat,
  mergeStatic,
  mk,
  pr,
  sp,
  VIOLETM,
  WIN,
  wins,
} from './kit';
import { glassDome, PANEL } from './modernparts';
import type { ModelFn } from './modeltypes';
import { bronzeSoldier } from './statue';

/** Bloemkleuren zoals in een echte tuin: helder, maar niet fel. */
const BLOOMS = ['#b8473d', '#d9b04a', '#e6e0d0', '#8f5a94'];
const GILDED = '#c39a45';
/** Oud koper: groen uitgeslagen. */
const VERDIGRIS = '#6d8f80';

/** Plekken voor bloemen, door elkaar binnen een cirkel. */
function scattered(count: number, r: number, seed: number): [number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const out = r * Math.sqrt((i + 0.5) / count),
      a = i * 2.39996 + seed;
    return [
      Math.cos(a) * out + (hash2(i, seed, 62) - 0.5) * 0.04,
      Math.sin(a) * out + (hash2(i, seed, 63) - 0.5) * 0.04,
    ];
  });
}

/** Straaltjes water die vanaf hoogte `y` naar buiten vallen, tot `out` van het midden en `drop` omlaag. */
function waterJets(g: T3.Object3D, y: number, out: number, drop: number, rise: number, count: number): void {
  const jets = joined(`stralen${out.toFixed(2)}-${drop.toFixed(2)}-${count}`, j => {
    const STEPS = 6;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * TAU + 0.3;
      const at = (t: number): [number, number] => [out * t, rise * 4 * t * (1 - t) - drop * t * t];
      for (let i = 0; i < STEPS; i++) {
        const [x0, y0] = at(i / STEPS),
          [x1, y1] = at((i + 1) / STEPS),
          thick = 0.007 + 0.006 * (i / STEPS);
        // Een dun staafje van dit punt naar het volgende, schuin gelegd en om de as gedraaid
        j.add(
          gCyl(1, 1, 5),
          Math.cos(a) * x0,
          y0,
          Math.sin(a) * x0,
          thick,
          Math.hypot(x1 - x0, y1 - y0) * 1.1,
          thick,
          -a,
          0,
          -Math.atan2(x1 - x0, y1 - y0),
        );
      }
    }
  });
  mk(jets, mat('#c9d9dc'), g, 0, y, 0, 1, 1, 1).castShadow = false;
}

/** Bouwt het model van één versiering in groep g; `a` is het tijdperk van de speler. */
export const DECO_MODELS: Record<string, ModelFn> = {
  flowerbed(g) {
    cy(g, 0.4, 0.07, C.soil, 0, 0, 0, 12, 0.36);
    if (!detail) {
      sp(g, 0.3, C.leaf, 0, 0.08, 0, 0, 0.5);
      for (const [x, z, c] of [
        [0.15, 0.12, BLOOMS[0]],
        [-0.16, 0.05, BLOOMS[1]],
      ] as [number, number, string][])
        bx(g, 0.14, 0.05, 0.14, c, x, 0.18, z);
      return;
    }
    stoneRing(g, 'perkrand', 0.4, 17, 0.062);
    flowers(g, 'perk', scattered(58, 0.33, 2), BLOOMS, 0.065);
    bush(g, 0.1, 0, 0.13, 0, C.leafdark, 0.85);
  },
  totem(g) {
    stoneRing(g, 'totemvoet', 0.19, 9, 0.075);
    // Drie uitgesneden koppen boven elkaar, met verf die al wat verweerd is
    const paints = ['#8e4a38', '#a5843f', '#54736e'];
    cy(g, 0.12, 1.12, C.wood, 0, 0, 0, 8, 0.115);
    for (let k = 0; k < 3; k++) {
      const y = 0.1 + k * 0.35;
      cy(g, 0.132, 0.03, C.timber, 0, y, 0, 8);
      bx(g, 0.19, 0.055, 0.05, paints[k], 0, y + 0.07, 0.1); // mond
      cn(g, 0.032, 0.13, C.timber, 0, y + 0.13, 0.115, 4).rotation.x = -0.35; // neus
      for (const e of [-1, 1]) {
        sp(g, 0.028, '#d9cfb8', e * 0.052, y + 0.23, 0.1, 1); // ogen
        sp(g, 0.014, C.dark, e * 0.052, y + 0.23, 0.126, 0);
        bx(g, 0.07, 0.022, 0.03, paints[(k + 1) % 3], e * 0.055, y + 0.27, 0.105).rotation.z = e * 0.2;
      }
    }
    // Gespreide vleugels en een snavel bovenop
    for (const e of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const feather = bx(g, 0.3 - i * 0.05, 0.05, 0.03, paints[(i + 1) % 3], e * 0.2, 0.99 - i * 0.055, 0);
        feather.rotation.z = e * (0.22 - i * 0.1);
      }
    cn(g, 0.12, 0.12, C.timber, 0, 1.12, 0, 6);
  },
  well(g) {
    const ring = turned(
      'putrand',
      [
        [0.33, 0],
        [0.32, 0.28],
        [0.35, 0.29],
        [0.35, 0.35],
        [0.25, 0.35],
        [0.25, 0.2],
      ],
      16,
    );
    mk(ring, mat(C.stoned), g, 0, 0, 0, 1, 1, 1);
    cy(g, 0.25, 0.02, C.water, 0, 0.24, 0, 14);
    for (const e of [-1, 1]) {
      bx(g, 0.05, 0.56, 0.05, C.timber, e * 0.29, 0.33, 0);
      bx(g, 0.035, 0.2, 0.035, C.timber, e * 0.25, 0.74, 0).rotation.z = e * 0.7;
    }
    const axle = cy(g, 0.04, 0.6, C.wood, 0.3, 0.7, 0, 8); // as om het touw op te winden
    axle.rotation.z = Math.PI / 2;
    cy(g, 0.047, 0.16, C.hay, 0.08, 0.7, 0, 8).rotation.z = Math.PI / 2; // touw op de as
    bx(g, 0.02, 0.12, 0.02, C.timber, 0.34, 0.6, 0);
    bx(g, 0.07, 0.02, 0.02, C.timber, 0.37, 0.6, 0);
    cy(g, 0.006, 0.24, C.hay, 0, 0.46, 0, 4); // touw
    cy(g, 0.05, 0.09, C.wood, 0, 0.39, 0, 8, 0.062); // emmer
    gr(g, 0.8, 0.26, 0.56, C.shingle, 0, 0.88, 0);
    if (detail) pot(g, 0.36, 0, 0.3, 0.15);
  },
  temple(g, a) {
    if (a <= 2) {
      // Een stenen tempel op een trapvormig voetstuk, met zuilen, een puntdak en een altaar met vuur
      for (let k = 0; k < 3; k++)
        bx(g, 1.84 - k * 0.18, 0.08, 1.84 - k * 0.18, k ? C.ashlar : C.stoned, 0, k * 0.08, 0);
      bx(g, 0.66, 0.66, 0.84, C.plaster, 0, 0.24, -0.05); // de binnenruimte
      bx(g, 0.24, 0.44, 0.02, C.dark, 0, 0.24, 0.372); // deuropening
      for (const e of [-1, 1]) bx(g, 0.04, 0.46, 0.04, C.ashlar, e * 0.14, 0.24, 0.38);
      bx(g, 0.34, 0.05, 0.05, C.ashlar, 0, 0.69, 0.38);
      // Zuilen: iets smaller naar boven, met een voet en een kapiteel, rondom
      const column = turned(
        'zuil',
        [
          [0.095, 0],
          [0.095, 0.03],
          [0.068, 0.05],
          [0.07, 0.2],
          [0.056, 0.6],
          [0.075, 0.63],
          [0.09, 0.65],
          [0.09, 0.69],
          [0, 0.69],
        ],
        detail ? 14 : 6,
      );
      const spots: [number, number][] = [];
      for (const z of [-0.6, 0.6]) for (const x of [-0.6, -0.2, 0.2, 0.6]) spots.push([x, z]);
      for (const x of [-0.6, 0.6]) for (const z of [-0.2, 0.2]) spots.push([x, z]);
      const columns = joined('zuilenrij' + (detail ? 1 : 0), j => {
        for (const [x, z] of spots) j.add(column, x, 0, z);
      });
      mk(columns, mat('#d3c9b4'), g, 0, 0.24, 0, 1, 1, 1);
      bx(g, 1.42, 0.08, 1.42, C.ashlar, 0, 0.93, 0); // balk op de zuilen
      bx(g, 1.48, 0.035, 1.48, '#d3c9b4', 0, 1.01, 0);
      gr(g, 1.46, 0.34, 1.52, C.tile, 0, 1.045, 0, Math.PI / 2); // puntdak met de voorgevel naar voren
      bx(g, 0.26, 0.14, 0.2, C.ashlar, 0, 0.24, 0.78); // altaar voor de trap
      bx(g, 0.3, 0.03, 0.24, C.stoned, 0, 0.38, 0.78);
      flame(g, 0, 0.4, 0.78, 0.8);
      for (const e of [-1, 1]) pot(g, e * 0.8, 0.08, 0.8, 0.2);
    } else {
      // Later: een kapel met een leien dak, steunberen, een klokkentoren en een rond raam boven de deur
      bx(g, 0.9, 0.66, 1.5, C.stone, -0.25, 0, 0);
      gr(g, 1.56, 0.5, 1.02, C.slate, -0.25, 0.66, 0, Math.PI / 2);
      for (const z of [-0.55, 0, 0.55])
        for (const e of [-1, 1]) {
          bx(g, 0.09, 0.5, 0.1, C.stoned, -0.25 + e * 0.48, 0, z);
          pr(g, 0.1, 0.1, 0.12, C.stoned, -0.25 + e * 0.47, 0.5, z);
        }
      door(g, 0.9, 1.5, 0.22, 0.38, '#4a3a2c', -0.25);
      cn(g, 0.13, 0.12, C.ashlar, -0.25, 0.42, 0.76, 4);
      cy(g, 0.15, 0.03, C.ashlar, -0.25, 0.8, 0.745, 14).rotation.x = Math.PI / 2;
      cy(g, 0.115, 0.03, WIN, -0.25, 0.8, 0.755, 14).rotation.x = Math.PI / 2; // rond raam in de voorgevel
      wins(g, 0.9, 1.5, 0.26, 0.3, 3, -0.25, 0, 0.09);
      bx(g, 0.46, 1.3, 0.46, C.stone, 0.55, 0, -0.45); // klokkentoren
      for (const y of [0.66, 1.28]) bx(g, 0.5, 0.05, 0.5, C.stoned, 0.55, y, -0.45);
      for (const e of [-0.09, 0.09]) {
        bx(g, 0.09, 0.24, 0.02, C.dark, 0.55 + e, 0.96, -0.22); // galmgaten
        bx(g, 0.02, 0.24, 0.09, C.dark, 0.78, 0.96, -0.45 + e);
      }
      pr(g, 0.54, 0.8, 0.54, C.slate, 0.55, 1.33, -0.45);
      cy(g, 0.012, 0.24, C.dmetal, 0.55, 2.1, -0.45, 4); // spits bovenop
      bx(g, 0.1, 0.02, 0.012, C.dmetal, 0.55, 2.24, -0.45);
    }
  },
  statue(g) {
    bx(g, 0.7, 0.07, 0.7, C.stoned);
    bx(g, 0.58, 0.07, 0.58, C.ashlar, 0, 0.07, 0);
    bx(g, 0.4, 0.42, 0.4, C.ashlar, 0, 0.14, 0); // sokkel
    bx(g, 0.47, 0.04, 0.47, C.ashlar, 0, 0.54, 0);
    bx(g, 0.43, 0.03, 0.43, C.stoned, 0, 0.58, 0);
    bx(g, 0.22, 0.1, 0.014, '#6d5a3c', 0, 0.3, 0.2); // bronzen naambord
    if (!detail) {
      cy(g, 0.11, 0.42, '#7d6440', 0, 0.61, 0, 6, 0.07);
      sp(g, 0.07, '#7d6440', 0, 1.1, 0);
      return;
    }
    bronzeSoldier(g, 'warrior', 0, 0.61, 0, 1.3);
  },
  fountain(g) {
    const basin = turned(
      'bassin',
      [
        [0.47, 0],
        [0.47, 0.04],
        [0.43, 0.06],
        [0.44, 0.15],
        [0.48, 0.17],
        [0.48, 0.2],
        [0.4, 0.2],
        [0.39, 0.08],
      ],
      detail ? 28 : 10,
    );
    mk(basin, mat(C.ashlar), g, 0, 0, 0, 1, 1, 1);
    cy(g, 0.4, 0.02, C.water, 0, 0.13, 0, 16);
    const stem = turned(
      'fonteinpilaar',
      [
        [0.13, 0.1],
        [0.13, 0.18],
        [0.07, 0.22],
        [0.055, 0.34],
        [0.08, 0.46],
        [0.05, 0.5],
        [0.21, 0.58],
        [0.235, 0.62],
        [0.235, 0.645],
        [0.19, 0.645],
        [0.17, 0.6],
      ],
      detail ? 18 : 8,
    );
    mk(stem, mat(C.ashlar), g, 0, 0, 0, 1, 1, 1);
    cy(g, 0.195, 0.015, C.water, 0, 0.615, 0, 14);
    cy(g, 0.028, 0.1, C.ashlar, 0, 0.62, 0, 8, 0.018);
    if (!detail) return;
    waterJets(g, 0.71, 0.14, 0.09, 0.09, 5);
    waterJets(g, 0.625, 0.34, 0.47, 0.03, 8);
  },
  tulips(g) {
    bx(g, 1.92, 0.05, 1.92, C.soil);
    // Zes banen in één kleur, zoals op een bollenveld
    const rows = ['#a83a33', '#cfa23d', '#ddd6c6', '#7b4b7e', '#c2674a', '#b98aa0'];
    rows.forEach((c, r) => {
      const z = -0.76 + r * 0.304;
      if (!detail) {
        // Van ver mengt het oog bloem, blad en aarde: twee smalle, wat doffere strepen op een groene rij
        bx(g, 1.76, 0.06, 0.2, C.leafdark, 0, 0.04, z);
        const soft = '#' + new T3.Color(c).lerp(new T3.Color(C.leafdark), 0.35).getHexString();
        for (const e of [-0.055, 0.055]) bx(g, 1.74, 0.05, 0.04, soft, 0, 0.08, z + e);
        return;
      }
      const spots: [number, number][] = [];
      for (let line = 0; line < 3; line++)
        for (let k = 0; k < 23; k++)
          spots.push([
            -0.84 + k * 0.0765 + (line % 2) * 0.038 + (hash2(k, line, r) - 0.5) * 0.02,
            z + (line - 1) * 0.066 + (hash2(k, line, r + 9) - 0.5) * 0.02,
          ]);
      flowers(g, 'tulpen' + r, spots, [c], 0.045, 1.2, true);
    });
    bx(g, 0.035, 0.34, 0.035, C.timber, 0.92, 0, 0.92); // bordje met de naam van de kweker
    bx(g, 0.24, 0.13, 0.02, C.cutwood, 0.92, 0.26, 0.935);
  },
  bandstand(g) {
    cy(g, 0.47, 0.14, C.ashlar, 0, 0, 0, 8);
    cy(g, 0.49, 0.03, C.stoned, 0, 0.13, 0, 8);
    const iron = joined('muziektent' + (detail ? 1 : 0), j => {
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * TAU,
          x = Math.cos(a) * 0.42,
          z = Math.sin(a) * 0.42;
        j.add(gCyl(0.014, 0.018, 6), x, 0.15, z, 1, 0.55, 1);
        if (k === 1 || !detail) continue; // (daar is de opgang)
        // Een laag hekje tussen de palen, met spijltjes
        const b = ((k + 1) / 8) * TAU,
          mx = Math.cos(b) * 0.39,
          mz = Math.sin(b) * 0.39;
        for (const y of [0.19, 0.31]) j.add(GB, mx, y, mz, 0.3, 0.014, 0.014, -b + Math.PI / 2);
        for (let i = -2; i <= 2; i++)
          j.add(GB, mx - Math.sin(b) * i * 0.052, 0.19, mz + Math.cos(b) * i * 0.052, 0.008, 0.12, 0.008);
      }
    });
    mk(iron, mat('#d9d6cc'), g, 0, 0, 0, 1, 1, 1);
    cy(g, 0.53, 0.05, '#d9d6cc', 0, 0.68, 0, 8);
    cn(g, 0.56, 0.2, VERDIGRIS, 0, 0.73, 0, 8);
    cn(g, 0.3, 0.26, VERDIGRIS, 0, 0.83, 0, 8);
    sp(g, 0.035, GILDED, 0, 1.1, 0, 1);
    cy(g, 0.075, 0.09, '#7c4a3a', 0.12, 0.16, 0.05, 12); // trommel
    cy(g, 0.078, 0.012, '#d9cdb4', 0.12, 0.25, 0.05, 12);
    bx(g, 0.09, 0.02, 0.09, C.wood, -0.14, 0.26, -0.06);
    for (const e of [-0.03, 0.03]) bx(g, 0.012, 0.1, 0.07, C.timber, -0.14 + e, 0.16, -0.06);
  },
  park(g) {
    bx(g, 1.94, 0.045, 1.94, C.grass);
    // Een slingerend grindpad en een vijver met een rand van keien
    for (const [x, z, long, turn] of [
      [-0.62, -0.12, 0.72, 0.35],
      [-0.02, -0.3, 0.66, 0.05],
      [0.62, -0.24, 0.72, -0.25],
    ])
      bx(g, long, 0.05, 0.17, C.gravel, x, 0, z, turn);
    cy(g, 0.4, 0.05, C.water, 0.38, 0.003, 0.42, 18);
    if (detail) {
      const rim = new T3.Group();
      stoneRing(rim, 'vijverrand', 0.41, 19, 0.06);
      const keien = rim.children[0];
      keien.position.set(0.38, 0.03, 0.42);
      g.add(keien);
    }
    yardTree(g, -0.62, -0.66, 0.82, 0.33);
    yardTree(g, 0.62, -0.68, 0.72, 0.29, '#66793a');
    yardTree(g, -0.68, 0.36, 0.68, 0.28, '#56692f');
    hedge(g, 0.5, 0.14, 0.12, -0.08, 0.04, -0.84);
    bench(g, -0.2, 0.045, 0.2, 0);
    if (detail) {
      const bed = scattered(26, 0.17, 5).map(([x, z]): [number, number] => [x - 0.62, z * 0.6 + 0.8]);
      flowers(g, 'parkperk', bed, BLOOMS, 0.045);
      bush(g, 0.1, 0.84, 0.12, 0.05, C.leafdark);
      bush(g, 0.08, 0.86, 0.1, 0.84);
    }
  },
  hologram(g) {
    // Een lage ronde bak met een projector; erboven draait een wereldbol van licht
    cy(g, 0.46, 0.05, C.concrete, 0, 0, 0, 20);
    cy(g, 0.4, 0.1, PANEL.white, 0, 0.04, 0, 20);
    cy(g, 0.33, 0.012, C.water, 0, 0.136, 0, 18);
    cy(g, 0.17, 0.12, PANEL.dark, 0, 0.05, 0, 14, 0.1);
    cy(g, 0.07, 0.014, CYANM, 0, 0.168, 0, 12);
    const globe = new T3.Group();
    globe.position.y = 0.56;
    globe.userData.spin = 0.5;
    sp(globe, 0.17, mat('#8fdcea', { t: 1, o: 0.3, r: 0.1 }), 0, 0, 0, 1).castShadow = false;
    // Lengte- en breedtecirkels van dunne lijntjes licht
    for (let k = 0; k < (detail ? 4 : 2); k++)
      mk(gTorus(0.2, 0.004, 4, 28), CYANM, globe, 0, 0, 0, 1, 1, 1).rotation.y = (k / 4) * Math.PI;
    for (const y of detail ? [-0.1, 0, 0.1] : [0]) {
      const r = Math.sqrt(1 - (y / 0.2) ** 2);
      mk(gTorus(0.2, 0.004, 4, 28), CYANM, globe, 0, y, 0, r, r, 1).rotation.x = Math.PI / 2;
    }
    mergeStatic(globe);
    g.add(globe);
  },
  stargarden(g) {
    // Een tuin onder een glazen koepel, met planten die nergens anders groeien
    bx(g, 1.9, 0.06, 1.9, C.paving);
    cy(g, 0.88, 0.1, PANEL.white, 0, 0.02, 0, 24);
    cy(g, 0.8, 0.012, C.grass, 0, 0.115, 0, 24);
    mk(gTorus(0.885, 0.008, 4, 40), VIOLETM, g, 0, 0.1, 0, 1, 1, 1).rotation.x = Math.PI / 2;
    cy(g, 0.24, 0.008, C.water, 0.26, 0.127, 0.3, 14);
    bx(g, 0.16, 0.01, 1.2, C.gravel, -0.14, 0.12, 0.1, 0.5);
    for (const [x, z, tall] of [
      [-0.36, -0.26, 1],
      [0.14, -0.4, 1.2],
      [-0.42, 0.3, 0.8],
    ])
      yardTree(g, x, z, 0.5 * tall, 0.16 * tall);
    for (const [x, z, c] of [
      [0.42, -0.1, '#6b5a86'],
      [0.05, 0.56, '#80526a'],
      [-0.6, 0.02, '#4f7a72'],
      [0.52, 0.28, C.leafdark],
    ] as [number, number, string][])
      bush(g, 0.1, x, 0.19, z, c);
    if (detail) {
      const bed = scattered(20, 0.2, 8).map(([x, z]): [number, number] => [x + 0.02, z - 0.02]);
      flowers(g, 'sterrentuin', bed, ['#8a6fc0', '#c9c4dc', '#5f9ab0'], 0.12);
    }
    glassDome(g, 0, 0.11, 0, 0.8, 0.78);
  },
  campfire(g) {
    stoneRing(g, 'vuurring', 0.2, 10, 0.07);
    cy(g, 0.17, 0.02, C.coal, 0, 0, 0, 10);
    // Houtblokken schuin tegen elkaar
    const wood = joined('brandhout', j => {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + 0.2;
        j.add(gCyl(0.8, 1, 6), Math.cos(a) * 0.14, 0.01, Math.sin(a) * 0.14, 0.022, 0.2, 0.022, -a, 0, 0.75);
      }
    });
    mk(wood, mat(C.log), g, 0, 0, 0, 1, 1, 1);
    // Boomstammen om op te zitten
    for (const [x, z, turn] of [
      [0.02, 0.38, 0.1],
      [-0.38, -0.02, 1.7],
    ]) {
      const seat = cy(g, 0.055, 0.34, C.log, x, 0.05, z, 8);
      seat.rotation.set(0, turn, Math.PI / 2, 'YXZ');
      seat.position.x += Math.cos(turn) * 0.17;
      seat.position.z -= Math.sin(turn) * 0.17;
    }
    if (detail) rock(g, 0.34, 0.02, -0.28, 0.08);
    flame(g, 0, 0.03, 0, 1.1);
  },
  lantern(g) {
    // Een houten paal met een haak en een lantaarn van ijzer en glas
    cy(g, 0.032, 1.12, C.timber, 0, 0, 0, 7);
    bx(g, 0.24, 0.028, 0.028, C.timber, 0.09, 1.04, 0);
    const brace = bx(g, 0.02, 0.17, 0.02, C.timber, 0.012, 0.9, 0);
    brace.rotation.z = -0.75;
    if (detail) stoneRing(g, 'lantaarnvoet', 0.06, 5, 0.05);
    cy(g, 0.005, 0.05, C.dmetal, 0.17, 0.99, 0, 4);
    cy(g, 0.055, 0.015, C.dmetal, 0.17, 0.83, 0, 8);
    for (const [x, z] of [
      [-0.035, -0.035],
      [0.035, -0.035],
      [-0.035, 0.035],
      [0.035, 0.035],
    ])
      bx(g, 0.008, 0.12, 0.008, C.dmetal, 0.17 + x, 0.84, z);
    cn(g, 0.07, 0.05, C.dmetal, 0.17, 0.95, 0, 8);
    flame(g, 0.17, 0.84, 0, 0.32, false);
  },
  streetlamp(g) {
    // Een gietijzeren straatlamp met een voet, een sierring en een gebogen arm
    const post = turned(
      'lantaarnpaal',
      [
        [0.06, 0],
        [0.055, 0.05],
        [0.03, 0.09],
        [0.022, 0.2],
        [0.027, 0.22],
        [0.018, 0.25],
        [0.013, 1.2],
        [0.02, 1.22],
        [0, 1.25],
      ],
      8,
    );
    mk(post, mat(C.dmetal), g, 0, 0, 0, 1, 1, 1);
    bx(g, 0.24, 0.016, 0.016, C.dmetal, 0.12, 1.21, 0);
    bx(g, 0.012, 0.15, 0.012, C.dmetal, 0.06, 1.09, 0).rotation.z = -0.7;
    cn(g, 0.075, 0.05, C.dmetal, 0.22, 1.17, 0, 8);
    const l = cy(g, 0.045, 0.06, '#fff2c4', 0.22, 1.115, 0, 8, 0.055);
    l.material = mat('#fff2c4', { e: '#fff2c4', ei: 0.2 });
    l.userData.lamp = 1;
  },
};
