// De vorm van de draak: één glad geschubd lijf van staartpunt tot kop, vier poten, vliezige vleugels en hoorns. Zijn
// schat hoort bij hem (zie treasure.ts): zo is alles samen één figuur.
import { skinAlong, sliceAt, type Station } from './curve';
import { defineFigure } from './draw';
import { DRAGON, SPINE, WINGS, headScale, headWay, onHead, spineHold, type WingBones } from './dragonrig';
import { treasure } from './treasure';
import { KIND, rgb, type ShapeBuilder, type Weights } from './shape';
import { add, lerp, mix, scale, smooth, sub, type V3 } from './vec';

const BACK = rgb('#4b1a0e'),
  SIDE = rgb('#9c3018'),
  BELLY = rgb('#c99a58'),
  THIN = rgb('#b4502c'),
  VEIN = rgb('#55200f'),
  HORN = '#3a2d24',
  HORN_TIP = '#a99a7c',
  CLAW = '#241d18',
  MOUTH_RED = '#5c1614',
  TOOTH = '#e9e0c8',
  EYE = '#ffb52e';

/** De huid op punt t van het lijf: donker op de rug, rood opzij, en goudgele platen op de buik. */
function hide(t: number, angle: number): V3 {
  const high = Math.sin((angle * Math.PI) / 180),
    under = smooth(-0.3, -0.72, high),
    plate = Math.floor(t * 9) % 2 ? 0.82 : 1.04,
    band = 0.93 + 0.13 * Math.sin(t * 7.3) * smooth(0, 0.6, high);
  const flank = scale(mix(SIDE, BACK, smooth(0.1, 0.95, high)), band);
  return mix(flank, scale(BELLY, plate), under);
}

/** Een poot, hoorn of vinger: punten met hun dikte (en eventueel een andere dikte van voor naar achter). */
const limb = (up: V3, ...list: [V3, number, number?][]): Station[] =>
  list.map(([at, w, high = w]) => ({ at, up, w, top: high, low: high }));
const fixed = (bone: number) => (): Weights => [bone, bone, 1];

/** Een kromme nagel of tand, van dik naar een scherpe punt. */
function hook(b: ShapeBuilder, bone: number, colour: string, up: V3, ...list: [V3, number][]): void {
  skinAlong(b, limb(up, ...list), {
    rings: [3, 2, 1],
    seg: 5,
    kind: KIND.leather,
    colour,
    hold: fixed(bone),
    upTo: 1,
  });
}

/** Eén tand: een puntje van vier kanten. */
function tooth(b: ShapeBuilder, bone: number, from: V3, to: V3): void {
  b.rod(from, to, 0.026, { r2: 0.004, seg: 4, colour: TOOTH, kind: KIND.leather, bone, upTo: 0 });
}

/** Een poot die op de rots rust, met drie tenen en klauwen die over de rand haken. */
function leg(b: ShapeBuilder, stations: Station[], toes: V3[]): void {
  const paw = stations[stations.length - 1].at;
  skinAlong(b, stations, {
    rings: [12, 7, 4],
    seg: 11,
    kind: KIND.scales,
    tone: (t, angle) => scale(hide(t + 4, 90 + (angle - 90) * 0.55), t > 3 ? 0.86 : 1),
    hold: fixed(DRAGON.body),
  });
  for (const tip of toes) {
    const way = sub(tip, paw),
      knuckle = add(add(paw, scale(way, 0.55)), [0, 0.07, 0]);
    skinAlong(b, limb([0, 1, 0], [paw, 0.075], [knuckle, 0.07], [tip, 0.05]), {
      rings: [3, 2, 1],
      seg: 7,
      kind: KIND.scales,
      tone: () => scale(SIDE, 0.8),
      hold: fixed(DRAGON.body),
      upTo: 1,
    });
    const claw = add(tip, scale(way, 0.36));
    hook(
      b,
      DRAGON.body,
      CLAW,
      [0, 1, 0],
      [add(tip, scale(way, -0.08)), 0.048],
      [add(claw, [0, -0.02, 0]), 0.032],
      [add(claw, add(scale(way, 0.16), [0, -0.15, 0])), 0.004],
    );
  }
}

