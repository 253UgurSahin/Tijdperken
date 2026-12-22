// Bevelen om je dorp te verdedigen: de alarmbel, mensen in torens, waar torens op mikken, en repareren.
import type { Building, Unit, Villager } from '../../types';
import { B } from '../../data/buildings';
import { TOWER_AIMS } from '../../data/towers';
import { UNITS, onFoot } from '../../data/units';
import { dist } from '../../util/math';
import { ringBell } from '../bell';
import { crewRoom, everyoneOut, freePlaces } from '../crew';
import { errandAt, giveErrand } from '../errands';
import { sendToFix } from '../groupwork';
import { giveOrder } from '../orders';
import { isDamaged } from '../repair';
import { goInto } from '../shelter';
import { toast } from '../signals';
import { G } from '../state';
import { middle } from '../walking';
import { soldiers } from './army';
import type { CommandArgs } from './shapes';
import { myBuilding, workers } from './workers';

/** Deze mensen gaan toren b in, zolang er plek is. Geeft hoeveel er gaan. */
function sendInside(b: Building, us: Unit[], vs: Villager[], later = false): number {
  const { x, y } = middle(b);
  let room = freePlaces(b);
  // Wie er al in zit of naartoe loopt, telt niet nog een keer
  const newcomers = us.filter(u => u.tower !== b.id && onFoot(UNITS[u.k]));
  let sent = 0;
  for (const u of newcomers) {
    if (room-- <= 0) break;
    giveOrder(u, { order: 'enter', x, y, id: b.id }, later);
    sent++;
  }
  for (const v of vs) {
    if (v.hidden && v.shelter === b.id) {
      v.post = true; // hij schuilde er al: nu blijft hij
      sent++;
      continue;
    }
    if (room-- <= 0) break;
    const waits = later && !!v.errand; // eerst nog iets anders afmaken
    giveErrand(v, errandAt(b, 'enter'), later);
    if (!waits) {
      goInto(v, b);
      v.post = true;
    }
    sent++;
  }
  return sent;
}

/** Wie kan er het snelst in deze toren? Eerst een schutter die niets doet, dan een andere soldaat, dan een dorpeling. */
function nearestHelper(b: Building): { us: Unit[]; vs: Villager[] } {
  const { x, y } = middle(b),
    far = (e: Unit | Villager) => dist(e.x, e.y, x, y),
    free = G.us.filter(u => !u.hidden && u.order === 'guard' && !u.tgt && onFoot(UNITS[u.k]) && far(u) < 40),
    score = (u: Unit) => far(u) + (UNITS[u.k].proj ? 0 : 15),
    soldier = free.sort((p, q) => score(p) - score(q))[0];
  if (soldier) return { us: [soldier], vs: [] };
  const villager = G.vs
    .filter(v => !v.hidden && v.job === 'auto' && v.on !== 'shelter')
    .sort((p, q) => far(p) - far(q))[0];
  return { us: [], vs: villager ? [villager] : [] };
}

export const defenseCommands = {
  bell({ on }: CommandArgs<'bell'>): void {
    ringBell(on);
  },
  enter({ b, us, vs, later }: CommandArgs<'enter'>): void {
    const tower = myBuilding(b);
    if (!tower || !crewRoom(tower)) return;
    const sent = sendInside(tower, soldiers(us), workers(vs), later);
    if (!sent) toast(`De ${B[tower.type].n.toLowerCase()} is vol.`, 'bad');
  },
  man({ b }: CommandArgs<'man'>): void {
    const tower = myBuilding(b);
    if (!tower || freePlaces(tower) <= 0) return;
    const { us, vs } = nearestHelper(tower);
    if (!sendInside(tower, us, vs)) toast('Er is niemand vrij om te helpen.', 'bad');
    else toast(us.length ? `${UNITS[us[0].k].n} gaat de toren in.` : `${vs[0].name} gaat de toren in.`);
  },
  leave({ b }: CommandArgs<'leave'>): void {
    const tower = myBuilding(b);
    if (tower) everyoneOut(tower);
  },
  aim({ b, pick, all }: CommandArgs<'aim'>): void {
    const tower = myBuilding(b);
    if (!tower || !B[tower.type].def) return;
    for (const t of all ? G.bs.filter(t => B[t.type].def) : [tower]) t.pick = pick;
    if (all) toast(`Alle torens schieten op: ${TOWER_AIMS[pick].n.toLowerCase()}.`);
  },
  fixAt({ vs, b, later }: CommandArgs<'fixAt'>): void {
    const damaged = myBuilding(b);
    if (damaged && isDamaged(damaged)) sendToFix(workers(vs), damaged, later);
  },
};
