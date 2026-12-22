// Bliksem bij de Sterrenpoort: terwijl hij oplaadt, springen er vonkbogen van de twee hoorns naar de lichtstraal.
import * as T3 from 'three';
import { hash2 } from '../../util/random';
import { pool } from '../decals';
import { CAM3 } from '../scene';
import { pureLight, tilePicture } from './gatelight';
import { HORN_TIP } from './stargate';

/** Uit zoveel rechte stukjes bestaat een schicht, en zo breed is hij (met de gloed erbij, in tegels). */
const PARTS = 14,
  WIDE = 0.13;
/** Dwars over de schicht: een smalle witte kern met een zachte gloed eromheen. */
const ACROSS = tilePicture(64, u => {
  const aside = Math.abs(u - 0.5) * 2;
  return (Math.exp(-aside * aside * 80) + 0.3 * Math.exp(-aside * aside * 6)) * (1 - aside ** 4);
});
/** Een lint van PARTS stukjes. Waar de hoekpunten staan, rekenen we elk beeldje uit (zie bolt). */
function ribbon(): T3.Mesh<T3.BufferGeometry, T3.MeshBasicMaterial> {
  const g = new T3.PlaneGeometry(1, 1, 1, PARTS),
    white = new Float32Array(g.attributes.position.count * 3).fill(1);
  g.setAttribute('color', new T3.BufferAttribute(white, 3));
  const m = new T3.Mesh(g, pureLight(ACROSS));
  m.frustumCulled = false; // (de vorm verandert steeds, dus three.js weet niet hoe groot hij is)
  return m;
}

const along = new T3.Vector3(),
  aside = new T3.Vector3(),
  spot = new T3.Vector3(),
  start = new T3.Vector3(),
  end = new T3.Vector3();
/** Eén schicht van a naar b. `shape` is een getal dat kiest hoe hij kronkelt, `bright` is hoe fel hij is. */
function bolt(a: T3.Vector3, b: T3.Vector3, shape: number, bright: number): void {
  const m = pool('poortbliksem', ribbon),
    corners = m.geometry.attributes.position as T3.BufferAttribute;
  along.subVectors(b, a);
  // Dwars op de schicht, gezien vanaf de camera: zo kijk je nooit tegen de smalle kant van het lint
  aside.crossVectors(along, CAM3.getWorldDirection(spot)).normalize();
  for (let k = 0; k <= PARTS; k++) {
    const t = k / PARTS,
      // Aan de uiteinden zit hij vast, ertussen slingert hij
      swing = (hash2(k, shape, 71) - 0.5) * 0.25 * along.length() * Math.sin(t * Math.PI);
    spot.copy(a).addScaledVector(along, t).addScaledVector(aside, swing);
    for (const [corner, way] of [
      [k * 2, 1],
      [k * 2 + 1, -1],
    ])
      corners.setXYZ(
        corner,
        spot.x + aside.x * way * WIDE,
        spot.y + aside.y * way * WIDE,
        spot.z + aside.z * way * WIDE,
      );
  }
  corners.needsUpdate = true;
  m.material.color.setRGB(0.95, 0.85, 1.25).multiplyScalar(bright);
}

/**
 * De vonkbogen van dit moment, bij een poort met zijn midden op (x, z). Hoe voller de poort, hoe vaker het bliksemt.
 * Alles volgt uit de tijd: zo hoeven we niets te onthouden, en gaat het vanzelf verder als het spel even stilstond.
 */
export function hornBolts(x: number, z: number, time: number, charge: number): void {
  for (const side of [1, -1]) {
    // Tweeënhalve keer per seconde is er een kans op een schicht. Links en rechts om de beurt.
    const beat = time * 2.5 + side * 0.25,
      turn = Math.floor(beat),
      since = beat - turn;
    if (hash2(turn, side + 1, 91) > 0.15 + charge * 0.5) continue;
    // (het model staat een achtste slag gedraaid, zie stargate.ts)
    const away = side * HORN_TIP.x * Math.SQRT1_2;
    start.set(x + away, HORN_TIP.y, z - away);
    end.set(x, HORN_TIP.y + 0.15 + hash2(turn, side + 1, 92) * 0.9, z);
    // Hij flitst op, dooft uit, en verspringt onderweg een paar keer
    bolt(start, end, turn * 6 + Math.floor(since * 6), 1.5 * (1 - since) ** 2);
  }
}
