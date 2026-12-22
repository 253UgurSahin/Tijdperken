// Hoe karren eruitzien: ossenkar, paard-en-wagen, twee vrachtwagens, een vrachtdrone en stapels goederen op het erf.
// Het dier en de menner horen er niet bij: die tekenen we los, zodat ze zelf kunnen bewegen (zie haulage.ts).
import { defineFigure } from './draw';
import { loadUp } from './goods';
import { CART_AXLES, MACHINE, ROTORS } from './machinerig';
import { slab, spokedWheel, tyreWheel } from './parts';
import { KIND, TINT, type ShapeBuilder, type TubeLook } from './shape';
import type { V3 } from './vec';

const OAK: TubeLook = { kind: KIND.wood, colour: '#86653f' },
  DARK: TubeLook = { kind: KIND.wood, colour: '#5d452d' },
  STEEL: TubeLook = { kind: KIND.metal, colour: '#6d7074' },
  BLACK: TubeLook = { kind: KIND.metal, colour: '#33332f' },
  PAINT: TubeLook = { kind: KIND.paint, tint: TINT.clothB },
  GLASS: TubeLook = { kind: KIND.glass, colour: '#2c3a42' };
const SIDES = [1, -1] as const;

/** Waar de menner zit: hoogte van de vloer onder zijn voeten, en hoe ver vooruit (meters). */
export const SEAT: Record<'oxcart' | 'wagon', V3> = {
  oxcart: [0, 0.77, -0.52],
  wagon: [0, 0.98, -0.5],
};
/** Waar het trekdier loopt (meters voor het midden). */
export const BEAST_AT = { oxcart: 1.3, wagon: 1.35 } as const;

/** De twee bomen waar het dier tussen loopt. */
function shafts(b: ShapeBuilder, from: V3, to: V3): void {
  for (const s of SIDES)
    b.tube(
      [
        { at: [s * from[0], from[1], from[2]], w: 0.045, f: 0.045 },
        { at: [s * from[0], (from[1] + to[1]) / 2 - 0.04, (from[2] * 2 + to[2]) / 3], w: 0.042, f: 0.042 },
        { at: [s * to[0], to[1], to[2]], w: 0.032, f: 0.032 },
      ],
      { seg: 6, capEnd: 'hard', ...OAK },
    );
}
/** Een rij planken als zijkant, met staanders. */
function planks(b: ShapeBuilder, x: number, low: number, back: number, front: number, look: TubeLook): void {
  const long = front - back,
    middle = (front + back) / 2;
  for (const s of SIDES) {
    for (const y of [0.09, 0.25]) b.box([s * x, low + y, middle], [0.03, 0.13, long], look);
    for (const k of [-0.46, 0, 0.46])
      b.box([s * (x + 0.03), low + 0.14, middle + k * long], [0.05, 0.42, 0.06], { ...DARK, upTo: 1 });
  }
}

function oxCart(b: ShapeBuilder): void {
  const [axle] = CART_AXLES.oxcart,
    floor = 0.76,
    back = axle.z - 0.95,
    front = axle.z + 1.0,
    middle = (back + front) / 2;
  for (const s of SIDES)
    spokedWheel(b, [s * 0.68, axle.y, axle.z], axle.r, MACHINE.axle, { spokes: 8, wide: 0.045 });
  b.rod([-0.72, axle.y, axle.z], [0.72, axle.y, axle.z], 0.05, DARK);
  b.box([0, floor - 0.03, middle], [1.06, 0.06, front - back], OAK);
  for (const s of SIDES) b.box([s * 0.4, floor - 0.11, middle], [0.09, 0.1, front - back], DARK);
  planks(b, 0.53, floor, back, front - 0.55, OAK);
  b.box([0, floor + 0.17, back], [1.04, 0.3, 0.03], OAK);
  // De bank van de menner
  b.box([0, floor + 0.42, front - 0.37], [0.96, 0.05, 0.3], OAK);
  for (const s of SIDES) b.box([s * 0.42, floor + 0.2, front - 0.37], [0.05, 0.4, 0.24], DARK);
  shafts(b, [0.42, floor - 0.08, front - 0.1], [0.44, 1.08, BEAST_AT.oxcart + 0.72]);
  loadUp(b, { y: floor, back: back + 0.05, front: front - 0.62, half: 0.47, layers: 2 });
}

