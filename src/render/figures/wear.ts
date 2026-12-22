// Kleding en haar: hemden, rokken, mantels, riemen, schorten, hoeden en kapsels. Alles volgt het lijf (body.ts).
import { arms, headAt, legAt, skirtBones, spineBones, torsoAt, torsoRing, type Sex } from './body';
import { HUMAN, mirror, onLeg } from './rig';
import { KIND, TINT, type Ring, type ShapeBuilder, type TubeLook, type Weights } from './shape';
import { clamp01, lerp, smooth, type V3, pick01 } from './vec';

const UP: V3 = [0, 1, 0];
const H = HUMAN;

/** Plooien rondom: `n` golven van `deep` diep, met een beetje onregelmaat zodat het echte stof lijkt. */
export const pleats =
  (n: number, deep: number, shift = 0) =>
  (angle: number) => {
    const a = ((angle + shift) * Math.PI) / 180;
    return 1 + deep * (Math.cos(a * n) * 0.7 + Math.cos(a * (n * 0.5 + 1) + 1.3) * 0.3);
  };

export interface TunicLook extends TubeLook {
  /** Hoogte van de onderkant, en hoeveel de rok naar onder wijder wordt. */
  hem: number;
  flare?: number;
  /** Hoe ruim de stof om het lijf zit. */
  loose?: number;
  /** Ingesnoerd middel (hoogte van de riem). */
  waist?: number;
  /** Tot waar de hals open is (hoogte van de bovenkant). */
  top?: number;
  /** Mouwen: tot waar (0 = geen, 1 = elleboog, 2 = pols) en hoe wijd aan het eind. */
  sleeve?: number;
  sleeveWide?: number;
  /** Rand onderaan in een andere kleur. */
  trim?: string;
  folds?: number;
}
/**
 * Een hemd of jurk uit één stuk: van de hals over borst en middel tot de zoom. Onder het middel volgt de stof de
 * benen, zodat hij meezwaait bij het lopen.
 */
export function tunic(b: ShapeBuilder, sex: Sex, look: TunicLook): void {
  const {
    hem,
    flare = 0.05,
    loose = 0.014,
    waist = 1.05,
    top = 1.485,
    sleeve = 2,
    sleeveWide = 0.014,
    trim,
    folds = 7,
    ...paint
  } = look;
  const rings: Ring[] = [];
  const skirtTop = 0.94,
    drop = skirtTop - hem;
  // De rok: van de zoom omhoog tot de heup
  const wideAt = (y: number) => {
    const g = torsoAt(sex, Math.max(0.86, y)),
      k = clamp01((skirtTop - y) / Math.max(0.01, drop));
    // (de benen hebben vooral naar voren en achteren ruimte nodig)
    return {
      w: g.w + loose + flare * k,
      f: g.f + loose + flare * k * 1.15,
      b: g.b + loose + flare * k * 1.05,
    };
  };
  if (drop > 0.02) {
    const list: [number, 0 | 1 | 2][] = [[hem, 2]];
    if (trim) list.push([hem + 0.045, 0]);
    for (const [share, upTo] of [
      [0.25, 0],
      [0.5, 1],
      [0.75, 0],
    ] as [number, 0 | 1][])
      if (drop > 0.25 || upTo === 1) list.push([hem + drop * share, upTo]);
    for (const [y, upTo] of list)
      rings.push({
        at: [0, y, 0.004],
        ...wideAt(y),
        upTo,
        shade: y < hem + 0.01 ? 0.9 : 1,
        colour: trim && y < hem + 0.05 ? trim : undefined,
        crease: !!trim && Math.abs(y - hem - 0.045) < 1e-6,
      });
  }
  const body: [number, 0 | 1 | 2][] = [
    [skirtTop, 1],
    [waist - 0.028, 0],
    [waist, 2],
    [waist + 0.03, 0],
    [1.18, 0],
    [1.27, 1],
    [1.345, 2],
    [1.4, 1],
    [1.435, 0],
    [1.46, 1],
    [1.49, 2],
  ];
  const start = rings.length;
  for (const [y, upTo] of body) {
    if (y > top + 1e-6) continue;
    // Boven de riem hangt de stof iets over: dat maakt het een echt hemd
    const blouse = y > waist && y < waist + 0.05 ? 0.012 : 0,
      tight = Math.abs(y - waist) < 0.005 ? -0.004 : 0,
      nearNeck = y > 1.44 ? 0.55 : 1;
    rings.push(torsoRing(sex, y, (loose + blouse + tight) * nearNeck, { upTo }));
  }
  if (rings[rings.length - 1].at[1] < top - 0.004) rings.push(torsoRing(sex, top, loose * 0.6));
  const wrinkle = pleats(folds, 0.05),
    used = rings.filter(r => r.upTo === undefined || b.lod <= r.upTo),
    skirts = used.filter((_, i) => rings.indexOf(used[i]) < start).length;
  b.tube(rings, {
    seg: 16,
    along: UP,
    square: 2.2,
    ...paint,
    // Plooien alleen in de rok, en sterker naar onder toe
    fold: (angle, i) => (i < skirts ? lerp(1, wrinkle(angle), 1 - i / Math.max(1, skirts)) : 1),
    weights: (angle, i): Weights => {
      const ring = used[i];
      if (i < skirts || ring.at[1] < skirtTop + 0.001) return skirtBones(ring.at[1])(angle);
      return [ring.bone ?? 0, ring.bone2 ?? 0, ring.bone2 === undefined ? 1 : (ring.share ?? 0.5)];
    },
  });
  if (sleeve > 0)
    arms(b, sex, {
      ...paint,
      kind: paint.kind ?? KIND.cloth,
      loose: loose * 0.75,
      looseEnd: sleeveWide,
      to: sleeve,
      capEnd: undefined,
    });
}

