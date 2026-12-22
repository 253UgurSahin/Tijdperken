// Keuzes die je maakt: een zegening, een gebeurtenis, een aanbod, praten met een rivaal, en de speltijd.
import { BLESSING } from '../../data/blessings';
import { RES } from '../../data/resources';
import { redraw } from '../../core/redraw';
import { blessingChoices, skipBlessing, takeBlessing } from '../blessings';
import { answerRivalOffer, doDiplomacy } from '../diplomacy';
import { answerTrader, resolveEvent } from '../events';
import { asEach, asPlayer, eachPlayer, teamPlayers } from '../players';
import { rivalById } from '../rivals';
import { note, out, toast } from '../signals';
import { G } from '../state';
import type { CommandArgs } from './shapes';

// Zo snel mag het spel lopen (0 is pauze)
const SPEEDS = [0, 1, 2, 4];

export const choiceCommands = {
  blessing({ k }: CommandArgs<'blessing'>): void {
    if (!takeBlessing(k)) return;
    note(`Zegening gekozen: ${BLESSING[k].n}. Je vindt hem terug onder Verbeteren.`, 'good');
    redraw('upg');
  },
  skipBlessing(): void {
    if (!blessingChoices().length) skipBlessing(); // (alleen als er echt niets meer te kiezen is)
  },
  event({ choice }: CommandArgs<'event'>): void {
    resolveEvent(choice);
  },
  offer({ yes }: CommandArgs<'offer'>): void {
    if (!G.offer) return;
    if (G.offer.from) answerRivalOffer(yes);
    else answerTrader(yes);
  },
  diplomacy({ rival, action }: CommandArgs<'diplomacy'>): void {
    const result = doDiplomacy(rivalById(rival), action);
    if (result) out.dealResult(rival, result.ok, result.text);
  },
  gift({ to, res, n }: CommandArgs<'gift'>): void {
    const mate = teamPlayers().find(p => p.nr === to),
      amount = Math.min(n, Math.floor(G.res[res] ?? 0));
    if (!mate || mate === G || !RES[res] || amount < 1) return;
    G.res[res] -= amount;
    mate.res[res] = (mate.res[res] ?? 0) + amount;
    const what = `${amount} ${RES[res].n.toLowerCase()}`,
      from = G.name;
    note(`Je stuurde ${what} naar ${mate.name}.`, 'good');
    asPlayer(mate, () => toast(`${from} stuurt je ${what}.`, 'good'));
  },
  /** Vredige modus aan of uit. Eén keer aan is genoeg om de score van dit spel half te laten tellen. */
  peaceful({ on }: CommandArgs<'peaceful'>): void {
    if (on === G.peaceful) return;
    G.peaceful = on;
    const who = G;
    eachPlayer(() => {
      if (on) G.stats.peaceUsed = true;
      toast(
        (on
          ? 'Vredige modus aan: geen aanvallen meer. Je score telt dit spel half.'
          : 'Aanvallen staan weer aan.') + (G === who ? '' : ` (${who.name})`),
      );
      redraw('def');
    });
  },
  /** De speltijd is voor iedereen hetzelfde. De anderen lezen wie hem veranderde. */
  speed({ s }: CommandArgs<'speed'>): void {
    if (!SPEEDS.includes(s) || s === G.speed) return;
    G.speed = s;
    const who = G,
      text = s ? `${who.name} zet de tijd op ${s}×.` : `${who.name} zet het spel op pauze.`;
    asEach(
      G.players.filter(p => p !== who),
      () => out.toast(text, ''),
    );
  },
};
