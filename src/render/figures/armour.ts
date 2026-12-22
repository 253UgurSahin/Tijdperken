// Harnassen, helmen en uitrusting van soldaten. Alles volgt het lijf (body.ts), net als gewone kleren.
import { armAt, headAt, legAt, skirtBones, spineBones, torsoAt, torsoRing } from './body';
import { HUMAN, JOINT, mirror, onArm, onLeg } from './rig';
import { KIND, TINT, type Ring, type ShapeBuilder, type TubeLook, type Weights } from './shape';
import { clamp01, lerp, type V3 } from './vec';
import { hatRings, onHead, shoulderCape, type HeadLook } from './wear';

const UP: V3 = [0, 1, 0];
const H = HUMAN;
const SIDES = [1, -1] as const;
/** Punt voor links, of het spiegelbeeld voor rechts. */
const onSide = (side: number, p: V3): V3 => (side > 0 ? p : mirror(p));
const RAD = Math.PI / 180;

// ---- Romp en ledematen ----

/** Een borstplaat van metaal. `ridge` = een scherpe vouw over het midden van de borst. */
export function cuirass(
  b: ShapeBuilder,
  look: TubeLook & { loose?: number; hem?: number; ridge?: number } = {},
): void {
  const { loose = 0.022, hem = 1.0, ridge = 0, ...paint } = look;
  const list: [number, 0 | 1 | 2, number][] = [
    [hem, 2, 0.016],
    [hem + 0.035, 1, 0.002],
    [1.1, 0, 0],
    [1.19, 1, 0.006],
    [1.29, 1, 0.012],
    [1.35, 2, 0.006],
    [1.4, 1, 0],
    [1.44, 2, -0.004],
  ];
  const rings = list
    .filter(([y]) => y >= hem - 1e-6)
    .map(([y, upTo, extra]) => torsoRing('m', y, loose + extra, { upTo }));
  b.tube(rings, {
    seg: 16,
    along: UP,
    square: 2.25,
    kind: KIND.metal,
    fold: angle => 1 + ridge * Math.exp(-Math.pow((angle - 90) / 14, 2)),
    ...paint,
  });
}

/** Leren of bronzen stroken onder een borstplaat, zoals bij een oude krijger. */
export function strips(
  b: ShapeBuilder,
  look: TubeLook & { hem?: number; flare?: number; n?: number } = {},
): void {
  const { hem = 0.68, flare = 0.045, n = 14, ...paint } = look,
    fine = b.lod === 0;
  const rings: Ring[] = [];
  for (const y of [hem, lerp(hem, 0.99, 0.5), 0.99, 1.03]) {
    const g = torsoAt('m', Math.max(0.86, y)),
      out = 0.024 + flare * clamp01((0.99 - y) / 0.3);
    rings.push({ at: [0, y, 0.004], w: g.w + out, f: g.f + out, b: g.b + out });
  }
  const strip = (angle: number) => Math.cos(angle * RAD * n) > -0.5;
  b.tube(rings, {
    seg: fine ? n * 3 : 14,
    along: UP,
    square: 2.1,
    kind: KIND.leather,
    fold: angle => (fine && !strip(angle) ? 0.95 : 1),
    dye: angle => (fine && !strip(angle) ? 0.45 : 1),
    ...paint,
    weights: (angle, i): Weights => skirtBones(rings[i].at[1])(angle),
  });
}

/** Een plaat of beschermer om een arm of been: van `from` tot `to` (0 = begin, 1 = elleboog of knie, 2 = eind). */
export function limbGuard(
  b: ShapeBuilder,
  limb: 'arm' | 'leg',
  from: number,
  to: number,
  look: TubeLook & { thick?: number; flare?: number } = {},
): void {
  const { thick = 0.014, flare = 0, ...paint } = look,
    n = b.lod === 0 ? 3 : 1,
    upper = (from + to) / 2 < 1;
  for (const side of SIDES) {
    const rings: Ring[] = [];
    for (let i = 0; i <= n; i++) {
      const t = lerp(to, from, i / n),
        r = (limb === 'arm' ? armAt('m', t) : legAt('m', t)) + thick + flare * (i / n),
        calf = limb === 'leg' && t > 1 && t < 1.7 ? 0.012 : 0;
      let bone: number;
      if (limb === 'arm') bone = side > 0 ? (upper ? H.armL : H.foreL) : upper ? H.armR : H.foreR;
      else bone = side > 0 ? (upper ? H.thighL : H.shinL) : upper ? H.thighR : H.shinR;
      rings.push({
        at: onSide(side, limb === 'arm' ? onArm(t) : onLeg(t)),
        w: r,
        f: r * 1.04,
        b: r + calf,
        bone,
      });
    }
    b.tube(rings, { seg: 8, along: limb === 'leg' ? UP : undefined, kind: KIND.metal, ...paint });
  }
}

