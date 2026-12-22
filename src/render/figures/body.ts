// Het lijf van een mens: hoofd, hals, romp, armen, handen, benen en voeten, met echte verhoudingen (1,75 m).
import { HUMAN, JOINT, mirror, onArm, onLeg } from './rig';
import { KIND, TINT, type Ring, type ShapeBuilder, type TubeLook, type Weights } from './shape';
import { clamp01, lerp, smooth, type V3 } from './vec';

export type Sex = 'm' | 'v';

const BONES = HUMAN;

/** Doorsnede van de romp op een hoogte: halve breedte, en diepte naar voren en achteren. */
export interface Girth {
  w: number;
  f: number;
  b: number;
}
// [hoogte, breedte, voor, achter]
const TORSO_MAN: [number, number, number, number][] = [
  [0.78, 0.13, 0.075, 0.09],
  [0.86, 0.163, 0.095, 0.118],
  [0.93, 0.168, 0.1, 0.122],
  [1.02, 0.153, 0.104, 0.1],
  [1.09, 0.149, 0.105, 0.094],
  [1.18, 0.16, 0.115, 0.104],
  [1.28, 0.176, 0.126, 0.115],
  [1.35, 0.182, 0.12, 0.119],
  [1.4, 0.17, 0.1, 0.112],
  [1.435, 0.132, 0.078, 0.096],
  [1.46, 0.098, 0.066, 0.08],
  [1.49, 0.064, 0.058, 0.064],
];
const TORSO_WOMAN: [number, number, number, number][] = [
  [0.78, 0.135, 0.075, 0.095],
  [0.86, 0.172, 0.098, 0.126],
  [0.93, 0.174, 0.102, 0.128],
  [1.02, 0.146, 0.096, 0.096],
  [1.09, 0.13, 0.092, 0.084],
  [1.18, 0.139, 0.105, 0.092],
  [1.27, 0.156, 0.138, 0.102],
  [1.34, 0.163, 0.12, 0.107],
  [1.395, 0.152, 0.09, 0.1],
  [1.43, 0.116, 0.068, 0.086],
  [1.46, 0.084, 0.057, 0.071],
  [1.49, 0.054, 0.049, 0.055],
];
/** De romp op hoogte y. */
export function torsoAt(sex: Sex, y: number): Girth {
  const table = sex === 'm' ? TORSO_MAN : TORSO_WOMAN;
  let i = 0;
  while (i + 2 < table.length && table[i + 1][0] < y) i++;
  const a = table[i],
    b = table[i + 1],
    t = clamp01((y - a[0]) / (b[0] - a[0]));
  return { w: lerp(a[1], b[1], t), f: lerp(a[2], b[2], t), b: lerp(a[3], b[3], t) };
}
/** Dikte van de arm (0 = schouder, 1 = elleboog, 2 = pols). */
export function armAt(sex: Sex, t: number): number {
  const m = t < 0.25 ? lerp(0.062, 0.056, t * 4) : t < 1 ? lerp(0.056, 0.043, (t - 0.25) / 0.75) : 0;
  const fore = t < 1.3 ? lerp(0.043, 0.046, (t - 1) / 0.3) : lerp(0.046, 0.03, (t - 1.3) / 0.7);
  return (t < 1 ? m : fore) * (sex === 'm' ? 1 : 0.86);
}
/** Dikte van het been (0 = heup, 1 = knie, 2 = enkel). */
export function legAt(sex: Sex, t: number): number {
  const thigh = lerp(0.088, 0.058, clamp01(t)),
    calf = t < 1.35 ? lerp(0.056, 0.059, (t - 1) / 0.35) : lerp(0.059, 0.037, (t - 1.35) / 0.65);
  return (t < 1 ? thigh : calf) * (sex === 'm' ? 1 : 0.97);
}

