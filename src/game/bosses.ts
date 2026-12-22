// Kampioenen in het spel: wie een aanval na een nieuw tijdperk leidt, wanneer hij komt, en wat je krijgt als je hem verslaat.
import type { Foe } from '../types';
import { store } from '../core/store';
import { BOSS_DMG, BOSS_HP, bossForAge, bossName, bossReady, bossStartDay } from '../data/bosses';
import type { BossDef } from '../data/bosses';
import { burst, floater, fxRing } from './fx';
import { hasRule } from './mods';
import { forMe } from './military';
import { isPracticeRaid } from './raids';
import { celebrate } from './joy';
import { asPlayer, isOpponent } from './players';
import { G } from './state';
import { note, out, sfx, toast } from './signals';

/*
 * G.boss: de kampioen die nog moet komen, als { age, day }, of null. Hij blijft staan tot je hem verslaat:
 * vlucht hij bij zonsopgang (of laad je een opgeslagen spel), dan komt hij terug met de volgende aanval.
 * Een kampioen in het veld is een gewone vijand (in G.foes) met boss: zijn tijdperk.
 */

/**
 * Een nieuw tijdperk: de kampioen van dit tijdperk leidt binnenkort een aanval (niet in de vredige modus).
 * Hij komt pas na een rustige nacht, zodat je tijd hebt om je voor te bereiden (zie bossReady in data/bosses.ts).
 */
export function bossAfterAgeUp(): void {
  const boss = bossForAge(G.age);
  // Zonder leger (spelregel van een uitdaging) zou hij niet te verslaan zijn
  if (!boss || G.peaceful || hasRule('noArmy')) return;
  G.boss = { age: G.age, day: bossStartDay(G.day, G.clock) };
  note(`Er gaan geruchten: ${bossName(boss)} leidt binnenkort een aanval.`, 'bad');
}

/** De kampioen die nog moet komen, of null. */
const pendingBoss = (): BossDef | null => (G && G.boss && !G.peaceful ? bossForAge(G.boss.age) : null);

/** De kampioen die nu in het veld staat (en niet vlucht), of null. */
export const liveBoss = (): Foe | null =>
  G ? G.foes.find(f => f.boss && !f.dead && !f.retreat && forMe(f)) || null : null;

/**
 * Komt de kampioen mee met de aanval van dag `raidDay`, aanval nummer `raidNumber`? Alleen als hij er nog
 * niet is (in het veld of op weg) en klaar is (zie bossReady). Zo kondigt het spel nooit een kampioen aan
 * die niet komt: de waarschuwing, de aanvalskaart en de coach vragen het hier allemaal.
 */
export function bossComesTonight(raidDay = G.day, raidNumber = G.raids + 1): BossDef | null {
  const boss = pendingBoss();
  if (!boss || !G.boss || liveBoss() || G.spawnQ.some(s => s.boss && (s.pl ?? 0) === G.nr)) return null;
  return bossReady(G.boss, raidDay, isPracticeRaid(raidNumber)) ? boss : null;
}

/** Gaat de kampioen mee met deze aanval (nummer `raidNumber`, die nu begint)? */
export const bossForRaid = (raidNumber: number): BossDef | null => bossComesTonight(G.day, raidNumber);

/** Maak van een net verschenen vijand de kampioen: taaier en sterker, met een naam boven zijn hoofd. */
export function makeBoss(f: Foe, age: number): void {
  const boss = bossForAge(age);
  if (!boss) return;
  f.boss = age;
  f.hp *= BOSS_HP;
  f.mhp *= BOSS_HP;
  f.dmg *= BOSS_DMG;
  store.notePos = [f.x, f.y];
  toast(
    `${bossName(boss)} leidt de aanval! ${BOSS_HP}× zoveel levens, ${BOSS_DMG}× zoveel schade. Versla hem voor een extra zegening.`,
    'bad',
  );
  sfx('boss');
  store.uiDirty = true;
}

/**
 * De kampioen is verslagen: een extra zegening om te kiezen, en hij komt niet meer terug. Hielp een teamgenoot,
 * dan is de beloning voor wie werd aangevallen. Versloeg een tegenstander hem, dan is die voor de tegenstander.
 */
export function bossDefeated(f: Foe): void {
  const boss = bossForAge(f.boss);
  if (!boss) return;
  const attacked = G.players[f.pl ?? G.nr];
  // Alleen deze kampioen is weg; kwam er intussen een nieuw tijdperk, dan wacht die kampioen nog
  if (attacked.boss && attacked.boss.age === f.boss) attacked.boss = null;
  asPlayer(isOpponent(attacked.nr) || attacked.over ? G : attacked, () => rewardFor(f, boss));
}
function rewardFor(f: Foe, boss: BossDef): void {
  G.stats.bosses = (G.stats.bosses || 0) + 1;
  out.hitStop(0.4); // even stilstaan bij de klap (zie main.ts)
  out.shake(0.6);
  // De kaarten van een kampioen zijn anders dan die van het tijdperk zelf (zie ui/blessings.ts).
  // (Er is een kampioen bij f.boss, zie hierboven: dan is het zeker een tijdperk.)
  G.blessingQueue.push({ age: f.boss!, at: G.t + 1.5, boss: true });
  for (let k = 0; k < 8; k++) burst(f.x + Math.random() - 0.5, f.y + Math.random() - 0.5, '#e2b92c');
  fxRing(f.x, f.y, '#e2b92c');
  floater(f.x, f.y, 'KAMPIOEN VERSLAGEN', '#e2b92c');
  store.notePos = [f.x, f.y];
  toast(`${bossName(boss)} is verslagen! Je mag een extra zegening kiezen.`, 'good');
  celebrate(true);
  sfx('bossdown');
  store.uiDirty = true;
}

/**
 * Bij zonsopgang vlucht de kampioen mee met de rest. Meestal komt hij terug met de volgende aanval,
 * maar kwam er intussen een nieuw tijdperk, dan leidt de kampioen van dat tijdperk de volgende aanval.
 */
export function bossFled(f: Foe): void {
  const boss = bossForAge(f.boss);
  if (!boss) return;
  const returns = G.boss && G.boss.age === f.boss;
  toast(`${bossName(boss)} vlucht!${returns ? ' Hij komt terug met de volgende aanval.' : ''}`);
}