/** Een riem om het middel, met een gesp. */
export function belt(
  b: ShapeBuilder,
  sex: Sex,
  look: TubeLook & { at?: number; loose?: number; high?: number; buckle?: string; pouch?: string },
): void {
  const { at = 1.05, loose = 0.014, high = 0.04, buckle, pouch, ...paint } = look,
    half = high / 2,
    g = torsoAt(sex, at),
    out = loose + 0.006;
  const ring = (y: number, extra: number, more: Partial<Ring> = {}): Ring => ({
    at: [0, y, 0.004],
    w: g.w + out + extra,
    f: g.f + out + extra,
    b: g.b + out + extra,
    ...spineBones(at),
    ...more,
  });
  const cover: TubeLook = { seg: 14, along: UP, square: 2.2, kind: KIND.leather, ...paint };
  if (b.lod === 0)
    b.tube([ring(at - half, -0.008), ring(at - half, 0), ring(at + half, 0), ring(at + half, -0.008)], cover);
  else b.tube([ring(at - half, 0), ring(at + half, 0)], { ...cover, upTo: 1 });
  if (buckle)
    b.box([0, at, g.f + out + 0.008], [0.045, high * 0.95, 0.012], {
      colour: buckle,
      kind: KIND.metal,
      bone: H.spine,
      upTo: 0,
    });
  if (pouch)
    b.ball([-g.w - out - 0.03, at - 0.075, 0.03], [0.026, 0.052, 0.045], {
      colour: pouch,
      kind: KIND.leather,
      bone: H.hips,
      seg: 6,
      rows: 4,
      upTo: 0,
      square: 2.6,
    });
}

