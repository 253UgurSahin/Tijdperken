// Klussen die jij een dorpeling geeft. Met Shift geef je er een rij: hij doet ze op volgorde. Daarna gaat hij terug
// naar het werk dat hij al deed.
import type { Building, Errand, Villager } from '../types';
import { W } from '../config';
import { B } from '../data/buildings';
import { NODES } from '../data/nodes';
import { RES } from '../data/resources';
import { MOST_ERRANDS, NEXT_SITE_WITHIN } from '../data/work';
import { node } from '../world/world';
import { bById } from './state';
import { siteAround, wantsBuilder, wantsRepair } from './work';
import { besideDoor } from './workplace';

/* ---------- Een klus maken ---------- */

/** Een klus bij gebouw b: bouwen, repareren, op de akker werken, afleveren of naar binnen gaan. */
export function errandAt(b: Building, what: 'build' | 'fix' | 'farm' | 'drop' | 'enter'): Errand {
  const half = B[b.type].size / 2;
  return { do: what, x: b.x + half, y: b.y + half, id: b.id };
}
/** Halen wat er op tegel i te halen is. */
export const errandAtSource = (i: number): Errand => ({
  do: 'gather',
  x: (i % W) + 0.5,
  y: ((i / W) | 0) + 0.5,
  i,
  res: NODES[node[i]].res,
});

/** Klopt deze klus uit een opgeslagen spel nog? (Het gebouw moet er nog staan, en de boom ook.) */
const isErrand = (e: Errand): boolean =>
  !!e &&
  Number.isFinite(e.x) &&
  Number.isFinite(e.y) &&
  (e.do === 'walk' || (e.do === 'gather' ? !!RES[e.res!] && !!node[e.i!] : bById.has(e.id!)));

/** Uit een opgeslagen spel: hij gaat verder met de klussen die hij had. */
export function restoreErrands(v: Villager, saved: Errand[]): void {
  const [now, ...later] = saved.filter(isErrand).map(e => ({ ...e }));
  v.errand = now ?? null;
  v.todo = later.length ? later : undefined;
}

/* ---------- Geven en afwerken ---------- */

/** Geef dorpeling v een klus. Met `later` (Shift) komt die achter wat jij hem al opdroeg. */
export function giveErrand(v: Villager, errand: Errand, later = false): void {
  if (later && v.errand) {
    v.todo ??= [];
    if (v.todo.length < MOST_ERRANDS) v.todo.push(errand);
    return;
  }
  dropTask(v);
  begin(v, errand);
}
function begin(v: Villager, errand: Errand): void {
  v.errand = errand;
  // Halen en op de akker werken wordt zijn vaste taak. Bouwen en de rest niet: daarna doet hij weer wat hij al deed.
  if (errand.do === 'gather') {
    v.job = errand.res!;
    v.keep = { k: 'node', i: errand.i! };
  } else if (errand.do === 'farm') {
    const farm = bById.get(errand.id!);
    v.job = 'food';
    v.keep = farm ? { k: 'farm', b: farm } : null;
  }
}
/** Zijn klus is klaar: door naar de volgende. Een bouwer kijkt ook even of er vlakbij nog iets te doen is. */
export function nextErrand(v: Villager): void {
  const done = v.errand,
    next = v.todo?.shift() ?? null;
  v.errand = null;
  if (!v.todo?.length) v.todo = undefined;
  if (next) return begin(v, next);
  if (done?.do !== 'build' && done?.do !== 'fix') return;
  const needs = done.do === 'build' ? wantsBuilder : wantsRepair,
    b = siteAround(done.x, done.y, NEXT_SITE_WITHIN, needs);
  if (b) v.errand = errandAt(b, done.do);
}

/* ---------- Loslaten ---------- */

/** Hij laat los waar hij nu mee bezig is, en komt naar buiten als hij binnen was. Zijn klussen vergeet hij niet. */
export function stopNow(v: Villager): void {
  v.post = false;
  if (v.hidden) {
    const b = bById.get(v.shelter!);
    v.hidden = false;
    if (b) [v.x, v.y] = besideDoor(b, v.id);
  }
  if (v.tgt?.k === 'node' || v.tgt?.k === 'farm') v.keep = v.tgt;
  v.tgt = null;
  v.path = null;
  v.spot = null;
  v.on = null;
  v.state = 'idle';
  v.wait = 0;
}
/** Hij laat alles los, ook wat jij hem opdroeg: er komt iets nieuws. */
export function dropTask(v: Villager): void {
  stopNow(v);
  v.errand = null;
  v.todo = undefined;
}
