// Onderdelen van moderne gebouwen: glazen gevels, gevelpanelen, platte daken, balkons en apparaten op het dak.
import * as T3 from 'three';
import { TAU } from '../config';
import { turned } from './goods';
import { bush, hedge } from './greens';
import { beam, type Spot } from './ironworks';
import { joined } from './joined';
import { C, GB, GLASS, bx, cy, detail, gCyl, mat, mk, painted, sp } from './kit';
import { PANE } from './openings';

/** Een blok van een gebouw: het midden van de voet (x, y, z), en hoe breed, hoog en diep het is. */
export interface Block {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  ry?: number;
}

/** Geverfd staal en plaatwerk in rustige tinten. */
export const PANEL = {
  white: painted('#cfd0cc', C.metal),
  grey: painted('#a3a7a8', C.metal),
  dark: painted('#5c6265', C.metal),
  black: painted('#3f4447', C.metal),
  yellow: painted('#a8873e', C.metal),
  olive: painted('#6a6d4b', C.metal),
  red: painted('#8e4a3d', C.metal),
  green: painted('#5f7a5c', C.metal),
  blue: painted('#50687d', C.metal),
} as const;

/** Doe iets voor elk van de vier kanten van een blok: hoe breed die kant is, en een plek erop. */
function eachSide(
  b: Block,
  put: (wide: number, turn: number, at: (u: number, out?: number) => [number, number]) => void,
): void {
  for (let side = 0; side < 4; side++) {
    const turn = (side * Math.PI) / 2,
      cs = Math.cos(turn),
      sn = Math.sin(turn),
      wide = side % 2 ? b.d : b.w,
      deep = (side % 2 ? b.w : b.d) / 2;
    // `u` is opzij vanaf het midden, `out` hoe ver voor de muur
    put(wide, turn, (u, out = 0) => [cs * u + sn * (deep + out), -sn * u + cs * (deep + out)]);
  }
}
const sizeName = (b: Block) => `${b.w.toFixed(2)}x${b.h.toFixed(2)}x${b.d.toFixed(2)}`;

/**
 * Een glazen gevel rondom een blok: per verdieping ruiten van ongeveer `bay` breed, in een raster van dunne stijlen.
 * Elke ruit is los, zodat 's avonds niet het hele gebouw tegelijk aangaat.
 */
export function glassFacade(
  g: T3.Object3D,
  b: Block,
  floors: number,
  bay: number,
  frame: string = PANEL.dark,
  glass: T3.Material = GLASS,
): void {
  const ry = b.ry ?? 0,
    floorH = b.h / floors,
    cs = Math.cos(ry),
    sn = Math.sin(ry);
  bx(g, b.w - 0.02, b.h, b.d - 0.02, PANEL.black, b.x, b.y, b.z, ry);
  eachSide(b, (wide, turn, at) => {
    const n = detail ? Math.max(1, Math.round(wide / bay)) : 1;
    for (let f = 0; f < floors; f++)
      for (let k = 0; k < n; k++) {
        const [x, z] = at(-wide / 2 + (wide * (k + 0.5)) / n);
        mk(
          PANE,
          glass,
          g,
          b.x + cs * x + sn * z,
          b.y + f * floorH + 0.012,
          b.z - sn * x + cs * z,
          wide / n,
          floorH - 0.012,
          1,
          turn + ry,
        ).castShadow = false;
      }
  });
  const grid = joined(`gevel${sizeName(b)}-${floors}-${bay}-${detail ? 1 : 0}`, j => {
    if (!detail) {
      // Van ver: alleen de randen van de verdiepingen
      for (let f = 0; f <= floors; f++)
        j.add(GB, 0, Math.max(0, f * floorH - 0.014), 0, b.w + 0.02, 0.028, b.d + 0.02);
      return;
    }
    eachSide(b, (wide, turn, at) => {
      const n = Math.max(1, Math.round(wide / bay));
      for (let k = 0; k <= n; k++) {
        const [x, z] = at(-wide / 2 + (wide * k) / n);
        j.add(GB, x, 0, z, 0.013, b.h, 0.022, turn);
      }
      for (let f = 0; f <= floors; f++) {
        const [x, z] = at(0);
        j.add(GB, x, Math.max(0, f * floorH - 0.014), z, wide + 0.024, 0.028, 0.03, turn);
      }
    });
  });
  // (het blok erachter geeft al schaduw: het raster hoeft dat niet nog eens te doen)
  mk(grid, mat(frame), g, b.x, b.y, b.z, 1, 1, 1, ry).castShadow = false;
}

