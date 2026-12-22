// Bevelen voor soldaten: lopen, aanvallen, stoppen, hun houding en groepen.
import type { Target, Unit } from '../../types';
import { formationMove, setGroup } from '../army';
import { fairTarget } from '../diplomacy';
import { opponents } from '../players';
import { orderRivalAttack, rbById } from '../rivals';
import { G } from '../state';
import type { CommandArgs } from './shapes';

/** Jouw soldaten met deze nummers (wie intussen gesneuveld is, valt eruit). */
function soldiers(ids: number[]): Unit[] {
  const wanted = new Set(ids);
  return G.us.filter(u => wanted.has(u.id));
}

/** Zoek op waar een aanval op gericht is. Is het er niet meer, dan niets. */
function findTarget({ kind, id }: CommandArgs<'attack'>): Target | undefined {
  // Soldaten van een bondgenoot die jou helpen, val je niet aan
  if (kind === 'foe') return G.foes.find(f => f.id === id && !f.dead && (!f.helper || fairTarget(f)));
  if (kind === 'camp') return G.camps.find(c => c.id === id && c.alive);
  if (kind === 'rival') return rbById.get(id);
  // Iets van een andere speler: alleen als die je tegenstander is
  for (const other of opponents()) {
    const found =
      kind === 'unit'
        ? other.us.find(u => u.id === id)
        : kind === 'villager'
          ? other.vs.find(v => v.id === id && !v.hidden)
          : other.bs.find(b => b.id === id);
    if (found) return found;
  }
  return undefined;
}

export const armyCommands = {
  move({ us, x, y, mode, together }: CommandArgs<'move'>): void {
    formationMove(soldiers(us), x, y, mode, { keepPace: together !== false });
  },
  attack(order: CommandArgs<'attack'>): void {
    const target = findTarget(order),
      us = soldiers(order.us);
    if (!target) return;
    // Een gebouw van een rivaal: ze blijven daarna in hun stad (zie game/rivals.ts)
    if (target.kind === 'rb') {
      orderRivalAttack(us, target);
      return;
    }
    for (const u of us) {
      u.tgt = target;
      u.order = 'attack';
      u.path = null;
    }
  },
  /** Stop en blijf hier op wacht staan. */
  stop({ us }: CommandArgs<'stop'>): void {
    for (const u of soldiers(us)) {
      u.tgt = null;
      guardHere(u);
    }
  },
  stance({ us, stance }: CommandArgs<'stance'>): void {
    for (const u of soldiers(us)) {
      u.stance = stance;
      if (stance === 'hold') guardHere(u);
    }
  },
  newStance({ stance }: CommandArgs<'newStance'>): void {
    G.stance = stance;
  },
  group({ g, ids }: CommandArgs<'group'>): void {
    const mine = new Set([...G.us, ...G.vs].map(e => e.id));
    setGroup(
      g,
      ids.filter(id => mine.has(id)),
    );
  },
};

/** Deze soldaat houdt vanaf nu de wacht op de plek waar hij staat. */
function guardHere(u: Unit): void {
  u.order = 'guard';
  u.path = null;
  u.gx = u.x;
  u.gy = u.y;
}
