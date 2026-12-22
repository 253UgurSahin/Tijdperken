// De 3D-modellen van de legendarische monumenten: zes bijzondere bouwwerken met bewegende en gloeiende delen.
import * as T3 from 'three';
import { TAU } from '../config';
import { M_, bx, cy, gCyl, gDod, gOct, gTorus, mergeStatic, mk, sp } from './kit';
import { clockwork } from './legends/clockwork';
import { dragonRock } from './legends/dragonrock';
import { ghostPool } from './legends/ghostpool';
import { starcrystal } from './legends/starcrystal';
import { treeGround } from './legends/treeground';
import { GOLD, RUBY, STEEL, SUNGLOW, dissolve, lightMaterial, lightShaft } from './legends/shared';
import type { ModelFn } from './modeltypes';
import { wobble } from './wondermodels';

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

// ---- Hulpjes ----

const SUNBEAM = lightMaterial('#fff0b8', '#ffc94d', 0.2);

/** Een kei: een hoekige steen op (x, y, z), met zijn eigen maat en draaiing. */
function boulder(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  turn: number,
  c: string,
) {
  const o = mk(gDod(), M_(c), g, x, y, z, sx, sy, sz);
  o.rotation.y = turn;
  return o;
}

// ---- De monumenten ----

/** Per legendarisch monument een functie die zijn model bouwt in groep g. */
export const LEGEND_MODELS: Record<string, ModelFn> = {
  // Wereldboom: een oeroude reuzenboom met lantaarns, runenstenen en dwaallichtjes
  worldtree: treeGround,

  swordstone(g) {
    // Zwaard in de steen: een glanzend zwaard in een rotsblok, in een bundel gouden licht
    mk(gCyl(0.8, 1, 12), M_('#6b8a45'), g, 0, 0, 0, 0.47, 0.06, 0.47);
    boulder(g, 0, 0.2, 0, 0.3, 0.22, 0.26, 0.4, '#8b8c88');
    boulder(g, -0.21, 0.1, 0.14, 0.14, 0.1, 0.12, 1.1, '#7b7c79');
    boulder(g, 0.22, 0.09, -0.13, 0.12, 0.09, 0.13, 2.0, '#9a9b96');
    sp(g, 0.1, '#6f8546', -0.08, 0.37, 0.1, 0, 0.3);
    // Bloemen in het gras eromheen
    const PETALS = ['#e6d24a', '#e58fb0', '#f2f2ee'];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU + 0.4,
        r = 0.36 + wobble(k) * 0.06;
      sp(g, 0.022, PETALS[k % 3], Math.cos(a) * r, 0.08, Math.sin(a) * r);
    }
    // Het zwaard: recht gebouwd, en dan als geheel schuin in de rots gezet met de platte kant naar de camera
    const sword = new T3.Group();
    sword.position.set(0.02, 0.3, 0.02);
    sword.rotation.set(0.07, Math.PI / 4, -0.15, 'YXZ');
    bx(sword, 0.058, 0.52, 0.016, STEEL);
    bx(sword, 0.014, 0.5, 0.022, '#aab4bf', 0, 0.01, 0);
    bx(sword, 0.24, 0.036, 0.05, GOLD, 0, 0.52, 0);
    for (const side of [-1, 1]) sp(sword, 0.028, GOLD, side * 0.12, 0.538, 0);
    cy(sword, 0.02, 0.14, '#5a2f22', 0, 0.556, 0, 6);
    sp(sword, 0.036, GOLD, 0, 0.72, 0, 1);
    mk(gOct(), RUBY, sword, 0, 0.538, 0.03, 0.022, 0.022, 0.012);
    dissolve(g, sword);
    // De lichtbundel uit de hemel, en een gouden krans die langzaam om het gevest draait
    lightShaft(g, 0.02, 0.32, 0.02, 0.17, 0.035, 2.7, SUNBEAM);
    const halo = new T3.Group();
    halo.position.set(0.04, 0.98, 0.04);
    halo.userData.spin = 0.8;
    halo.userData.float = 0.05;
    mk(gTorus(0.2, 0.012, 5, 20), SUNGLOW, halo, 0, 0, 0, 1, 1, 1).rotation.x = Math.PI / 2;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU;
      sp(halo, 0.026, SUNGLOW, Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, 1);
    }
    g.add(mergeStatic(halo));
  },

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