/** Een schort: een lap stof voor de rok, met banden om het middel. */
export function apron(
  b: ShapeBuilder,
  sex: Sex,
  look: TubeLook & { hem: number; flare: number; loose?: number; bib?: boolean; folds?: number },
): void {
  const { hem, flare, loose = 0.014, bib = false, folds = 7, ...paint } = look,
    wrinkle = pleats(folds, 0.05);
  if (b.lod > 1) return;
  const rings: Ring[] = [];
  for (const y of [hem, lerp(hem, 0.94, 0.5), 0.94, 1.05]) {
    const g = torsoAt(sex, Math.max(0.86, y)),
      k = clamp01((0.94 - y) / Math.max(0.01, 0.94 - hem + 0.12));
    rings.push({
      at: [0, y, 0.004],
      w: g.w + loose + flare * k + 0.014 + 0.008 * k,
      f: g.f + loose + flare * k * 1.15 + 0.018 + 0.01 * k,
    });
  }
  if (bib) rings.push(torsoRing(sex, 1.2, loose + 0.012), torsoRing(sex, 1.33, loose + 0.01));
  b.tube(rings, {
    seg: 12,
    along: UP,
    square: 2.2,
    kind: KIND.cloth,
    arc: [28, 152],
    ...paint,
    // (dezelfde plooien als de rok eronder, anders steekt die erdoorheen)
    fold: (angle, i) => lerp(1, wrinkle(angle), clamp01((0.94 - rings[i].at[1]) / (0.94 - hem))),
    weights: (angle, i): Weights => {
      const y = rings[i].at[1];
      if (y < 0.95) return skirtBones(y)(angle);
      const s = spineBones(y);
      return [s.bone ?? 0, s.bone2 ?? 0, s.bone2 === undefined ? 1 : (s.share ?? 0.5)];
    },
  });
}

/** Een mantel over de schouders: hangt achter het lijf en wappert mee (zie cloak in pose.ts). */
export function cloak(
  b: ShapeBuilder,
  look: TubeLook & { hem?: number; wide?: number; arcOpen?: number; trim?: string },
): void {
  const { hem = 0.5, wide = 0.1, arcOpen = 62, trim, ...paint } = look;
  const rings: Ring[] = [];
  const list: [number, 0 | 1 | 2, number][] = [
    [hem, 2, 0],
    [lerp(hem, 1.4, 0.3), 1, 0],
    [lerp(hem, 1.4, 0.62), 2, 0],
    [1.33, 1, 0],
    [1.42, 2, 0],
    [1.455, 0, 0],
    [1.49, 2, 0],
  ];
  for (const [y, upTo] of list) {
    const down = clamp01((1.42 - y) / (1.42 - hem)),
      g = torsoAt('m', Math.max(1.3, y));
    rings.push({
      at: [0, y, -0.012],
      w: g.w + (y > 1.44 ? 0.02 : 0.05) + wide * down * 0.55,
      f: g.f + 0.05,
      b: g.b + 0.03 + wide * down,
      upTo,
      colour: trim && y === hem ? trim : undefined,
    });
  }
  const used = rings.filter(r => r.upTo === undefined || b.lod <= r.upTo),
    folds = pleats(8, 0.07);
  b.tube(rings, {
    seg: 14,
    along: UP,
    kind: KIND.cloth,
    // Van voren open: alleen de schouders en de rug
    arc: [180 - arcOpen, 360 + arcOpen],
    twoSided: true,
    ...paint,
    fold: (angle, i) => lerp(1, folds(angle), clamp01((1.4 - used[i].at[1]) / 0.6)),
    weights: (_, i): Weights => {
      const y = used[i].at[1];
      return [H.cloak, H.chest, smooth(1.42, 1.0, y)];
    },
  });
}

/** Beenwindsels, laarsschachten of kousen: een laagje om het onderbeen. */
export function wraps(
  b: ShapeBuilder,
  sex: Sex,
  look: TubeLook & { from?: number; to?: number; thick?: number },
): void {
  const { from = 1.12, to = 1.95, thick = 0.014, ...paint } = look;
  if (b.lod > 1) return;
  for (const side of [1, -1]) {
    const rings: Ring[] = [],
      n = b.lod === 0 ? 6 : 2;
    for (let i = 0; i <= n; i++) {
      const t = lerp(to, from, i / n),
        p = onLeg(t),
        r = legAt(sex, t) + thick + (i % 2 && b.lod === 0 ? 0.004 : 0);
      rings.push({
        at: side > 0 ? p : mirror(p),
        w: r,
        f: r,
        b: r + (t < 1.7 ? 0.012 : 0),
        bone: side > 0 ? H.shinL : H.shinR,
        shade: i % 2 ? 1.06 : 0.86,
      });
    }
    // (evenveel zijden als het been: anders komt de broek er bij de hoeken doorheen)
    b.tube(rings, { seg: 8, along: UP, kind: KIND.cloth, ...paint });
  }
}

