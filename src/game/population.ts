// Wie er nog bij kan in je dorp, en wanneer het stamhuis vanzelf een dorpeling traint.
import { AGE_UP } from '../data/ages';
import { ENOUGH_WITHOUT_WORK, MOST_PEOPLE, villagersFor } from '../data/population';
import { popCap, popNow } from './entities';
import { G } from './state';

/** Hoeveel mensen er nog bij kunnen, dorpelingen en soldaten samen. */
const freePlaces = (): number => Math.max(0, popCap() - popNow());
/** Hoeveel mensen je nog mist voor het volgende tijdperk. */
const missingForNextAge = (): number => Math.max(0, (AGE_UP[G.age + 1]?.pop ?? 0) - popNow());

/** Waarom er nu niemand bij kan. Leeg als er plek is. */
export function noRoomText(): string {
  if (freePlaces()) return '';
  return popCap() < MOST_PEOPLE
    ? 'Geen plek: bouw eerst een woning'
    : `Je dorp is vol: hoogstens ${MOST_PEOPLE} inwoners`;
}

/** Hoeveel dorpelingen het stamhuis nog wil. Met een kazerne blijft er ook plek over voor soldaten. */
export function villagersToCome(): number {
  const hasBarracks = G.bs.some(b => b.done && b.type === 'barracks'),
    wanted = villagersFor(popCap(), hasBarracks) - G.vs.length;
  // Het volgende tijdperk gaat voor op plek voor soldaten: anders zou je kunnen vastzitten
  return Math.min(freePlaces(), Math.max(0, wanted, missingForNextAge()));
}
/** Is er voor niemand meer werk? Dan staan er mensen bij het vuur te wachten (zie game/rest.ts). */
export const nothingToDo = (): boolean =>
  G.vs.filter(v => v.on === 'rest' && v.job === 'auto').length >= ENOUGH_WITHOUT_WORK;

/** Traint het stamhuis er nu uit zichzelf een dorpeling bij? */
export function wantsVillager(): boolean {
  if (!G.autoTrain || !villagersToCome()) return false;
  return missingForNextAge() > 0 || !nothingToDo();
}

/** Waarom het stamhuis uit zichzelf niemand traint, voor in het paneel. Leeg als het gewoon traint. */
export function whyNoTraining(): string {
  const full = noRoomText();
  if (full || !G.autoTrain || wantsVillager()) return full;
  return villagersToCome()
    ? 'Traint niet: er is geen werk voor meer mensen'
    : `Houdt ${freePlaces()} ${freePlaces() === 1 ? 'plek' : 'plekken'} vrij voor soldaten`;
}
/** Helpt een extra woning nu? Alleen als er (bijna) niemand meer bij kan, en het dorp nog niet op zijn grootst is. */
export const needsHouse = (): boolean =>
  popCap() < MOST_PEOPLE && (freePlaces() < 2 || villagersToCome() < 2);
