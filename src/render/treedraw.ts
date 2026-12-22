// Tekent zelf een plaatje met blad, naalden, kale takken en schors. Daarmee staan de bomen er meteen, ook als het
// plaatje met foto's (bomen.webp) nog onderweg is of niet geladen kan worden.
import * as T3 from 'three';
import { TAU } from '../config';
import { hash2 } from '../util/random';

/** Zoveel pixels is één vak, en het hele plaatje (4 bij 4 vakken; dezelfde indeling als CELL in treeatlas.ts). */
const CELL = 128,
  SIZE = CELL * 4;

/** Een vaste rij toevalsgetallen (0..1): het plaatje is elke keer hetzelfde. */
class Dice {
  private count = 0;
  constructor(private readonly seed: number) {}
  next(from = 0, to = 1): number {
    return from + hash2(this.count++, this.seed, 91) * (to - from);
  }
}
type Pen = CanvasRenderingContext2D;
/** Hoe licht iets is: 1 = gemiddeld. (Half grijs in het plaatje; de echte kleur komt uit het seizoen.) */
const grey = (light: number, warm = 0.88) => {
  const v = Math.min(255, light * 128);
  return `rgb(${v}, ${v}, ${v * warm})`;
};

/** Eén blad met de steel op (x, y), wijzend naar `turn` (0 = omhoog), met een donker randje eronder als schaduw. */
function leaf(pen: Pen, x: number, y: number, turn: number, long: number, light: number, wide = 0.62): void {
  const shape = (dx: number, dy: number, colour: string) => {
    pen.save();
    pen.translate(x + dx, y + dy);
    pen.rotate(turn);
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.quadraticCurveTo(long * wide, -long * 0.45, 0, -long);
    pen.quadraticCurveTo(-long * wide, -long * 0.45, 0, 0);
    pen.fillStyle = colour;
    pen.fill();
    pen.restore();
  };
  shape(0.006, 0.014, 'rgba(20, 20, 16, 0.35)');
  shape(0, 0, grey(light));
}

/** Een pluk blad: van achter (donker) naar voren (licht), aan de rand naar buiten wijzend. */
function cluster(pen: Pen, seed: number, count: number, long: number, wide?: number): void {
  const dice = new Dice(seed),
    bends = Array.from({ length: 9 }, () => dice.next(0.72, 1)); // (een kruin is nooit precies rond)
  for (let i = 0; i < count; i++) {
    const front = i / (count - 1),
      turn = dice.next(0, TAU),
      k = (turn / TAU) * 9,
      edge = bends[Math.floor(k) % 9] * (1 - (k % 1)) + bends[(Math.floor(k) + 1) % 9] * (k % 1),
      far = 0.37 * edge * Math.sqrt(dice.next()) * (1 - 0.35 * front),
      inside = Math.max(0, 1 - far / 0.18);
    leaf(
      pen,
      0.5 + Math.sin(turn) * far,
      0.5 - Math.cos(turn) * far,
      turn + dice.next(-0.9, 0.9) * (1 + 2.5 * inside),
      long * dice.next(0.75, 1.15),
      (0.45 + 0.75 * front) * dice.next(0.85, 1.15),
      wide,
    );
  }
}

/** Een vol vlak blad zonder gaten, voor het donkere binnenste van een kruin. */
function thicket(pen: Pen, seed: number): void {
  const dice = new Dice(seed);
  pen.fillStyle = grey(0.35);
  pen.fillRect(0, 0, 1, 1);
  for (let i = 0; i < 300; i++) {
    const light = (0.45 + (i / 300) * 0.7) * dice.next(0.85, 1.15);
    leaf(pen, dice.next(), dice.next(0, 1.1), dice.next(-1.2, 1.2), dice.next(0.08, 0.13), light);
  }
}

