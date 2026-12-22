// De alarmbel: iedereen gaat naar binnen, de dichtstbijzijnde torens eerst. Is het weer veilig, dan stopt hij vanzelf.
import { isRaider } from './military';
import { stopNow } from './errands';
import { ownPerPlayer } from './perplayer';
import { comeOutside } from './shelter';
import { note, sfx, toast } from './signals';
import { G } from './state';

/** Zo lang (seconden) moet het rustig zijn voordat iedereen weer aan het werk gaat. */
const QUIET_FOR = 6;

interface Alarm {
  /** Er zijn al aanvallers geweest sinds de bel luidt. (Je mag hem ook van tevoren luiden.) */
  seen: boolean;
  quiet: number;
}
const fresh = (): Alarm => ({ seen: false, quiet: 0 });
let alarm = fresh();
ownPerPlayer({ fresh, take: () => alarm, put: mine => (alarm = mine) });

/** Luid de bel, of laat iedereen weer aan het werk gaan. */
export function ringBell(on: boolean): void {
  if (G.bell === on) return;
  G.bell = on;
  alarm = fresh();
  sfx(on ? 'alarm' : 'done');
  if (on) {
    for (const v of G.vs) if (!v.hidden) stopNow(v); // (straks weten ze nog wat ze moesten doen)
    note('De alarmbel luidt: iedereen naar binnen.', 'bad');
    return;
  }
  for (const v of G.vs) if (v.hidden && v.state === 'shelter' && !v.post) comeOutside(v);
}

export function updateBell(dt: number): void {
  if (!G.bell) return;
  if (G.foes.some(isRaider)) {
    alarm.seen = true;
    alarm.quiet = 0;
    return;
  }
  alarm.quiet += dt;
  if (!alarm.seen || alarm.quiet < QUIET_FOR) return;
  ringBell(false);
  toast('Het is weer veilig: iedereen gaat aan het werk.', 'good');
}