/** Naden tussen gevelplaten: een raster van dunne donkere lijnen, om de `across` en om de `up`. */
export function seams(g: T3.Object3D, b: Block, across: number, up: number, c: string = PANEL.dark): void {
  if (!detail) return;
  const lines = joined(`naden${sizeName(b)}-${across}-${up}`, j =>
    eachSide(b, (wide, turn, at) => {
      const n = Math.max(1, Math.round(wide / across)),
        rows = Math.max(1, Math.round(b.h / up));
      for (let k = 1; k < n; k++) {
        const [x, z] = at(-wide / 2 + (wide * k) / n);
        j.add(GB, x, 0, z, 0.007, b.h, 0.006, turn);
      }
      for (let r = 1; r < rows; r++) {
        const [x, z] = at(0);
        j.add(GB, x, (b.h * r) / rows, z, wide, 0.007, 0.006, turn);
      }
    }),
  );
  mk(lines, mat(c), g, b.x, b.y, b.z, 1, 1, 1, b.ry ?? 0).castShadow = false;
}

/** Een hal van gevelplaten met een plat dak: het blok zelf, de naden en de dakrand. */
export function panelHall(g: T3.Object3D, b: Block, c: string, across = 0.2, up = 0.2): void {
  bx(g, b.w, b.h, b.d, c, b.x, b.y, b.z, b.ry ?? 0);
  bx(g, b.w + 0.01, 0.05, b.d + 0.01, C.concrete, b.x, b.y, b.z, b.ry ?? 0);
  seams(g, b, across, up);
  flatRoof(g, b);
}

/** Een plat dak van grind op een blok, met een opstaande rand. */
export function flatRoof(g: T3.Object3D, b: Block, rim = 0.05, c: string = PANEL.dark): void {
  const top = b.y + b.h,
    ry = b.ry ?? 0;
  bx(g, b.w - 0.02, 0.014, b.d - 0.02, C.gravel, b.x, top, b.z, ry);
  const edge = joined(`dakrand${sizeName(b)}-${rim}`, j =>
    eachSide(b, (wide, turn, at) => {
      const [x, z] = at(0, -0.006);
      j.add(GB, x, -0.01, z, wide + 0.022, rim, 0.034, turn);
    }),
  );
  mk(edge, mat(c), g, b.x, top, b.z, 1, 1, 1, ry);
}

/** Een balkon van w breed: een betonnen plaat met een hek van spijlen. (x, z) is de plek op de muur, ry de kant. */
export function balcony(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  ry = 0,
  deep = 0.12,
): void {
  const sn = Math.sin(ry),
    cs = Math.cos(ry);
  bx(g, w, 0.022, deep, C.concrete, x + (sn * deep) / 2, y, z + (cs * deep) / 2, ry);
  if (!detail) {
    bx(g, w, 0.07, 0.014, PANEL.dark, x + sn * deep, y + 0.022, z + cs * deep, ry);
    return;
  }
  const rail = joined(`balkonhek${w.toFixed(2)}x${deep.toFixed(2)}`, j => {
    const n = Math.round(w / 0.03);
    for (let k = 0; k <= n; k++) j.add(GB, -w / 2 + (w * k) / n, 0, deep - 0.008, 0.006, 0.082, 0.006);
    for (const e of [-1, 1]) j.add(GB, (e * w) / 2, 0.076, deep / 2, 0.01, 0.01, deep);
    j.add(GB, 0, 0.076, deep - 0.008, w, 0.01, 0.012);
  });
  mk(rail, mat(PANEL.dark), g, x, y + 0.022, z, 1, 1, 1, ry).castShadow = false;
}

