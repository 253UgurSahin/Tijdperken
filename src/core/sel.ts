// Wat je geselecteerd hebt. Dat is iets van jouw scherm: de spelregels weten er niets van.

/**
 * Allemaal op nummer (id). rb: een gebouw van een rivaal · rival: een rivaal zelf (na een klik op een van zijn
 * soldaten, of in het paneel Leger) · rivalUnit: de soldaat waarop je klikte.
 */
export const sel = {
  vs: new Set<number>(),
  us: new Set<number>(),
  b: null as number | null,
  camp: null as number | null,
  node: -1,
  /** Een aangeklikte wegtegel (index op de kaart), of -1. */
  road: -1,
  rb: null as number | null,
  rival: null as number | null,
  rivalUnit: null as number | null,
  /** Iets van een andere speler: dat kun je alleen bekijken (zie ui/others.ts). */
  other: null as { kind: 'unit' | 'villager' | 'building'; id: number } | null,
};
