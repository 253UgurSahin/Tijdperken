// Het Groot Uurwerk: een stenen voet, een ijzeren kooi vol draaiende tandwielen, vier wijzerplaten en een klokkenspel.
import * as T3 from 'three';
import { TAU } from '../../config';
import { turned } from '../goods';
import { beam, openBar, railing, type Spot } from '../ironworks';
import { joined, type Joined } from '../joined';
import { C, GB, M_, type Paint, bx, cy, detail, gCyl, gIco, glowsAtNight, mat, mk, painted } from '../kit';
import type { ModelFn } from '../modeltypes';
import { Wall, pinnacle, placed, quad, type OnWall } from '../wonders/walls';
import { addCog, addEscapeWheel, drivenBy, turningCog, type Cog } from './gearwheel';
import { GOLD, STEEL } from './shared';

// ---- Materialen ----

const STONE = painted('#c6b99f', C.ashlar),
  TRIM = painted('#ddd3bc', C.ashlar),
  IRON = painted('#3c4349', C.dmetal),
  GILT = painted('#d3a340', C.bronze),
  NAVY = '#1f2b4a';
/** Messing. Het gloeit een klein beetje, alsof er lampen in de kooi branden: 's avonds zie je de wielen nog draaien. */
const BRASS = glowsAtNight(mat('#c8923a', { m: 0.6, r: 0.38, e: '#a85a14', ei: 0.1 }), 0.1, 0.5);
/** Melkglas: 's avonds zijn de wijzerplaten van achteren zacht verlicht. */
const OPAL = glowsAtNight(mat('#f1e7cf', { e: '#ffc677', ei: 0.1, r: 0.35 }), 0.1, 1.15);
const NUMERAL = glowsAtNight(mat('#edc05a', { e: '#d08a26', ei: 0.2, r: 0.4 }), 0.2, 0.8);
/** De achterwand van de kooi: donker glas met warm lamplicht erachter. */
const LAMPLIT = glowsAtNight(mat('#2b211a', { e: '#ff8c35', ei: 0.12, r: 0.6 }), 0.12, 0.6);
const HAND = mat('#1b202b', { r: 0.4 });

// ---- Maten ----

/** Van onder naar boven: de vloer van de kooi, de balk erboven, de kroonlijst, de lantaarn en de spits. */
const FLOOR = 0.46,
  BEAM = 1.5,
  CORNICE = 2.28,
  LANTERN = 2.66,
  SPIRE = 3.05,
  TIP = 3.66;
/** Hoe ver de palen van de kooi en de muren van de kop van het midden staan. */
const POST = 0.5,
  WALL = 0.55;
/** Het midden en de straal van een wijzerplaat. */
const DIAL_Y = 1.915,
  DIAL = 0.37;
/** Hoe snel de slinger gaat, en hoeveel tanden het schakelrad heeft: één tand per slag. */
const TICK = 2.6,
  CLICKS = 12;

const SIDES = [0, 1, 2, 3].map(k => (k * Math.PI) / 2);
const CORNERS = [
  [1, 1],
  [1, -1],
  [-1, -1],
  [-1, 1],
] as const;
const near = () => (detail ? 1 : 0);

/** Een vaste vorm met een eigen kleur of materiaal; `fill` bouwt hem één keer (dichtbij en veraf apart). */
function solid(g: T3.Object3D, name: string, look: Paint, fill: (j: Joined) => void): void {
  mk(joined(`uurwerk-${name}-${near()}`, fill), M_(look), g, 0, 0, 0, 1, 1, 1);
}
/** Een muur aan één kant van de toren, `half` van het midden. */
const wallAt = (j: Joined, half: number, y: number, ry: number) =>
  new Wall(j, Math.sin(ry) * half, y, Math.cos(ry) * half, ry);