function wagon(b: ShapeBuilder): void {
  const floor = 0.95,
    back = -2.55,
    front = -0.2,
    middle = (back + front) / 2;
  CART_AXLES.wagon.forEach((axle, i) => {
    for (const s of SIDES)
      spokedWheel(b, [s * 0.66, axle.y, axle.z], axle.r, MACHINE.axle + i, {
        spokes: 10,
        wood: '#7a3b2c',
        tyre: '#45423d',
      });
    b.rod([-0.7, axle.y, axle.z], [0.7, axle.y, axle.z], 0.045, BLACK);
    b.box([0, floor - 0.22, axle.z], [0.8, 0.2, 0.12], DARK);
  });
  // De bak loopt naar boven toe iets uit
  b.box([0, floor - 0.04, middle], [1.06, 0.08, front - back], DARK);
  for (const s of SIDES) {
    b.box([s * 0.57, floor + 0.17, middle - 0.25], [0.04, 0.36, front - back - 0.5], {
      ...PAINT,
      up: [s * 0.16, 1, 0],
      face: [0, 0, 1],
    });
    b.box([s * 0.61, floor + 0.36, middle - 0.25], [0.06, 0.05, front - back - 0.48], { ...DARK, upTo: 1 });
  }
  b.box([0, floor + 0.17, back], [1.1, 0.36, 0.04], PAINT);
  // Bok met rugleuning en voetenplank
  b.box([0, floor + 0.42, front - 0.32], [1.04, 0.05, 0.32], OAK);
  b.box([0, floor + 0.62, front - 0.5], [1.04, 0.22, 0.04], { ...OAK, up: [0, 1, -0.25] });
  b.box([0, floor + 0.08, front + 0.16], [1.02, 0.04, 0.34], { ...OAK, up: [0, 1, -0.35] });
  shafts(b, [0.4, floor - 0.2, front - 0.1], [0.36, 1.12, BEAST_AT.wagon + 0.62]);
  loadUp(b, { y: floor, back: back + 0.06, front: front - 0.66, half: 0.5, layers: 2 });
}

/** Koplampen, bumper en spatborden van een vrachtwagen. */
function frontEnd(b: ShapeBuilder, z: number, y: number, wide: number, look: TubeLook): void {
  b.box([0, y - 0.28, z + 0.05], [wide * 2.05, 0.13, 0.08], look);
  for (const s of SIDES) {
    b.rod([s * wide * 0.78, y, z - 0.05], [s * wide * 0.78, y, z + 0.06], 0.1, { ...STEEL, seg: 9 });
    b.ball([s * wide * 0.78, y, z + 0.06], [0.085, 0.085, 0.03], {
      kind: KIND.glow,
      colour: '#fff2cf',
      seg: 8,
      rows: 3,
    });
  }
}