/** Schouderstukken: een kom over elke schouder die met de arm meebeweegt. */
export function shoulderGuards(
  b: ShapeBuilder,
  look: TubeLook & { big?: number; long?: number; only?: 1 | -1 } = {},
): void {
  const { big = 0.024, long = 0.5, only, ...paint } = look;
  for (const side of SIDES) {
    if (only && side !== only) continue;
    const bone = side > 0 ? H.armL : H.armR,
      r = armAt('m', 0) + big;
    const ring = (t: number, k: number, upTo?: 0 | 1): Ring => ({
      at: onSide(side, onArm(t)),
      w: r * k,
      f: r * k * 1.06,
      bone,
      bone2: H.chest,
      share: t < 0 ? 0.7 : 0.9,
      upTo,
    });
    b.tube(
      [ring(-0.28, 0.34), ring(-0.2, 0.78), ring(-0.02, 1.04, 1), ring(0.22, 1.08, 0), ring(long, 1.06)],
      {
        seg: 9,
        kind: KIND.metal,
        capStart: 'soft',
        ...paint,
      },
    );
  }
}

/** Een romp is geen zuivere ellips maar iets hoekiger: zo liggen banden overal net boven de stof. */
const boxy = (v: number): number => Math.sign(v) * Math.pow(Math.abs(v), 0.86);

/** Een band schuin over de borst: van een schouder naar de andere heup. side 1 = over de linkerschouder. */
export function strap(
  b: ShapeBuilder,
  look: TubeLook & { side?: 1 | -1; wide?: number; out?: number; low?: number } = {},
): void {
  const { side = 1, wide = 0.05, out = 0.03, low = 1.0, ...paint } = look,
    seg = b.sides(16),
    heights: number[][] = [];
  const row = (shift: number, more: number): V3[] => {
    const ys: number[] = [],
      points: V3[] = [];
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2,
        up = (Math.cos(a) * side + 1) / 2,
        y = lerp(low, 1.462, Math.pow(up, 0.85)) + shift,
        g = torsoAt('m', y);
      ys.push(y);
      points.push([
        boxy(Math.cos(a)) * (g.w + out + more),
        y + (y > 1.43 ? 0.022 : 0),
        boxy(Math.sin(a)) * ((Math.sin(a) > 0 ? g.f : g.b) + out + more),
      ]);
    }
    heights.push(ys);
    return points;
  };
  const half = wide / 2,
    rows =
      b.lod === 0
        ? [row(-half, -0.008), row(-half, 0), row(half, 0), row(half, -0.008)]
        : [row(-half, 0), row(half, 0)];
  b.grid(rows, {
    kind: KIND.leather,
    ...paint,
    weights: (angle, i): Weights => {
      const s = spineBones(heights[i][Math.round((angle / 360) * seg) % seg]);
      return [s.bone ?? 0, s.bone2 ?? 0, s.bone2 === undefined ? 1 : (s.share ?? 0.5)];
    },
  });
}
/** Punten op zo'n band aan de voorkant, om er iets aan te hangen (kruitflesjes, patronen). */
export function alongStrap(side: 1 | -1, n: number, out: number, low = 1.0): V3[] {
  return Array.from({ length: n }, (_, i): V3 => {
    const a = (28 + (124 * (i + 0.5)) / n) * RAD,
      up = (Math.cos(a) * side + 1) / 2,
      y = lerp(low, 1.462, Math.pow(up, 0.85)),
      g = torsoAt('m', y);
    return [boxy(Math.cos(a)) * (g.w + out), y, boxy(Math.sin(a)) * (g.f + out)];
  });
}

