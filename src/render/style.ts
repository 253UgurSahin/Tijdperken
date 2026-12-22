// Hoe echt of hoe getekend het spel eruitziet: de knoppen daarvoor staan hier bij elkaar.

/*
 * Een spel hoeft geen foto te zijn. Te veel echte korrels, donkere hoeken en harde schaduwen maken het beeld druk en
 * grauw, en dan vallen de mensen en gebouwen weg waar het om gaat. Daarom een middenweg: je herkent hout, riet en steen,
 * maar de kleuren zijn helder en rustig.
 *
 * Hoeveel je van elke foto ziet (gras, riet, baksteen, ...) staat per materiaal in src/data/materials.ts, bij `photo`.
 */
export const STYLE = {
  /** Hoe diep voegen, naden en bobbels lijken (1 = zoals in het echt, 0 = glad). */
  relief: 0.6,
  /** Hoe donker het binnenste van een boom is (1 = zoals in het echt, 0 = overal even licht). */
  leafShadow: 0.62,
  /** Hoe donker hoeken en dakranden worden (alleen op Hoog; 1 = zoals in het echt). */
  corners: 0.55,
  /** Het hele beeld: hoe licht, hoeveel verschil tussen licht en donker, en hoe kleurig (1 = zoals een gewone foto). */
  brightness: 0.92,
  contrast: 1.17,
  colour: 1.26,
  /** Hoeveel licht er in de schaduw valt (1 = zoals op een heldere dag buiten). */
  shadowLight: 1.3,
  /** Hoe groot een hoofd en handen zijn (1 = zoals een echt mens). Iets groter herken je van boven veel beter. */
  headSize: 1.24,
  handSize: 1.2,
};
