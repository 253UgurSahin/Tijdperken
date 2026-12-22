// Bouwdelen die op veel plekken terugkomen: vakwerk, ladders, trappen, bankjes, marktkramen en wapenrekken.
import * as T3 from 'three';
import { TAU } from '../config';
import { hash2 } from '../util/random';
import { basket, crate, sack, turned } from './goods';
import { spokedWheel } from './ironworks';
import { joined } from './joined';
import {
  C,
  GB,
  awning,
  bx,
  cn,
  cy,
  darker,
  detail,
  gCyl,
  gIco,
  mat,
  mk,
  paint,
  painted,
  sp,
  type Paint,
  windowAt,
} from './kit';

/**
 * Vakwerk op een muurblok van w bij d en h hoog (de voet van het blok op x, y, z): stijlen, liggers en schuine schoren
 * van oud eikenhout. `bays` is het aantal vakken op de lange kant.
 */
export function timberFrame(
  g: T3.Object3D,
  w: number,
  h: number,
  d: number,
  x = 0,
  y = 0,
  z = 0,
  bays = 4,
  c: string = C.timber,
): void {
  const T = 0.03, // hoe dik een balk is
    OUT = 0.012; // hoe ver hij uit de muur steekt
  const name = `vakwerk${w.toFixed(2)}x${h.toFixed(2)}x${d.toFixed(2)}-${bays}-${detail ? 1 : 0}`;
  const shape = joined(name, j => {
    for (let side = 0; side < 4; side++) {
      const turn = (side * Math.PI) / 2,
        cs = Math.cos(turn),
        sn = Math.sin(turn),
        wide = side % 2 ? d : w,
        deep = (side % 2 ? w : d) / 2,
        // (van ver de helft van de stijlen)
        n = Math.max(1, Math.round(((detail ? bays : bays / 2) * wide) / Math.max(w, d)));
      // Een balk op de muur: het midden van zijn voet ligt `u` opzij en `v` omhoog, `lean` is hoe schuin hij staat
      const beam = (u: number, v: number, thick: number, long: number, lean = 0) =>
        j.add(GB, cs * u + sn * deep, v, -sn * u + cs * deep, thick, long, OUT * 2, turn, 0, -lean);
      for (let k = 0; k <= n; k++) beam(-wide / 2 + (wide * k) / n, 0, T, h);
      for (const v of detail ? [0, h * 0.52, h - T] : [h - T]) {
        j.add(GB, sn * deep, v, cs * deep, wide + T, T, OUT * 2.2, turn);
      }
      if (!detail) continue;
      // Schoren in het eerste en laatste vak, van de voet naar het midden
      const bay = wide / n,
        lean = Math.atan2(bay * 0.8, h * 0.5),
        long = Math.hypot(bay * 0.8, h * 0.5);
      beam(-wide / 2 + T * 0.4, h * 0.52, T * 0.8, long, lean);
      beam(wide / 2 - T * 0.4, h * 0.52, T * 0.8, long, -lean);
    }
  });
  mk(shape, mat(c), g, x, y, z, 1, 1, 1);
}

/** Een ladder van h hoog tegen iets aan; `lean` is hoe schuin hij staat. */
export function ladder(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  h: number,
  ry = 0,
  lean = 0.12,
): void {
  const shape = joined(`ladder${h.toFixed(2)}-${detail ? 1 : 0}`, j => {
    for (const e of [-0.07, 0.07]) j.add(GB, e, 0, 0, 0.024, h, 0.024);
    if (detail)
      for (let v = 0.09; v < h - 0.04; v += 0.105)
        j.add(gCyl(1, 1, 5), 0.075, v, 0, 0.009, 0.15, 0.009, 0, 0, Math.PI / 2);
  });
  mk(shape, mat(C.wood), g, x, y, z, 1, 1, 1).rotation.set(-lean, ry, 0, 'YXZ');
}

