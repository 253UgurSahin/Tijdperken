// Wat de server en een wereld (die in een eigen draad rekent) tegen elkaar zeggen.
import type { NewGameOptions } from '../src/types';
import type { WorldStart } from '../src/net/mirror';

/** Waarmee een wereld begint: een nieuw spel, of een bewaard spel. */
export interface WorldJob {
  fresh: NewGameOptions | null;
  /** Komen er 's nachts aanvallers? */
  raids: boolean;
  saved: string | null;
}

/** Van de server naar de wereld. `nr` is altijd het nummer van een speler. */
export type ToWorld =
  | { do: 'come'; nr: number; name: string }
  | { do: 'go'; nr: number }
  | { do: 'command'; nr: number; command: unknown }
  | { do: 'look'; nr: number; x: number; y: number; r: number }
  | { do: 'save' };

/** Van de wereld naar de server. */
export type FromWorld =
  | { is: 'start'; nr: number; world: WorldStart }
  | { is: 'frame'; nr: number; bytes: Uint8Array }
  | { is: 'save'; text: string; day: number; age: number }
  | { is: 'trouble'; text: string };
