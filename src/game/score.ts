// Hoe het spel er nu voor staat, in feiten (voor de prestaties) en in punten (voor de eindscore).
import type { GameRecord } from '../types';
import { emptyFacts, fullAge } from '../data/achievements';
import type { AchievementFacts } from '../data/achievements';
import { BLESSING } from '../data/blessings';
import { B } from '../data/buildings';
import { gameScore } from '../data/score';
import type { Score } from '../data/score';
import { VICTORY } from '../data/victories';
import { challengeOutcome, currentChallenge } from './scenario';
import { G } from './state';
import { myWonderCount } from './wonders';

/** Stond de vredige modus in dit spel ooit aan? Dan telt de score als Vredig, ook als hij nu uit staat. */
const peaceUsed = (): boolean => G.peaceful || G.stats.peaceUsed;

/** Het tijdperk waarin dit spel begon: 0, of later bij sommige uitdagingen (zie data/scenarios.ts). */
// (Twee keer dezelfde vraag: geeft de eerste een uitdaging, dan de tweede ook.)
const startAge = (): number => (currentChallenge() ? currentChallenge()!.startAge : 0);

/** Alles wat de prestaties willen weten, verzameld uit de spelstand (zie emptyFacts in data/achievements.ts). */
export function gameFacts(): AchievementFacts {
  const standing = G.bs.filter(b => b.done).map(b => b.type);
  return {
    ...emptyFacts(),
    // Begon je in een later tijdperk (een uitdaging), dan tellen de prestaties voor tijdperken niet mee
    age: startAge() ? 0 : G.age,
    day: G.day,
    diff: G.diff,
    peaceful: peaceUsed(),
    people: G.people,
    // Prestaties voor winnen tellen alleen een volledige overwinning (de sterrenpoort), geen kort spel
    won: G.won && VICTORY[G.wonBy]?.full === true,
    lost: G.over && !(G.scenario && G.scenario.failed), // alleen als het stamhuis viel, niet als de tijd op was
    villagers: G.vs.length,
    soldiers: G.us.length,
    camps: G.stats.camps,
    campsLeft: G.camps.filter(c => c.alive).length,
    kills: G.stats.killed,
    raidsSurvived: G.stats.survived,
    gathered: G.stats.gathered,
    inventions: Object.keys(G.tech).length,
    blessings: G.blessings.length,
    riskyBlessings: G.blessings.filter(k => BLESSING[k] && BLESSING[k].risk).length,
    // Muren van vóór de teller (oude opslag) tellen ook, als ze af zijn en nog staan
    builtWalls: G.stats.walls > 0 || G.bs.some(b => b.done && B[b.type].wall),
    fullAge: startAge() ? -1 : fullAge(standing),
    expansions: G.bought,
    meteors: G.stats.meteors,
    rivalsBeaten: G.stats.rivals || 0,
    alliances: G.stats.alliances || 0,
    wonders: myWonderCount(),
    wondersBuilt: G.stats.wondersBuilt || 0,
    wonderRaces: G.stats.wonderRaces || 0,
    wondersTaken: G.stats.wondersTaken || 0,
    bosses: G.stats.bosses || 0,
  };
}

/** De score van dit spel zoals hij nu is, en de regel die daarvan in het profiel komt. */
export function scoreNow(): { score: Score; game: GameRecord } {
  // Stond de vredige modus ooit aan, dan telt de score als Vredig (ook als je hem later weer uitzette)
  const diff = peaceUsed() ? 0 : G.diff;
  const challenge = challengeOutcome(); // in een uitdaging: medaille, tijd en verlies
  const score = gameScore({
    age: G.age - startAge(), // alleen de tijdperken die je zelf haalde
    wonders: myWonderCount(), // wereldwonderen die aan het eind van jou zijn
    camps: G.stats.camps,
    kills: G.stats.killed,
    days: G.day,
    diff,
    rivals: G.stats.rivals || 0,
    challenge: challenge && { won: G.won, medal: challenge.medal },
  });
  const game: GameRecord = {
    score: score.total,
    medal: score.medal ? score.medal.k : '',
    won: G.won,
    wonBy: G.wonBy, // waarmee je won (zie data/victories.ts)
    age: G.age,
    day: G.day,
    people: G.people,
    diff,
    peaceful: diff === 0 && G.diff !== 0, // wel een moeilijkheid met aanvallen gekozen, maar met de vredige modus
  };
  // Een uitdaging: de medaille van de uitdaging (op tijd of verlies) in plaats van die van de score
  if (challenge) {
    Object.assign(game, {
      scenario: challenge.def.k,
      date: challenge.def.date || '',
      medal: challenge.medal,
      value: challenge.def.medals.by === 'lost' ? challenge.lost : challenge.time,
      time: challenge.time,
      losses: challenge.lost,
    });
  }
  return { score, game };
}