/** Een dak of spits uit ringen [straal, hoogte], van onder naar boven, met `sides` kanten. */
function ringRoof(
  j: Joined,
  rings: readonly (readonly [number, number])[],
  sides: number,
  turn: number,
): void {
  const corner = (k: number, [r, y]: readonly [number, number]): OnWall => {
    const a = turn + (k / sides) * TAU;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  for (let i = 1; i < rings.length; i++)
    for (let k = 0; k < sides; k++)
      quad(
        j,
        corner(k, rings[i - 1]),
        corner(k + 1, rings[i - 1]),
        corner(k + 1, rings[i]),
        corner(k, rings[i]),
      );
}

// ---- De voet ----

/** Treden en een voet van gehouwen natuursteen, met aan elke kant een nis. Aan de voorkant zit de deur. */
function pedestal(g: T3.Object3D): void {
  const HALF = 0.62,
    LOW = 0.16,
    high = FLOOR - LOW;
  bx(g, 1.9, 0.045, 1.9, C.paving);
  bx(g, 1.62, 0.06, 1.62, TRIM, 0, 0.045, 0);
  bx(g, 1.44, 0.06, 1.44, STONE, 0, 0.105, 0);
  solid(g, 'voet', STONE, j => {
    for (const ry of SIDES)
      wallAt(j, HALF, LOW, ry).arched(
        HALF * 2,
        high,
        { wide: 0.3, foot: 0.03, spring: 0.12, deep: 0.05, steps: detail ? 8 : 3 },
        0.32,
      );
  });
  solid(g, 'voetlijst', TRIM, j => {
    for (const ry of SIDES) {
      const wall = wallAt(j, HALF, LOW, ry);
      wall.ledge(-HALF - 0.04, 0, HALF + 0.04, 0.035, 0.04);
      wall.ledge(-HALF - 0.05, high - 0.045, HALF + 0.05, high, 0.05);
      for (const e of [-1, 1]) wall.ledge(e * 0.55 - 0.07, 0.035, e * 0.55 + 0.07, high - 0.045, 0.028);
      if (!detail) continue;
      wall.ledge(-HALF - 0.03, high - 0.065, HALF + 0.03, high - 0.045, 0.03);
      // Een sierlijst met een sluitsteen om de nis, en een uitgehakt paneel aan weerszijden
      for (const e of [-1, 1]) {
        wall.ledge(e * 0.17 - 0.018, 0.035, e * 0.17 + 0.018, 0.13, 0.02);
        wall.ledge(e * 0.32 - 0.075, 0.07, e * 0.32 + 0.075, 0.22, 0.012);
      }
      wall.ledge(-0.025, 0.235, 0.025, high - 0.06, 0.035);
    }
  });
  bx(g, 1.2, 0.02, 1.2, TRIM, 0, FLOOR - 0.022, 0);
  bx(g, 0.96, 0.02, 0.96, '#3a322b', 0, FLOOR - 0.012, 0);
  // Links in de nis de deur, met een gouden ring; rechts het gouden uithangteken van de uurwerkmaker
  bx(g, 0.24, 0.2, 0.02, C.woodd, 0, LOW + 0.03, HALF - 0.045);
  if (detail) cy(g, 0.012, 0.012, GILT, 0.07, LOW + 0.13, HALF - 0.028, 6);
  if (detail)
    solid(g, 'uithangteken', GILT, j => {
      const wall = wallAt(j, HALF - 0.044, LOW + 0.13, Math.PI / 2),
        at = (a: number, r: number): OnWall => wall.at([Math.cos(a) * r, Math.sin(a) * r, 0]);
      const TEETH = 10;
      for (let k = 0; k < TEETH; k++) {
        const a = (k / TEETH) * TAU,
          step = TAU / TEETH / 4;
        quad(
          j,
          at(a - step * 2, 0.035),
          at(a - step * 2, 0.064),
          at(a + step * 2, 0.064),
          at(a + step * 2, 0.035),
        );
        quad(j, at(a - step, 0.06), at(a - step * 0.7, 0.082), at(a + step * 0.7, 0.082), at(a + step, 0.06));
      }
    });
  // Op elke hoek van het plein een lantaarn
  solid(g, 'lantaarnpalen', IRON, j => {
    for (const [sx, sz] of CORNERS) {
      const [x, z] = [sx * 0.86, sz * 0.86];
      j.add(GB, x, 0.045, z, 0.05, 0.03, 0.05);
      j.add(GB, x, 0.075, z, 0.016, 0.24, 0.016);
      j.add(GB, x, 0.31, z, 0.034, 0.01, 0.034);
      j.add(gCyl(0, 1, 4), x, 0.38, z, 0.042, 0.035, 0.042, Math.PI / 4);
    }
  });
  solid(g, 'lantaarnglas', OPAL, j => {
    for (const [sx, sz] of CORNERS)
      j.add(gCyl(1, 0.7, 4), sx * 0.86, 0.32, sz * 0.86, 0.034, 0.06, 0.034, Math.PI / 4);
  });
}

// ---- De kooi ----

/** Palen van smeedijzer op de hoeken, een boog aan elke kant, en ruiten aan de twee kanten van de camera af. */
function cage(g: T3.Object3D): void {
  const bar = openBar();
  solid(g, 'kooi', IRON, j => {
    for (const [sx, sz] of CORNERS) {
      const [x, z] = [sx * POST, sz * POST];
      j.add(GB, x, FLOOR, z, 0.15, 0.045, 0.15);
      j.add(GB, x, BEAM - 0.05, z, 0.15, 0.05, 0.15);
      if (!detail) {
        j.add(bar, x, FLOOR, z, 0.09, BEAM - FLOOR, 0.09);
        continue;
      }
      const behind = sx + sz < 0; // (de paal die je achterin nauwelijks ziet)
      // Een open paal: vier staanders met kruisjes ertussen
      const post = (k: number, y: number): Spot => {
        const [ex, ez] = CORNERS[k % 4];
        return [x + ex * 0.045, y, z + ez * 0.045];
      };
      const FLOORS = 6,
        level = (f: number) => FLOOR + 0.04 + ((BEAM - 0.09 - FLOOR) * f) / FLOORS;
      for (let k = 0; k < 4; k++) {
        beam(j, post(k, FLOOR), post(k, BEAM), 0.024, bar);
        for (let f = 0; f < FLOORS; f++) {
          beam(j, post(k, level(f)), post(k + 1, level(f + 1)), 0.011, bar);
          if (!behind) beam(j, post(k + 1, level(f)), post(k, level(f + 1)), 0.011, bar);
        }
      }
    }
    for (const ry of SIDES) {
      const wall = wallAt(j, POST, 0, ry),
        rod = (u0: number, v0: number, u1: number, v1: number, thick: number) =>
          beam(j, wall.at([u0, v0, 0]), wall.at([u1, v1, 0]), thick, bar);
      rod(-POST, BEAM - 0.025, POST, BEAM - 0.025, 0.055);
      rod(-POST, FLOOR + 0.02, POST, FLOOR + 0.02, 0.04);
      if (!detail || Math.sin(ry) + Math.cos(ry) < 0) continue;
      // Aan de voorkanten een boog onder de balk: twee ringen met spijltjes, en een krul in elke hoek
      const STEPS = 12,
        arc = (k: number, grow: number): [number, number] => {
          const a = Math.PI * (1 - k / STEPS);
          return [Math.cos(a) * (0.41 + grow), BEAM - 0.33 + Math.sin(a) * (0.24 + grow)];
        };
      for (let k = 0; k < STEPS; k++) {
        rod(...arc(k, 0), ...arc(k + 1, 0), 0.018);
        rod(...arc(k, 0.035), ...arc(k + 1, 0.035), 0.013);
        if (k) rod(...arc(k, 0), ...arc(k, 0.035), 0.009);
      }
      for (const e of [-1, 1])
        for (const [r, u, v] of [
          [0.042, 0.385, BEAM - 0.1],
          [0.024, 0.31, BEAM - 0.075],
        ])
          for (let k = 0; k < 8; k++) {
            const at = (i: number): [number, number] => [
              e * u + Math.cos((i / 8) * TAU) * r,
              v + Math.sin((i / 8) * TAU) * r,
            ];
            rod(...at(k), ...at(k + 1), 0.011);
          }
    }
  });
  // De achterwanden: glas met roeden, waar het lamplicht doorheen schijnt
  const back = POST - 0.06,
    tall = BEAM - FLOOR - 0.05;
  for (const ry of [Math.PI, -Math.PI / 2]) {
    const [sx, sz] = [Math.sin(ry), Math.cos(ry)];
    mk(GB, LAMPLIT, g, sx * back, FLOOR, sz * back, 0.92, tall, 0.012, ry).castShadow = false;
  }
  if (!detail) return;
  solid(g, 'roeden', IRON, j => {
    for (const ry of [Math.PI, -Math.PI / 2]) {
      const wall = wallAt(j, back, FLOOR, ry);
      for (let k = 0; k <= 4; k++)
        beam(j, wall.at([-0.44 + k * 0.22, 0, 0]), wall.at([-0.44 + k * 0.22, tall, 0]), 0.022, bar);
      for (let k = 1; k <= 3; k++)
        beam(j, wall.at([-0.44, (tall * k) / 4, 0]), wall.at([0.44, (tall * k) / 4, 0]), 0.022, bar);
    }
  });
  const r = 0.575,
    fence: [number, number][] = [];
  for (const [k, [sx, sz]] of [...CORNERS, CORNERS[0]].entries()) {
    const [px, pz] = CORNERS[(k + 3) % 4];
    if (k)
      for (let i = 1; i < 6; i++)
        fence.push([(px + ((sx - px) * i) / 6) * r, (pz + ((sz - pz) * i) / 6) * r]);
    fence.push([sx * r, sz * r]);
  }
  railing(g, 'uurwerk', fence, FLOOR, 0.085, IRON);
}

// ---- Het raderwerk ----

/** Een houder aan één kant van de toren: daarin bouwen we alsof je recht op die kant kijkt (x = rechts, y = omhoog). */
function facing(g: T3.Object3D, ry: number): T3.Group {
  const holder = new T3.Group();
  holder.rotation.y = ry;
  g.add(holder);
  return holder;
}
const cogs = (name: string, fill: (j: Joined) => void) => joined(`uurwerk-${name}-${near()}`, fill);
const THICK = 0.045,
  FRONT = 0.4,
  BEHIND = 0.33;

/** Links in beeld: het gaande werk. Het anker laat bij elke slag van de slinger één tand van het schakelrad door. */
function goingTrain(g: T3.Object3D): Cog[] {
  const side = facing(g, 0);
  const escape: Cog = { x: 0, y: BEAM - 0.27, teeth: 16, speed: -TICK / CLICKS, from: 0.1 },
    left = drivenBy(escape, 24, (228 * Math.PI) / 180),
    right = drivenBy(escape, 18, (-48 * Math.PI) / 180);
  turningCog(
    side,
    escape,
    BEHIND,
    cogs('schakelrad', j => {
      addCog(j, 16, 5, THICK);
      addEscapeWheel(j, CLICKS, 0.125, FRONT - BEHIND);
    }),
    BRASS,
  );
  turningCog(
    side,
    left,
    BEHIND,
    cogs('wiel24', j => addCog(j, 24, 6, THICK)),
    BRASS,
  );
  turningCog(
    side,
    right,
    BEHIND,
    cogs('wiel18', j => addCog(j, 18, 5, THICK)),
    BRASS,
  );

  // Het anker: een boogje met twee haken, dat meewipt met de slinger
  const pivot = BEAM - 0.1,
    anchor = new T3.Group();
  anchor.position.set(0, pivot, FRONT + 0.012);
  Object.assign(anchor.userData, { swing: 0.13, swingSpeed: TICK });
  const claw = cogs('anker', j => {
    const reach = pivot - escape.y;
    for (const e of [-1, 1]) {
      beam(j, [0, 0.01, 0], [e * 0.06, -0.022, 0], 0.022);
      beam(j, [e * 0.06, -0.022, 0], [e * 0.105, -reach * 0.5, 0], 0.017);
      beam(j, [e * 0.108, -reach * 0.46, 0], [e * 0.078, -reach * 0.6, 0], 0.015);
    }
    j.add(gCyl(1, 1, 8), 0, 0, -0.02, 0.024, 0.05, 0.024, 0, Math.PI / 2);
  });
  mk(claw, STEEL, anchor, 0, 0, 0, 1, 1, 1).castShadow = false;
  side.add(anchor);

  // De slinger: een stalen stang met een zware, glanzende schijf
  const pendulum = new T3.Group();
  pendulum.position.set(0, pivot, FRONT + 0.06);
  Object.assign(pendulum.userData, { swing: 0.2, swingSpeed: TICK });
  const LONG = pivot - FLOOR - 0.2;
  const rod = cogs('stang', j => {
    j.add(openBar(), 0, -LONG, 0, 0.014, LONG + 0.02, 0.014);
    j.add(GB, 0, -LONG - 0.155, 0, 0.022, 0.03, 0.022);
  });
  mk(rod, STEEL, pendulum, 0, 0, 0, 1, 1, 1);
  const bob = turned(
    'uurwerk-slinger',
    [
      [0, -0.2],
      [0.88, -0.16],
      [1, 0],
      [0.9, 0.17],
      [0.78, 0.13],
      [0.7, 0.2],
      [0.25, 0.3],
      [0, 0.32],
    ],
    detail ? 18 : 10,
  );
  mk(bob, GOLD, pendulum, 0, -LONG, 0, 0.12, 0.12, 0.12).rotation.x = Math.PI / 2;
  side.add(pendulum);
  return [escape, left, right];
}

/** Rechts in beeld: het slagwerk, met een groot wiel dat via een klein rondsel steeds snellere wielen aandrijft. */
function strikingTrain(g: T3.Object3D): Cog[] {
  const side = facing(g, Math.PI / 2);
  const great: Cog = { x: 0.06, y: 0.84, teeth: 32, speed: -0.3, from: 0.2 },
    pinion = drivenBy(great, 12, (130 * Math.PI) / 180),
    second: Cog = { ...pinion, teeth: 22 },
    small = drivenBy(second, 14, (9 * Math.PI) / 180);
  turningCog(
    side,
    great,
    FRONT,
    cogs('wiel32', j => addCog(j, 32, 7, THICK)),
    BRASS,
  );
  turningCog(
    side,
    pinion,
    FRONT,
    cogs('wiel12', j => {
      addCog(j, 12, 0, THICK);
      addCog(j, 22, 6, THICK, BEHIND - FRONT);
    }),
    BRASS,
  );
  turningCog(
    side,
    small,
    BEHIND,
    cogs('wiel14', j => addCog(j, 14, 4, THICK)),
    BRASS,
  );
  return [great, pinion, small];
}

/** De assen van de wielen, met de ijzeren balkjes waar ze in draaien. */
function arbors(g: T3.Object3D, trains: Cog[][]): void {
  if (!detail) return;
  solid(g, 'assen', IRON, j => {
    trains.forEach((train, k) => {
      const wall = wallAt(j, 0, 0, SIDES[k]);
      for (const { x, y } of train) {
        beam(j, wall.at([x, y, -POST + 0.07]), wall.at([x, y, FRONT + 0.035]), 0.02);
        beam(j, wall.at([-POST, y, 0.24]), wall.at([POST, y, 0.24]), 0.026, openBar());
      }
    });
  });
}

// ---- De kop met de wijzerplaten ----

/** Elk Romeins cijfer bestaat uit streepjes: [x onder, x boven] als deel van de breedte van de letter. */
const STROKES: Record<string, [number, number][]> = {
  I: [[0.5, 0.5]],
  V: [
    [0.5, 0.05],
    [0.5, 0.95],
  ],
  X: [
    [0.05, 0.95],
    [0.95, 0.05],
  ],
};
const HOURS = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** De twaalf Romeinse cijfers in een ring, met de voet naar het midden, en streepjes voor de minuten. */
function numerals(j: Joined): void {
  const [low, high] = [DIAL * 0.755, DIAL * 0.92];
  // Een streepje van (u0, r0) naar (u1, r1), gedraaid naar uur of minuut a
  const stroke = (a: number, u0: number, r0: number, u1: number, r1: number, wide: number) => {
    const at = (u: number, r: number): OnWall => [
      Math.sin(a) * r + Math.cos(a) * u,
      Math.cos(a) * r - Math.sin(a) * u,
      0,
    ];
    quad(j, at(u0 - wide, r0), at(u0 + wide, r0), at(u1 + wide, r1), at(u1 - wide, r1));
  };
  HOURS.forEach((text, hour) => {
    const a = (hour / 12) * TAU;
    if (!detail) {
      stroke(a, 0, low, 0, high, hour % 3 ? 0.009 : 0.018);
      return;
    }
    const wide = (letter: string) => (letter === 'I' ? 0.017 : 0.036);
    let u = -[...text].reduce((sum, letter) => sum + wide(letter), 0) / 2;
    for (const letter of text) {
      for (const [foot, top] of STROKES[letter])
        stroke(a, u + foot * wide(letter), low, u + top * wide(letter), high, 0.0042);
      u += wide(letter);
    }
  });
  if (detail)
    for (let m = 0; m < 60; m++) if (m % 5) stroke((m / 60) * TAU, 0, DIAL * 0.945, 0, DIAL * 0.975, 0.0022);
}

/** Een wijzer: smal bij het midden, een blad in het midden en een spitse punt. */
const handShape = (name: string, long: number, wide: number) =>
  cogs(name, j => {
    const line: [number, number][] = [
      [-long * 0.24, wide * 0.75],
      [-long * 0.14, wide * 0.3],
      [long * 0.5, wide * 0.36],
      [long * 0.68, wide],
      [long, 0.0015],
    ];
    for (let k = 1; k < line.length; k++) {
      const [y0, w0] = line[k - 1],
        [y1, w1] = line[k];
      quad(j, [-w0, y0, 0], [w0, y0, 0], [w1, y1, 0], [-w1, y1, 0]);
    }
  });

/** De wijzerplaat aan één kant: een gouden rand, een blauwe ring met gouden cijfers, en melkglas in het midden. */
function dial(g: T3.Object3D, ry: number): void {
  const out = WALL + 0.012,
    round = detail ? 32 : 14,
    disc = joined('uurwerk-schijf' + round, j => j.add(new T3.CircleGeometry(1, round), 0, 0, 0));
  placed(g, 0, DIAL_Y, 0, ry, part => {
    mk(disc, mat(NAVY), part, 0, 0, out + 0.004, DIAL, DIAL, 1);
    mk(disc, OPAL, part, 0, 0, out + 0.009, DIAL * 0.71, DIAL * 0.71, 1);
    mk(joined(`uurwerk-cijfers-${near()}`, numerals), NUMERAL, part, 0, 0, out + 0.012, 1, 1, 1);
    const rim = turned(
      'uurwerk-rand',
      [
        [1.14, -0.05],
        [1.14, 0.04],
        [1.08, 0.06],
        [1.03, 0.1],
        [0.98, 0.02],
      ],
      round,
    );
    const frame = [mk(rim, mat(GILT), part, 0, 0, out, DIAL, DIAL, DIAL)];
    if (detail) {
      const inner = turned(
        'uurwerk-binnenrand',
        [
          [0.745, 0.028],
          [0.705, 0.036],
        ],
        round,
      );
      frame.push(mk(inner, mat(GILT), part, 0, 0, out, DIAL, DIAL, DIAL));
    }
    frame.push(mk(gCyl(0.6, 1, 10), mat(GILT), part, 0, 0, out + 0.01, 0.022, 0.03, 0.022));
    for (const o of frame) o.rotation.x = Math.PI / 2;
  });
  // De wijzers staan op de tijd in het spel (zie sync.ts); in een voorbeeld op tien over tien
  const side = facing(g, ry);
  for (const [name, turnsIn, long, wide, lift] of [
    ['kleine wijzer', 12, DIAL * 0.5, 0.02, 0.018],
    ['grote wijzer', 1, DIAL * 0.78, 0.013, 0.024],
  ] as const) {
    const hand = new T3.Group();
    hand.position.set(0, DIAL_Y, out + lift);
    hand.rotation.z = (-(10 + 1 / 6) / turnsIn) * TAU;
    hand.userData.hand = turnsIn;
    mk(handShape(name, long, wide), HAND, hand, 0, 0, 0, 1, 1, 1).castShadow = false;
    side.add(hand);
  }
}

/** De stenen kop: vier muren met pilasters op de hoeken, lijsten met blokjes eronder, en een puntgevel boven elke plaat. */
function head(g: T3.Object3D): void {
  const foot = BEAM + 0.05,
    tall = CORNICE - foot;
  solid(g, 'kop', STONE, j => {
    for (const ry of SIDES) {
      const wall = wallAt(j, WALL, foot, ry);
      wall.flat(-WALL, 0, WALL, tall);
      // De puntgevel
      wall.face(
        [-0.3, tall + 0.05, 0.02],
        [0.3, tall + 0.05, 0.02],
        [0, tall + 0.3, 0.02],
        [0, tall + 0.3, 0.02],
      );
    }
  });
  solid(g, 'koplijst', TRIM, j => {
    for (const ry of SIDES) {
      const wall = wallAt(j, WALL, foot, ry);
      wall.ledge(-WALL - 0.07, -0.05, WALL + 0.07, 0, 0.07);
      wall.ledge(-WALL - 0.03, 0, WALL + 0.03, 0.025, 0.035);
      wall.ledge(-WALL - 0.08, tall, WALL + 0.08, tall + 0.05, 0.085);
      for (const e of [-1, 1]) wall.ledge(e * 0.52 - 0.055, 0.025, e * 0.52 + 0.055, tall, 0.03);
      // De schuine randen van de puntgevel
      for (const e of [-1, 1])
        beam(j, wall.at([e * 0.34, tall + 0.055, 0.03]), wall.at([0, tall + 0.335, 0.03]), 0.05);
      if (!detail) continue;
      for (let k = 0; k < 11; k++) {
        const u = -WALL + 0.04 + (k * (2 * WALL - 0.08)) / 10;
        wall.ledge(u - 0.02, tall - 0.035, u + 0.02, tall, 0.05);
      }
      // Hoekstukken tussen de ronde plaat en de vierkante muur
      for (const [eu, ev] of CORNERS)
        wall.ledge(
          eu * 0.4 - 0.045,
          DIAL_Y - foot + ev * 0.33 - 0.045,
          eu * 0.4 + 0.045,
          DIAL_Y - foot + ev * 0.33 + 0.045,
          0.01,
        );
    }
    for (const [sx, sz] of CORNERS) pinnacle(j, sx * 0.565, CORNICE + 0.05, sz * 0.565, 0.082);
  });
  solid(g, 'goud', GILT, j => {
    for (const [sx, sz] of CORNERS)
      j.add(gIco(near()), sx * 0.565, CORNICE + 0.5, sz * 0.565, 0.026, 0.026, 0.026);
    for (const ry of SIDES) {
      const wall = wallAt(j, WALL, CORNICE, ry);
      const [x, y, z] = wall.at([0, 0.375, 0.03]);
      j.add(gIco(near()), x, y, z, 0.026, 0.034, 0.026);
      if (!detail) continue;
      // Een zonnetje in de puntgevel: een schijf met stralen, plat op de muur
      const ray = (a: number, r: number): OnWall => wall.at([Math.cos(a) * r, 0.13 + Math.sin(a) * r, 0.026]);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU,
          half = TAU / 24;
        quad(j, wall.at([0, 0.13, 0.03]), ray(a - half, 0.04), ray(a, 0.043), ray(a + half, 0.04));
        quad(
          j,
          ray(a - half * 0.6, 0.046),
          ray(a, k % 2 ? 0.07 : 0.085),
          ray(a + half * 0.6, 0.046),
          ray(a, 0.046),
        );
      }
    }
  });
  for (const ry of SIDES) dial(g, ry);
}