/** Welke botten de romp op hoogte y volgt. */
export function spineBones(y: number): Pick<Ring, 'bone' | 'bone2' | 'share'> {
  const joints: [number, number][] = [
    [JOINT.spine[1], BONES.hips],
    [JOINT.chest[1], BONES.spine],
    [JOINT.neck[1] + 0.02, BONES.chest],
    [JOINT.head[1] + 0.02, BONES.neck],
    [9, BONES.head],
  ];
  // Rond elk gewricht (5 cm boven en onder) loopt de stof zacht over van het ene bot in het andere
  for (let i = 0; i + 1 < joints.length; i++) {
    const [at, below] = joints[i],
      above = joints[i + 1][1];
    if (y < at - 0.05) return { bone: below };
    if (y < at + 0.05) return { bone: above, bone2: below, share: (y - at + 0.05) / 0.1 };
  }
  return { bone: BONES.head };
}

/** Een ring om de romp op hoogte y, `loose` meter ruimer dan het lijf. */
export function torsoRing(sex: Sex, y: number, loose = 0, more: Partial<Ring> = {}): Ring {
  const g = torsoAt(sex, y);
  // (de rug is hol en de borst staat iets naar voren: zo staat iemand natuurlijk rechtop)
  const z = y > 1.2 ? 0 : 0.004;
  return { at: [0, y, z], w: g.w + loose, f: g.f + loose, b: g.b + loose, ...spineBones(y), ...more };
}

const UP: V3 = [0, 1, 0];

/** De romp van heup tot hals. */
export function torso(
  b: ShapeBuilder,
  sex: Sex,
  look: TubeLook & { loose?: number; from?: number; to?: number },
): void {
  const { loose = 0, from = 0.8, to = 1.49, ...rest } = look;
  const heights: [number, 0 | 1 | 2][] = [
    [0.8, 2],
    [0.88, 1],
    [0.94, 0],
    [1.02, 1],
    [1.09, 2],
    [1.18, 0],
    [1.27, 1],
    [1.345, 2],
    [1.4, 1],
    [1.435, 0],
    [1.46, 1],
    [1.49, 2],
  ];
  const rings = heights
    .filter(([y]) => y >= from - 1e-6 && y <= to + 1e-6)
    .map(([y, upTo]) => torsoRing(sex, y, loose * (y > 1.44 ? 0.5 : 1), { upTo }));
  b.tube(rings, { seg: 14, along: UP, square: 2.3, ...rest });
}

/** De botten van een rok: links van het midden volgt hij het linkerbeen, rechts het rechterbeen. */
export function skirtBones(y: number, reach = 1): (angle: number) => Weights {
  // Bovenaan hangt de rok aan het bekken, lager steeds meer aan de benen. Onder de knie valt hij langs het
  // onderbeen omlaag: anders staat een lange rok recht vooruit als iemand knielt of zit.
  const down = smooth(0.98, 0.72, y) * reach,
    low = smooth(0.62, 0.36, y);
  return angle => {
    const side = Math.cos((angle * Math.PI) / 180),
      left = side >= 0,
      far = Math.abs(side),
      thigh = left ? BONES.thighL : BONES.thighR,
      shin = left ? BONES.shinL : BONES.shinR,
      back = smooth(0.1, -0.5, Math.sin((angle * Math.PI) / 180));
    // De achterkant hangt vooral aan het bekken en gaat maar half mee met de benen: anders wipt de zoom bij elke
    // stap omhoog, en steekt hij aan de voorkant uit als iemand zit
    if (low > 0 && back > 0.5) return [shin, BONES.hips, low * (far < 0.45 ? 0.35 : 0.5)];
    // In het midden trekken beide benen even hard; opzij alleen het eigen been, samen met het bekken
    if (down > 0.5 && far < 0.45) {
      const share = 0.5 + far * 1.1;
      return low > 0.5
        ? [shin, left ? BONES.shinR : BONES.shinL, share]
        : [thigh, left ? BONES.thighR : BONES.thighL, share];
    }
    if (low > 0) return [shin, thigh, low];
    return [thigh, BONES.hips, clamp01(down * (0.45 + 0.55 * far) * (1 - 0.4 * back))];
  };
}

