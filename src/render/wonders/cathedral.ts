// De Dom van Utrecht: de losse toren (achter) en de kerk met steunbogen en glas-in-lood (voor), op het Domplein.
import * as T3 from 'three';
import { TAU } from '../../config';
import { hash2 } from '../../util/random';
import { bench, clockFace } from '../furniture';
import { yardTree } from '../greens';
import { beam } from '../ironworks';
import { joined, type Joined } from '../joined';
import { C, GB, WIN, bx, cn, cy, detail, gCyl, gIco, mat, mk, painted } from '../kit';
import { Wall, archEdge, pinnacle, quad, type Arch } from './walls';

const STONE = painted('#aa9d86', C.ashlar),
  TRIM = painted('#beb29b', C.ashlar),
  GOLD = painted('#c39a45', C.bronze);
/** De kleuren van het glas-in-lood. Er schijnt licht doorheen, ook 's avonds. */
const GLASSES = ['#7d2b28', '#2d4a80', '#a87b2c', '#3a6a4a'].map(c => mat(c, { e: c, ei: 0.45, r: 0.3 }));

// ---- Glas-in-lood ----

/** Een raam met glas-in-lood: waar het zit, waar het heen kijkt, en de vorm van de boog. */
interface Stained {
  x: number;
  y: number;
  z: number;
  ry: number;
  arch: Arch;
  across: number;
  up: number;
}
/** Vul alle ramen met kleine gekleurde ruitjes. Tussen de ruitjes zie je het donkere lood. */
function stainedGlass(g: T3.Object3D, name: string, windows: Stained[]): void {
  GLASSES.forEach((glass, colour) => {
    const shape = joined(`${name}-glas${colour}`, j => {
      windows.forEach(({ x, y, z, ry, arch, across, up }, nr) => {
        const wall = new Wall(j, x, y, z, ry),
          edge = archEdge(arch),
          foot = arch.foot ?? 0,
          top = Math.max(...edge.map(([, v]) => v)),
          w = arch.wide / across,
          h = (top - foot) / up;
        for (let a = 0; a < across; a++)
          for (let b = 0; b < up; b++) {
            const u = -arch.wide / 2 + (a + 0.5) * w,
              v = foot + (b + 0.5) * h;
            // (boven de ronding valt een ruitje weg)
            const side = edge.find(([eu]) => eu >= -Math.abs(u) - w * 0.3);
            if (v + h * 0.4 > arch.spring && side && v + h * 0.3 > side[1]) continue;
            if (Math.floor(hash2(a + nr * 11, b, 17) * GLASSES.length) !== colour) continue;
            wall.flat(u - w * 0.4, v - h * 0.42, u + w * 0.4, v + h * 0.42, -arch.deep + 0.004);
          }
      });
    });
    if (shape.attributes.position.count) mk(shape, glass, g, 0, 0, 0, 1, 1, 1).castShadow = false;
  });
}

// ---- De toren ----

const TX = -0.68,
  TZ = -0.66;
