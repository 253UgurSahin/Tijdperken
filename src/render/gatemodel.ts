// Het 3D-model van de Sterrenpoort: een grote staande ring met een paarse gloed.
import * as T3 from 'three';
import { TAU } from '../config';
import { joined } from './joined';
import { bx, C, cy, detail, GB, gCyl, gOct, gTorus, mat, mergeStatic, mk, VIOLETM } from './kit';
import { PANEL } from './modernparts';
import type { ModelFn } from './modeltypes';

// Het gloeiende vlak in de Sterrenpoort (van twee kanten zichtbaar)
const GATE_DISC = new T3.CircleGeometry(0.68, 32);
export const GATE_MAT = new T3.MeshBasicMaterial({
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
    cy(s, 0.99, 0.16, C.concrete, 0, 0, 0, 8);
    cy(s, 0.8, 0.14, PANEL.white, 0, 0.16, 0, 8);
    mk(gCyl(0.806, 0.806, 8), VIOLETM, s, 0, 0.225, 0, 1, 0.016, 1);
    for (let i = 0; i < 3; i++) bx(s, 0.7 - i * 0.12, 0.1, 0.12, C.concrete, 0, i * 0.1, 0.92 - i * 0.12);
    // Zuilen op de hoeken met een kristal in een klauw
    for (const [x, z] of [
      [-0.72, -0.5],
      [0.72, -0.5],
      [-0.72, 0.5],
      [0.72, 0.5],
    ]) {
      cy(s, 0.075, 0.08, PANEL.dark, x, 0.16, z, 10);
      cy(s, 0.055, 0.62, PANEL.white, x, 0.2, z, 12, 0.04);
      for (const y of [0.34, 0.62]) cy(s, 0.058, 0.02, PANEL.dark, x, y, z, 12);
      for (let k = 0; k < 3; k++) {
        const an = (k / 3) * TAU;
        bx(s, 0.012, 0.14, 0.02, PANEL.dark, x + Math.sin(an) * 0.045, 0.8, z + Math.cos(an) * 0.045, an);
      }
      mk(gOct(), VIOLETM, s, x, 0.92, z, 0.036, 0.075, 0.036);
    }
    // Klemmen die de ring vasthouden
    for (const x of [-0.45, 0.45]) {
      bx(s, 0.2, 0.3, 0.32, PANEL.dark, x, 0.28, 0);
      bx(s, 0.26, 0.07, 0.4, PANEL.black, x, 0.28, 0);
    }
    // De ring: metalen segmenten met naden ertussen, en negen lichtjes
    const rc = 1.12;
    mk(gTorus(0.78, 0.085, 8, 40), mat(PANEL.black), s, 0, rc, 0, 1, 1, 1);
    const SEGMENTS = detail ? 27 : 12;
    const plates = joined('poortplaten' + SEGMENTS, j => {
      for (let k = 0; k < SEGMENTS; k++) {
        const an = (k / SEGMENTS) * TAU,
          long = ((TAU * 0.78) / SEGMENTS) * 0.92;
        j.add(GB, Math.cos(an) * 0.68, Math.sin(an) * 0.68, 0, long, 0.2, 0.17, 0, 0, an - Math.PI / 2);
      }
    });
    mk(plates, mat(PANEL.grey), s, 0, rc, 0, 1, 1, 1);
    for (let k = 0; k < 9; k++) {
      const an = (k / 9) * TAU + Math.PI / 2;
      const clamp = bx(s, 0.1, 0.07, 0.24, PANEL.dark, Math.cos(an) * 0.87, rc + Math.sin(an) * 0.87, 0);
      clamp.rotation.z = an - Math.PI / 2;
      const light = bx(s, 0.04, 0.08, 0.2, VIOLETM, Math.cos(an) * 0.83, rc + Math.sin(an) * 0.83, 0);
      light.scale.z = 0.255;
      light.rotation.z = an - Math.PI / 2;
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
