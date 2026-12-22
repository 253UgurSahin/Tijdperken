// Het 3D-model van de Sterrenpoort: een grote staande ring met een paarse gloed.
import * as T3 from 'three';
import { TAU } from '../config';
import { bx, cy, gCyl, gOct, gTorus, mat, mergeStatic, mk, VIOLETM } from './kit';
import type { ModelFn } from './modeltypes';

// Het gloeiende vlak in de Sterrenpoort (van twee kanten zichtbaar)
const GATE_DISC = new T3.CircleGeometry(0.68, 32);
const GATE_MAT = new T3.MeshBasicMaterial({
  color: '#9b6cff',
  transparent: true,
  opacity: 0.7,
  side: T3.DoubleSide,
  depthWrite: false,
});
const GATE_MAT2 = new T3.MeshBasicMaterial({
  color: '#e9dcff',
  transparent: true,
  opacity: 0.55,
  side: T3.DoubleSide,
  depthWrite: false,
});

export const GATE_MODELS: Record<string, ModelFn> = {
  stargate(g) {
    // De Sterrenpoort: een grote staande ring met een paarse gloed, op een trap-platform
    const s = new T3.Group();
    s.rotation.y = Math.PI / 4; // met de voorkant naar de camera
    cy(s, 0.99, 0.16, '#cfd4de', 0, 0, 0, 8);
    cy(s, 0.8, 0.14, '#e6e9f2', 0, 0.16, 0, 8);
    mk(gCyl(0.81, 0.81, 8), VIOLETM, s, 0, 0.2, 0, 1, 0.08, 1);
    for (let i = 0; i < 3; i++) bx(s, 0.7 - i * 0.12, 0.1, 0.12, '#dfe3ea', 0, i * 0.1, 0.92 - i * 0.12);
    // Zuilen op de hoeken met gloeiende punten
    for (const [x, z] of [
      [-0.72, -0.5],
      [0.72, -0.5],
      [-0.72, 0.5],
      [0.72, 0.5],
    ]) {
      bx(s, 0.12, 0.7, 0.12, '#bfc5d2', x, 0.16, z);
      mk(gOct(), VIOLETM, s, x, 0.98, z, 0.07, 0.12, 0.07);
    }
    // Klemmen die de ring vasthouden
    for (const x of [-0.45, 0.45]) bx(s, 0.2, 0.32, 0.3, '#8e93a6', x, 0.3, 0);
    const rc = 1.12;
    mk(gTorus(0.78, 0.12, 8, 36), mat('#b8bdcc', { m: 0.55, r: 0.35 }), s, 0, rc, 0, 1, 1, 1);
    for (let k = 0; k < 9; k++) {
      const an = (k / 9) * TAU + Math.PI / 2;
      const o = bx(s, 0.1, 0.12, 0.3, VIOLETM, Math.cos(an) * 0.88, rc + Math.sin(an) * 0.88 - 0.06, 0);
      o.rotation.z = an - Math.PI / 2;
    }
    // De poort zelf: een gloeiend vlak, en een binnenring die langzaam ronddraait
    for (const [m2, sc] of [
      [GATE_MAT, 1],
      [GATE_MAT2, 0.55],
    ] as [T3.Material, number][])
      mk(GATE_DISC, m2, s, 0, rc, 0, sc, sc, 1).castShadow = false;
    const spin = new T3.Group();
    spin.position.y = rc;
    spin.userData.spin = 0.6;
    spin.userData.axis = 'z';
    mk(gTorus(0.62, 0.025, 4, 30), VIOLETM, spin, 0, 0, 0, 1, 1, 1);
    for (let k = 0; k < 3; k++) {
      const an = (k / 3) * TAU;
      mk(gOct(), VIOLETM, spin, Math.cos(an) * 0.62, Math.sin(an) * 0.62, 0, 0.06, 0.06, 0.06);
    }
    s.add(spin);
    mergeStatic(s);
    g.add(s);
  },
};
