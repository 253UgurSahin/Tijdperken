// Plekken die iemand van je team aanwijst (Alt + klik): een ring op die plek, met zijn naam erbij.
import { TAU } from '../config';
import { t2s } from './camera';
import { VH, VW } from './scene';
import { clamp } from '../util/math';

interface Ping {
  x: number;
  y: number;
  name: string;
  colour: string;
  /** Wanneer hij verscheen (ms). */
  at: number;
}
/** Zo lang blijft een aangewezen plek in beeld (ms). */
const SHOW = 6000;
let pings: Ping[] = [];

/** Wat er gebeurt als je zelf een plek aanwijst, of null als je alleen speelt. */
export const pointAt: { send: ((x: number, y: number) => void) | null } = { send: null };

export function addPing(x: number, y: number, name: string, colour: string): void {
  pings.push({ x, y, name, colour, at: performance.now() });
}
function current(): Ping[] {
  if (!pings.length) return pings;
  const now = performance.now();
  pings = pings.filter(p => now - p.at < SHOW);
  return pings;
}

/** In de wereld. Ligt de plek buiten beeld, dan wijst een stip aan de rand van het scherm de weg. */
export function drawPings(c: CanvasRenderingContext2D): void {
  const now = performance.now();
  for (const p of current()) {
    const age = (now - p.at) / 1000,
      [sx, sy] = t2s(p.x, p.y),
      x = clamp(sx, 30, VW - 30),
      y = clamp(sy, 60, VH - 30);
    c.globalAlpha = Math.min(1, (SHOW / 1000 - age) * 1.5);
    c.strokeStyle = p.colour;
    c.lineWidth = 3;
    // Drie ringen die naar buiten lopen, en een stip die blijft
    for (let k = 0; k < 3; k++) {
      const grow = (age * 0.9 + k / 3) % 1;
      c.globalAlpha *= 1 - grow * 0.6;
      c.beginPath();
      c.arc(x, y, 6 + grow * 34, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.fillStyle = p.colour;
    c.beginPath();
    c.arc(x, y, 5, 0, TAU);
    c.fill();
    c.font = '600 13px "Instrument Sans",sans-serif';
    c.textAlign = 'center';
    c.lineWidth = 3.5;
    c.strokeStyle = 'rgba(20,16,12,.8)';
    c.strokeText(p.name, x, y - 16);
    c.fillStyle = '#fff';
    c.fillText(p.name, x, y - 16);
  }
}
/** Op de minikaart (in tegels; `k` is hoe groot stippen daar zijn). */
export function drawMapPings(c: CanvasRenderingContext2D, k: number): void {
  const now = performance.now();
  for (const p of current()) {
    const grow = (((now - p.at) / 1000) * 1.4) % 1;
    c.strokeStyle = p.colour;
    c.lineWidth = 2.4 * k;
    c.beginPath();
    c.arc(p.x, p.y, (3 + grow * 11) * k, 0, TAU);
    c.stroke();
  }
}
