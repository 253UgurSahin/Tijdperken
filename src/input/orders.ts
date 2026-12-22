// Bevelen aan soldaten die je op meer plekken kunt geven (toets, knop in het paneel, knop bij de selectie).
import { G } from '../game/state';
import { give } from '../ui/send';

/**
 * Terug naar het plein voor het stamhuis: in formatie, maar ieder op volle snelheid (vaak is het dringend).
 */
export function sendHome(us: number[]): void {
  const hall = G.bs.find(b => b.type === 'townhall');
  if (hall) give({ c: 'move', us, x: hall.x + 1, y: hall.y + 4, mode: 'move', together: false });
}
