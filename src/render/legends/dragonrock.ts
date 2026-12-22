// Drakenrots: een grote grillige rots. De draak en zijn schat liggen erop en eromheen (zie figures/dragon.ts).
import { detail } from '../kit';
import type { ModelFn } from '../modeltypes';
import { crag, dweller, inMetres, rock } from './shared';

const STONE = ['#77736d', '#8a857c', '#696660'];

export const dragonRock: ModelFn = (g, _age, b) => {
  inMetres(g, part => {
    // De grote rots waar hij op ligt, met lagere brokken ernaast
    crag(part, 3, [-0.15, 0, 0.12], [2.15, 1.87, 2.4], STONE[0]);
    crag(part, 8, [1.6, 0, -1.65], [1.15, 1.2, 1.05], STONE[1]);
    crag(part, 5, [-1.75, 0, -1.75], [1.1, 0.85, 1.05], STONE[2]);
    crag(part, 11, [-0.1, 0, -2.5], [1.2, 1.35, 0.95], STONE[0]);
    if (!detail) return;
    // Puin aan de voet
    crag(part, 14, [2.75, 0, -0.85], [0.75, 0.55, 0.62], STONE[2]);
    crag(part, 17, [-1.7, 0, 1.35], [0.85, 0.62, 0.75], STONE[1]);
    rock(part, 25, [0.95, 0.06, -3.05], [0.42, 0.32, 0.38], STONE[1]);
    rock(part, 26, [-3.45, 0.03, -0.2], [0.34, 0.24, 0.3], STONE[1]);
    rock(part, 27, [-3.0, 0.02, -0.95], [0.46, 0.34, 0.4], STONE[2]);
    rock(part, 28, [3.55, 0.02, -0.15], [0.28, 0.18, 0.25], STONE[0]);
  });
  // (tijdens het bouwen staat er alleen een rots: de draak komt pas als alles af is)
  dweller(g, 'dragon', !!b && b.kind === 'b', 1.95, 1.3);
};