/** Een brede sjerp om het middel, met een los hangend eind. */
export function sash(b: ShapeBuilder, look: TubeLook & { loose?: number } = {}): void {
  const { loose = 0.026, ...paint } = look,
    cover: TubeLook = { kind: KIND.cloth, tint: TINT.team, ...paint };
  const ring = (y: number, extra: number): Ring => torsoRing('m', y, loose + extra);
  b.tube([ring(0.99, 0), ring(1.03, 0.008), ring(1.075, 0.006), ring(1.1, 0)], {
    seg: 14,
    along: UP,
    square: 2.2,
    ...cover,
  });
  const g = torsoAt('m', 1.0);
  b.tube(
    [
      { at: [g.w + loose, 1.03, 0.05], w: 0.03, f: 0.014, bone: H.hips },
      {
        at: [g.w + loose + 0.012, 0.86, 0.055],
        w: 0.04,
        f: 0.012,
        bone: H.hips,
        bone2: H.thighL,
        share: 0.7,
      },
      { at: [g.w + loose + 0.018, 0.7, 0.06], w: 0.048, f: 0.01, bone: H.thighL, bone2: H.hips, share: 0.6 },
    ],
    { seg: 6, front: [1, 0, 0], ...cover, upTo: 1 },
  );
}

/** Een tas, ransel of rugzak. */
export function backpack(b: ShapeBuilder, look: TubeLook & { size?: V3; roll?: string; at?: V3 } = {}): void {
  const { size = [0.29, 0.32, 0.13], roll, at = [0, 1.25, -0.125 - size[2] / 2], ...paint } = look,
    cover: TubeLook = { kind: KIND.leather, bone: H.chest, ...paint };
  b.box(at, size, { bevel: 0.3, ...cover });
  if (roll)
    b.tube(
      SIDES.map((side): Ring => ({
        at: [side * size[0] * 0.58, at[1] + size[1] / 2 + 0.045, at[2]],
        w: 0.05,
        f: 0.05,
      })),
      { seg: 7, ...cover, kind: KIND.cloth, tint: TINT.none, colour: roll, capStart: 'hard', capEnd: 'hard' },
    );
}

/** Zakjes op de borst of aan de riem. */
export function pouches(b: ShapeBuilder, y: number, out: number, n: number, look: TubeLook = {}): void {
  const g = torsoAt('m', y),
    bone = spineBones(y).bone;
  for (let i = 0; i < n; i++) {
    const a = (90 + (i - (n - 1) / 2) * 34) * RAD,
      facing: V3 = [Math.cos(a), 0, Math.sin(a)];
    b.box([Math.cos(a) * (g.w + out), y, Math.sin(a) * (g.f + out)], [0.066, 0.1, 0.042], {
      kind: KIND.cloth,
      bone,
      face: facing,
      upTo: 0,
      bevel: 0.25,
      ...look,
    });
  }
}

// ---- Helmen en hoeden ----

/**
 * Een vorm rond het hoofd uit ringen waarvan de rand op en neer mag gaan (een morion, een driekante steek).
 * list: [hoogte, straal, hoeveel de rand meebuigt, tot welk detail].
 */
function bentRings(
  b: ShapeBuilder,
  list: [number, number, number, (0 | 1 | 2)?][],
  bend: (angle: number) => [number, number],
  look: TubeLook,
): void {
  const seg = b.sides(18),
    used = list.filter(r => r[3] === undefined || b.lod <= r[3]);
  const rows = used.map(([y, r, much]) =>
    Array.from({ length: seg }, (_, k): V3 => {
      const angle = (360 * k) / seg,
        [lift, narrow] = bend(angle),
        c = Math.cos(angle * RAD),
        s = Math.sin(angle * RAD),
        wide = r * (1 - narrow * much);
      return [c * wide, y + lift * much, s * (wide + 0.013) - 0.004];
    }),
  );
  b.grid(rows, { bone: H.head, ...look });
}

/** Een kam over de helm: paardenhaar in de teamkleur, of een metalen rand. */
export function crest(
  b: ShapeBuilder,
  look: TubeLook & { high?: number; thick?: number; from?: number; to?: number; radius?: number } = {},
): void {
  const { high = 0.075, thick = 0.017, from = 60, to = 205, radius = 0.112, ...paint } = look,
    n = b.lod === 0 ? 8 : b.lod === 1 ? 4 : 3,
    rings: Ring[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      a = lerp(from, to, t) * RAD,
      // (in het midden het hoogst, aan de uiteinden loopt hij af)
      h = high * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.1))),
      r = radius + h / 2 - 0.006;
    rings.push({ at: [0, 1.672 + Math.sin(a) * r, Math.cos(a) * r * 1.06 - 0.004], w: h / 2, f: thick });
  }
  b.tube(rings, {
    seg: 6,
    front: [1, 0, 0],
    square: 2.6,
    kind: KIND.hair,
    tint: TINT.team,
    bone: H.head,
    capStart: 'soft',
    capEnd: 'soft',
    ...paint,
  });
}