/** Een luchtkoeler op het dak: een kast met een ventilator erin. */
export function airUnit(g: T3.Object3D, x: number, y: number, z: number, s = 0.16, ry = 0): void {
  bx(g, s, s * 0.62, s * 0.8, PANEL.grey, x, y, z, ry);
  if (!detail) return;
  cy(g, s * 0.3, 0.01, C.dark, x, y + s * 0.62, z, 12);
  cy(g, s * 0.07, 0.016, PANEL.grey, x, y + s * 0.62, z, 6);
  const slats = joined('luchtrooster', j => {
    for (let k = 0; k < 4; k++)
      for (const e of [-1, 1]) j.add(GB, 0, 0.12 + k * 0.11, e * 0.4, 0.84, 0.05, 0.02);
  });
  mk(slats, mat(PANEL.dark), g, x, y, z, s, s, s, ry).castShadow = false;
}

/** Een schotelantenne met straal r op een voetje, die schuin omhoog kijkt naar de kant ry. */
export function dish(g: T3.Object3D, x: number, y: number, z: number, r: number, ry = 0.6, lift = 0.8): void {
  cy(g, r * 0.12, r * 1.1, PANEL.grey, x, y, z, 8);
  const bowl = turned(
    'schotel',
    [
      [0, 0],
      [0.5, 0.07],
      [0.85, 0.22],
      [1, 0.36],
      [0.97, 0.38],
      [0.8, 0.26],
      [0.46, 0.11],
      [0, 0.04],
    ],
    detail ? 18 : 9,
  );
  const o = mk(bowl, mat(PANEL.white), g, x, y + r * 1.1, z, r, r, r);
  o.rotation.set(lift, ry, 0, 'YXZ');
  if (!detail) return;
  const arm = joined('schotelarm', j => {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU;
      beam(j, [Math.cos(a) * 0.8, 0.24, Math.sin(a) * 0.8], [0, 0.85, 0], 0.03);
    }
    j.add(gCyl(1, 1, 8), 0, 0.78, 0, 0.07, 0.14, 0.07);
  });
  mk(arm, mat(PANEL.dark), g, x, y + r * 1.1, z, r, r, r).rotation.set(lift, ry, 0, 'YXZ');
}

/** Een slanke antennemast met dwarsstangen. */
export function antenna(g: T3.Object3D, x: number, y: number, z: number, h: number): void {
  cy(g, 0.012, h, PANEL.grey, x, y, z, 6, 0.005);
  if (!detail) return;
  for (const t of [0.45, 0.6, 0.75])
    bx(g, 0.12 * (1.2 - t), 0.006, 0.006, PANEL.grey, x, y + h * t, z, t * 5);
}

/** Een betonnen bak met een haagje of struiken. */
export function planter(g: T3.Object3D, x: number, z: number, w: number, d: number, y = 0): void {
  bx(g, w, 0.07, d, C.concrete, x, y, z);
  if (Math.min(w, d) > 0.16) {
    bx(g, w - 0.03, 0.012, d - 0.03, C.soil, x, y + 0.066, z);
    bush(g, Math.min(w, d) * 0.42, x, y + 0.13, z, C.leaf, 0.9);
  } else hedge(g, w - 0.02, 0.08, d - 0.02, x, y + 0.06, z);
}

