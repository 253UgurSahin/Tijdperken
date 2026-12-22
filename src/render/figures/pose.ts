// Van een houding (waar staan de voeten, hoe buigt de rug, wat doen de handen) naar de stand van elk bot.
import { STYLE } from '../style';
import { ARM_DIR, BONE_SLOTS, FORE_ARM, HUMAN, JOINT, UPPER_ARM, mirror } from './rig';
import {
  add,
  axesTurn,
  clamp01,
  cross,
  dot,
  length,
  mix,
  scale,
  square,
  sub,
  turnAround,
  turnBack,
  turnBoth,
  turnOf,
  turnToward,
  turned,
  unit,
  type Rot,
  type V3,
} from './vec';

/**
 * Een houding van een mens. Afstanden in meters, hoeken in graden. Alles is een getal of een rijtje getallen,
 * zodat je tussen twee houdingen in kunt rekenen (zie motion.ts).
 */
export interface Stance {
  /** Het bekken: verschuiving vanaf rechtop staan, en draaiing [voorover, naar links, overhellen naar rechts]. */
  hips: V3;
  hipsTurn: V3;
  /** Hoe de rug buigt vanaf het bekken: [voorover, naar links, naar rechts]. */
  spine: V3;
  /** Waar het gezicht heen kijkt, los van de rug: [omlaag, naar links, scheef]. */
  head: V3;
  /** Plek van elke voet op de grond: [opzij, hoogte, naar voren]. */
  footL: V3;
  footR: V3;
  /** Voetzool: [hiel omhoog (+) of tenen omhoog (-), voet naar buiten]. */
  soleL: [number, number];
  soleR: [number, number];
  /** Knieën naar buiten. */
  kneeL: number;
  kneeR: number;
  /** Losse armen: [naar voren geheven, opzij, elleboog gebogen, arm gedraaid]. */
  armL: [number, number, number, number];
  armR: [number, number, number, number];
  /** Handpalm draaien (0 = naar het lijf). */
  palmL: number;
  palmR: number;
  /** Hoe sterk een hand naar een vaste plek (handL, handR) gaat in plaats van de losse stand (0..1). */
  reachL: number;
  reachR: number;
  handL: V3;
  handR: V3;
  /** Hoe sterk een hand het gereedschap vasthoudt (0..1), en waar op de steel. */
  holdL: number;
  holdR: number;
  gripL: number;
  gripR: number;
  /** Hoe ver de elleboog naar buiten wijst bij reiken en vasthouden. */
  elbowL: number;
  elbowR: number;
  /** Het gereedschap: plek van de greep, waar de steel heen wijst en waar het blad heen kijkt. */
  tool: V3;
  toolUp: V3;
  toolFace: V3;
  /** Het ding in de andere hand (schild, boog). */
  other: V3;
  otherUp: V3;
  otherFace: V3;
  /** Een last, in de ruimte van de borst (beweegt met het lijf mee). */
  load: V3;
  loadUp: V3;
  loadFace: V3;
  /** De mantel: [naar achteren wapperen, opzij]. */
  cloak: [number, number];
  /** Een los ding (pijl, steen): plek, richting en grootte (0 = niet te zien). */
  loose: V3;
  looseUp: V3;
  looseSize: number;
  /** Grootte van het gereedschap (0 = weg, bijvoorbeeld een geworpen speer). */
  toolSize: number;
}