const line = (pen: Pen, from: [number, number], to: [number, number]) => {
  pen.moveTo(...from);
  pen.lineTo(...to);
};
/** Een twijg met naalden aan weerskanten. */
function needles(
  pen: Pen,
  dice: Dice,
  x: number,
  y: number,
  turn: number,
  long: number,
  light: number,
): void {
  const [dx, dy] = [Math.sin(turn), -Math.cos(turn)];
  for (const [side, shade] of [
    [-1, 0.86],
    [1, 1.1],
  ]) {
    pen.beginPath();
    for (let k = 0; k < 26; k++) {
      const t = k / 26,
        a = turn + side * dice.next(0.55, 1.0),
        n = 0.085 * (1 - t * 0.55),
        [sx, sy] = [x + dx * long * t, y + dy * long * t];
      line(pen, [sx, sy], [sx + Math.sin(a) * n, sy - Math.cos(a) * n]);
    }
    pen.lineWidth = 0.017;
    pen.strokeStyle = grey(light * shade * dice.next(0.92, 1.08));
    pen.stroke();
  }
}
/** Een brede sparrentak: de aanhechting onderaan, met twijgen die naar buiten en omhoog wijzen. */
function spruceBranch(pen: Pen, seed: number): void {
  const dice = new Dice(seed);
  for (const [k, [up, long]] of [
    [0.06, 0.52],
    [0.18, 0.54],
    [0.32, 0.48],
    [0.46, 0.4],
    [0.6, 0.31],
    [0.72, 0.22],
  ].entries())
    for (const side of [-1, 1])
      needles(
        pen,
        dice,
        0.5,
        0.98 - up,
        side * dice.next(0.75, 1.05),
        long * dice.next(0.9, 1.05),
        0.7 + k * 0.08,
      );
  needles(pen, dice, 0.5, 0.98, 0, 0.9, 1.2);
}
/** Bosjes lange naalden, zoals bij een grove den. */
function pineTufts(pen: Pen, seed: number): void {
  const dice = new Dice(seed);
  for (let i = 0; i < 34; i++) {
    const front = i / 33,
      turn = dice.next(0, TAU),
      far = 0.36 * Math.sqrt(dice.next()) * (1 - 0.3 * front),
      [x, y] = [0.5 + Math.sin(turn) * far, 0.5 - Math.cos(turn) * far];
    pen.beginPath();
    for (let k = 0; k < 30; k++) {
      const a = dice.next(0, TAU),
        n = dice.next(0.07, 0.13);
      line(pen, [x, y], [x + Math.sin(a) * n, y - Math.cos(a) * n]);
    }
    pen.lineWidth = 0.012;
    pen.strokeStyle = grey((0.5 + 0.8 * front) * dice.next(0.88, 1.12), 0.8);
    pen.stroke();
  }
}

/** Takjes in de winter: vanuit het midden naar buiten, en steeds verder gesplitst. */
function twigs(pen: Pen, seed: number): void {
  const dice = new Dice(seed);
  const grow = (x: number, y: number, turn: number, long: number, thick: number): void => {
    const [ex, ey] = [x + Math.sin(turn) * long, y - Math.cos(turn) * long],
      light = dice.next(0.8, 1.15);
    pen.beginPath();
    line(pen, [x, y], [ex, ey]);
    pen.lineWidth = thick;
    pen.strokeStyle = `rgb(${92 * light}, ${78 * light}, ${66 * light})`;
    pen.stroke();
    if (thick < 0.006) return;
    for (const t of [0.4, 0.65, 0.9]) {
      const side = dice.next() < 0.5 ? -1 : 1;
      grow(x + (ex - x) * t, y + (ey - y) * t, turn + side * dice.next(0.4, 0.9), long * 0.58, thick * 0.62);
    }
  };
  for (let i = 0; i < 6; i++)
    grow(0.5, 0.5, (i / 6) * TAU + dice.next(-0.3, 0.3), dice.next(0.24, 0.32), 0.02);
}

/** Trosjes witte en lichtroze bloemen, met hier en daar een jong blad. */
function blossoms(pen: Pen, seed: number): void {
  const dice = new Dice(seed);
  for (let i = 0; i < 190; i++) {
    const front = i / 189,
      turn = dice.next(0, TAU),
      far = 0.39 * Math.sqrt(dice.next()) * (1 - 0.25 * front),
      [x, y] = [0.5 + Math.sin(turn) * far, 0.5 - Math.cos(turn) * far];
    if (dice.next() < 0.14) {
      leaf(pen, x, y, turn, 0.09, 0.6 + 0.4 * front);
      continue;
    }
    const light = (0.62 + 0.38 * front) * 250,
      pink = dice.next(0.8, 0.95);
    pen.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + turn;
      pen.moveTo(x + Math.sin(a) * 0.018 + 0.016, y + Math.cos(a) * 0.018);
      pen.arc(x + Math.sin(a) * 0.018, y + Math.cos(a) * 0.018, 0.016, 0, TAU);
    }
    pen.fillStyle = `rgb(${light}, ${light * pink}, ${light * (pink + 1) * 0.5})`;
    pen.fill();
  }
}

