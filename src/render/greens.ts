// Groen voor de bouwdoos: struiken, boompjes, hagen, bloemen en gewassen op akkers.
import * as T3 from 'three';
import { TAU } from '../config';
import { hash2 } from '../util/random';
import { Joined, joined } from './joined';
import { C, bx, cy, detail, gCyl, gIco, gOct, mat, mk, sp } from './kit';

const a = new T3.Vector3(),
  n = new T3.Vector3(),
  side = new T3.Vector3(),
  mid = new T3.Vector3(),
  look = new T3.Vector3();

/**
 * Eén blaadje (een geknikte ruit) op plek `n` van een bol, dat een beetje uitsteekt. `big` is hoe lang het is. De richting
 * voor het licht is vooral die van de bol: zo is de kruin als geheel rond belicht, met ruwe randen.
 */
function leafOn(j: Joined, seed: number, big: number, shade: number): void {
  const turn = hash2(seed, 3, 4) * TAU;
  // Een willekeurige richting langs de bol, iets naar buiten gebogen
  a.set(Math.cos(turn), hash2(seed, 5, 4) - 0.7, Math.sin(turn));
  a.addScaledVector(n, -a.dot(n)).normalize().addScaledVector(n, 0.45).normalize();
  side.crossVectors(a, n).normalize();
  mid.copy(n).multiplyScalar(0.88 + hash2(seed, 6, 4) * 0.12);
  const at = (along: number, wide: number, lift: number) => [
    mid.x + a.x * along + side.x * wide + n.x * lift,
    mid.y + a.y * along + side.y * wide + n.y * lift,
    mid.z + a.z * along + side.z * wide + n.z * lift,
  ];
  const foot = at(-big * 0.45, 0, 0),
    tip = at(big * 0.55, 0, 0),
    right = at(0, big * 0.34, -big * 0.08),
    left = at(0, -big * 0.34, -big * 0.08);
  look.copy(n).addScaledVector(side, 0.35).normalize();
  j.triangle([...foot, ...right, ...tip], [look.x, look.y, look.z], shade);
  look.copy(n).addScaledVector(side, -0.35).normalize();
  j.triangle([...foot, ...tip, ...left], [look.x, look.y, look.z], shade * 0.9);
}

/** Een bladerbol met straal 1: een donkere kern met losse blaadjes eromheen. */
const leafBall = (kind: number, leaves: number) =>
  joined(`blad${kind}-${leaves}`, j => {
    const core = gIco(1).clone();
    core.setAttribute(
      'shade',
      new T3.Float32BufferAttribute(new Float32Array(core.attributes.position.count).fill(0.5), 1),
    );
    j.add(core, 0, 0, 0, 0.84, 0.84, 0.84);
    for (let i = 0; i < leaves; i++) {
      // Punten netjes verdeeld over een bol (in een spiraal), elk een beetje verschoven
      const up = 1 - (2 * (i + 0.5)) / leaves,
        flat = Math.sqrt(1 - up * up),
        turn = i * 2.39996 + hash2(i, kind, 1) * 0.5;
      n.set(Math.cos(turn) * flat, up, Math.sin(turn) * flat);
      const light = 0.68 + hash2(i, kind, 2) * 0.45 + up * 0.18;
      leafOn(j, i * 13 + kind * 101, 0.5 + hash2(i, kind, 7) * 0.22, light);
    }
  });

/** Een struik (of een pluk van een kruin) met straal r, met het midden op x, y, z. */
export function bush(
  g: T3.Object3D,
  r: number,
  x: number,
  y: number,
  z: number,
  c: string = C.leaf,
  tall = 1,
): void {
  if (!detail) {
    sp(g, r, c, x, y, z, 0, tall);
    return;
  }
  const kind = Math.abs(Math.round((x * 5 + z * 9 + y * 3) * 7)) % 3;
  mk(leafBall(kind, r < 0.1 ? 26 : 64), mat(c), g, x, y, z, r, r * tall, r, x * 9 + z * 4);
}

