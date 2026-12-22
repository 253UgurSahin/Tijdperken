// Een lijf langs een kromme lijn: een hals, een staart, een poot of een hoorn. Je geeft een paar punten met hun dikte;
// daartussen loopt de vorm vloeiend door.
import type { ShapeBuilder, TubeLook, Weights } from './shape';
import { add, cross, lerp, scale, square, unit, type V3 } from './vec';

/** Eén punt van de lijn. */
export interface Station {
  at: V3;
  /** Welke kant de bovenkant (de rug) op wijst. */
  up: V3;
  /** Halve breedte, en hoe ver het van het midden naar de rug en naar de buik is. */
  w: number;
  top: number;
  low: number;
}
/** Een plek op de lijn, met de richting van de lijn en de zijkant daar. */
export interface Slice extends Station {
  along: V3;
  side: V3;
}

/** Een vloeiende lijn door vier getallen: de waarde tussen b en c, en hoe steil het daar loopt. */
const flow = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const slope = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * t + 3 * (3 * b - a - 3 * c + d) * t * t);

/** De plek op de lijn bij punt t (1,5 = halverwege het tweede en het derde punt). */
export function sliceAt(line: Station[], t: number): Slice {
  const last = line.length - 1,
    i = Math.min(last - 1, Math.max(0, Math.floor(t))),
    u = t - i,
    four = [line[Math.max(0, i - 1)], line[i], line[i + 1], line[Math.min(last, i + 2)]];
  const point = (how: typeof flow, of: (s: Station) => V3): V3 => {
    const [a, b, c, d] = four.map(of);
    return [how(a[0], b[0], c[0], d[0], u), how(a[1], b[1], c[1], d[1], u), how(a[2], b[2], c[2], d[2], u)];
  };
  const size = (of: (s: Station) => number): number => {
    const [a, b, c, d] = four.map(of);
    return Math.max(0.004, flow(a, b, c, d, u));
  };
  const along = unit(point(slope, s => s.at)),
    up = square(
      point(flow, s => s.up),
      along,
    );
  return {
    at: point(flow, s => s.at),
    up,
    along,
    side: cross(along, up),
    w: size(s => s.w),
    top: size(s => s.top),
    low: size(s => s.low),
  };
}

export interface CurveLook extends Omit<TubeLook, 'weights' | 'dye'> {
  /** Hoeveel ringen er komen: dichtbij, gewoon en ver weg. */
  rings: [number, number, number];
  /** Welk stuk van de lijn (in nummers van punten); zonder: alles. */
  from?: number;
  to?: number;
  /** Botten en kleur op punt t van de lijn (hoek: 90 = rug, 270 = buik). */
  hold?: (t: number, angle: number) => Weights;
  tone?: (t: number, angle: number) => V3 | number;
}

/** Een gladde huid om de lijn heen, aan beide kanten rond dicht. */
export function skinAlong(b: ShapeBuilder, line: Station[], look: CurveLook): void {
  if (look.upTo !== undefined && b.lod > look.upTo) return;
  const { rings, from = 0, to = line.length - 1, hold, tone, ...paint } = look,
    n = rings[b.lod],
    seg = b.sides(look.seg ?? 12),
    power = 2 / (look.square ?? 2),
    points: V3[][] = [],
    spots: number[] = [];
  const round = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), power);
  // (de eerste en de laatste ring zijn tot één punt samengeknepen: dat maakt het uiteinde dicht)
  for (let i = -1; i <= n + 1; i++) {
    const t = lerp(from, to, Math.min(n, Math.max(0, i)) / n),
      s = sliceAt(line, t),
      open = i >= 0 && i <= n ? 1 : 0;
    const row: V3[] = [];
    for (let k = 0; k < seg; k++) {
      const angle = (2 * Math.PI * k) / seg,
        out = round(Math.cos(angle)) * s.w * open,
        high = round(Math.sin(angle)) * (Math.sin(angle) > 0 ? s.top : s.low) * open;
      row.push(add(s.at, add(scale(s.side, out), scale(s.up, high))));
    }
    points.push(row);
    spots.push(t);
  }
  b.grid(points, {
    ...paint,
    weights: hold && ((angle, i) => hold(spots[i], angle)),
    dye: tone && ((angle, i) => tone(spots[i], angle)),
  });
}