/** Een kraag of omslagdoek om hals en schouders. */
export function shoulderCape(
  b: ShapeBuilder,
  sex: Sex,
  look: TubeLook & { from?: number; loose?: number; ragged?: boolean },
): void {
  const { from = 1.3, loose = 0.035, ragged = false, ...paint } = look;
  const list: [number, 0 | 1 | 2, number][] = [
    [from, 2, 0.074],
    [lerp(from, 1.43, 0.5), 0, 0.07],
    [1.425, 1, 0.062],
    [1.455, 0, 0.036],
    [1.5, 2, 0.012],
  ];
  const rings: Ring[] = list.map(([y, upTo, out]) => {
    const g = torsoAt(sex, y);
    return {
      at: [0, y, 0],
      // (over de schouders heen: daar steken de bovenarmen uit)
      w: g.w + loose + out,
      f: g.f + loose * 0.8,
      b: g.b + loose * 0.8,
      bone: H.chest,
      upTo,
    };
  });
  const used = rings.filter(r => r.upTo === undefined || b.lod <= r.upTo);
  b.tube(rings, {
    seg: 14,
    along: UP,
    kind: KIND.cloth,
    square: 2.1,
    ...paint,
    fold: (angle, i) => (ragged && i === 0 ? 1 + 0.12 * Math.sin((angle * Math.PI) / 26) : 1),
    // Opzij gaat de stof mee met de arm: anders steekt een geheven arm er dwars doorheen
    weights: (angle, i): Weights => {
      const side = Math.cos((angle * Math.PI) / 180),
        far = smooth(0.45, 0.95, Math.abs(side)),
        low = smooth(1.47, 1.36, used[i].at[1]);
      return [side > 0 ? H.armL : H.armR, H.chest, 0.65 * far * low];
    },
  });
}

/** Een wit kraagje of een brede platte kraag op de schouders. */
export function collar(b: ShapeBuilder, sex: Sex, look: TubeLook & { wide?: number; loose?: number }): void {
  const { wide = 0.05, loose = 0.028, ...paint } = look;
  const low = torsoAt(sex, 1.455 - wide * 0.7),
    high = torsoAt(sex, 1.475);
  const rings: Ring[] = [
    { at: [0, 1.455 - wide * 0.7, 0], w: low.w + loose, f: low.f + loose, b: low.b + loose, bone: H.chest },
    { at: [0, 1.475, -0.004], w: high.w + loose, f: high.f + loose, b: high.b + loose, bone: H.chest },
    { at: [0, 1.5, -0.01], w: high.w * 0.86, f: high.f * 0.9, b: high.b * 0.9, ...spineBones(1.49) },
  ];
  b.tube(rings, { seg: 12, along: UP, kind: KIND.cloth, square: 2.2, ...paint });
}

