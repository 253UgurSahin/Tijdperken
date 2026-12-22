// Het plaatje met blad, naalden, kale takken en schors waaruit de echte bomen bestaan, en het laden daarvan.
import * as T3 from 'three';

/**
 * De vakken van het plaatje (4 bij 4, van linksboven naar rechtsonder). Dezelfde volgorde als VAKKEN in
 * scripts/textures/maak_bomen.py.
 */
export const CELL = {
  oakA: 0,
  oakB: 1,
  birchA: 2,
  birchB: 3,
  spruceA: 4,
  spruceB: 5,
  pine: 6,
  bush: 7,
  bareA: 8,
  bareB: 9,
  blossom: 10,
  dense: 11,
  barkOak: 12,
  barkBirch: 13,
  barkPine: 14,
  grass: 15,
} as const;
/** Zoveel vakken staan er naast elkaar, en zoveel pixels is het plaatje breed. */
export const CELLS_WIDE = 4,
  ATLAS_SIZE = 1024;

/** Voor de shaders: het plaatje (leeg tot het geladen is). */
export const TREE_ATLAS = { value: new T3.Texture() };

let asked = false,
  ready = false,
  trouble = false;
/** Zijn de echte bomen klaar om getekend te worden? */
export const treesReady = (): boolean => ready;
/** Moet het laadscherm nog op de bomen wachten? (Niet als ze niet nodig zijn, of als het laden hapert.) */
export const treesLoading = (): boolean => asked && !ready && !trouble;

/**
 * Haal het plaatje op (één keer). Is het binnen, dan roepen we `done` aan. Zolang dat niet zo is, en als het niet lukt,
 * staan de eenvoudige bomen er.
 */
export function loadTreeAtlas(done: () => void): void {
  if (asked) return;
  asked = true;
  const fetchIt = async (triesLeft: number): Promise<void> => {
    try {
      const answer = await fetch(new URL('textures/bomen.webp', document.baseURI).href);
      if (!answer.ok) throw new Error('bomen.webp: ' + answer.status);
      // (kleuren niet omrekenen en niet vermengen met de doorzichtigheid: anders krijgt blad een donkere rand)
      const image = await createImageBitmap(await answer.blob(), {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none',
      });
      const t = new T3.Texture(image as unknown as HTMLImageElement);
      t.flipY = false;
      t.minFilter = T3.LinearMipmapLinearFilter;
      t.anisotropy = 4;
      t.needsUpdate = true;
      TREE_ATLAS.value = t;
      ready = true;
      done();
    } catch {
      trouble = true;
      if (triesLeft > 1) setTimeout(() => void fetchIt(triesLeft - 1), 2500);
    }
  };
  void fetchIt(3);
}
