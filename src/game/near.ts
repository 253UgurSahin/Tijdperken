// Wie is er in de buurt? Met honderden soldaten, dorpelingen en vijanden zou iedereen steeds iedereen langs moeten
// gaan. Daarom verdelen we de kaart in vakken van 8 bij 8 tegels, en onthouden we per vak wie daar staat.
import type { Foe, Unit, Villager } from '../types';
import { H, W } from '../config';
import { G } from './state';

const CELL = 8;
// Wie intussen een stukje verder liep, staat nog in zijn oude vak: daarom kijken we zoveel tegels ruimer
const MARGIN = 1;

/** Een indeling van mensen (of vijanden) in vakken. */
class Crowd<T extends { x: number; y: number }> {
  private cells: T[][] = [];
  private filled: T[][] = [];
  private cols = 0;
  private rows = 0;
  private time = NaN;
  private count = -1;
  private world: unknown = null;

  /** `size`: met hoeveel ze nu zijn; `each`: geef ze één voor één door. */
  constructor(
    private size: () => number,
    private each: (put: (who: T) => void) => void,
  ) {}

  /** Opnieuw indelen: één keer per speltik, en als er iemand bijkwam of wegviel. */
  private refresh(): void {
    const count = this.size();
    if (this.time === G.t && this.count === count && this.world === G.players) return;
    this.time = G.t;
    this.count = count;
    this.world = G.players;
    this.cols = Math.ceil(W / CELL);
    this.rows = Math.ceil(H / CELL);
    if (this.cells.length !== this.cols * this.rows) {
      this.cells = Array.from({ length: this.cols * this.rows }, () => []);
      this.filled = [];
    }
    for (const cell of this.filled) cell.length = 0;
    this.filled = [];
    this.each(who => {
      const cell = this.cells[this.row(who.y) * this.cols + this.column(who.x)];
      if (!cell.length) this.filled.push(cell);
      cell.push(who);
    });
  }
  private column = (x: number): number => Math.min(this.cols - 1, Math.max(0, (x / CELL) | 0));
  private row = (y: number): number => Math.min(this.rows - 1, Math.max(0, (y / CELL) | 0));

  /** Ga iedereen langs die binnen r tegels van (x, y) staat, met de afstand erbij. */
  around(x: number, y: number, r: number, visit: (who: T, distance: number) => void): void {
    this.refresh();
    if (!this.count) return;
    const x0 = this.column(x - r - MARGIN),
      x1 = this.column(x + r + MARGIN),
      y0 = this.row(y - r - MARGIN),
      y1 = this.row(y + r + MARGIN);
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++)
        for (const who of this.cells[cy * this.cols + cx]) {
          const distance = Math.hypot(who.x - x, who.y - y);
          if (distance < r) visit(who, distance);
        }
  }

  /** De dichtstbijzijnde binnen r tegels die voldoet, of null. */
  nearest(x: number, y: number, r: number, fits: (who: T) => boolean): T | null {
    let best: T | null = null,
      bestDistance = r;
    this.around(x, y, r, (who, distance) => {
      if (distance < bestDistance && fits(who)) {
        bestDistance = distance;
        best = who;
      }
    });
    return best;
  }
}

/** Alle soldaten en dorpelingen van alle spelers (ook wie binnen zit: kijk zelf naar `hidden`). */
export const people = new Crowd<Unit | Villager>(
  () => G.players.reduce((sum, p) => sum + p.us.length + p.vs.length, 0),
  put => {
    for (const p of G.players) {
      for (const u of p.us) put(u);
      for (const v of p.vs) put(v);
    }
  },
);

/** Alle vijanden, ook kampbewakers en soldaten van rivalen. */
export const foesAbout = new Crowd<Foe>(
  () => G.foes.length,
  put => {
    for (const f of G.foes) put(f);
  },
);
