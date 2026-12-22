// De 3D-modellen van de legendarische monumenten: zes bijzondere bouwwerken met bewegende en gloeiende delen.
import * as T3 from 'three';
import { TAU } from '../config';
import { C, CYANM, GB, M_, bx, cn, cy, gCyl, gDod, gOct, gTorus, mergeStatic, mk, sp } from './kit';
import { dragonRock } from './legends/dragonrock';
import { ghostPool } from './legends/ghostpool';
import { treeGround } from './legends/treeground';
import {
  GOLD,
  RUBY,
  STAR,
  STARCORE,
  STEEL,
  SUNGLOW,
  dissolve,
  lightMaterial,
  lightShaft,
} from './legends/shared';
import type { ModelFn } from './modeltypes';
import { wobble } from './wondermodels';

/*
 * Net als bij de wonderen staat elk model in het midden van zijn plek (één tegel = 1) en kijkt de camera vanaf
 * de kant van +x en +z: daar staan de voorkanten.
 *
 * Wat beweegt, zit in een eigen groepje met een briefje erop (userData). render/sync.ts leest die briefjes:
 * - spin (+ axis): draait rond, zoveel radialen per seconde
 * - float (+ floatSpeed): zweeft zachtjes op en neer, zoveel tegels
 * - swing (+ swingSpeed): slingert heen en weer, zoveel radialen
 * Alles wat niet beweegt wordt samengevoegd tot één vorm (zie mergeStatic in kit.ts).
 */

// ---- Hulpjes ----

const SUNBEAM = lightMaterial('#fff0b8', '#ffc94d', 0.2),
  STARBEAM = lightMaterial('#e6dcff', '#8a6bff', 0.22);

/** Een kei: een hoekige steen op (x, y, z), met zijn eigen maat en draaiing. */
function boulder(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  turn: number,
  c: string,
) {
  const o = mk(gDod(), M_(c), g, x, y, z, sx, sy, sz);
  o.rotation.y = turn;
  return o;
}

/**
 * Een tandwiel dat ronddraait. `axis` is de as waar het om draait ('z' = je kijkt er vanaf de voorkant tegenaan,
 * 'x' = vanaf de zijkant); `speed` in radialen per seconde (min = de andere kant op).
 */
function gear(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
  teeth: number,
  axis: 'x' | 'z',
  speed: number,
) {
  const wheel = new T3.Group(),
    thick = 0.07,
    BRASS = '#c9973f',
    DARK = '#7a5a26';
  // We bouwen het wiel plat voor de z-as; voor de x-as draaien we het hele wiel een kwartslag (zie onderaan)
  const disc = (radius: number, depth: number, c: string) => {
    const o = mk(gCyl(1, 1, 16), M_(c), wheel, 0, 0, -depth / 2, radius, depth, radius);
    o.rotation.x = Math.PI / 2;
  };
  disc(r, thick, BRASS);
  disc(r * 0.62, thick + 0.012, DARK);
  disc(r * 0.24, thick + 0.03, BRASS);
  for (let k = 0; k < teeth; k++) {
    const a = (k / teeth) * TAU;
    const tooth = mk(
      GB,
      M_(BRASS),
      wheel,
      Math.cos(a) * r * 0.97,
      Math.sin(a) * r * 0.97,
      0,
      (r * 3.2) / teeth,
      r * 0.2,
      thick,
    );
    tooth.rotation.z = a - Math.PI / 2;
  }
  mergeStatic(wheel);
  if (axis === 'x') {
    // Het wiel zit in een houder die een kwartslag gedraaid staat; het wiel zelf draait dan om zijn eigen z-as
    const holder = new T3.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = Math.PI / 2;
    holder.add(wheel);
    g.add(holder);
  } else {
    wheel.position.set(x, y, z);
    g.add(wheel);
  }
  wheel.userData.spin = speed;
  wheel.userData.axis = 'z';
  return wheel;
}

// ---- De monumenten ----

