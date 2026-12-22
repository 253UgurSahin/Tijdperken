// Hulp bij het maken van bewegingen: tussen houdingen in rekenen, en een loopbeweging zonder schuivende voeten.
import { STAND, type Stance } from './pose';
import { clamp01, lerp, smooth, type V3 } from './vec';

/** Hoe je van de vorige houding hierheen gaat: vloeiend, met een klap (steeds sneller) of uitlopend. */
export type Ease = 'flow' | 'hit' | 'settle' | 'even';
/** Een houding op een moment van de beweging (0..1). `T` is een houding van een mens of van een dier. */
export interface KeyOf<T> {
  t: number;
  ease?: Ease;
  /** Wat er anders is dan in de basishouding. */
  s: Partial<T>;
}
export type Key = KeyOf<Stance>;

/** Reken voor elk getal van een houding iets uit. `example` geeft de vorm: getallen en rijtjes getallen. */
function eachNumber<T extends object>(example: T, make: (field: keyof T, slot: number) => number): T {
  const out: Partial<Record<keyof T, number | number[]>> = {};
  for (const field of Object.keys(example) as (keyof T)[]) {
    const value = example[field];
    out[field] = Array.isArray(value) ? value.map((_, k) => make(field, k)) : make(field, 0);
  }
  return out as T; // (alle velden zijn hierboven gevuld, in dezelfde vorm als het voorbeeld)
}
const numberOf = <T extends object>(s: T, field: keyof T, slot: number): number => {
  const value: unknown = s[field];
  return (Array.isArray(value) ? value[slot] : value) as number;
};

/** Precies tussen twee houdingen in (t = 0 is a, t = 1 is b). */
export const between = <T extends object>(a: T, b: T, t: number): T =>
  eachNumber(a, (field, slot) => lerp(numberOf(a, field, slot), numberOf(b, field, slot), t));

/**
 * Een beweging uit losse houdingen. `loop`: na de laatste volgt weer de eerste. Tussen de houdingen loopt alles
 * vloeiend door (een kromme door de punten), behalve bij een klap: die versnelt tot het raakt.
 */
export function throughKeys<T extends object>(keys: KeyOf<T>[], base: T, loop: boolean): (t: number) => T {
  const full = keys.map(k => ({ ...k, full: { ...base, ...k.s } as T }));
  const n = full.length;
  return t => {
    if (n === 1) return full[0].full;
    // Tussen welke twee houdingen zitten we?
    let i = n - 1;
    for (let k = 0; k < n; k++) if (full[k].t <= t + 1e-9) i = k;
    if (t < full[0].t) i = loop ? n - 1 : 0;
    const at = (k: number) => (loop ? full[((k % n) + n) % n] : full[Math.min(n - 1, Math.max(0, k))]);
    const timeOf = (k: number) =>
      loop ? at(k).t + Math.floor(k / n) : at(k).t + (k < 0 ? k : k >= n ? k - n + 1 : 0);
    const now = t < full[0].t && loop ? t + 1 : t,
      a = at(i),
      b = at(i + 1),
      ta = timeOf(i),
      tb = timeOf(i + 1);
    if (!loop && i >= n - 1) return a.full;
    const span = Math.max(1e-6, tb - ta),
      u = clamp01((now - ta) / span),
      ease = b.ease ?? 'flow';
    if (ease === 'hit') return between(a.full, b.full, u * u);
    if (ease === 'settle') return between(a.full, b.full, 1 - (1 - u) * (1 - u));
    if (ease === 'even') return between(a.full, b.full, u);
    // Vloeiend: de snelheid in elk punt volgt uit de buren. Na een klap begint hij vanuit stilstand.
    const before = at(i - 1),
      after = at(i + 2),
      tBefore = timeOf(i - 1),
      tAfter = timeOf(i + 2),
      u2 = u * u,
      u3 = u2 * u;
    return eachNumber(base, (field, slot) => {
      const p0 = numberOf(a.full, field, slot),
        p1 = numberOf(b.full, field, slot);
      const prev = numberOf(before.full, field, slot),
        next = numberOf(after.full, field, slot);
      let m0 = ((p1 - prev) / Math.max(1e-6, tb - tBefore)) * span,
        m1 = ((next - p0) / Math.max(1e-6, tAfter - ta)) * span;
      // Geen doorschieten: op een top of dal is de snelheid nul
      if ((p1 - p0) * (p0 - prev) <= 0 || a.ease === 'hit') m0 = 0;
      if ((p1 - p0) * (next - p1) <= 0 || after.ease === 'hit') m1 = 0;
      const limit = Math.abs(p1 - p0) * 3;
      m0 = Math.max(-limit, Math.min(limit, m0));
      m1 = Math.max(-limit, Math.min(limit, m1));
      return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * m1;
    });
  };
}

/** Hoe iemand loopt of rent. Afstanden in meters. */
export interface Gait {
  /** Hoe ver hij komt in één hele pas (links en rechts samen). */
  stride: number;
  /** Welk deel van de pas elke voet op de grond staat. */
  contact: number;
  /** Hoe ver voor de heup de voet neerkomt. */
  ahead: number;
  /** Hoe hoog de voet zwaait, en hoe ver de hiel dan omhoog wijst (graden). */
  lift: number;
  kick: number;
  /** Tenen omhoog bij het neerkomen, hiel omhoog bij het afzetten (graden). */
  toes: number;
  push: number;
  /** Hoeveel lager het bekken zit, en hoeveel het op en neer gaat. */
  crouch: number;
  bounce: number;
  /** Rennen: het laagst midden op één been. Lopen: juist het hoogst. */
  run: boolean;
  lean: number;
  /** Draaien van bekken en schouders, en wiegen opzij. */
  twist: number;
  sway: number;
  /** Armzwaai en gebogen ellebogen (graden). */
  swing: number;
  elbow: number;
  /** Hoe breed de voeten uit elkaar staan. */
  width: number;
}