/** Een gladde helm van metaal, met wangkleppen en een nekrand. */
export function metalHelmet(
  b: ShapeBuilder,
  look: HeadLook & { cheeks?: boolean; nose?: boolean; rim?: boolean; point?: number } = {},
): void {
  const { cheeks = true, nose = false, rim = true, point = 0, ...paint } = look,
    cover: HeadLook = { kind: KIND.metal, tint: TINT.none, ...paint };
  onHead(b, 'm', { out: 0.02, crown: 0.012, brow: 1.695, side: 1.625, nape: 1.575, ...cover });
  const metal: TubeLook = { bone: H.head, kind: KIND.metal, colour: paint.colour, part: paint.part };
  if (cheeks)
    for (const side of SIDES)
      b.box([side * 0.0755, 1.6, 0.043], [0.013, 0.1, 0.058], {
        ...metal,
        up: [side * 0.26, 1, -0.12],
        face: [0, 0.1, 1],
        upTo: 1,
        bevel: 0.3,
      });
  if (nose) b.box([0, 1.655, 0.109], [0.016, 0.085, 0.01], { ...metal, up: [0, 1, -0.12], upTo: 1 });
  if (rim)
    b.tube(
      hatRings([
        [1.692, 0.099],
        [1.704, 0.103],
        [1.716, 0.0995],
      ]),
      { seg: 14, along: UP, ...metal, arc: [0, 180], twoSided: true, upTo: 0 },
    );
  if (point)
    b.rod([0, 1.76, -0.004], [0, 1.775 + point, -0.004], 0.016, { ...metal, r2: 0.003, seg: 6, upTo: 1 });
}

/** De open helm met opstaande rand van piekeniers en schutters in de Gouden Eeuw. */
export function morion(b: ShapeBuilder, look: TubeLook = {}): void {
  const cover: TubeLook = { kind: KIND.metal, colour: '#aab0b5', ...look };
  bentRings(
    b,
    [
      [1.7, 0.086, 0, 1],
      [1.682, 0.142, 1],
      [1.69, 0.145, 1, 1],
      [1.71, 0.102, 0],
      [1.75, 0.099, 0, 0],
      [1.79, 0.078, 0],
      [1.815, 0.042, 0, 0],
      [1.822, 0.004, 0],
    ],
    angle => [0.07 * Math.pow(Math.abs(Math.sin(angle * RAD)), 3), 0.12 * Math.abs(Math.cos(angle * RAD))],
    cover,
  );
  crest(b, { ...cover, tint: TINT.none, high: 0.075, thick: 0.007, from: 18, to: 162, radius: 0.108 });
}

/** Een hoge soldatenmuts met klep, plaatje en pluim. */
export function shako(b: ShapeBuilder, look: TubeLook & { plume?: boolean } = {}): void {
  const { plume = true, ...paint } = look,
    cover: TubeLook = { seg: 14, along: UP, kind: KIND.leather, colour: '#25262b', ...paint };
  b.tube(
    hatRings([
      [1.698, 0.084, 1, 0.7],
      [1.694, 0.098, 2, 0.9],
      [1.735, 0.097, 0],
      [1.84, 0.106, 2],
      [1.855, 0.108, 1, 1.15],
      [1.857, 0.06, 2, 1.1],
    ]),
    { ...cover, capEnd: 'soft' },
  );
  // (een band in de teamkleur, het koperen plaatje en de klep)
  b.tube(
    hatRings([
      [1.7, 0.1015],
      [1.728, 0.1015],
    ]),
    { ...cover, colour: '#ffffff', tint: TINT.team, kind: KIND.cloth, upTo: 1 },
  );
  b.box([0, 1.778, 0.117], [0.05, 0.062, 0.012], {
    colour: '#d9ad45',
    kind: KIND.metal,
    bone: H.head,
    upTo: 1,
  });
  b.tube(
    [
      { at: [0, 1.7, 0.075], w: 0.076, f: 0.02, b: 0.005, bone: H.head, shade: 0.75 },
      { at: [0, 1.69, 0.082], w: 0.078, f: 0.062, b: 0.01, bone: H.head },
      { at: [0, 1.7, 0.082], w: 0.078, f: 0.06, b: 0.01, bone: H.head },
      { at: [0, 1.712, 0.075], w: 0.07, f: 0.02, b: 0.005, bone: H.head },
    ],
    { ...cover, colour: '#15161a', seg: 10, upTo: 1 },
  );
  if (plume)
    b.tube(
      [
        { at: [0, 1.845, 0.1], w: 0.012, f: 0.012 },
        { at: [0, 1.89, 0.106], w: 0.028, f: 0.026 },
        { at: [0, 1.95, 0.104], w: 0.022, f: 0.022 },
        { at: [0, 1.975, 0.1], w: 0.006, f: 0.006 },
      ],
      { seg: 7, along: UP, kind: KIND.hair, tint: TINT.team, bone: H.head, capEnd: 'soft', upTo: 1 },
    );
}

