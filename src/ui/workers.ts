// Het paneel van de gekozen dorpelingen: wat ze doen, hun vaste taak, en welke klussen jij ze nog gaf.
import type { Errand, Villager } from '../types';
import { B } from '../data/buildings';
import { GATHER, RES } from '../data/resources';
import { avail } from '../game/caches';
import { campInTheWay } from '../game/sources';
import { hasNoWork } from '../game/villagers';
import { G, bById } from '../game/state';
import { portrait } from '../render/icons';
import { esc, gem } from './format';
import { ico } from './glyphs';
import { setHTML } from './header';
import type { InspectorParts } from './inspector';

/** Wat hij nu doet, in gewone woorden. */
function doingText(v: Villager): string {
  if (v.hidden) {
    if (v.state === 'sleep') return 'Slaapt binnen';
    return v.post ? 'Schiet mee vanuit de toren' : 'Schuilt binnen';
  }
  if (v.state === 'gather') return 'Verzamelt ' + RES[v.res!].n.toLowerCase();
  if (v.state === 'build') return v.tgt?.k === 'fix' ? 'Repareert' : 'Bouwt';
  if (v.state === 'hold') return 'Wacht hier';
  if (hasNoWork(v)) return 'Heeft geen werk';
  if (v.state === 'walk') return walkingText(v);
  return v.on === 'evening' ? 'Heeft even vrij' : 'Denkt even na';
}
function walkingText(v: Villager): string {
  if (v.on === 'drop') return 'Brengt spullen weg';
  if (v.on === 'sleep') return 'Gaat naar huis';
  if (v.on === 'shelter') return v.errand?.do === 'enter' ? 'Gaat de toren in' : 'Vlucht naar binnen';
  if (v.on === 'evening') return 'Gaat naar de anderen';
  if (v.on === 'gather') return `Gaat ${RES[v.res!].n.toLowerCase()} halen`;
  if (v.on === 'build') return v.tgt?.k === 'fix' ? 'Gaat repareren' : 'Gaat bouwen';
  return 'Onderweg';
}

/** Een klus in een paar woorden, zoals "hut bouwen". */
function errandText(e: Errand): string {
  const b = bById.get(e.id!),
    name = b ? B[b.type].n.toLowerCase() : 'gebouw';
  switch (e.do) {
    case 'build':
      return name + ' bouwen';
    case 'fix':
      return name + ' repareren';
    case 'gather':
      return RES[e.res!].n.toLowerCase() + ' halen';
    case 'farm':
      return 'op de akker werken';
    case 'drop':
      return 'spullen wegbrengen';
    case 'enter':
      return 'naar binnen';
    case 'walk':
      return 'lopen';
  }
}
/** Zoveel klussen noemen we bij naam; de rest tellen we alleen. */
const NAMED = 3;

/** De klussen die nog komen (met Shift gegeven), en een knop om ze te vergeten. */
function errandsHTML(vs: Villager[]): string {
  const busy = vs.filter(v => v.todo?.length);
  if (!busy.length) return '';
  const plan = busy[0].todo!.map(errandText),
    rest = plan.length - NAMED,
    text =
      vs.length === 1
        ? `Daarna: ${plan.slice(0, NAMED).join(', ')}${rest > 0 ? ` en nog ${rest}` : ''}`
        : `${busy.length} van ${vs.length} hebben nog klussen in de rij`;
  return `<div class="formline plans">${text} <button class="chip" data-forget title="Vergeet de klussen en ga verder met je gewone werk">${ico('×')}Vergeet</button></div>`;
}

/* ---------- Het paneel ---------- */

/** Een knop om van deze taak zijn vaste werk te maken. */
function jobChip(job: string, chosen: boolean): string {
  const plain = job === 'auto' || job === 'build',
    name = job === 'auto' ? 'Vanzelf' : job === 'build' ? 'Bouwen' : RES[job].n,
    missing = !plain && !avail[job];
  let tip = 'Vaste taak: ' + name.toLowerCase();
  if (missing) tip = campInTheWay(job) ? 'Een kamp jaagt iedereen daar weg' : 'Niet in je gebied';
  else if (job === 'auto') tip = 'Werkt op wat het hardst nodig is';
  return `<button class="chip ${chosen ? 'on' : ''}" data-job="${job}" ${missing ? 'disabled' : ''} title="${tip}">${plain ? '' : gem(job)}${name}</button>`;
}
/** De regel onder zijn naam: wat hij doet en wat hij draagt. */
function statusText(vs: Villager[]): string {
  if (vs.length > 1) return 'Groep geselecteerd';
  const [{ carry }] = vs,
    load = carry.amt ? ` · draagt ${carry.amt} ${RES[carry.res!].n.toLowerCase()}` : '';
  return doingText(vs[0]) + load;
}
/** Het paneel van de gekozen dorpelingen. */
export function renderWorkers(p: HTMLElement, vs: Villager[], { head, hpl, im }: InspectorParts): void {
  const one = vs.length === 1 ? vs[0] : null,
    jobs = ['auto', 'build', ...GATHER.filter(r => RES[r].age <= G.age)],
    sameJob = vs.every(v => v.job === vs[0].job),
    picture = im(portrait('v', one ? one.job : 'auto')),
    title = one ? esc(one.name) : vs.length + ' dorpelingen',
    life = one && one.hp < one.mhp ? hpl(one.hp / one.mhp, `${Math.ceil(one.hp)}/${one.mhp}`) : '',
    chips = jobs.map(job => jobChip(job, sameJob && job === vs[0].job)).join(''),
    html = `${head(picture, title, '')}${life}<div class="chips">${chips}</div>${errandsHTML(vs)}`;
  setHTML(p, 'ins', 'v' + html, () => html);
  // Wat hij doet en draagt verandert steeds: alleen die regel bijwerken. Zo blijven de knoppen staan als je klikt.
  const line = p.querySelector('.sels'),
    text = statusText(vs);
  if (line && line.textContent !== text) line.textContent = text;
}
