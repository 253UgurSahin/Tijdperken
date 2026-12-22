// Bewegingen van een mech: een lopende machine zo groot als een huis, met een kanon in elke onderarm.
import { humanClip } from './bake';
import { WALK, stepStance, type Gait } from './motion';
import { keyed, wave } from './moves';
import type { Stance } from './pose';
import type { V3 } from './vec';

/** Grote, zware stappen: hij wiegt en veert bij elke stap door. */
const STOMP: Gait = {
  ...WALK,
  stride: 2.1,
  contact: 0.6,
  ahead: 0.63,
  lift: 0.17,
  kick: 24,
  toes: 5,
  push: 16,
  crouch: 0.13,
  bounce: 0.028,
  lean: 3,
  twist: 3,
  sway: 0.035,
  width: 0.15,
};
/** Een arm met het kanon naar voren: [bovenarm naar voren, opzij, elleboog, draaiing]. */
type Arm = [number, number, number, number];
const LEVEL: Arm = [-6, 9, 92, 0];

export function bakeMechClips(): void {
  const stand: Partial<Stance> = {
    hips: [0, -0.07, 0],
    footL: [0.16, 0, 0.07],
    footR: [-0.16, 0, -0.07],
    armL: LEVEL,
    armR: LEVEL,
  };
  // Op wacht zoekt hij met zijn hele bovenlijf de omgeving af
  const scan = keyed(
    [
      { t: 0, s: {} },
      { t: 0.22, s: { spine: [2, 26, 0], armR: [4, 9, 96, 0] } },
      { t: 0.4, s: { spine: [2, 26, 0], hips: [0.02, -0.075, 0] } },
      { t: 0.62, s: { spine: [0, -24, 0], armL: [4, 9, 96, 0] } },
      { t: 0.82, s: { spine: [0, -24, 0], hips: [-0.02, -0.075, 0] } },
    ],
    stand,
  );
  humanClip('mechGuard', { steps: 32, seconds: 10 }, {}, scan);
  for (const name of ['mechMarch', 'mechRush', 'mechRun'])
    humanClip(name, { stride: STOMP.stride, steps: 24 }, {}, t => {
      const s = stepStance(STOMP, t),
        dip = wave(t, 2, 0.1) * 4;
      return {
        ...s,
        armL: [LEVEL[0] - 5 * wave(t, 1, 0.25), LEVEL[1], LEVEL[2] + dip, 0],
        armR: [LEVEL[0] + 5 * wave(t, 1, 0.25), LEVEL[1], LEVEL[2] + dip, 0],
      };
    });
  // Om en om vuren: rechts op t = 0, links op t = 0.5
  const kick: Arm = [-34, 9, 112, 0],
    spine: V3 = [3, 0, 0];
  const fire = keyed(
    [
      { t: 0, ease: 'hit', s: { armR: [-4, 9, 92, 0], spine } },
      { t: 0.03, ease: 'settle', s: { armR: kick, spine: [-5, -9, 0], hips: [0, -0.1, -0.05] } },
      { t: 0.16, s: { armR: LEVEL, spine: [2, 2, 0] } },
      { t: 0.3, s: {} },
      { t: 0.5, ease: 'hit', s: { armL: [-4, 9, 92, 0], spine } },
      { t: 0.53, ease: 'settle', s: { armL: kick, spine: [-5, 9, 0], hips: [0, -0.1, -0.05] } },
      { t: 0.66, s: { armL: LEVEL, spine: [2, -2, 0] } },
      { t: 0.8, s: {} },
    ],
    { ...stand, footL: [0.17, 0, 0.16], footR: [-0.17, 0, -0.16], hips: [0, -0.09, 0] },
  );
  humanClip('mechFight', { steps: 48 }, {}, fire);
}