/**
 * Een been van heup tot enkel (blote huid, broek of kous). `loose` = hoeveel ruimer dan het been. `under` = hoe hoog
 * de zoom hangt van de rok of tuniek eroverheen: daarboven is het been dunner, anders steekt het door de stof.
 */
export function legs(
  b: ShapeBuilder,
  sex: Sex,
  look: TubeLook & { from?: number; to?: number; loose?: number; looseEnd?: number; under?: number },
): void {
  const { from = -0.08, to = 2, loose = 0, looseEnd = loose, under = 2, ...rest } = look;
  const steps: [number, 0 | 1 | 2][] = [
    [-0.08, 2],
    [0.25, 0],
    [0.55, 1],
    [0.86, 0],
    [1, 2],
    [1.14, 0],
    [1.35, 1],
    [1.65, 0],
    [2, 2],
  ];
  for (const side of [1, -1]) {
    const thigh = side > 0 ? BONES.thighL : BONES.thighR,
      shin = side > 0 ? BONES.shinL : BONES.shinR;
    const used = steps.filter(([t]) => t > from + 0.05 && t < to - 0.05);
    const list: [number, 0 | 1 | 2][] = [[from, 2], ...used, [to, 2]];
    const rings: Ring[] = list.map(([t, upTo]) => {
      const p = onLeg(Math.max(0, t)),
        hidden = 0.032 * smooth(under + 0.02, under + 0.16, p[1]),
        r = legAt(sex, Math.max(0, t)) + lerp(loose, looseEnd, clamp01((t - from) / (to - from))) - hidden;
      if (t < 0) p[1] -= t * 0.4;
      // De kuit zit aan de achterkant, de dij is van voren iets boller
      const calf = t > 1.1 && t < 1.7 ? 0.012 : 0;
      return {
        at: side > 0 ? p : mirror(p),
        w: r,
        f: r * (t < 1 ? 1.08 : 0.95),
        b: r * (t < 1 ? 1.05 : 1) + calf,
        bone: shin,
        bone2: thigh,
        share: smooth(0.86, 1.14, t),
        upTo,
      };
    });
    // (van onder naar boven: dan is links en rechts in elke ring hetzelfde)
    b.tube(rings.reverse(), { seg: 8, kind: KIND.skin, along: UP, ...rest });
  }
}

/** Beide armen (blote huid of mouw) van schouder tot `to` (2 = pols). */
export function arms(
  b: ShapeBuilder,
  sex: Sex,
  look: TubeLook & { from?: number; to?: number; loose?: number; looseEnd?: number },
): void {
  const { from = 0, to = 2, loose = 0, looseEnd = loose, ...rest } = look;
  const steps: [number, 0 | 1 | 2][] = [
    [0.22, 1],
    [0.45, 0],
    [0.72, 1],
    [0.9, 0],
    [1, 2],
    [1.12, 0],
    [1.32, 1],
    [1.7, 0],
  ];
  for (const side of [1, -1]) {
    const upper = side > 0 ? BONES.armL : BONES.armR,
      fore = side > 0 ? BONES.foreL : BONES.foreR;
    const flip = (p: V3) => (side > 0 ? p : mirror(p));
    const rings: Ring[] = [];
    // De ronde schouder begint in de romp, zodat er nooit een kier is
    if (from <= 0) {
      const s: V3 = [JOINT.shoulder[0] - (sex === 'v' ? 0.012 : 0), JOINT.shoulder[1], JOINT.shoulder[2]],
        r = armAt(sex, 0) + loose;
      rings.push({
        at: flip([s[0] - 0.085, s[1] + 0.012, s[2]]),
        w: r * 0.6,
        f: r * 0.95,
        bone: BONES.chest,
      });
      rings.push({
        at: flip([s[0] - 0.038, s[1] + 0.012, s[2]]),
        w: r * 0.88,
        f: r * 1.1,
        bone: BONES.chest,
        bone2: upper,
        share: 0.6,
      });
      rings.push({
        at: flip([s[0] + 0.006, s[1] - 0.006, s[2]]),
        w: r * 1.02,
        f: r * 1.1,
        bone: upper,
        bone2: BONES.chest,
        share: 0.75,
      });
    }
    const inside = steps.filter(([t]) => t > from + 0.05 && t < to - 0.05);
    const list: [number, 0 | 1 | 2][] = [...(from > 0 ? [[from, 2] as [number, 2]] : []), ...inside, [to, 2]];
    for (const [t, upTo] of list) {
      const r = armAt(sex, t) + lerp(loose, looseEnd, clamp01((t - from) / (to - from)));
      const p = onArm(t);
      // (bij een vrouw zitten de schouders wat dichter bij elkaar)
      if (sex === 'v') p[0] -= 0.012 * (1 - t / 2);
      rings.push({
        at: flip(p),
        w: r,
        f: r * 1.04,
        bone: fore,
        bone2: upper,
        share: smooth(0.86, 1.14, t),
        upTo,
      });
    }
    b.tube(rings, { seg: 8, kind: KIND.skin, ...rest });
  }
}