/** Een boom van h hoog met een kruin van ongeveer r breed: een stam met takken en een paar bladerbollen. */
export function yardTree(
  g: T3.Object3D,
  x: number,
  z: number,
  h: number,
  r: number,
  c: string = C.leaf,
): void {
  const trunk = h - r * 0.7;
  cy(g, 0.035 + h * 0.018, trunk, C.log, x, 0, z, 6, 0.02 + h * 0.008);
  if (!detail) {
    sp(g, r, c, x, h, z, 0, 0.9);
    return;
  }
  // Drie takken naar de bollen toe
  const turn = x * 3 + z * 5;
  for (let k = 0; k < 3; k++) {
    const t = turn + (k / 3) * TAU,
      px = x + Math.cos(t) * r * 0.45,
      pz = z + Math.sin(t) * r * 0.45,
      py = h - r * 0.15 + (k - 1) * r * 0.16;
    const branch = mk(gCyl(0.4, 1, 5), mat(C.log), g, x, trunk * 0.72, z, 0.018, h * 0.36, 0.018);
    branch.rotation.set(Math.sin(t) * 0.55, 0, -Math.cos(t) * 0.55);
    bush(g, r * (0.6 + (k % 2) * 0.08), px, py, pz, c, 0.85);
  }
  bush(g, r * 0.62, x, h + r * 0.34, z, c, 0.9);
}

/** Een geschoren haag van w bij d en h hoog, met de voet op (x, y, z). */
export function hedge(
  g: T3.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
): void {
  bx(g, w * 0.94, h * 0.95, d * 0.86, C.leafdark, x, y, z, ry);
  if (!detail) return;
  const name = `haag${w.toFixed(2)}x${h.toFixed(2)}x${d.toFixed(2)}`;
  const leaves = joined(name, j => {
    const count = Math.min(220, Math.round((w * h * 2 + w * d + h * d * 2) * 420));
    for (let i = 0; i < count; i++) {
      // Een plek op de bovenkant of op een van de zijkanten, naar hoe groot die zijn
      const pick = hash2(i, 1, 9) * (w * d + w * h * 2 + h * d * 2),
        u = hash2(i, 2, 9) - 0.5,
        v = hash2(i, 3, 9);
      let px: number, py: number, pz: number;
      if (pick < w * d) {
        [px, py, pz] = [u * w, h, (v - 0.5) * d];
        n.set(0, 1, 0);
      } else if (pick < w * d + w * h * 2) {
        const s = i % 2 ? 1 : -1;
        [px, py, pz] = [u * w, v * h, (s * d) / 2];
        n.set(0, 0, s);
      } else {
        const s = i % 2 ? 1 : -1;
        [px, py, pz] = [(s * w) / 2, v * h, u * d];
        n.set(s, 0, 0);
      }
      const one = new Joined();
      leafOn(one, i, 0.62, 0.8 + hash2(i, 4, 9) * 0.5);
      // (het blad staat op een bol met straal 1: haal die straal er weer af)
      j.add(one.shape(), px - n.x * 0.05, py - n.y * 0.05, pz - n.z * 0.05, 0.055, 0.055, 0.055);
    }
  });
  mk(leaves, mat(C.leaf), g, x, y, z, 1, 1, 1, ry);
}

/** Een sprietje of smal blad vanaf (x, y, z), `long` lang, dat naar `turn` toe buigt. Van twee kanten te zien. */
function blade(
  j: Joined,
  x: number,
  y: number,
  z: number,
  long: number,
  turn: number,
  lean: number,
  wide: number,
  shade: number,
): void {
  const cx = Math.cos(turn),
    cz = Math.sin(turn),
    foot = [x - cz * wide, y, z + cx * wide],
    foot2 = [x + cz * wide, y, z - cx * wide],
    tip = [x + cx * long * lean, y + long * (1 - lean * 0.45), z + cz * long * lean];
  // (de richting voor het licht staat vooral omhoog: anders is de helft van de sprieten zwart)
  j.triangle([...foot, ...tip, ...foot2], [cx * -0.3, 0.9, cz * -0.3], shade);
  j.triangle([...foot, ...foot2, ...tip], [cx * 0.3, 0.9, cz * 0.3], shade * 0.92);
}

/**
 * Bloemen met blad op de gegeven plekken (rond `at`); de kleuren wisselen elkaar af. De vorm wordt onder `name` bewaard:
 * gebruik voor andere plekken dus een andere naam.
 */
