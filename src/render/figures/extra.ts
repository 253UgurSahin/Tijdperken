// Figuranten: mensen die alleen in beeld bestaan, niet in de spelregels (menners, dragers, wie poseert voor een portret).
import type { Villager } from '../../types';
import { G } from '../../game/state';

/** Een dorpeling die niets doet en nergens in de spelstand staat. `id` bepaalt hoe hij eruitziet. */
export const extraVillager = (id: number, job = 'auto'): Villager => ({
  id,
  x: 0,
  y: 0,
  hp: 1,
  mhp: 1,
  path: null,
  tgt: null,
  anim: 0,
  dir: 1,
  kind: 'v',
  owner: G.nr,
  name: '',
  job,
  state: 'idle',
  carry: { res: null, amt: 0 },
  timer: 0,
  wait: 0,
  keep: null,
  res: null,
  threat: 0,
  hidden: false,
});
