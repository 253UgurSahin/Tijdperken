// Bevelen voor soldaten: lopen, aanvallen, stoppen, hun houding en groepen.
import type { Unit } from '../../types';
import { setGroup } from '../army';
import { formationMove, rowMove, setFormation } from '../formation';
import { giveOrder, guardHere } from '../orders';
import { G } from '../state';
import { findTarget } from '../targets';
import { middle } from '../walking';
import type { CommandArgs } from './shapes';

/** Jouw soldaten met deze nummers (wie intussen gesneuveld is, valt eruit). */
export function soldiers(ids: number[]): Unit[] {
  const wanted = new Set(ids);
  return G.us.filter(u => wanted.has(u.id));
}

export const armyCommands = {
  move({ us, x, y, mode, together, later }: CommandArgs<'move'>): void {
    formationMove(soldiers(us), x, y, mode, { keepPace: together !== false, later });
  },
  row({ us, x, y, x2, y2, mode, later }: CommandArgs<'row'>): void {
    rowMove(soldiers(us), { x, y }, { x: x2, y: y2 }, mode, { later });
  },
  formation({ us, form }: CommandArgs<'formation'>): void {
    setFormation(soldiers(us), form);
  },
  attack({ us, kind, id, later }: CommandArgs<'attack'>): void {
    const target = findTarget(kind, id);
    if (!target) return;
    const { x, y } = middle(target);
    for (const u of soldiers(us)) giveOrder(u, { order: 'attack', x, y, kind, id }, later);
  },
  /** Stop en blijf hier op wacht staan. */
  stop({ us }: CommandArgs<'stop'>): void {
    for (const u of soldiers(us)) guardHere(u);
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
