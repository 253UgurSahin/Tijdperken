// Rekent alle bewegingen één keer vooraf uit tot een tabel: per moment de stand van elk bot. De videokaart leest
// die tabel, dus honderden figuren laten bewegen kost de processor bijna niets.
import { solveHuman, type Holding, type Stance } from './pose';
import { BONE_SLOTS } from './rig';

/** Zoveel getallen heeft één houding: per bot drie rijen van vier. */
export const ROW_SIZE = BONE_SLOTS * 12;

/** Een beweging in de tabel. */
export interface Clip {
  /** De eerste rij in de tabel, en hoeveel stappen de beweging heeft (daarna volgt nog één afsluitende rij). */
  row: number;
  steps: number;
  /** Begint hij na het eind weer vooraan? */
  loop: boolean;
  /** Hoe lang hij gewoon duurt (seconden). */
  seconds: number;
  /** Bij een aanval: op welk deel van de beweging het raakt (0..1). */
  strike: number;
  /** Bij lopen: hoe ver het figuur in één ronde komt (meter). */
  stride: number;
}

export interface ClipOptions {
  /** In hoeveel stappen de beweging wordt vastgelegd (ertussen rekent de videokaart door). */
  steps?: number;
  loop?: boolean;
  seconds?: number;
  strike?: number;
  stride?: number;
}

const clips = new Map<string, Clip>();
let rows = new Float32Array(ROW_SIZE * 512),
  used = 0;

/** Leg een beweging vast. `write` schrijft de houding op moment t (0..1) in de tabel. */
export function bakeClip(
  name: string,
  options: ClipOptions,
  write: (t: number, out: Float32Array, offset: number) => void,
): Clip {
  const steps = options.steps ?? 24,
    loop = options.loop ?? true;
  if ((used + steps + 1) * ROW_SIZE > rows.length) {
    const bigger = new Float32Array(rows.length * 2);
    bigger.set(rows);
    rows = bigger;
  }
  // (de afsluitende rij is bij een herhalende beweging gelijk aan de eerste: zo is er geen sprong)
  for (let i = 0; i <= steps; i++) write(loop ? (i % steps) / steps : i / steps, rows, (used + i) * ROW_SIZE);
  const clip: Clip = {
    row: used,
    steps,
    loop,
    seconds: options.seconds ?? 1,
    strike: options.strike ?? 0,
    stride: options.stride ?? 0,
  };
  used += steps + 1;
  clips.set(name, clip);
  return clip;
}

/** Een beweging van een mens: per moment een houding. */
export function humanClip(
  name: string,
  options: ClipOptions,
  held: Holding,
  stance: (t: number) => Stance,
): Clip {
  return bakeClip(name, options, (t, out, offset) => solveHuman(stance(t), held, out, offset));
}

/** Zoek een beweging op naam (een onbekende naam is een fout in de code). */
export function clip(name: string): Clip {
  const found = clips.get(name);
  if (!found) throw new Error('Onbekende beweging: ' + name);
  return found;
}
export const clipNames = (): string[] => [...clips.keys()];

/** De rij in de tabel op moment t van een beweging (met cijfers achter de komma: tussen twee stappen in). */
export function rowAt(c: Clip, t: number): number {
  const at = c.loop ? t - Math.floor(t) : Math.min(1, Math.max(0, t));
  return c.row + Math.min(c.steps - 0.0005, at * c.steps);
}

/** Waar een punt van een bot terechtkomt in deze houding (meters, vanaf de voeten van het figuur). */
export function pointOn(row: number, bone: number, p: readonly number[], out: number[]): void {
  const at = Math.round(row) * ROW_SIZE + bone * 12;
  for (let k = 0; k < 3; k++) {
    const i = at + k * 4;
    out[k] = rows[i] * p[0] + rows[i + 1] * p[1] + rows[i + 2] * p[2] + rows[i + 3];
  }
}

/** Zijn de bewegingen al uitgerekend? */
export const bakedOk = (): boolean => used > 0;
/** De hele tabel tot nu toe. */
export const poseRows = (): { rows: Float32Array; count: number } => ({ rows, count: used });
