// Een doel opzoeken op zijn nummer. In een bevel staat alleen wat voor doel het is en welk nummer het heeft.
import type { Target, TargetKind } from '../types';
import { fairTarget } from './diplomacy';
import { opponents } from './players';
import { rbById } from './rivals';
import { G } from './state';

/** Het doel met dit nummer, als het er nog is en je het mag aanvallen. */
export function findTarget(kind: TargetKind, id: number): Target | undefined {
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