/** Rechtop, voeten iets uit elkaar, armen los langs het lijf. */
export const STAND: Stance = {
  hips: [0, -0.012, 0],
  hipsTurn: [0, 0, 0],
  spine: [2, 0, 0],
  head: [2, 0, 0],
  footL: [0.115, 0, 0.02],
  footR: [-0.115, 0, -0.02],
  soleL: [0, 12],
  soleR: [0, 12],
  kneeL: 6,
  kneeR: 6,
  armL: [2, 9, 14, 8],
  armR: [2, 9, 14, 8],
  palmL: 12,
  palmR: 12,
  reachL: 0,
  reachR: 0,
  handL: [0.2, 1.1, 0.25],
  handR: [-0.2, 1.1, 0.25],
  holdL: 0,
  holdR: 0,
  gripL: 0.3,
  gripR: 0,
  elbowL: 20,
  elbowR: 20,
  tool: [-0.3, 0.8, 0.1],
  toolUp: [0, 0.3, 1],
  toolFace: [0, 1, 0],
  other: [0.3, 0.9, 0.1],
  otherUp: [0, 1, 0],
  otherFace: [0.4, 0, 1],
  load: [0, 1.2, -0.2],
  loadUp: [0, 1, 0],
  loadFace: [0, 0, 1],
  cloak: [4, 0],
  loose: [0, 1, 0],
  looseUp: [0, 0, 1],
  looseSize: 0,
  toolSize: 1,
};

/** Wat waaraan vastzit: verandert niet binnen een beweging. */
export interface Holding {
  /** Beweegt het gereedschap mee met de borst (dragen), of staat zijn plek vast in de ruimte (zwaaien)? */
  toolOnChest?: boolean;
  otherOnChest?: boolean;
  /** Houdt de linkerhand hetzelfde gereedschap vast als rechts, of het ding in de linkerhand? */
  leftOn?: 'tool' | 'other';
  /** Zijn handL en handR plekken op de borst (een last dragen) in plaats van in de ruimte? */
  handsOnChest?: boolean;
}

/** Een plek met draaiing: een bot of een ding in de hand. */
export interface Place {
  at: V3;
  turn: Rot;
}
export const onPlace = (p: Place, v: V3): V3 => add(p.at, turned(p.turn, v));

/** Schrijf de stand van één bot weg: drie rijen van vier getallen (draaiing en verschuiving). */
export function writeBone(
  out: Float32Array,
  offset: number,
  bone: number,
  turn: Rot,
  at: V3,
  rest: V3 = [0, 0, 0],
  size = 1,
): void {
  const i = offset + bone * 12,
    moved = turned(turn, rest);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) out[i + row * 4 + col] = turn[row * 3 + col] * size;
    out[i + row * 4 + 3] = at[row] - moved[row] * size;
  }
}

/**
 * Knie of elleboog uitrekenen: van `from` naar `to` met twee botten van lengte a en b; de knik wijst naar `pole`.
 * Is het te ver, dan strekt de ledemaat zich helemaal en komt hij niet tot `to`.
 */
export function bendJoint(from: V3, to: V3, a: number, b: number, pole: V3): { mid: V3; end: V3; hinge: V3 } {
  const way = sub(to, from),
    dir = unit(way, [0, -1, 0]),
    far = Math.min(a + b - 0.002, Math.max(Math.abs(a - b) + 0.02, length(way))),
    out = square(pole, dir),
    along = (a * a - b * b + far * far) / (2 * far),
    side = Math.sqrt(Math.max(0, a * a - along * along));
  return {
    mid: add(from, add(scale(dir, along), scale(out, side))),
    end: add(from, scale(dir, far)),
    hinge: unit(cross(out, dir)),
  };
}

/** Een bot dat langs `dir` loopt en scharniert om `hinge`: de draaiing vanaf de ruststand. */
export function boneTurn(dir: V3, hinge: V3, restDir: V3, restHinge: V3): Rot {
  const h = square(hinge, dir),
    h0 = square(restHinge, restDir);
  return turnBoth(axesTurn(dir, h, cross(dir, h)), turnBack(axesTurn(restDir, h0, cross(restDir, h0))));
}

// Hoe ver het midden van een dichte hand van de pols zit
const PALM = 0.082,
  PALM_IN = 0.022;