/** Een ronde ring van losse staanders om een cilinder: een glazen ronde zaal of een uitkijkplek. */
export function roundGlass(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  frame: string = PANEL.white,
): void {
  const N = 20;
  if (!detail) {
    mk(gCyl(1, 1, 9), GLASS, g, x, y, z, r, h, r).castShadow = false;
    return;
  }
  cy(g, r - 0.03, h, PANEL.black, x, y, z, N);
  for (let k = 0; k < N; k++) {
    const a = ((k + 0.5) / N) * TAU,
      flat = Math.cos(Math.PI / N) * r;
    mk(
      PANE,
      GLASS,
      g,
      x + Math.sin(a) * flat,
      y,
      z + Math.cos(a) * flat,
      2 * r * Math.sin(Math.PI / N),
      h,
      1,
      a,
    ).castShadow = false;
  }
  const posts = joined(`rondglas${r.toFixed(2)}x${h.toFixed(2)}`, j => {
    for (let k = 0; k < N; k++) {
      const a = (k / N) * TAU;
      j.add(GB, Math.sin(a) * r, 0, Math.cos(a) * r, 0.012, h, 0.02, a);
    }
  });
  mk(posts, mat(frame), g, x, y, z, 1, 1, 1).castShadow = false;
}

/** Een half open boogdak over de lengte (z) van een loods, `r` hoog en 2r breed, met ribben. */
export function archRoof(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  long: number,
  c: string,
): void {
  const N = detail ? 14 : 7;
  const sheet = joined(`boogdak${r.toFixed(2)}x${long.toFixed(2)}-${N}`, j => {
    for (let k = 0; k < N; k++) {
      const a = ((k + 0.5) / N) * Math.PI;
      j.add(
        GB,
        Math.cos(a) * r,
        Math.sin(a) * r,
        0,
        (Math.PI * r * 1.06) / N,
        0.022,
        long,
        0,
        0,
        a - Math.PI / 2,
      );
    }
  });
  mk(sheet, mat(c), g, x, y, z, 1, 1, 1);
  if (!detail) return;
  const ribs = joined(`boogribben${r.toFixed(2)}x${long.toFixed(2)}`, j => {
    for (const e of [-0.5, -0.17, 0.17, 0.5])
      for (let k = 0; k < N; k++) {
        const a = ((k + 0.5) / N) * Math.PI,
          out = r + 0.012;
        j.add(
          GB,
          Math.cos(a) * out,
          Math.sin(a) * out,
          e * long,
          (Math.PI * r * 1.08) / N,
          0.03,
          0.035,
          0,
          0,
          a - Math.PI / 2,
        );
      }
  });
  mk(ribs, mat(PANEL.dark), g, x, y, z, 1, 1, 1);
}

/** Een klein gloeiend bolletje of lampje op een voetje. */
export function lampDot(g: T3.Object3D, m: T3.Material, x: number, y: number, z: number, r = 0.018): void {
  sp(g, r, m, x, y, z, 0);
}

/**
 * Een glazen koepel met straal r en een raster van stalen ribben. `flat` is hoe hoog hij is vergeleken met zijn
 * breedte (1 = een halve bol).
 */
export function glassDome(g: T3.Object3D, x: number, y: number, z: number, r: number, flat = 0.92): void {
  sp(g, r, mat('#cfe0e6', { t: 1, o: 0.2, r: 0.08 }), x, y, z, 1, flat).castShadow = false;
  const RIBS = detail ? 10 : 6,
    STEPS = detail ? 8 : 5;
  // Een plek op de bol: `a` is de richting rondom, `up` hoe ver omhoog (allebei in radialen)
  const spot = (a: number, up: number): Spot => [
    Math.sin(a) * Math.cos(up),
    Math.sin(up),
    Math.cos(a) * Math.cos(up),
  ];
  const ribs = joined('koepelribben' + (detail ? 1 : 0), j => {
    for (let k = 0; k < RIBS; k++) {
      const a = (k / RIBS) * TAU,
        next = ((k + 1) / RIBS) * TAU,
        half = (a + next) / 2;
      for (let i = 0; i < STEPS; i++)
        beam(j, spot(a, ((i / STEPS) * Math.PI) / 2), spot(a, (((i + 1) / STEPS) * Math.PI) / 2), 0.018);
      for (const up of [0.45, 0.9]) {
        beam(j, spot(a, up), spot(half, up), 0.013);
        beam(j, spot(half, up), spot(next, up), 0.013);
      }
    }
  });
  mk(ribs, mat(PANEL.grey), g, x, y, z, r, r * flat, r).castShadow = false;
}
