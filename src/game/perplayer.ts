// Wat de regels per speler onthouden: zijn licht, zijn stroom, zijn wegennet, zijn bonussen, ...
//
// Die uitkomsten staan in gewone variabelen van hun eigen bestand, want zo zijn ze snel en makkelijk te lezen.
// Is een andere speler aan de beurt (zie asPlayer in game/players.ts), dan wisselen we ze om. Zie het als een
// ladekast: de la van de ene speler gaat dicht en die van de andere open. Alleen spelen? Dan blijft er één la open.

interface Drawer<T> {
  /** Een lege la, voor een nieuw spel. */
  fresh: () => T;
  /** Wat er nu in de variabelen staat. */
  take: () => T;
  /** Zet dit in de variabelen. */
  put: (contents: T) => void;
}

const drawers: Drawer<unknown>[] = [];

/** Meld aan wat een bestand per speler onthoudt. */
export function ownPerPlayer<T>(drawer: Drawer<T>): void {
  drawers.push(drawer as Drawer<unknown>);
}

/** Alle laden leeg, zoals bij het begin van een spel. */
export const freshDrawers = (): unknown[] => drawers.map(d => d.fresh());
/** Alles wat er nu openligt. */
export const takeDrawers = (): unknown[] => drawers.map(d => d.take());
/** Leg dit open. */
export function putDrawers(contents: unknown[]): void {
  for (let k = 0; k < drawers.length; k++) drawers[k].put(contents[k]);
}
