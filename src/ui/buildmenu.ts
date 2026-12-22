import type { Cost } from '../types';
// Het bouwmenu (knoppenraster rechtsonder).
import { store } from '../core/store';
import { sfx } from '../audio/sound';
import { AGES } from '../data/ages';
import { SET } from '../core/settings';
import { B, BKEYS, CATS } from '../data/buildings';
import { RES } from '../data/resources';
import { MOST_PEOPLE } from '../data/population';
import { UNITS } from '../data/units';
import { mul } from '../game/bonus';
import { has } from '../game/economy';
import { popCap } from '../game/entities';
import { ruleAllowsBuilding } from '../game/mods';
import { buildCost, lackText } from '../game/placement';
import { G } from '../game/state';
import { sel } from '../core/sel';
import { mouse } from '../input/input';
import { clearSel } from '../input/selection';
import { iconFor } from '../render/icons';
import { VW, worldEl } from '../render/scene';
import { costHTML, esc, fmtDec, hy, theAge } from './format';
import { sigs } from '../core/redraw';
import { setHTML } from './header';
import { toast } from './hud';
import { give } from './send';
import { insHandler, selCmds, selCtx } from './inspector';
import { $ } from '../util/dom';
import { clamp } from '../util/math';
import { canMake } from '../data/succession';
import { wonderBlockedNote, wonderStatus, type WonderInfo } from '../game/wonders';
import { RIVAL } from '../data/rivals';
import { legendBlocked } from '../data/legends';
import { WONDER_CREW, rivalWonderTime, winBackText, wonderBuildTime } from '../data/wonders';
import { ico } from './glyphs';
import { CHARGE_NIGHTS } from '../data/finale';
import { SERVICES, isServiceKey } from '../data/services';

export const costText = (c: Cost): string =>
  Object.keys(c)
    .map(k => `${c[k]} ${RES[k].n.toLowerCase()}`)
    .join(', ');

// Bouwmenu
export function bShort(k: string): string {
  const d = B[k];
  // Elk wonder heeft een korte uitleg van zijn bonus (perk), zie data/buildings.ts
  if (d.wonder) return d.perk!;
  if (d.road) return 'Gebouwen aan de weg werken · sleep om aan te leggen';
  if (d.wall) return d.gate ? 'Eigen volk door, vijand niet' : `Muur · ${d.hp} leven · sleep een lijn`;
  // (is er al plek voor het hoogste aantal, dan helpt nog een woning niet)
  if (d.pop)
    return popCap() < MOST_PEOPLE ? `+${d.pop} inwoners` : `Je hebt al plek voor ${MOST_PEOPLE} inwoners`;
  // Versiering: sfeer voor huizen in de buurt, en soms hulp voor akkers
  if (d.cat === 'deco') return charmText(k);
  // Een molen heeft niets nodig: die maakt vanzelf iets
  if (d.conv && !Object.keys(d.conv.in).length)
    return 'Maakt vanzelf ' + Object.keys(d.conv.out).map(r => RES[r].n.toLowerCase());
  if (d.conv)
    return (
      Object.keys(d.conv.in)
        .map(r => RES[r].n.toLowerCase())
        .join(' + ') +
      ' → ' +
      Object.keys(d.conv.out)
        .map(r => RES[r].n.toLowerCase())
        .join('')
    );
  if (d.gen)
    return `+${d.gen.power} stroom${
      d.gen.in
        ? ' uit ' +
          Object.keys(d.gen.in)
            .map(r => RES[r].n.toLowerCase())
            .join('')
        : ''
    }`;
  if (d.def) return `Schade ${d.def.dmg} · bereik ${d.def.r}${d.def.air ? ' · ook drones' : ''}`;
  if (d.train)
    return (
      'Traint ' +
      Object.keys(UNITS)
        .filter(u => UNITS[u].src === d.train && canMake(u, Math.max(G.age, d.age), G.people))
        .map(u => UNITS[u].n.toLowerCase())
        .join(', ')
    );
  if (d.light) return `Licht in de nacht · straal ${d.light}`;
  if (d.drop) return 'Inleverpunt voor grondstoffen';
  if (d.work) return 'Voedsel · plek voor 3 boeren';
  if (d.market) return 'Handel tegen goud';
  if (d.once) return '+30% verzamelsnelheid';
  if (d.pump) return 'Pompt olie op een bron';
  // Of de sterrenpoort laat winnen, hangt af van de doelen die je bij een nieuwe wereld koos.
  // In een uitdaging telt alleen het doel van de uitdaging.
  if (d.win && G.scenario) return 'In deze uitdaging win je met het doel van de uitdaging';
  if (d.win)
    return G.opts.victories.includes('stargate')
      ? `Laadt ${CHARGE_NIGHTS} nachten op; blijft hij heel, dan win je`
      : 'Winnen hiermee staat uit in deze wereld';
  return '';
}
/**
 * "+3 sfeer binnen 3,5 tegels · akkers +20% · water voor huizen binnen 6 tegels": wat een gebouw voor de buurt
 * doet (leeg als niets). `withServe` = false laat de voorziening weg: het infopaneel toont die in een eigen regel.
 */