/** Een open jas of vest over een hemd: van voren een spleet waar het hemd te zien is. */
export function openCoat(
  b: ShapeBuilder,
  sex: Sex,
  look: TubeLook & { hem?: number; gap?: number; loose?: number; top?: number; flare?: number },
): void {
  const { hem = 0.9, gap = 18, loose = 0.022, top = 1.47, flare = 0.02, ...paint } = look;
  const heights: [number, 0 | 1 | 2][] = [
    [hem, 2],
    [0.98, 0],
    [1.06, 1],
    [1.18, 0],
    [1.28, 1],
    [1.36, 2],
    [1.42, 1],
    [1.455, 0],
    [top, 2],
  ];
  const rings: Ring[] = [];
  for (const [y, upTo] of heights) {
    if ((y !== hem && y < hem + 0.03) || y > top + 1e-6) continue;
    const g = torsoAt(sex, Math.max(0.86, y)),
      out = (loose + flare * clamp01((1.05 - y) / 0.3)) * (y > 1.44 ? 0.75 : 1);
    rings.push({ at: [0, y, 0.004], w: g.w + out, f: g.f + out, b: g.b + out, upTo });
  }
  const used = rings.filter(r => r.upTo === undefined || b.lod <= r.upTo);
  b.tube(rings, {
    seg: 14,
    along: UP,
    square: 2.2,
    kind: KIND.cloth,
    arc: [90 + gap, 450 - gap],
    ...paint,
    weights: (angle, i): Weights => {
      const y = used[i].at[1];
      if (y < 0.97) return skirtBones(y)(angle);
      const s = spineBones(y);
      return [s.bone ?? 0, s.bone2 ?? 0, s.bone2 === undefined ? 1 : (s.share ?? 0.5)];
    },
  });
}

// ---- Hoofd: haar, baarden, mutsen en hoeden ----

export interface HeadLook extends TubeLook {
  /** Onderkant per kant van het hoofd: van voren, opzij en van achteren (hoogte). */
  brow?: number;
  side?: number;
  nape?: number;
  /** Hoe dik het om het hoofd ligt, en hoeveel extra bovenop. */
  out?: number;
  crown?: number;
  /** Rommelig (0 = strak, 0.4 = een wilde bos). */
  wild?: number;
}
/** Aan welk bot iets hangt dat van het hoofd tot op de schouders valt. */
function hangBones(y: number): Weights {
  if (y > 1.56) return [H.head, H.head, 1];
  if (y > 1.48) return [H.head, H.chest, clamp01((y - 1.46) / 0.1)];
  return [H.chest, H.head, clamp01((1.62 - y) / 0.18)];
}
/** Een schil om het hoofd: haar, een muts, een hoofddoek of een kap. Het gezicht blijft vrij. */
export function onHead(b: ShapeBuilder, sex: Sex, look: HeadLook): void {
  const { brow = 1.703, side = 1.638, nape = 1.55, out = 0.013, crown = 0.004, wild = 0, ...paint } = look;
  if (paint.upTo !== undefined && b.lod > paint.upTo) return;
  const low = (angle: number) => {
    const s = Math.sin((angle * Math.PI) / 180);
    return s > 0 ? lerp(side, brow, smooth(0.12, 0.72, s)) : lerp(side, nape, smooth(0, 0.75, -s));
  };
  const seg = b.sides(14),
    rows = b.lod === 0 ? 7 : b.lod === 1 ? 4 : 2,
    crownY = 1.7555;
  const points: V3[][] = [],
    heights: number[][] = [];
  for (let i = 0; i <= rows + 1; i++) {
    const row: V3[] = [],
      ys: number[] = [];
    for (let k = 0; k < seg; k++) {
      const angle = (360 * k) / seg,
        rad = (angle * Math.PI) / 180,
        bottom = low(angle);
      // De eerste rij ligt tegen de huid (zo heeft de rand dikte), de laatste is de kruin
      const u = i === 0 ? 0 : Math.sin((((i - 1) / rows) * Math.PI) / 2),
        y = lerp(bottom, crownY, u),
        g = headAt(sex, Math.max(1.575, y)),
        neck = clamp01((1.6 - y) / 0.12);
      const tangle = wild
        ? 1 + wild * (Math.sin(angle * 0.13 + i * 2.1) * 0.6 + Math.sin(angle * 0.29 - i * 1.3) * 0.4)
        : 1;
      const puff = i === 0 ? -0.004 : i > rows ? 0 : out * tangle,
        c = Math.cos(rad),
        d = Math.sin(rad),
        flat = i > rows ? 0 : 1;
      const w = lerp(g.w, 0.07, neck) * flat + puff,
        deep = (d > 0 ? g.f : lerp(g.b, 0.082, neck)) * flat + puff;
      const lift = clamp01((y - 1.69) / 0.0655);
      row.push([c * w, y + lift * (out + crown) + (i === 0 ? 0.002 : 0), 0.002 + d * deep - neck * 0.012]);
      ys.push(y);
    }
    points.push(row);
    heights.push(ys);
  }
  // Haar is nergens egaal: elke lok een eigen tint, en donkerder naar de nek en de oren toe
  const isHair = (paint.kind ?? KIND.hair) === KIND.hair,
    locks = (angle: number, i: number) =>
      lerp(0.6, 1.06, smooth(0, 0.6, i / rows)) * (0.84 + 0.32 * pick01(Math.round(angle)));
  b.grid(points, {
    kind: KIND.hair,
    tint: TINT.hair,
    dye: isHair ? locks : undefined,
    ...paint,
    weights: (angle, i) => hangBones(heights[i][Math.round((angle / 360) * seg) % seg]),
  });
}