/** Traptreden van w breed die naar voren (z) aflopen. De bovenste tree ligt op hoogte h, tegen z aan. */
export function steps(
  g: T3.Object3D,
  w: number,
  h: number,
  x: number,
  z: number,
  c: string = C.stoned,
  treads = 3,
  ry = 0,
): void {
  const cs = Math.cos(ry),
    sn = Math.sin(ry);
  for (let k = 0; k < treads; k++) {
    const deep = 0.055 * (treads - k);
    bx(g, w, (h * (k + 1)) / treads, deep, c, x + (sn * deep) / 2, 0, z + (cs * deep) / 2, ry);
  }
}

/** Een bankje. */
export function bench(g: T3.Object3D, x: number, y: number, z: number, ry = 0, c: string = C.wood): void {
  const wood = joined('bank' + (detail ? 1 : 0), j => {
    for (const d of [-0.035, 0, 0.035]) j.add(GB, 0, 0.12, d, 0.36, 0.014, 0.03);
    for (const v of [0.19, 0.235]) j.add(GB, 0, v, -0.062 - (v - 0.19) * 0.3, 0.36, 0.03, 0.012);
  });
  mk(wood, mat(c), g, x, y, z, 1, 1, 1, ry);
  const legs = joined('bankpoten', j => {
    for (const e of [-0.14, 0.14]) {
      j.add(GB, e, 0, 0, 0.018, 0.12, 0.1);
      j.add(GB, e, 0.12, -0.055, 0.016, 0.15, 0.012, 0, -0.18);
    }
  });
  mk(legs, mat(C.dmetal), g, x, y, z, 1, 1, 1, ry);
}

/** De koopwaar op een kraam: per soort een kleur en hoe groot elk stuk is. */
const WARES = {
  apples: ['#8f3f30', 0.021],
  cabbages: ['#7d9448', 0.034],
  bread: ['#a97d48', 0.03],
  onions: ['#a57a4c', 0.018],
  cheese: ['#c4a14e', 0.036],
  fish: ['#8b979b', 0.026],
} as const satisfies Record<string, readonly [string, number]>;
export type Ware = keyof typeof WARES;

/** Een bakje met koopwaar: een lage houten kist met een bergje erin. */
function wareBox(g: T3.Object3D, x: number, y: number, z: number, ware: Ware, ry: number): void {
  const [colour, r] = WARES[ware];
  bx(g, 0.17, 0.045, 0.2, C.cutwood, x, y, z, ry);
  if (!detail) {
    bx(g, 0.14, 0.03, 0.17, colour, x, y + 0.045, z, ry);
    return;
  }
  const pile = joined('waar-' + ware, j => {
    const columns = Math.floor(0.15 / (r * 1.9)),
      rows = Math.floor(0.18 / (r * 1.9));
    for (let i = 0; i < columns; i++)
      for (let k = 0; k < rows; k++) {
        const px = (i - (columns - 1) / 2) * r * 1.95,
          pz = (k - (rows - 1) / 2) * r * 1.95,
          bump = 0.03 * (1 - Math.abs(px) * 7) * (1 - Math.abs(pz) * 5);
        j.add(
          gIco(0),
          px + (hash2(i, k, 71) - 0.5) * r * 0.5,
          0.045 + bump,
          pz + (hash2(i, k, 72) - 0.5) * r * 0.5,
          r,
          r * (ware === 'fish' ? 0.5 : 0.85),
          r * (ware === 'fish' ? 1.7 : 1),
          hash2(i, k, 73) * (ware === 'fish' ? 0.5 : TAU),
        );
      }
  });
  mk(pile, mat(colour), g, x, y, z, 1, 1, 1, ry).castShadow = false;
}

