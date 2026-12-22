// Naar het volgende tijdperk gaan: de regels. De banner, de fanfare en de camera staan in ui/age.ts.
import { AGES, AGE_UP } from '../data/ages';
import { B } from '../data/buildings';
import { RES, RKEYS } from '../data/resources';
import { ageName } from '../data/scenarios';
import { retiredIn } from '../data/succession';
import { UNITS } from '../data/units';
import { earnBlessing } from './blessings';
import { bossAfterAgeUp } from './bosses';
import { computeAvail } from './caches';
import { built } from './chapters';
import { has, pay } from './economy';
import { popNow } from './entities';
import { celebrate } from './joy';
import { out, toast } from './signals';
import { G } from './state';
import { canUpg } from './upgrades';
import { checkVictory } from './victory';

/** Heb je alles wat nodig is voor het volgende tijdperk? */
export function canAgeUp(): boolean {
  const next = AGE_UP[G.age + 1];
  return !!next && has(next.cost) && popNow() >= next.pop && next.need.every(built);
}

/** Naar het volgende tijdperk, als je alles hebt wat ervoor nodig is. */
export function ageUp(): void {
  if (!canAgeUp()) return;
  pay(AGE_UP[G.age + 1]!.cost); // (canAgeUp keek al of er een volgend tijdperk is)
  enterNextAge();
}

/** "De IJzertijd breekt aan.", "Het Dronetijdperk breekt aan.", maar "De Middeleeuwen breken aan." */
function ageArrives(age: number): string {
  const name = ageName(age);
  const plural = AGES[age].n.endsWith('eeuwen');
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${plural ? 'breken' : 'breekt'} aan.`;
}

/** Het volgende tijdperk begint: een melding, een nieuwe zegening en straks een kampioen met de volgende aanval. */
export function enterNextAge(): void {
  const wonBefore = G.won;
  G.age++;
  const found = RKEYS.filter(k => RES[k].age === G.age && !RES[k].cr).map(k => RES[k].n.toLowerCase()),
    upgrades = G.bs.filter(canUpg).length,
    old = retiredIn(G.age, G.people).map(k => (B[k] || UNITS[k]).n.toLowerCase());
  toast(
    `${ageArrives(G.age)}${found.length ? ` Ontdekt: ${found.join(' en ')}.` : ''} Nieuwe verbeteringen: werktuigen, wapens${upgrades ? ` en ${upgrades} gebouwen` : ''}.${old.length ? ` Verouderd: ${old.join(', ')}.` : ''}`,
    'age',
  );
  computeAvail();
  celebrate(true);
  earnBlessing(); // het kiesvenster komt pas als de banner weg is (zie ui/blessings.ts)
  bossAfterAgeUp(); // de volgende aanval wordt geleid door een kampioen (zie game/bosses.ts)
  checkVictory(); // was dit tijdperk je doel (kort spel)? Dan meteen winnen
  out.newAge(G.age, G.won && !wonBefore);
}
