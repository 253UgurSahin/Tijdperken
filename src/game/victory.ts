// Winnen: kijkt of je een van de gekozen doelen hebt gehaald (zie data/victories.ts) en toont dan het eindscherm.
import { store } from '../core/store';
import { AGES } from '../data/ages';
import { LAST_TEAM, VICTORY, reachedVictory } from '../data/victories';
import type { VictoryDef, VictoryStoryFacts } from '../data/victories';
import { chargeFrac } from '../data/finale';
import { isCharging } from './finale';
import { checkChallenge } from './scenario';
import { asEach, eachTeammate, opponents } from './players';
import { out } from './signals';
import { G, placeName } from './state';
import { teamWonderCount } from './wonders';

/** Een gekozen overwinning, met hoe ver je bent (zie victoryGoals). */
export interface VictoryGoal {
  v: VictoryDef;
  frac: number;
  text: string;
}

/** Alles wat de doelen willen weten, uit de spelstand van nu. */
export function victoryFacts(): VictoryStoryFacts {
  const others = opponents();
  return {
    age: G.age,
    day: G.day,
    stargate: !!(G.finale && G.finale.done), // de poort is af én helemaal opgeladen (zie game/finale.ts)
    charge: chargeFrac(G.finale), // hoe vol de poort is, van 0 tot 1
    charging: isCharging(),
    stargateBusy: G.bs.some(b => b.type === 'stargate'),
    campsLeft: G.camps.filter(c => c.alive).length,
    wonders: teamWonderCount(), // wereldwonderen die nu van jou (en je team) zijn
    rivals: G.rivals.length,
    rivalsBeaten: G.rivals.filter(r => r.dead).length,
    otherTeams: new Set(others.map(p => p.team)).size,
    otherTeamsLeft: new Set(others.filter(p => !p.over).map(p => p.team)).size,
    place: placeName(),
    ageName: AGES[G.age].n,
  };
}

/** De gekozen overwinningen van dit spel, met hoe ver je bent. Voor de doelenkaart. */
export const victoryGoals = (): VictoryGoal[] => {
  const f = victoryFacts(),
    keys = f.otherTeams ? [...G.opts.victories, LAST_TEAM] : G.opts.victories;
  return keys.map(k => ({ v: VICTORY[k], frac: VICTORY[k].frac(f), text: VICTORY[k].text(f) }));
};

/** Heb je net gewonnen? Dan het spel als gewonnen markeren en het eindscherm tonen. */
export function checkVictory() {
  if (!G || G.over) return;
  // Een uitdaging heeft haar eigen doel (en soms een tijdsgrens), zie game/scenario.ts
  if (G.scenario) {
    checkChallenge();
    return;
  }
  if (G.won) {
    checkFullVictoryAfterShort();
    return;
  }
  // Won een ander team al, dan is de strijd beslist (doorspelen mag, maar winnen niet meer)
  if (G.players.some(p => p.won && p.team !== G.team)) return;
  const k = reachedVictory(G.opts.victories, victoryFacts());
  if (k) winWith(k);
}

/** Gewonnen met doel `k`: jij en je teamgenoten zien het eindscherm. De andere teams hebben dan verloren. */
export function winWith(k: string): void {
  // Bij een nieuw tijdperk eerst even de banner laten zien, en bij de sterrenpoort het hele slotmoment (de camera
  // vliegt ernaartoe, zie render/cinematic.ts). Dan pas het eindscherm.
  const delay = k === 'stargate' ? 5400 : k === 'age' ? 2600 : 800;
  eachTeammate(() => {
    G.won = true;
    G.wonBy = k;
    store.uiDirty = true;
    out.gameOver(true, delay);
  });
  asEach(opponents(), () => out.gameOver(false, delay));
}

/**
 * Al gewonnen met een kort doel en doorgespeeld? Haal je daarna toch nog een volledig doel (de sterrenpoort),
 * dan telt dat alsnog als echte overwinning, met de prestaties en het eindscherm die daarbij horen.
 */
function checkFullVictoryAfterShort() {
  if (VICTORY[G.wonBy]?.full) return;
  const fullGoals = G.opts.victories.filter(k => VICTORY[k].full);
  // Let op: reachedVictory maakt van een lege lijst de standaard, dus eerst zelf kijken of er iets over is
  if (!fullGoals.length) return;
  const k = reachedVictory(fullGoals, victoryFacts());
  if (!k) return;
  winWith(k);
}