/** Een marktkraam: een toonbank met waar onder een gestreept zeil. */
export function stall(
  g: T3.Object3D,
  x: number,
  z: number,
  ry: number,
  colours: readonly [string, string],
  wares: readonly Ware[],
): void {
  const cs = Math.cos(ry),
    sn = Math.sin(ry);
  // Een plek in de kraam: `u` opzij, `v` naar voren
  const at = (u: number, v: number): [number, number] => [x + cs * u + sn * v, z - sn * u + cs * v];
  const poles = joined('kraampalen' + (detail ? 1 : 0), j => {
    for (const e of [-0.33, 0.33]) {
      j.add(gCyl(1, 1, 6), e, 0, -0.24, 0.018, 0.62, 0.018);
      j.add(gCyl(1, 1, 6), e, 0, 0.24, 0.018, 0.48, 0.018);
      j.add(GB, e, 0.48, 0, 0.022, 0.022, 0.5, 0, 0.28);
    }
    for (const v of [-0.24, 0.24]) j.add(GB, 0, v < 0 ? 0.6 : 0.465, v, 0.7, 0.022, 0.022);
  });
  mk(poles, mat(C.timber), g, x, 0, z, 1, 1, 1, ry);
  const [ax, az] = at(0, 0.3);
  awning(g, ax, 0.475, az, 0.76, 0.58, 0.17, colours, ry);
  // De toonbank: een blad op schragen, met een kleed ervoor
  bx(g, 0.62, 0.025, 0.28, C.cutwood, ...spot(at(0, 0.05), 0.19), ry);
  bx(g, 0.6, 0.19, 0.24, C.wood, ...spot(at(0, 0.04), 0), ry);
  wares.forEach((ware, i) => {
    const [wx, wz] = at((i - (wares.length - 1) / 2) * 0.195, 0.05);
    wareBox(g, wx, 0.215, wz, ware, ry);
  });
}
const spot = ([x, z]: [number, number], y: number): [number, number, number] => [x, y, z];

/** Een wapenrek met speren en zwaarden, en een schild in de legerkleur ertegenaan. */
export function weaponRack(g: T3.Object3D, x: number, z: number, ry = 0): void {
  const wood = joined('wapenrek', j => {
    for (const e of [-0.17, 0.17]) j.add(GB, e, 0, 0, 0.03, 0.36, 0.03);
    for (const v of [0.1, 0.32]) j.add(GB, 0, v, 0, 0.4, 0.024, 0.03);
    for (const e of [-0.11, -0.04, 0.03]) j.add(gCyl(1, 1, 5), e, 0, 0.04, 0.008, 0.62, 0.008, 0, -0.1);
  });
  mk(wood, mat(C.timber), g, x, 0, z, 1, 1, 1, ry);
  if (!detail) return;
  const steel = joined('wapenrek-staal', j => {
    for (const e of [-0.11, -0.04, 0.03]) j.add(gCyl(0, 1, 4), e, 0.61, -0.022, 0.016, 0.075, 0.008, 0, -0.1);
    j.add(GB, 0.1, 0.03, 0.035, 0.02, 0.32, 0.006, 0, -0.08);
    j.add(GB, 0.1, 0.33, 0.01, 0.07, 0.014, 0.014, 0, -0.08);
  });
  mk(steel, mat(C.metal), g, x, 0, z, 1, 1, 1, ry);
  shield(g, x + Math.cos(ry) * 0.24, 0.1, z - Math.sin(ry) * 0.24 + 0.06, 0.1, ry, -0.25);
}

/** Een rond schild met een ijzeren rand en knop. (x, y, z) is het midden. */
export function shield(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  r = 0.09,
  ry = 0,
  lean = 0,
  c: Paint = paint.team,
): void {
  const put = (shape: T3.BufferGeometry, colour: Paint) => {
    const o = mk(shape, typeof colour === 'string' ? mat(colour) : colour, g, x, y, z, r, r, r);
    o.rotation.set(Math.PI / 2 + lean, ry, 0, 'YXZ');
    return o;
  };
  put(
    joined('schild', j => j.add(gCyl(0.92, 0.92, 14), 0, 0, 0, 1, 0.16, 1)),
    c,
  );
  if (!detail) return;
  put(
    joined('schildrand', j => {
      j.add(gCyl(1, 1, 14), 0, -0.02, 0, 1, 0.13, 1);
      j.add(gIco(1), 0, 0.16, 0, 0.26, 0.17, 0.26);
    }),
    C.dmetal,
  );
}

