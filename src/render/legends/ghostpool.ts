// De poel van de Vliegende Hollander: donker water met keien en riet. Het schip zelf zweeft erboven (zie figures/ghostship.ts).
import { TAU } from '../../config';
import { beam, wobble } from '../wondermodels';
import { M_, cy, detail, gCyl, mat, mk, sp } from '../kit';
import type { ModelFn } from '../modeltypes';
import { dweller, isAlive, rock } from './shared';

const STONE = ['#6f7572', '#5f6664', '#7d8480'];
/** Zwart water dat van onderaf een beetje groen oplicht. */
const WATER = mat('#12282c', { m: 0.35, r: 0.1, e: '#0c5a4e', ei: 0.45 });

export const ghostPool: ModelFn = (g, _age, b) => {
  // Het water, met een oever van modder eromheen
  mk(gCyl(0.94, 1, 20), M_('#4d4a3a'), g, 0, 0, 0, 0.99, 0.03, 0.95);
  mk(gCyl(1, 1, 24), WATER, g, 0, 0, 0, 0.88, 0.036, 0.84);
  const stones = detail ? 21 : 9;
  for (let k = 0; k < stones; k++) {
    const a = ((k + 0.7 * wobble(k)) / stones) * TAU,
      size = 0.055 + 0.1 * Math.pow(wobble(k + 9), 2),
      far = 0.9 + 0.08 * wobble(k + 30);
    rock(
      g,
      30 + (k % 5),
      [Math.cos(a) * far, 0.02, Math.sin(a) * far],
      [size * 1.25, size * (0.8 + 0.6 * wobble(k + 4)), size],
      STONE[k % 3],
    );
  }
  if (detail) {
    // Riet in polletjes, en een paar waterlelies
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + 0.5 * wobble(k + 50),
        [x, z] = [Math.cos(a) * 0.83, Math.sin(a) * 0.8];
      for (let i = 0; i < 6; i++) {
        const lean = (n: number) => 0.13 * (wobble(k * 6 + i + n) - 0.5),
          [x0, z0] = [x + lean(1), z + lean(2)],
          high = 0.2 + 0.2 * wobble(k * 6 + i);
        beam(g, x0, 0.02, z0, x0 + lean(3), high, z0 + lean(4), 0.009, i % 2 ? '#6b7a44' : '#7f8a50');
        if (i === 0) cy(g, 0.014, 0.07, '#4a3322', x0 + lean(3), high - 0.02, z0 + lean(4), 5);
      }
    }
    for (let k = 0; k < 7; k++) {
      const a = wobble(k + 70) * TAU,
        far = 0.3 + 0.42 * wobble(k + 80);
      cy(g, 0.045 + 0.02 * wobble(k), 0.006, '#4f7048', Math.cos(a) * far, 0.034, Math.sin(a) * far, 7);
      if (k % 3 === 0) sp(g, 0.016, '#d8efe6', Math.cos(a) * far, 0.048, Math.sin(a) * far, 0);
    }
  }
  dweller(g, 'dutchman', isAlive(b), 2.75, 1.1);
};
