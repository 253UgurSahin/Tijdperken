// Hoe breed iemand is en hoe ver hij kan slaan. Op één plek, zodat soldaten, vijanden en omsingelen gelijk rekenen.
import type { Foe, Target, Unit, Villager } from '../types';
import { ON_FOOT, UNITS, bodySize } from '../data/units';

/** Hoeveel ruimte iemand inneemt: van het midden tot zijn schouder, in tegels. */
export function shoulder(e: Unit | Foe | Villager): number {
  if (e.kind === 'v') return ON_FOOT;
  if (e.kind === 'f' && e.boss) return bodySize({ big: true }); // een kampioen is een reus
  return bodySize(e.kind === 'u' ? UNITS[e.k] : e);
}

/** Hoe breed een rond doel is om te raken, van het midden tot de rand: een kamp of iemand die rondloopt. */
export function roundSize(t: Target): number {
  if (t.kind === 'c') return 1.2;
  // (iemand te voet telt als een kwart tegel; wie breder is, raak je dus ook eerder)
  return t.kind === 'b' || t.kind === 'rb' ? 0 : 0.25 + shoulder(t) - ON_FOOT;
}

/**
 * Zo ver kan hij slaan of schieten. Van dichtbij telt zijn eigen lijf mee: twee ruiters staan verder uit elkaar dan
 * twee soldaten te voet, en moeten elkaar toch kunnen raken.
 */
export function reachOf(e: Unit | Foe): number {
  const reach = e.kind === 'u' ? UNITS[e.k].r : e.r;
  return byHand(reach) ? reach + shoulder(e) - ON_FOOT : reach;
}
/** Is dit het bereik van een handwapen? (Een zwaard of een speer, geen boog.) */
export const byHand = (reach: number): boolean => reach < 2;

/** Hoe ver van het doel hij het liefst staat: een schutter bijna op zijn verste schot, een ander er vlak voor. */
export function standOff(e: Unit | Foe): number {
  const reach = reachOf(e);
  return byHand(reach) ? reach * 0.55 : reach - 0.5;
}