/** Een oefenpop van stro op een paal. */
export function strawDummy(g: T3.Object3D, x: number, z: number, ry = 0): void {
  bx(g, 0.035, 0.5, 0.035, C.timber, x, 0, z, ry);
  bx(g, 0.34, 0.03, 0.03, C.timber, x, 0.36, z, ry);
  cy(g, 0.075, 0.2, C.hay, x, 0.2, z, 8, 0.085);
  cy(g, 0.05, 0.1, C.hay, x, 0.43, z, 8, 0.045);
}

/** Een schietschijf van stro met geschilderde ringen, schuin op drie poten. */
export function archeryTarget(g: T3.Object3D, x: number, z: number, ry = 0): void {
  for (const e of [-0.1, 0.1])
    bx(g, 0.022, 0.42, 0.022, C.timber, x + Math.cos(ry) * e, 0, z - Math.sin(ry) * e, ry);
  for (const [r, c, out] of [
    [0.16, C.hay, 0],
    [0.115, '#d8d0bd', 0.012],
    [0.075, '#8f4a3c', 0.018],
    [0.03, '#c9a24a', 0.024],
  ] as [number, string, number][]) {
    const disc = cy(g, r, 0.04, c, x + Math.sin(ry) * out, 0.27, z + Math.cos(ry) * out, 14);
    disc.rotation.set(Math.PI / 2 - 0.12, ry, 0, 'YXZ');
    if (!detail) break;
  }
}

/** Wat zakken, een mand en een krat bij elkaar: een hoekje voorraad. */
export function smallStock(g: T3.Object3D, x: number, z: number, y = 0): void {
  crate(g, x, y, z, 0.17, 0.25);
  sack(g, x + 0.17, y, z + 0.05, 0.17);
  if (detail) {
    sack(g, x + 0.13, y, z - 0.11, 0.15);
    basket(g, x - 0.04, y, z + 0.17, 0.065);
  }
}

/** Hoe oud een werkplaats eruitziet: 0 hout en riet, 1 steen en vakwerk, 2 baksteen en ijzer, 3 beton en staal. */
export const styleOf = (age: number): 0 | 1 | 2 | 3 => (age <= 2 ? 0 : age <= 4 ? 1 : age <= 6 ? 2 : 3);

/** Een dichte rij aangepunte palen op de punten (x, z), ongeveer h hoog. `y` is de voet. */
export function stakes(
  g: T3.Object3D,
  name: string,
  points: readonly (readonly [number, number])[],
  h: number,
  thick = 0.08,
  y = 0,
): void {
  const each = (put: (x: number, z: number, tall: number, r: number, turn: number) => void) =>
    points.forEach(([x, z], i) =>
      put(x, z, h * (0.92 + hash2(i, 1, 83) * 0.14), (thick / 2) * (0.92 + hash2(i, 2, 83) * 0.2), i * 1.7),
    );
  const sides = detail ? 7 : 5;
  const logs = joined(`palen-${name}-${sides}`, j =>
    each((x, z, tall, r, turn) => j.add(gCyl(0.92, 1, sides), x, 0, z, r, tall, r, turn)),
  );
  const tips = joined(`punten-${name}-${sides}`, j =>
    each((x, z, tall, r, turn) =>
      j.add(gCyl(0, 1, sides), x, tall, z, r * 0.92, thick * 1.15, r * 0.92, turn),
    ),
  );
  mk(logs, mat(C.log), g, 0, y, 0, 1, 1, 1);
  mk(tips, mat(C.cutwood), g, 0, y, 0, 1, 1, 1);
}

/** Een gedroogde huid of lap leer met rafelige randen, die vanaf hoogte y naar beneden hangt. */
export function skin(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  ry: number,
  c: string,
): void {
  const shape = joined('huid', j => {
    // De omtrek: vier poten steken uit, de zijkanten zijn wat ingesneden
    const rim = [
      [-0.5, 0],
      [-0.2, -0.05],
      [0.2, -0.04],
      [0.5, 0],
      [0.38, -0.3],
      [0.43, -0.62],
      [0.52, -0.9],
      [0.26, -0.84],
      [0, -1],
      [-0.24, -0.86],
      [-0.5, -0.94],
      [-0.4, -0.6],
      [-0.44, -0.3],
    ];
    rim.forEach(([ax, ay], i) => {
      const [bx0, by0] = rim[(i + 1) % rim.length];
      j.triangle([0, -0.45, 0.06, bx0, by0, 0, ax, ay, 0], [0, 0.1, 1], i % 2 ? 1 : 0.92);
      j.triangle([0, -0.45, 0.06, ax, ay, 0, bx0, by0, 0], [0, 0.1, -1], 0.8);
    });
  });
  mk(shape, mat(c), g, x, y, z, w, h, w, ry);
}

