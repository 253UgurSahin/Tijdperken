// Verdedigen in beeld: de knoppen van een toren, wat er in een kamp te halen is, en wie die vijand daar is.
import type { Building, Camp, Foe } from '../types';
import { GROW_DAYS, MOST_GROWN } from '../data/camps';
import { ROLES, roleName } from '../data/foes';
import { RES } from '../data/resources';
import { SOLDIER_HELP, TOWER_AIMS, VILLAGER_HELP, nextAim } from '../data/towers';
import { FOES } from '../data/units';
import { campLoot } from '../game/camps';
import { crewRoom, freePlaces } from '../game/crew';
import { G } from '../game/state';
import { fmt, gem } from './format';
import type { CmdOpts } from './inspector';
import { give } from './send';

type Button = (data: string, glyph: string, label: string, o?: CmdOpts) => string;

/** De knoppen van een toren (of het stamhuis): waar hij op mikt, en wie er binnen meeschiet. */
export function towerButtons(b: Building, button: Button): string {
  const room = crewRoom(b);
  if (!room) return '';
  const aim = TOWER_AIMS[b.pick ?? 'near'],
    crew = b.crew ?? 0,
    percent = (share: number) => Math.round(share * 100);
  return (
    button('data-tower="aim"', '◎', aim.n, {
      tip: `${aim.t}. Klik voor de volgende keuze, Shift-klik voor al je torens`,
    }) +
    button('data-tower="man"', '☺', `Bemannen ${crew}/${room}`, {
      dis: freePlaces(b) <= 0,
      tip: `Stuur wie er het dichtst bij is naar binnen. Een soldaat laat de toren ${percent(SOLDIER_HELP)}% sneller schieten, een dorpeling ${percent(VILLAGER_HELP)}%`,
    }) +
    (crew
      ? button('data-tower="leave"', '➜', 'Iedereen eruit', { tip: 'Wie binnen zit, komt naar buiten' })
      : '')
  );
}
/** Een klik op zo'n knop. Geeft false als het een andere knop was. */
export function towerClick(button: HTMLElement, b: Building, shift: boolean): boolean {
  const what = button.dataset.tower;
  if (what === 'aim') give({ c: 'aim', b: b.id, pick: nextAim(b.pick ?? 'near'), all: shift });
  else if (what === 'man') give({ c: 'man', b: b.id });
  else if (what === 'leave') give({ c: 'leave', b: b.id });
  else return false;
  return true;
}
/** Verandert dit, dan moeten de knoppen opnieuw getekend worden. */
export const towerSig = (b: Building): string => `${b.pick ?? ''}/${b.crew ?? 0}`;

/** Wat een kamp oplevert, en of het nog groeit. */
export function campHTML(c: Camp): string {
  const grown = c.grown ?? 0,
    growing =
      grown >= MOST_GROWN
        ? 'Dit kamp is volgroeid: veel bewakers, maar ook de meeste buit.'
        : grown
          ? `Al ${grown}× gegroeid. Hoe langer je wacht, hoe meer bewakers en buit.`
          : `Laat je het met rust, dan groeit het elke ${GROW_DAYS} dagen.`;
  const loot = Object.entries(campLoot(c)).map(
    ([res, n]) => `<span title="${RES[res].n}">${gem(res)}${fmt(n)}</span>`,
  );
  return `<div class="cost camploot"><b>Buit</b>${loot.join('')}</div><p class="small">Verover het, dan is het land eromheen ook van jou. ${growing}</p>`;
}

/** De uitleg bij de muis boven een vijand: hoe hij heet, en wat hij van plan is. */
export function foeTip(f: Foe): string {
  const kind = FOES[f.type].one,
    life = `${Math.ceil(f.hp)} levens`;
  if (f.loot)
    return `<b>Dief met jouw spullen</b><span>${f.loot.amt} ${RES[f.loot.res].n.toLowerCase()} · versla hem en je krijgt ze terug</span>`;
  if (!f.role || f.role === 'wolf') return `<b>${kind}</b><span>${doing(f)} · ${life}</span>`;
  return `<b>${roleName(f.role, f.type)}</b><span>${life} · ${ROLES[f.role].t}</span>`;
}
function doing(f: Foe): string {
  if (f.plan === 'flee' || f.retreat) return 'Vlucht';
  if (f.plan === 'gather') return 'Verzamelt zich';
  return f.camp ? 'Bewaker' : 'Vijand';
}

/** De alarmbel luiden, of iedereen weer aan het werk. */
export const toggleBell = (): void => give({ c: 'bell', on: !G.bell });
