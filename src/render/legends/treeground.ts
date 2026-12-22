// De grond onder de wereldboom: bemoste keien tussen de wortels. De boom zelf staat in figures/worldtree.ts.
import { TAU } from '../../config';
import type { ModelFn } from '../modeltypes';
import { detail } from '../kit';
import { wobble } from '../wondermodels';
import { dweller, isAlive, rock } from './shared';

const STONE = ['#7f7d72', '#8b887c', '#6f7164'];

export const treeGround: ModelFn = (g, _age, b) => {
  const stones = detail ? 12 : 5;
  for (let k = 0; k < stones; k++) {
    const a = ((k + 0.8 * wobble(k + 3)) / stones) * TAU,
      far = 0.62 + 0.34 * wobble(k + 13),
      size = 0.05 + 0.09 * wobble(k + 23);
    rock(
      g,
      40 + (k % 5),
      [Math.cos(a) * far, 0.01, Math.sin(a) * far],
      [size * 1.3, size * 0.8, size],
      STONE[k % 3],
    );
  }
  dweller(g, 'worldtree', isAlive(b), 3.2, 1.5);
};
