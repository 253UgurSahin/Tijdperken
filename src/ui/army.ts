// Legerbesturing in beeld: de groepenbalk boven de onderbalk, rangstreepjes en een tip voor nieuwe spelers.
import type { Formation, Unit } from '../types';
import { store } from '../core/store';
import { markTip, tipSeen } from '../core/tips';
import { sfx } from '../audio/sound';
import {
  BACK_BONUS,
  FORMATIONS,
  FORMATION_KEYS,
  GROUP_KEYS,
  HILL_BONUS,
  ROLE_ORDER,
  type GroupKey,
  type Role,
  closeTogether,
  formationSlots,
  killsToNextRank,
  rankName,
  roleWord,
  unitRole,
} from '../data/army';
import { UNITS, beatenBy } from '../data/units';
import { onHill } from '../game/aim';
import { groupMembers, unitRank } from '../game/army';
import { formOf } from '../game/formation';
import { G } from '../game/state';
import { sel } from '../core/sel';
import { clearSel } from '../input/selection';
import { centerOn } from '../render/camera';
import { portrait } from '../render/icons';
import { TOUCH, esc } from './format';
import { toast } from './hud';
import { $ } from '../util/dom';
import { give } from './send';

/* ---------- Groepen kiezen en maken (ook voor de sneltoetsen F1 tot F5, zie input/input.ts) ---------- */

// Is precies deze groep nu geselecteerd?
function isSelected(g: string): boolean {
  const { us, vs } = groupMembers(g);
  const all = us.length + vs.length;
  return (
    all > 0 &&
    all === sel.us.size + sel.vs.size &&
    us.every(u => sel.us.has(u.id)) &&
    vs.every(v => sel.vs.has(v.id))
  );
}

/** Ga met de camera naar het midden van groep g. */
export function centerOnGroup(g: string): void {
  const { us, vs } = groupMembers(g),
    all = [...us, ...vs];
  if (!all.length) return;
  centerOn(
    all.reduce((sum, e) => sum + e.x, 0) / all.length,
    all.reduce((sum, e) => sum + e.y, 0) / all.length,
  );
}

/**
 * Kies groep g. Is hij al gekozen, dan gaat de camera erheen (dus twee keer klikken = ernaartoe).
 * Met `add` (Shift) komt de groep bij wat je al had.
 */
export function selectGroup(g: string, add = false): void {
  const { us, vs } = groupMembers(g);
  if (!us.length && !vs.length) {
    toast(
      TOUCH
        ? `Groep ${g} is leeg. Selecteer eenheden en tik op +.`
        : `Groep ${g} is leeg. Selecteer eenheden en klik op + (of Ctrl+Shift+F${g}).`,
    );
    return;
  }
  if (!add && isSelected(g)) {
    centerOnGroup(g);
    return;
  }
  if (!add) clearSel();
  us.forEach(u => sel.us.add(u.id));
  vs.forEach(v => sel.vs.add(v.id));
  sfx('select');
  store.uiDirty = true;
}

/**
 * Maak van wat je nu geselecteerd hebt groep g (een oude groep g wordt vervangen).
 * Zonder selectie gebeurt er niets: zo gooi je een groep nooit per ongeluk weg.
 */
export function assignGroup(g: string): void {
  const ids = [...sel.us, ...sel.vs];
  const replaced = !!(G.groups[g] && G.groups[g].length);
  if (!ids.length) {
    toast(
      replaced
        ? `Selecteer eerst eenheden om groep ${g} te vervangen.`
        : `Selecteer eerst eenheden. Daarna maak je er groep ${g} van.`,
    );
    return;
  }
  give({ c: 'group', g: g as GroupKey, ids });
  markTip('groups'); // de speler weet nu hoe het werkt: de tip hoeft niet meer
  closeTip();
  const n = ids.length,
    how = TOUCH ? 'Tik erop' : `Klik erop of druk F${g}`;
  toast(
    `Groep ${g} ${replaced ? 'vervangen' : 'gemaakt'}: ${n} ${n === 1 ? 'eenheid' : 'eenheden'}. ${how} om ze te kiezen.`,
  );
  sfx('select');
  store.uiDirty = true;
}

/* ---------- De groepenbalk ---------- */

const bar = document.createElement('nav');
bar.id = 'groups';
bar.setAttribute('aria-label', 'Groepen');
bar.hidden = true;
// Vijf vaste knoppen: ze blijven bestaan (alleen de inhoud verandert), zodat een klik nooit verloren gaat
const tiles = GROUP_KEYS.map(g => {
  const b = document.createElement('button');
  b.className = 'grp';
  b.dataset.g = g;
  b.hidden = true;
  bar.appendChild(b);
  return b;
});
$('#sidebtns').after(bar);