export function charmText(k: string, withServe = true): string {
  const d = B[k],
    parts: string[] = [];
  if (d.charm)
    parts.push(`${d.charm.v > 0 ? '+' : '−'}${Math.abs(d.charm.v)} sfeer binnen ${fmtDec(d.charm.r)} tegels`);
  if (d.aura) parts.push(`akkers +${Math.round(d.aura.farm * 100)}%`);
  // Een voorziening (zie data/services.ts); de veiligheid van een toren staat al als 'bereik' in bShort
  const serve =
    withServe && d.serve && isServiceKey(d.serve.k) ? SERVICES.find(s => s.k === d.serve!.k) : undefined;
  if (serve) parts.push(`${serve.n.toLowerCase()} voor huizen binnen ${fmtDec(d.serve!.r)} tegels`);
  return parts.join(' · ');
}
function bDesc(k: string): string {
  const d = B[k],
    // Fabrieken en wonderen vertellen ook wat ze met de sfeer doen (versiering zegt dat al in bShort)
    around = d.cat !== 'deco' && (d.charm || d.aura || d.serve) ? ` · ${charmText(k)}` : '';
  return (
    (d.desc ? d.desc + ' ' : '') +
    bShort(k) +
    around +
    (d.power ? ` · verbruikt ${d.power} stroom` : '') +
    // Een legendarisch monument is uniek (zie data/legends.ts)
    (d.legend ? ' · legendarisch: één per stad' : '')
  );
}
const CATKEY: Record<string, string> = { home: 'Z', eco: 'X', light: 'C', mil: 'B', deco: 'G', wonder: 'N' };
/** Het pictogram van elke bouwcategorie. Op een telefoon staat de naam alleen bij de gekozen categorie. */
const CAT_ICON: Record<string, string> = {
  home: '⌂',
  eco: '⚙',
  light: '🏮',
  mil: '⚔',
  deco: '⚘',
  wonder: '★',
};
function renderCats() {
  const hc = store.coachTile && B[store.coachTile].cat;
  setHTML(
    $('#cats'),
    'cats',
    'b' + store.tab + hc + (store.demoMode ? 'D' : ''),
    () =>
      Object.keys(CATS)
        .map(
          k =>
            `<button role="tab" aria-selected="${k === store.tab}" aria-label="${CATS[k]}" data-t="${k}" class="${k === store.tab ? 'on' : ''} ${k === hc ? 'hint' : ''}" title="${CATS[k]} (sneltoets ${CATKEY[k]})">${ico(CAT_ICON[k])}<span class="lbl">${CATS[k]}</span></button>`,
        )
        .join('') +
      // Afbreken: klik (of sleep over paden en muren) om weg te halen. Sneltoets Delete.
      `<button class="demo ${store.demoMode ? 'on' : ''}" aria-pressed="${store.demoMode}" aria-label="Afbreken" data-demo="1" title="Afbreken: klik op een gebouw, of sleep over paden en muren (Delete)">${ico('✕')}<span class="lbl">Afbreken</span></button>`,
  );
}
/** Sloopmodus aan of uit (de knop in de bouwbalk en de toets Delete). */
export function toggleDemolishMode() {
  store.demoMode = !store.demoMode;
  store.placing = null;
  store.cmdMode = null;
  sigs.cats = null;
  store.uiDirty = true;
}
export function setTab(k: string) {
  store.tab = k;
  sigs.cats = null;
  sigs.grid = null;
  renderCmd();
}
$('#cats').addEventListener('click', e => {
  const demo = (e.target as HTMLElement).closest<HTMLElement>('button[data-demo]');
  if (demo) {
    sfx('tick');
    toggleDemolishMode();
    return;
  }
  const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-t]');
  if (!b) return;
  sfx('tick');
  setTab(b.dataset.t!);
});
function renderBuilds() {
  // Wat in dit tabblad staat; zonder leger (spelregel) geen kazernes en andere trainingsgebouwen
  const inTab = (k: string) => !B[k].nobuild && B[k].cat === store.tab && ruleAllowsBuilding(k);
  const avail = BKEYS.filter(k => inTab(k) && canMake(k, G.age)),
    next = BKEYS.filter(k => inTab(k) && B[k].age === G.age + 1);
  // Wereldwonderen: hoe het ervoor staat (vrij, van jou, weg, of iemand bouwt eraan), zie game/wonders.ts
  const wonder: Record<string, WonderInfo> = {};
  for (const k of avail) if (B[k].wonder) wonder[k] = wonderStatus(k);
  // Legendarische monumenten die je al hebt (er kan er van elk maar één zijn, zie data/legends.ts)
  const legendBuilt = new Set(avail.filter(k => legendBlocked(k, G.bs)));
  const sig =
    'b' +
    store.tab +
    G.age +
    store.placing +
    store.coachTile +
    avail.map(k => (has(buildCost(k)) ? 1 : 0)).join('') +
    Object.values(wonder)
      .map(w => w.short + w.tone + w.rival)
      .join() +
    [...legendBuilt].join();
  setHTML(
    $('#cmdgrid'),
    'grid',
    sig,
    () =>
      avail
        .map(k => {
          const d = B[k];
          const w = wonder[k];
          // Een wonder dat al van iemand is, kun je niet meer neerzetten
          let owned = w && w.owner ? (w.owner === 'you' ? 'mine' : 'taken') : '';
          if (legendBuilt.has(k)) owned = 'mine';
          // Rechtsboven: hoe het ervoor staat, met het vaandel van de rivaal als het over hem gaat
          const flag = w && w.rival && RIVAL[w.rival] ? ico(RIVAL[w.rival].g) : '';
          let badge = w && w.short ? `<span class="wst ${w.tone}">${flag}${w.short}</span>` : '';
          // Een legendarisch monument krijgt een gouden ster, of een vinkje als het er al staat
          if (d.legend) badge = `<span class="wst ${owned ? 'good' : 'star'}">${owned ? '✓' : '★'}</span>`;
          // Bij wonderen geen "nieuw": daar staat rechtsboven al hoe het ervoor staat (en ze botsen anders)
          const isNew = d.age === G.age && G.age > 0 && !w && !d.legend;
          return `<button class="gb ${w ? 'wonder' : ''} ${d.legend ? 'legend' : ''} ${owned} ${store.placing === k ? 'active' : ''} ${has(buildCost(k)) || owned ? '' : 'poor'} ${store.coachTile === k && store.placing !== k ? 'hint' : ''}" data-b="${k}" aria-pressed="${store.placing === k}" aria-label="${d.n}${w ? ', ' + w.text : ''}${d.legend ? ', legendarisch' + (owned ? ', staat er al' : '') : ''}">${isNew ? '<span class="nw">nieuw</span>' : ''}${badge}<img src="${iconFor(k)}" alt=""><b>${hy(d.n)}</b></button>`;
        })
        .join('') +
      (next.length && G.age < AGES.length - 1
        ? next
            .map(
              k =>
                `<button class="gb locked" data-locked="${k}" aria-disabled="true" aria-label="${B[k].n}, vanaf ${theAge(B[k].age)}"><span class="lk">${AGES[B[k].age].r}</span><img src="${iconFor(k)}" alt=""><b>${hy(B[k].n)}</b></button>`,
            )
            .join('')
        : ''),
  );
}
export function renderCmd() {
  const before = sigs.grid;
  // Iets gekozen: dan staan hier de opdrachten, zonder de bouwtabjes. De naam van wat je koos staat al in
  // het selectiepaneel; hier alleen voor schermlezers.
  $('#cats').hidden = selCmds != null;
  $('#cmdgrid').setAttribute('aria-label', selCmds != null ? selCtx : 'Bouwen');
  if (selCmds != null) {
    // selCmds is hierboven al gecontroleerd: niet leeg
    setHTML($('#cmdgrid'), 'grid', 'c' + selCmds, () => selCmds!);
  } else {
    renderCats();
    renderBuilds();
  }
  // Nieuwe tegels: een tooltip van een oude tegel mag niet blijven hangen
  if (sigs.grid !== before && $('#hovertip').dataset.tile) hideTip();
}
function buildTileClick(c: HTMLElement) {
  sfx('tick');
  if (c.dataset.locked) {
    toast(`${B[c.dataset.locked].n} wordt beschikbaar in ${theAge(B[c.dataset.locked].age)}.`);
    return;
  }
  // Een tegel zonder data-locked heeft altijd data-b (zie renderBuilds)
  const k = c.dataset.b!;
  // Een wereldwonder dat al van iemand is (of waar je al aan bouwt): zeg waarom het niet kan
  const blocked = (B[k].wonder && wonderBlockedNote(k)) || legendBlocked(k, G.bs);
  if (blocked) {
    toast(blocked);
    return;
  }
  store.placing = store.placing === k ? null : k;
  store.expandMode = false;
  const keepV = [...sel.vs];
  clearSel();
  keepV.forEach(id => sel.vs.add(id));
  hideTip();
  if (store.placing && !has(buildCost(k))) {
    // Wie zelf zijn werk kiest, haalt nu eerst wat je mist (zie goesFirst in game/work.ts)
    give({ c: 'wish', type: k });
    const helps = G.vs.some(v => v.job === 'auto');
    toast(
      `Nog ${lackText(buildCost(k))} nodig. ${helps ? 'Je dorpelingen halen dat nu eerst.' : 'Je kunt alvast een plek zoeken.'}`,
    );
  }
  sigs.grid = null;
  store.uiDirty = true;
}
$('#cmdgrid').addEventListener('click', e => {
  const c = (e.target as HTMLElement).closest<HTMLElement>('.gb');
  if (c) {
    buildTileClick(c);
    return;
  }
  insHandler(e);
});
// Tooltip boven een tegel: de tip komt net boven de tegel, binnen het scherm. Staat "uitleg bij de muis"
// uit (instellingen), dan alleen als je er zelf om vraagt (lang drukken, zie hieronder).
function showTileTip(tile: HTMLElement, html: string, asked = false) {
  if (!SET.tips && !asked) return;
  const tip = $('#hovertip'),
    r = tile.getBoundingClientRect(),
    w = worldEl.getBoundingClientRect();
  tip.className = '';
  tip.dataset.tile = '1'; // zo laat hover.ts deze tip staan als de muis niet boven de wereld is
  tip.innerHTML = html;
  tip.hidden = false;
  tip.style.left =
    clamp(r.left - w.left + r.width / 2 - tip.offsetWidth / 2, 8, VW - tip.offsetWidth - 8) + 'px';
  tip.style.top = Math.max(8, r.top - w.top - tip.offsetHeight - 10) + 'px';
}
/** De uitleg bij een tegel (onder de muis of onder je vinger), of null als het geen tegel is. */
function tileTip(target: HTMLElement): { tile: HTMLElement; html: string } | null {
  // Opdrachttegels (trainen, verbeteren, ...): naam, uitleg en de volledige kosten
  const cmd = target.closest<HTMLElement>('.cb');
  if (cmd) {
    // Elke opdrachttegel heeft een aria-label (zie CB in ui/inspector.ts)
    const name = cmd.getAttribute('aria-label')!,
      cost = cmd.querySelector('.cost');
    const why = cmd.dataset.tip && cmd.dataset.tip !== name ? `<span>${esc(cmd.dataset.tip)}</span>` : '';
    const full = cost ? cost.outerHTML.replace(' tight', '') : '';
    return { tile: cmd, html: `<b>${esc(name)}</b>${why}${full}` };
  }
  const c = target.closest<HTMLElement>('.gb');
  if (!c) return null;
  const k = c.dataset.b || c.dataset.locked!,
    d = B[k],
    idx = [...document.querySelectorAll('#cmdgrid .gb[data-b]')].indexOf(c);
  const when = `<span>Beschikbaar in ${theAge(d.age)}.</span>`;
  const cost = buildCost(k);
  const lack = has(cost) ? '' : `<span class="lack">Nog ${lackText(cost)} nodig.</span>`;
  // Een sneltoets heb je alleen met een toetsenbord
  const key =
    !mouse.touch && idx >= 0 && idx < 9 ? `<span class="key">Sneltoets <kbd>${idx + 1}</kbd></span>` : '';
  if (d.wonder) return { tile: c, html: wonderTip(k, d.age > G.age ? when : costHTML(cost) + lack, key) };
  return {
    tile: c,
    html: `<b>${d.n}</b><span>${esc(bDesc(k))}</span>${d.age > G.age ? when : costHTML(cost) + lack}${key}`,
  };
}
$('#cmdgrid').addEventListener('pointerover', e => {
  if (mouse.touch) return;
  const tip = tileTip(e.target as HTMLElement);
  if (tip) showTileTip(tip.tile, tip.html);
});
$('#cmdgrid').addEventListener('pointerout', e => {
  const to = e.relatedTarget as HTMLElement | null;
  if (!to || !to.closest || !to.closest('.gb,.cb')) hideTip();
});
// Op een aanraakscherm kun je niet zweven: lang op een tegel drukken toont daar de uitleg. Loslaten telt
// dan niet als een tik (je wilde alleen kijken), en bij de volgende aanraking is de uitleg weer weg.
const LONG_PRESS_MS = 450;
let pressTimer = 0,
  pressShown = false;
