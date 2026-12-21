// Uitdagingen tijdens het spel: hoe ver je met het doel bent, hoeveel tijd er nog is, en winnen of verliezen.
import { store } from '../core/store';
import { challengeMedal, goalInSentence, goalProgress, goalText, scenarioDef } from '../data/scenarios';
import type { GoalFacts, ScenarioDef } from '../data/scenarios';
import { popNow } from './entities';
import { G } from './state';
import { out, toast } from './signals';

// Zoveel seconden voor het einde krijg je een waarschuwing (eerst bij 5 minuten, dan bij 1 minuut)
const WARNINGS = [300, 60];

/** Hoe het nu staat met de uitdaging (zie challengeStatus hieronder). */
export interface ChallengeStatus {
  def: ScenarioDef;
  /** Het doel in woorden. */
  goal: string;
  frac: number;
  text: string;
  short: string;
  /** Seconden over, of null (geen tijdsgrens, of al gewonnen). */
  left: number | null;
}

/** De uitkomst van een uitdaging: speltijd, wat je kwijtraakte en de medaille (zie challengeOutcome). */
export interface ChallengeOutcome {
  def: ScenarioDef;
  time: number;
  lost: number;
  medal: string;
}

/** De uitdaging van dit spel (met doel, tijd en medailles), of null in een gewoon spel. */
export const currentChallenge = (): ScenarioDef | null => (G && G.scenario ? scenarioDef(G.scenario) : null);

/** Wat het doel wil weten, uit de spelstand van nu (zie goalProgress in data/scenarios.ts). */
function goalFacts(def: ScenarioDef): GoalFacts {
  return {
    age: G.age,
    startAge: def.startAge,
    day: G.day,
    pop: popNow(),
    camps: G.stats.camps,
    built: G.bs.filter(b => b.done).map(b => b.type),
    placed: G.bs.map(b => b.type),
  };
}

/**
 * Hoe het nu staat met de uitdaging, voor de doelenkaart:
 * def (de uitdaging), goal (het doel in woorden), frac, text en short (hoe ver), left (seconden over, of null).
 * Geeft null in een gewoon spel.
 */
export function challengeStatus(): ChallengeStatus | null {
  const def = currentChallenge();
  if (!def) return null;
  const { frac, text, short } = goalProgress(def.goal, goalFacts(def));
  const timed = def.timeLimit && !G.won;
  return {
    def,
    goal: goalText(def.goal),
    frac: G.won ? 1 : frac,
    text,
    short: short || text,
    // timed: er is een tijdsgrens, dus timeLimit is er zeker
    left: timed ? Math.max(0, def.timeLimit! - G.t) : null,
  };
}

/** Elke halve seconde (via game/victory.ts): doel gehaald? Tijd op? Of nog even waarschuwen. */
export function checkChallenge(): void {
  if (!G || G.won || G.over) return;
  const status = challengeStatus();
  if (!status) return;
  // Er is een uitdaging (status bestaat), dus G.scenario ook
  if (status.frac >= 1) {
    G.won = true;
    G.wonBy = 'scenario';
    G.scenario!.doneAt = Math.round(G.t);
    store.uiDirty = true;
    // Bij een nieuw tijdperk eerst even de banner laten zien, dan pas het eindscherm
    out.gameOver(true, status.def.goal.type === 'age' ? 2600 : 800);
    return;
  }
  if (status.left === 0) {
    G.over = true;
    G.scenario!.failed = 'time';
    store.uiDirty = true;
    out.gameOver(false, 300);
    return;
  }
  warnTime(status.left);
}

/** Nog 5 minuten, of nog 1 minuut: elk één keer zeggen. */
// (Alleen vanuit checkChallenge, dus in een uitdaging: G.scenario en currentChallenge() bestaan.)
function warnTime(left: number | null): void {
  if (left == null) return;
  // De kleinste grens waar we al onder zitten (bij 50 seconden over is dat de minuut, niet de 5 minuten)
  const due = WARNINGS.filter(s => left <= s).pop();
  if (!due || (G.scenario!.warned && G.scenario!.warned <= due)) return;
  G.scenario!.warned = due;
  const minutes = due === 60 ? '1 minuut' : `${due / 60} minuten`;
  toast(`Nog ${minutes} om je doel te halen: ${goalInSentence(currentChallenge()!.goal)}.`, 'bad');
}

/**
 * De uitkomst van de uitdaging voor de eindscore en je profiel:
 * time (speltijd tot het doel, of tot het einde), lost (wat je kwijtraakte) en de medaille.
 */
export function challengeOutcome(): ChallengeOutcome | null {
  const def = currentChallenge();
  if (!def) return null;
  // Er is een uitdaging (def), dus G.scenario ook
  const time = G.scenario!.doneAt ?? Math.round(G.t);
  const lost = G.stats.lost || 0;
  return { def, time, lost, medal: challengeMedal(def.medals, { won: G.won, time, lost }) };
}
