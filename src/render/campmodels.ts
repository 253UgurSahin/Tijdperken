// Het 3D-model van een vijandelijk kamp: tenten, een ring van spiesen, een vuur en buit.
import * as T3 from 'three';
import { TAU } from '../config';
import { hash2 } from '../util/random';
import { skin, skull, weaponRack } from './furniture';
import { crate, heap, sack, stoneRing } from './goods';
import { joined } from './joined';
import { bx, C, cy, darker, detail, flagpole, flame, GB, gCyl, gIco, mat, mk, paint } from './kit';

/** Een vijandelijk kamp. `tier` is hoe ver ze zijn: van huiden tenten tot stalen barakken. */
export function makeCamp(g: T3.Group, tier: number) {
  cy(g, 1.36, 0.03, C.soil, 0, 0, 0, 20);
  // Tentdoek per niveau: van huiden in de oertijd tot donker legerdoek later
  const HIDES = [
    '#8a6e50',
    '#8f5a45',
    '#7a5f45',
    '#7d463c',
    '#5c5a5e',
    '#6e6048',
    '#5b6056',
    '#4d5358',
    '#43464e',
  ];
  const hide = HIDES[Math.min(tier, HIDES.length - 1)];
  tent(g, -0.6, -0.55, 0.46, hide, 0.6);
  tent(g, 0.58, -0.62, 0.44, darker(hide), -0.35);
  tent(g, -0.62, 0.62, 0.4, hide, 1.9);
  // Puntige palen in een ring, schuin naar buiten zodat het dreigend oogt
  const spikes = joined('kampspiesen' + (detail ? 1 : 0), j => {
    for (let k = 0; k < 34; k++) {
      const t = (k / 34) * TAU + hash2(k, 1, 91) * 0.06;
      if (Math.abs(t - 0.8) < 0.16) continue; // de ingang
      const long = 0.5 + hash2(k, 2, 91) * 0.16;
      j.add(gCyl(1, 1, 6), Math.cos(t) * 1.26, 0, Math.sin(t) * 1.26, 0.034, long, 0.034, -t, 0, -0.3);
      j.add(
        gCyl(0, 1, 6),
        Math.cos(t) * (1.26 + long * 0.295),
        long * 0.955,
        Math.sin(t) * (1.26 + long * 0.295),
        0.034,
        0.13,
        0.034,
        -t,
        0,
        -0.3,
      );
    }
  });
  mk(spikes, mat(C.log), g, 0, 0, 0, 1, 1, 1);
  // Kookvuur met keien en een pot aan een driepoot
  const fire = new T3.Group();
  stoneRing(fire, 'kampvuurring', 0.2, 9, 0.075);
  for (const o of [...fire.children]) {
    o.position.set(0.3, 0, 0.32);
    g.add(o);
  }
  cy(g, 0.16, 0.035, C.coal, 0.3, 0.01, 0.32, 10);
  flame(g, 0.3, 0.03, 0.32, 1.25);
  // Totempaal met een schedel en botten, buit, en een wapenrek
  cy(g, 0.045, 0.95, C.timber, -1.0, 0, 0.05, 7);
  bx(g, 0.36, 0.035, 0.035, C.timber, -1.0, 0.72, 0.05, 0.5);
  skull(g, -1.0, 0.93, 0.07);
  for (const e of [-0.15, 0.15]) skin(g, -1.0 + e, 0.72, 0.075, 0.09, 0.2, 0.3, '#7d463c');
  crate(g, 0.92, 0.03, 0.28, 0.2, 0.3);
  crate(g, 0.8, 0.03, 0.52, 0.17, 0.8);
  sack(g, 0.98, 0.03, 0.5, 0.2);
  heap(g, 0.72, 0.8, 0.12, 0.08, '#b8944a', 12); // gestolen goud
  weaponRack(g, 0.02, -0.98, 0);
  flagpole(g, 0, 0, 0, 1.35, paint.foe);
  if (tier >= 3) {
    bx(g, 0.52, 0.36, 0.36, C.woodd, 0.95, 0.03, -0.1);
    bx(g, 0.54, 0.03, 0.38, C.dmetal, 0.95, 0.38, -0.1);
    for (const e of [-0.16, 0.16]) bx(g, 0.035, 0.37, 0.375, C.dmetal, 0.95 + e, 0.03, -0.1);
  }
  if (tier >= 5) {
    // Latere kampen: een wachttoren van ijzer met een rode lamp
    const mast = joined('kampmast', j => {
      for (const x of [-0.15, 0.15]) for (const z of [-0.15, 0.15]) j.add(GB, x, 0, z, 0.03, 0.95, 0.03);
      for (const y of [0.3, 0.62])
        for (const e of [-0.15, 0.15]) {
          j.add(GB, 0, y, e, 0.3, 0.02, 0.02);
          j.add(GB, e, y, 0, 0.02, 0.02, 0.3);
        }
    });
    mk(mast, mat(C.dmetal), g, 0.95, 0, -0.95, 1, 1, 1);
    bx(g, 0.42, 0.04, 0.42, C.dmetal, 0.95, 0.94, -0.95);
    for (const e of [-0.2, 0.2]) {
      bx(g, 0.42, 0.1, 0.015, C.metal, 0.95, 0.98, -0.95 + e);
      bx(g, 0.015, 0.1, 0.42, C.metal, 0.95 + e, 0.98, -0.95);
    }
    mk(gIco(1), mat('#ff4a3a', { e: '#ff4a3a' }), g, 0.95, 1.14, -0.95, 0.05, 0.05, 0.05);
  }
}