/** Een oude vrachtwagen: lange neus, open cabine met een kap, houten laadbak. */
function lorry(b: ShapeBuilder): void {
  const axles = CART_AXLES.lorry,
    floor = 0.95;
  axles.forEach((axle, i) => {
    for (const s of SIDES)
      tyreWheel(b, [s * 0.66, axle.y, axle.z], axle.r, MACHINE.axle + i, {
        tread: 0.085,
        hub: 0.72,
        rim: { ...PAINT },
      });
    b.rod([-0.66, axle.y, axle.z], [0.66, axle.y, axle.z], 0.05, BLACK);
  });
  for (const s of SIDES) b.box([s * 0.34, 0.62, -0.2], [0.09, 0.14, 3.7], BLACK);
  // Neus met luchtsleuven, radiateur en spatborden
  slab(
    b,
    [
      [0.75, 0.66],
      [1.78, 0.66],
      [1.78, 1.2],
      [0.75, 1.32],
    ],
    0.36,
    PAINT,
    { lean: 0.12 },
  );
  b.box([0, 0.93, 1.8], [0.62, 0.56, 0.05], { ...STEEL, colour: '#a59a7e' });
  b.box([0, 0.91, 1.83], [0.5, 0.44, 0.03], { ...BLACK, upTo: 1 });
  for (const s of SIDES) {
    b.tube(
      [-0.52, -0.3, 0, 0.3, 0.5].map(k => ({
        at: [s * 0.66, 0.42 + Math.sqrt(Math.max(0, 0.34 - k * k)) + 0.02, axles[0].z + k] as V3,
        w: 0.14,
        f: 0.02,
        upTo: Math.abs(k) === 0.3 ? 1 : undefined,
      })),
      {
        seg: 4,
        front: [0, 1, 0],
        ...BLACK,
        kind: KIND.paint,
        colour: '#2f2d2a',
        capStart: 'hard',
        capEnd: 'hard',
      },
    );
    b.box([s * 0.7, 0.56, 0.35], [0.26, 0.04, 1.0], { ...DARK, upTo: 1 });
  }
  // Cabine: deuren, voorruit en dak
  slab(
    b,
    [
      [0.02, 0.62],
      [0.78, 0.62],
      [0.78, 1.22],
      [0.02, 1.22],
    ],
    0.64,
    PAINT,
  );
  slab(
    b,
    [
      [0.72, 1.22],
      [0.76, 1.22],
      [0.68, 1.86],
      [0.64, 1.86],
    ],
    0.6,
    GLASS,
  );
  slab(
    b,
    [
      [-0.04, 1.84],
      [0.8, 1.84],
      [0.76, 1.93],
      [-0.04, 1.93],
    ],
    0.68,
    { ...PAINT, kind: KIND.leather, tint: TINT.none, colour: '#4a4236' },
  );
  b.box([0, 1.52, 0.03], [1.2, 0.64, 0.04], { ...PAINT });
  for (const s of SIDES) b.box([s * 0.6, 1.52, 0.7], [0.05, 0.66, 0.05], { ...DARK, upTo: 1 });
  // Een chauffeur in de schaduw van het dak
  b.ball([0.24, 1.5, 0.34], [0.1, 0.13, 0.11], {
    kind: KIND.skin,
    tint: TINT.skin,
    seg: 7,
    rows: 4,
    upTo: 1,
  });
  b.ball([0.24, 1.6, 0.35], [0.13, 0.05, 0.14], {
    kind: KIND.cloth,
    colour: '#4a4a44',
    seg: 8,
    rows: 4,
    upTo: 1,
  });
  b.ball([0.24, 1.2, 0.3], [0.21, 0.24, 0.14], {
    kind: KIND.cloth,
    colour: '#5c5648',
    seg: 8,
    rows: 4,
    upTo: 1,
  });
  frontEnd(b, 1.86, 0.98, 0.5, STEEL);
  // Laadbak
  b.box([0, floor - 0.05, -1.05], [1.4, 0.09, 2.05], DARK);
  planks(b, 0.68, floor, -2.05, -0.05, OAK);
  b.box([0, floor + 0.17, -2.06], [1.34, 0.32, 0.04], OAK);
  b.box([0, floor + 0.2, -0.05], [1.34, 0.42, 0.04], OAK);
  loadUp(b, { y: floor, back: -1.98, front: -0.14, half: 0.62, layers: 2, grain: 1.2 });
}