/** Stekels over de hele rug, van de nek tot bijna aan de staartpunt; ze leunen naar achteren. */
function spikes(b: ShapeBuilder): void {
  if (b.lod === 2) return;
  let n = 0;
  for (let t = 14.7; t > 0.9; t -= 0.29) {
    if (b.lod === 1 && n++ % 2) continue;
    const s = sliceAt(SPINE, t),
      high = 0.07 + 0.5 * s.top,
      foot = add(s.at, scale(s.up, s.top * 0.86)),
      tip = add(foot, add(scale(s.up, high), scale(s.along, -0.62 * high))),
      held = spineHold(t);
    b.tube(
      [
        { at: foot, w: 0.02 + high * 0.13, f: high * 0.46, colour: HORN },
        { at: mix(foot, tip, 0.5), w: 0.012 + high * 0.07, f: high * 0.24, colour: '#5a4636' },
        { at: tip, w: 0.004, f: 0.004, colour: HORN_TIP },
      ],
      { seg: 6, front: s.along, kind: KIND.leather, weights: () => held },
    );
  }
}

function skull(b: ShapeBuilder): void {
  const up = headWay([0, 1, 0]),
    k = headScale(1);
  const station = (z: number, y: number, w: number, top: number, low: number): Station => ({
    at: onHead([0, y, z]),
    up,
    w: w * k,
    top: top * k,
    low: low * k,
  });
  // Schedel en bovenkaak
  skinAlong(
    b,
    [
      station(-0.34, 0, 0.19, 0.18, 0.18),
      station(-0.08, 0.02, 0.265, 0.23, 0.2),
      station(0.18, 0.03, 0.25, 0.2, 0.1),
      station(0.46, -0.01, 0.17, 0.14, 0.065),
      station(0.78, -0.03, 0.135, 0.11, 0.055),
      station(1.0, -0.03, 0.125, 0.125, 0.05),
      station(1.12, -0.045, 0.07, 0.07, 0.035),
    ],
    {
      rings: [18, 8, 4],
      seg: 14,
      square: 2.5,
      kind: KIND.scales,
      tone: (t, angle) => {
        const high = Math.sin((angle * Math.PI) / 180);
        return high < -0.62 && t > 1.6
          ? rgb(MOUTH_RED)
          : scale(mix(SIDE, BACK, smooth(0.2, 0.9, high)), 1.05);
      },
      hold: fixed(DRAGON.head),
    },
  );
  // De onderkaak, een stukje open
  skinAlong(
    b,
    [
      station(-0.06, -0.12, 0.2, 0.05, 0.1),
      station(0.28, -0.17, 0.17, 0.03, 0.075),
      station(0.66, -0.19, 0.115, 0.025, 0.06),
      station(0.94, -0.18, 0.08, 0.022, 0.045),
    ],
    {
      rings: [10, 5, 2],
      seg: 11,
      square: 2.6,
      kind: KIND.scales,
      tone: (_, angle) =>
        Math.sin((angle * Math.PI) / 180) > 0.45 ? rgb(MOUTH_RED) : mix(SIDE, BELLY, 0.55),
      hold: fixed(DRAGON.jaw),
    },
  );
  // De tong
  skinAlong(
    b,
    limb(
      up,
      [onHead([0, -0.13, 0.1]), 0.06, 0.02],
      [onHead([0, -0.12, 0.5]), 0.05, 0.016],
      [onHead([0, -0.13, 0.8]), 0.015, 0.008],
    ),
    { rings: [5, 2, 1], seg: 6, colour: '#a1322c', kind: KIND.skin, hold: fixed(DRAGON.jaw), upTo: 0 },
  );
  for (const side of [1, -1]) {
    const at = (x: number, y: number, z: number) => onHead([side * x, y, z]);
    // Een gloeiend oog onder een zware wenkbrauw
    b.ball(at(0.2, 0.112, 0.24), scale([0.05, 0.05, 0.062], k), {
      kind: KIND.glow,
      colour: EYE,
      bone: DRAGON.head,
      seg: 7,
      upTo: 1,
    });
    b.ball(at(0.242, 0.112, 0.262), scale([0.012, 0.043, 0.014], k), {
      kind: KIND.skin,
      colour: '#120806',
      bone: DRAGON.head,
      seg: 5,
      upTo: 0,
    });
    skinAlong(
      b,
      limb(
        up,
        [at(0.2, 0.2, -0.1), 0.05],
        [at(0.235, 0.2, 0.13), 0.062],
        [at(0.19, 0.165, 0.36), 0.045],
        [at(0.12, 0.1, 0.55), 0.015],
      ),
      { rings: [7, 3, 1], seg: 7, kind: KIND.scales, tone: () => BACK, hold: fixed(DRAGON.head), upTo: 1 },
    );
    // Neusgat, met een bobbel eromheen
    b.ball(at(0.078, 0.055, 0.98), scale([0.04, 0.04, 0.06], k), {
      kind: KIND.scales,
      colour: '#7a2418',
      bone: DRAGON.head,
      seg: 7,
      upTo: 1,
    });
    b.ball(at(0.092, 0.07, 1.03), scale([0.02, 0.018, 0.026], k), {
      kind: KIND.skin,
      colour: '#140907',
      bone: DRAGON.head,
      seg: 5,
      upTo: 0,
    });
    // De grote hoorn, een kleinere op de wang en een stekel aan de kaak
    skinAlong(
      b,
      limb(
        up,
        [at(0.13, 0.15, -0.1), 0.085],
        [at(0.23, 0.32, -0.32), 0.075],
        [at(0.36, 0.38, -0.6), 0.054],
        [at(0.45, 0.32, -0.86), 0.03],
        [at(0.43, 0.36, -1.08), 0.006],
      ),
      {
        rings: [10, 5, 3],
        seg: 8,
        kind: KIND.leather,
        tone: t =>
          scale(mix(rgb(HORN), rgb(HORN_TIP), smooth(1.6, 4, t)), Math.floor(t * 5) % 2 ? 0.86 : 1.05),
        hold: fixed(DRAGON.head),
      },
    );
    hook(
      b,
      DRAGON.head,
      HORN,
      up,
      [at(0.24, 0.02, -0.08), 0.055],
      [at(0.36, 0.04, -0.32), 0.036],
      [at(0.4, 0.08, -0.62), 0.005],
    );
    hook(
      b,
      DRAGON.head,
      HORN,
      up,
      [at(0.23, -0.1, -0.02), 0.045],
      [at(0.32, -0.12, -0.2), 0.03],
      [at(0.35, -0.12, -0.42), 0.004],
    );
    hook(
      b,
      DRAGON.jaw,
      HORN,
      up,
      [at(0.07, -0.24, 0.74), 0.026],
      [at(0.08, -0.31, 0.7), 0.018],
      [at(0.08, -0.38, 0.62), 0.003],
    );
    // Tanden: boven een grote hoektand vooraan, onder ertussen
    if (b.lod === 0)
      for (let i = 0; i < 7; i++) {
        const z = 0.36 + i * 0.1,
          wide = lerp(0.185, 0.105, i / 6),
          long = i === 5 ? 0.14 : i % 2 ? 0.09 : 0.065;
        tooth(b, DRAGON.head, at(wide - 0.018, -0.06, z), at(wide - 0.012, -0.07 - long, z + 0.012));
        if (i < 6)
          tooth(
            b,
            DRAGON.jaw,
            at(wide - 0.045, -0.17, z + 0.04),
            at(wide - 0.034, -0.15 + long * 0.8, z + 0.06),
          );
      }
  }
}

