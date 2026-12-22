// Iets van een andere speler aangeklikt: wat het is, van wie, en hoeveel leven het nog heeft. Verder kun je er niets mee.
import type { Building, Unit, Villager } from '../types';
import { B } from '../data/buildings';
import { UNITS } from '../data/units';
import { isOpponent } from '../game/players';
import { G } from '../game/state';
import { bMaxHp } from '../game/upgrades';
import { otherSelected } from '../input/selection';
import { iconFor, portrait } from '../render/icons';
import { esc } from './format';
import type { InspectorParts } from './inspector';

type Thing = Unit | Villager | Building;

const nameOf = (t: Thing): string =>
  t.kind === 'u' ? UNITS[t.k].n : t.kind === 'v' ? esc(t.name) : B[t.type].n;
const pictureOf = (t: Thing): string =>
  t.kind === 'u' ? portrait('u', t.k) : t.kind === 'v' ? portrait('v', 'auto') : iconFor(t.type);

/** Van wie is dit: "van Bas (tegenstander)". */
export function whoseText(t: Thing): string {
  const enemy = isOpponent(t.owner);
  return `van ${esc(G.players[t.owner].name)} (${enemy ? 'tegenstander' : 'teamgenoot'})`;
}
/** De uitleg bij de muis. */
export const otherTip = (t: Thing): string => `<b>${nameOf(t)}</b><span>${whoseText(t)}</span>`;

/** Het selectiepaneel voor iets van een andere speler, of null als er niets van een ander is gekozen. */
export function otherSelection({ head, hpl, im }: InspectorParts) {
  const t = otherSelected();
  if (!t) return null;
  const most = t.kind === 'b' ? bMaxHp(t) : t.mhp,
    kind = t.kind === 'v' ? 'Dorpeling ' : '',
    enemy = isOpponent(t.owner),
    note = enemy
      ? 'Kies je soldaten en klik met rechts om aan te vallen.'
      : 'Van je team: jullie zien samen en winnen samen.';
  return {
    ctx: nameOf(t),
    cmds: null,
    sig: `ander${t.kind}${t.id}|${Math.ceil(t.hp)}|${Math.round(most)}`,
    html:
      head(im(pictureOf(t)), nameOf(t), kind + whoseText(t)) +
      hpl(t.hp / most, `${Math.ceil(t.hp)}/${Math.round(most)}`, enemy ? 'bad' : '') +
      `<p class="small rivnote">${note}</p>`,
  };
}