/** Kantelen rondom een vierkant dak van w bij d, met het midden op (x, z). */
export function crenelAt(
  g: T3.Object3D,
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
  c: string,
  n = 3,
): void {
  const T = 0.055,
    H = 0.115;
  const shape = joined(`kantelen${w.toFixed(2)}x${d.toFixed(2)}x${n}`, j => {
    for (const [wide, deep, turn] of [
      [w, d, 0],
      [d, w, Math.PI / 2],
    ]) {
      const cs = Math.cos(turn),
        sn = Math.sin(turn),
        step = wide / (n * 2 - 1);
      for (const e of [-1, 1]) {
        const out = e * (deep / 2 - T / 2);
        // Een lage doorlopende rand met daarop de tanden
        j.add(GB, sn * out, 0, cs * out, wide, 0.045, T, turn);
        for (let k = 0; k < n; k++) {
          const u = -wide / 2 + step * (k * 2 + 0.5);
          j.add(GB, cs * u + sn * out, 0.045, -sn * u + cs * out, step, H - 0.045, T, turn);
        }
      }
    }
  });
  mk(shape, mat(c), g, x, y, z, 1, 1, 1);
}

/** Een schietgat: een smalle donkere gleuf in een omlijsting van lichte steen. */
export function slit(g: T3.Object3D, x: number, y: number, z: number, ry = 0): void {
  bx(g, 0.1, 0.22, 0.014, C.ashlar, x, y, z, ry);
  bx(g, 0.026, 0.16, 0.02, C.dark, x, y + 0.03, z, ry);
}

/** Eén zandzak: een rond kussen van maar weinig driehoekjes. */
const BAG = new T3.SphereGeometry(1, 7, 4);
/** Een lage wal van zandzakken langs de punten. */
export function sandbags(g: T3.Object3D, name: string, points: readonly (readonly [number, number])[]): void {
  const shape = joined(`zandzakken-${name}-${detail ? 1 : 0}`, j => {
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, z0] = points[i],
        [x1, z1] = points[i + 1],
        long = Math.hypot(x1 - x0, z1 - z0),
        turn = Math.atan2(-(z1 - z0), x1 - x0),
        n = Math.max(1, Math.round(long / 0.125));
      if (!detail) {
        j.add(GB, (x0 + x1) / 2, 0, (z0 + z1) / 2, long + 0.05, 0.16, 0.09, turn);
        continue;
      }
      for (let row = 0; row < 3; row++)
        for (let k = 0; k < n; k++) {
          const f = (k + 0.5 + (row % 2) * 0.5 - 0.25) / n;
          j.add(
            BAG,
            x0 + (x1 - x0) * f,
            0.03 + row * 0.05,
            z0 + (z1 - z0) * f,
            0.075,
            0.035,
            0.05,
            turn + (hash2(k, row, 84) - 0.5) * 0.3,
          );
        }
    }
  });
  mk(shape, mat(C.sack), g, 0, 0.02, 0, 1, 1, 1);
}

/** Een zonnepaneel van w bij d in een aluminium lijst, op poten, schuin naar voren. */
export function solarPanel(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  tilt = 0.32,
): void {
  const frame = bx(g, w, 0.02, d, C.metal, x, y + 0.09, z);
  frame.rotation.x = tilt;
  const cells = bx(g, w - 0.03, 0.006, d - 0.03, C.solar, x, y + 0.108, z + 0.006);
  cells.rotation.x = tilt;
  if (!detail) return;
  for (const e of [-1, 1])
    bx(g, 0.016, 0.1 + d * 0.3 * tilt, 0.016, C.dmetal, x + e * w * 0.35, y, z - d * 0.3);
}