/** Eén verdieping van de toren: vier muren met hoge nissen, steunberen op de hoeken en een balustrade bovenop. */
function stage(j: Joined, trim: Joined, wide: number, y: number, high: number): void {
  for (let side = 0; side < 4; side++) {
    const ry = (side * Math.PI) / 2,
      half = wide / 2;
    for (const u of [-wide / 4, wide / 4]) {
      const wall = new Wall(j, TX, y, TZ, ry),
        [x, , z] = wall.at([u, 0, half]);
      const niche: Arch = {
        wide: wide * 0.27,
        foot: high * 0.14,
        spring: high * 0.66,
        deep: 0.05,
        pointed: true,
        steps: detail ? 8 : 2,
      };
      new Wall(j, x, y, z, ry).arched(half, high, niche, 0.3);
      if (!detail) continue;
      // Stijlen in de nis, en een smalle lijst eromheen
      const bars = new Wall(trim, x, y, z, ry);
      for (const e of [-0.33, 0, 0.33])
        bars.flat(e * niche.wide - 0.006, high * 0.14, e * niche.wide + 0.006, high * 0.76, -0.03);
      bars.flat(-niche.wide / 2, high * 0.44, niche.wide / 2, high * 0.46, -0.028);
      bars.ledge(-niche.wide / 2 - 0.02, high * 0.11, niche.wide / 2 + 0.02, high * 0.14, 0.018);
    }
    const [x, , z] = new Wall(j, TX, y, TZ, ry).at([0, 0, half]);
    const edge = new Wall(trim, x, y, z, ry);
    // Steunberen: onderaan breder dan boven
    for (const e of [-1, 1]) {
      const u = e * (half - 0.03);
      edge.ledge(u - 0.05, 0, u + 0.05, high * 0.5, 0.055);
      edge.ledge(u - 0.04, high * 0.5, u + 0.04, high, 0.035);
    }
    edge.ledge(-half - 0.05, high - 0.03, half + 0.05, high + 0.02, 0.06, 1.05);
    edge.ledge(-half, 0, half, 0.05, 0.03);
    if (!detail) continue;
    // De balustrade
    edge.ledge(-half - 0.04, high + 0.09, half + 0.04, high + 0.105, 0.05);
    for (let k = 0; k <= 12; k++) {
      const u = -half - 0.03 + ((wide + 0.06) * k) / 12;
      edge.flat(u - 0.008, high + 0.02, u + 0.008, high + 0.09, 0.045);
    }
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      pinnacle(trim, TX + sx * (wide / 2 + 0.02), y + high + 0.02, TZ + sz * (wide / 2 + 0.02), 0.055);
}

/** De achthoekige lantaarn: acht hoge open bogen, met een kroon van torentjes erboven. */
function lantern(j: Joined, trim: Joined, y: number): void {
  const R = 0.3,
    HIGH = 0.72,
    wide = 2 * R * Math.tan(Math.PI / 8);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU,
      x = TX + Math.sin(a) * R,
      z = TZ + Math.cos(a) * R;
    const open: Arch = {
      wide: wide * 0.58,
      foot: 0.1,
      spring: 0.47,
      deep: 0.07,
      pointed: true,
      steps: detail ? 8 : 2,
    };
    new Wall(j, x, y, z, a).arched(wide, HIGH, open, 0.16);
    const edge = new Wall(trim, x, y, z, a);
    edge.ledge(-wide / 2 - 0.02, HIGH - 0.03, wide / 2 + 0.02, HIGH + 0.02, 0.04, 1.05);
    if (detail) {
      edge.flat(-0.006, 0.1, 0.006, 0.6, -0.03);
      edge.flat(-wide * 0.29, 0.33, wide * 0.29, 0.345, -0.028);
    }
    // Slanke steunberen op de hoeken, elk met een spits
    const c = a + TAU / 16,
      out = R / Math.cos(Math.PI / 8) + 0.02;
    trim.add(GB, TX + Math.sin(c) * out, y, TZ + Math.cos(c) * out, 0.05, HIGH + 0.02, 0.07, c);
    pinnacle(trim, TX + Math.sin(c) * out, y + HIGH + 0.02, TZ + Math.cos(c) * out, 0.045, c);
  }
}

function tower(g: T3.Object3D): void {
  const name = 'domtoren' + (detail ? 1 : 0);
  const LOW = 1.16,
    MIDDLE = 0.86,
    top = 0.05 + LOW + 0.03 + MIDDLE + 0.03;
  // (twee kleuren steen, dus twee vormen; beide in één keer opgebouwd)
  let trimShape: T3.BufferGeometry | null = null;
  const body = joined(name, j => {
    trimShape = joined(name + '-lijsten', trim => {
      stage(j, trim, 0.94, 0.05, LOW);
      stage(j, trim, 0.74, 0.05 + LOW + 0.03, MIDDLE);
      lantern(j, trim, top);
    });
  });
  trimShape ??= joined(name + '-lijsten', () => undefined);
  mk(body, mat(STONE), g, 0, 0, 0, 1, 1, 1);
  mk(trimShape, mat(TRIM), g, 0, 0, 0, 1, 1, 1);
  // De omlopen achter de balustrades
  bx(g, 0.94, 0.03, 0.94, STONE, TX, 0.05 + LOW - 0.02, TZ);
  bx(g, 0.74, 0.03, 0.74, STONE, TX, top - 0.05, TZ);
  // De doorgang onder de toren, waar vroeger de wagens doorheen reden
  bx(g, 0.24, 0.3, 0.02, C.dark, TX, 0.05, TZ + 0.5);
  // De kroon: een lage achthoekige spits met een gouden haan
  cy(g, 0.32, 0.03, TRIM, TX, top + 0.74, TZ, 8);
  cy(g, 0.22, 0.13, STONE, TX, top + 0.76, TZ, 8);
  cn(g, 0.25, 0.4, C.slate, TX, top + 0.89, TZ, 8);
  cy(g, 0.008, 0.24, GOLD, TX, top + 1.26, TZ, 5);
  mk(gIco(1), mat(GOLD), g, TX, top + 1.34, TZ, 0.022, 0.022, 0.022);
  clockFace(g, TX, 0.05 + LOW + 0.74, TZ + 0.385, 0.1, 0);
  clockFace(g, TX + 0.385, 0.05 + LOW + 0.74, TZ, 0.1, Math.PI / 2);
}

