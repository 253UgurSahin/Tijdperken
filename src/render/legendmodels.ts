// De 3D-modellen van de legendarische monumenten: zes bijzondere bouwwerken met bewegende en gloeiende delen.
import * as T3 from 'three';
import { TAU } from '../config';
import {
  C,
  CYANM,
  GB,
  M_,
  bx,
  cn,
  cy,
  flame,
  gCyl,
  gDod,
  gOct,
  gTorus,
  mat,
  mergeStatic,
  mk,
  sp,
} from './kit';
import { beam, wobble } from './wondermodels';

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

// ---- Materialen ----

// Goud en staal die glimmen
const GOLD = mat('#e2b13c', { m: 0.6, r: 0.35 }),
  STEEL = mat('#e3e9f0', { m: 0.8, r: 0.22 });
// Licht dat zelf gloeit (ook 's nachts): warm goud, groen geestenlicht, spookachtig zeegroen en sterrenpaars
const SUNGLOW = mat('#fff0b8', { e: '#ffc94d', ei: 1.5 }),
  SPIRIT = mat('#d9ffe0', { e: '#6dffa6', ei: 1.5 }),
  GHOST = mat('#c9fff5', { e: '#3fe0c8', ei: 1.4 }),
  STAR = mat('#e6dcff', { e: '#8a6bff', ei: 1.7 }),
  STARCORE = mat('#ffffff', { e: '#d7ccff', ei: 2.2 }),
  EMBER = mat('#ffd76a', { e: '#ff7a1a', ei: 1.8 }),
  RUBY = mat('#ff5a4a', { e: '#ff2a1a', ei: 1.2 }),
  EMERALD = mat('#5aff8a', { e: '#1ad05a', ei: 1.1 });
/** Een doorschijnende lichtbundel: je kijkt erdoorheen, en hij verbergt niets wat erachter staat. */
function lightMaterial(colour: string, glow: string, opacity: number): T3.Material {
  const m = mat(colour, { e: glow, ei: 1.1, t: 1, o: opacity });
  m.depthWrite = false;
  return m;
}
const SUNBEAM = lightMaterial('#fff0b8', '#ffc94d', 0.2),
  GHOSTBEAM = lightMaterial('#c9fff5', '#3fe0c8', 0.16),
  STARBEAM = lightMaterial('#e6dcff', '#8a6bff', 0.22),
  MIST = lightMaterial('#e6fbf6', '#3fe0c8', 0.22);

// ---- Hulpjes ----

/** Een lichtbundel die recht omhoog staat: onderaan r0 breed, bovenaan r1, en h hoog. Geeft geen schaduw. */
function lightShaft(
  g: T3.Object3D,
  x: number,
  y: number,
  z: number,
  r0: number,
  r1: number,
  h: number,
  material: T3.Material,
) {
  const o = mk(gCyl(r1, r0, 10), material, g, x, y, z, 1, h, 1);
  o.castShadow = o.receiveShadow = false;
  return o;
}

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
 * Los een hulpgroepje op in zijn ouder. Zo kun je een onderdeel (een zwaard, een kop) eerst recht bouwen en
 * dan als geheel schuin zetten: de stukken houden hun plek, maar tellen daarna gewoon mee bij het samenvoegen.
 */
function dissolve(parent: T3.Object3D, group: T3.Group): void {
  group.updateMatrix();
  for (const part of [...group.children]) {
    part.updateMatrix();
    part.matrix.premultiply(group.matrix);
    part.matrix.decompose(part.position, part.quaternion, part.scale);
    parent.add(part);
  }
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

/** De vleugel van de draak: een vel tussen de vingers, als één platte vorm (één keer gemaakt, voor beide vleugels). */
const WING = (() => {
  // De omtrek van het vel: van de schouder langs de arm naar drie vingertoppen, met bochten ertussen
  const outline: [number, number][] = [
    [0, 0.06],
    [0.42, 0.52],
    [1.08, 0.84],
    [0.84, 0.42],
    [1.02, 0.2],
    [0.68, 0.12],
    [0.72, -0.14],
    [0.4, -0.02],
    [0.06, -0.16],
  ];
  const shape = new T3.Shape();
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const geo = new T3.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false });
  geo.translate(0, 0, -0.01);
  return geo;
})();