/** Wat de groepenbalk over één groep laat zien (zie groupInfo). */
interface GroupInfo {
  g: string;
  /** Hoeveel er van elk soort zijn: 'u' + soort soldaat, of 'v' voor dorpelingen. */
  kinds: Record<string, number>;
  count: number;
  /** Het soort dat het meest voorkomt (voor het plaatje), of leeg. */
  main: string;
  /** Hoe gezond de groep is, in procent (in stapjes van 5). */
  health: number;
  /** Is precies deze groep gekozen, en vecht er iemand? */
  on: boolean;
  fight: boolean;
}

// Wat er in groep g zit: hoeveel, welk soort het meest (voor het plaatje), hoe gezond, en of ze vechten
function groupInfo(g: string): GroupInfo {
  const { us, vs } = groupMembers(g),
    all = [...us, ...vs];
  const kinds: Record<string, number> = {};
  for (const u of us) kinds['u' + u.k] = (kinds['u' + u.k] || 0) + 1;
  if (vs.length) kinds.v = vs.length;
  const main = Object.keys(kinds).sort((a, b) => kinds[b] - kinds[a])[0] || '';
  const hp = all.reduce((sum, e) => sum + e.hp, 0),
    mhp = all.reduce((sum, e) => sum + e.mhp, 0);
  return {
    g,
    kinds,
    count: all.length,
    main,
    health: mhp ? Math.round((hp / mhp) * 20) * 5 : 0, // in stapjes van 5%
    on: isSelected(g),
    fight: us.some(u => u.tgt),
  };
}

// "4 × speerdrager, 2 × slingeraar"
function groupWords(info: GroupInfo): string {
  return Object.entries(info.kinds)
    .map(([k, n]) => `${n} × ${k === 'v' ? 'dorpeling' : UNITS[k.slice(1)].n.toLowerCase()}`)
    .join(', ');
}

function fillTile(b: HTMLButtonElement, info: GroupInfo, canAdd: boolean): void {
  const g = info.g;
  if (!info.count) {
    // Lege plek: alleen de eerste, en alleen als je iets geselecteerd hebt, om er een groep van te maken
    b.hidden = !canAdd;
    b.className = 'grp add';
    b.title = `Maak groep ${g} van je selectie${TOUCH ? '' : ` (Ctrl+Shift+F${g})`}`;
    b.setAttribute('aria-label', `Maak groep ${g} van je selectie`);
    const inner = `<span class="gn">${g}</span><span class="plus">+</span>`;
    if (b.dataset.sig !== inner) {
      b.dataset.sig = inner;
      b.innerHTML = inner;
    }
    return;
  }
  b.hidden = false;
  b.className = `grp${info.on ? ' on' : ''}${info.fight ? ' fight' : ''}`;
  const how = TOUCH
    ? 'Tik: kiezen · nog eens: ernaartoe · vasthouden: vervangen door je selectie'
    : `Klik of F${g}: kiezen · nog eens: ernaartoe · rechtsklik of Ctrl-klik: vervangen door je selectie`;
  const fighting = info.fight ? ' · in gevecht' : '';
  b.title = `Groep ${g}: ${groupWords(info)}${fighting}. ${how}`;
  const units = `${info.count} ${info.count === 1 ? 'eenheid' : 'eenheden'}`;
  b.setAttribute('aria-label', `Groep ${g}: ${units}${fighting}`);
  const img = info.main === 'v' ? portrait('v', 'auto') : portrait('u', info.main.slice(1));
  const tone = info.health < 35 ? 'bad' : info.health < 65 ? 'warn' : '';
  const inner =
    `<span class="gn">${g}</span><img src="${img}" alt=""><b>${info.count}</b>` +
    `<i class="ghp ${tone}"><i style="width:${info.health}%"></i></i>`;
  if (b.dataset.sig !== inner) {
    b.dataset.sig = inner;
    b.innerHTML = inner;
  }
}

/** De groepenbalk bijwerken (elke paar tellen, zie main.ts). */
export function renderGroups(): void {
  const picked = sel.us.size + sel.vs.size > 0,
    infos = GROUP_KEYS.map(groupInfo);
  // Zichtbaar als er een groep is, of als je iemand hebt gekozen (dan kun je er een groep van maken)
  const show = infos.some(info => info.count) || picked;
  bar.hidden = !show;
  document.body.classList.toggle('hasgroups', show);
  // Eén knop + is genoeg (de eerste lege groep), niet een hele rij lege plekken
  const firstEmpty = infos.find(info => !info.count);
  if (show) infos.forEach((info, k) => fillTile(tiles[k], info, picked && info === firstEmpty));
  renderTip(show && sel.us.size >= 2);
}

// Lang vasthouden op een telefoon (een rechtsklik bestaat daar niet)
let holdTimer = 0,
  held = false,
  lastPointer = 'mouse';
