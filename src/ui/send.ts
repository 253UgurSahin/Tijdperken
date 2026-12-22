// Eén deur voor alles wat je in het spel doet (zie de lijst in game/commands/shapes.ts).
// Speel je alleen, dan gaat een bevel meteen naar de regels. Speel je samen, dan gaat het naar de server.
import { runCommand } from '../game/commands';
import type { Command } from '../game/commands/shapes';

let deliver: (command: Command) => void = runCommand;

/** Geef een bevel, zoals give({ c: 'stop', us: [12, 15] }). */
export function give(command: Command): void {
  deliver(command);
}

/** Waar bevelen heen gaan: naar de server, of (null) naar de regels hier in de browser. */
export function sendCommandsTo(receiver: ((command: Command) => void) | null): void {
  deliver = receiver ?? runCommand;
}
