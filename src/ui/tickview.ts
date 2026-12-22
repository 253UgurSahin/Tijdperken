// Wat alleen het scherm bijhoudt terwijl het spel loopt: effecten, karren, de plek van een aanval en prestaties.
// (De spelregels weten hier niets van: zo doet dit hetzelfde of je nu alleen speelt of samen.)
import { store } from '../core/store';
import { updateCarts } from '../game/carts';
import { stepEffects } from '../game/fx';
import { checkAchievements } from './results';

// Om de zoveel seconden kijken of je een prestatie hebt gehaald
const ACHIEVEMENT_EVERY = 3;

/** Eén stapje verder in de tijd (net na een speltik). Bij samen spelen rijden de karren apart (online/play.ts). */
export function tickView(dt: number, withCarts = true): void {
  stepEffects(dt);
  if (withCarts) updateCarts(dt);
  if (store.raidPing) {
    store.raidPing.t -= dt;
    if (store.raidPing.t <= 0) store.raidPing = null;
  }
  store.achievementTimer -= dt;
  if (store.achievementTimer <= 0) {
    store.achievementTimer = ACHIEVEMENT_EVERY;
    checkAchievements();
  }
}
