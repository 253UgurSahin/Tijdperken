// De 3D-modellen van de legendarische monumenten: zes bijzondere bouwwerken met bewegende en gloeiende delen.
import { clockwork } from './legends/clockwork';
import { dragonRock } from './legends/dragonrock';
import { ghostPool } from './legends/ghostpool';
import { starcrystal } from './legends/starcrystal';
import { swordstone } from './legends/swordstone';
import { treeGround } from './legends/treeground';
import type { ModelFn } from './modeltypes';

/*
 * Net als bij de wonderen staat elk model in het midden van zijn plek (één tegel = 1) en kijkt de camera vanaf
 * de kant van +x en +z: daar staan de voorkanten.
 *
 * Wat beweegt, zit in een eigen groepje met een briefje erop (userData). render/sync.ts leest die briefjes:
 * - spin (+ axis): draait rond, zoveel radialen per seconde (+ from: vanaf een vaste stand, voor tandwielen)
 * - float (+ floatSpeed): zweeft zachtjes op en neer, zoveel tegels
 * - swing (+ swingSpeed): slingert heen en weer, zoveel radialen
 * - hand: de wijzer van een klok, die in zoveel uur rondgaat en de tijd in het spel aanwijst
 * Alles wat niet beweegt wordt samengevoegd tot één vorm (zie mergeStatic in kit.ts).
 */

/** Per legendarisch monument een functie die zijn model bouwt in groep g. */
export const LEGEND_MODELS: Record<string, ModelFn> = {
  // Wereldboom: een oeroude reuzenboom met lantaarns, runenstenen en dwaallichtjes
  worldtree: treeGround,

  // Zwaard in de steen: een gesmeed zwaard in een bemoste rots, in een bundel zacht goud licht
  swordstone,

  // Drakenrots: een levende draak op een rots vol goud
  dragon: dragonRock,

  // Vliegende Hollander: een spookschip dat boven een mistige poel zweeft
  dutchman: ghostPool,

  // Groot Uurwerk: een open klokkentoren waarin je de tandwielen ziet draaien
  clockwork,

  // Sterrenkristal: een zwevende bundel kristallen in gouden ringen
  starcrystal,
};

/** De kleur van de vonkjes die om een monument dwarrelen (zie legendSparkle in sync.ts). */
export const LEGEND_SPARK: Record<string, number> = {
  worldtree: 0x9dffb8,
  swordstone: 0xffe08a,
  dragon: 0xffa040,
  dutchman: 0x7ff0e0,
  clockwork: 0xffd98a,
  starcrystal: 0xb9a6ff,
};
