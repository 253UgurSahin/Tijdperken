// De kleur waaraan je ziet bij wie een figuur hoort. Alles wat een teamkleur nodig heeft, vraagt die hier.
import { G } from '../../game/state';
import { rivalColour } from '../../game/rivals';
import { paint } from '../kit';
import { packColour } from './look';
import type { Figure } from './stage';

/** Goud: voor kampioenen. */
export const GOLD_MARK = 0xe2b92c;

const numbers = new Map<string, number>();
/** Een kleurcode ('#3d7fd9') als getal, één keer uitgerekend. */
function asNumber(hex: string): number {
  let n = numbers.get(hex);
  if (n === undefined) numbers.set(hex, (n = packColour(hex)));
  return n;
}

/** Soldaten en dorpelingen: de kleur van hun speler. Soldaten van een rivaal: die van hun volk. Verder: vijandrood. */
export function teamColour(e: Figure): number {
  if (e.kind === 'f') return asNumber(e.rival ? rivalColour(e.rival) : paint.foe);
  return asNumber(G.players[e.owner]?.colour ?? paint.team);
}
/** Dezelfde kleur, maar voor de ring op de grond en de stip op afstand: iets feller. */
export function markColour(e: Figure): number {
  if (e.kind !== 'f') return teamColour(e);
  if (e.boss) return GOLD_MARK;
  return asNumber(e.rival ? rivalColour(e.rival) : paint.foeBright);
}