/** Een baard: van oor tot oor over de kin, `long` meter onder de kin. */
export function beard(b: ShapeBuilder, look: TubeLook & { long?: number; full?: number }): void {
  const { long = 0.02, full = 0.012, ...paint } = look;
  if (b.lod > 1) return;
  const seg = b.lod === 0 ? 9 : 5,
    rows = b.lod === 0 ? 4 : 2;
  const points: V3[][] = [],
    angles: number[] = [];
  for (let k = 0; k <= seg; k++) angles.push(-4 + (188 * k) / seg);
  for (let i = 0; i <= rows + 1; i++) {
    const row: V3[] = [];
    for (const angle of angles) {
      const rad = (angle * Math.PI) / 180,
        s = Math.max(0, Math.sin(rad)),
        // Bovenrand: hoog bij de oren, over de wangen naar de mondhoeken, en onder de lippen laag
        high = lerp(1.64, 1.592, smooth(0.05, 0.75, s)) - 0.0235 * smooth(0.88, 0.975, s),
        low = lerp(1.612, 1.531 - long, smooth(0.0, 0.8, s)),
        u = Math.min(1, i / rows),
        y = lerp(low, high, u),
        g = headAt('m', Math.max(1.54, y)),
        chin = clamp01((1.56 - y) / 0.05);
      const puff = i > rows ? -0.004 : full * (0.5 + 0.7 * Math.sin(Math.PI * (0.15 + 0.7 * u)));
      row.push([
        Math.cos(rad) * (g.w * (1 - 0.18 * chin) + puff),
        y,
        0.002 + Math.sin(rad) * (g.f + puff) + chin * 0.004,
      ]);
    }
    points.push(row);
  }
  b.grid(points, { kind: KIND.hair, tint: TINT.hair, bone: H.head, ...paint, angles, closed: false });
  // De onderkant van de baard, tegen de hals aan
  if (b.lod === 0) {
    const under = points[0].map((p): V3 => [p[0] * 0.55, p[1] + 0.02, p[2] * 0.45]);
    b.grid([under, points[0]], {
      kind: KIND.hair,
      tint: TINT.hair,
      bone: H.head,
      ...paint,
      angles,
      closed: false,
    });
  }
  // De snor
  b.tube(
    [
      { at: [0.03, 1.581, 0.088], w: 0.003, f: 0.004 },
      { at: [0.013, 1.588, 0.099], w: 0.006, f: 0.007 },
      { at: [-0.013, 1.588, 0.099], w: 0.006, f: 0.007 },
      { at: [-0.03, 1.581, 0.088], w: 0.003, f: 0.004 },
    ],
    { seg: 5, front: [0, 0, 1], kind: KIND.hair, tint: TINT.hair, bone: H.head, ...paint, upTo: 0 },
  );
}