/** Rekent één arm uit en schrijft bovenarm, onderarm en hand weg. side: 1 = links, -1 = rechts. */
function solveArm(
  out: Float32Array,
  offset: number,
  s: Stance,
  side: 1 | -1,
  chest: Place,
  held: Place,
): void {
  const left = side > 0,
    [raise, wide, bend, twist] = left ? s.armL : s.armR,
    hold = left ? s.holdL : s.holdR,
    reach = left ? s.reachL : s.reachR,
    elbowOut = left ? s.elbowL : s.elbowR,
    palm = left ? s.palmL : s.palmR,
    restShoulder = left ? JOINT.shoulder : mirror(JOINT.shoulder),
    restDir = left ? ARM_DIR : mirror(ARM_DIR);
  let shoulder = onPlace(chest, sub(restShoulder, JOINT.chest));

  // Losse arm: eerst de richting van de bovenarm, dan de onderarm die naar voren buigt
  const rad = Math.PI / 180,
    up = Math.sin(raise * rad),
    down = Math.cos(raise * rad),
    outward = Math.sin(wide * rad),
    inward = Math.cos(wide * rad);
  const upperIn: V3 = [side * outward, -inward * down, inward * up];
  let back = square([0, -up, -down], upperIn);
  back = turned(turnAround(upperIn, -side * twist), back);
  const foreIn = add(scale(upperIn, Math.cos(bend * rad)), scale(back, -Math.sin(bend * rad)));
  const upper = turned(chest.turn, upperIn),
    fore = turned(chest.turn, foreIn);
  let wrist = add(shoulder, add(scale(upper, UPPER_ARM), scale(fore, FORE_ARM))),
    pole = turned(chest.turn, back);

  // Reiken naar een vaste plek, of het gereedschap vasthouden
  const bowed = elbowOut * rad,
    reachPole = turned(chest.turn, [side * Math.sin(bowed), -Math.cos(bowed), -0.45]);
  if (reach > 0) {
    wrist = mix(wrist, left ? s.handL : s.handR, reach);
    pole = mix(pole, reachPole, reach);
  }
  const shaft = turned(held.turn, [0, 1, 0]),
    grip = onPlace(held, [0, left ? s.gripL : s.gripR, 0]);
  // De hand ligt haaks op de steel; waar de pols dan zit, hangt af van de onderarm (daarom een paar keer)
  let along = unit(sub(grip, shoulder));
  if (hold > 0) {
    pole = mix(pole, reachPole, hold);
    let target = wrist;
    for (let k = 0; k < 3; k++) {
      const a = square(along, shaft),
        inside = scale(cross(a, shaft), side);
      target = sub(sub(grip, scale(a, PALM)), scale(inside, PALM_IN));
      const tryArm = bendJoint(shoulder, target, UPPER_ARM, FORE_ARM, pole);
      along = unit(sub(target, tryArm.mid));
    }
    wrist = mix(wrist, target, hold);
  }
  // Ver reiken: de schouder komt een stukje mee
  const lift = clamp01((wrist[1] - shoulder[1]) / 0.45),
    stretch = clamp01((length(sub(wrist, shoulder)) - 0.42) / 0.14);
  shoulder = add(shoulder, scale(unit(sub(wrist, shoulder)), stretch * 0.05));
  shoulder = [shoulder[0], shoulder[1] + lift * 0.035, shoulder[2]];

  const arm = bendJoint(shoulder, wrist, UPPER_ARM, FORE_ARM, pole),
    restHinge = unit(cross([0, 0, -1], restDir)),
    upperDir = unit(sub(arm.mid, shoulder)),
    foreDir = unit(sub(arm.end, arm.mid));
  const restElbow = left ? JOINT.elbow : mirror(JOINT.elbow),
    restWrist = left ? JOINT.wrist : mirror(JOINT.wrist);
  writeBone(
    out,
    offset,
    left ? HUMAN.armL : HUMAN.armR,
    boneTurn(upperDir, arm.hinge, restDir, restHinge),
    shoulder,
    restShoulder,
  );
  writeBone(
    out,
    offset,
    left ? HUMAN.foreL : HUMAN.foreR,
    boneTurn(foreDir, arm.hinge, restDir, restHinge),
    arm.mid,
    restElbow,
  );
  // De hand: in het verlengde van de onderarm, of om de steel heen
  const loose = turned(turnAround(foreDir, side * palm), unit(cross(arm.hinge, foreDir))),
    fist = hold > 0.5,
    thumb = fist ? shaft : loose,
    finger = fist ? square(foreDir, shaft) : foreDir;
  writeBone(
    out,
    offset,
    left ? HUMAN.handL : HUMAN.handR,
    boneTurn(finger, thumb, restDir, [0, 0, 1]),
    arm.end,
    restWrist,
    STYLE.handSize,
  );
}

