// Bevelen voor dorpelingen: waar ze werken, wat hun vaste taak is, en nieuwe dorpelingen trainen.
import type { Building, Villager } from '../../types';
import { W } from '../../config';
import { NODES } from '../../data/nodes';
import { GATHER, RES } from '../../data/resources';
import { dist } from '../../util/math';
import { inb, isUnl, node, nodeVis, walkable } from '../../world/world';
import { computeCaches } from '../caches';
import { toast } from '../signals';
import { G } from '../state';
import { dropTask, walkTo } from '../villagers';
import type { CommandArgs } from './shapes';

/** Jouw dorpelingen met deze nummers. */
export function workers(ids: number[]): Villager[] {
  const wanted = new Set(ids);
  return G.vs.filter(v => wanted.has(v.id));
}
/** Jouw gebouw met dit nummer. */
export const myBuilding = (id: number): Building | undefined => G.bs.find(b => b.id === id);

/** Deze dorpelingen gaan aan bouwplaats b werken. */
export function sendToBuild(vs: Villager[], b: Building): void {
  for (const v of vs) {
    dropTask(v);
    v.job = 'build';
    v.prefSite = b;
  }
}
/** Deze dorpelingen gaan verzamelen op tegel i. */
function sendToGather(vs: Villager[], i: number): void {
  for (const v of vs) {
    dropTask(v);
    v.job = NODES[node[i]].res;
    v.keep = { k: 'node', i };
  }
}
/** Kun je op tegel i iets verzamelen? (Een oliebron niet: daar hoort een pomp op.) */
function canGather(i: number): boolean {
  const x = i % W,
    y = (i / W) | 0;
  return inb(x, y) && nodeVis(i) && !NODES[node[i]].pump && isUnl(x, y);
}
/** De n dichtstbijzijnde dorpelingen die zelf hun werk kiezen (en niet binnen zitten). */
function nearestFree(x: number, y: number, n: number, skip?: (v: Villager) => boolean): Villager[] {
  return G.vs
    .filter(v => !v.hidden && v.job === 'auto' && !skip?.(v))
    .sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))
    .slice(0, n);
}
/** Bestaat deze taak in dit tijdperk? */
const isJob = (job: string): boolean =>
  job === 'auto' || job === 'build' || (GATHER.includes(job) && RES[job].age <= G.age);
function setJob(v: Villager, job: string): void {
  v.job = job;
  dropTask(v);
}

export const workerCommands = {
  buildAt({ vs, b }: CommandArgs<'buildAt'>): void {
    const site = myBuilding(b);
    if (site && !site.done) sendToBuild(workers(vs), site);
  },
  farmAt({ vs, b }: CommandArgs<'farmAt'>): void {
    const farm = myBuilding(b);
    if (!farm || farm.type !== 'farm') return;
    for (const v of workers(vs)) {
      dropTask(v);
      v.job = 'food';
      v.keep = { k: 'farm', b: farm };
    }
  },
  gatherAt({ vs, i }: CommandArgs<'gatherAt'>): void {
    if (canGather(i)) sendToGather(workers(vs), i);
  },
  walkTo({ vs, x, y }: CommandArgs<'walkTo'>): void {
    const tx = Math.floor(x),
      ty = Math.floor(y);
    if (!walkable(tx, ty)) return;
    for (const v of workers(vs)) {
      dropTask(v);
      walkTo(v, tx, ty, 'hold');
    }
  },
  job({ vs, job }: CommandArgs<'job'>): void {
    if (!isJob(job)) return;
    for (const v of workers(vs)) setJob(v, job);
    computeCaches();
  },
  moreWork({ job }: CommandArgs<'moreWork'>): void {
    if (!isJob(job)) return;
    // Het liefst iemand die niets draagt: die raakt onderweg niets kwijt
    const v = G.vs
      .filter(v => v.job === 'auto')
      .sort((a, b) => (a.carry.amt ? 1 : 0) - (b.carry.amt ? 1 : 0))[0];
    if (!v) return;
    setJob(v, job);
    computeCaches();
  },
  lessWork({ job }: CommandArgs<'lessWork'>): void {
    const v = G.vs.find(v => v.job === job);
    if (!v) return;
    setJob(v, 'auto');
    computeCaches();
  },
  sendTo({ i, n }: CommandArgs<'sendTo'>): void {
    if (!canGather(i)) return;
    const vs = nearestFree(i % W, (i / W) | 0, Math.min(n, 5)),
      what = RES[NODES[node[i]].res].n.toLowerCase();
    sendToGather(vs, i);
    if (!vs.length) toast('Iedereen heeft al een vaste taak: niemand is vrij.');
    else if (vs.length === 1) toast(`${vs[0].name} gaat ${what} halen.`);
    else toast(`${vs.length} dorpelingen gaan ${what} halen.`);
  },
  helpBuild({ b }: CommandArgs<'helpBuild'>): void {
    const site = myBuilding(b);
    if (!site || site.done) return;
    // Twee helpers erbij, maar niet wie hier al bouwt
    const busyHere = (v: Villager) => v.tgt?.k === 'site' && v.tgt.b === site;
    sendToBuild(nearestFree(site.x, site.y, 2, busyHere), site);
  },
  trainVillager(): void {
    G.trainQ++;
  },
  autoTrain({ on }: CommandArgs<'autoTrain'>): void {
    G.autoTrain = on;
  },
};
