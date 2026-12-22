// De tekens op de negen sluitingen van de Sterrenpoort: één per tijdperk, van een speer tot een ster.
import { TAU } from '../../config';
import type { Outline } from './forge';

/*
 * Een teken is een paar platte vlakjes in een vierkant van -1 tot 1. Ze zijn maar zo'n twintig pixels groot in beeld:
 * daarom zijn het dikke, simpele vormen die je ook van een afstandje herkent.
 */

/** Een rechthoek van linksonder tot rechtsboven. */
const box = (left: number, low: number, right: number, high: number): Outline => [
  [left, low],
  [right, low],
  [right, high],
  [left, high],
];
/** Een dikke streep van het ene punt naar het andere. */
function stroke(u0: number, v0: number, u1: number, v1: number, wide: number): Outline {
  const long = Math.hypot(u1 - u0, v1 - v0),
    [du, dv] = [(((u1 - u0) / long) * wide) / 2, (((v1 - v0) / long) * wide) / 2];
  return [
    [u0 + dv, v0 - du],
    [u1 + dv, v1 - du],
    [u1 - dv, v1 + du],
    [u0 - dv, v0 + du],
  ];
}
/** Een rondje. */
const dot = (u: number, v: number, r: number, sides = 8): Outline =>
  Array.from({ length: sides }, (_, k) => [
    u + Math.cos((k / sides) * TAU) * r,
    v + Math.sin((k / sides) * TAU) * r,
  ]);
/** Een stukje van een krans: van hoek a0 tot a1 en van straal r0 tot r1. */
const arc = (a0: number, a1: number, r0: number, r1: number): Outline => [
  [Math.cos(a0) * r0, Math.sin(a0) * r0],
  [Math.cos(a0) * r1, Math.sin(a0) * r1],
  [Math.cos(a1) * r1, Math.sin(a1) * r1],
  [Math.cos(a1) * r0, Math.sin(a1) * r0],
];
const eight = [0, 1, 2, 3, 4, 5, 6, 7];

/** Per tijdperk, van oud naar nieuw. */
export const AGE_SIGNS: readonly (readonly Outline[])[] = [
  // Steentijd: een speer met een stenen punt
  [
    [
      [0, 1.1],
      [-0.5, 0.05],
      [0, 0.25],
    ],
    [
      [0, 1.1],
      [0, 0.25],
      [0.5, 0.05],
    ],
    box(-0.12, -1.05, 0.12, 0.25),
  ],
  // Bronstijd: een bijl
  [
    box(-0.32, -1.05, -0.08, 0.95),
    [
      [-0.08, 0.2],
      [0.6, -0.3],
      [0.85, 0.35],
      [0.6, 1],
      [-0.08, 0.7],
    ],
    box(-0.62, 0.25, -0.32, 0.65),
  ],
  // IJzertijd: een aambeeld
  [
    [
      [-1.05, 0.55],
      [-0.4, 0.05],
      [-0.4, 0.55],
    ],
    box(-0.4, 0.05, 0.95, 0.62),
    [
      [-0.12, -0.45],
      [0.52, -0.45],
      [0.38, 0.05],
      [0.02, 0.05],
    ],
    [
      [-0.62, -0.85],
      [0.95, -0.85],
      [0.8, -0.45],
      [-0.42, -0.45],
    ],
  ],
  // Middeleeuwen: een kasteeltoren met kantelen en een poort
  [
    box(-0.6, -0.95, -0.2, 0.35),
    box(0.2, -0.95, 0.6, 0.35),
    box(-0.2, -0.3, 0.2, 0.35),
    box(-0.8, 0.35, 0.8, 0.62),
    box(-0.8, 0.62, -0.42, 1),
    box(-0.19, 0.62, 0.19, 1),
    box(0.42, 0.62, 0.8, 1),
  ],
  // Gouden Eeuw: een molen
  [
    [
      [-0.42, -1.05],
      [0.42, -1.05],
      [0.2, 0.2],
      [-0.2, 0.2],
    ],
    stroke(-0.78, -0.48, 0.78, 1.08, 0.22),
    stroke(0.78, -0.48, -0.78, 1.08, 0.22),
  ],
  // Industrie: een tandwiel
  eight.flatMap(k => [
    arc((k / 8) * TAU, ((k + 1) / 8) * TAU, 0.34, 0.72),
    arc(((k + 0.22) / 8) * TAU, ((k + 0.78) / 8) * TAU, 0.72, 1.02),
  ]),
  // Moderne tijd: een bliksemschicht (stroom)
  [
    [
      [0.32, 1.1],
      [-0.62, -0.12],
      [0.1, -0.12],
    ],
    [
      [-0.32, -1.1],
      [0.62, 0.12],
      [-0.1, 0.12],
    ],
  ],
  // Drones: een toestel met vier propellers
  [
    stroke(-0.66, -0.66, 0.66, 0.66, 0.2),
    stroke(0.66, -0.66, -0.66, 0.66, 0.2),
    box(-0.27, -0.27, 0.27, 0.27),
    ...[-1, 1].flatMap(u => [-1, 1].map(v => dot(u * 0.7, v * 0.7, 0.36))),
  ],
  // Sterrentijdperk: een ster
  [0, 1, 2, 3, 4].map((k): Outline => {
    const tip = TAU / 4 + (k / 5) * TAU,
      at = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
    return [[0, 0], at(tip - TAU / 10, 0.48), at(tip, 1.15), at(tip + TAU / 10, 0.48)];
  }),
];