/** Een moderne gevechtshelm met stoffen overtrek, bril en kinband. */
export function combatHelmet(b: ShapeBuilder, look: HeadLook & { goggles?: boolean } = {}): void {
  const { goggles = true, ...paint } = look;
  onHead(b, 'm', {
    kind: KIND.camo,
    tint: TINT.clothA,
    out: 0.03,
    crown: 0.012,
    brow: 1.698,
    side: 1.622,
    nape: 1.585,
    ...paint,
  });
  if (goggles) {
    b.tube(
      hatRings([
        [1.728, 0.1125],
        [1.75, 0.1095],
      ]),
      { seg: 14, along: UP, kind: KIND.rubber, colour: '#24272a', bone: H.head, upTo: 1 },
    );
    b.box([0, 1.742, 0.125], [0.12, 0.04, 0.02], {
      kind: KIND.glass,
      colour: '#39434a',
      bone: H.head,
      up: [0, 1, -0.35],
      bevel: 0.35,
      upTo: 1,
    });
  }
  for (const side of SIDES)
    b.box([side * 0.077, 1.575, 0.028], [0.006, 0.11, 0.014], {
      kind: KIND.leather,
      colour: '#33362c',
      bone: H.head,
      up: [side * 0.25, 1, -0.32],
      upTo: 0,
    });
}

/** Een gesloten helm uit de toekomst, met een gloeiend vizier. */
export function visorHelmet(b: ShapeBuilder, look: TubeLook & { visor?: string; shell?: string } = {}): void {
  const { visor = '#8ff3ff', shell = '#dfe5ea', ...paint } = look,
    cover: TubeLook = { bone: H.head, kind: KIND.paint, colour: shell, ...paint };
  // (de schaal: iets ruimer dan een hoofd, met een kin)
  const list: [number, number, number, number, (0 | 1 | 2)?][] = [
    [1.52, 0.05, 0.075, 0.06],
    [1.545, 0.072, 0.108, 0.085, 1],
    [1.6, 0.089, 0.118, 0.112],
    [1.665, 0.099, 0.118, 0.124, 1],
    [1.72, 0.093, 0.104, 0.116],
    [1.765, 0.066, 0.07, 0.084, 1],
    [1.788, 0.02, 0.022, 0.028],
  ];
  b.tube(
    list.map(([y, w, f, back, upTo]): Ring => ({ at: [0, y, 0], w, f, b: back, bone: H.head, upTo })),
    { seg: 14, along: UP, square: 2.3, ...cover, capStart: 'soft', capEnd: 'soft' },
  );
  // Het vizier: een band over de voorkant
  const band = (y: number, w: number, f: number): Ring => ({ at: [0, y, 0.004], w, f, bone: H.head });
  b.tube(
    [band(1.618, 0.093, 0.121), band(1.64, 0.099, 0.128), band(1.668, 0.1, 0.124), band(1.69, 0.097, 0.112)],
    {
      seg: 14,
      along: UP,
      square: 2.3,
      arc: [18, 162],
      kind: KIND.glass,
      colour: '#16232c',
      bone: H.head,
      part: look.part,
    },
  );
  b.tube([band(1.646, 0.1005, 0.1305), band(1.658, 0.1015, 0.1295)], {
    seg: 14,
    along: UP,
    square: 2.3,
    arc: [26, 154],
    kind: KIND.glow,
    colour: visor,
    bone: H.head,
    part: look.part,
  });
}