/** Een ronde tent van huiden over schuine stokken, met een open flap aan de voorkant (ry: waar die heen kijkt). */
function tent(g: T3.Group, x: number, z: number, r: number, hide: string, ry: number): void {
  const poles = joined('tentstokken' + (detail ? 1 : 0), j => {
    for (let k = 0; k < 7; k++) {
      const t = (k / 7) * TAU;
      j.add(gCyl(1, 1, 5), Math.sin(t) * 0.09, 1.38, Math.cos(t) * 0.09, 0.03, 0.42, 0.03, t, 0.3);
    }
  });
  mk(poles, mat(C.log), g, x, 0, z, r, r, r);
  // Het doek: acht banen die tussen de stokken wat naar binnen hangen
  const cloth = joined('tentdoek' + (detail ? 1 : 0), j => {
    const SIDES = 9,
      ROWS = detail ? 4 : 1;
    const at = (side: number, sub: number, row: number): number[] => {
      const t = ((side + sub) / SIDES) * TAU,
        v = row / ROWS,
        sag = detail ? 1 - 0.1 * Math.sin(Math.PI * sub) * (0.4 + Math.sin(Math.PI * v)) : 1,
        rr = (1 - v * 0.93) * sag;
      return [Math.sin(t) * rr, v * 1.48, Math.cos(t) * rr];
    };
    const face = (p: number[], q: number[], s: number[]) => {
      const a = new T3.Vector3(...(p as [number, number, number])),
        n = new T3.Vector3(...(q as [number, number, number]))
          .sub(a)
          .cross(new T3.Vector3(...(s as [number, number, number])).sub(a))
          .normalize();
      j.triangle([...p, ...q, ...s], [n.x, n.y, n.z], 1);
    };
    for (let side = 0; side < SIDES; side++)
      for (let row = 0; row < ROWS; row++)
        for (const [from, to] of detail
          ? [
              [0, 0.5],
              [0.5, 1],
            ]
          : [[0, 1]]) {
          face(at(side, from, row), at(side, to, row), at(side, to, row + 1));
          face(at(side, from, row), at(side, to, row + 1), at(side, from, row + 1));
        }
  });
  mk(cloth, mat(hide), g, x, 0, z, r, r, r, ry);
  // De ingang: een donkere spleet met een opgeslagen flap
  const sn = Math.sin(ry),
    cs = Math.cos(ry),
    lean = Math.atan2(0.93, 1.48);
  const hole = mk(
    joined('tentgat', j => j.triangle([-0.3, 0, 0, 0.3, 0, 0, 0, 0.98, 0], [0, 0, 1])),
    mat(C.dark),
    g,
    x + sn * r * 1.0,
    0,
    z + cs * r * 1.0,
    r,
    r,
    r,
  );
  hole.rotation.set(-lean, ry, 0, 'YXZ');
  if (detail)
    skin(
      g,
      x + sn * r * 0.72 + cs * r * 0.3,
      r * 0.62,
      z + cs * r * 0.72 - sn * r * 0.3,
      r * 0.4,
      r * 0.62,
      ry + 0.7,
      darker(hide),
    );
}