/** Handen: een licht gebogen handpalm met vingers en een duim, of (`fist`) vuisten om een wapen. */
export function hands(b: ShapeBuilder, look: TubeLook & { fist?: boolean } = {}): void {
  const { fist = false, ...rest } = look;
  if (b.lod > 1) return;
  for (const side of [1, -1]) {
    const bone = side > 0 ? BONES.handL : BONES.handR,
      flip = (p: V3) => (side > 0 ? p : mirror(p));
    const along = (d: number, inside = 0, front = 0): V3 => {
      // Langs de arm verder, een stukje naar de handpalm toe en naar voren (de duimkant)
      const p = onArm(2 + d / 0.25);
      return flip([p[0] - 0.788 * inside, p[1] - 0.616 * inside, p[2] + front]);
    };
    const palm: Ring[] = [
      { at: along(-0.012), w: 0.024, f: 0.029, bone },
      { at: along(0.022, 0.001), w: 0.021, f: 0.038, bone, upTo: 0 },
      { at: along(0.07, 0.004), w: 0.019, f: 0.043, bone },
      { at: along(0.112, 0.016), w: 0.016, f: 0.039, bone, upTo: 0 },
      { at: along(0.146, 0.036), w: 0.012, f: 0.031, bone },
      { at: along(0.157, 0.05), w: 0.006, f: 0.018, bone, upTo: 0 },
    ];
    const paint: TubeLook = { seg: 6, kind: KIND.skin, tint: TINT.skin, capEnd: 'soft', ...rest };
    if (fist) {
      // De vingers gekruld om de steel, met de duim erover
      b.tube(
        [
          ...palm.slice(0, 3),
          { at: along(0.108, 0.012), w: 0.014, f: 0.042, bone, upTo: 0 },
          { at: along(0.118, 0.034), w: 0.011, f: 0.04, bone },
          { at: along(0.1, 0.056), w: 0.011, f: 0.038, bone, upTo: 0 },
          { at: along(0.074, 0.054), w: 0.009, f: 0.034, bone },
        ],
        paint,
      );
      b.tube(
        [
          { at: along(0.026, 0.008, 0.03), w: 0.012, f: 0.013, bone },
          { at: along(0.062, 0.034, 0.046), w: 0.012, f: 0.012, bone },
          { at: along(0.078, 0.062, 0.03), w: 0.009, f: 0.01, bone },
        ],
        { ...paint, seg: 4, upTo: 0 },
      );
      continue;
    }
    b.tube(palm, paint);
    b.tube(
      [
        { at: along(0.022, 0.008, 0.026), w: 0.012, f: 0.013, bone },
        { at: along(0.062, 0.022, 0.05), w: 0.012, f: 0.013, bone },
        { at: along(0.094, 0.034, 0.054), w: 0.008, f: 0.009, bone },
      ],
      { ...paint, seg: 4, upTo: 0 },
    );
  }
}