/** De kop en vacht van een beer over hoofd en schouders. */
export function bearHood(b: ShapeBuilder, look: TubeLook = {}): void {
  const fur: TubeLook = { kind: KIND.fur, colour: '#5a4330', bone: H.head, ...look };
  shoulderCape(b, 'm', { ...fur, bone: undefined, from: 1.2, loose: 0.052, ragged: true });
  onHead(b, 'm', {
    ...fur,
    tint: fur.tint ?? TINT.none,
    out: 0.036,
    crown: 0.02,
    brow: 1.738,
    side: 1.555,
    nape: 1.42,
    wild: 0.12,
  });
  // De snuit steekt boven het voorhoofd uit, met tanden in de rand
  b.tube(
    [
      { at: [0, 1.79, 0.06], w: 0.07, f: 0.045 },
      { at: [0, 1.775, 0.125], w: 0.05, f: 0.034 },
      { at: [0, 1.765, 0.175], w: 0.036, f: 0.025 },
      { at: [0, 1.765, 0.196], w: 0.02, f: 0.014 },
    ],
    { seg: 8, front: UP, capEnd: 'soft', ...fur },
  );
  b.ball([0, 1.776, 0.196], [0.016, 0.013, 0.013], {
    colour: '#1d1713',
    kind: KIND.leather,
    bone: H.head,
    part: look.part,
    seg: 6,
    rows: 3,
    upTo: 0,
  });
  for (const side of SIDES) {
    b.ball([side * 0.08, 1.806, -0.01], [0.036, 0.036, 0.02], { ...fur, seg: 6, rows: 4, upTo: 1 });
    b.ball([side * 0.036, 1.802, 0.108], [0.008, 0.008, 0.008], {
      colour: '#15100c',
      kind: KIND.glass,
      bone: H.head,
      part: look.part,
      seg: 5,
      rows: 3,
      upTo: 0,
    });
  }
}

/** Een doek om het hoofd met een knoop en twee slippen. */
export function bandana(b: ShapeBuilder, look: HeadLook = {}): void {
  const cover: HeadLook = { kind: KIND.cloth, tint: TINT.team, ...look };
  onHead(b, 'm', { out: 0.01, crown: 0.003, brow: 1.692, side: 1.664, nape: 1.62, ...cover });
  for (const side of SIDES)
    b.tube(
      [
        { at: [side * 0.006, 1.635, -0.112], w: 0.016, f: 0.012, bone: H.head },
        { at: [side * 0.022, 1.585, -0.134], w: 0.022, f: 0.007, bone: H.head },
        { at: [side * 0.032, 1.52, -0.13], w: 0.016, f: 0.005, bone: H.head, bone2: H.chest, share: 0.6 },
      ],
      { seg: 5, kind: KIND.cloth, tint: cover.tint, colour: cover.colour, part: cover.part, upTo: 1 },
    );
}

/** Een band om het voorhoofd, met een veer. */
export function headband(b: ShapeBuilder, look: TubeLook & { feather?: string } = {}): void {
  const { feather, ...paint } = look,
    cover: TubeLook = { kind: KIND.cloth, tint: TINT.team, bone: H.head, ...paint };
  const at = (y: number, out: number): Ring => {
    const g = headAt('m', y);
    return { at: [0, y, 0.002], w: g.w + out, f: g.f + out, b: g.b + out };
  };
  b.tube([at(1.682, 0.016), at(1.697, 0.021), at(1.712, 0.021)], {
    seg: 12,
    along: UP,
    square: 2.1,
    ...cover,
  });
  if (feather)
    b.grid(
      [
        [
          [-0.07, 1.7, -0.062],
          [-0.082, 1.7, -0.074],
        ],
        [
          [-0.07, 1.8, -0.082],
          [-0.112, 1.79, -0.125],
        ],
        [
          [-0.1, 1.895, -0.13],
          [-0.108, 1.888, -0.14],
        ],
      ],
      {
        closed: false,
        angles: [0, 180],
        twoSided: true,
        colour: feather,
        kind: KIND.hair,
        bone: H.head,
        part: look.part,
        upTo: 1,
      },
    );
}

