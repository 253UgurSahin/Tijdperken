// Onderdelen om wagens en machines mee te bouwen: platen, wielen, rupsen en vlaggen.
import { KIND, TINT, type Ring, type ShapeBuilder, type TubeLook } from './shape';
import type { V3 } from './vec';

const ACROSS: V3 = [1, 0, 0];

/**
 * Een romp of plaat: `side` is de vorm van opzij gezien ([z, y], bol), `w` de halve breedte. Met `lean` wordt hij naar
 * boven toe smaller (per meter), met `x` staat hij naast het midden. Alle randen zijn scherp, zoals bij staal en hout.
 */
export function slab(
  b: ShapeBuilder,
  side: [number, number][],
  w: number,
  look: TubeLook,
  more: { lean?: number; x?: number } = {},
): void {
  if (look.upTo !== undefined && b.lod > look.upTo) return;
  const { lean = 0, x = 0 } = more,
    low = Math.min(...side.map(p => p[1]));
  // Van links gezien moeten de punten linksom lopen; anders kijken de vlakken naar binnen
  let area = 0;
  side.forEach(([z, y], i) => {
    const [z2, y2] = side[(i + 1) % side.length];
    area += z * y2 - z2 * y;
  });
  const edge = area > 0 ? [...side].reverse() : side,
    at = (s: 1 | -1, [z, y]: [number, number]): V3 => [x + s * Math.max(0.005, w - lean * (y - low)), y, z];
  const fan = edge.slice(2).flatMap((_, i) => [0, i + 1, i + 2]);
  b.triangles(
    edge.map(p => at(1, p)),
    fan,
    look,
  );
  const mirrored = [...edge].reverse();
  b.triangles(
    mirrored.map(p => at(-1, p)),
    fan,
    look,
  );
  edge.forEach((p, i) => {
    const q = edge[(i + 1) % edge.length];
    b.triangles([at(1, p), at(-1, p), at(-1, q), at(1, q)], [0, 1, 2, 0, 2, 3], look);
  });
}

/** Een ring van een wiel: plek langs de as en straal. */
const round = (at: V3, x: number, r: number, crease = true): Ring => ({
  at: [at[0] + x, at[1], at[2]],
  w: r,
  f: r,
  crease,
});

/** Een houten wiel met spaken, om de as die opzij wijst. */
export function spokedWheel(
  b: ShapeBuilder,
  at: V3,
  r: number,
  bone: number,
  look: { wood?: string; tyre?: string; spokes?: number; wide?: number } = {},
): void {
  const { wood = '#8a6741', tyre = '#5a554e', spokes = 10, wide = 0.035 } = look,
    inner = r * 0.84;
  b.tube(
    [
      round(at, -wide, inner),
      round(at, -wide, r),
      round(at, wide, r),
      round(at, wide, inner),
      round(at, -wide, inner),
    ],
    {
      seg: 20,
      along: ACROSS,
      kind: KIND.wood,
      bone,
      colour: wood,
      // (een ijzeren band om het loopvlak)
      dye: (_, ring) => (ring === 1 || ring === 2 ? tyre : null),
    },
  );
  const count = b.lod === 0 ? spokes : b.lod === 1 ? Math.ceil(spokes * 0.6) : 4;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2,
      y = Math.cos(a) * r * 0.88,
      z = Math.sin(a) * r * 0.88;
    b.tube(
      [
        { at, w: 0.026, f: 0.026 },
        { at: [at[0], at[1] + y, at[2] + z], w: 0.02, f: 0.02 },
      ],
      { seg: b.lod ? 5 : 6, kind: KIND.wood, colour: wood, bone },
    );
  }
  b.tube([round(at, -wide * 2, 0.075), round(at, wide * 2, 0.075)], {
    seg: 10,
    along: ACROSS,
    kind: KIND.wood,
    colour: wood,
    bone,
    capStart: 'hard',
    capEnd: 'hard',
  });
}

