// Het spookschip: welke delen bewegen (romp, zeilen, wimpels, lantaarn), en hoe het zweeft en deint.
import { bakeClip } from './bake';
import { onPlace, writeBone, type Place } from './pose';
import { BONE_SLOTS } from './rig';
import { NO_TURN, add, sub, turnAround, turnBoth, type V3 } from './vec';

/** De botten van het schip. Het vaart naar +z; bakboord (links) is +x. */
export const SHIP = {
  hull: 1,
  /** Zeilen: fok onder en boven, grootzeil onder en boven, bezaan, kluiver. */
  sails: 2,
  /** Wimpels op de drie masten, van voor naar achter. */
  flags: 8,
  lamp: 11,
} as const;

/** Waar elk zeil aan zijn ra hangt, waar de wimpels vastzitten en waar de lantaarn hangt (meters). */
export const YARDS: V3[] = [
    [0, 5.35, 1.95],
    [0, 6.75, 1.95],
    [0, 5.95, 0.05],
    [0, 7.65, 0.05],
    [0, 6.0, -1.95],
    [0, 4.6, 3.6],
  ],
  FLAG_TOPS: V3[] = [
    [0, 7.75, 1.95],
    [0, 8.85, 0.05],
    [0, 7.1, -1.95],
  ],
  LAMP: V3 = [0, 4.72, -3.35];
/** De ra's staan schuin op het schip (naar stuurboord gebrast): zo vangen de zeilen wind en zie je ze van opzij goed. */
const BRACE = -0.62;
export const SAIL_ACROSS: V3 = [Math.cos(BRACE), 0, -Math.sin(BRACE)],
  SAIL_AHEAD: V3 = [Math.sin(BRACE), 0, Math.cos(BRACE)];
const MIDDLE: V3 = [0, 3.6, 0],
  ACROSS: V3 = [1, 0, 0],
  UPWARD: V3 = [0, 1, 0],
  AHEAD: V3 = [0, 0, 1];
export const SAILING = 12;

/** Zweven, deinen en klapperen: alles loopt na twaalf seconden weer rond. */
export function bakeShipClips(): void {
  const wave = (t: number, times: number, later = 0) => Math.sin((t * times + later) * Math.PI * 2);
  bakeClip('ghostSail', { steps: 144, seconds: SAILING }, (t, out, offset) => {
    for (let bone = 0; bone < BONE_SLOTS; bone++) writeBone(out, offset, bone, NO_TURN, [0, 0, 0]);
    const ship: Place = {
      at: add(MIDDLE, [0, 0.2 * wave(t, 2), 0.1 * wave(t, 1)]),
      turn: turnBoth(
        turnAround(AHEAD, 3.2 * wave(t, 2, 0.15) + 1.2 * wave(t, 3)),
        turnAround(ACROSS, 2 * wave(t, 2, 0.32)),
      ),
    };
    const hang = (bone: number, joint: V3, turn = NO_TURN) =>
      writeBone(out, offset, bone, turnBoth(ship.turn, turn), onPlace(ship, sub(joint, MIDDLE)), joint);
    hang(SHIP.hull, MIDDLE);
    YARDS.forEach((yard, k) =>
      hang(
        SHIP.sails + k,
        yard,
        // (de bezaan en de kluiver zwaaien opzij, de vierkante zeilen naar voren)
        turnAround(k < 4 ? SAIL_ACROSS : AHEAD, -3 + 4 * wave(t, 4, k * 0.13) + 2 * wave(t, 7, k * 0.31)),
      ),
    );
    FLAG_TOPS.forEach((top, k) =>
      hang(SHIP.flags + k, top, turnAround(UPWARD, 16 * wave(t, 9, k * 0.2) + 9 * wave(t, 5, k * 0.4))),
    );
    hang(SHIP.lamp, LAMP, turnAround(AHEAD, 9 * wave(t, 4, 0.1)));
  });
}