/** Per legendarisch monument een functie die zijn model bouwt in groep g. */
export const LEGEND_MODELS: Record<string, ModelFn> = {
  // Wereldboom: een oeroude reuzenboom met lantaarns, runenstenen en dwaallichtjes
  worldtree: treeGround,

  swordstone(g) {
    // Zwaard in de steen: een glanzend zwaard in een rotsblok, in een bundel gouden licht
    mk(gCyl(0.8, 1, 12), M_('#6b8a45'), g, 0, 0, 0, 0.47, 0.06, 0.47);
    boulder(g, 0, 0.2, 0, 0.3, 0.22, 0.26, 0.4, '#8b8c88');
    boulder(g, -0.21, 0.1, 0.14, 0.14, 0.1, 0.12, 1.1, '#7b7c79');
    boulder(g, 0.22, 0.09, -0.13, 0.12, 0.09, 0.13, 2.0, '#9a9b96');
    sp(g, 0.1, '#6f8546', -0.08, 0.37, 0.1, 0, 0.3);
    // Bloemen in het gras eromheen
    const PETALS = ['#e6d24a', '#e58fb0', '#f2f2ee'];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU + 0.4,
        r = 0.36 + wobble(k) * 0.06;
      sp(g, 0.022, PETALS[k % 3], Math.cos(a) * r, 0.08, Math.sin(a) * r);
    }
    // Het zwaard: recht gebouwd, en dan als geheel schuin in de rots gezet met de platte kant naar de camera
    const sword = new T3.Group();
    sword.position.set(0.02, 0.3, 0.02);
    sword.rotation.set(0.07, Math.PI / 4, -0.15, 'YXZ');
    bx(sword, 0.058, 0.52, 0.016, STEEL);
    bx(sword, 0.014, 0.5, 0.022, '#aab4bf', 0, 0.01, 0);
    bx(sword, 0.24, 0.036, 0.05, GOLD, 0, 0.52, 0);
    for (const side of [-1, 1]) sp(sword, 0.028, GOLD, side * 0.12, 0.538, 0);
    cy(sword, 0.02, 0.14, '#5a2f22', 0, 0.556, 0, 6);
    sp(sword, 0.036, GOLD, 0, 0.72, 0, 1);
    mk(gOct(), RUBY, sword, 0, 0.538, 0.03, 0.022, 0.022, 0.012);
    dissolve(g, sword);
    // De lichtbundel uit de hemel, en een gouden krans die langzaam om het gevest draait
    lightShaft(g, 0.02, 0.32, 0.02, 0.17, 0.035, 2.7, SUNBEAM);
    const halo = new T3.Group();
    halo.position.set(0.04, 0.98, 0.04);
    halo.userData.spin = 0.8;
    halo.userData.float = 0.05;
    mk(gTorus(0.2, 0.012, 5, 20), SUNGLOW, halo, 0, 0, 0, 1, 1, 1).rotation.x = Math.PI / 2;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU;
      sp(halo, 0.026, SUNGLOW, Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, 1);
    }
    g.add(mergeStatic(halo));
  },

  // Drakenrots: een levende draak op een rots vol goud
  dragon: dragonRock,

  // Vliegende Hollander: een spookschip dat boven een mistige poel zweeft
  dutchman: ghostPool,

  clockwork(g) {
    // Groot Uurwerk: een open klokkentoren waarin je de tandwielen ziet draaien, met een slinger en twee wijzerplaten
    const IRON = '#3d3f45',
      BRICK = '#8a4a38',
      FACE = '#f6f0dc',
      TRIM = C.bronze;
    cy(g, 0.94, 0.1, C.stoned, 0, 0, 0, 8);
    cy(g, 0.8, 0.08, C.stone, 0, 0.1, 0, 8);
    // Het geraamte: vier ijzeren palen met dwarsbalken; de twee kanten van de camera af zijn dichtgemetseld
    for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) bx(g, 0.1, 1.46, 0.1, IRON, x, 0.18, z);
    for (const y of [0.18, 0.9, 1.56]) {
      for (const z of [-0.5, 0.5]) bx(g, 1.1, 0.07, 0.07, IRON, 0, y, z);
      for (const x of [-0.5, 0.5]) bx(g, 0.07, 0.07, 1.1, IRON, x, y, 0);
    }
    bx(g, 1.0, 1.4, 0.06, BRICK, 0, 0.2, -0.5);
    bx(g, 0.06, 1.4, 1.0, BRICK, -0.5, 0.2, 0);
    bx(g, 0.96, 0.05, 0.96, '#4a3a2c', 0, 0.18, 0);
    // De tandwielen: twee paren die in elkaar grijpen (elk paar draait tegen elkaar in)
    gear(g, -0.1, 0.66, 0.4, 0.36, 14, 'z', 0.5);
    gear(g, 0.3, 1.12, 0.36, 0.2, 9, 'z', -0.9);
    gear(g, 0.4, 0.62, -0.08, 0.32, 12, 'x', -0.6);
    gear(g, 0.36, 1.1, -0.36, 0.18, 8, 'x', 1.05);
    // De slinger hangt aan de voorkant en slingert rustig heen en weer
    const pendulum = new T3.Group();
    pendulum.position.set(0.1, 1.5, 0.52);
    pendulum.userData.swing = 0.32;
    pendulum.userData.swingSpeed = 2.4;
    bx(pendulum, 0.022, 0.86, 0.022, IRON, 0, -0.86, 0);
    mk(gCyl(1, 1, 14), GOLD, pendulum, 0, -0.92, -0.02, 0.11, 0.04, 0.11).rotation.x = Math.PI / 2;
    g.add(mergeStatic(pendulum));
    // De kop met de wijzerplaten (naar +z en naar +x), een leien dak en een gouden piek
    const top = 1.63;
    bx(g, 1.24, 0.92, 1.24, '#e9dfc8', 0, top, 0);
    bx(g, 1.3, 0.06, 1.3, TRIM, 0, top, 0);
    bx(g, 1.3, 0.06, 1.3, TRIM, 0, top + 0.9, 0);
    const cy0 = top + 0.47;
    for (const front of [true, false]) {
      // De plaat zelf, een koperen rand en twaalf streepjes
      const plate = new T3.Group();
      plate.position.set(front ? 0 : 0.625, cy0, front ? 0.625 : 0);
      if (!front) plate.rotation.y = Math.PI / 2;
      mk(gCyl(1, 1, 20), M_(TRIM), plate, 0, 0, 0, 0.42, 0.012, 0.42).rotation.x = Math.PI / 2;
      mk(gCyl(1, 1, 20), M_(FACE), plate, 0, 0, 0.004, 0.37, 0.014, 0.37).rotation.x = Math.PI / 2;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU,
          tick = mk(GB, M_(IRON), plate, Math.sin(a) * 0.29, Math.cos(a) * 0.29, 0.02, 0.022, 0.06, 0.008);
        tick.rotation.z = -a;
      }
      dissolve(g, plate);
      // De wijzers draaien met de klok mee (de kleine langzaam, de grote sneller)
      for (const [len, wide, speed] of [
        [0.2, 0.034, -0.12],
        [0.3, 0.022, -0.9],
      ]) {
        const holder = new T3.Group(),
          hand = new T3.Group();
        holder.position.set(front ? 0 : 0.652, cy0, front ? 0.652 : 0);
        if (!front) holder.rotation.y = Math.PI / 2;
        hand.userData.spin = speed;
        hand.userData.axis = 'z';
        bx(hand, wide, len, 0.01, IRON, 0, -0.03, 0);
        holder.add(hand);
        g.add(holder);
      }
      const hub = mk(gCyl(1, 1, 8), GOLD, g, front ? 0 : 0.652, cy0, front ? 0.652 : 0, 0.03, 0.02, 0.03);
      hub.rotation[front ? 'x' : 'z'] = front ? Math.PI / 2 : -Math.PI / 2;
    }
    mk(gCyl(0, Math.SQRT1_2, 4), M_(C.slate), g, 0, top + 0.96, 0, 1.4, 0.62, 1.4, Math.PI / 4);
    for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) cn(g, 0.06, 0.24, TRIM, x, top + 0.96, z, 5);
    cy(g, 0.014, 0.3, GOLD, 0, top + 1.56, 0, 4);
    sp(g, 0.05, GOLD, 0, top + 1.9, 0, 1);
    // Stoompijpen opzij
    for (const z of [-0.2, 0.15]) {
      cy(g, 0.05, 1.2, TRIM, -0.62, 0.18, z, 8);
      cy(g, 0.065, 0.06, IRON, -0.62, 1.38, z, 8);
    }
  },

  starcrystal(g) {
    // Sterrenkristal: een zwevend kristal boven een donker podium, met ringen die eromheen wentelen
    const DARK = '#2b2f3a',
      PLATE = '#3a4050';
    cy(g, 0.96, 0.1, DARK, 0, 0, 0, 6);
    cy(g, 0.72, 0.08, PLATE, 0, 0.1, 0, 6);
    cy(g, 0.34, 0.05, '#565d70', 0, 0.18, 0, 12);
    mk(gTorus(0.5, 0.02, 4, 24), STAR, g, 0, 0.19, 0, 1, 1, 1).rotation.x = Math.PI / 2;
    // Zes masten op de hoeken, elk met een lichtje bovenop en een gloeiende streep naar het midden
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU,
        x = Math.cos(a),
        z = Math.sin(a);
      bx(g, 0.1, 0.5 + (k % 2) * 0.22, 0.1, PLATE, x * 0.84, 0.1, z * 0.84, -a);
      mk(gOct(), k % 2 ? STAR : CYANM, g, x * 0.84, 0.7 + (k % 2) * 0.22, z * 0.84, 0.05, 0.08, 0.05);
      bx(g, 0.38, 0.012, 0.03, k % 2 ? STAR : CYANM, x * 0.52, 0.18, z * 0.52, -a);
    }
    // Losse brokken steen die door het kristal van de grond getild zijn
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + 0.7,
        r = 0.5 + wobble(k) * 0.25;
      boulder(
        g,
        Math.cos(a) * r,
        0.4 + wobble(k + 4) * 0.35,
        Math.sin(a) * r,
        0.07,
        0.09,
        0.06,
        wobble(k + 8) * 6,
        '#4a5063',
      );
    }
    lightShaft(g, 0, 0.2, 0, 0.3, 0.1, 1.15, STARBEAM);
    // Het kristal zelf: een grote spitse steen met een witte kern en splinters eromheen; het zweeft en draait
    const crystal = new T3.Group();
    crystal.position.set(0, 1.75, 0);
    crystal.userData.spin = 0.45;
    crystal.userData.float = 0.1;
    mk(gOct(), STAR, crystal, 0, 0, 0, 0.3, 0.72, 0.3);
    mk(gOct(), STARCORE, crystal, 0, 0, 0, 0.15, 0.4, 0.15, Math.PI / 4);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU,
        r = 0.46 + (k % 2) * 0.12;
      mk(
        gOct(),
        k % 3 ? STAR : CYANM,
        crystal,
        Math.cos(a) * r,
        (wobble(k + 12) - 0.5) * 0.7,
        Math.sin(a) * r,
        0.045,
        0.13,
        0.045,
      );
    }
    g.add(mergeStatic(crystal));
    // Drie ringen, elk om een eigen as en met een eigen tempo
    for (const [radius, axis, speed, tilt] of [
      [0.74, 'x', 0.6, 0],
      [0.88, 'z', -0.42, 0.5],
      [1.0, 'y', 0.28, 1.15],
    ] as [number, 'x' | 'y' | 'z', number, number][]) {
      const holder = new T3.Group(),
        ring = new T3.Group();
      holder.position.set(0, 1.75, 0);
      holder.rotation.x = tilt;
      ring.userData.spin = speed;
      ring.userData.axis = axis;
      // (de ring ligt in het vlak dat bij zijn as past, zodat hij als een hoepel wentelt)
      const band = mk(gTorus(radius, 0.022, 5, 40), GOLD, ring, 0, 0, 0, 1, 1, 1);
      if (axis === 'y') band.rotation.x = Math.PI / 2;
      else if (axis === 'x') band.rotation.y = Math.PI / 4;
      else band.rotation.y = Math.PI / 2;
      for (const side of [-1, 1]) {
        const bead = mk(gOct(), STAR, ring, 0, 0, 0, 0.05, 0.05, 0.05);
        if (axis === 'y') bead.position.set(side * radius, 0, 0);
        else if (axis === 'x')
          bead.position.set(side * radius * Math.SQRT1_2, 0, -side * radius * Math.SQRT1_2);
        else bead.position.set(0, side * radius, 0);
      }
      mergeStatic(ring);
      holder.add(ring);
      g.add(holder);
    }
  },
};

/** De kleur van de vonkjes die om een monument dwarrelen (zie legendSparkle in sync.ts). */
export const LEGEND_SPARK: Record<string, number> = {
  worldtree: 0x9dffb8,
  swordstone: 0xffe08a,
  dragon: 0xffa040,
  dutchman: 0x7ff0e0,
  clockwork: 0xffd98a,
  starcrystal: 0xb9a6ff,
};
