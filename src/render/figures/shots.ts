// Vuur en rook uit de loop bij een schot, en stof van hoeven en wielen.
import { darkness } from '../../game/time';
import { LAYER, emit, puff } from '../particles';
import { pointOn } from './bake';
import { METRE, frame, type Role } from './stage';

/** Zwart kruit (veel rook), een geweer, een automatisch wapen, een straal, of het kanon van een mech. */
export type Shot = 'powder' | 'rifle' | 'gun' | 'ray' | 'mech';

/** Per soort: hoe ver de loop voor hem uit steekt, hoe hoog en hoeveel rechts (meters), en de vlam (tegels). */
const FIRE: Record<Shot, { far: number; high: number; side: number; colour: number; size: number }> = {
  powder: { far: 1.44, high: 1.43, side: 0.085, colour: 0xffd27a, size: 0.12 },
  rifle: { far: 1.32, high: 1.42, side: 0.085, colour: 0xffdc90, size: 0.1 },
  gun: { far: 0.95, high: 1.4, side: 0.085, colour: 0xffe08a, size: 0.085 },
  ray: { far: 0.92, high: 1.4, side: 0.085, colour: 0xb48aff, size: 0.12 },
  mech: { far: 0.84, high: 1.09, side: 0.33, colour: 0xffb054, size: 0.24 },
};

/** Een vlam uit een loop: eerst een lichtbol, dan een steekvlam in de richting `angle`. */
function flame(x: number, y: number, z: number, angle: number, colour: number, size: number): void {
  const fx = Math.sin(angle),
    fz = Math.cos(angle);
  emit(LAYER.glow, x, y, z, 0, 0, 0, 0.09, size, size * 1.6, colour, 1);
  const ahead = size * 0.6;
  emit(
    LAYER.glow,
    x + fx * ahead,
    y,
    z + fz * ahead,
    fx * 2,
    0,
    fz * 2,
    0.07,
    size * 0.6,
    size,
    0xffffff,
    0.9,
  );
}

/** Laat vuur en rook uit de loop komen van wie er net schoot. */
export function muzzleFire(r: Role, how: Shot): void {
  const f = FIRE[how],
    m = METRE * r.look.size,
    fx = Math.sin(r.angle),
    fz = Math.cos(r.angle),
    // (een mech schiet om en om met zijn linker- en rechterarm)
    side = how === 'mech' && r.hits % 2 ? -f.side : f.side,
    x = r.x + (fx * f.far - fz * side) * m,
    y = f.high * m,
    z = r.z + (fz * f.far + fx * side) * m;
  flame(x, y, z, r.angle, f.colour, f.size);
  if (how === 'ray') return;
  // Zwart kruit geeft een wolk die blijft hangen; de wolkjes groeien tot ze in elkaar overlopen
  const puffs = how === 'powder' ? 4 : how === 'gun' ? 1 : 2,
    long = how === 'powder' ? 1.6 : 0.7,
    wide = how === 'powder' ? 0.38 : how === 'mech' ? 0.3 : 0.15;
  for (let k = 0; k < puffs; k++) {
    const push = 0.55 + k * 0.3;
    emit(LAYER.soft, x, y, z, fx * push, 0.15 + k * 0.05, fz * push, long, 0.05, wide, 0xe6e3da, 0.5);
  }
}

/** Zwaar geschut: een kanon, een oud kanon vol zwart kruit, een raket, of het kleine kanon van een drone. */
export type Blast = 'cannon' | 'powder' | 'rocket' | 'light';
const between = (low: number, high: number): number => low + Math.random() * (high - low);
/** Vuur, rook en opgewaaid stof bij de mond van een groot kanon (plek in tegels, `angle` = richting van het schot). */
export function cannonFire(x: number, y: number, z: number, angle: number, how: Blast): void {
  const fx = Math.sin(angle),
    fz = Math.cos(angle);
  if (how === 'light') {
    flame(x, y, z, angle, 0x7ff7ff, 0.08);
    return;
  }
  flame(x, y, z, angle, how === 'rocket' ? 0xffa040 : 0xffb054, how === 'rocket' ? 0.18 : 0.24);
  if (how === 'rocket') {
    // De uitlaat van een raket spuit naar achteren
    for (let k = 0; k < 5; k++) {
      const back = between(1, 2);
      emit(
        LAYER.soft,
        x - fx * 0.55,
        y - 0.1,
        z - fz * 0.55,
        -fx * back,
        0.2,
        -fz * back,
        1.4,
        0.08,
        0.34,
        0xd6d2c8,
        0.55,
      );
    }
    return;
  }
  const old = how === 'powder',
    puffs = old ? 8 : 6;
  for (let k = 0; k < puffs; k++) {
    const push = between(0.7, 1.8);
    emit(
      LAYER.soft,
      x,
      y,
      z,
      fx * push + between(-0.4, 0.4),
      between(0.2, 0.55),
      fz * push + between(-0.4, 0.4),
      old ? 2.4 : 1.6,
      0.1,
      old ? 0.52 : 0.36,
      old ? 0xe4e0d6 : 0xcfcac0,
      0.6,
    );
  }
  // De klap blaast stof van de grond
  puff(LAYER.soft, 4, x, 0.04, z, 0.9, 0.12, 0.8, 0.08, 0.26, 0xb5a380, 0.35);
}