// Elke groepsknop (.grp) heeft het nummer van zijn groep in data-g (zie tiles hierboven)
bar.addEventListener('pointerdown', e => {
  lastPointer = e.pointerType;
  const t = (e.target as HTMLElement).closest<HTMLElement>('.grp');
  held = false;
  clearTimeout(holdTimer);
  if (!t || e.pointerType === 'mouse' || t.classList.contains('add')) return;
  holdTimer = window.setTimeout(() => {
    held = true;
    assignGroup(t.dataset.g!);
  }, 550);
});
for (const type of ['pointerup', 'pointercancel', 'pointerleave'])
  bar.addEventListener(type, () => clearTimeout(holdTimer));
bar.addEventListener('contextmenu', e => {
  e.preventDefault();
  const t = (e.target as HTMLElement).closest<HTMLElement>('.grp');
  if (t && lastPointer === 'mouse' && !t.classList.contains('add')) assignGroup(t.dataset.g!);
});
bar.addEventListener('click', e => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('.grp');
  if (!t) return;
  // Na lang vasthouden komt er nog een klik achteraan: die negeren we
  if (held) {
    held = false;
    return;
  }
  const g = t.dataset.g!;
  if (t.classList.contains('add') || e.ctrlKey || e.metaKey) assignGroup(g);
  else selectGroup(g, e.shiftKey);
});

/* ---------- Eenmalige tip: de eerste keer dat je twee of meer soldaten kiest ---------- */

const tip = document.createElement('div');
tip.id = 'armytip';
tip.className = 'hud';
tip.hidden = true;
tip.setAttribute('role', 'note');
bar.after(tip);
let tipOpen = false;

function renderTip(want: boolean): void {
  if (want && !tipOpen && !tipSeen('groups')) {
    tipOpen = true;
    markTip('groups'); // één keer is genoeg; de uitleg staat ook onder Uitleg in het menu
    const make = TOUCH ? 'Tik op <b>+</b>' : 'Klik op <b>+</b> (of Ctrl+Shift+F1)';
    const pick = TOUCH ? 'met één tik' : 'met één klik of F1';
    tip.innerHTML =
      `<b class="tt">Tip: maak er een groep van</b>` +
      `<p>${make} hieronder. Daarna kies je ze ${pick}.</p>` +
      `<p>Laat je ze lopen, dan gaan ze in formatie: voorhoede voor, schutters erachter, geschut achteraan.</p>` +
      `<button class="quiet" data-tip-close>Begrepen</button>`;
  }
  if (!want) tipOpen = false;
  tip.hidden = !tipOpen;
}
function closeTip(): void {
  tipOpen = false;
  tip.hidden = true;
}
tip.addEventListener('click', e => {
  if ((e.target as HTMLElement).closest('[data-tip-close]')) closeTip();
});

/* ---------- Rangen en formatie in het selectiepaneel en de tooltip ---------- */

/** Gouden streepjes voor een rang (1 tot 3), als klein plaatje. Rang 0: niets. */
export function chevronsHTML(rank: number): string {
  if (!rank) return '';
  let lines = '';
  for (let i = 0; i < rank; i++) lines += `<path d="M3 ${17 - i * 5}l6-4 6 4"/>`;
  return `<svg class="chev" viewBox="0 0 18 20" aria-hidden="true">${lines}</svg>`;
}

/** Eén regel over de rang van een soldaat: hoe ver hij is en wat het oplevert. */
export function rankLineHTML(u: Unit): string {
  const rank = unitRank(u),
    kills = u.kills || 0,
    next = killsToNextRank(kills);
  const won = `${kills} ${kills === 1 ? 'overwinning' : 'overwinningen'}`;
  const toGo = next == null ? 'hoogste rang' : `nog ${next} tot ${rankName(rank + 1).toLowerCase()}`;
  const gain = rank ? ` · +${rank * 10}% schade en leven` : '';
  return `<div class="rankline">${chevronsHTML(rank) || '<i class="dot"></i>'}<b>${rankName(rank)}</b><span>${won} · ${toGo}${gain}</span></div>`;
}

/** Korte tekst voor de tooltip, zoals "Veteraan · 4 overwinningen", of leeg voor een rekruut zonder. */
export function rankTip(u: Unit): string {
  const rank = unitRank(u),
    kills = u.kills || 0;
  if (!rank && !kills) return '';
  return `${rankName(rank)} · ${kills} ${kills === 1 ? 'overwinning' : 'overwinningen'} · `;
}

// Snelheid zoals de speler hem leest: 1,1 in plaats van 1.1
const speedText = (spd: number): string => String(spd).replace('.', ',');