// ---- Het dak, de lantaarn met klokken en de spits ----

/** De vorm van een klok, met de rand naar buiten gebogen: 1 hoog en 1 breed. */
const bellShape = (sides: number) =>
  turned(
    'uurwerk-klok',
    [
      [0.5, 0],
      [0.38, 0.22],
      [0.3, 0.6],
      [0.2, 0.9],
      [0, 0.97],
    ],
    sides,
  );

function top(g: T3.Object3D): void {
  const quarter = Math.PI / 4;
  solid(g, 'daken', C.slate, j => {
    // Het onderste dak loopt hol op naar de lantaarn
    const foot = CORNICE + 0.045,
      rise = LANTERN - foot;
    ringRoof(
      j,
      (
        [
          [0.63, 0],
          [0.5, 0.18],
          [0.4, 0.45],
          [0.33, 0.75],
          [0.3, 1],
        ] as const
      ).map(([half, t]) => [half * Math.SQRT2, foot + rise * t] as const),
      4,
      quarter,
    );
    // De daakjes achter de puntgevels
    for (const ry of SIDES) {
      const wall = wallAt(j, WALL, CORNICE + 0.05, ry);
      for (const e of [-1, 1]) {
        const low: OnWall = [e * 0.31, 0, 0.02],
          lowBack: OnWall = [e * 0.31, 0, -0.3],
          ridge: OnWall = [0, 0.3, 0.02],
          ridgeBack: OnWall = [0, 0.3, -0.3];
        if (e > 0) wall.face(low, lowBack, ridgeBack, ridge);
        else wall.face(lowBack, low, ridge, ridgeBack);
      }
    }
    // De spits: achthoekig, onderaan uitlopend
    ringRoof(
      j,
      [
        [0.315, SPIRE],
        [0.23, SPIRE + 0.07],
        [0.16, SPIRE + 0.2],
        [0.085, SPIRE + 0.42],
        [0.012, TIP],
      ],
      8,
      quarter / 2,
    );
  });
  // De lantaarn: acht zuiltjes met boogjes, waar de klokken in hangen
  const R = 0.24;
  bx(g, 0.66, 0.035, 0.66, TRIM, 0, LANTERN - 0.02, 0);
  cy(g, 0.3, 0.03, TRIM, 0, LANTERN + 0.012, 0, 8);
  cy(g, 0.295, 0.04, TRIM, 0, SPIRE - 0.035, 0, 8);
  solid(g, 'lantaarn', TRIM, j => {
    const high = SPIRE - LANTERN - 0.07;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + quarter / 2,
        [x, z] = [Math.sin(a) * R, Math.cos(a) * R];
      j.add(GB, x, LANTERN + 0.04, z, 0.042, high, 0.042, a);
      if (!detail) continue;
      j.add(GB, x, LANTERN + 0.04, z, 0.06, 0.03, 0.06, a);
      const next = a + TAU / 8,
        at = (t: number): Spot => {
          const [ex, ez] = [Math.sin(next) * R, Math.cos(next) * R];
          return [
            x + (ex - x) * t,
            LANTERN + 0.04 + high * (0.68 + 0.27 * Math.sin(Math.PI * t)),
            z + (ez - z) * t,
          ];
        };
      for (let i = 0; i < 4; i++) beam(j, at(i / 4), at((i + 1) / 4), 0.02, openBar());
    }
  });
  // Het klokkenspel: een krans kleine klokjes, en één grote klok die zachtjes luidt
  if (detail)
    solid(g, 'klokjes', GILT, j => {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        j.add(bellShape(7), Math.sin(a) * 0.215, LANTERN + 0.22, Math.cos(a) * 0.215, 0.07, 0.066, 0.07);
      }
    });
  const bell = new T3.Group();
  bell.position.set(0, SPIRE - 0.05, 0);
  bell.rotation.y = -quarter;
  Object.assign(bell.userData, { swing: 0.16, swingSpeed: TICK / 2 });
  mk(bellShape(detail ? 16 : 8), GOLD, bell, 0, -0.24, 0, 0.25, 0.22, 0.25).castShadow = false;
  g.add(bell);
  windVane(g);
}