/** Eén vleugel: arm, onderarm en drie vingers met een vlies ertussen, dat achteraan aan het lijf vastzit. */
function wing(b: ShapeBuilder, w: WingBones, first: number): void {
  const [arm, fore, hand] = [first, first + 1, first + 2],
    up: V3 = [0, 0, 1];
  const bones: V3[] = [w.shoulder, w.elbow, w.wrist];
  skinAlong(
    b,
    limb(
      up,
      [add(w.shoulder, scale(sub(w.shoulder, w.elbow), 0.22)), 0.24],
      [w.shoulder, 0.22],
      [mix(w.shoulder, w.elbow, 0.5), 0.15],
      [w.elbow, 0.12],
    ),
    {
      rings: [8, 4, 2],
      seg: 9,
      kind: KIND.scales,
      tone: (_, angle) => hide(4, 90 + (angle - 90) * 0.4),
      hold: t => [arm, DRAGON.body, smooth(0.2, 1.3, t)],
    },
  );
  skinAlong(b, limb(up, [w.elbow, 0.125], [mix(w.elbow, w.wrist, 0.35), 0.11], [w.wrist, 0.08]), {
    rings: [6, 3, 2],
    seg: 8,
    kind: KIND.scales,
    tone: () => scale(SIDE, 0.8),
    hold: t => [fore, arm, smooth(-0.6, 0.5, t)],
  });
  // De vingers staan een beetje bol; het vlies zit er over de hele lengte aan vast
  const fingers = w.tips.map(tip =>
    limb(up, [w.wrist, 0.07], [add(mix(w.wrist, tip, 0.45), [0, 0.1, 0.05]), 0.042], [tip, 0.01]),
  );
  const along = (finger: number, v: number): V3 => sliceAt(fingers[finger], v * 2).at;
  for (const finger of fingers)
    skinAlong(b, finger, {
      rings: [8, 4, 1],
      seg: 6,
      kind: KIND.leather,
      tone: () => VEIN,
      hold: fixed(hand),
    });
  // Een klauw op de pols
  hook(
    b,
    hand,
    CLAW,
    up,
    [w.wrist, 0.06],
    [add(w.wrist, [0, 0.16, 0.05]), 0.045],
    [add(w.wrist, [0, 0.3, 0.16]), 0.005],
  );
  /** Een stuk vlies: `at` geeft de plek bij u (0..1, van vinger naar vinger) en v (0..1, van de arm naar de rand). */
  const web = (at: (u: number, v: number) => V3, hold: (u: number) => Weights) => {
    const n = [9, 4, 2][b.lod],
      rows: V3[][] = [];
    for (let i = 0; i <= n; i++) {
      const row: V3[] = [];
      for (let k = 0; k <= n; k++) {
        const u = k / n,
          v = i / n,
          // (tussen de vingers bolt het vlies naar achteren)
          sag = 0.3 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.8 + 0.1));
        row.push(add(at(u, v), [0, 0, -sag]));
      }
      rows.push(row);
    }
    b.grid(rows, {
      kind: KIND.wing,
      twoSided: true,
      closed: false,
      angles: rows[0].map((_, k) => k / n),
      weights: hold,
      dye: (u, i) =>
        scale(mix(VEIN, THIN, (0.25 + 0.75 * Math.sin(Math.PI * u)) * (0.35 + (0.65 * i) / n)), 1),
    });
  };
  /** Het vlies tussen twee vingers, met een boog uit de rand. */
  const fan = (one: number, two: number) =>
    web(
      (u, v) => {
        const far = v * (1 - 0.24 * Math.sin(Math.PI * u));
        return mix(along(one, far), along(two, far), u);
      },
      () => [hand, hand, 1],
    );
  fan(0, 1);
  fan(1, 2);
  web(
    (u, v) => {
      // Bovenaan loopt het langs de arm, onderaan van de laatste vinger naar het lijf
      const top = u < 0.5 ? mix(bones[2], bones[1], u * 2) : mix(bones[1], bones[0], u * 2 - 1),
        low = add(mix(w.tips[2], w.root, u), [0, 0.42 * Math.sin(Math.PI * u), 0]),
        bow = sub(along(2, v), mix(w.wrist, w.tips[2], v));
      return add(mix(top, low, v), scale(bow, 1 - u));
    },
    u =>
      u < 0.4
        ? [hand, fore, 1 - u / 0.4]
        : u < 0.7
          ? [fore, arm, 1 - (u - 0.4) / 0.3]
          : [arm, DRAGON.body, 1 - (u - 0.7) / 0.3],
  );
}