/** Schors: donkere en lichte groeven langs de stam. */
function bark(pen: Pen, seed: number): void {
  const dice = new Dice(seed);
  pen.fillStyle = grey(1);
  pen.fillRect(0, 0, 1, 1);
  for (let i = 0; i < 150; i++) {
    const x = dice.next(),
      y = dice.next(-0.2, 1),
      long = dice.next(0.08, 0.35);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + dice.next(-0.04, 0.04), y + long / 2, x + dice.next(-0.02, 0.02), y + long);
    pen.lineWidth = dice.next(0.008, 0.026);
    pen.strokeStyle = grey(dice.next() < 0.6 ? dice.next(0.45, 0.8) : dice.next(1.1, 1.35));
    pen.stroke();
  }
}
/** Witte berkenschors met donkere streepjes dwars op de stam. */
function birchBark(pen: Pen, seed: number): void {
  const dice = new Dice(seed);
  pen.fillStyle = 'rgb(205, 202, 194)';
  pen.fillRect(0, 0, 1, 1);
  for (let i = 0; i < 70; i++) {
    pen.beginPath();
    pen.ellipse(dice.next(), dice.next(), dice.next(0.02, 0.1), dice.next(0.004, 0.012), 0, 0, TAU);
    pen.fillStyle = `rgba(34, 31, 28, ${dice.next(0.4, 0.95)})`;
    pen.fill();
  }
}
/** Een pol hoog gras: sprieten die onderaan bij elkaar komen en naar buiten waaieren. */
function grassClump(pen: Pen, seed: number): void {
  const dice = new Dice(seed);
  for (let i = 0; i < 46; i++) {
    const lean = (dice.next() + dice.next() - 1) * 0.8,
      light = (0.6 + (i / 46) * 0.7) * dice.next(0.85, 1.15);
    leaf(pen, 0.5 + dice.next(-0.09, 0.09), 1, lean, dice.next(0.5, 0.92), light, 0.045);
  }
}

/** Wat er in elk vak komt, van linksboven naar rechtsonder. */
const CELLS: ((pen: Pen) => void)[] = [
  pen => cluster(pen, 1, 260, 0.095),
  pen => cluster(pen, 2, 240, 0.1),
  pen => cluster(pen, 3, 320, 0.072),
  pen => cluster(pen, 4, 300, 0.076),
  pen => spruceBranch(pen, 5),
  pen => spruceBranch(pen, 6),
  pen => pineTufts(pen, 7),
  pen => cluster(pen, 8, 220, 0.11),
  pen => twigs(pen, 9),
  pen => twigs(pen, 10),
  pen => blossoms(pen, 11),
  pen => thicket(pen, 12),
  pen => bark(pen, 13),
  pen => birchBark(pen, 14),
  pen => bark(pen, 15),
  pen => grassClump(pen, 16),
];

/** Het getekende plaatje, klaar voor de videokaart. */
export function drawnAtlas(): T3.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!; // (een gewoon canvas kan dit altijd)
  pen.lineCap = 'round';
  CELLS.forEach((draw, k) => {
    // Elk vak heeft zijn eigen maat (0 tot 1), en niets mag erbuiten komen
    pen.save();
    pen.setTransform(CELL, 0, 0, CELL, (k % 4) * CELL, Math.floor(k / 4) * CELL);
    pen.beginPath();
    pen.rect(0, 0, 1, 1);
    pen.clip();
    draw(pen);
    pen.restore();
  });
  // Lege pixels krijgen een gewone bladkleur: anders krijgt het blad een zwarte rand als het verkleind wordt
  const { data } = pen.getImageData(0, 0, SIZE, SIZE);
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3] < 60) [data[i], data[i + 1], data[i + 2]] = [104, 104, 92];
  const t = new T3.DataTexture(new Uint8Array(data.buffer), SIZE, SIZE);
  t.generateMipmaps = true;
  t.magFilter = T3.LinearFilter;
  t.minFilter = T3.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
