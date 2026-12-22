// Tekent op de kaart wat je soldaten en dorpelingen gaan doen: de rij die je met de rechtermuisknop trekt, en de punten
// die ze nog langsgaan (opdrachten met Shift).
import type { Errand, Order, Tile, Unit, Villager } from '../types';
import { store } from '../core/store';
import { TAU } from '../config';
import { roomFor, rowGoals, unitRole } from '../data/army';
import { UNITS } from '../data/units';
import { pxu, t2s } from '../render/camera';
import { clamp } from '../util/math';
import { drag } from './input';
import { selUnits, selVills } from './selection';

const COLOUR: Record<Order | Errand['do'], string> = {
  guard: '#ffffff',
  move: '#ffffff',
  amove: '#e3584a',
  attack: '#e3584a',
  patrol: '#e2b92c',
  enter: '#7fd36a',
  walk: '#ffffff',
  drop: '#ffffff',
  build: '#e2b92c',
  fix: '#e2b92c',
  gather: '#7fd36a',
  farm: '#7fd36a',
};

export function drawPlans(c: CanvasRenderingContext2D): void {
  const us = selUnits();
  if (us.length && drag?.mode === 'row') return drawRow(c, us, drag.from, drag.to);
  drawQueues(c, [
    ...us.filter(u => u.todo?.length).map(soldierPlan),
    ...selVills()
      .filter(v => v.errand && v.todo?.length)
      .map(workerPlan),
  ]);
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

/** Iemand met een rij opdrachten: waar hij nu is, en waar hij nog langs moet. */
interface Plan {
  at: Tile;
  stops: { what: Order | Errand['do']; at: Tile }[];
}
function soldierPlan(u: Unit): Plan {
  const now = u.order === 'attack' && u.tgt ? u.tgt : { x: u.gx, y: u.gy };
  return {
    at: [u.x, u.y],
    stops: [
      { what: u.order, at: [now.x, now.y] },
      ...u.todo!.map(({ order, x, y }) => ({ what: order, at: [x, y] as Tile })),
    ],
  };
}
const workerPlan = (v: Villager): Plan => ({
  at: [v.x, v.y],
  stops: [v.errand!, ...v.todo!].map(({ do: what, x, y }) => ({ what, at: [x, y] })),
});

/** Een stippellijn langs alle punten die nog komen, met een nummer bij elk punt. */
function drawQueues(c: CanvasRenderingContext2D, plans: Plan[]): void {
  // Wie dezelfde rij opdrachten heeft, tekenen we samen: één lijn in plaats van een voor iedereen
  const groups = new Map<string, Plan[]>();
  for (const plan of plans) {
    const key = plan.stops.map(stop => stop.what).join();
    groups.set(key, [...(groups.get(key) ?? []), plan]);
  }
  c.lineWidth = 1.6;
  for (const group of groups.values()) {
    let from = average(group.map(plan => plan.at));
    group[0].stops.forEach(({ what }, k) => {
      const at = average(group.map(plan => plan.stops[k].at));
      c.strokeStyle = COLOUR[what];
      c.setLineDash([6, 5]);
      c.beginPath();
      c.moveTo(...t2s(...from));
      c.lineTo(...t2s(...at));
      c.stroke();
      c.setLineDash([]);
      stopNumber(c, at, k + 1, COLOUR[what]);
      from = at;
    });
  }
}
/** Het midden van een paar plekken. */
const average = (places: Tile[]): Tile => [
  places.reduce((sum, [x]) => sum + x, 0) / places.length,
  places.reduce((sum, [, y]) => sum + y, 0) / places.length,
];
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