function dragon(b: ShapeBuilder): void {
  skinAlong(b, SPINE, {
    rings: [70, 36, 18],
    seg: 17,
    square: 2.15,
    kind: KIND.scales,
    tone: hide,
    hold: spineHold,
  });
  spikes(b);
  skull(b);
  treasure(b);
  wing(b, WINGS.left, DRAGON.wingL);
  wing(b, WINGS.right, DRAGON.wingR);
  const front: V3 = [0, 0.3, 1];
  // Voorpoten: gestrekt naar voren, met de klauwen om de rand van de rots
  leg(
    b,
    limb(
      front,
      [[0.62, 3.0, 0.62], 0.3, 0.34],
      [[0.98, 2.55, 0.5], 0.26, 0.3],
      [[1.12, 2.16, 0.4], 0.17, 0.18],
      [[1.13, 2.06, 0.86], 0.145],
      [[1.09, 1.99, 1.32], 0.12],
      [[1.08, 1.96, 1.52], 0.13, 0.08],
    ),
    [
      [0.88, 1.9, 1.84],
      [1.08, 1.88, 1.92],
      [1.28, 1.9, 1.83],
    ],
  );
  leg(
    b,
    limb(
      front,
      [[-0.02, 2.98, 0.86], 0.3, 0.34],
      [[-0.45, 2.5, 0.8], 0.26, 0.3],
      [[-0.64, 2.12, 0.68], 0.17, 0.18],
      [[-0.6, 2.0, 1.18], 0.145],
      [[-0.5, 1.92, 1.62], 0.12],
      [[-0.47, 1.88, 1.8], 0.13, 0.08],
    ),
    [
      [-0.67, 1.8, 2.12],
      [-0.47, 1.77, 2.2],
      [-0.27, 1.8, 2.13],
    ],
  );
  // Achterpoten: opgevouwen tegen het lijf
  leg(
    b,
    limb(
      front,
      [[-0.25, 2.45, -1.25], 0.3, 0.36],
      [[0.1, 2.55, -1.0], 0.36, 0.42],
      [[0.52, 2.56, -0.55], 0.22, 0.24],
      [[0.54, 2.2, -0.86], 0.15],
      [[0.56, 2.02, -1.08], 0.12],
      [[0.68, 1.94, -0.6], 0.13, 0.08],
    ),
    [
      [0.52, 1.87, -0.26],
      [0.71, 1.86, -0.2],
      [0.9, 1.87, -0.28],
    ],
  );
  leg(
    b,
    limb(
      front,
      [[-1.1, 2.45, -1.0], 0.3, 0.36],
      [[-1.24, 2.5, -0.62], 0.36, 0.42],
      [[-1.27, 2.5, -0.05], 0.22, 0.24],
      [[-1.36, 2.15, -0.34], 0.15],
      [[-1.42, 1.96, -0.56], 0.12],
      [[-1.36, 1.88, -0.05], 0.13, 0.08],
    ),
    [
      [-1.54, 1.8, 0.28],
      [-1.35, 1.79, 0.34],
      [-1.16, 1.8, 0.28],
    ],
  );
}

/** De naam van dit figuur (zie legends.ts en statue.ts). */
export const DRAGON_KIND = 'legende-draak';
defineFigure(DRAGON_KIND, dragon, false);