/** Een knot, staart of vlecht achter op het hoofd. */
export function hairKnot(b: ShapeBuilder, how: 'bun' | 'tail' | 'braid', look: TubeLook = {}): void {
  const paint: TubeLook = { kind: KIND.hair, tint: TINT.hair, bone: H.head, ...look };
  if (how === 'bun') {
    b.ball([0, 1.672, -0.118], [0.042, 0.04, 0.036], { ...paint, seg: 7, rows: 4, upTo: 1 });
    return;
  }
  const n = how === 'braid' ? 7 : 4,
    rings: Ring[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      y = lerp(1.67, how === 'braid' ? 1.3 : 1.44, t),
      [bone, bone2, share] = hangBones(y),
      thick = how === 'braid' ? (i % 2 ? 0.024 : 0.017) * (1 - 0.35 * t) : 0.026 * (1 - 0.55 * t * t);
    rings.push({
      at: [0, y, -0.108 - Math.sin(t * Math.PI) * 0.03 - t * 0.012],
      w: thick,
      f: thick,
      bone,
      bone2,
      share,
    });
  }
  b.tube(rings, { ...paint, seg: 6, capEnd: 'soft', capStart: 'soft', upTo: 1 });
}

/** Ringen voor een hoed: [hoogte, straal, tot welk detail, tint]. Een hoofd is langer dan breed, een hoed dus ook. */
export function hatRings(list: [number, number, (0 | 1 | 2)?, number?][], shift = 0, tip = 0): Ring[] {
  return list.map(([y, r, upTo, shade]) => ({
    at: [0, y, -0.004 + shift + (y - 1.7) * tip],
    w: r,
    f: r + 0.012,
    b: r + 0.016,
    bone: H.head,
    upTo,
    shade,
  }));
}
/** Een hoed met een rand: `brim` = hoe breed (straal), `tall` = hoogte van de bol, `droop` = hoe ver de rand hangt. */
export function brimHat(
  b: ShapeBuilder,
  look: TubeLook & {
    brim?: number;
    tall?: number;
    droop?: number;
    band?: string;
    top?: number;
    bend?: number;
  },
): void {
  const { brim = 0.17, tall = 0.09, droop = 0.012, band, top = 0.078, bend = 0, ...paint } = look,
    y = 1.703;
  const cover: TubeLook = { seg: 14, along: UP, kind: KIND.cloth, ...paint };
  // (de rand is niet overal even vlak: dat maakt hem echt)
  const wavy = (angle: number, i: number) =>
    i === 1 || i === 2 ? 1 + bend * Math.cos((angle * Math.PI) / 90 + 0.6) : 1;
  b.tube(
    hatRings([
      [y + 0.006, 0.08, 1, 0.55],
      [y - droop, brim, 2, 0.6],
      [y - droop + 0.008, brim, 2, 1.04],
      [y + 0.012, 0.096, 2, 0.88],
      [y + tall * 0.45, 0.094, 0],
      [y + tall * 0.9, top + 0.006, 2, 1.05],
      [y + tall, top * 0.72, 1, 1.08],
    ]),
    { ...cover, fold: wavy, capEnd: 'soft' },
  );
  if (band)
    b.tube(
      hatRings([
        [y + 0.008, 0.0985],
        [y + 0.032, 0.098],
      ]),
      { ...cover, colour: band, tint: TINT.none, kind: KIND.leather, upTo: 1 },
    );
}
/** Een platte pet, bouwhelm, muts of pet met klep. */
export function capHat(
  b: ShapeBuilder,
  how: 'flat' | 'helmet' | 'beanie' | 'peak',
  look: TubeLook = {},
): void {
  const cover: TubeLook = { seg: 12, along: UP, kind: KIND.cloth, ...look };
  if (how === 'flat')
    b.tube(
      hatRings(
        [
          [1.698, 0.084, 1, 0.7],
          [1.708, 0.098, 2, 0.8],
          [1.732, 0.112, 1],
          [1.755, 0.104, 2, 1.06],
          [1.772, 0.06, 2, 1.1],
        ],
        0.004,
        0.35,
      ),
      { ...cover, capEnd: 'soft' },
    );
  if (how === 'helmet')
    b.tube(
      hatRings([
        [1.694, 0.088, 1, 0.6],
        [1.69, 0.121, 2, 0.75],
        [1.698, 0.122, 2],
        [1.704, 0.106, 0],
        [1.745, 0.1, 1],
        [1.783, 0.074, 2, 1.04],
        [1.8, 0.034, 1, 1.08],
      ]),
      { ...cover, kind: KIND.paint, capEnd: 'soft' },
    );
  if (how === 'beanie')
    b.tube(
      hatRings([
        [1.682, 0.085, 1, 0.7],
        [1.678, 0.096, 2, 0.85],
        [1.712, 0.097, 1, 0.92],
        [1.713, 0.091, 2],
        [1.755, 0.082, 1, 1.03],
        [1.79, 0.05, 2, 1.08],
      ]),
      { ...cover, capEnd: 'soft' },
    );
  if (how === 'peak')
    b.tube(
      hatRings([
        [1.695, 0.084, 1, 0.7],
        [1.695, 0.093, 2, 0.9],
        [1.735, 0.09, 1],
        [1.77, 0.066, 2, 1.05],
        [1.782, 0.03, 1, 1.08],
      ]),
      { ...cover, capEnd: 'soft' },
    );
  if (how === 'flat' || how === 'peak') {
    // De klep: een half rondje naar voren
    const long = how === 'peak' ? 0.075 : 0.045;
    const visor: Ring[] = [
      { at: [0, 1.7, 0.075], w: 0.075, f: 0.02, b: 0.005, bone: H.head, shade: 0.75 },
      { at: [0, 1.694, 0.082], w: 0.077, f: long, b: 0.01, bone: H.head, shade: 0.85 },
      { at: [0, 1.7, 0.082], w: 0.077, f: long, b: 0.01, bone: H.head },
      { at: [0, 1.712, 0.075], w: 0.07, f: 0.02, b: 0.005, bone: H.head },
    ];
    b.tube(visor, { ...cover, seg: 10, arc: undefined, upTo: 1 });
  }
}

