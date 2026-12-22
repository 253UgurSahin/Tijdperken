// Gebouwen herstellen: in één keer met de knop Herstel (in Leger en op de balk van de finale), of stukje bij beetje
// door dorpelingen met een hamer.
import type { Building, Cost } from '../types';
import { has, pay } from './economy';
import { G } from './state';
import { bMaxHp } from './upgrades';

// Per ontbrekend levenspunt: zoveel hout en steen
const WOOD_PER_HP = 0.08;
const STONE_PER_HP = 0.05;

/** Wat het kost om deze gebouwen weer heel te maken, of null als ze al heel zijn. Standaard: alle gebouwen. */
export function repairCost(list: Building[] = G.bs): Cost | null {
  let missing = 0;
  for (const b of list) if (b.done) missing += bMaxHp(b) - b.hp;
  missing = Math.ceil(missing);
  if (missing < 1) return null;
  return { wood: Math.ceil(missing * WOOD_PER_HP), stone: Math.ceil(missing * STONE_PER_HP) };
}

/** Zoveel van zijn levens maakt een dorpeling per seconde weer heel. */
const FIX_RATE = 0.025;
/** Dorpelingen beginnen er uit zichzelf aan als een gebouw minder dan dit deel van zijn levens over heeft. */
const FIX_BELOW = 0.8;
/** Hieronder raken je hout en steen op: dan is er belangrijker werk dan repareren. */
const KEEP_WOOD = 40;
const KEEP_STONE = 25;

/** Is er iets te repareren of te blussen aan dit gebouw? */
export const isDamaged = (b: Building): boolean => b.done && !b.dead && (!!b.fire || b.hp < bMaxHp(b) - 0.5);
/** Is het zo erg dat dorpelingen er vanzelf op af moeten? (Het stamhuis herstelt al vanzelf.) */
export const needsFixing = (b: Building): boolean =>
  b.done && (!!b.fire || (b.type !== 'townhall' && b.hp < bMaxHp(b) * FIX_BELOW && canPayRepairs()));
export const canPayRepairs = (): boolean => G.res.wood > KEEP_WOOD && G.res.stone > KEEP_STONE;

/** Een dorpeling timmert (of blust) `dt` seconden aan gebouw b, `speed` keer zo snel als gewoon. Klaar? Dan true. */
export function repairBit(b: Building, dt: number, speed: number): boolean {
  if (b.fire) {
    b.fire = Math.max(0, b.fire - dt * 2.5); // eerst het vuur uit
    return false;
  }
  if (!canPayRepairs()) return true;
  const full = bMaxHp(b),
    hp = Math.min(full - b.hp, full * FIX_RATE * speed * dt);
  b.hp += hp;
  G.res.wood -= hp * WOOD_PER_HP;
  G.res.stone -= hp * STONE_PER_HP;
  return b.hp >= full;
}

/** Herstel deze gebouwen als je het kunt betalen. Geeft true als het gelukt is. */
export function repairBuildings(list: Building[] = G.bs): boolean {
  const cost = repairCost(list);
  if (!cost || !has(cost)) return false;
  pay(cost);
  for (const b of list) if (b.done) b.hp = bMaxHp(b);
  return true;
}
