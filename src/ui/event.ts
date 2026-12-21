// Kaartjes voor gebeurtenissen (met keuzes), de tijdelijke bonussen daarvan en handelsaanbiedingen.
import type { Buff, Followup, GameEvent } from '../types';
import {
  CHOICE_TIME,
  EVENT,
  allowedChoices,
  amountsFor,
  buffEffect,
  buffMood,
  choiceProblem,
  defaultChoice,
  hasDownside,
  type EventDef,
} from '../data/events';
import { RES } from '../data/resources';
import { has } from '../game/economy';
import { dayLength, eventRules, haveNow } from '../game/events';
import { G } from '../game/state';
import { costHTML, esc, fmt, gem } from './format';
import { sigs } from '../core/redraw';
import { setHTML } from './header';
import { toast } from './hud';
import { closeSidePanels } from './panel';
import { $, isCompact } from '../util/dom';
import { ico } from './glyphs';
import { rivalOfferHTML } from './diplomacy';
import { give } from './send';

/**
 * Op een telefoon past er maar één ding tegelijk in beeld. Komt er een nieuw kaartje dat om een antwoord
 * vraagt (een gebeurtenis of een aanbod), dan gaat een open paneel of het doel dicht, zodat je het ziet.
 */
function makeRoomOnPhone() {
  if (isCompact()) closeSidePanels();
}

/** Het gebeurteniskaartje en het rijtje tijdelijke bonussen eronder. */
export function renderEvent() {
  renderEventCard();
  renderBuffs();
}

function renderEventCard() {
  const ev = G.event,
    el = $('#event');
  const def = ev && EVENT[ev.k];
  // Voor de opmaak: staat er een gebeurtenis open? (Op een liggende telefoon maakt de rest dan plaats.)
  document.body.classList.toggle('evopen', !!def);
  if (!def) {
    el.hidden = true;
    sigs.ev = null;
    return;
  }
  if (el.hidden) makeRoomOnPhone();
  el.hidden = false;
  const options = allowedChoices(def, eventRules());
  const problems = options.map(i => choiceProblem(def.choices[i], G.age, haveNow()));
  const left = Math.max(0, Math.ceil(ev.until - G.t));
  const sig = [ev.k, ev.until, G.age, options, problems, Math.floor(left / 3)].join('|');
  setHTML(el, 'ev', sig, () => {
    const choices = options.map((i, n) => choiceHTML(def, i, problems[n], i === defaultChoice(def), left));
    const timeBar = `<div class="bar acc"><i style="width:${(left / CHOICE_TIME) * 100}%"></i></div>`;
    return [cardHeader(def, ev), `<div class="ch">${choices.join('')}</div>`, timeBar].join('');
  });
}

// Bovenaan het kaartje: pictogram, "Gebeurtenis" of "Vervolg op: ...", de naam en het verhaal
function cardHeader(def: EventDef, ev: GameEvent) {
  const from = EVENT[ev.from];
  const kicker = from ? `Vervolg op: ${from.n}` : 'Gebeurtenis';
  return [
    '<div class="eh">',
    `<div class="ic">${ico(def.g)}</div>`,
    '<div>',
    `<span class="ek">${esc(kicker)}</span>`,
    `<b>${esc(def.n)}</b>`,
    `<p>${esc(ev.text)}</p>`,
    '</div>',
    '</div>',
  ].join('');
}

// Eén keuze: naam en kosten bovenaan, daaronder wat je krijgt of kwijtraakt en wat er gebeurt.
function choiceHTML(def: EventDef, i: number, problem: string, isDefault: boolean, left: number) {
  const choice = def.choices[i];
  const cost = amountsFor(choice.cost, G.age);
  const gain = amountsFor(choice.gain, G.age) || {};
  const lose = amountsFor(choice.lose, G.age) || {};
  const changes = [
    ...Object.entries(gain).map(([r, n]) => changeChip(r, `+${fmt(n)}`, 'up')),
    ...Object.entries(lose).map(([r, n]) => changeChip(r, `−${fmt(n)}`, 'down')),
  ].join('');
  // "gratis" alleen als de keuze niets kost en ook geen nadeel heeft
  let price = '';
  if (cost) price = costHTML(cost);
  else if (!hasDownside(choice)) price = '<span class="free">gratis</span>';
  const why = problem ? `<span class="why">${esc(problem)}</span>` : '';
  const auto = isDefault ? `<span class="auto">Gebeurt vanzelf over ${left} s</span>` : '';
  return [
    `<button class="evc${isDefault ? ' def' : ''}" data-ev="${i}" ${problem ? 'disabled' : ''}>`,
    `<span class="el"><b>${esc(choice.l)}</b>${price}</span>`,
    `<span class="ed">${changes}${esc(choice.d)}</span>`,
    why,
    auto,
    '</button>',
  ].join('');
}

// Een fiche met wat je krijgt (groen, 'up') of kwijtraakt (rood, 'down')
function changeChip(r: string, amount: string, direction: string) {
  return `<span class="dlt ${direction}" title="${RES[r].n}">${gem(r)}${amount}</span>`;
}

$('#event').addEventListener('click', e => {
  const t = (e.target as HTMLElement).closest('button');
  if (!t || t.disabled) return;
  // Elke knop op het kaartje is een keuze met data-ev
  give({ c: 'event', choice: +t.dataset.ev! });
});

// Hoe lang een tijdelijke bonus nog duurt, in dagen of (op de laatste dag) in uren
function timeLeft(until: number) {
  const days = (until - G.t) / dayLength();
  if (days >= 1.5) return `nog ${Math.round(days)} dagen`;
  if (days >= 1) return 'nog 1 dag';
  return `nog ${Math.max(1, Math.ceil(days * 24))} uur`;
}