/** Een moderne vrachtwagen: de cabine boven de motor, een stalen bak en dubbele achterassen. */
function truck(b: ShapeBuilder): void {
  const axles = CART_AXLES.truck,
    floor = 1.04;
  axles.forEach((axle, i) => {
    for (const s of SIDES)
      tyreWheel(b, [s * 0.76, axle.y, axle.z], axle.r, MACHINE.axle + i, { tread: 0.14 });
    b.rod([-0.7, axle.y, axle.z], [0.7, axle.y, axle.z], 0.06, BLACK);
  });
  for (const s of SIDES) b.box([s * 0.4, 0.72, -0.2], [0.12, 0.2, 3.9], BLACK);
  slab(
    b,
    [
      [0.95, 0.62],
      [2.06, 0.62],
      [2.1, 1.34],
      [1.9, 2.22],
      [1.5, 2.3],
      [0.95, 2.3],
    ],
    0.88,
    PAINT,
    { lean: 0.05 },
  );
  // Voorruit, zijruiten en een donkere grille
  slab(
    b,
    [
      [2.085, 1.42],
      [2.115, 1.42],
      [1.945, 2.12],
      [1.915, 2.12],
    ],
    0.76,
    GLASS,
  );
  for (const s of SIDES)
    slab(
      b,
      [
        [1.3, 1.42],
        [1.96, 1.42],
        [1.82, 2.06],
        [1.3, 2.06],
      ],
      0.012,
      GLASS,
      { x: s * 0.838 },
    );
  b.box([0, 1.12, 2.09], [1.2, 0.36, 0.05], { ...BLACK, up: [0, 1, 0.05] });
  frontEnd(b, 2.08, 0.86, 0.86, { ...STEEL, colour: '#c9c9c4' });
  for (const s of SIDES) {
    b.box([s * 1.02, 1.74, 1.98], [0.12, 0.3, 0.06], { ...BLACK, upTo: 1 });
    b.box([s * 0.7, 0.98, -2.34], [0.2, 0.1, 0.04], { kind: KIND.glow, colour: '#c33a2a', upTo: 1 });
  }
  // Laadbak met stalen schotten
  b.box([0, floor - 0.06, -0.72], [1.72, 0.12, 3.2], STEEL);
  for (const s of SIDES) {
    b.box([s * 0.85, floor + 0.2, -0.72], [0.04, 0.4, 3.2], {
      ...STEEL,
      kind: KIND.paint,
      colour: '#8b9096',
    });
    for (const k of [-1.5, -0.5, 0.5, 1.5])
      b.box([s * 0.88, floor + 0.2, -0.72 + k], [0.05, 0.42, 0.07], { ...STEEL, upTo: 0 });
  }
  b.box([0, floor + 0.2, -2.32], [1.72, 0.4, 0.04], { ...STEEL, kind: KIND.paint, colour: '#8b9096' });
  b.box([0, floor + 0.4, 0.88], [1.72, 0.8, 0.05], STEEL);
  loadUp(b, { y: floor, back: -2.2, front: 0.7, half: 0.78, layers: 2, grain: 1.45 });
}

/** Een vrachtdrone: vier rotoren en een kist eronder. Het nulpunt is het midden van zijn lijf. */
function cargoDrone(b: ShapeBuilder): void {
  const white: TubeLook = { kind: KIND.paint, colour: '#e6eaec' };
  b.box([0, 0, 0], [0.5, 0.16, 0.74], { ...white, bevel: 0.35 });
  b.box([0, 0.09, 0.05], [0.3, 0.04, 0.44], { kind: KIND.glow, colour: '#58d3ff', bevel: 0.3 });
  b.box([0, 0, 0.37], [0.2, 0.08, 0.04], { ...GLASS, upTo: 1 });
  ROTORS.forEach((at, i) => {
    b.rod([at[0] * 0.3, 0, at[2] * 0.5], [at[0], at[1] - 0.05, at[2]], 0.032, { ...STEEL, seg: 6 });
    b.rod([at[0], at[1] - 0.09, at[2]], [at[0], at[1] + 0.02, at[2]], 0.055, { ...BLACK, seg: 8, upTo: 1 });
    for (const s of SIDES)
      b.box([at[0] + s * 0.16, at[1] + 0.03, at[2]], [0.3, 0.012, 0.06], {
        kind: KIND.rubber,
        colour: '#4c5257',
        bone: MACHINE.rotor + i,
        bevel: 0,
        up: [0, 1, 0.22],
      });
  });
  // De kist hangt aan twee kabels
  for (const s of SIDES)
    b.rod([s * 0.16, -0.06, 0], [s * 0.2, -0.34, 0], 0.012, { ...BLACK, seg: 4, upTo: 1 });
  b.box([0, -0.56, 0], [0.62, 0.46, 0.7], { kind: KIND.paint, colour: '#d5d8da', bevel: 0.08 });
  b.box([0, -0.52, 0], [0.632, 0.15, 0.712], { kind: KIND.paint, tint: TINT.clothA, bevel: 0 });
}

defineFigure('kar-os', oxCart, false);
defineFigure('kar-paard', wagon, false);
defineFigure('kar-vracht', lorry, false);
defineFigure('kar-truck', truck, false);
defineFigure('kar-drone', cargoDrone, false);
// Stapels goederen op het erf, in drie maten
for (const size of [1, 2, 3])
  defineFigure(
    'stapel' + size,
    b => {
      const half = 0.36 + 0.12 * size,
        long = 0.4 + 0.12 * size;
      loadUp(b, { y: 0, back: -long, front: long, half, layers: size });
    },
    false,
  );