const THIGH = length(sub(JOINT.knee, JOINT.hip)),
  SHIN = length(sub(JOINT.ankle, JOINT.knee)),
  // Draaipunten van de voet, gezien vanaf de enkel: de bal (bij het afzetten) en de hiel (bij het neerkomen)
  BALL: V3 = [0, -JOINT.ankle[1], 0.11],
  HEEL: V3 = [0, -JOINT.ankle[1], -0.05];

/** Rekent één been uit. side: 1 = links, -1 = rechts. */
function solveLeg(out: Float32Array, offset: number, s: Stance, side: 1 | -1, hips: Place): void {
  const left = side > 0,
    foot = left ? s.footL : s.footR,
    [tilt, outward] = left ? s.soleL : s.soleR,
    knee = left ? s.kneeL : s.kneeR,
    flip = (p: V3): V3 => (left ? p : mirror(p)),
    hip = onPlace(hips, sub(flip(JOINT.hip), JOINT.hips));
  const yaw = turnAround([0, 1, 0], side * outward),
    turn = turnBoth(yaw, turnAround([1, 0, 0], tilt)),
    pivot = tilt > 0 ? BALL : HEEL;
  // De enkel: om de bal of de hiel gedraaid, zodat die op zijn plek op de grond blijft
  const flat: V3 = [foot[0], foot[1] + JOINT.ankle[1], foot[2] + JOINT.ankle[2]],
    ankle = sub(add(flat, turned(yaw, pivot)), turned(turn, pivot));
  const pole = turned(turnAround([0, 1, 0], side * (outward * 0.6 + knee)), [0, 0, 1]),
    leg = bendJoint(hip, ankle, THIGH, SHIN, turned(hips.turn, pole)),
    restThigh = unit(sub(flip(JOINT.knee), flip(JOINT.hip))),
    restShin = unit(sub(flip(JOINT.ankle), flip(JOINT.knee))),
    restHinge: V3 = [1, 0, 0];
  writeBone(
    out,
    offset,
    left ? HUMAN.thighL : HUMAN.thighR,
    boneTurn(unit(sub(leg.mid, hip)), leg.hinge, restThigh, restHinge),
    hip,
    flip(JOINT.hip),
  );
  writeBone(
    out,
    offset,
    left ? HUMAN.shinL : HUMAN.shinR,
    boneTurn(unit(sub(leg.end, leg.mid)), leg.hinge, restShin, restHinge),
    leg.mid,
    flip(JOINT.knee),
  );
  writeBone(out, offset, left ? HUMAN.footL : HUMAN.footR, turn, leg.end, flip(JOINT.ankle));
}

