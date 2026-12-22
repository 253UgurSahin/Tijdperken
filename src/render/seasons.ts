// De seizoenen in beeld: de kleur van bomen, gras en grond, sneeuw, lentebloesem, gevallen blad en natte
// grond. Een nieuw seizoen komt niet ineens: het loopt zacht in tijdens de laatste nacht van het oude
// (zie seasonBlend).
import * as T3 from 'three';
import { store } from '../core/store';
import { seasonBlend, seasonIndex } from '../data/modifiers';
import { hasRule } from '../game/mods';
import { G } from '../game/state';
import { FOL } from './nodes';
import { setScatterLook } from './scatter';
import { TMAT } from './terrain';
import { BARE, BLOSSOM, LEAF_COLOURS } from './treelook';
import { LEAF_LITTER, RAIN_WET, SNOW_COVER, stepWetGround } from './weather';

/** Hoe één seizoen eruitziet. */
interface SeasonLook {
  /** Kleur van het blad per soort boom (zie FOL in nodes.ts). */
  leaves: Record<string, string>;
  /** Hetzelfde voor de echte bomen (zie treelook.ts): twee kleuren, waar elke boom iets tussenin krijgt. */
  trees: Record<string, readonly [string, string]>;
  /** Hoeveel blad er van de bomen gevallen is (0..1). */
  bare: number;
  /** Kleurfilter over de grond en over de grasplukjes. */
  ground: string;
  grass: string;
  /** Hoe strogeel de grasplukjes zijn (0..1). */
  straw: number;
  /** Hoeveel bloemetjes er staan (1 = gewoon, 0 = geen). */
  flowers: number;
  /** Hoeveel sneeuw en hoeveel gevallen blad er ligt (0..1). */
  snow: number;
  litter: number;
}
const GREEN = { oak: '#4a7034', birch: '#74944a', pine: '#365639', pine2: '#40613f', bush: '#48692f' };
// Kleuren van echt blad: veel doffer dan je denkt. Naaldbomen blijven het hele jaar bijna hetzelfde.
const NEEDLES = {
  pine: ['#36503a', '#3f5839'],
  pineTall: ['#334c36', '#3b5438'],
  scots: ['#496041', '#556846'],
} as const;
const SPRING_LEAVES = {
  ...NEEDLES,
  oak: ['#5c7632', '#4f7033'],
  oakWide: ['#547033', '#627b38'],
  birch: ['#759044', '#66853f'],
  birchPair: ['#6f8b40', '#7d964a'],
  poplar: ['#627f3e', '#6f8a46'],
  apple: ['#627c3c', '#59763a'],
  bush: ['#527036', '#5c783c'],
} as const;
const SUMMER_LEAVES = {
  ...NEEDLES,
  oak: ['#46622d', '#3e5c2e'],
  oakWide: ['#415d2d', '#4c6833'],
  birch: ['#5f7c38', '#527236'],
  birchPair: ['#5a7737', '#66813e'],
  poplar: ['#4f6e36', '#59773b'],
  apple: ['#4e6b34', '#476632'],
  bush: ['#446131', '#4d6a37'],
} as const;
const AUTUMN_LEAVES = {
  ...NEEDLES,
  oak: ['#855a30', '#716a34'],
  oakWide: ['#8b5c33', '#785633'],
  birch: ['#ac8f3a', '#938640'],
  birchPair: ['#b2943e', '#a08038'],
  poplar: ['#a9933e', '#8d8644'],
  apple: ['#8c4c33', '#8a6b38'],
  bush: ['#7c4a2c', '#6d6030'],
} as const;
// Lente, zomer, herfst en winter (in de volgorde van seasonIndex)
const SPRING = 0,
  WINTER = 3;
const LOOKS: SeasonLook[] = [
  {
    leaves: GREEN,
    trees: SPRING_LEAVES,
    bare: 0,
    ground: '#ffffff',
    grass: '#ffffff',
    straw: 0,
    flowers: 2.5,
    snow: 0,
    litter: 0,
  },
  {
    leaves: GREEN,
    trees: SUMMER_LEAVES,
    bare: 0,
    ground: '#fff6dc',
    grass: '#f4f0d8',
    straw: 0,
    flowers: 1,
    snow: 0,
    litter: 0,
  },
  {
    leaves: { ...GREEN, oak: '#a0673a', birch: '#b39341' },
    trees: AUTUMN_LEAVES,
    bare: 0.12,
    ground: '#f2e6cc',
    grass: '#e8cf8a',
    straw: 0,
    flowers: 1,
    snow: 0,
    litter: 1,
  },
  // Winter: kale eiken, berken en struiken (de kleur van hout, met sneeuw erop) en donkere naaldbomen
  {
    leaves: { oak: '#8a8079', birch: '#b3aca4', pine: '#4d6a5a', pine2: '#5b7868', bush: '#7a7468' },
    trees: AUTUMN_LEAVES,
    bare: 1,
    ground: '#e4ecf0',
    grass: '#ffffff',
    straw: 1,
    flowers: 0,
    snow: 1,
    litter: 0,
  },
];
// Dezelfde kleuren als three.js-kleuren, één keer omgezet (om elk beeldje te mengen)
const PALETTES = LOOKS.map(look => ({
  leaves: Object.fromEntries(Object.entries(look.leaves).map(([k, c]) => [k, new T3.Color(c)])),
  trees: Object.fromEntries(
    Object.entries(look.trees).map(([k, [one, two]]) => [
      k,
      { one: new T3.Color(one), two: new T3.Color(two) },
    ]),
  ),
  ground: new T3.Color(look.ground),
  grass: new T3.Color(look.grass),
}));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Sneeuw en blad volgen het seizoen met wat vertraging: na EASE_TIME seconden (bij snelheid 1) is ongeveer twee
// derde van het verschil weg. Echte tijd keer de spelsnelheid: zo oogt het bij elke snelheid even vlot.
const EASE_TIME = 7;
let lastGame: unknown = null,
  lastTM = 0,
  lastHours = 0;
