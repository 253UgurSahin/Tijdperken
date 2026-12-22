// Brand: een gebouw dat in brand staat verliest levens, tot het vuur uit is of iemand het blust.
import type { Building } from '../types';
import { FIRE_LOSS, FIRE_STOPS_AT, FIRE_TIME } from '../data/foes';
import { ownPerPlayer } from './perplayer';
import { sfxAt, toast } from './signals';
import { G } from './state';
import { bMaxHp } from './upgrades';
import { store } from '../core/store';
import { B } from '../data/buildings';

// Wanneer deze speler voor het laatst een brandmelding kreeg: niet bij elke fakkel opnieuw
interface Told {
  at: number;
}
let told: Told = { at: -99 };
ownPerPlayer({ fresh: () => ({ at: -99 }), take: () => told, put: mine => (told = mine) });

/** Kan dit gebouw (nog verder) branden? Muren en bijna kapotte gebouwen niet. */
export const canBurn = (b: Building): boolean =>
  b.done && !b.dead && !b.fire && !B[b.type].wall && b.hp > bMaxHp(b) * (FIRE_STOPS_AT + 0.1);

/** Steek gebouw b in brand (van de speler die aan de beurt is). */
export function setOnFire(b: Building): void {
  if (!canBurn(b)) return;
  b.fire = FIRE_TIME;
  sfxAt('boom', b.x, b.y, 0.5);
  if (G.t - told.at < 20) return;
  told.at = G.t;
  store.notePos = [b.x, b.y];
  toast(`Brand! Een ${B[b.type].n.toLowerCase()} staat in vlammen.`, 'bad');
}

/** Eén speltik van een brandend gebouw. In de regen dooft het vuur twee keer zo snel. */
export function burn(b: Building, dt: number): void {
  const full = bMaxHp(b);
  b.hp = Math.max(full * FIRE_STOPS_AT, b.hp - full * FIRE_LOSS * dt);
  b.fire = Math.max(0, b.fire! - dt * (G.rain ? 2 : 1));
  if (b.hp <= full * FIRE_STOPS_AT) b.fire = 0;
}