/** Een machine gaat kapot: een vuurbal, vonken en zwarte rook. */
function explode(x: number, y: number, z: number, big: number): void {
  puff(LAYER.glow, 7, x, y, z, 1.1 * big, 0.9, 0.4, 0.16 * big, 0.42 * big, 0xff9a3c, 0.9);
  puff(LAYER.glow, 10, x, y, z, 2.6 * big, 2.2, 0.7, 0.035, 0.01, 0xffd890, 1, -5);
  puff(LAYER.soft, 6, x, y + 0.1, z, 0.7 * big, 0.6, 1.8, 0.16 * big, 0.55 * big, 0x3b3733, 0.7);
}
/** Een kapotte machine: eerst de klap, daarna blijft hij roken. `age` = seconden sinds de klap. */
export function burn(r: Role, age: number, big: number, high = 0.35): void {
  if (!r.onScreen) return;
  if (age < 0.05 && r.beat !== -1) {
    r.beat = -1; // (één keer: beat is na zijn laatste gevecht nergens meer voor nodig)
    explode(r.x, high, r.z, big);
  }
  r.dusty += frame.dt;
  if (r.dusty < 0.09 || age > 5.5) return;
  r.dusty = 0;
  smoulder(r.x, high, r.z, big);
}
/** Een sliert zwarte rook uit een wrak. */
function smoulder(x: number, y: number, z: number, big: number): void {
  emit(
    LAYER.soft,
    x + between(-0.12, 0.12) * big,
    y,
    z + between(-0.12, 0.12) * big,
    0.12,
    between(0.45, 0.7),
    0.05,
    1.9,
    0.09 * big,
    0.36 * big,
    0x35312d,
    0.5,
  );
}
/** Een pufje uit de uitlaat, achter het voertuig. */
export function exhaust(r: Role, back: number, high: number): void {
  const m = METRE * r.look.size;
  emit(
    LAYER.soft,
    r.x - Math.sin(r.angle) * back * m,
    high * m,
    r.z - Math.cos(r.angle) * back * m,
    -Math.sin(r.angle) * 0.25,
    0.3,
    -Math.cos(r.angle) * 0.25,
    0.8,
    0.04,
    0.15,
    0x6d6963,
    0.32,
  );
}

const tip = [0, 0, 0];
/** De vlam van een fakkel: vonken en wat rook vanaf een punt van een bot. */
export function torchFlame(r: Role, bone: number, top: readonly number[]): void {
  if (Math.random() > frame.dt * 16) return;
  pointOn(r.row, bone, top, tip);
  const m = METRE * r.look.size,
    side = Math.cos(r.angle),
    ahead = Math.sin(r.angle),
    x = r.x + (tip[0] * side + tip[2] * ahead) * m,
    y = (tip[1] + r.lift) * m,
    z = r.z + (tip[2] * side - tip[0] * ahead) * m;
  puff(LAYER.glow, 1, x, y, z, 0.05, 0.28, 0.35, 0.07, 0.015, 0xffa24a, 0.8);
  // (in het donker een gloed eromheen, zodat je hem van ver ziet aankomen)
  const dark = darkness();
  if (dark > 0.2) emit(LAYER.glow, x, y, z, 0, 0, 0, 0.3, 0.46, 0.56, 0xff8a34, 0.13 * dark);
  if (Math.random() < 0.3) puff(LAYER.soft, 1, x, y + 0.05, z, 0.04, 0.3, 1.1, 0.03, 0.11, 0x4a4440, 0.35);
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