/** Een zeecontainer van `long` lang, met deuren aan de rechterkant. */
export function container(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  long: number,
  colour: string,
): void {
  const c = painted(colour, C.corrugated),
    H = 0.32,
    D = 0.32;
  bx(g, long, H, D, c, x, y, z);
  if (!detail) return;
  const frame = joined(`containerrand${long.toFixed(2)}`, j => {
    const T = 0.02;
    for (const e of [-1, 1])
      for (const f of [-1, 1]) {
        j.add(GB, (e * long) / 2, 0, (f * D) / 2, T, H, T);
        for (const v of [0, H - T]) {
          if (e > 0) j.add(GB, 0, v, (f * D) / 2, long, T, T);
          if (f > 0) j.add(GB, (e * long) / 2, v, 0, T, T, D);
        }
      }
    // De sluitstangen op de deuren
    for (const u of [-0.09, -0.03, 0.03, 0.09]) j.add(GB, long / 2 + 0.008, 0.02, u, 0.01, H - 0.04, 0.01);
  });
  mk(frame, mat(darker(c)), g, x, y, z, 1, 1, 1);
}

/** Een houten handkar op twee wielen. */
export function handCart(g: T3.Object3D, x: number, z: number, ry = 0): void {
  const wood = joined('handkar', j => {
    j.add(GB, 0, 0.15, 0, 0.36, 0.022, 0.24);
    for (const e of [-1, 1]) {
      j.add(GB, 0, 0.15, e * 0.12, 0.36, 0.085, 0.016);
      j.add(GB, e * 0.18, 0.15, 0, 0.016, 0.085, 0.24);
      j.add(GB, 0.3, 0.155, e * 0.1, 0.28, 0.018, 0.018, 0, 0, -0.18);
    }
    j.add(GB, 0.42, 0.0, 0.1, 0.018, 0.15, 0.018);
  });
  mk(wood, mat(C.wood), g, x, 0, z, 1, 1, 1, ry);
  const wheels = joined('karwielen' + (detail ? 1 : 0), j => {
    for (const e of [-1, 1]) {
      if (!detail) {
        j.add(gCyl(1, 1, 8), 0, 0.11, e * 0.14, 0.11, 0.02, 0.11, 0, Math.PI / 2);
        continue;
      }
      for (let k = 0; k < 12; k++) {
        const t = (k / 12) * TAU;
        j.add(GB, Math.sin(t) * 0.1, 0.11 - Math.cos(t) * 0.1, e * 0.14, 0.056, 0.016, 0.02, 0, 0, t);
        if (k % 2 === 0) j.add(GB, 0, 0.11, e * 0.14, 0.01, 0.1, 0.012, 0, 0, t);
      }
    }
  });
  mk(wheels, mat(C.woodd), g, x, 0, z, 1, 1, 1, ry);
}

/** Een schedel op een paal: een waarschuwing. (x, y, z) is de onderkant. */
export function skull(g: T3.Object3D, x: number, y: number, z: number): void {
  const bone = '#cfc4a8';
  sp(g, 0.055, bone, x, y + 0.06, z, 1);
  bx(g, 0.06, 0.04, 0.05, bone, x, y, z + 0.025);
  if (detail) for (const e of [-0.022, 0.022]) sp(g, 0.015, C.dark, x + e, y + 0.06, z + 0.046, 0);
}

/** Rijen gelijke ramen op één muur: op elke hoogte uit `ys` een raam op elke plek uit `us` (opzij, vanaf het midden). */
export function windowGrid(
  g: T3.Object3D,
  at: { x: number; z: number; ry?: number },
  us: readonly number[],
  ys: readonly number[],
  w: number,
  h: number,
  shutters = false,
  frame?: string,
): void {
  const ry = at.ry ?? 0;
  for (const y of ys)
    for (const u of us)
      windowAt(g, at.x + Math.cos(ry) * u, y, at.z - Math.sin(ry) * u, w, h, ry, shutters, frame);
}

