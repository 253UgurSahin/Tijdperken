// 3D-figuurtjes voor dorpelingen, soldaten en vijanden.
import * as T3 from 'three';
import { RES } from '../data/resources';
import { C, CYANM, GB, TEAM, TEAMD, VIOLETM, bx, cn, cy, gIco, mat, mk, paint, roundBx, sp } from './kit';

const SKIN = ['#e2b48c', '#c99470', '#a8754f', '#f0c8a0'];
const BOOT = '#3a2e22'; // laarzen en riem
const JOBCOL: Record<string, string> = {
  auto: '#cdbf9c',
  build: '#d9773a',
  food: '#c9a14a',
  wood: '#8a6a44',
  stone: '#8b8f88',
  sand: '#d8c184',
};
/** Hoe een poppetje eruitziet: shirt, broek, sjerp, hoofddeksel, huidskleur, gereedschap, schild. */
interface PersonOpts {
  shirt: string;
  pants?: string;
  sash?: string;
  /** Borststuk en pluim in de kleur van het leger (soldaten en vijanden). */
  tabard?: string;
  crest?: string | null;
  hat?: string;
  hatc?: string;
  skin?: number;
  tool?: string;
  shield?: string;
  /** Veer op de hoed, stalen borstplaat en bontkraag (kleuren). */
  plume?: string;
  armor?: string;
  fur?: string;
  /** 1 = rond schild in plaats van een recht schild; 1 = pijlkoker op de rug. */
  round?: number;
  quiver?: number;
  /** Gloeiend materiaal van het vizier en van het wapen (soldaten uit de toekomst). */
  visor?: T3.Material;
  glow?: T3.Material;
  /** Een tasje op de heup (dorpelingen). */
  satchel?: boolean;
}
/** De armen en benen van een poppetje, om ze te laten bewegen (zie sync.ts). */
export interface Limbs {
  lL: T3.Group;
  lR: T3.Group;
  aL: T3.Group;
  aR: T3.Group;
}
function person(g: T3.Group, o: PersonOpts) {
  const sk = SKIN[o.skin || 0];
  const lL = new T3.Group(),
    lR = new T3.Group(),
    aL = new T3.Group(),
    aR = new T3.Group();
  lL.position.set(-0.05, 0.2, 0);
  lR.position.set(0.05, 0.2, 0);
  // (lijf, armen en benen hebben afgeronde hoeken: dat oogt als een mens in plaats van een stapel blokken)
  roundBx(lL, 0.06, 0.2, 0.07, o.pants || '#4a4038', 0, -0.2, 0);
  roundBx(lR, 0.06, 0.2, 0.07, o.pants || '#4a4038', 0, -0.2, 0);
  // Laarzen onder de broekspijpen
  roundBx(lL, 0.066, 0.05, 0.085, BOOT, 0, -0.2, 0.006);
  roundBx(lR, 0.066, 0.05, 0.085, BOOT, 0, -0.2, 0.006);
  roundBx(g, 0.18, 0.2, 0.11, o.shirt, 0, 0.2, 0);
  roundBx(g, 0.186, 0.025, 0.116, BOOT, 0, 0.2, 0); // riem
  roundBx(g, 0.2, 0.045, 0.12, o.shirt, 0, 0.36, 0); // schouders: bovenaan net iets breder
  cy(g, 0.028, 0.05, sk, 0, 0.395, 0, 6); // hals
  bx(g, 0.09, 0.016, 0.1, BOOT, 0, 0.395, 0.01); // kraag
  // Twee ogen aan de voorkant van het hoofd, en een neusje
  for (const x of [-0.026, 0.026]) bx(g, 0.014, 0.014, 0.01, '#2a211c', x, 0.475, 0.068);
  bx(g, 0.012, 0.02, 0.012, sk, 0, 0.455, 0.075);
  // Tasje op de heup (dorpelingen) of schouderstukken (met een borstplaat)
  if (o.satchel) {
    bx(g, 0.065, 0.075, 0.04, '#7a5a3a', -0.1, 0.21, 0.0);
    bx(g, 0.012, 0.16, 0.012, '#5a4030', 0.06, 0.24, 0.058).rotation.z = 0.7; // het riempje
  }
  if (o.armor) for (const x of [-0.11, 0.11]) sp(g, 0.038, o.armor, x, 0.385, 0, 1, 0.8);
  if (o.sash) roundBx(g, 0.185, 0.05, 0.115, o.sash, 0, 0.32, 0);
  // Soldaten en vijanden dragen een gekleurd borststuk: blauw = jouw leger, rood = vijand
  if (o.tabard) roundBx(g, 0.19, 0.15, 0.118, o.tabard, 0, 0.21, 0);
  sp(g, 0.075, sk, 0, 0.47, 0, 1); // (rond: 80 vlakjes in plaats van 20)
  if (o.hat === 'helmet') sp(g, 0.085, o.hatc || '#8e979f', 0, 0.5, 0, 1, 0.7);
  else if (o.hat === 'cap') bx(g, 0.15, 0.05, 0.15, o.hatc || '#5b6644', 0, 0.52, 0);
  else if (o.hat === 'hood') cn(g, 0.1, 0.16, o.hatc || '#6b5a40', 0, 0.48, 0, 6);
  else if (o.hat === 'hair') sp(g, 0.078, '#3b2a1a', 0, 0.5, -0.01, 1, 0.6);
  else if (o.hat === 'straw')
    cn(g, 0.13, 0.08, '#d9c27a', 0, 0.5, 0, 8); // strohoed van dorpelingen
  else if (o.hat === 'horned') {
    // Barbaar: helm met twee hoorns
    sp(g, 0.085, o.hatc || '#6e6a64', 0, 0.5, 0, 1, 0.7);
    for (const x of [-1, 1]) cn(g, 0.025, 0.12, '#e8e0c8', x * 0.09, 0.5, 0, 5).rotation.z = -x * 0.9;
  } else if (o.hat === 'tricorn') {
    cy(g, 0.12, 0.03, o.hatc || '#2a2420', 0, 0.52, 0, 3);
    cy(g, 0.07, 0.06, o.hatc || '#2a2420', 0, 0.54, 0, 8);
  } else if (o.hat === 'widebrim') {
    // Brede hoed (musketier, kurassier), soms met een veer
    cy(g, 0.14, 0.02, o.hatc || '#2a2420', 0, 0.52, 0, 10);
    cy(g, 0.07, 0.08, o.hatc || '#2a2420', 0, 0.53, 0, 8);
    if (o.plume) bx(g, 0.03, 0.1, 0.12, o.plume, 0.06, 0.56, -0.02).rotation.x = -0.4;
  } else if (o.hat === 'morion') {
    // Morion: stalen helm met rand en kam (pikenier)
    sp(g, 0.085, o.hatc || '#7d868e', 0, 0.5, 0, 1, 0.75);
    cy(g, 0.12, 0.015, o.hatc || '#7d868e', 0, 0.5, 0, 10);
    bx(g, 0.02, 0.07, 0.14, o.hatc || '#7d868e', 0, 0.54, 0);
  } else if (o.hat === 'visor') {
    // Toekomsthelm met een gloeiend vizier
    sp(g, 0.09, o.hatc || '#2a2c34', 0, 0.48, 0, 1, 1.05);
    // (wie een vizierhelm draagt, heeft in de lijst hieronder altijd ook een vizier)
    mk(GB, o.visor!, g, 0, 0.45, 0.075, 0.13, 0.045, 0.04);
  }
  if (o.crest) bx(g, 0.03, 0.08, 0.12, o.crest, 0, 0.57, 0); // pluim op de helm, in legerkleur
  if (o.fur) roundBx(g, 0.22, 0.07, 0.14, o.fur, 0, 0.36, 0); // bontkraag over de schouders
  if (o.armor) roundBx(g, 0.195, 0.14, 0.125, o.armor, 0, 0.24, 0); // stalen borstplaat
  aL.position.set(-0.12, 0.38, 0);
  aR.position.set(0.12, 0.38, 0);
  roundBx(aL, 0.05, 0.18, 0.06, o.shirt, 0, -0.18, 0);
  roundBx(aR, 0.05, 0.18, 0.06, o.shirt, 0, -0.18, 0);
  // Een ronde schouder bovenop elke arm (anders eindigt de mouw in een plat vlakje)
  sp(aL, 0.03, o.shirt, 0, -0.005, 0, 1, 0.8);
  sp(aR, 0.03, o.shirt, 0, -0.005, 0, 1, 0.8);
  // Handen in huidskleur onderaan de mouwen
  roundBx(aL, 0.046, 0.04, 0.052, sk, 0, -0.2, 0);
  roundBx(aR, 0.046, 0.04, 0.052, sk, 0, -0.2, 0);
  if (o.tool) {
    const t = new T3.Group();
    t.position.set(0, -0.17, 0.04);
    aR.add(t);
    if (o.tool === 'spear') {
      cy(t, 0.012, 0.6, C.woodd, 0, -0.2, 0, 4);
      cn(t, 0.025, 0.08, '#c9ccce', 0, 0.4, 0, 4);
    } else if (o.tool === 'axe') {
      cy(t, 0.012, 0.26, C.woodd, 0, -0.05, 0, 4);
      bx(t, 0.08, 0.06, 0.02, '#b8bcbf', 0.03, 0.15, 0);
    } else if (o.tool === 'pick') {
      cy(t, 0.012, 0.26, C.woodd, 0, -0.05, 0, 4);
      bx(t, 0.16, 0.025, 0.025, '#9a9ea2', 0, 0.19, 0);
    } else if (o.tool === 'hoe') {
      cy(t, 0.012, 0.3, C.woodd, 0, -0.08, 0, 4);
      bx(t, 0.06, 0.02, 0.06, '#9a9ea2', 0, 0.2, 0.02);
    } else if (o.tool === 'hammer') {
      cy(t, 0.012, 0.2, C.woodd, 0, -0.03, 0, 4);
      bx(t, 0.07, 0.05, 0.05, '#6e6a64', 0, 0.15, 0);
    } else if (o.tool === 'bow') {
      bx(t, 0.015, 0.34, 0.015, C.woodd, 0, -0.05, 0.05);
    } else if (o.tool === 'sword') {
      bx(t, 0.02, 0.26, 0.01, '#d4d8db', 0, 0, 0);
    } else if (o.tool === 'gun') {
      bx(t, 0.03, 0.03, 0.32, '#2e3236', 0, 0.02, 0.1);
    } else if (o.tool === 'pike') {
      // Piek: veel langer dan een speer
      cy(t, 0.012, 1.0, C.woodd, 0, -0.3, 0, 4);
      cn(t, 0.022, 0.1, '#c9ccce', 0, 0.7, 0, 4);
    } else if (o.tool === 'javelin') {
      cy(t, 0.01, 0.45, '#9a7a50', 0, -0.12, 0, 4);
      cn(t, 0.02, 0.06, '#b8bcbf', 0, 0.33, 0, 4);
    } else if (o.tool === 'bigaxe') {
      cy(t, 0.014, 0.34, C.woodd, 0, -0.08, 0, 4);
      bx(t, 0.12, 0.09, 0.02, '#a9adb0', 0.05, 0.16, 0);
    } else if (o.tool === 'blaster') {
      bx(t, 0.04, 0.05, 0.34, '#2a2c34', 0, 0.02, 0.1);
      mk(GB, o.glow || CYANM, t, 0, 0.035, 0.24, 0.02, 0.02, 0.1);
    } else if (o.tool === 'sling') {
      bx(t, 0.01, 0.12, 0.01, '#7a5a36', 0, 0, 0);
    }
  }
  if (o.shield && o.round) {
    const sh = cy(aL, 0.1, 0.02, o.shield, -0.035, -0.18, 0, 10);
    sh.rotation.z = Math.PI / 2;
    sp(aL, 0.025, '#b8bcbf', -0.06, -0.18, 0);
  } else if (o.shield) bx(aL, 0.02, 0.16, 0.12, o.shield, -0.03, -0.24, 0);
  // Pijlkoker met speren op de rug
  if (o.quiver) {
    bx(g, 0.06, 0.2, 0.06, '#6b4a32', 0.05, 0.18, -0.08);
    for (const x of [0.035, 0.065]) cy(g, 0.008, 0.36, '#9a7a50', x, 0.18, -0.08, 4);
  }
  g.add(lL, lR, aL, aR);
  const limbs: Limbs = { lL, lR, aL, aR };
  g.userData.limbs = limbs;
  const cr = new T3.Mesh(GB, mat('#8a6a44'));
  cr.scale.set(0.12, 0.12, 0.08);
  cr.position.set(0, 0.22, -0.1);
  cr.visible = false;
  g.add(cr);
  g.userData.carry = cr;
  return g;
}
const JOBTOOL: Record<string, string> = {
  wood: 'axe',
  stone: 'pick',
  copper: 'pick',
  tin: 'pick',
  iron: 'pick',
  gold: 'pick',
  coal: 'pick',
  lithium: 'pick',
  sand: 'hoe',
  food: 'hoe',
  build: 'hammer',
};
// Dorpelingen: kleiner, gewone werkkleding in de kleur van hun taak, geen legerkleuren
export function makeVillager(job: string): T3.Group {
  const g = new T3.Group();
  g.scale.setScalar(1.12);
  person(g, {
    shirt: JOBCOL[job] || (RES[job] ? RES[job].c : '#cdbf9c'),
    pants: '#6b5a44',
    tool: JOBTOOL[job],
    hat: job === 'build' ? 'cap' : job === 'food' || job === 'auto' ? 'straw' : 'hair',
    hatc: '#c9a14a',
    skin: (job || '').length % 4,
    satchel: true,
  });
  return g;
}
// Een paard (lijf, vier benen, hoofd), gebruikt door ridders, kurassiers en de strijdwagen
function horse(g: T3.Object3D, c: string, cd: string, z = 0) {
  roundBx(g, 0.16, 0.2, 0.46, c, 0, 0.24, z, true); // (een rond lijf, liggend)
  for (const [x, dz] of [
    [-0.06, -0.16],
    [0.06, -0.16],
    [-0.06, 0.16],
    [0.06, 0.16],
  ])
    roundBx(g, 0.05, 0.24, 0.05, cd, x, 0, z + dz);
  roundBx(g, 0.08, 0.18, 0.1, c, 0, 0.36, z + 0.22);
  bx(g, 0.03, 0.12, 0.08, cd, 0, 0.4, z + 0.16); // manen
  bx(g, 0.03, 0.14, 0.04, cd, 0, 0.2, z - 0.24); // staart
  // Hoeven, oren, ogen en een zadel met een dekje
  for (const [x, dz] of [
    [-0.06, -0.16],
    [0.06, -0.16],
    [-0.06, 0.16],
    [0.06, 0.16],
  ])
    bx(g, 0.055, 0.04, 0.055, '#2a211c', x, 0, z + dz);
  for (const x of [-0.03, 0.03]) cn(g, 0.015, 0.05, cd, x, 0.54, z + 0.19, 4);
  for (const x of [-0.035, 0.035]) bx(g, 0.012, 0.012, 0.01, '#2a211c', x, 0.49, z + 0.27);
  bx(g, 0.2, 0.03, 0.22, '#8f3d32', 0, 0.44, z);
  bx(g, 0.16, 0.05, 0.14, '#5a3a24', 0, 0.46, z);
}
// Wiel dat dwars op de rijrichting staat
function wheel(g: T3.Object3D, r: number, x: number, y: number, z: number, c = C.woodd) {
  const w = cy(g, r, 0.04, c, x, y, z, 10);
  w.rotation.z = Math.PI / 2;
  w.position.x = x + (x > 0 ? 0.04 : 0);
  return w;
}
// Sommige voertuigen zijn in de lengte langs x gebouwd; draai ze zodat de neus naar voren (z) wijst
function faceForward(g: T3.Group): T3.Group {
  const h = new T3.Group();
  h.add(...g.children);
  h.rotation.y = -Math.PI / 2;
  g.add(h);
  return g;
}
/**
 * Een soldaat of vijand. `foe`: rood (vijand) in plaats van blauw (jouw leger).
 * `colour`: een eigen kleur, voor de soldaten van een rivaal (zie game/rivals.ts).
 */
