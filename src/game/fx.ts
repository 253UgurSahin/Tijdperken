// Kleine effecten in de wereld: spaanders, zwevende tekst, rook, ringen, stralen en ontploffingen.
import { G } from './state';
import { out, type EffectExtra, type WorldEffect } from './signals';

export const chips = (x: number, y: number, colour: string): void => out.effect('chips', x, y, colour);
export const floater = (x: number, y: number, text: string, colour: string): void =>
  out.effect('float', x, y, colour, { text });
export const burst = (x: number, y: number, colour: string): void => out.effect('burst', x, y, colour);
export const fxRing = (x: number, y: number, colour: string): void => out.effect('ring', x, y, colour);
/** Een straal (laser) van (x, y) naar (x2, y2). */
export const beam = (x: number, y: number, x2: number, y2: number, colour: string): void =>
  out.effect('beam', x, y, colour, { x2, y2 });
/** Een ontploffing met straal r (in tegels). */
export const boom = (x: number, y: number, r: number, life = 0.35): void =>
  out.effect('boom', x, y, '', { r, life });

/** Zet een effect echt in beeld: de deeltjes komen in G.fx (alleen in de browser, zie ui/connect.ts). */
export function showEffect(
  kind: WorldEffect,
  x: number,
  y: number,
  colour: string,
  extra: EffectExtra = {},
): void {
  if (kind === 'chips') {
    for (let k = 0; k < 3; k++)
      G.fx.push({
        type: 'chip',
        x,
        y,
        z: 10,
        vx: (Math.random() - 0.5) * 1.4,
        vy: (Math.random() - 0.5) * 1.4,
        vz: 30 + Math.random() * 30,
        life: 0.5,
        max: 0.5,
        col: colour,
      });
  } else if (kind === 'float') {
    G.fx.push({ type: 'float', x, y, z: 16, txt: extra.text || '', col: colour, life: 1.5, max: 1.5 });
  } else if (kind === 'burst') {
    for (let k = 0; k < 5; k++)
      G.fx.push({
        type: 'smoke',
        x: x + (Math.random() - 0.5) * 0.6,
        y: y + (Math.random() - 0.5) * 0.6,
        z: 6,
        vz: 10 + Math.random() * 10,
        life: 0.9,
        max: 0.9,
        col: colour,
      });
  } else if (kind === 'ring') {
    G.fx.push({ type: 'ring', x, y, life: 0.6, max: 0.6, col: colour });
  } else if (kind === 'beam') {
    G.fx.push({ type: 'beam', x, y, x2: extra.x2 ?? x, y2: extra.y2 ?? y, life: 0.12, col: colour });
  } else if (kind === 'boom') {
    const life = extra.life ?? 0.35;
    G.fx.push({ type: 'boom', x, y, life, max: life, r: extra.r ?? 1 });
  }
}

/** Laat de effecten een stukje verder gaan: rook stijgt, spaanders vallen, en wat op is verdwijnt. */
export function stepEffects(dt: number): void {
  for (const e of G.fx) {
    e.life -= dt;
    if (e.type === 'smoke') {
      e.z += e.vz * dt;
      e.x += 0.12 * dt;
      e.y -= 0.12 * dt;
    } else if (e.type === 'float') e.z = (e.z || 0) + dt * 18;
    else if (e.type === 'chip') {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.z = Math.max(0, e.z + e.vz * dt);
      e.vz -= 180 * dt;
    }
  }
  if (G.fx.some(e => e.life <= 0)) G.fx = G.fx.filter(e => e.life > 0);
}