/** Een wiel met een rubberen band, of een stalen loopwiel van een tank. `tread` = halve breedte. */
export function tyreWheel(
  b: ShapeBuilder,
  at: V3,
  r: number,
  bone: number,
  look: { tread?: number; rim?: TubeLook; hub?: number; tyre?: string } = {},
): void {
  const { tread = 0.13, rim = {}, hub = 0.58, tyre = '#26241f' } = look;
  b.tube(
    [
      round(at, -tread, r * hub),
      { ...round(at, -tread, r * 0.92), upTo: 1 },
      round(at, -tread * 0.72, r),
      round(at, tread * 0.72, r),
      { ...round(at, tread, r * 0.92), upTo: 1 },
      round(at, tread, r * hub),
    ],
    { seg: 18, along: ACROSS, kind: KIND.rubber, colour: tyre, bone },
  );
  const disc: TubeLook = {
    seg: 14,
    along: ACROSS,
    kind: KIND.paint,
    colour: '#8d8a80',
    bone,
    capStart: 'hard',
    capEnd: 'hard',
    ...rim,
  };
  b.tube([round(at, -tread * 0.8, r * hub), round(at, tread * 0.8, r * hub)], disc);
  // Naaf en bouten: zo zie je dat het wiel draait
  b.tube([round(at, -tread * 1.05, r * 0.18), round(at, tread * 1.05, r * 0.18)], {
    ...disc,
    seg: 8,
    upTo: 1,
  });
  if (b.lod > 0) return;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2,
      y = Math.cos(a) * r * hub * 0.62,
      z = Math.sin(a) * r * hub * 0.62;
    // (alleen aan de buitenkant: de binnenkant zie je nooit)
    const out = Math.sign(at[0]) * tread * 0.84;
    b.box([at[0] + out, at[1] + y, at[2] + z], [0.03, 0.045, 0.045], { ...disc, bevel: 0 });
  }
}

/** Een rupsband: een gesloten lus van punten [z, y] (van boven voor naar achter, onder terug), van x0 tot x1. */
export function belt(
  b: ShapeBuilder,
  loop: [number, number][],
  x0: number,
  x1: number,
  look: TubeLook,
): void {
  // De binnenrand: overal even ver naar binnen, zodat je een dikke band ziet
  const inner = loop.map(([z, y], i): [number, number] => {
    const next = loop[(i + 1) % loop.length],
      before = loop[(i + loop.length - 1) % loop.length],
      dz = next[0] - before[0],
      dy = next[1] - before[1],
      far = Math.hypot(dz, dy);
    return [z - (dy / far) * 0.085, y + (dz / far) * 0.085];
  });
  const row = (points: [number, number][], x: number): V3[] => points.map(([z, y]) => [x, y, z]);
  const paint: TubeLook = { kind: KIND.track, colour: '#4a463f', ...look };
  b.grid([row(loop, x0), row(loop, x1)], paint);
  if (b.lod === 2) return;
  b.grid([row(inner, x0), row(loop, x0)], { ...paint, kind: KIND.metal, colour: '#3a3732' });
  b.grid([row(loop, x1), row(inner, x1)], { ...paint, kind: KIND.metal, colour: '#3a3732' });
}

/** Een wimpel of vlag in teamkleur aan een stok. */
export function pennant(b: ShapeBuilder, foot: V3, high: number, size: number, look: TubeLook = {}): void {
  const [x, y, z] = foot,
    top = y + high;
  b.rod(foot, [x, top, z], 0.012, { seg: 4, colour: '#8f8a80', kind: KIND.metal, ...look });
  b.grid(
    [
      [
        [x, top - size * 0.62, z],
        [x + 0.02, top - size * 0.55, z - size * 0.5],
        [x - 0.02, top - size * 0.44, z - size],
      ],
      [
        [x, top, z],
        [x + 0.03, top - size * 0.04, z - size * 0.5],
        [x - 0.01, top - size * 0.1, z - size],
      ],
    ],
    { closed: false, angles: [0, 90, 180], twoSided: true, tint: TINT.team, kind: KIND.cloth, ...look },
  );
}
