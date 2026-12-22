// Meldingen voor meer dan één speler: voor je hele team of voor iedereen. Speel je alleen, dan ben jij dat gewoon.
import { store } from '../core/store';
import { asEach, eachPlayer, eachTeammate, opponents, teamPlayers } from './players';
import { note, toast } from './signals';
import { G } from './state';

/** Een plek in de wereld: klik op de regel in het logboek en je gaat erheen. */
type Place = [number, number];

/** Een melding voor iedereen in het team van wie aan de beurt is. */
export function tellTeam(text: string, kind = '', at: Place | null = null): void {
  eachTeammate(() => {
    store.notePos = at;
    toast(text, kind);
  });
}

/** Een melding voor iedereen die nog meedoet. `text` mag per speler anders zijn. */
export function tellAll(text: string | (() => string), kind = '', at: Place | null = null): void {
  eachPlayer(() => {
    store.notePos = at;
    toast(typeof text === 'string' ? text : text(), kind);
  });
}

/** Een melding voor je tegenstanders (niet als je samen of alleen speelt: dan zijn die er niet). */
export function tellOpponents(text: string, kind = '', at: Place | null = null): void {
  asEach(opponents(), () => {
    store.notePos = at;
    toast(text, kind);
  });
}

/** Een regel in het logboek van je teamgenoten, maar niet in dat van jezelf. */
export function noteMates(text: string, kind = '', at: Place | null = null): void {
  const me = G;
  asEach(
    teamPlayers().filter(p => p !== me),
    () => {
      store.notePos = at;
      note(text, kind);
    },
  );
}