const TAU = Math.PI * 2;
const frac = (x: number) => x - Math.floor(x);

/** Wat je van een pas moet weten om te weten waar een voet is. */
export type StepPath = Pick<Gait, 'stride' | 'contact' | 'ahead' | 'lift' | 'kick' | 'toes' | 'push'>;

/** Waar één voet is op moment p van zijn eigen pas (0 = neerkomen). */
export function footPath(g: StepPath, p: number): { z: number; y: number; tilt: number } {
  const off = g.ahead - g.stride * g.contact;
  if (p < g.contact) {
    // Op de grond: de voet gaat precies zo snel naar achteren als het lijf naar voren gaat
    const u = p / g.contact;
    const tilt = u < 0.22 ? -g.toes * (1 - u / 0.22) : g.push * smooth(0.45, 1, u);
    return { z: g.ahead - g.stride * p, y: 0, tilt };
  }
  const u = (p - g.contact) / (1 - g.contact),
    u2 = u * u,
    u3 = u2 * u,
    drift = -g.stride * (1 - g.contact) * 0.55;
  // Door de lucht: hij vertrekt en landt met de snelheid van de grond, dus zonder schokje
  const z =
    (2 * u3 - 3 * u2 + 1) * off +
    (u3 - 2 * u2 + u) * drift +
    (-2 * u3 + 3 * u2) * g.ahead +
    (u3 - u2) * drift;
  const y = g.lift * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 1.2);
  const tilt =
    u < 0.35 ? lerp(g.push, g.kick, smooth(0, 0.35, u)) : lerp(g.kick, -g.toes, smooth(0.35, 0.95, u));
  return { z, y, tilt };
}

/** De houding op moment t van een pas (0 = de linkervoet komt neer). `extra` past het bovenlijf aan. */
export function stepStance(g: Gait, t: number, extra: Partial<Stance> = {}): Stance {
  const left = footPath(g, frac(t)),
    right = footPath(g, frac(t + 0.5)),
    wave = Math.cos(TAU * t),
    // Midden in de steunfase van een van beide benen
    middle = Math.cos(2 * TAU * (t - g.contact / 2));
  const height = -g.crouch + (g.run ? -1 : 1) * g.bounce * middle;
  // Het gewicht hangt boven het been dat op de grond staat
  const over = Math.cos(TAU * (t - g.contact / 2));
  const stance: Stance = {
    ...STAND,
    hips: [g.sway * over, height, 0],
    hipsTurn: [g.lean * 0.4, -g.twist * wave, -over * g.sway * 60],
    spine: [g.lean * 0.6, g.twist * 1.9 * wave, over * g.sway * 70],
    head: [g.lean * 0.25, 0, 0],
    footL: [g.width, left.y, left.z],
    footR: [-g.width, right.y, right.z],
    soleL: [left.tilt, 7],
    soleR: [right.tilt, 7],
    kneeL: 2,
    kneeR: 2,
    armL: [4 - g.swing * wave, 7, g.elbow * (1 - 0.25 * wave), 12],
    armR: [4 + g.swing * wave, 7, g.elbow * (1 + 0.25 * wave), 12],
    // (hoe harder hij loopt, hoe verder zijn mantel naar achteren waait)
    cloak: [5 + g.lean * 0.5 + Math.min(13, g.stride * 4.5) + 3 * middle, 3 * wave],
  };
  return { ...stance, ...extra };
}

/** Rustig lopen, een drafje, en hard rennen. */
export const WALK: Gait = {
  stride: 1.5,
  contact: 0.6,
  ahead: 0.36,
  lift: 0.11,
  kick: 42,
  toes: 16,
  push: 38,
  crouch: 0.04,
  bounce: 0.018,
  run: false,
  lean: 4,
  twist: 5,
  sway: 0.02,
  swing: 24,
  elbow: 22,
  width: 0.075,
};
export const JOG: Gait = {
  stride: 2.55,
  contact: 0.36,
  ahead: 0.34,
  lift: 0.27,
  kick: 62,
  toes: 9,
  push: 48,
  crouch: 0.07,
  bounce: 0.032,
  run: true,
  lean: 9,
  twist: 7,
  sway: 0.012,
  swing: 32,
  elbow: 78,
  width: 0.065,
};
export const RUN: Gait = {
  stride: 3.5,
  contact: 0.28,
  ahead: 0.36,
  lift: 0.38,
  kick: 78,
  toes: 6,
  push: 55,
  crouch: 0.075,
  bounce: 0.038,
  run: true,
  lean: 13,
  twist: 9,
  sway: 0.01,
  swing: 44,
  elbow: 88,
  width: 0.055,
};

/** Een punt dat een rondje draait (voor een slinger). */
export const circle = (r: number, turnAt: number): V3 => [
  Math.cos(turnAt * TAU) * r,
  0,
  Math.sin(turnAt * TAU) * r,
];
