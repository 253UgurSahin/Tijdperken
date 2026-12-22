// Gereedschap voor zwaar metaalwerk: platen met schuine randen, gebogen armen en gladde ringen, elk in een eigen tint.
import * as T3 from 'three';
import type { Spot } from '../ironworks';
import type { Joined } from '../joined';
import { quad } from './walls';

/*
 * Alle stukken komen in één vorm (zie joined.ts). Ze hebben dezelfde kleur, maar elk een eigen tint (`tone`): 1 is de
 * kleur zelf en 0,3 is bijna zwart. Zo blijft een bouwwerk van honderden platen één onderdeel, en dus snel te tekenen.
 */

/** Vertaalt een plek op een tekening (opzij, omhoog, naar voren) naar een plek in het model. */
export type Frame = (side: number, up: number, front: number) => Spot;
/** De omtrek van een plaat: punten [opzij, omhoog], tegen de klok in en zonder deuken. */
export type Outline = readonly (readonly [number, number])[];

/** Een plat vlak met drie of meer hoeken, tegen de klok in gezien vanaf de voorkant. */
export function face(j: Joined, corners: readonly Spot[], tone = 1): void {
  const [a, b, c] = corners.map(spot => new T3.Vector3(...spot)),
    way = b.sub(a).cross(c.sub(a)).normalize().toArray();
  for (let k = 2; k < corners.length; k++)
    j.triangle([...corners[0], ...corners[k - 1], ...corners[k]], way, tone);
}

/** Een huid langs een rij doorsneden met evenveel hoeken: een gebogen arm, of een plaat met schuine randen. */
export function loft(j: Joined, sections: readonly (readonly Spot[])[], tone = 1): void {
  for (let s = 1; s < sections.length; s++) {
    const before = sections[s - 1],
      after = sections[s];
    for (let k = 0; k < before.length; k++) {
      const next = (k + 1) % before.length;
      quad(j, before[k], before[next], after[next], after[k], tone);
    }
  }
  face(j, [...sections[0]].reverse(), tone);
  face(j, sections[sections.length - 1], tone);
}

/** Dezelfde omtrek, maar overal `gap` naar binnen. */
export function shrink(outline: Outline, gap: number): Outline {
  const n = outline.length;
  return outline.map(([u, v], k): [number, number] => {
    const [beforeU, beforeV] = outline[(k + n - 1) % n],
      [nextU, nextV] = outline[(k + 1) % n],
      before = Math.hypot(u - beforeU, v - beforeV),
      after = Math.hypot(nextU - u, nextV - v);
    // Naar binnen, gezien vanaf de rand vóór deze hoek (in1) en de rand erna (in2)
    const in1 = [(beforeV - v) / before, (u - beforeU) / before],
      in2 = [(v - nextV) / after, (nextU - u) / after],
      far = gap / (1 + in1[0] * in2[0] + in1[1] * in2[1]);
    return [u + (in1[0] + in2[0]) * far, v + (in1[1] + in2[1]) * far];
  });
}

/** Een plaat met deze omtrek, van diepte `back` tot `front`. Met `bevel` zijn de randen voor en achter schuin afgewerkt. */
export function slab(
  j: Joined,
  at: Frame,
  outline: Outline,
  back: number,
  front: number,
  tone = 1,
  bevel = 0,
): void {
  const rim = (shape: Outline, depth: number) => shape.map(([u, v]) => at(u, v, depth));
  if (!bevel) {
    loft(j, [rim(outline, back), rim(outline, front)], tone);
    return;
  }
  const small = shrink(outline, bevel);
  loft(
    j,
    [rim(small, back), rim(outline, back + bevel), rim(outline, front - bevel), rim(small, front)],
    tone,
  );
}

/** Een bestaande vorm (een buis, een bol) in een eigen tint. */
export function tinted(shape: T3.BufferGeometry, tone: number): T3.BufferGeometry {
  const copy = shape.clone(),
    shades = new Float32Array(copy.attributes.position.count).fill(tone);
  return copy.setAttribute('shade', new T3.BufferAttribute(shades, 1));
}

/**
 * Een gladde ronde band met scherpe randen. `section` is de doorsnede: punten [straal, hoogte], buitenom van onder naar
 * boven. Met `standing` staat hij rechtop, als een wiel dat je van voren ziet, en `tall` maakt dat wiel hoger dan breed.
 * `at` is de plek van het midden.
 */
export function hoop(
  j: Joined,
  section: Outline,
  sides: number,
  tone = 1,
  { standing = false, tall = 1, at = [0, 0, 0] }: { standing?: boolean; tall?: number; at?: Spot } = {},
): void {
  // (elk stukje van de doorsnede apart: anders loopt het licht zacht om de hoek en lijkt een scherpe rand van rubber)
  for (let k = 1; k < section.length; k++) {
    const edge = [section[k - 1], section[k]].map(([r, h]) => new T3.Vector2(r, h));
    j.add(tinted(new T3.LatheGeometry(edge, sides), tone), ...at, 1, 1, tall, 0, standing ? Math.PI / 2 : 0);
  }
}