// Lopen ze niet allemaal even snel? Zeg dan hoe snel de groep gaat en wie dat bepaalt, in cijfers.
// Staan ze ver uit elkaar, dan loopt ieder op eigen tempo (zie game/formation.ts).
function paceText(us: Unit[]): string {
  const speeds = us.map(u => UNITS[u.k].spd);
  const slow = Math.min(...speeds),
    fast = Math.max(...speeds);
  if (slow === fast) return '';
  if (!closeTogether(us)) return ' · verspreid: ieder op eigen tempo';
  const slowName = UNITS[us[speeds.indexOf(slow)].k].n.toLowerCase();
  return ` · tempo ${speedText(slow)} i.p.v. ${speedText(fast)} (traagste: ${esc(slowName)})`;
}

/** Bij twee of meer soldaten: hoe ze in formatie lopen, en hoeveel veteranen erbij zijn. */
export function formationLineHTML(us: Unit[]): string {
  if (us.length < 2) return '';
  const count = { front: 0, ranged: 0, siege: 0 };
  for (const u of us) count[unitRole(UNITS[u.k])]++;
  const parts = ROLE_ORDER.filter(role => count[role]).map(
    role => `<b>${count[role]}</b> ${roleWord(role, count[role])}`,
  );
  const vets = us.filter(u => unitRank(u) > 0).length;
  const vetText = vets ? ` · ${vets} ${vets === 1 ? 'veteraan' : 'veteranen'}` : '';
  return `<div class="formline"><span class="fl">Formatie</span>${parts.join(' · ')}${paceText(us)}${vetText}</div>`;
}

/** Een klein plaatje van een opstelling: elke stip is een soldaat, van bovenaf gezien (ze kijken naar boven). */
function formationIcon(form: Formation): string {
  const roles: Role[] = [...Array<Role>(6).fill('front'), ...Array<Role>(4).fill('ranged')],
    slots = formationSlots(roles, 1, form),
    all = ROLE_ORDER.flatMap(role => slots[role].map(slot => ({ ...slot, role }))),
    wide = Math.max(...all.map(s => Math.max(Math.abs(s.side), Math.abs(s.back)))) * 1.15,
    dots = all.map(
      s =>
        `<circle cx="${s.side.toFixed(2)}" cy="${s.back.toFixed(2)}" r="${wide * 0.13}" ${s.role === 'ranged' ? 'opacity=".5"' : ''}/>`,
    );
  return `<svg viewBox="${-wide} ${-wide} ${wide * 2} ${wide * 2}" aria-hidden="true" fill="currentColor">${dots.join('')}</svg>`;
}
const FORM_ICONS = Object.fromEntries(FORMATION_KEYS.map(form => [form, formationIcon(form)]));

/** Vier knopjes om te kiezen hoe een groep loopt en staat. */
export function formButtonsHTML(us: Unit[]): string {
  if (us.length < 2) return '';
  const now = formOf(us);
  const buttons = FORMATION_KEYS.map(form => {
    const { n, t } = FORMATIONS[form],
      on = form === now;
    return `<button class="formbtn${on ? ' on' : ''}" data-form="${form}" aria-pressed="${on}" title="${t}">${FORM_ICONS[form]}${n}</button>`;
  });
  return `<div class="forms" role="group" aria-label="Opstelling">${buttons.join('')}</div>`;
}

/** Wat er nu meetelt bij deze soldaten: waar ze goed en slecht tegen zijn, waar ze staan, en wat ze nog gaan doen. */
export function plansHTML(us: Unit[]): string {
  const lines: string[] = [],
    kinds = new Set(us.map(u => u.k));
  if (kinds.size === 1) {
    const U = UNITS[us[0].k],
      risks = beatenBy(U, G.age).map(k => UNITS[k].n.toLowerCase());
    if (U.bonus) lines.push(`${U.bonus.d[0].toUpperCase()}${U.bonus.d.slice(1)}`);
    if (risks.length) lines.push(`Pas op voor: ${esc(risks.join(', '))}`);
  }
  const shooters = us.filter(u => UNITS[u.k].proj),
    high = shooters.filter(u => onHill(u.x, u.y)).length;
  if (high)
    lines.push(`${high === us.length ? 'Op' : `${high} op`} een heuvel: +${percent(HILL_BONUS)}% schade`);
  if (us.length > 1 && shooters.length < us.length)
    lines.push(`Val van twee kanten aan: een klap in de rug is +${percent(BACK_BONUS)}%`);
  const next = Math.max(...us.map(u => u.todo?.length ?? 0));
  if (next) lines.push(`Daarna nog ${next} ${next === 1 ? 'opdracht' : 'opdrachten'}`);
  return lines.length ? `<div class="formline plans">${lines.join(' · ')}</div>` : '';
}
const percent = (mul: number): number => Math.round((mul - 1) * 100);