/** Een steek: een hoed waarvan de rand aan drie kanten omhoog staat. */
export function tricorn(b: ShapeBuilder, look: TubeLook & { trim?: string } = {}): void {
  const { trim = '#d9ad45', ...paint } = look,
    cover: TubeLook = { kind: KIND.cloth, colour: '#2a2422', ...paint };
  // Punten van voren en links- en rechtsachter; ertussen staat de rand omhoog
  const bend = (angle: number): [number, number] => {
    const up = 0.5 - 0.5 * Math.cos(3 * (angle - 90) * RAD);
    return [0.085 * up, 0.42 * up];
  };
  bentRings(
    b,
    [
      [1.704, 0.082, 0, 1],
      [1.695, 0.2, 1],
      [1.703, 0.2, 1, 1],
      [1.71, 0.1, 0.1],
      [1.75, 0.096, 0, 0],
      [1.785, 0.078, 0],
      [1.8, 0.004, 0],
    ],
    bend,
    cover,
  );
  if (b.lod === 0)
    bentRings(
      b,
      [
        [1.692, 0.203, 1],
        [1.707, 0.205, 1],
        [1.708, 0.197, 1],
      ],
      bend,
      { ...cover, colour: trim, tint: TINT.none },
    );
}

/** Een gouden kroon, eventueel om een helm heen (straal). */
export function crown(b: ShapeBuilder, look: TubeLook & { radius?: number; y?: number } = {}): void {
  const { radius = 0.1, y = 1.715, ...paint } = look,
    gold: TubeLook = { kind: KIND.metal, colour: '#e8b93a', bone: H.head, twoSided: true, ...paint },
    points = 8;
  if (b.lod > 1) {
    b.tube(
      hatRings([
        [y, radius],
        [y + 0.055, radius + 0.008],
      ]),
      { seg: 8, along: UP, ...gold },
    );
    return;
  }
  const seg = points * 2,
    row = (high: (k: number) => number, r: number): V3[] =>
      Array.from({ length: seg }, (_, k): V3 => {
        const a = (k / seg) * Math.PI * 2;
        return [Math.cos(a) * r, y + high(k), Math.sin(a) * (r + 0.014) - 0.004];
      });
  b.grid(
    [
      row(() => 0, radius),
      row(() => 0.03, radius + 0.004),
      row(k => (k % 2 ? 0.038 : 0.085), radius + 0.012),
    ],
    {
      ...gold,
    },
  );
  if (b.lod === 0)
    for (let k = 0; k < points; k++) {
      const a = (k / points) * Math.PI * 2;
      b.ball(
        [Math.cos(a) * (radius + 0.013), y + 0.09, Math.sin(a) * (radius + 0.027) - 0.004],
        [0.009, 0.009, 0.009],
        {
          ...gold,
          twoSided: false,
          colour: k % 2 ? '#c23b36' : '#f4d46a',
          seg: 5,
          rows: 3,
        },
      );
    }
}

/** Twee hoorns aan een helm. */
export function horns(b: ShapeBuilder, look: TubeLook & { long?: number } = {}): void {
  const { long = 0.2, ...paint } = look;
  for (const side of SIDES) {
    const rings: Ring[] = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4,
        r = lerp(0.026, 0.003, t);
      rings.push({
        at: [side * (0.085 + long * Math.sin(t * 1.35) * 0.72), 1.725 + long * t * t * 1.0, 0.0 + 0.03 * t],
        w: r,
        f: r,
        upTo: i % 2 ? 0 : undefined,
      });
    }
    b.tube(rings, { seg: 6, kind: KIND.wood, colour: '#d9cba8', bone: H.head, capEnd: 'soft', ...paint });
  }
}

/** Een nekring of ketting van goud. */
export function torc(b: ShapeBuilder, look: TubeLook = {}): void {
  const g = torsoAt('m', 1.465),
    ring = (y: number, out: number): Ring => ({
      at: [0, y, 0.004],
      w: g.w + out,
      f: g.f + out + 0.012,
      b: g.b + out,
      bone: H.chest,
    });
  b.tube([ring(1.452, 0.012), ring(1.458, 0.026), ring(1.475, 0.026), ring(1.482, 0.01)], {
    seg: 14,
    along: UP,
    kind: KIND.metal,
    colour: '#e0b23c',
    ...look,
  });
}

/** Schouderstukken van een officier: een plaatje met franje. */
export function epaulettes(b: ShapeBuilder, look: TubeLook = {}): void {
  for (const side of SIDES) {
    const [x, y, z] = JOINT.shoulder;
    b.ball(onSide(side, [x - 0.01, y + 0.068, z]), [0.075, 0.02, 0.062], {
      kind: KIND.metal,
      colour: '#e0b23c',
      bone: side > 0 ? H.armL : H.armR,
      seg: 9,
      rows: 3,
      square: 2.6,
      upTo: 1,
      ...look,
    });
  }
}
