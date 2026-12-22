// Hoeveel mensen er hoogstens in een dorp wonen, en hoeveel plek er vrij blijft voor soldaten. Puur.

/** Meer inwoners (dorpelingen en soldaten samen) krijgt een speler nooit, ook niet met meer woningen. */
export const MOST_PEOPLE = 200;
/** Staat er een kazerne, dan houdt het stamhuis dit deel van alle plekken vrij voor soldaten. */
export const KEPT_FOR_SOLDIERS = 0.25;

/** Zoveel dorpelingen traint het stamhuis hoogstens uit zichzelf, als er `places` plekken zijn. */
export const villagersFor = (places: number, hasBarracks: boolean): number =>
  hasBarracks ? Math.ceil(places * (1 - KEPT_FOR_SOLDIERS)) : places;

/** Zitten er zoveel mensen zonder werk bij het vuur, dan traint het stamhuis er vanzelf geen meer bij. */
export const ENOUGH_WITHOUT_WORK = 2;