/** De loop van een kanon, 1 lang en rechtop: van de dikke achterkant (onder) naar de monding. */
const gunShape = () =>
  detail
    ? turned(
        'kanonloop',
        [
          [0, 0],
          [0.03, 0.0],
          [0.045, 0.03],
          [0.09, 0.05],
          [0.095, 0.2],
          [0.085, 0.22],
          [0.08, 0.5],
          [0.07, 0.52],
          [0.062, 0.92],
          [0.08, 0.95],
          [0.08, 1.0],
          [0.045, 1.0],
          [0.04, 0.9],
        ],
        12,
      )
    : gCyl(0.065, 0.09, 7);

/** Een gietijzeren kanon op een houten affuit met twee wielen. De loop wijst naar voren (+z), iets omhoog. */
export function fieldCannon(g: T3.Object3D, y: number, s: number, x = 0, z = 0): void {
  const gun = mk(gunShape(), mat('#43474a'), g, x, y + 0.3 * s, z - 0.24 * s, s, s * 0.95, s);
  gun.rotation.x = Math.PI / 2 - 0.13;
  // De affuit: twee wangen die naar achteren op de grond rusten
  const trail = joined('affuit', j => {
    for (const e of [-0.075, 0.075]) j.add(GB, e, 0.02, -0.52, 0.045, 0.1, 0.72, 0, -0.32);
    j.add(GB, 0, 0.19, 0, 0.34, 0.05, 0.06);
    j.add(GB, 0, 0.03, -0.46, 0.17, 0.05, 0.05);
  });
  mk(trail, mat(C.timber), g, x, y, z, s, s, s);
  for (const e of [-0.185, 0.185]) spokedWheel(g, x + e * s, y + 0.2 * s, z, 0.2 * s, C.woodd);
}

/** Een stapeltje kanonskogels. */
export function cannonballs(g: T3.Object3D, x: number, y: number, z: number, r = 0.032): void {
  if (!detail) {
    cn(g, r * 2.6, r * 4, '#3b3e40', x, y, z, 5);
    return;
  }
  const shape = joined('kogels', j => {
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 3 - row; i++)
        for (let k = 0; k < 3 - row - i; k++)
          j.add(
            gIco(0),
            (i + row * 0.33 + k * 0.5 - 0.8) * 2,
            1 + row * 1.62,
            (k * 0.87 + row * 0.3 - 0.6) * 2,
            1,
            1,
            1,
          );
  });
  mk(shape, mat('#3b3e40'), g, x, y, z, r, r, r);
}

/** Een klok met een witte wijzerplaat (r is de straal), tegen een muur die de kant ry op kijkt. */
export function clockFace(g: T3.Object3D, x: number, y: number, z: number, r: number, ry = 0): void {
  const disc = (shape: T3.BufferGeometry, c: string, out: number) => {
    const o = mk(shape, mat(c), g, x + Math.sin(ry) * out, y, z + Math.cos(ry) * out, r, r, r);
    o.rotation.set(Math.PI / 2, ry, 0, 'YXZ');
  };
  disc(
    joined('klokrand', j => j.add(gCyl(1.14, 1.14, 18), 0, 0, 0, 1, 0.12, 1)),
    C.ashlar,
    -0.004,
  );
  disc(
    joined('wijzerplaat', j => j.add(gCyl(1, 1, 18), 0, 0, 0, 1, 0.08, 1)),
    '#e8e3d6',
    0.006,
  );
  if (!detail) return;
  disc(
    joined('wijzers', j => {
      j.add(GB, 0, 0.09, -0.36, 0.08, 0.03, 0.72);
      j.add(GB, 0.2, 0.09, 0.1, 0.5, 0.03, 0.1, -0.5);
      for (let k = 0; k < 12; k++) {
        const t = (k / 12) * TAU;
        j.add(GB, Math.sin(t) * 0.85, 0.08, Math.cos(t) * 0.85, 0.05, 0.02, 0.16, t);
      }
    }),
    C.dark,
    0.006,
  );
}