$('#cmdgrid').addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return;
  const target = e.target as HTMLElement;
  pressShown = false;
  clearTimeout(pressTimer);
  pressTimer = window.setTimeout(() => {
    const tip = tileTip(target);
    if (!tip) return;
    pressShown = true;
    showTileTip(tip.tile, tip.html, true);
  }, LONG_PRESS_MS);
});
for (const type of ['pointerup', 'pointercancel', 'pointerleave'])
  $('#cmdgrid').addEventListener(type, () => clearTimeout(pressTimer));
// (in de opvangfase, dus vóór de klik die bouwt of traint)
$('#cmdgrid').addEventListener(
  'click',
  e => {
    if (!pressShown) return;
    pressShown = false;
    e.stopPropagation();
  },
  true,
);
// Geen menu van de browser (zoals "afbeelding bewaren") bij lang drukken op een tegel
$('#cmdgrid').addEventListener('contextmenu', e => {
  if ((e.target as HTMLElement).closest('.gb,.cb')) e.preventDefault();
});
addEventListener(
  'pointerdown',
  e => {
    if (e.pointerType !== 'mouse' && $('#hovertip').dataset.tile) hideTip();
  },
  true,
);
// Tooltip bij een wereldwonder: wat het is, de bonus, de bouwtijd, hoe het ervoor staat en de kosten
function wonderTip(k: string, costPart: string, key: string) {
  const d = B[k],
    w = wonderStatus(k);
  const status = `<span class="wtip ${w.tone}">${ico('★')}${esc(w.text)}</span>`;
  // Van een rivaal: zeg erbij dat je het nog terug kunt krijgen
  const winBack = w.owner && w.owner !== 'you' ? `<span>${esc(winBackText(k, w.owner))}</span>` : '';
  // Bouwtijd in seconden, met je bouwbonussen erbij
  const secs = (builders: number) => Math.round(wonderBuildTime(k, builders) / mul('build.speed'));
  const time = `<span class="wtime">Bouwtijd: ${secs(WONDER_CREW)} s met ${WONDER_CREW} bouwers, ${secs(8)} s met 8. Een rivaal doet er ${rivalWonderTime(k)} s over.</span>`;
  const rest = w.owner ? '' : time + costPart + key;
  // Elk wonder heeft een beschrijving en een bonus (zie data/buildings.ts)
  return `<b>${d.n}</b><span>${esc(d.desc!)}</span><span class="wperk">Bonus: ${esc(d.perk!)}.</span>${status}${winBack}${rest}`;
}
function hideTip() {
  delete $('#hovertip').dataset.tile;
  $('#hovertip').hidden = true;
}