export function flowers(
  g: T3.Object3D,
  name: string,
  spots: readonly (readonly [number, number])[],
  colours: readonly string[],
  y: number,
  size = 1,
  tulip = false,
  at: readonly [number, number] = [0, 0],
): void {
  const green = joined(`${name}-groen`, j => {
    spots.forEach(([x, z], i) => {
      const leaves = tulip ? 2 : 4;
      for (let k = 0; k < leaves; k++)
        blade(
          j,
          x,
          0,
          z,
          (0.06 + hash2(i, k, 21) * 0.035) * size,
          hash2(i, k, 22) * TAU,
          0.45 + hash2(i, k, 23) * 0.3,
          0.011 * size,
          0.75 + hash2(i, k, 24) * 0.5,
        );
      blade(j, x, 0, z, headHeight(i, size), i, 0.05, 0.004 * size, 0.9);
    });
  });
  mk(green, mat(C.leaf), g, at[0], y, at[1], 1, 1, 1).castShadow = false;
  colours.forEach((c, k) => {
    const heads = joined(`${name}-kop${k}`, j => {
      spots.forEach(([x, z], i) => {
        if (i % colours.length !== k) return;
        const r = (0.017 + hash2(i, 5, 25) * 0.009) * size,
          top = headHeight(i, size);
        if (tulip) j.add(gOct(), x, top, z, r * 0.8, r * 1.35, r * 0.8, i);
        else
          j.add(gCyl(1, 0.2, 5), x, top, z, r * 1.25, r * 0.7, r * 1.25, i, (hash2(i, 6, 26) - 0.3) * 0.9, 0);
      });
    });
    mk(heads, mat(c), g, at[0], y, at[1], 1, 1, 1).castShadow = false;
  });
}
const headHeight = (i: number, size: number) => (0.075 + hash2(i, 4, 27) * 0.04) * size;

/** Een pol gras of onkruid van ongeveer h hoog. */
export function tuft(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  h: number,
  c: string = C.leafdark,
): void {
  const shape = joined('pol', j => {
    for (let i = 0; i < 16; i++)
      blade(
        j,
        (hash2(i, 1, 28) - 0.5) * 0.5,
        0,
        (hash2(i, 2, 28) - 0.5) * 0.5,
        0.6 + hash2(i, 3, 28) * 0.5,
        hash2(i, 4, 28) * TAU,
        0.25 + hash2(i, 5, 28) * 0.4,
        0.06,
        0.75 + hash2(i, 6, 28) * 0.45,
      );
  });
  mk(shape, mat(c), g, x, y, z, h, h, h, x * 9 + z * 5).castShadow = false;
}

/** Rijen gewas op een akker van `wide` breed: kool met brede bladeren, of dicht graan met gele aren. */
export function cropRows(
  g: T3.Object3D,
  name: string,
  rows: readonly number[],
  wide: number,
  y: number,
  grain: boolean,
): void {
  const each = (step: number, lines: number, put: (x: number, z: number, i: number) => void) => {
    let i = 0;
    for (const z of rows)
      for (let line = 0; line < lines; line++)
        for (let x = -wide / 2; x <= wide / 2; x += step, i++)
          put(
            x + (hash2(i, 1, 31) - 0.5) * step * 0.6,
            z + (line - (lines - 1) / 2) * 0.075 + (hash2(i, 2, 31) - 0.5) * 0.04,
            i,
          );
  };
  const field = (part: string, colour: string, fill: (j: Joined) => void) =>
    (mk(joined(`${name}-${part}`, fill), mat(colour), g, 0, y, 0, 1, 1, 1).castShadow = false);
  if (!grain) {
    // Een krop: een krans van brede bladeren
    field('blad', '#6b8140', j =>
      each(0.15, 1, (x, z, i) => {
        for (let k = 0; k < 9; k++)
          blade(
            j,
            x,
            0,
            z,
            0.1 + hash2(i, k, 35) * 0.04,
            (k / 9) * TAU + hash2(i, 3, 36),
            k % 2 ? 0.95 : 0.55,
            0.03,
            0.72 + hash2(i, k, 37) * 0.5,
          );
      }),
    );
    return;
  }
  field('halm', '#a5934f', j =>
    each(0.052, 2, (x, z, i) => {
      for (let k = 0; k < 2; k++)
        blade(
          j,
          x,
          0,
          z,
          0.17 + hash2(i, k, 32) * 0.05,
          hash2(i, k, 33) * TAU,
          0.2,
          0.013,
          0.7 + hash2(i, k, 34) * 0.4,
        );
    }),
  );
  field('aar', '#c7a45c', j =>
    each(0.052, 2, (x, z, i) => {
      const foot = 0.11 + hash2(i, 4, 38) * 0.05,
        turn = hash2(i, 5, 38) * TAU;
      for (const t of [turn, turn + 1.6])
        blade(j, x, foot, z, 0.085, t, 0.3, 0.013, 0.8 + hash2(i, 6, 38) * 0.4);
    }),
  );
}