export function makeUnit(k: string, foe: boolean, colour?: string): T3.Group {
  const g = new T3.Group(),
    T = colour || (foe ? paint.foe : TEAM),
    TD = colour ? darker(colour) : foe ? '#7a2a24' : TEAMD;
  if (k === 'tank') {
    bx(g, 0.7, 0.22, 0.44, foe ? '#5a3a32' : '#5b6644', 0, 0.06, 0);
    bx(g, 0.74, 0.1, 0.12, '#2e3236', 0, 0, 0.2);
    bx(g, 0.74, 0.1, 0.12, '#2e3236', 0, 0, -0.2);
    bx(g, 0.34, 0.16, 0.3, foe ? '#6a3a32' : '#6b7650', 0, 0.28, 0);
    bx(g, 0.5, 0.05, 0.05, '#3a3f33', 0.3, 0.34, 0); // kanonloop
    bx(g, 0.14, 0.04, 0.14, T, 0, 0.44, 0);
    return faceForward(g);
  }
  if (k === 'fieldgun') {
    const b = cy(g, 0.05, 0.55, '#2e3236', 0, 0.22, 0, 8);
    b.rotation.z = -(Math.PI / 2 - 0.2); // loop wijst naar voren, iets omhoog
    b.position.x = -0.05;
    for (const z of [-0.15, 0.15]) {
      const w = cy(g, 0.14, 0.04, C.woodd, 0, 0.14, z, 10);
      w.rotation.x = Math.PI / 2;
    }
    bx(g, 0.3, 0.04, 0.04, C.woodd, -0.25, 0.08, 0);
    const p = new T3.Group();
    p.position.x = -0.35;
    person(p, { shirt: T, hat: 'cap', hatc: TD });
    p.rotation.y = Math.PI / 2;
    g.add(p);
    return faceForward(g);
  }
  if (k === 'drone') {
    const b = new T3.Group();
    b.position.y = 0.9;
    bx(b, 0.22, 0.06, 0.22, foe ? '#7a2a24' : '#1b8188', 0, 0, 0);
    for (const [x, z] of [
      [-0.18, -0.18],
      [0.18, -0.18],
      [-0.18, 0.18],
      [0.18, 0.18],
    ]) {
      bx(b, 0.2, 0.02, 0.03, C.dmetal, x / 2, 0.02, z / 2, Math.atan2(z, x));
      const r = cy(b, 0.09, 0.01, '#cfd6da', x, 0.05, z, 8);
      r.userData.rotor = 1;
    }
    mk(gIco(0), foe ? mat(paint.foeBright, { e: paint.foeBright }) : CYANM, b, 0, -0.03, 0, 0.04, 0.04, 0.04);
    g.add(b);
    g.userData.fly = b;
    return g;
  }
  if (k === 'knight') {
    horse(g, '#6b4a32', '#5a3e2a');
    bx(g, 0.18, 0.04, 0.2, T, 0, 0.42, -0.02); // zadeldek in legerkleur
    const p = new T3.Group();
    p.position.y = 0.28;
    person(p, { shirt: '#9aa3ae', tabard: T, crest: T, hat: 'helmet', tool: 'spear', shield: T });
    g.add(p);
    g.userData.rider = p;
    return g;
  }
  if (k === 'raider') {
    horse(g, '#4a3a2a', '#3a2a1e');
    const p = new T3.Group();
    p.position.y = 0.28;
    person(p, {
      shirt: '#7a3434',
      tabard: paint.foe,
      crest: paint.foe,
      hat: 'helmet',
      hatc: '#5d5f63',
      tool: 'sword',
      shield: paint.foe,
    });
    g.add(p);
    return g;
  }
  if (k === 'wolf') {
    bx(g, 0.14, 0.14, 0.4, '#7d7466', 0, 0.14, 0);
    bx(g, 0.11, 0.11, 0.14, '#8a8274', 0, 0.2, 0.24);
    cn(g, 0.03, 0.06, '#6d6458', 0.03, 0.3, 0.24, 4);
    cn(g, 0.03, 0.06, '#6d6458', -0.03, 0.3, 0.24, 4);
    for (const [x, z] of [
      [-0.05, -0.13],
      [0.05, -0.13],
      [-0.05, 0.13],
      [0.05, 0.13],
    ])
      bx(g, 0.04, 0.14, 0.04, '#6d6458', x, 0, z);
    bx(g, 0.04, 0.04, 0.18, '#6d6458', 0, 0.2, -0.26);
    return g;
  }
  if (k === 'armored') {
    bx(g, 0.62, 0.3, 0.4, '#5a3a32', 0, 0.08, 0);
    for (const [x, z] of [
      [-0.2, -0.2],
      [0.2, -0.2],
      [-0.2, 0.2],
      [0.2, 0.2],
    ]) {
      const w = cy(g, 0.09, 0.05, '#1e1e1e', x, 0.1, z, 8);
      w.rotation.x = Math.PI / 2;
    }
    bx(g, 0.18, 0.1, 0.16, '#4a2e28', 0, 0.38, 0);
    bx(g, 0.3, 0.04, 0.04, '#2e2e2e', 0.2, 0.42, 0);
    return faceForward(g);
  }
  if (k === 'cuirassier') {
    // Kurassier: donker paard, stalen borstplaat en hoed met veer
    horse(g, '#3a2a1e', '#2a1e16');
    bx(g, 0.18, 0.04, 0.2, T, 0, 0.42, -0.02);
    const p = new T3.Group();
    p.position.y = 0.28;
    person(p, {
      shirt: '#4a4f56',
      armor: '#6e767e',
      sash: T,
      hat: 'widebrim',
      plume: T,
      tool: 'sword',
    });
    g.add(p);
    g.userData.rider = p;
    return g;
  }
  if (k === 'chariot') {
    // Strijdwagen: paard voorop, tweewielige bak met een menner erachter
    horse(g, '#8a6a44', '#6b4a32', 0.2);
    bx(g, 0.04, 0.04, 0.4, C.woodd, 0, 0.26, -0.05);
    bx(g, 0.32, 0.16, 0.22, '#9a7a50', 0, 0.14, -0.28);
    bx(g, 0.33, 0.04, 0.23, C.bronze, 0, 0.3, -0.28);
    for (const x of [-0.18, 0.18]) wheel(g, 0.13, x, 0.13, -0.28);
    const p = new T3.Group();
    p.position.set(0, 0.16, -0.3);
    person(p, { shirt: '#b9853a', tabard: T, hat: 'helmet', hatc: C.bronze, crest: T, tool: 'spear' });
    g.add(p);
    g.userData.rider = p;
    return g;
  }
  if (k === 'trebuchet') {
    // Blijde: houten werpgeschut op wielen met een tegengewicht, en een bedienaar
    bx(g, 0.26, 0.06, 0.6, C.woodd, 0, 0.1, 0);
    for (const x of [-0.15, 0.15]) {
      for (const z of [-0.22, 0.22]) wheel(g, 0.09, x, 0.09, z);
      bx(g, 0.04, 0.6, 0.04, C.wood, x * 0.8, 0.12, -0.12).rotation.x = 0.3;
      bx(g, 0.04, 0.6, 0.04, C.wood, x * 0.8, 0.12, 0.2).rotation.x = -0.3;
    }
    const ax = cy(g, 0.02, 0.3, C.dmetal, 0.15, 0.68, 0.04, 6);
    ax.rotation.z = Math.PI / 2;
    const arm = bx(g, 0.04, 0.7, 0.04, '#7a5a36', 0, 0.6, 0.12);
    arm.rotation.x = -0.75; // werparm schuin omhoog naar achteren
    arm.name = 'arm'; // beweegt bij het werpen (zie animate.ts)
    bx(g, 0.02, 0.12, 0.02, '#5a4a3a', 0, 0.98, -0.4); // slinger aan het eind
    bx(g, 0.16, 0.14, 0.14, '#6e6a64', 0, 0.45, 0.18); // tegengewicht
    const p = new T3.Group();
    p.position.set(0.28, 0, -0.2);
    person(p, { shirt: '#8a6a44', tabard: T, hat: 'cap', hatc: TD });
    g.add(p);
    return g;
  }
  if (k === 'bombard') {
    // Kartouw: bronzen loop op een houten affuit, met een bedienaar
    bx(g, 0.2, 0.08, 0.5, C.woodd, 0, 0.12, -0.05);
    for (const x of [-0.14, 0.14]) wheel(g, 0.14, x, 0.14, 0.05);
    const b = cy(g, 0.075, 0.55, C.bronze, 0, 0.24, -0.12, 10, 0.06);
    b.rotation.x = Math.PI / 2 - 0.15;
    cy(g, 0.085, 0.04, '#8a6228', 0, 0.24, 0.34, 10).rotation.x = Math.PI / 2;
    for (const [x, z] of [
      [-0.12, -0.32],
      [-0.05, -0.36],
    ])
      sp(g, 0.035, '#2a2c30', x, 0.03, z);
    const p = new T3.Group();
    p.position.set(0.3, 0, -0.25);
    person(p, { shirt: '#5a3a2a', tabard: T, hat: 'widebrim', hatc: '#2a2420' });
    g.add(p);
    return g;
  }
  if (k === 'rocket') {
    // Raketwerper: vrachtwagen met een schuine bak vol raketbuizen
    const body = foe ? '#5a3a32' : '#5b6644';
    bx(g, 0.3, 0.12, 0.72, '#2e3236', 0, 0.06, 0);
    bx(g, 0.3, 0.2, 0.2, body, 0, 0.14, 0.24);
    bx(g, 0.26, 0.08, 0.02, '#6fa7c4', 0, 0.24, 0.345);
    bx(g, 0.3, 0.06, 0.46, body, 0, 0.14, -0.1);
    for (const z of [-0.24, 0.02, 0.24]) for (const x of [-0.16, 0.16]) wheel(g, 0.07, x, 0.07, z, '#1e1e1e');
    const rk = new T3.Group();
    rk.position.set(0, 0.22, -0.28);
    rk.rotation.x = -0.6;
    bx(rk, 0.26, 0.16, 0.4, body, 0, 0, 0.18);
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 3; j++) {
        const t = cy(rk, 0.03, 0.02, '#1e1e1e', -0.08 + j * 0.08, 0.05 + i * 0.07, 0.39, 6);
        t.rotation.x = Math.PI / 2;
      }
    g.add(rk);
    bx(g, 0.1, 0.04, 0.1, T, 0, 0.34, 0.24);
    return g;
  }
  if (k === 'mech') {
    // Mech: lopende robot. De benen en armen heten net als bij een mens, zodat ze meebewegen.
    const metal = foe ? '#4a2e2a' : '#5b6670',
      dark = '#2a2c34',
      glow = foe ? mat(paint.foeBright, { e: paint.foeBright }) : VIOLETM;
    const lL = new T3.Group(),
      lR = new T3.Group(),
      aL = new T3.Group(),
      aR = new T3.Group();
    for (const [l, x] of [
      [lL, -0.16],
      [lR, 0.16],
    ] as [T3.Group, number][]) {
      l.position.set(x, 0.62, 0);
      bx(l, 0.1, 0.32, 0.12, metal, 0, -0.32, 0);
      bx(l, 0.08, 0.32, 0.1, dark, 0, -0.6, 0.02);
      bx(l, 0.14, 0.05, 0.24, metal, 0, -0.62, 0.04);
      mk(GB, glow, l, 0, -0.18, 0.065, 0.04, 0.04, 0.01);
    }
    bx(g, 0.36, 0.1, 0.22, dark, 0, 0.56, 0);
    bx(g, 0.42, 0.3, 0.36, metal, 0, 0.64, 0);
    bx(g, 0.3, 0.12, 0.08, T, 0, 0.8, 0.16);
    mk(GB, glow, g, 0, 0.82, 0.19, 0.24, 0.06, 0.04); // cockpitruit
    bx(g, 0.2, 0.1, 0.16, dark, 0, 0.94, -0.06);
    cy(g, 0.01, 0.2, C.metal, 0.12, 0.94, -0.12, 4);
    for (const [a, x] of [
      [aL, -0.27],
      [aR, 0.27],
    ] as [T3.Group, number][]) {
      a.position.set(x, 0.86, 0);
      bx(a, 0.12, 0.12, 0.14, metal, 0, -0.1, 0);
      bx(a, 0.08, 0.08, 0.36, dark, 0, -0.16, 0.12);
      mk(GB, glow, a, 0, -0.14, 0.3, 0.04, 0.04, 0.02);
    }
    g.add(lL, lR, aL, aR);
    g.userData.limbs = { lL, lR, aL, aR };
    return g;
  }
  const U = {
    spear: { shirt: '#b89363', tool: 'spear', hat: 'hair' },
    slinger: { shirt: '#a08a5e', tool: 'sling', hat: 'hood' },
    warrior: { shirt: '#b9853a', tool: 'sword', hat: 'helmet', hatc: '#b9853a', shield: T },
    archer: { shirt: '#6f8f45', tool: 'bow', hat: 'hood', hatc: '#4f6a34' },
    rifle: { shirt: '#3f5f8a', tool: 'gun', hat: 'cap', hatc: '#2b3f5e', pants: '#e8e4d8' },
    soldier: { shirt: '#5f6b3c', tool: 'gun', hat: 'helmet', hatc: '#4a5530' },
    exo: { shirt: '#3c4a52', tool: 'gun', hat: 'helmet', hatc: '#2a3238', pants: '#2a3238' },
    swordsman: { shirt: '#7d848a', tool: 'sword', hat: 'helmet', hatc: '#6e767e', shield: T, round: 1 },
    // Berserker (alleen Noormannen): bontkraag, grote bijl en rond schild, zonder helm
    berserker: { shirt: '#7a5236', tool: 'bigaxe', hat: 'hair', fur: '#a08a6a', shield: T, round: 1 },
    javelin: { shirt: '#8a7a52', tool: 'javelin', hat: 'hood', hatc: '#5d5030', quiver: 1 },
    musketeer: { shirt: '#4a3a30', tool: 'gun', hat: 'widebrim', hatc: '#22201e', sash: T, pants: '#3a3430' },
    pikeman: { shirt: '#6a5a48', tool: 'pike', hat: 'morion', armor: '#9aa3ae' },
    plasma: {
      shirt: '#3a3f4e',
      tool: 'blaster',
      glow: VIOLETM,
      hat: 'visor',
      hatc: '#2a2c34',
      visor: VIOLETM,
      pants: '#2a2c34',
      armor: '#565c6e',
    },
    plunder: { shirt: '#8a4b37', tool: 'axe', hat: 'hood', hatc: '#5a3020' },
    barbarian: { shirt: '#6b4a30', tool: 'bigaxe', hat: 'horned', fur: '#8a7a62', pants: '#4a3a2a' },
    pirate: { shirt: '#3a3a4a', tool: 'gun', hat: 'tricorn', sash: '#c0453a', pants: '#e0d8c4' },
    merc: { shirt: '#6d4a3a', tool: 'gun', hat: 'cap', hatc: '#4a3a2a' },
    spacepirate: {
      shirt: '#2a2c32',
      tool: 'blaster',
      glow: mat(paint.foeBright, { e: paint.foeBright }),
      hat: 'visor',
      hatc: '#1e2026',
      visor: mat('#ff3a3a', { e: '#ff3a3a' }),
      pants: '#1e2026',
      armor: '#3e424c',
    },
  }[k] || { shirt: '#8a8a8a', tool: 'spear' };
  // Soldaten en vijanden: groter dan dorpelingen, met borststuk en pluim in hun kleur
  person(g, Object.assign({ tabard: T, crest: U.hat === 'helmet' || U.hat === 'cap' ? T : null }, U));
  g.scale.setScalar(k === 'plasma' ? 1.85 : k === 'exo' ? 1.75 : k === 'spacepirate' ? 1.7 : 1.45);
  return g;
}
// Een donkerdere tint van een kleur (#rrggbb), voor helmen en petten in de kleur van een rivaal
function darker(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const part = (shift: number) => Math.round(((n >> shift) & 255) * 0.62);
  return '#' + ((part(16) << 16) | (part(8) << 8) | part(0)).toString(16).padStart(6, '0');
}
// Model per vijandsoort, in dezelfde volgorde als FOES in data/units.ts
export const FOEK = [
  'wolf',
  'plunder',
  'barbarian',
  'raider',
  'pirate',
  'merc',
  'armored',
  'drone',
  'spacepirate',
];
