// Legendarische monumenten: welke er zijn en de regel dat je er van elk maar één kunt hebben. Puur, dus te testen.
import { B, BKEYS } from './buildings';

/*
 * De monumenten zelf staan in data/buildings.ts (met legend: true), bij de versiering. Het zijn bouwwerken uit
 * de verhalen (de Wereldboom, het Zwaard in de steen, de Vliegende Hollander): ze geven veel sfeer over een
 * groot gebied, en in de 3D-wereld bewegen en gloeien ze (zie render/legendmodels.ts).
 */

/** Alle legendarische monumenten, van oud naar nieuw. */
export const LEGENDS = BKEYS.filter(k => B[k].legend).sort((a, b) => B[a].age - B[b].age);

/** "de Wereldboom", "het Sterrenkristal": de naam met het goede lidwoord. */
export const theLegend = (k: string): string => `${B[k].article} ${B[k].n}`;

/** Een gebouw dat ergens staat (of in aanbouw is): alleen de soort telt hier. */
interface Standing {
  type: string;
}

/**
 * Waarom je dit monument niet (nog eens) kunt neerzetten, of null als het wel kan. Ook een monument dat nog in
 * aanbouw is telt mee.
 */
export function legendBlocked(k: string, standing: Standing[]): string | null {
  if (!B[k].legend || !standing.some(b => b.type === k)) return null;
  return `Je hebt ${theLegend(k)} al: daar kan er maar één van zijn`;
}

/** Hoeveel van de legendarische monumenten er nu staan (af of in aanbouw). */
export const legendsOwned = (standing: Standing[]): number =>
  LEGENDS.filter(k => standing.some(b => b.type === k)).length;