/** Een hoofddoek met een knoop achterin. */
export function headScarf(b: ShapeBuilder, sex: Sex, look: HeadLook = {}): void {
  onHead(b, sex, {
    kind: KIND.cloth,
    tint: TINT.clothB,
    brow: 1.712,
    side: 1.585,
    nape: 1.5,
    out: 0.014,
    crown: 0.004,
    ...look,
  });
  b.tube(
    [
      { at: [0, 1.545, -0.096], w: 0.022, f: 0.014, bone: H.head },
      { at: [0, 1.5, -0.118], w: 0.036, f: 0.01, bone: H.head, bone2: H.chest, share: 0.5 },
      { at: [0, 1.42, -0.135], w: 0.044, f: 0.006, bone: H.chest },
    ],
    { seg: 6, kind: KIND.cloth, tint: TINT.clothB, ...look, upTo: 0 },
  );
}

/** Een kap met een schoudermanteltje. */
export function hood(
  b: ShapeBuilder,
  sex: Sex,
  look: HeadLook & { cape?: number; wide?: number } = {},
): void {
  const { cape = 1.3, wide = 0.042, ...paint } = look;
  onHead(b, sex, {
    kind: KIND.cloth,
    brow: 1.726,
    side: 1.545,
    nape: 1.47,
    out: 0.021,
    crown: 0.012,
    ...paint,
  });
  // De punt van de kap, die achter op het hoofd omlaag zakt
  b.tube(
    [
      { at: [0, 1.752, -0.045], w: 0.058, f: 0.034 },
      { at: [0, 1.768, -0.098], w: 0.04, f: 0.03 },
      { at: [0, 1.744, -0.15], w: 0.024, f: 0.021 },
      { at: [0, 1.688, -0.178], w: 0.013, f: 0.012 },
      { at: [0, 1.64, -0.18], w: 0.006, f: 0.006 },
    ],
    { seg: 7, front: UP, kind: KIND.cloth, bone: H.head, ...paint, capEnd: 'soft', upTo: 1 },
  );
  shoulderCape(b, sex, { kind: KIND.cloth, ...paint, from: cape, loose: wide });
}