/** De hals. */
export function neck(b: ShapeBuilder, sex: Sex, look: TubeLook = {}): void {
  const r = sex === 'm' ? 0.056 : 0.047;
  b.tube(
    [
      { at: [0, 1.44, -0.012], w: r * 1.35, f: r * 1.15, b: r * 1.25, bone: BONES.chest },
      { at: [0, 1.485, -0.014], w: r * 1.04, f: r, ...spineBones(1.485), upTo: 1 },
      { at: [0, 1.56, -0.004], w: r * 0.98, f: r * 0.95, bone: BONES.neck, bone2: BONES.head, share: 0.4 },
    ],
    { seg: 9, along: UP, kind: KIND.skin, tint: TINT.skin, ...look },
  );
}

/** [hoogte, halve breedte, voor, achter, tot welk detail]: van onder de kin tot de kruin. */
const HEAD_MAN: [number, number, number, number, 0 | 1 | 2][] = [
  [1.532, 0.03, 0.078, 0.03, 0],
  [1.54, 0.044, 0.094, 0.045, 2],
  [1.562, 0.057, 0.097, 0.06, 1],
  [1.585, 0.064, 0.094, 0.078, 0],
  [1.612, 0.07, 0.092, 0.092, 1],
  [1.64, 0.074, 0.086, 0.1, 2],
  [1.664, 0.0765, 0.094, 0.103, 0],
  [1.695, 0.0755, 0.088, 0.101, 1],
  [1.725, 0.064, 0.068, 0.086, 0],
  [1.746, 0.042, 0.042, 0.058, 2],
  [1.755, 0.014, 0.012, 0.02, 0],
];
/** Halve breedte en diepte van het hoofd op hoogte y (voor haar en hoeden). */
export function headAt(sex: Sex, y: number): Girth {
  const k = sex === 'm' ? 1 : 0.95;
  let i = 0;
  while (i + 2 < HEAD_MAN.length && HEAD_MAN[i + 1][0] < y) i++;
  const a = HEAD_MAN[i],
    b = HEAD_MAN[i + 1],
    t = clamp01((y - a[0]) / (b[0] - a[0]));
  return { w: lerp(a[1], b[1], t) * k, f: lerp(a[2], b[2], t) * k, b: lerp(a[3], b[3], t) * k };
}
/** Het hoofd met een neus en oren. Ogen, wenkbrauwen en mond tekent de shader (zie look.ts). */
export function head(b: ShapeBuilder, sex: Sex): void {
  const k = sex === 'm' ? 1 : 0.95;
  const rings: Ring[] = HEAD_MAN.map(([y, w, f, back, upTo], i) => ({
    at: [0, 1.56 + (y - 1.56) * (sex === 'm' ? 1 : 0.97), 0.002] as V3,
    // (een vrouwengezicht is van onderen smaller)
    w: w * k * (sex === 'v' && i < 4 ? 0.9 : 1),
    f: f * k,
    b: back * k,
    bone: BONES.head,
    upTo,
  }));
  b.tube(rings, {
    seg: 12,
    along: UP,
    square: 2.15,
    kind: KIND.face,
    tint: TINT.skin,
    capStart: 'soft',
    capEnd: 'soft',
  });
  if (b.lod > 0) return;
  // De neus: een klein wigje met de punt onderaan
  const bone = BONES.head;
  b.tube(
    [
      { at: [0, 1.654, 0.084 * k], w: 0.0085, f: 0.009, bone },
      { at: [0, 1.625, 0.092 * k], w: 0.0115, f: 0.018, bone },
      { at: [0, 1.605, 0.095 * k], w: 0.0165, f: 0.024, bone },
      { at: [0, 1.596, 0.09 * k], w: 0.014, f: 0.012, bone },
    ],
    { seg: 5, front: [0, 0, 1], kind: KIND.skin, tint: TINT.skin, capEnd: 'soft' },
  );
  for (const side of [1, -1])
    b.tube(
      [
        { at: [side * 0.071 * k, 1.606, -0.004], w: 0.006, f: 0.008, bone },
        { at: [side * 0.081 * k, 1.632, -0.01], w: 0.008, f: 0.017, bone },
        { at: [side * 0.08 * k, 1.652, -0.013], w: 0.006, f: 0.012, bone },
      ],
      { seg: 5, kind: KIND.skin, tint: TINT.skin, capStart: 'soft', capEnd: 'soft', along: UP },
    );
}

