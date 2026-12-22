// Tekent op de kaart wat je soldaten gaan doen: de rij die je met de rechtermuisknop trekt, en de punten die ze nog
// langsgaan (opdrachten met Shift).
import type { Order, Tile, Unit } from '../types';
import { store } from '../core/store';
import { TAU } from '../config';
import { roomFor, rowGoals, unitRole } from '../data/army';
import { UNITS } from '../data/units';
import { pxu, t2s } from '../render/camera';
import { clamp } from '../util/math';
import { drag } from './input';
import { selUnits } from './selection';

const COLOUR: Record<Order, string> = {
  guard: '#ffffff',
  move: '#ffffff',
  amove: '#e3584a',
  attack: '#e3584a',
  patrol: '#e2b92c',
  enter: '#7fd36a',
};

export function drawPlans(c: CanvasRenderingContext2D): void {
  const us = selUnits();
  if (!us.length) return;
  if (drag?.mode === 'row') drawRow(c, us, drag.from, drag.to);
  else drawQueue(c, us);
}

/** De plek van elke soldaat in de rij die je nu trekt, en een pijl naar de kant die ze op kijken. */
function drawRow(c: CanvasRenderingContext2D, us: Unit[], [x, y]: Tile, [x2, y2]: Tile): void {
  const { goals, facing } = rowGoals(
      us.map(u => ({ x: u.x, y: u.y, role: unitRole(UNITS[u.k]), room: roomFor(UNITS[u.k]) })),
      { x, y },
      { x: x2, y: y2 },
    ),
    size = clamp(pxu() * 0.22, 2.5, 9);
  c.strokeStyle = COLOUR[store.cmdMode ?? 'move'];
  c.fillStyle = 'rgba(255,255,255,.22)';
  c.lineWidth = 2;
  for (const goal of goals) {
    c.beginPath();
    c.arc(...t2s(goal.x, goal.y), size, 0, TAU);
    c.fill();
    c.stroke();
  }
  const middle: Tile = [(x + x2) / 2 + facing.x, (y + y2) / 2 + facing.y];
  drawArrow(c, middle, [middle[0] + facing.x * 1.6, middle[1] + facing.y * 1.6]);
}
function drawArrow(c: CanvasRenderingContext2D, from: Tile, to: Tile): void {
  const [ax, ay] = t2s(...from),
    [bx, by] = t2s(...to),
    angle = Math.atan2(by - ay, bx - ax);
  c.beginPath();
  c.moveTo(ax, ay);
  c.lineTo(bx, by);
  for (const side of [2.5, -2.5]) {
    c.moveTo(bx, by);
    c.lineTo(bx + Math.cos(angle + side) * 10, by + Math.sin(angle + side) * 10);
  }
  c.stroke();
}

/** Zijn er opdrachten die nog komen? Dan een stippellijn langs alle punten. */
function drawQueue(c: CanvasRenderingContext2D, us: Unit[]): void {
  const planned = us.filter(u => u.todo?.length);
  if (!planned.length) return;
  // Wie dezelfde rij opdrachten heeft, tekenen we samen: één lijn in plaats van een voor elke soldaat
  const groups = new Map<string, Unit[]>();
  for (const u of planned) {
    const key = [u.order, ...u.todo!.map(o => o.order)].join();
    groups.set(key, [...(groups.get(key) ?? []), u]);
  }
  c.lineWidth = 1.6;
  for (const group of groups.values()) {
    const first = group[0],
      stops = [
        {
          order: first.order,
          at: average(group, u => (u.order === 'attack' && u.tgt ? u.tgt : { x: u.gx, y: u.gy })),
        },
        ...first.todo!.map((o, k) => ({ order: o.order, at: average(group, u => u.todo![k]) })),
      ];
    let from = average(group, u => u);
    stops.forEach(({ order, at }, k) => {
      c.strokeStyle = COLOUR[order];
      c.setLineDash([6, 5]);
      c.beginPath();
      c.moveTo(...t2s(...from));
      c.lineTo(...t2s(...at));
      c.stroke();
      c.setLineDash([]);
      stopNumber(c, at, k + 1, COLOUR[order]);
      from = at;
    });
  }
}
function average(group: Unit[], place: (u: Unit) => { x: number; y: number }): Tile {
  let x = 0,
    y = 0;
  for (const u of group) {
    const at = place(u);
    x += at.x / group.length;
    y += at.y / group.length;
  }
  return [x, y];
}
function stopNumber(c: CanvasRenderingContext2D, at: Tile, n: number, colour: string): void {
  const [x, y] = t2s(...at);
  c.fillStyle = 'rgba(10,14,20,.7)';
  c.strokeStyle = colour;
  c.beginPath();
  c.arc(x, y, 8, 0, TAU);
  c.fill();
  c.stroke();
  c.fillStyle = '#fff';
  c.font = '700 10px "Instrument Sans",sans-serif';
  c.textAlign = 'center';
  c.fillText(String(n), x, y + 3.5);
}