// ---- De monumenten ----

/** Per legendarisch monument een functie die zijn model bouwt in groep g. */
export const LEGEND_MODELS: Record<string, (g: T3.Group) => void> = {
  worldtree(g) {
    // Wereldboom: een oeroude reuzenboom op een bemoste heuvel, met lantaarns, runenstenen en dwaallichtjes
    const BARK = '#6b4a2e',
      BARKD = '#523722',
      LEAF = ['#3f7d3c', '#4c9145', '#5da551', '#6fb85c'];
    mk(gCyl(0.82, 1, 14), M_('#6b8a45'), g, 0, 0, 0, 0.96, 0.12, 0.96);
    mk(gCyl(0.7, 1, 12), M_('#7c9a4e'), g, 0, 0.12, 0, 0.6, 0.06, 0.6);
    // Wortels die over de heuvel kruipen
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU + 0.3,
        len = 0.62 + wobble(k) * 0.25,
        x = Math.cos(a),
        z = Math.sin(a);
      beam(g, x * 0.14, 0.44, z * 0.14, x * len, 0.09, z * len, 0.13, k % 2 ? BARK : BARKD);
      const x2 = Math.cos(a + 0.25) * (len + 0.2),
        z2 = Math.sin(a + 0.25) * (len + 0.2);
      beam(g, x * len, 0.1, z * len, x2, 0.03, z2, 0.07, BARKD);
    }
    // De stam: drie stukken, naar boven steeds smaller
    cy(g, 0.3, 0.62, BARK, 0, 0.12, 0, 9, 0.23);
    cy(g, 0.23, 0.55, BARKD, 0.02, 0.72, -0.01, 9, 0.19);
    cy(g, 0.19, 0.5, BARK, 0.03, 1.25, 0, 8, 0.15);
    // Een holte in de stam waar gouden licht uit schijnt (naar de camera toe)
    bx(g, 0.2, 0.34, 0.04, '#2e1f14', 0.185, 0.24, 0.185, Math.PI / 4);
    bx(g, 0.13, 0.26, 0.05, SUNGLOW, 0.2, 0.27, 0.2, Math.PI / 4);
    // Takken met elk een wolk van blad
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.5,
        r = 0.6 + wobble(k + 20) * 0.2,
        y = 1.95 + wobble(k + 30) * 0.3,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      beam(g, 0.03, 1.5, 0, x, y, z, 0.1, k % 2 ? BARK : BARKD);
      sp(g, 0.46 + wobble(k + 40) * 0.12, LEAF[k % 4], x, y + 0.12, z, 1, 0.8);
      sp(
        g,
        0.3,
        LEAF[(k + 2) % 4],
        Math.cos(a + 0.5) * (r + 0.26),
        y - 0.14,
        Math.sin(a + 0.5) * (r + 0.26),
        1,
        0.75,
      );
    }
    sp(g, 0.7, LEAF[1], 0, 2.4, 0, 1, 0.8);
    sp(g, 0.5, LEAF[2], 0.1, 2.88, -0.05, 1, 0.8);
    sp(g, 0.32, LEAF[3], 0, 3.24, 0.05, 1, 0.8);
    // Lantaarns aan de takken
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + 1.1,
        x = Math.cos(a) * 0.74,
        z = Math.sin(a) * 0.74,
        y = 1.42 - wobble(k + 50) * 0.25;
      cy(g, 0.008, 0.32, '#3a2e22', x, y, z, 3);
      sp(g, 0.055, SUNGLOW, x, y - 0.03, z, 1);
    }
    // Een kring van runenstenen, elk met een gloeiend teken aan de buitenkant
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + 0.2,
        x = Math.cos(a) * 0.86,
        z = Math.sin(a) * 0.86;
      boulder(g, x, 0.2, z, 0.09, 0.2, 0.07, -a, k % 2 ? '#8e8a83' : '#9d978b');
      bx(g, 0.03, 0.13, 0.02, SPIRIT, x * 1.085, 0.15, z * 1.085, -a + Math.PI / 2);
    }
    // Dwaallichtjes die om de boom zweven
    const spirits = new T3.Group();
    spirits.position.y = 1.2;
    spirits.userData.spin = 0.22;
    spirits.userData.float = 0.12;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU,
        r = 0.78 + wobble(k + 60) * 0.42;
      sp(
        spirits,
        0.035 + wobble(k + 70) * 0.03,
        SPIRIT,
        Math.cos(a) * r,
        wobble(k + 80) * 1.7 - 0.5,
        Math.sin(a) * r,
        1,
      );
    }
    g.add(mergeStatic(spirits));
  },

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

  dragon(g) {
    // Drakenrots: een rode draak die om een rots gekruld ligt en zijn schat bewaakt; uit zijn bek komt vuur
    const ROCK = ['#77736d', '#8a857c', '#696660'],
      RED = '#a8322a',
      REDD = '#7e2420',
      BELLY = '#d9a441',
      SPIKE = '#2e2224';
    boulder(g, 0, 0.28, 0, 0.82, 0.42, 0.78, 0.3, ROCK[0]);
    boulder(g, -0.12, 0.72, -0.1, 0.52, 0.4, 0.5, 1.2, ROCK[1]);
    boulder(g, -0.15, 1.1, -0.15, 0.3, 0.3, 0.3, 2.2, ROCK[2]);
    boulder(g, 0.62, 0.14, -0.6, 0.22, 0.2, 0.2, 0.8, ROCK[1]);
    boulder(g, -0.72, 0.12, 0.5, 0.2, 0.16, 0.22, 1.9, ROCK[2]);
    // De schat: bergjes goud met edelstenen en een kist
    sp(g, 0.34, GOLD, 0.55, 0.02, 0.6, 1, 0.42);
    sp(g, 0.2, GOLD, 0.18, 0.02, 0.84, 1, 0.4);
    bx(g, 0.18, 0.11, 0.13, '#6b4a2e', 0.82, 0.02, 0.28, 0.5);
    bx(g, 0.19, 0.03, 0.14, GOLD, 0.82, 0.13, 0.28, 0.5);
    const GEMS = [RUBY, EMERALD, CYANM];
    for (let k = 0; k < 6; k++)
      mk(
        gOct(),
        GEMS[k % 3],
        g,
        0.38 + wobble(k) * 0.36,
        0.13 + wobble(k + 5) * 0.04,
        0.46 + wobble(k + 9) * 0.3,
        0.035,
        0.045,
        0.035,
      );
    // Het lijf: een rij bollen die in een spiraal om de rots omhoog loopt, dun bij de staart en dik in het midden
    const N = 26,
      towardCamera = Math.PI / 4;
    let nx = 0,
      ny = 0,
      nz = 0;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1),
        a = towardCamera - (1 - t) * 5.3,
        ring = 0.86 - t * 0.5,
        r = 0.04 + 0.17 * Math.sin(Math.PI * (0.05 + 0.8 * t));
      nx = Math.cos(a) * ring;
      ny = 0.16 + t * 1.2;
      nz = Math.sin(a) * ring;
      // (de bollen overlappen elkaar ruim: zo lijkt het één lang lijf en geen kralensnoer)
      sp(g, r, i % 4 < 2 ? RED : REDD, nx, ny, nz, 1);
      // Een gele buik aan de buitenkant en om de andere bol een stekel op de rug
      if (i > 4 && i % 2 === 0) sp(g, r * 0.72, BELLY, nx * 1.05, ny - r * 0.4, nz * 1.05, 0);
      if (i > 1 && i % 2 === 1) cn(g, r * 0.36, r * 1.1, SPIKE, nx, ny + r * 0.8, nz, 4);
    }
    // De nek buigt omhoog naar de kop
    const hx = 0.54,
      hy = 1.84,
      hz = 0.54;
    for (let k = 1; k <= 3; k++) {
      const u = k / 4;
      sp(
        g,
        0.12 - u * 0.03,
        k % 2 ? RED : REDD,
        nx + (hx - nx) * u,
        ny + (hy - ny) * u + 0.06 * Math.sin(u * Math.PI),
        nz + (hz - nz) * u,
        1,
      );
    }
    // De kop kijkt naar de camera, een beetje omlaag
    const head = new T3.Group();
    head.position.set(hx, hy, hz);
    head.rotation.set(0.28, Math.PI / 4, 0, 'YXZ');
    bx(head, 0.21, 0.16, 0.24, RED, 0, -0.08, -0.02);
    bx(head, 0.15, 0.09, 0.2, REDD, 0, -0.06, 0.2);
    bx(head, 0.13, 0.035, 0.18, BELLY, 0, -0.1, 0.19);
    for (const side of [-1, 1]) {
      mk(GB, EMBER, head, side * 0.09, 0.015, 0.06, 0.03, 0.04, 0.055);
      cn(head, 0.036, 0.24, '#e8dcc0', side * 0.07, 0.06, -0.1, 5).rotation.x = -0.9;
      cn(head, 0.02, 0.08, SPIKE, side * 0.105, 0.0, -0.12, 4).rotation.z = -side * 1.2;
      cn(head, 0.013, 0.05, '#f2ead6', side * 0.05, -0.062, 0.27, 4).rotation.x = Math.PI;
    }
    dissolve(g, head);
    // Vuur uit de bek (de vlam geeft zelf vonken, rook en 's nachts een gloed, zie sync.ts)
    flame(g, hx + 0.27, hy - 0.24, hz + 0.27, 0.8);
    // Twee vleugels, schuin omhoog naar links en rechts
    for (const side of [-1, 1]) {
      const wing = new T3.Group();
      wing.position.set(0.16 + side * 0.1, 1.42, 0.16 - side * 0.1);
      // (rechts wijst de vleugel naar +x en -z, links gespiegeld; hij helt een beetje naar achteren)
      wing.rotation.set(-0.25, side > 0 ? Math.PI / 4 : (Math.PI * 5) / 4, 0.15, 'YXZ');
      wing.scale.setScalar(1.05);
      mk(WING, M_('#8a2622'), wing, 0, 0, 0, 1, 1, 1);
      beam(wing, 0, 0.04, 0, 0.42, 0.52, 0, 0.05, SPIKE);
      beam(wing, 0.42, 0.52, 0, 1.08, 0.84, 0, 0.035, SPIKE);
      beam(wing, 0.42, 0.52, 0, 1.02, 0.2, 0, 0.03, SPIKE);
      beam(wing, 0.42, 0.52, 0, 0.72, -0.14, 0, 0.03, SPIKE);
      dissolve(g, wing);
    }
    // De punt van de staart
    const tip = towardCamera - 5.3;
    cn(g, 0.05, 0.16, SPIKE, Math.cos(tip - 0.2) * 0.9, 0.12, Math.sin(tip - 0.2) * 0.9, 4);
  },

  dutchman(g) {
    // Vliegende Hollander: een spookschip dat boven een mistige poel zweeft, met zeegroene lichten
    const HULL = '#2f3a3b',
      DECK = '#4a5856',
      SAIL = mat('#b7d6cf', { e: '#3fe0c8', ei: 0.25 });
    // De poel, met keien en riet langs de rand en slierten mist erboven
    cy(g, 0.96, 0.03, '#24424c', 0, 0, 0, 18);
    cy(g, 0.6, 0.035, '#2f5a66', 0.08, 0, 0.05, 14);
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * TAU,
        s = 0.07 + wobble(k) * 0.07;
      boulder(g, Math.cos(a) * 0.93, 0.03, Math.sin(a) * 0.93, s, s * 0.7, s, wobble(k + 3) * 6, '#6f7572');
      if (k % 3 === 0)
        cy(g, 0.012, 0.3, '#6f8546', Math.cos(a + 0.2) * 0.86, 0.02, Math.sin(a + 0.2) * 0.86, 3);
    }
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.6,
        puff = sp(g, 0.26 + wobble(k + 20) * 0.1, MIST, Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.5, 1, 0.22);
      puff.castShadow = puff.receiveShadow = false;
    }
    lightShaft(g, 0, 0.04, 0, 0.5, 0.2, 0.75, GHOSTBEAM);
    // Het schip zweeft en deint zachtjes; het is in zijn geheel een kwartslag naar de camera gedraaid
    const ship = new T3.Group();
    ship.position.set(0, 0.86, 0);
    ship.rotation.y = -Math.PI / 4 + 0.5;
    ship.userData.float = 0.07;
    ship.userData.floatSpeed = 0.9;
    // Romp: drie lagen die naar onderen smaller worden, een spitse boeg en een hoog achterkasteel
    bx(ship, 1.2, 0.1, 0.22, HULL, 0, -0.1, 0);
    bx(ship, 1.34, 0.14, 0.34, HULL, 0.02, 0, 0);
    bx(ship, 1.38, 0.03, 0.37, '#56675f', 0.02, 0.14, 0);
    bx(ship, 0.26, 0.17, 0.26, HULL, 0.72, 0, 0, Math.PI / 4);
    bx(ship, 0.34, 0.2, 0.38, HULL, -0.52, 0.14, 0);
    bx(ship, 0.36, 0.03, 0.4, '#56675f', -0.52, 0.34, 0);
    bx(ship, 1.22, 0.02, 0.3, DECK, 0.02, 0.15, 0);
    beam(ship, 0.78, 0.14, 0, 1.2, 0.36, 0, 0.022, HULL);
    // Verlichte patrijspoorten en hekramen, en drie lantaarns
    for (let i = 0; i < 6; i++)
      for (const side of [-1, 1]) bx(ship, 0.05, 0.045, 0.012, GHOST, -0.35 + i * 0.19, 0.045, side * 0.171);
    for (const z of [-0.1, 0, 0.1]) bx(ship, 0.012, 0.07, 0.06, GHOST, -0.692, 0.2, z);
    for (const [x, y] of [
      [-0.66, 0.45],
      [1.2, 0.33],
      [0.1, 0.24],
    ])
      sp(ship, 0.04, GHOST, x, y, 0, 1);
    // Drie masten met gescheurde zeilen die vaag oplichten, en een wimpel bovenaan
    for (const [x, h] of [
      [-0.3, 0.92],
      [0.12, 1.08],
      [0.5, 0.86],
    ]) {
      cy(ship, 0.018, h, '#1f2726', x, 0.15, 0, 5);
      bx(ship, 0.02, 0.02, 0.44, '#1f2726', x, 0.15 + h * 0.36, 0);
      bx(ship, 0.02, 0.02, 0.34, '#1f2726', x, 0.15 + h * 0.74, 0);
      bx(ship, 0.022, h * 0.3, 0.38, SAIL, x + 0.03, 0.15 + h * 0.07, 0);
      bx(ship, 0.022, h * 0.24, 0.16, SAIL, x + 0.03, 0.15 + h * 0.45, -0.1);
      bx(ship, 0.022, h * 0.17, 0.12, SAIL, x + 0.03, 0.15 + h * 0.52, 0.12);
      bx(ship, 0.1, 0.045, 0.01, GHOST, x - 0.05, 0.15 + h - 0.06, 0);
    }
    // De ankerketting hangt tot in de poel
    for (let i = 0; i < 6; i++) bx(ship, 0.02, 0.07, 0.02, GHOST, 0.6, -0.16 - i * 0.11, 0.12);
    g.add(mergeStatic(ship));
  },

  clockwork(g) {
    // Groot Uurwerk: een open klokkentoren waarin je de tandwielen ziet draaien, met een slinger en twee wijzerplaten
    const IRON = '#3d3f45',
      BRICK = '#8a4a38',
      FACE = '#f6f0dc',
      TRIM = '#b9853a';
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
