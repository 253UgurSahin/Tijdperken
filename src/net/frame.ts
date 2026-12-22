// Eén bericht van de server, tien keer per seconde: wat er veranderd is (tekst) en waar iedereen nu loopt (getallen).
// De plekken gaan als kale getallen: dat is wel tien keer kleiner dan tekst, en er lopen soms honderden mensen rond.

/** Een tegel bestaat hier uit 120 stapjes: fijn genoeg om vloeiend te lopen, en de grootste kaart past in 16 bits. */
const STEPS = 120;
/** Staat er hier dit nummer, dan is het gat naar het volgende nummer te groot voor één stap (zie packPlaces). */
const JUMP = 0xffff;

/** Waar iets loopt: zijn nummer en zijn plek. */
export interface Place {
  id: number;
  x: number;
  y: number;
}

/**
 * Plekken inpakken. Van elk nummer bewaren we alleen hoeveel het hoger is dan het vorige: dat past in 16 bits.
 * De lijst moet daarom op nummer gesorteerd zijn.
 */
export function packPlaces(places: Place[]): Uint16Array {
  const out: number[] = [];
  let before = 0;
  for (const { id, x, y } of places) {
    let gap = id - before;
    while (gap >= JUMP) {
      out.push(JUMP, 0, 0);
      gap -= JUMP;
    }
    out.push(gap, toStep(x), toStep(y));
    before = id;
  }
  return Uint16Array.from(out);
}
const toStep = (tile: number): number => Math.max(0, Math.min(0xffff, Math.round(tile * STEPS)));
/** De plek zoals hij aan de andere kant aankomt. */
export const roundPlace = (tile: number): number => toStep(tile) / STEPS;

/** Plekken weer uitpakken. */
export function unpackPlaces(packed: Uint16Array): Place[] {
  const places: Place[] = [];
  let id = 0;
  for (let k = 0; k + 2 < packed.length; k += 3) {
    id += packed[k];
    if (packed[k] !== JUMP) places.push({ id, x: packed[k + 1] / STEPS, y: packed[k + 2] / STEPS });
  }
  return places;
}

/** Zet tekst en plekken achter elkaar in één bericht: eerst hoe lang de tekst is, dan de plekken, dan de tekst. */
export function packFrame(text: string, places: Uint16Array): Uint8Array {
  const letters = new TextEncoder().encode(text),
    out = new Uint8Array(4 + places.byteLength + letters.length);
  new DataView(out.buffer).setUint32(0, places.length, true);
  out.set(new Uint8Array(places.buffer, places.byteOffset, places.byteLength), 4);
  out.set(letters, 4 + places.byteLength);
  return out;
}

/** Haal een bericht weer uit elkaar. */
export function unpackFrame(bytes: ArrayBuffer): { text: string; places: Place[] } {
  const count = new DataView(bytes).getUint32(0, true),
    end = 4 + count * 2;
  return {
    text: new TextDecoder().decode(new Uint8Array(bytes, end)),
    places: unpackPlaces(new Uint16Array(bytes, 4, count)),
  };
}
