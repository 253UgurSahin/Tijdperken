// Vuur en rook uit de loop bij een schot, en stof van hoeven en wielen.
import { LAYER, emit, puff } from '../particles';
import { METRE, type Role } from './stage';

/** Zwart kruit (veel rook), een geweer, een automatisch wapen of een straal. */
export type Shot = 'powder' | 'rifle' | 'gun' | 'ray';

/** Per soort: hoe ver de loop voor hem uit steekt en hoe hoog (meters), kleur en grootte van de vlam (tegels). */
const FIRE: Record<Shot, { far: number; high: number; colour: number; size: number }> = {
  powder: { far: 1.44, high: 1.43, colour: 0xffd27a, size: 0.12 },
  rifle: { far: 1.32, high: 1.42, colour: 0xffdc90, size: 0.1 },
  gun: { far: 0.95, high: 1.4, colour: 0xffe08a, size: 0.085 },
  ray: { far: 0.92, high: 1.4, colour: 0xb48aff, size: 0.12 },
};

/** Laat vuur en rook uit de loop komen van wie er net schoot. */
export function muzzleFire(r: Role, how: Shot): void {
  const f = FIRE[how],
    m = METRE * r.look.size,
    fx = Math.sin(r.angle),
    fz = Math.cos(r.angle),
    // (de loop zit een handbreedte rechts van het midden)
    x = r.x + (fx * f.far - fz * 0.085) * m,
    y = f.high * m,
    z = r.z + (fz * f.far + fx * 0.085) * m;
  emit(LAYER.glow, x, y, z, 0, 0, 0, 0.09, f.size, f.size * 1.6, f.colour, 1);
  emit(
    LAYER.glow,
    x + fx * 0.07,
    y,
    z + fz * 0.07,
    fx * 2,
    0,
    fz * 2,
    0.07,
    f.size * 0.6,
    f.size,
    0xffffff,
    0.9,
  );
  if (how === 'ray') return;
  // Zwart kruit geeft een wolk die blijft hangen; de wolkjes groeien tot ze in elkaar overlopen
  const puffs = how === 'powder' ? 4 : how === 'rifle' ? 2 : 1,
    long = how === 'powder' ? 1.6 : 0.7,
    wide = how === 'powder' ? 0.38 : 0.15;
  for (let k = 0; k < puffs; k++) {
    const push = 0.55 + k * 0.3;
    emit(LAYER.soft, x, y, z, fx * push, 0.15 + k * 0.05, fz * push, long, 0.05, wide, 0xe6e3da, 0.5);
  }
}

/** Stof van hoeven of wielen: na elke `every` tegels een wolkje. */
export function dust(r: Role, moved: number, every: number, wide = 0.08): void {
  r.dusty += moved;
  if (r.dusty < every) return;
  r.dusty = 0;
  const back = 0.18 * r.look.size;
  puff(
    LAYER.soft,
    2,
    r.x - Math.sin(r.angle) * back,
    0.04,
    r.z - Math.cos(r.angle) * back,
    0.35,
    0.12,
    0.9,
    wide * 0.6,
    wide * 2.4,
    0xb5a380,
    0.32,
  );
}