const grassTint = new T3.Color();

/** Hoeveel bloesem er is: komt op in de laatste winternacht, staat de hele lente en verwelkt op de laatste dag. */
function blossomAt(now: number, next: number, t: number): number {
  if (now !== SPRING) return next === SPRING ? t : 0;
  if (next === SPRING) return 1;
  return 1 - ((G.clock - 6 + 24) % 24) / 24; // de dag loopt van 6 uur tot 6 uur
}

/** Elk beeldje: kleuren, sneeuw, bloesem en blad bij het seizoen (en de overgang naar het volgende). */
export function applySeason(): void {
  const longWinter = hasRule('longWinter'),
    now = seasonIndex(G.day, longWinter),
    next = seasonIndex(G.day + 1, longWinter),
    t = seasonBlend(G.day, G.clock, longWinter),
    a = LOOKS[now],
    b = LOOKS[next],
    pa = PALETTES[now],
    pb = PALETTES[next];
  // Kleuren: een mengsel van het seizoen van nu en dat van morgen (meestal t = 0: alleen dat van nu)
  for (const k in FOL) FOL[k].color.copy(pa.leaves[k]).lerp(pb.leaves[k], t);
  for (const k in LEAF_COLOURS) {
    LEAF_COLOURS[k].one.copy(pa.trees[k].one).lerp(pb.trees[k].one, t);
    LEAF_COLOURS[k].two.copy(pa.trees[k].two).lerp(pb.trees[k].two, t);
  }
  BARE.value = lerp(a.bare, b.bare, t);
  TMAT.color.copy(pa.ground).lerp(pb.ground, t);
  // De bloemetjes wisselen halverwege de nacht (hun aantal zit in het neerzetten, zie scatter.ts)
  setScatterLook(
    grassTint.copy(pa.grass).lerp(pb.grass, t),
    lerp(a.straw, b.straw, t),
    (t > 0.5 ? b : a).flowers,
  );
  // Sneeuw valt in de nacht en ligt er helemaal als het licht wordt (daarom loopt hij voor op t); bij dooi
  // smelten de laatste plekjes pas in de eerste ochtend van de lente
  const snowWant = lerp(a.snow, b.snow, b.snow > a.snow ? Math.min(1, t * 1.25) : t),
    litterWant = lerp(a.litter, b.litter, t);
  // Speluren sinds het begin (de dag telt om 6 uur verder, dus vanaf 6 uur gerekend loopt dit gelijkmatig door)
  const hours = (G.day - 1) * 24 + ((G.clock - 6 + 24) % 24),
    dt = Math.max(0, store.TM - lastTM),
    // Een nieuw of geladen spel, of een sprong in de tijd: meteen goed, zonder overgang
    jump = G !== lastGame || Math.abs(hours - lastHours) > 1.5;
  lastGame = G;
  lastTM = store.TM;
  lastHours = hours;
  // Regen maakt de grond nat; in de winter is G.rain sneeuw, dan blijft het droog (zie weather.ts)
  const winter = now === WINTER;
  if (jump) {
    RAIN_WET.value = G.rain && !winter ? 1 : 0;
    SNOW_COVER.value = snowWant;
    LEAF_LITTER.value = litterWant;
    setBlossom(now, next, t);
    return;
  }
  // (1 - e^(-dt/tijd): even snel bij 30 en bij 120 beeldjes per seconde)
  const k = 1 - Math.exp((-dt * Math.max(1, G.speed)) / EASE_TIME);
  stepWetGround(dt * Math.max(1, G.speed), !!G.rain, winter);
  SNOW_COVER.value += (snowWant - SNOW_COVER.value) * k;
  LEAF_LITTER.value += (litterWant - LEAF_LITTER.value) * k;
  setBlossom(now, next, t);
}

/** Bloesem, maar niet op bomen die nog onder de sneeuw zitten (in de laatste winternacht smelt die eerst). */
function setBlossom(now: number, next: number, t: number): void {
  BLOSSOM.value = blossomAt(now, next, t) * (1 - SNOW_COVER.value);
}