/** Voeten: schoenen, laarzen of blote voeten. `high` = hoe hoog de schacht komt (meter). */
export function feet(b: ShapeBuilder, look: TubeLook & { high?: number; big?: number; sole?: string }): void {
  const { high = 0.12, big = 0, sole, ...rest } = look;
  for (const side of [1, -1]) {
    const flip = (p: V3) => (side > 0 ? p : mirror(p)),
      foot = side > 0 ? BONES.footL : BONES.footR,
      shin = side > 0 ? BONES.shinL : BONES.shinR,
      x = JOINT.ankle[0],
      z = JOINT.ankle[2];
    // De voet zelf: van hiel naar tenen (de ringen staan dwars op de looprichting)
    const front: V3 = [0, 1, 0];
    const paint: TubeLook = { seg: 7, kind: KIND.leather, square: 2.4, ...rest };
    const at = (dz: number, y: number): V3 => flip([x + dz * 0.05, y, z + dz]);
    b.tube(
      [
        { at: at(-0.058 - big, 0.04), w: 0.022 + big, f: 0.028, b: 0.034, bone: foot },
        { at: at(-0.035, 0.05), w: 0.035 + big, f: 0.05 + big, b: 0.049, bone: foot, upTo: 0 },
        { at: at(0.02, 0.052), w: 0.037 + big, f: 0.052 + big, b: 0.051, bone: foot },
        { at: at(0.075, 0.036), w: 0.043 + big, f: 0.033 + big, b: 0.035, bone: foot, upTo: 1 },
        { at: at(0.13, 0.028), w: 0.043 + big, f: 0.022 + big, b: 0.027, bone: foot },
        { at: at(0.165 + big, 0.022), w: 0.026 + big, f: 0.012 + big, b: 0.02, bone: foot, upTo: 0 },
      ],
      { ...paint, front, capStart: 'soft', capEnd: 'soft' },
    );
    if (sole && b.lod === 0)
      b.box(at(0.052, 0.006), [0.078 + big * 2, 0.014, 0.212 + big * 2], {
        colour: sole,
        kind: KIND.leather,
        bone: foot,
        part: look.part,
      });
    // De schacht om de enkel (en hoger bij laarzen)
    const top = Math.max(high, 0.11),
      rings: Ring[] = [
        { at: flip([x, 0.06, z + 0.004]), w: 0.04 + big, f: 0.05 + big, bone: foot },
        { at: flip([x, 0.1, z]), w: 0.042 + big, f: 0.047 + big, bone: shin, bone2: foot, share: 0.6 },
      ];
    if (top > 0.16) {
      const calf = (y: number) => legAt('m', 2 - (y - JOINT.ankle[1]) / (JOINT.knee[1] - JOINT.ankle[1]));
      for (const y of [0.2, 0.3, 0.38]) {
        if (y > top - 0.03) continue;
        rings.push({
          at: flip([x - (y - 0.085) * 0.008, y, z + (y - 0.085) * 0.067]),
          w: calf(y) + 0.008 + big,
          f: calf(y) + 0.008 + big,
          b: calf(y) + 0.018 + big,
          bone: shin,
          upTo: 0,
        });
      }
      const r = calf(top) + 0.013 + big;
      rings.push({
        at: flip([x - (top - 0.085) * 0.008, top, z + (top - 0.085) * 0.067]),
        w: r,
        f: r,
        b: r + 0.006,
        bone: shin,
      });
    } else rings.push({ at: flip([x, top, z]), w: 0.044 + big, f: 0.046 + big, bone: shin });
    b.tube(rings, { ...paint, square: 2, along: UP, capEnd: top > 0.16 ? 'soft' : undefined });
  }
}