// Hetzelfde heel kort, voor op het plaatje: "2d" (dagen) of "5u" (uur)
function timeShort(until: number) {
  const days = (until - G.t) / dayLength();
  if (days >= 1) return `${Math.round(days)}d`;
  return `${Math.max(1, Math.ceil(days * 24))}u`;
}

// Wanneer een vervolg komt: vandaag, morgen of op dag zoveel
function whenComing(day: number) {
  if (day <= G.day) return 'vandaag';
  return day === G.day + 1 ? 'morgen' : `dag ${day}`;
}

/**
 * Tijdelijke bonussen (en vervolgen die nog komen) als kleine ronde plaatjes bovenin: het pictogram met
 * een gekleurde rand (groen = goed, rood = slecht) en hoe lang nog. Muis erop of tik erop voor de uitleg.
 */
function renderBuffs() {
  const el = $('#buffs');
  const buffs = G.buffs || [],
    coming = G.followups || [];
  if (!buffs.length && !coming.length) {
    el.hidden = true;
    sigs.buffs = null;
    return;
  }
  el.hidden = false;
  const times = buffs.map(b => timeLeft(b.until));
  const sig = [buffs.map((b, n) => b.k + times[n]), coming.map(f => f.k + f.day), G.day].join('|');
  setHTML(el, 'buffs', sig, () => {
    const active = buffs.map((b, n) => buffBadge(b, n, times[n]));
    const soon = coming.map((f, n) => followBadge(f, n));
    return active.concat(soon).join('');
  });
}

// Wat een bonus doet, als korte zin: "dorpelingen dragen 3 meer per keer"
const buffText = (b: Buff): string => buffEffect(b.d) || b.d;

// Een lopende bonus: het pictogram en hoe lang nog. Wat hij doet staat in de uitleg (muis of tik).
function buffBadge(b: Buff, n: number, left: string) {
  const label = `${b.n}: ${buffText(b)} (${left})`;
  return [
    `<button type="button" class="buff ${buffMood(b.bonus)}" data-buff="${n}" aria-label="${esc(label)}" title="${esc(label)}">`,
    ico(b.g),
    `<i>${timeShort(b.until)}</i>`,
    '</button>',
  ].join('');
}

// Een vervolg dat nog komt: een zandloper. De uitleg noemt alleen de eerdere gebeurtenis, zodat de
// verrassing blijft.
function followBadge(f: Followup, n: number) {
  const from = EVENT[f.from];
  const label = `Vervolg op ${from ? from.n : 'een gebeurtenis'}: ${whenComing(f.day)}`;
  return [
    `<button type="button" class="buff soon" data-follow="${n}" aria-label="${esc(label)}" title="${esc(label)}">`,
    ico('⌛'),
    '</button>',
  ].join('');
}

// Tikken op een plaatje laat de uitleg zien (ook op een telefoon, waar zweven niet kan). Wat de bonus doet
// staat vooraan: van een lange melding blijft in beeld alleen de eerste zin over (zie toasttext.ts).
$('#buffs').addEventListener('click', e => {
  const pill = (e.target as HTMLElement).closest('button');
  if (!pill) return;
  // Het nummer in de lijst (als tekst op de knop); zonder nummer vind je niets
  const b = G.buffs[Number(pill.dataset.buff)],
    f = G.followups[Number(pill.dataset.follow)];
  if (b) {
    const effect = buffText(b);
    const first = effect.charAt(0).toUpperCase() + effect.slice(1);
    toast(`${first}, ${timeLeft(b.until)}. ${b.n}, je koos: ${b.l || b.n}.`);
  } else if (f) {
    const from = EVENT[f.from];
    toast(`Er komt nog een vervolg op ${from ? from.n : 'een gebeurtenis'} (${whenComing(f.day)}).`);
  }
});

export function renderOffer() {
  const o = G.offer,
    el = $('#offer');
  document.body.classList.toggle('offeropen', !!o); // voor de opmaak, net als 'evopen' hierboven
  if (!o) {
    el.hidden = true;
    sigs.offer = null;
    return;
  }
  if (el.hidden) makeRoomOnPhone();
  el.hidden = false;
  // (bij give hoort altijd een price: bij de handelaar en bij een rivaal, zie makeRivalOffer)
  const canPay = !o.give || has({ [o.give]: o.price! });
  const sig = 'o' + o.until + canPay + Math.floor((o.until - G.t) / 5) + (o.from || '');
  // Een bericht van een rivaal heeft een eigen kaartje (zie ui/diplomacy.ts)
  if (o.from) {
    setHTML(el, 'offer', sig, () => rivalOfferHTML(o));
    return;
  }
  setHTML(el, 'offer', sig, () => {
    // Zonder afzender is het de reizende handelaar: die heeft altijd want, amt, give en price
    const deal = `${gem(o.want!)} ${o.amt} ${RES[o.want!].n} voor ${gem(o.give!)} ${o.price} ${RES[o.give!].n}`;
    const timeBar = `<div class="bar acc"><i style="width:${((o.until - G.t) / 70) * 100}%"></i></div>`;
    return [
      `<div class="ic">${ico('⚖')}</div>`,
      `<div class="t"><b>Reizende handelaar</b>${deal}${timeBar}</div>`,
      `<button class="primary" data-o="ok" ${canPay ? '' : 'disabled'}>Ruil</button>`,
      `<button class="quiet" data-o="no" aria-label="Afslaan">${ico('✕')}</button>`,
    ].join('');
  });
}
$('#offer').addEventListener('click', e => {
  const t = (e.target as HTMLElement).closest('button');
  if (!t || t.disabled || !G.offer) return;
  // De handelaar of een rivaal: ja of nee
  give({ c: 'offer', yes: t.dataset.o === 'ok' });
});