// ---- De kerk ----

/** Het midden van de kerk, en de maten: van het hoge middenschip en van de lage zijbeuken ernaast. */
const CX = 0.34,
  CZ = 0.46,
  NAVE = { long: 1.24, half: 0.2, high: 0.98 },
  AISLE = { half: 0.4, high: 0.46 };
const BAYS = 5;

/** Een steunbeer met pinakel, en de boog waarmee hij het hoge middenschip steunt. */
function buttress(j: Joined, x: number, z: number, ry: number): void {
  const sn = Math.sin(ry),
    cs = Math.cos(ry),
    at = (out: number, y: number): [number, number, number] => [x + sn * out, y, z + cs * out];
  const [bx0, , bz0] = at(0.035, 0);
  j.add(GB, bx0, 0.04, bz0, 0.05, 0.36, 0.12, ry);
  j.add(GB, bx0, 0.4, bz0, 0.045, 0.24, 0.085, ry);
  pinnacle(j, bx0, 0.62, bz0, 0.045, ry);
  // De luchtboog: drie stukken die samen omhoog buigen naar de hoge muur
  const flight = detail
    ? [at(0.02, 0.6), at(-0.06, 0.72), at(-0.14, 0.79), at(-0.21, 0.82)]
    : [at(0.02, 0.6), at(-0.21, 0.82)];
  for (let k = 1; k < flight.length; k++) beam(j, flight[k - 1], flight[k], 0.03);
  if (detail) beam(j, at(0.02, 0.68), at(-0.21, 0.9), 0.02);
}

