// Dag en nacht, seizoenen en wanneer aanvallen komen.
import { store } from '../core/store';
import { DAYLEN } from '../config';
import { difficulty } from '../data/difficulty';
import { seasonIndex } from '../data/modifiers';
import { campsAtDawn } from './camps';
import { forMe, isRaider } from './military';
import { gotAway } from './roles';
import { raidDirection, raidSize, scoutRaid, spawnRaid } from './raids';
import { dayPace, hasRule } from './mods';
import { eachPlayer } from './players';
import { G } from './state';
import { bossComesTonight, bossFled } from './bosses';
import { isCharging } from './finale';
import { celebrate } from './joy';
import { bossName } from '../data/bosses';
import { FINALE_SIDES } from '../data/finale';
import { hasT } from './upgrades';
import { note, out, sfx, toast } from './signals';

/** Een seizoen: naam, hoeveel voedsel er komt (keer), en een kleurfilter over het beeld (of geen). */
export interface Season {
  n: string;
  food: number;
  tint: string | null;
}

const SEASONS: Season[] = [
  { n: 'Lente', food: 1.1, tint: null },
  { n: 'Zomer', food: 1.2, tint: 'rgba(255,220,120,.06)' },
  { n: 'Herfst', food: 1, tint: 'rgba(210,130,50,.09)' },
  { n: 'Winter', food: 0.55, tint: 'rgba(190,210,240,.16)' },
];
// Elk seizoen duurt 4 dagen; met de spelregel Lange winter is het vooral winter (zie data/modifiers.ts)
export const season = (day = G.day): Season => SEASONS[seasonIndex(day, hasRule('longWinter'))];
export function darkness(h = G.clock): number {
  if (h >= 6.5 && h < 18) return 0;
  if (h >= 18 && h < 20.5) return ((h - 18) / 2.5) * 0.78;
  if (h >= 4.5 && h < 6.5) return 0.78 * (1 - (h - 4.5) / 2);
  return 0.78;
}
export const isNight = (): boolean => darkness() > 0.42;
// Op Zwaar en Meedogenloos elke nacht een aanval, anders om de nacht (zie data/difficulty.ts)
// Laadt de sterrenpoort op, dan komt er elke nacht een aanval (zie game/finale.ts)
export const raidNight = (day = G.day): boolean =>
  !G.peaceful &&
  day >= 2 &&
  (difficulty(G.diff).everyNight || day % 2 === 0 || G.forceRaid === day || isCharging());
function crossed(p: number, c: number, h: number): boolean {
  return p <= c ? p < h && c >= h : p < h || c >= h;
}
/** De klok loopt door, voor iedereen tegelijk. */
export function advanceClock(dt: number): void {
  const before = G.clock;
  G.clock = (G.clock + (dt * 24 * dayPace()) / DAYLEN) % 24;
  const now = G.clock;
  if (crossed(before, now, 6)) {
    newDay();
    campsAtDawn(); // kampen die je met rust laat, groeien (zie game/camps.ts)
  }
  eachPlayer(() => clockMoments(before, now));
}

/** Zes uur 's ochtends: een nieuwe dag, en het weer van vandaag. */
function newDay(): void {
  G.day++;
  const today = season(),
    newSeason = G.day > 1 && today !== season(G.day - 1);
  const rainChance = today.n === 'Herfst' ? 0.45 : today.n === 'Lente' ? 0.35 : 0.2;
  G.rain = Math.random() < rainChance ? 1 : 0;
  let effect = '';
  if (today.n === 'Winter') effect = ' Akkers en struiken leveren veel minder.';
  if (today.n === 'Zomer') effect = ' Oogsten gaan sneller.';
  eachPlayer(() => {
    if (newSeason) toast(`${today.n} begint.${effect}`, 'age');
    else note(`Dag ${G.day} breekt aan.`);
    if (G.rain) note('Het regent vandaag.');
  });
}

