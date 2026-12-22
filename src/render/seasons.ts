// De seizoenen in beeld: de kleur van bomen, gras en grond, sneeuw, lentebloesem, gevallen blad en natte
// grond. Een nieuw seizoen komt niet ineens: het loopt zacht in tijdens de laatste nacht van het oude
// (zie seasonBlend).
import * as T3 from 'three';
import { store } from '../core/store';
import { seasonBlend, seasonIndex } from '../data/modifiers';
import { hasRule } from '../game/mods';
import { G } from '../game/state';
import { setScatterLook } from './scatter';
import { TMAT } from './terrain';
import { BARE, BLOSSOM, LEAF_COLOURS } from './treelook';
import { LEAF_LITTER, RAIN_WET, SNOW_COVER, stepWetGround } from './weather';

/** Hoe één seizoen eruitziet. */
interface SeasonLook {
  /** De kleur van het blad per soort boom (zie treelook.ts): twee kleuren, waar elke boom iets tussenin krijgt. */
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
// De kleuren van het blad: iets frisser dan in het echt, dat oogt vriendelijker. Naaldbomen blijven het hele jaar bijna
// hetzelfde.
const NEEDLES = {
  pine: ['#3d5f38', '#486a3a'],
  pineTall: ['#395a35', '#436438'],
  scots: ['#55733f', '#617c45'],
} as const;
// (in de winter een stuk donkerder en grijzer: anders lijken ze felgroen naast al die sneeuw)
const WINTER_NEEDLES = {
  pine: ['#2e4234', '#354a37'],
  pineTall: ['#2b3f32', '#324635'],
  scots: ['#3d4c38', '#47543b'],
} as const;
const SPRING_LEAVES = {
  ...NEEDLES,
  oak: ['#6a9237', '#5b8a38'],
  oakWide: ['#618a38', '#70963d'],
  birch: ['#86ab4b', '#769f45'],
  birchPair: ['#80a647', '#90b152'],
  poplar: ['#729b45', '#80a64d'],
  apple: ['#719843', '#679141'],
  bush: ['#5f893c', '#6b9543'],
} as const;
const SUMMER_LEAVES = {
  ...NEEDLES,
  oak: ['#527a32', '#497333'],
  oakWide: ['#4c7432', '#587f38'],
  birch: ['#6d943f', '#5f883c'],
  birchPair: ['#678e3e', '#759a46'],
  poplar: ['#5b863d', '#678f42'],
  apple: ['#5b833b', '#537e38'],
  bush: ['#507637', '#5a803d'],
} as const;
const AUTUMN_LEAVES = {
  ...NEEDLES,
  oak: ['#9c6433', '#837a38'],
  oakWide: ['#a36636', '#8d6438'],
  birch: ['#c9a640', '#ab9c48'],
  birchPair: ['#cfac44', '#b99540'],
  poplar: ['#c5aa45', '#a49c4c'],
  apple: ['#a55536', '#a27c3e'],
  bush: ['#90532f', '#7f7036'],
} as const;
// Lente, zomer, herfst en winter (in de volgorde van seasonIndex)
const SPRING = 0,
  WINTER = 3;
const LOOKS: SeasonLook[] = [
  {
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
    trees: { ...AUTUMN_LEAVES, ...WINTER_NEEDLES },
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
