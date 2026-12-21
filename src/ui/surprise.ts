// Een rivaal aanvallen zonder oorlogsverklaring kost vertrouwen: daarom vraagt het spel om een tweede klik.
import type { Rival } from '../types';
import { redraw } from '../core/redraw';
import { surpriseText } from '../game/diplomacy';
import { toast } from './hud';

// Na de eerste klik: welke rivaal, en tot wanneer (echte tijd, ook als het spel stilstaat) de tweede klik telt
const CONFIRM_MS = 8000;
let armed = { id: 0, until: 0 };

/** Wacht de aanval op deze rivaal op een tweede klik? (Dan zegt de knop "Zeker?") */
export const surpriseArmed = (r: Rival | null): boolean =>
  !!r && armed.id === r.id && Date.now() < armed.until;

/**
 * Een aanval zonder oorlogsverklaring: de eerste klik geeft een waarschuwing (false),
 * een tweede klik binnen 8 seconden op iets van dezelfde rivaal valt echt aan (true).
 */
export function confirmSurprise(r: Rival): boolean {
  if (surpriseArmed(r)) {
    armed = { id: 0, until: 0 };
    return true;
  }
  armed = { id: r.id, until: Date.now() + CONFIRM_MS };
  toast(`${surpriseText(r)} Klik nog een keer om aan te vallen.`, 'bad');
  redraw('rivals', 'ins');
  return false;
}
