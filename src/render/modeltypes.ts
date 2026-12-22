// Het type van een modelfunctie: die bouwt één soort gebouw of versiering uit losse onderdelen.
import type { Building, RivalBuilding } from '../types';
import type * as T3 from 'three';

/** Bouwt het model in groep g. `a` is het tijdperk van de speler; `b` is het gebouw zelf (null: een voorbeeld). */
export type ModelFn = (g: T3.Group, a: number, b?: Building | RivalBuilding | null) => void;