function church(g: T3.Object3D): void {
  const windows: Stained[] = [],
    west = CX - NAVE.long / 2,
    bayWide = NAVE.long / BAYS,
    steps = detail ? 8 : 2;
  const low: Arch = { wide: 0.13, foot: 0.12, spring: 0.28, deep: 0.03, pointed: true, steps },
    high: Arch = { wide: 0.12, foot: 0.04, spring: 0.17, deep: 0.03, pointed: true, steps };
  // Zijbeuk en hoge muur: aan elke kant vijf vakken met een spits raam
  const walls = joined('domkerk' + (detail ? 1 : 0), j => {
    for (const side of [1, -1]) {
      const ry = side > 0 ? 0 : Math.PI;
      for (let k = 0; k < BAYS; k++) {
        const x = west + (k + 0.5) * bayWide;
        new Wall(j, x, 0.04, CZ + side * AISLE.half, ry).arched(bayWide, AISLE.high, low, 0.12);
        new Wall(j, x, 0.66, CZ + side * NAVE.half, ry).arched(bayWide, NAVE.high - 0.62, high, 0.12);
      }
    }
    // Het koor: vijf kanten van een achthoek aan de oostkant, laag en hoog
    for (let k = 0; k < 5; k++) {
      const a = Math.PI / 2 + ((k - 2) * Math.PI) / 4,
        east = CX + NAVE.long / 2;
      for (const [half, y, tall, arch] of [
        [AISLE.half, 0.04, AISLE.high, low],
        [NAVE.half, 0.66, NAVE.high - 0.62, high],
      ] as [number, number, number, Arch][]) {
        const wide = 2 * half * Math.tan(Math.PI / 8);
        new Wall(j, east + Math.sin(a) * half, y, CZ + Math.cos(a) * half, a).arched(
          wide,
          tall,
          { ...arch, wide: Math.min(arch.wide, wide * 0.6) },
          0.12,
        );
      }
    }
    // De westgevel, en de twee armen van het dwarsschip met hun puntgevel
    new Wall(j, west, 0.04, CZ, -Math.PI / 2).flat(-AISLE.half, 0, AISLE.half, AISLE.high);
    new Wall(j, west, 0.04, CZ, -Math.PI / 2).flat(-NAVE.half, AISLE.high, NAVE.half, NAVE.high);
    for (const side of [1, -1]) {
      const z = CZ + side * 0.47,
        gable = new Wall(j, CX - 0.12, 0.04, z, side > 0 ? 0 : Math.PI);
      gable.arched(
        0.4,
        NAVE.high,
        { wide: 0.22, foot: 0.36, spring: 0.66, deep: 0.03, pointed: true, steps },
        0.12,
      );
      gable.face(
        [-0.2, NAVE.high, 0],
        [0.2, NAVE.high, 0],
        [0, NAVE.high + 0.36, 0],
        [0, NAVE.high + 0.36, 0],
      );
      for (const e of [-1, 1])
        new Wall(j, CX - 0.12 + e * 0.2, 0.04, CZ + side * 0.33, (e * Math.PI) / 2).flat(
          -0.14,
          0,
          0.14,
          NAVE.high,
        );
    }
  });
  mk(walls, mat(STONE), g, 0, 0, 0, 1, 1, 1);

  const trims = joined('domkerk-lijsten' + (detail ? 1 : 0), j => {
    for (const side of [1, -1]) {
      const ry = side > 0 ? 0 : Math.PI;
      for (let k = 0; k <= BAYS; k++) {
        const x = west + k * bayWide;
        if (Math.abs(x - (CX - 0.12)) > 0.22) buttress(j, x, CZ + side * AISLE.half, ry);
      }
      new Wall(j, CX, 0.04, CZ + side * AISLE.half, ry).ledge(
        -NAVE.long / 2,
        0.44,
        NAVE.long / 2,
        0.47,
        0.03,
      );
      new Wall(j, CX, 0.04, CZ + side * NAVE.half, ry).ledge(-NAVE.long / 2, 0.95, NAVE.long / 2, 0.99, 0.03);
      // De puntgevel van het dwarsschip: een rand langs het dak, twee pinakels en een portaal
      const z = CZ + side * 0.47,
        gable = new Wall(j, CX - 0.12, 0.04, z, ry);
      for (const e of [-1, 1]) {
        beam(j, gable.at([e * 0.22, NAVE.high - 0.02, 0.01]), gable.at([0, NAVE.high + 0.39, 0.01]), 0.03);
        const [px, , pz] = gable.at([e * 0.21, 0, 0]);
        j.add(GB, px, 0.04, pz, 0.07, NAVE.high - 0.02, 0.07);
        pinnacle(j, px, NAVE.high, pz, 0.06);
      }
      gable.arched(0.22, 0.27, { wide: 0.11, spring: 0.11, deep: 0.02, pointed: true, steps }, 0.1);
      gable.ledge(-0.13, 0.27, 0.13, 0.3, 0.04);
      if (detail) {
        // Maaswerk in het grote raam
        for (const e of [-0.055, 0, 0.055]) gable.flat(e - 0.005, 0.36, e + 0.005, 0.76, -0.018);
        gable.flat(-0.11, 0.55, 0.11, 0.565, -0.016);
      }
    }
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 2 + ((k - 2.5) * Math.PI) / 4,
        r = AISLE.half / Math.cos(Math.PI / 8);
      buttress(j, CX + NAVE.long / 2 + Math.sin(a) * r, CZ + Math.cos(a) * r, a);
    }
  });
  mk(trims, mat(TRIM), g, 0, 0, 0, 1, 1, 1);

  // De daken van leisteen: middenschip, dwarsschip, koor en de schuine daken van de zijbeuken
  const east = CX + NAVE.long / 2;
  cn(g, 0.235, 0.36, C.slate, east, 1.01, CZ, 8);
  const roofs = joined('domkerk-daken', j => {
    // De twee hoge daken: elk twee schuine vlakken met een nok erop
    for (const [x, half, wide, ry] of [
      [CX, NAVE.long / 2, NAVE.half + 0.03, 0],
      [CX - 0.12, 0.47, 0.21, Math.PI / 2],
    ])
      for (const turn of [0, Math.PI]) {
        const w = new Wall(j, x, 1.0, CZ, ry + turn);
        w.face([-half, 0, wide], [half, 0, wide], [half, 0.37, 0], [-half, 0.37, 0]);
        w.ledge(-half, 0.36, half, 0.385, 0.012, 0.8);
      }
    for (const side of [1, -1]) {
      const w = new Wall(j, CX, 0, CZ, side > 0 ? 0 : Math.PI),
        half = NAVE.long / 2;
      w.face(
        [-half, 0.5, AISLE.half + 0.02],
        [half, 0.5, AISLE.half + 0.02],
        [half, 0.68, NAVE.half],
        [-half, 0.68, NAVE.half],
      );
    }
    for (let k = 0; k < 5; k++) {
      const a = Math.PI / 2 + ((k - 2) * Math.PI) / 4,
        corner = (r: number, y: number, e: number): [number, number, number] => [
          east + Math.sin(a + (e * Math.PI) / 8) * r,
          y,
          CZ + Math.cos(a + (e * Math.PI) / 8) * r,
        ];
      quad(j, corner(0.45, 0.5, -1), corner(0.45, 0.5, 1), corner(0.215, 0.68, 1), corner(0.215, 0.68, -1));
    }
  });
  mk(roofs, mat(C.slate), g, 0, 0, 0, 1, 1, 1);
  // Het spitse torentje op de kruising
  cy(g, 0.055, 0.2, TRIM, CX - 0.12, 1.34, CZ, 8);
  cn(g, 0.07, 0.5, C.slate, CX - 0.12, 1.54, CZ, 8);
  cy(g, 0.006, 0.12, GOLD, CX - 0.12, 2.0, CZ, 4);
  bx(g, 0.05, 0.008, 0.008, GOLD, CX - 0.12, 2.07, CZ);

  // Het glas: aan de twee kanten die je meestal ziet in kleur, aan de achterkant gewoon donker
  if (!detail) return;
  for (let k = 0; k < BAYS; k++) {
    const x = west + (k + 0.5) * bayWide;
    windows.push({ x, y: 0.04, z: CZ + AISLE.half, ry: 0, arch: low, across: 4, up: 9 });
    windows.push({ x, y: 0.66, z: CZ + NAVE.half, ry: 0, arch: high, across: 4, up: 7 });
  }
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + ((k - 2) * Math.PI) / 4,
      put = (half: number, y: number, arch: Arch, up: number) =>
        windows.push({
          x: east + Math.sin(a) * half,
          y,
          z: CZ + Math.cos(a) * half,
          ry: a,
          arch: { ...arch, wide: Math.min(arch.wide, 1.2 * half * Math.tan(Math.PI / 8)) },
          across: 4,
          up,
        });
    put(AISLE.half, 0.04, low, 9);
    put(NAVE.half, 0.66, high, 7);
  }
  const big: Arch = { wide: 0.22, foot: 0.36, spring: 0.66, deep: 0.03, pointed: true, steps };
  windows.push({ x: CX - 0.12, y: 0.04, z: CZ + 0.47, ry: 0, arch: big, across: 7, up: 13 });
  stainedGlass(g, 'domkerk', windows);
}

