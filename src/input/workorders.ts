// Wat doen dorpelingen als je ergens rechtsklikt? Hetzelfde antwoord staat bij de muis, zodat je het vooraf weet.
import type { Building } from '../types';
import { W } from '../config';
import { B } from '../data/buildings';
import { NODES } from '../data/nodes';
import { RES } from '../data/resources';
import { crewRoom } from '../game/crew';
import { isDamaged } from '../game/repair';
import { give } from '../ui/send';
import { inb, isUnl, node, nodeVis, walkable } from '../world/world';

export interface WorkOrder {
  /** Wat ze gaan doen, zoals "hout halen". Of, als het niet kan (`send` ontbreekt), waarom niet. */
  what: string;
  send?: (vs: number[], later: boolean) => void;
}
/** Wat er onder de muis ligt: een gebouw van jou, iets om aan te vallen, of alleen de grond. */
interface Spot {
  b: Building | null;
  enemy: boolean;
  tx: number;
  ty: number;
  /** Draagt er iemand in je selectie iets? */
  loaded: boolean;
}

/** Wat ze hier gaan doen. Null als er niets te zeggen valt (buiten de kaart). */
export function workOrderAt(spot: Spot): WorkOrder | null {
  const x = Math.floor(spot.tx),
    y = Math.floor(spot.ty);
  if (spot.b) return orderAtBuilding(spot.b, spot);
  if (spot.enemy) return { what: 'Dorpelingen vechten niet. Stuur soldaten, of luid de alarmbel (K).' };
  if (!inb(x, y)) return null;
  if (nodeVis(y * W + x)) return orderAtSource(x, y);
  if (!isUnl(x, y)) return { what: 'Dit is jouw land niet. Breid eerst uit (E).' };
  if (!walkable(x, y)) return { what: 'Daar kunnen ze niet lopen.' };
  return walkOrder(spot);
}
/** Gewoon ergens heen lopen (dat hoeft niet bij de muis te staan). */
const walkOrder = ({ tx, ty }: Spot): WorkOrder => ({
  what: 'lopen',
  send: (vs, later) => give({ c: 'walkTo', vs, x: tx, y: ty, later }),
});

function orderAtBuilding(b: Building, spot: Spot): WorkOrder {
  const d = B[b.type];
  if (!b.done) return { what: 'bouwen', send: (vs, later) => give({ c: 'buildAt', vs, b: b.id, later }) };
  if (isDamaged(b))
    return {
      what: b.fire ? 'blussen' : 'repareren',
      send: (vs, later) => give({ c: 'fixAt', vs, b: b.id, later }),
    };
  if (d.drop && spot.loaded)
    return { what: 'spullen wegbrengen', send: (vs, later) => give({ c: 'dropAt', vs, b: b.id, later }) };
  if (crewRoom(b))
    return { what: 'naar binnen', send: (vs, later) => give({ c: 'enter', b: b.id, us: [], vs, later }) };
  if (b.type === 'farm')
    return { what: 'op de akker werken', send: (vs, later) => give({ c: 'farmAt', vs, b: b.id, later }) };
  return walkOrder(spot);
}
function orderAtSource(x: number, y: number): WorkOrder {
  const i = y * W + x,
    { res, pump, n } = NODES[node[i]];
  if (!isUnl(x, y)) return { what: `${n} buiten je land. Breid eerst uit (E).` };
  if (pump) return { what: 'Op een oliebron hoort een oliepomp. Kies die in het bouwmenu.' };
  return {
    what: `${RES[res].n.toLowerCase()} halen`,
    send: (vs, later) => give({ c: 'gatherAt', vs, i, later }),
  };
}
