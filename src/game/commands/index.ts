// Hier komt elk bevel van een speler binnen. Het geldt altijd voor de speler van wie de regels nu bezig zijn (G).
import { store } from '../../core/store';
import { armyCommands } from './army';
import { choiceCommands } from './choices';
import { defenseCommands } from './defense';
import type { Command, CommandArgs, CommandName } from './shapes';
import { townCommands } from './town';
import { workerCommands } from './workers';

/** Bij elk bevel wat het doet. Staat er een bevel in de lijst (shapes.ts) zonder uitwerking, dan klaagt TypeScript. */
const ACTIONS: { [K in CommandName]: (args: CommandArgs<K>) => void } = {
  ...armyCommands,
  ...workerCommands,
  ...townCommands,
  ...choiceCommands,
  ...defenseCommands,
};

/** Voer een bevel uit. */
export function runCommand(command: Command): void {
  // Bij de naam hoort precies deze uitwerking (zie ACTIONS); dat kan TypeScript zelf niet zien
  const action = ACTIONS[command.c] as (args: Command) => void;
  action(command);
  store.uiDirty = true;
}
