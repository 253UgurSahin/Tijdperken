// Prestaties en de uitslag: kijkt om de paar tellen wat je bereikt hebt, en bewaart aan het eind je score.
import type { GameRecord, GameResult } from '../types';
import {
  addAchievement,
  addChallengeResult,
  addPeople,
  addResult,
  getProfile,
  replaceResult,
  saveProfile,
} from '../core/profile';
import { store } from '../core/store';
import { sfx } from '../audio/sound';
import { ACHIEVEMENT, newAchievements } from '../data/achievements';
import { PEOPLE } from '../data/peoples';
import { DAILY } from '../data/scenarios';
import type { Score } from '../data/score';
import { gameFacts, scoreNow } from '../game/score';
import { openedGate } from '../game/finale';
import { firstTimeInGame } from '../online/session';
import { note } from '../game/signals';
import { G } from '../game/state';
import { startGateCinematic } from '../render/cinematic';
import { startFireworks } from '../render/fireworks';
import { showAchievement } from './achievements';
import { showEndScreen } from './endscreen';
import { screenEffect } from './hud';
import { wipe } from './storage';
import { shareDailyScore } from './together';

/** Kijk of er nieuwe prestaties zijn. Draait om de paar tellen (zie main.ts) en aan het eind. */
export function checkAchievements(): void {
  const profile = getProfile();
  if (!G || !profile) return;
  // Het eerste moment dat er echt gespeeld wordt, telt het spel mee als gespeeld
  if (!G.countedAsPlayed) {
    G.countedAsPlayed = true;
    if (!store.online || firstTimeInGame()) profile.games++;
    saveProfile();
  }
  const keys = newAchievements(gameFacts(), profile.achievements);
  for (const k of keys) unlock(k);
}

/** Een prestatie halen: in het profiel zetten, laten zien, en misschien een volk vrijspelen. */
function unlock(k: string): void {
  const profile = getProfile();
  const achievement = ACHIEVEMENT[k];
  if (!addAchievement(profile, k)) return;
  if (!G.achieved.includes(k)) G.achieved.push(k);
  const people = achievement.unlocks && PEOPLE[achievement.unlocks.people];
  if (people) addPeople(profile, people.k);
  saveProfile();
  showAchievement(achievement, people);
  note(`Prestatie behaald: ${achievement.n}.${people ? ` Nieuw volk: ${people.n}.` : ''}`, 'good');
}

/** Wat het eindscherm nodig heeft: de profielregel plus de losse regels van de score. */
const resultOf = (score: Score, game: GameRecord, at: number, record: boolean): GameResult => ({
  ...game,
  at, // wanneer het spel in het profiel kwam, om die regel later terug te vinden
  rows: score.rows,
  raw: score.raw,
  sum: score.sum,
  factor: score.factor,
  record,
});

/**
 * De eindscore van dit spel. Wordt één keer bewaard (bij winst of verlies, wat het eerst komt);
 * wie na het winnen doorspeelt, houdt de score van het moment van winnen (behalve bij upgradeWin).
 */
export function finishGame(): GameResult {
  checkAchievements();
  if (G.result) return G.result;
  const { score, game } = scoreNow();
  const at = Date.now();
  const record = game.scenario
    ? addChallengeResult(getProfile(), game, at)
    : addResult(getProfile(), game, at);
  saveProfile();
  // De wereld van de dag: je score ook op de gedeelde ranglijst (alleen in de artifact; zie ui/together.ts)
  if (game.scenario === DAILY && game.date) shareDailyScore(game.date, game.score, game.medal, game.won);
  G.result = resultOf(score, game, at, record);
  return G.result;
}

// Na een overwinning komt het eindscherm pas na zoveel milliseconden: eerst even het vuurwerk zien
const WIN_SCREEN_DELAY = 2200;
/** Gewonnen: vuurwerk boven je stad, een fanfare en een gouden gloed. Met de sterrenpoort vlieg je daar eerst heen. */
function celebrateWin(): void {
  const gate = G.wonBy === 'stargate' ? openedGate() : null;
  if (gate) startGateCinematic(gate);
  startFireworks();
  sfx('win');
  screenEffect('win');
}

/** Het spel is gewonnen of verloren: score bewaren en na een korte pauze het eindscherm tonen. */
export function endGame(won: boolean, delay = 800): void {
  // Al gewonnen met een kort doel en doorgespeeld? Dan is dit de volledige overwinning
  const before = G.result;
  if (won && before?.won && before.wonBy !== G.wonBy) return upgradeWin(before, delay);
  finishGame();
  if (won) celebrateWin();
  // Verloren: de automatische opslag meteen weg, anders kun je na herladen verder van vlak vóór de nederlaag
  else wipe();
  const game = G; // (is er intussen een nieuw spel begonnen, dan hoort het eindscherm daar niet in)
  setTimeout(
    () => {
      if (G === game) showEndScreen(won);
    },
    won ? Math.max(delay, WIN_SCREEN_DELAY) : delay,
  );
}

/**
 * Eerst gewonnen met een kort doel, daarna doorgespeeld en nu ook een volledig doel gehaald (de sterrenpoort).
 * Dat telt alsnog als echte winst: de prestaties voor winnen komen vrij, en de score van nu vervangt
 * die van het korte spel in je profiel. Daarna opnieuw het eindscherm.
 */
function upgradeWin(before: GameResult, delay: number): void {
  checkAchievements();
  const { score, game } = scoreNow();
  const record = replaceResult(getProfile(), before.at, game);
  saveProfile();
  G.result = resultOf(score, game, before.at, record);
  celebrateWin();
  setTimeout(() => showEndScreen(true), Math.max(delay, WIN_SCREEN_DELAY));
}