export function cathedral(g: T3.Group): void {
  // Het Domplein: kinderkopjes met een rand van platte stenen
  bx(g, 2.95, 0.03, 2.95, C.cobble);
  bx(g, 1.2, 0.045, 1.2, C.paving, TX, 0, TZ);
  tower(g);
  church(g);
  // De lantaarns branden bij de ingang, en er staan bomen en banken op het plein
  for (const [x, z] of [
    [-0.08, 1.22],
    [0.52, 1.22],
  ]) {
    cy(g, 0.012, 0.34, C.dmetal, x, 0.03, z, 6);
    mk(gCyl(0.7, 1, 6), WIN, g, x, 0.37, z, 0.028, 0.06, 0.028).castShadow = false;
    cn(g, 0.04, 0.035, C.dmetal, x, 0.43, z, 6);
  }
  for (const [x, z, h] of [
    [-1.2, 0.5, 0.75],
    [-1.18, 1.16, 0.85],
    [-0.62, 1.2, 0.7],
    [0.3, -1.12, 0.85],
    [1.2, -1.05, 0.75],
    [0.82, -0.72, 0.65],
  ])
    yardTree(g, x, z, h, 0.24);
  bench(g, -0.9, 0.03, 0.8, 0.3);
  bench(g, 0.42, 0.03, -0.72, Math.PI);
}
