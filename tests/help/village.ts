// Hulpjes voor tests die echt een stukje spelen: doorspelen, een gebouw neerzetten op een vrije plek.
import type { Building } from '../../src/types';
import { B } from '../../src/data/buildings';
import { placeBuilding } from '../../src/game/entities';
import { canPlace } from '../../src/game/placement';
import { G } from '../../src/game/state';
import { update } from '../../src/game/update';

export function play(seconds: number): void {
  for (let k = 0; k < seconds * 30; k++) update(1 / 30);
}
/** Voor lange stukken: na elke minuut speeltijd even ademhalen, anders denkt vitest dat de test vastzit. */
export async function playLong(seconds: number): Promise<void> {
  for (let done = 0; done < seconds; done += 60) {
    play(Math.min(60, seconds - done));
    await new Promise(next => setTimeout(next));
  }
}
/** Speel door tot `ready` klopt. Geeft terug of dat binnen `seconds` lukte. */
export function playUntil(ready: () => boolean, seconds: number): boolean {
  for (let k = 0; k < seconds * 30; k++) {
    if (ready()) return true;
    update(1 / 30);
  }
  return ready();
}
/** Een gebouw op de dichtstbijzijnde vrije plek, `from` tegels of verder van het stamhuis. */
export function build(type: string, from = 4, done = true): Building {
  const { x, y } = G.home,
    now = G.age;
  G.age = B[type].age; // (een hut mag later niet meer, maar voor de proef is dat niet erg)
  try {
    for (let r = from; r < 24; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const onRing = Math.max(Math.abs(dx), Math.abs(dy)) === r;
          if (onRing && !canPlace(type, x + dx, y + dy, true))
            return placeBuilding(type, x + dx, y + dy, done);
        }
  } finally {
    G.age = now;
  }
  throw new Error('geen plek voor ' + type);
}