/** Een gouden bol met een haan erop, die meedraait met de wind. */
function windVane(g: T3.Object3D): void {
  solid(g, 'bol', GILT, j => {
    j.add(gIco(detail ? 2 : 1), 0, TIP + 0.01, 0, 0.042, 0.042, 0.042);
    j.add(gCyl(1, 1, 6), 0, TIP, 0, 0.007, 0.27, 0.007);
    if (!detail) return;
    for (const a of [0, Math.PI / 2]) j.add(GB, 0, TIP + 0.095, 0, 0.17, 0.007, 0.007, a);
  });
  // (de haan staat in een gekantelde houder: slingeren gaat om de z-as, en die wijst hier omhoog)
  const holder = new T3.Group(),
    vane = new T3.Group();
  holder.position.set(0, TIP + 0.16, 0);
  holder.rotation.set(-Math.PI / 2, 0, Math.PI / 5);
  Object.assign(vane.userData, { swing: 0.45, swingSpeed: 0.4 });
  const cock = cogs('haan', j => {
    const outline: [number, number][] = [
      [0.085, 0.075],
      [0.055, 0.105],
      [0.03, 0.075],
      [-0.03, 0.045],
      [-0.075, 0.115],
      [-0.115, 0.075],
      [-0.085, 0.02],
      [-0.03, -0.005],
      [0.03, 0.005],
      [0.055, 0.055],
    ];
    outline.forEach(([x0, y0], k) => {
      const [x1, y1] = outline[(k + 1) % outline.length];
      j.triangle([0, 0.035, 0.004, x1, y1, 0.004, x0, y0, 0.004], [0, 0, 1]);
      j.triangle([0, 0.035, -0.004, x0, y0, -0.004, x1, y1, -0.004], [0, 0, -1]);
    });
    j.add(GB, 0, -0.022, 0, 0.27, 0.008, 0.008);
    j.add(gCyl(0, 1, 4), 0.13, -0.018, 0, 0.02, 0.05, 0.02, 0, 0, -Math.PI / 2);
  });
  mk(cock, GOLD, vane, 0, 0, 0, 1, 1, 1).rotation.x = Math.PI / 2;
  holder.add(vane);
  g.add(holder);
}

export const clockwork: ModelFn = g => {
  pedestal(g);
  cage(g);
  arbors(g, [goingTrain(g), strikingTrain(g)]);
  head(g);
  top(g);
};
