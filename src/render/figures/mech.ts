// Hoe een mech eruitziet: een lopende machine op het skelet van een mens (dus in mensenmaten; het spel tekent hem
// ruim twee keer zo groot).
import { defineFigure } from './draw';
import { slab } from './parts';
import { ARM_DIR, HUMAN as H, JOINT, onArm } from './rig';
import { KIND, TINT, type ShapeBuilder, type TubeLook } from './shape';
import type { V3 } from './vec';

const ARMOUR: TubeLook = { kind: KIND.paint, tint: TINT.clothA },
  FRAME: TubeLook = { kind: KIND.metal, colour: '#3a3e44' },
  TEAM: TubeLook = { kind: KIND.paint, tint: TINT.team },
  LIGHT: TubeLook = { kind: KIND.glow, colour: '#9fd8ff' };

export function mech(b: ShapeBuilder): void {
  for (const s of [1, -1] as const) {
    const left = s > 0,
      thigh = left ? H.thighL : H.thighR,
      shin = left ? H.shinL : H.shinR,
      foot = left ? H.footL : H.footR,
      upper = left ? H.armL : H.armR,
      lower = left ? H.foreL : H.foreR,
      side = (p: V3): V3 => [s * p[0], p[1], p[2]];
    // Heup, dijbeen en knie
    b.ball(side([0.15, JOINT.hip[1], 0]), [0.085, 0.1, 0.1], { ...FRAME, bone: H.hips, seg: 9, rows: 4 });
    slab(
      b,
      [
        [0.11, JOINT.hip[1] + 0.03],
        [-0.1, JOINT.hip[1] + 0.01],
        [-0.085, 0.6],
        [-0.02, 0.54],
        [0.12, 0.6],
        [0.14, 0.76],
      ],
      0.07,
      { ...ARMOUR, bone: thigh },
      { x: s * 0.165 },
    );
    b.box(side([0.24, 0.74, 0.01]), [0.02, 0.2, 0.12], { ...TEAM, bone: thigh, upTo: 1 });
    b.tube(
      [
        { at: side([0.09, 0.515, 0.01]), w: 0.062, f: 0.062, crease: true },
        { at: side([0.24, 0.515, 0.01]), w: 0.062, f: 0.062, crease: true },
      ],
      { seg: 10, along: [1, 0, 0], ...FRAME, bone: shin, capStart: 'hard', capEnd: 'hard' },
    );
    // Onderbeen: smal bij de knie, breed scheenschild, zuigers achteraan
    slab(
      b,
      [
        [0.08, 0.5],
        [-0.07, 0.48],
        [-0.12, 0.3],
        [-0.06, 0.1],
        [0.08, 0.1],
        [0.14, 0.3],
      ],
      0.075,
      { ...ARMOUR, bone: shin },
      { x: s * 0.165 },
    );
    b.box(side([0.165, 0.33, 0.13]), [0.1, 0.22, 0.04], { ...FRAME, bone: shin, up: [0, 1, -0.1], upTo: 1 });
    for (const x of [0.125, 0.205])
      b.rod(side([x, 0.44, -0.09]), side([x, 0.13, -0.08]), 0.014, { ...FRAME, seg: 5, bone: shin, upTo: 0 });
    // Voet met drie tenen
    slab(
      b,
      [
        [0.12, 0.1],
        [-0.12, 0.1],
        [-0.15, 0.0],
        [0.2, 0.0],
        [0.19, 0.045],
      ],
      0.085,
      { ...FRAME, bone: foot },
      { x: s * 0.16 },
    );
    for (const x of [0.1, 0.165, 0.23])
      b.box(side([x, 0.03, 0.22]), [0.05, 0.055, 0.1], { ...ARMOUR, bone: foot, upTo: 0 });
    // Schouder: een dikke plaat met een lamp, daaronder de arm met het kanon
    b.ball(side([JOINT.shoulder[0] + 0.05, JOINT.shoulder[1], 0]), [0.08, 0.08, 0.08], {
      ...FRAME,
      bone: upper,
      seg: 9,
      rows: 4,
    });
    slab(
      b,
      [
        [0.13, 1.38],
        [0.16, 1.5],
        [0.05, 1.6],
        [-0.12, 1.58],
        [-0.16, 1.44],
        [-0.1, 1.34],
      ],
      0.07,
      { ...ARMOUR, bone: H.chest },
      { x: s * 0.31 },
    );
    b.box(side([0.385, 1.48, 0]), [0.02, 0.12, 0.2], { ...TEAM, bone: H.chest });
    b.ball(side([0.3, 1.5, 0.165]), [0.026, 0.026, 0.016], {
      ...LIGHT,
      bone: H.chest,
      seg: 6,
      rows: 3,
      upTo: 0,
    });
    /** Een punt op de arm, `t` van schouder (0) via elleboog (1) naar pols (2), opgeschoven naar buiten. */
    const arm = (t: number): V3 => {
      const p = onArm(t);
      return side([p[0] + 0.045, p[1], p[2]]);
    };
    b.tube(
      [
        { at: arm(0.1), w: 0.05, f: 0.05 },
        { at: arm(0.95), w: 0.045, f: 0.045 },
      ],
      { seg: 8, ...FRAME, bone: upper },
    );
    b.tube(
      [
        { at: arm(0.25), w: 0.066, f: 0.075, crease: true },
        { at: arm(0.75), w: 0.066, f: 0.075, crease: true },
      ],
      { seg: 6, square: 4, ...ARMOUR, bone: upper, capStart: 'hard', capEnd: 'hard', upTo: 1 },
    );
    const out: V3 = [s * ARM_DIR[0], ARM_DIR[1], 0],
      far = (t: number, more: number): V3 => {
        const p = arm(t);
        return [p[0] + out[0] * more, p[1] + out[1] * more, p[2]];
      };
    b.tube(
      [
        { at: far(1, -0.09), w: 0.06, f: 0.07, crease: true },
        { at: far(1, 0.02), w: 0.082, f: 0.092, crease: true },
        { at: far(1.8, 0), w: 0.076, f: 0.082, crease: true },
      ],
      { seg: 6, square: 4, ...ARMOUR, bone: lower, capStart: 'hard', capEnd: 'hard' },
    );
    for (const [x, z] of b.lod === 2
      ? [[0, 0]]
      : [
          [0.028, 0.028],
          [-0.028, 0.028],
          [0, -0.034],
        ]) {
      const a = far(1.75, 0),
        c = far(1.75, 0.36);
      b.rod([a[0] + x, a[1], a[2] + z], [c[0] + x, c[1], c[2] + z], 0.021, { ...FRAME, seg: 6, bone: lower });
    }
    b.tube(
      [
        { at: far(1.75, 0.24), w: 0.064, f: 0.064, crease: true },
        { at: far(1.75, 0.29), w: 0.064, f: 0.064, crease: true },
      ],
      { seg: 8, ...FRAME, bone: lower, capStart: 'hard', capEnd: 'hard', upTo: 1 },
    );
  }
  // Bekken en taille
  b.box([0, JOINT.hip[1] + 0.02, 0], [0.26, 0.13, 0.2], { ...FRAME, bone: H.hips });
  b.box([0, JOINT.hip[1] - 0.02, 0.1], [0.12, 0.16, 0.05], { ...TEAM, bone: H.hips, upTo: 1 });
  b.tube(
    [
      { at: [0, 1.0, 0], w: 0.1, f: 0.09 },
      { at: [0, 1.14, 0], w: 0.09, f: 0.08 },
    ],
    { seg: 9, ...FRAME, bone: H.chest, along: [0, 1, 0] },
  );
  // Romp: een schuine cockpit met een glazen ruit
  slab(
    b,
    [
      [0.18, 1.12],
      [0.29, 1.27],
      [0.24, 1.42],
      [0.06, 1.62],
      [-0.2, 1.6],
      [-0.26, 1.36],
      [-0.2, 1.12],
    ],
    0.235,
    { ...ARMOUR, bone: H.chest },
    { lean: 0.12 },
  );
  slab(
    b,
    [
      [0.252, 1.425],
      [0.262, 1.425],
      [0.088, 1.62],
      [0.076, 1.616],
    ],
    0.15,
    { kind: KIND.glass, colour: '#16242c', bone: H.chest },
    { lean: 0.2 },
  );
  b.box([0, 1.4, 0.26], [0.26, 0.018, 0.02], { ...LIGHT, bone: H.chest });
  b.box([0, 1.25, 0.285], [0.2, 0.07, 0.03], { ...TEAM, bone: H.chest, up: [0, 0.8, 0.6], upTo: 1 });
  for (const x of [-0.17, 0.17])
    b.box([x, 1.3, 0.262], [0.07, 0.1, 0.02], { ...FRAME, bone: H.chest, upTo: 0 });
  // Rug: motor met twee uitlaten, en een vlag van zijn volk
  b.box([0, 1.36, -0.29], [0.32, 0.32, 0.14], { ...FRAME, bone: H.chest });
  for (const x of [-0.1, 0.1]) {
    b.rod([x, 1.44, -0.33], [x, 1.76, -0.38], 0.034, { ...FRAME, seg: 8, bone: H.chest, upTo: 1 });
    b.ball([x, 1.3, -0.365], [0.035, 0.035, 0.016], {
      kind: KIND.glow,
      tint: TINT.team,
      bone: H.chest,
      seg: 7,
      rows: 3,
      upTo: 0,
    });
  }
  // Raketwerper op de linkerschouder, zoeklicht en antenne
  b.box([0.2, 1.7, -0.06], [0.14, 0.12, 0.24], { ...ARMOUR, bone: H.chest });
  for (const [x, y] of [
    [0.17, 1.73],
    [0.23, 1.73],
    [0.17, 1.675],
    [0.23, 1.675],
  ])
    b.box([x, y, 0.062], [0.04, 0.036, 0.012], {
      colour: '#15161a',
      kind: KIND.rubber,
      bone: H.chest,
      bevel: 0,
      upTo: 0,
    });
  b.rod([-0.18, 1.58, -0.14], [-0.2, 2.02, -0.2], 0.007, { ...FRAME, seg: 3, bone: H.chest, upTo: 1 });
}
defineFigure('machine-mech', mech, false);
