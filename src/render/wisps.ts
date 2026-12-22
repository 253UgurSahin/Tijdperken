// Vier rookwolkjes in één plaatje: rafelige vlekken met dikke en dunne plekken, voor rook, stof en stoom.
import * as T3 from 'three';
import { fbm } from '../util/random';

/** Een wolkje is zoveel pixels breed; er liggen er twee naast en twee boven elkaar. */
const CELL = 64,
  SIZE = CELL * 2;

/** Hoe dik wolkje `nr` is op plek (x, y), met het midden op 0 en de rand op 1. */
function thickness(x: number, y: number, nr: number): number {
  const far = Math.hypot(x, y);
  if (far >= 1) return 0;
  // De rand golft in en uit, en van binnen zitten dikke en dunne plekken
  const ragged = far + (fbm(x * 1.7 + 9, y * 1.7 + 9, 40 + nr) - 0.5) * 1.1,
    body = Math.max(0, 1 - ragged),
    lumps = 0.35 + 0.9 * fbm(x * 3.4 + 20, y * 3.4 + 20, 60 + nr);
  // (vlak bij de rand van het vakje naar nul, anders zie je een rechte snede)
  return Math.min(1, body * 1.5 * lumps) * Math.min(1, (1 - far) * 5);
}

/** Het plaatje met de vier wolkjes: alleen de dikte, de kleur en het licht komen er in de shader bij. */
export function wispTexture(): T3.DataTexture {
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const nr = (x >= CELL ? 1 : 0) + (y >= CELL ? 2 : 0),
        at = (n: number) => ((n % CELL) + 0.5) / (CELL / 2) - 1;
      pixels.fill(Math.round(thickness(at(x), at(y), nr) * 255), (y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4);
    }
  const texture = new T3.DataTexture(pixels, SIZE, SIZE);
  texture.magFilter = T3.LinearFilter;
  texture.minFilter = T3.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
