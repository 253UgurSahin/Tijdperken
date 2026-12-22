// Runen: oude tekens uit rechte streepjes, voor het Sterrenkristal en het zwaard in de steen.

/** Een rune: elk viertal is één streepje van (x, y) naar (x, y), op een raster van 2 breed en 3 hoog. */
export type Rune = readonly (readonly [number, number, number, number])[];
export const RUNES: readonly Rune[] = [
  [
    [1, 0, 1, 3],
    [1, 3, 2, 2],
    [1, 1.5, 0, 2.5],
  ],
  [
    [0, 0, 1, 3],
    [1, 3, 2, 0],
    [0.4, 1.2, 1.6, 1.2],
  ],
  [
    [0, 0, 0, 3],
    [0, 3, 2, 1.5],
    [2, 1.5, 0, 0.6],
  ],
  [
    [1, 0, 1, 3],
    [0, 3, 1, 1.8],
    [2, 3, 1, 1.8],
  ],
  [
    [0, 0, 2, 3],
    [2, 0, 0, 3],
    [1, 1.5, 1, 3],
  ],
  [
    [0, 1.5, 1, 3],
    [1, 3, 2, 1.5],
    [2, 1.5, 1, 0],
    [1, 0, 0, 1.5],
  ],
];
