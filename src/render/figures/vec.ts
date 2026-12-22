// Rekenen met punten, richtingen en draaiingen voor de figuren. Puur: geen three.js en geen spelstand.

/** Een punt of richting: x (links), y (omhoog) en z (vooruit), in meters. */
export type V3 = [number, number, number];
/** Een draaiing: drie rijen van drie getallen achter elkaar. */
export type Rot = [number, number, number, number, number, number, number, number, number];

const RAD = Math.PI / 180;

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mix = (a: V3, b: V3, t: number): V3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
/** Zachte overgang van 0 naar 1 tussen a en b. */
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Dezelfde richting met lengte 1 (of `other` als er geen richting is). */
export function unit(a: V3, other: V3 = [0, 1, 0]): V3 {
  const n = length(a);
  return n < 1e-6 ? other : [a[0] / n, a[1] / n, a[2] / n];
}

/** Het deel van a dat haaks op de richting n staat, met lengte 1. */
export function square(a: V3, n: V3, other: V3 = [0, 0, 1]): V3 {
  const flat = sub(a, scale(n, dot(a, n)));
  if (length(flat) > 1e-4) return unit(flat);
  const spare = sub(other, scale(n, dot(other, n)));
  return length(spare) > 1e-4 ? unit(spare) : unit(sub([1, 0, 0], scale(n, n[0])));
}

export const NO_TURN: Rot = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Eerst b, dan a. */
export function turnBoth(a: Rot, b: Rot): Rot {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

export const turned = (r: Rot, v: V3): V3 => [
  r[0] * v[0] + r[1] * v[1] + r[2] * v[2],
  r[3] * v[0] + r[4] * v[1] + r[5] * v[2],
  r[6] * v[0] + r[7] * v[1] + r[8] * v[2],
];

/** De omgekeerde draaiing. */
export const turnBack = (r: Rot): Rot => [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]];

/** Draaiing om een as (een richting met lengte 1), in graden. */
export function turnAround(axis: V3, degrees: number): Rot {
  const c = Math.cos(degrees * RAD),
    s = Math.sin(degrees * RAD),
    k = 1 - c,
    [x, y, z] = axis;
  return [
    c + x * x * k,
    x * y * k - z * s,
    x * z * k + y * s,
    y * x * k + z * s,
    c + y * y * k,
    y * z * k - x * s,
    z * x * k - y * s,
    z * y * k + x * s,
    c + z * z * k,
  ];
}

/** Draaiing uit drie hoeken in graden: [voorover, naar links, naar rechts overhellen]. */
export function turnOf([forward, left, lean]: V3): Rot {
  return turnBoth(
    turnAround([0, 1, 0], left),
    turnBoth(turnAround([1, 0, 0], forward), turnAround([0, 0, 1], lean)),
  );
}

/** Een draaiing met deze drie assen (kolommen): waar x, y en z naartoe wijzen. */
export const axesTurn = (x: V3, y: V3, z: V3): Rot => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];

/** De draaiing die y langs `up` legt en z zo goed mogelijk naar `face` laat wijzen. */
export function turnToward(up: V3, face: V3): Rot {
  const y = unit(up),
    z = square(face, y);
  return axesTurn(cross(y, z), y, z);
}

/** Een vast toevalsgetal (0..1) bij een heel getal: hetzelfde nummer geeft altijd hetzelfde antwoord. */
export function pick01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** Kies er één uit een rijtje met een vast toevalsgetal (0..1). */
export const pickOne = <T>(list: T[], chance: number): T =>
  list[Math.min(list.length - 1, Math.floor(chance * list.length))];
