// Torens: op wie ze schieten, en hoe snel.
import type { Building, Foe, Unit, Villager } from '../types';
import { B } from '../data/buildings';
import { UNITS } from '../data/units';
import { crewHelp } from './crew';
import { fairTarget } from './diplomacy';
import { fire } from './military';
import { foesAbout, people } from './near';
import { isOpponent, manyPlayers } from './players';
import { towerDamage, towerRange } from './upgrades';

type Enemy = Foe | Unit | Villager;

/** Eén speltik van een toren (of het stamhuis). `power`: hoeveel stroom hij krijgt, van 0 tot 1. */
export function towerUpdate(b: Building, dt: number, power: number): void {
  const d = B[b.type],
    def = d.def!;
  // Mensen binnen schieten mee: dan gaat het herladen sneller (zie game/crew.ts)
  b.cd -= dt * power * crewHelp(b);
  if (b.cd > 0) return;
  const half = d.size / 2,
    x = b.x + half,
    y = b.y + half,
    enemy = towerTarget(b, x, y);
  if (!enemy) {
    b.cd = 0.25;
    return;
  }
  fire(b, x, y, enemy, {
    dmg: towerDamage(b),
    splash: def.splash,
    laser: def.laser,
    col: b.type === 'cannon' ? '#ffbd6b' : '#fff3c4',
    big: b.type === 'cannon',
    h0: d.h * 0.8,
    snd: d.snd,
  });
  b.cd = def.rate;
  b.aim = Math.atan2(enemy.y - y, enemy.x - x);
}

/** Op wie schiet deze toren? De dichtstbijzijnde, de sterkste of de zwakste: dat kiest de speler. */
function towerTarget(b: Building, x: number, y: number): Enemy | null {
  const air = !!B[b.type].def!.air,
    reach = towerRange(b);
  let best: Enemy | null = null,
    bestScore = Infinity;
  const look = (e: Enemy, distance: number) => {
    const score = b.pick === 'strong' ? -e.hp : b.pick === 'weak' ? e.hp : distance;
    if (score >= bestScore) return;
    bestScore = score;
    best = e;
  };
  foesAbout.around(x, y, reach, (f, distance) => {
    if (f.retreat || f.dead || f.sly || (f.air && !air) || !fairTarget(f)) return;
    // Een dief met jouw spullen gaat voor alles
    look(f, f.loot ? distance - reach : distance);
  });
  if (manyPlayers())
    people.around(x, y, reach, (e, distance) => {
      if (e.dead || e.hidden || !isOpponent(e.owner)) return;
      // Dorpelingen pas als er geen soldaten zijn
      if (e.kind === 'v') look(e, distance + reach);
      else if (air || !UNITS[e.k].fly) look(e, distance);
    });
  return best;
}