/** Rekent een hele houding uit en schrijft de stand van alle botten in `out` (vanaf `offset`). */
export function solveHuman(stance: Stance, held: Holding, out: Float32Array, offset = 0): void {
  let s = stance;
  // Onbekende botten staan stil: dan staat een ongebruikt deel nooit op een rare plek
  for (let b = 0; b < BONE_SLOTS; b++) writeBone(out, offset, b, [1, 0, 0, 0, 1, 0, 0, 0, 1], [0, 0, 0]);

  const hips: Place = { at: add(JOINT.hips, s.hips), turn: turnOf(s.hipsTurn) },
    half: V3 = scale(s.spine, 0.5);
  const spine: Place = {
    at: onPlace(hips, sub(JOINT.spine, JOINT.hips)),
    turn: turnBoth(hips.turn, turnOf(half)),
  };
  const chest: Place = {
    at: onPlace(spine, sub(JOINT.chest, JOINT.spine)),
    turn: turnBoth(spine.turn, turnOf(half)),
  };
  // Het hoofd kijkt waar het wil; de nek zit daar precies tussenin
  const headTurn = turnOf(s.head),
    neckTurn = turnToward(
      add(turned(chest.turn, [0, 1, 0]), turned(headTurn, [0, 1, 0])),
      add(turned(chest.turn, [0, 0, 1]), turned(headTurn, [0, 0, 1])),
    );
  const neck: Place = { at: onPlace(chest, sub(JOINT.neck, JOINT.chest)), turn: neckTurn };
  const head = onPlace(neck, sub(JOINT.head, JOINT.neck));
  writeBone(out, offset, HUMAN.hips, hips.turn, hips.at, JOINT.hips);
  writeBone(out, offset, HUMAN.spine, spine.turn, spine.at, JOINT.spine);
  writeBone(out, offset, HUMAN.chest, chest.turn, chest.at, JOINT.chest);
  writeBone(out, offset, HUMAN.neck, neck.turn, neck.at, JOINT.neck);
  writeBone(out, offset, HUMAN.head, headTurn, head, JOINT.head, STYLE.headSize);

  // Dingen in de hand en op de rug. Wat aan de borst vastzit, beweegt met de borst mee.
  const place = (at: V3, up: V3, face: V3, onChest: boolean): Place => {
    const turn = turnToward(up, face);
    if (!onChest) return { at, turn };
    return { at: onPlace(chest, sub(at, JOINT.chest)), turn: turnBoth(chest.turn, turn) };
  };
  const tool = place(s.tool, s.toolUp, s.toolFace, !!held.toolOnChest),
    other = place(s.other, s.otherUp, s.otherFace, !!held.otherOnChest),
    load = place(s.load, s.loadUp, s.loadFace, true);
  writeBone(out, offset, HUMAN.toolR, tool.turn, tool.at, [0, 0, 0], s.toolSize);
  writeBone(out, offset, HUMAN.toolL, other.turn, other.at);
  writeBone(out, offset, HUMAN.load, load.turn, load.at);
  writeBone(out, offset, HUMAN.loose, turnToward(s.looseUp, [0, 1, 0]), s.loose, [0, 0, 0], s.looseSize);
  // De mantel hangt aan de schouders maar blijft vanzelf recht naar beneden hangen
  const facing = turned(chest.turn, [0, 0, 1]),
    cloakTurn = turnBoth(
      turnToward([0, 1, 0], [facing[0], 0, facing[2] + 1e-4]),
      turnOf([s.cloak[0], 0, s.cloak[1]]),
    );
  writeBone(out, offset, HUMAN.cloak, cloakTurn, onPlace(chest, sub(JOINT.cloak, JOINT.chest)), JOINT.cloak);

  if (held.handsOnChest)
    s = {
      ...s,
      handL: onPlace(chest, sub(s.handL, JOINT.chest)),
      handR: onPlace(chest, sub(s.handR, JOINT.chest)),
    };
  solveArm(out, offset, s, -1, chest, tool);
  solveArm(out, offset, s, 1, chest, held.leftOn === 'tool' ? tool : other);
  solveLeg(out, offset, s, 1, hips);
  solveLeg(out, offset, s, -1, hips);
}

/** Waar een punt van een bot terechtkomt in een uitgerekende houding (voor schaduwtinten en tests). */
export function boneMoves(rows: Float32Array, offset: number, bone: number, p: V3): V3 {
  const i = offset + bone * 12;
  const row = (r: number) =>
    rows[i + r * 4] * p[0] + rows[i + r * 4 + 1] * p[1] + rows[i + r * 4 + 2] * p[2] + rows[i + r * 4 + 3];
  return [row(0), row(1), row(2)];
}
/** Hetzelfde voor een richting (zonder de verschuiving). */
export function boneTurns(rows: Float32Array, offset: number, bone: number, v: V3): V3 {
  const i = offset + bone * 12;
  const row = (r: number) => rows[i + r * 4] * v[0] + rows[i + r * 4 + 1] * v[1] + rows[i + r * 4 + 2] * v[2];
  return [row(0), row(1), row(2)];
}
/** Hoe ver twee richtingen van elkaar af wijzen (1 = gelijk, -1 = tegenover elkaar). */
export const agree = (a: V3, b: V3): number => dot(unit(a), unit(b));