/** Wat er voor een speler gebeurt als de klok langs een vast uur gaat: waarschuwingen, aanvallen en de ochtend. */
function clockMoments(p: number, c: number): void {
  if (crossed(p, c, 18.3)) {
    if (G.day === 1)
      toast('De avond valt. Buiten het licht gaan dorpelingen naar huis. Kampvuren houden ze aan het werk.');
    if (raidNight()) seeThemComing();
  }
  if (crossed(p, c, 12) && raidNight() && hasT('radio')) toast(raidWarning(true), 'bad');
  if (crossed(p, c, 21) && raidNight()) spawnRaid();
  // Spelregel Dubbele aanvallen: rond middernacht komt een tweede golf (de dag telt pas om 6 uur verder)
  if (crossed(p, c, 0.5) && raidNight() && hasRule('raidsX2')) spawnRaid();
  if (crossed(p, c, 6.3)) morning();
}

/** De avond voor een aanval: verkenners zien waar ze vandaan komen. (Met de radio hoorde je 's middags al dat ze komen.) */
function seeThemComing(): void {
  scoutRaid();
  if (!G.raidFrom.length) return;
  const [[x, y], ...more] = G.raidFrom;
  store.notePos = [x, y];
  toast(hasT('radio') ? `Verkenners zien ze in het ${raidDirection()}.` : raidWarning(false), 'bad');
  out.raidPing(x, y, more);
}

/** Het is licht: wie de nacht doorstond, viert dat, en de aanvallers gaan weg. */
function morning(): void {
  // We kijken naar de aanval die echt begon (niet naar het rooster): de vredige modus kan intussen zijn omgezet.
  if (G.stats.raidDay === G.day - 1 && !G.over) {
    G.stats.survived++;
    // Een klein feestje: de nacht is doorstaan
    toast(
      `Nacht doorstaan! (${G.stats.survived} ${G.stats.survived === 1 ? 'aanval' : 'aanvallen'} afgeslagen)`,
      'good',
    );
    sfx('done');
    celebrate();
    out.screenEffect('win');
  }
  let n = 0,
    boss = null;
  // (Soldaten van rivalen niet: die gaan pas naar huis als hun eigen aanval voorbij is, zie game/rivals.ts)
  for (const f of G.foes)
    if (!f.camp && !f.rival && !f.retreat && forMe(f)) {
      f.retreat = true;
      gotAway(f); // een dief met jouw spullen
      n++;
      if (f.boss) boss = f;
    }
  if (G.bell && !G.foes.some(isRaider)) G.bell = false; // het is licht en rustig: de bel hoeft niet meer
  if (n) {
    toast('De aanvallers trekken zich terug.', 'good');
    sfx('raidend');
  }
  if (boss) bossFled(boss); // de kampioen vlucht mee (zie game/bosses.ts)
}
// De waarschuwing voor de aanval van vannacht. Met de radio weet je ook hoe groot hij wordt.
// Tijdens de finale komen ze uit meer richtingen en gaan ze op de sterrenpoort af (zie game/finale.ts).
function raidWarning(radio: boolean): string {
  if (isCharging() && radio)
    return `Radio: vannacht vallen ±${raidSize()} vijanden de sterrenpoort aan, uit ${FINALE_SIDES} richtingen${ledBy()}.`;
  if (isCharging())
    return `Vannacht valt iedereen de sterrenpoort aan, uit ${FINALE_SIDES} richtingen${ledBy()}.`;
  if (radio) return `Radio: vannacht valt een groep van ±${raidSize()} aan${ledBy()}.`;
  return `Verkenners zien vijanden in het ${raidDirection()}${ledBy()}. Vannacht vallen ze aan.`;
}
// ", geleid door Grimnar de Verscheurder" als de kampioen echt meekomt met de aanval van vannacht
function ledBy(): string {
  const boss = bossComesTonight();
  return boss ? `, geleid door ${bossName(boss)}` : '';
}
/** De volgende aanval: over hoeveel uur op de klok, en op welke dag (of null: geen aanval gepland). */
export function nextRaid(): { hours: number; day: number } | null {
  // De dag begint om 6 uur (dan gaat G.day omhoog); een aanval komt om 21 uur, dus 15 uur na het begin van
  // zijn dag. Tussen middernacht en 6 uur is de aanval van "deze dag" dus al geweest.
  const sinceDayStart = (G.clock - 6 + 24) % 24;
  for (let k = 0; k < 6; k++) {
    const until = 15 + 24 * k - sinceDayStart;
    if (until > 0 && raidNight(G.day + k)) return { hours: until, day: G.day + k };
  }
  return null;
}
export const hoursUntilRaid = (): number | null => nextRaid()?.hours ?? null;
