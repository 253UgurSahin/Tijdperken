// Alle bewegingen van mensen: staan, lopen, dragen, werken, praten, zitten en vallen.
import { humanClip } from './bake';
import { bakeBeastClips } from './beastrig';
import { bakeDragonClips } from './dragonrig';
import { bakeFightClips } from './fightclips';
import { bakeMachineClips } from './machinerig';
import { bakeMechClips } from './mechclips';
import { bakeRideClips } from './rideclips';
import { bakeShipClips } from './shiprig';
import { bakeTreeClips } from './treerig';
import { STAND, type Holding, type Stance } from './pose';
import { JOG, RUN, WALK, stepStance, type Gait } from './motion';
import { breathe, carrying, keyed, lean, wave } from './moves';

/** Maakt alle bewegingen klaar, van mensen, dieren en machines (één keer, bij het starten). */
export function bakeAllClips(): void {
  standing();
  walking();
  working();
  resting();
  falling();
  bakeFightClips();
  bakeRideClips();
  bakeBeastClips();
  bakeMachineClips();
  bakeMechClips();
  bakeDragonClips();
  bakeShipClips();
  bakeTreeClips();
}

// ---- Staan, praten, zwaaien ----
function standing(): void {
  // Rustig staan en om zich heen kijken
  const idle = keyed([
    { t: 0, s: {} },
    { t: 0.18, s: lean(1, { head: [3, 6, 0] }) },
    { t: 0.36, s: lean(1, { spine: [2, 6, 4], head: [-2, 38, 2] }) },
    { t: 0.52, s: lean(1, { head: [6, 4, 0] }) },
    { t: 0.7, s: lean(-1, { spine: [2, -5, -4], head: [0, -34, -2] }) },
    { t: 0.88, s: lean(-1, { head: [4, -6, 0] }) },
  ]);
  humanClip('idle', { steps: 40, seconds: 11 }, {}, t => breathe(idle(t), t, 4));

  // Handen in de zij, dan aan zijn hoofd krabben
  const onHips: Partial<Stance> = {
    reachL: 1,
    reachR: 1,
    handL: [0.19, 1.0, 0.0],
    handR: [-0.19, 1.0, 0.0],
    elbowL: 82,
    elbowR: 82,
    palmL: 70,
    palmR: 70,
  };
  const scratch: Partial<Stance> = { ...onHips, handR: [-0.1, 1.72, 0.02], elbowR: 65, palmR: 0 };
  const waiting = keyed([
    { t: 0, s: lean(-1, onHips) },
    { t: 0.3, s: lean(-1, { ...onHips, head: [0, 28, 0] }) },
    { t: 0.45, s: lean(1, { ...onHips, head: [4, -10, 0] }) },
    { t: 0.58, s: lean(1, { ...scratch, head: [10, -6, 6] }) },
    { t: 0.63, s: lean(1, { ...scratch, handR: [-0.08, 1.75, 0], head: [10, -6, 6] }) },
    { t: 0.68, s: lean(1, { ...scratch, head: [10, -6, 6] }) },
    { t: 0.82, s: lean(1, { ...onHips, head: [2, 4, 0] }) },
  ]);
  humanClip('wait', { steps: 40, seconds: 10 }, {}, t => breathe(waiting(t), t, 4));

  // Zich uitrekken
  const stretch = keyed([
    { t: 0, s: {} },
    { t: 0.25, s: { reachL: 1, reachR: 1, handL: [0.2, 1.75, 0.12], handR: [-0.2, 1.75, 0.12] } },
    {
      t: 0.45,
      s: {
        hips: [0, 0, 0.02],
        spine: [-14, 0, 0],
        head: [-16, 0, 0],
        reachL: 1,
        reachR: 1,
        handL: [0.24, 1.98, -0.06],
        handR: [-0.24, 1.98, -0.06],
        elbowL: 60,
        elbowR: 60,
      },
    },
    {
      t: 0.62,
      s: {
        spine: [-10, 0, 8],
        head: [-10, 0, 8],
        reachL: 1,
        reachR: 1,
        handL: [0.2, 1.95, 0],
        handR: [-0.3, 1.9, 0],
        elbowL: 60,
        elbowR: 60,
      },
    },
    { t: 0.85, s: { spine: [6, 0, 0], head: [8, 0, 0] } },
  ]);
  humanClip('stretch', { steps: 28, seconds: 4.5 }, {}, stretch);

  // Praten: gebaren met de handen, knikken en luisteren
  const tellR: Partial<Stance> = { armR: [22, 14, 88, 30], palmR: 75 },
    tellL: Partial<Stance> = { armL: [20, 14, 84, 30], palmL: 75 };
  const talk = keyed([
    { t: 0, s: lean(1, { head: [2, 0, 0] }) },
    { t: 0.12, s: lean(1, { ...tellR, head: [-3, 5, 2] }) },
    { t: 0.2, s: lean(1, { armR: [34, 26, 70, 12], palmR: 95, head: [4, 2, -2] }) },
    { t: 0.28, s: lean(1, { ...tellR, head: [0, 6, 0] }) },
    { t: 0.4, s: { ...tellR, ...tellL, spine: [4, 0, 0], head: [-4, 0, 3] } },
    { t: 0.48, s: { armR: [30, 34, 62, 8], armL: [30, 34, 62, 8], palmR: 95, palmL: 95, head: [5, 0, -3] } },
    { t: 0.6, s: lean(-1, { head: [2, 4, 0] }) },
    { t: 0.68, s: lean(-1, { head: [12, 4, 0] }) },
    { t: 0.74, s: lean(-1, { head: [0, 4, 0] }) },
    { t: 0.8, s: lean(-1, { head: [11, 4, 0] }) },
    { t: 0.9, s: lean(-1, { head: [2, -4, 4] }) },
  ]);
  humanClip('talk', { steps: 40, seconds: 7.5 }, {}, t => breathe(talk(t), t, 3));

  // Luisteren met de armen over elkaar
  const crossed: Partial<Stance> = {
    reachL: 1,
    reachR: 1,
    handL: [-0.1, 1.2, 0.2],
    handR: [0.1, 1.15, 0.22],
    elbowL: 40,
    elbowR: 40,
  };
  const listen = keyed([
    { t: 0, s: lean(-1, { ...crossed, head: [2, 3, 3] }) },
    { t: 0.3, s: lean(-1, { ...crossed, head: [8, 0, -2] }) },
    { t: 0.38, s: lean(-1, { ...crossed, head: [0, 0, -2] }) },
    { t: 0.46, s: lean(-1, { ...crossed, head: [9, 0, 0] }) },
    { t: 0.7, s: lean(1, { ...crossed, head: [-2, -14, 4] }) },
  ]);
  humanClip('listen', { steps: 32, seconds: 8 }, {}, t => breathe(listen(t), t, 3));

  // Stilstaan met iets in de handen
  standWith('standTool', TOOL_ON_SHOULDER);
  standWith('standHammer', HAMMER_IN_HAND);
  standWith('standFront', IN_FRONT);

  // Juichen en feesten
  const armsUp = (h: number): Partial<Stance> => ({
    reachL: 1,
    reachR: 1,
    handL: [0.34, 1.8 + h, 0.1],
    handR: [-0.34, 1.8 - h, 0.1],
    elbowL: 50,
    elbowR: 50,
    head: [-10, 0, 0],
  });
  const hop = (y: number): Partial<Stance> => ({
    hips: [0, y, 0],
    footL: [0.12, Math.max(0, y), 0.03],
    footR: [-0.12, Math.max(0, y), -0.02],
    soleL: [Math.max(0, y) * 260, 10],
    soleR: [Math.max(0, y) * 260, 10],
  });
  const cheer = keyed([
    { t: 0, s: { ...armsUp(-0.05), ...hop(-0.12) } },
    { t: 0.25, s: { ...armsUp(0.14), ...hop(0.1) } },
    { t: 0.5, s: { ...armsUp(0.05), ...hop(-0.12) } },
    { t: 0.75, s: { ...armsUp(-0.14), ...hop(0.1) } },
  ]);
  humanClip('cheer', { steps: 20, seconds: 1.3 }, {}, cheer);

  // Bang: ineengedoken met de handen boven het hoofd
  const cower = keyed(
    [
      { t: 0, s: {} },
      { t: 0.5, s: { spine: [46, 6, 0], head: [30, 10, 0], hips: [0.01, -0.44, -0.06] } },
    ],
    {
      hips: [0, -0.42, -0.06],
      spine: [44, 0, 0],
      head: [34, 0, 0],
      footL: [0.16, 0, 0.12],
      footR: [-0.16, 0, -0.1],
      reachL: 1,
      reachR: 1,
      handL: [0.1, 1.24, 0.42],
      handR: [-0.1, 1.24, 0.42],
      elbowL: 45,
      elbowR: 45,
    },
  );
  humanClip('cower', { steps: 16, seconds: 0.9 }, {}, cower);
}

/** Rustig staan en rondkijken, met steeds hetzelfde in de handen. */
function standWith(name: string, held: Partial<Stance>): void {
  const look = keyed([
    { t: 0, s: lean(1, { ...held, head: [2, 5, 0] }) },
    { t: 0.28, s: lean(1, { ...held, head: [0, 30, 0] }) },
    { t: 0.5, s: lean(-1, { ...held, head: [5, 4, 0] }) },
    { t: 0.76, s: lean(-1, { ...held, head: [-1, -26, 0] }) },
  ]);
  humanClip(name, { steps: 30, seconds: 9 }, WITH_BODY, t => breathe(look(t), t, 3));
}

// ---- Lopen, rennen en dragen ----
/** Beladen loop je met kortere, zwaardere passen. */
const heavy = (g: Gait): Gait => ({
  ...g,
  stride: g.stride * 0.86,
  ahead: g.ahead * 0.88,
  lift: g.lift * 0.8,
  crouch: g.crouch + 0.03,
  kick: g.kick * 0.85,
});
/** Iets voor de buik dragen met twee handen (mand, kist, stenen). */
const IN_FRONT: Partial<Stance> = {
  load: [0, 1.09, 0.3],
  reachL: 1,
  reachR: 1,
  handL: [0.19, 1.02, 0.26],
  handR: [-0.19, 1.02, 0.26],
  elbowL: 28,
  elbowR: 28,
  palmL: 60,
  palmR: 60,
};
/** Iets op de rechterschouder (boomstam, zak). */
const ON_SHOULDER: Partial<Stance> = {
  load: [-0.17, 1.52, -0.02],
  reachR: 1,
  handR: [-0.2, 1.5, 0.2],
  elbowR: 40,
  palmR: -40,
};
/** Gereedschap over de schouder. */
const TOOL_ON_SHOULDER: Partial<Stance> = {
  holdR: 1,
  gripR: 0.12,
  tool: [-0.19, 1.13, 0.21],
  toolUp: [-0.02, 0.78, -0.55],
  toolFace: [0, 0.55, 0.78],
  elbowR: 14,
};
/** Een hamer in de hand, met de kop omhoog. */
const HAMMER_IN_HAND: Partial<Stance> = {
  holdR: 1,
  gripR: 0.05,
  tool: [-0.25, 1.12, 0.27],
  toolUp: [0.16, 0.94, 0.3],
  toolFace: [0.45, -0.3, 0.84],
  elbowR: 22,
};
/** Gereedschap schuin voor de borst, met twee handen (om mee te rennen). */
const TOOL_ACROSS: Partial<Stance> = {
  holdR: 1,
  holdL: 1,
  gripR: 0.14,
  gripL: 0.48,
  tool: [-0.24, 0.95, 0.2],
  toolUp: [0.6, 0.72, 0.06],
  toolFace: [0.1, 0, 1],
  elbowR: 34,
  elbowL: 34,
};

/** Handen en gereedschap bewegen mee met het bovenlijf. */
const WITH_BODY: Holding = { toolOnChest: true, handsOnChest: true, leftOn: 'tool' };

function walking(): void {
  humanClip('walk', { stride: WALK.stride, seconds: 1.1 }, {}, t => stepStance(WALK, t));
  humanClip('jog', { stride: JOG.stride, seconds: 0.7 }, {}, t => stepStance(JOG, t));
  humanClip('run', { stride: RUN.stride, seconds: 0.6 }, {}, t => stepStance(RUN, t));
  carrying(WALK, WITH_BODY, 'walkTool', TOOL_ON_SHOULDER);
  carrying(JOG, WITH_BODY, 'jogTool', TOOL_ACROSS);
  carrying(RUN, WITH_BODY, 'runTool', TOOL_ACROSS);
  carrying(heavy(WALK), WITH_BODY, 'walkFront', IN_FRONT, -7);
  carrying(heavy(JOG), WITH_BODY, 'jogFront', IN_FRONT, -10);
  carrying(heavy(WALK), WITH_BODY, 'walkShoulder', ON_SHOULDER);
  // (bij het draven leunt het lijf voorover: de vracht kantelt terug, zodat hij recht blijft liggen)
  carrying(heavy(JOG), WITH_BODY, 'jogShoulder', { ...ON_SHOULDER, loadUp: [0, 0.97, -0.24] }, -3);
  // Vluchten: rennen met de armen in de lucht
  humanClip('panic', { stride: RUN.stride, seconds: 0.55 }, {}, t => ({
    ...stepStance(RUN, t),
    reachL: 1,
    reachR: 1,
    handL: [0.3 + 0.05 * wave(t), 1.78 + 0.06 * wave(t, 2), 0.18],
    handR: [-0.3 + 0.05 * wave(t), 1.78 - 0.06 * wave(t, 2), 0.18],
    elbowL: 60,
    elbowR: 60,
    head: [-4, 14 * wave(t), 0],
  }));
}

// ---- Werken ----
/** Slag-bewegingen beginnen en eindigen op het moment van de klap (t = 0): zo valt het geluid er precies op. */
function working(): void {
  const both: Holding = { leftOn: 'tool' };

  // Houthakken: van boven de rechterschouder schuin in de stam
  const chop = keyed(
    [
      {
        t: 0,
        ease: 'even',
        s: {
          hips: [0.05, -0.1, 0.06],
          hipsTurn: [8, 14, 0],
          spine: [20, 16, 0],
          head: [18, 6, 0],
          tool: [-0.02, 1.02, 0.4],
          toolUp: [0.22, -0.2, 0.95],
          toolFace: [0.85, -0.5, -0.25],
          gripR: 0.22,
        },
      },
      {
        t: 0.13,
        ease: 'settle',
        s: {
          hips: [0.04, -0.09, 0.03],
          hipsTurn: [6, 10, 0],
          spine: [17, 10, 0],
          head: [18, 4, 0],
          tool: [-0.04, 1.03, 0.36],
          toolUp: [0.14, -0.14, 0.97],
          toolFace: [0.85, -0.5, -0.2],
          gripR: 0.26,
        },
      },
      {
        t: 0.42,
        s: {
          hips: [-0.03, -0.05, -0.03],
          hipsTurn: [2, -14, 0],
          spine: [2, -22, 0],
          head: [8, 14, 0],
          tool: [-0.16, 1.18, 0.3],
          toolUp: [-0.5, 0.72, 0.35],
          toolFace: [0.3, -0.1, 0.9],
          gripR: 0.42,
        },
      },
      {
        t: 0.68,
        s: {
          hips: [-0.06, -0.04, -0.05],
          hipsTurn: [-2, -22, 0],
          spine: [-8, -32, 0],
          head: [6, 24, 0],
          tool: [-0.16, 1.42, 0.17],
          toolUp: [-0.35, 0.72, -0.6],
          toolFace: [0.15, 0.75, 0.6],
          gripR: 0.42,
        },
      },
      {
        t: 0.76,
        s: {
          hips: [-0.06, -0.05, -0.05],
          hipsTurn: [-2, -24, 0],
          spine: [-9, -34, 0],
          head: [8, 26, 0],
          tool: [-0.15, 1.45, 0.16],
          toolUp: [-0.32, 0.66, -0.68],
          toolFace: [0.15, 0.75, 0.6],
          gripR: 0.42,
        },
      },
      {
        t: 0.9,
        ease: 'hit',
        s: {
          hips: [0.01, -0.07, 0.02],
          hipsTurn: [4, 0, 0],
          spine: [8, -6, 0],
          head: [14, 14, 0],
          tool: [-0.12, 1.34, 0.38],
          toolUp: [-0.45, 0.62, 0.62],
          toolFace: [0.75, -0.2, 0.6],
          gripR: 0.34,
        },
      },
      {
        t: 1,
        ease: 'even',
        s: {
          hips: [0.05, -0.1, 0.06],
          hipsTurn: [8, 14, 0],
          spine: [20, 16, 0],
          head: [18, 6, 0],
          tool: [-0.02, 1.02, 0.4],
          toolUp: [0.22, -0.2, 0.95],
          toolFace: [0.85, -0.5, -0.25],
          gripR: 0.22,
        },
      },
    ],
    {
      footL: [0.2, 0, 0.2],
      footR: [-0.2, 0, -0.16],
      soleL: [0, 6],
      soleR: [0, 34],
      holdL: 1,
      holdR: 1,
      gripL: 0.06,
      elbowL: 30,
      elbowR: 40,
    },
    false,
  );
  humanClip('chop', { steps: 28, seconds: 1.1 }, both, chop);

  // Hakken met een houweel: hoog boven het hoofd, dan met een klap omlaag
  const pickHit: Partial<Stance> = {
    hips: [0, -0.17, 0.0],
    hipsTurn: [22, 4, 0],
    spine: [32, 4, 0],
    head: [38, 0, 0],
    tool: [-0.02, 0.88, 0.42],
    toolUp: [0.04, -0.35, 0.94],
    toolFace: [0, -0.94, -0.35],
    gripR: 0.24,
  };
  const mine = keyed(
    [
      { t: 0, s: pickHit },
      {
        t: 0.12,
        ease: 'settle',
        s: { ...pickHit, tool: [-0.02, 0.92, 0.38], toolUp: [0.03, -0.26, 0.96] },
      },
      {
        t: 0.42,
        s: {
          hips: [0, -0.06, 0.02],
          hipsTurn: [4, -4, 0],
          spine: [2, -6, 0],
          head: [12, 4, 0],
          tool: [-0.05, 1.2, 0.36],
          toolUp: [-0.1, 0.9, 0.35],
          toolFace: [0, -0.3, 0.95],
          gripR: 0.46,
        },
      },
      {
        t: 0.7,
        s: {
          hips: [0, -0.02, 0.04],
          hipsTurn: [-6, -6, 0],
          spine: [-12, -6, 0],
          head: [2, 6, 0],
          tool: [-0.06, 1.72, 0.14],
          toolUp: [-0.12, 0.42, -0.9],
          toolFace: [0, 0.9, 0.42],
          gripR: 0.4,
          soleL: [6, 8],
          soleR: [10, 14],
        },
      },
      {
        t: 0.88,
        ease: 'hit',
        s: {
          hips: [0, -0.08, 0.02],
          hipsTurn: [8, 0, 0],
          spine: [12, 0, 0],
          head: [20, 2, 0],
          tool: [-0.04, 1.42, 0.42],
          toolUp: [-0.02, 0.72, 0.7],
          toolFace: [0, -0.7, 0.72],
          gripR: 0.32,
        },
      },
      { t: 1, ease: 'even', s: pickHit },
    ],
    {
      footL: [0.18, 0, 0.18],
      footR: [-0.18, 0, -0.1],
      soleR: [0, 20],
      holdL: 1,
      holdR: 1,
      gripL: 0.06,
      elbowL: 34,
      elbowR: 34,
    },
    false,
  );
  humanClip('mine', { steps: 28, seconds: 1.15 }, both, mine);

  // Schoffelen: het blad naar zich toe trekken, optillen en weer uitzetten
  const hoe = keyed(
    [
      { t: 0, s: { tool: [-0.1, 1.08, 0.2], toolUp: [0.06, -0.62, 0.78], spine: [20, 6, 0] } },
      {
        t: 0.45,
        s: {
          hips: [0, -0.07, -0.05],
          tool: [-0.14, 1.06, -0.02],
          toolUp: [0.08, -0.72, 0.62],
          spine: [12, -8, 0],
          head: [24, 6, 0],
        },
      },
      { t: 0.6, s: { tool: [-0.13, 1.12, 0.0], toolUp: [0.08, -0.6, 0.72], spine: [10, -8, 0] } },
      { t: 0.82, s: { tool: [-0.1, 1.16, 0.16], toolUp: [0.06, -0.52, 0.84], spine: [15, 4, 0] } },
    ],
    {
      hips: [0, -0.06, 0],
      hipsTurn: [6, 0, 0],
      head: [26, 0, 0],
      footL: [0.17, 0, 0.2],
      footR: [-0.17, 0, -0.14],
      toolFace: [0, -0.75, -0.6],
      holdL: 1,
      holdR: 1,
      gripR: 0.12,
      gripL: 0.62,
      elbowL: 30,
      elbowR: 45,
    },
  );
  humanClip('hoe', { steps: 24, seconds: 1.7 }, both, hoe);

  // Blussen: de emmer naar achteren zwaaien en het water naar voren gooien
  const douse = keyed(
    [
      {
        t: 0,
        s: { tool: [-0.24, 0.88, 0.16], toolUp: [0, 1, 0.1], handL: [-0.02, 0.84, 0.2], spine: [18, -10, 0] },
      },
      {
        t: 0.4,
        s: {
          tool: [-0.36, 0.94, -0.2],
          toolUp: [0.1, 0.85, 0.5],
          handL: [-0.16, 0.86, 0.02],
          spine: [12, -36, 0],
          hips: [-0.03, -0.1, -0.06],
        },
      },
      {
        t: 0.6,
        ease: 'hit',
        s: {
          tool: [-0.08, 1.22, 0.5],
          toolUp: [0, 0.3, -0.95],
          handL: [0.04, 1.08, 0.5],
          spine: [10, 8, 0],
          hips: [0, -0.06, 0.08],
        },
      },
      {
        t: 0.74,
        s: {
          tool: [-0.1, 1.16, 0.46],
          toolUp: [0, 0.4, -0.92],
          handL: [0.03, 1.02, 0.46],
          spine: [12, 6, 0],
        },
      },
    ],
    {
      toolFace: [1, 0, 0],
      holdR: 1,
      reachL: 1,
      gripR: 0,
      elbowL: 35,
      elbowR: 25,
      footL: [0.16, 0, 0.24],
      footR: [-0.16, 0, -0.16],
    },
  );
  humanClip('douse', { steps: 28, seconds: 1.7 }, {}, douse);

  // Zaaien: een greep uit de zak en met een zwaai uitstrooien
  const sow = keyed(
    [
      { t: 0, s: { handR: [0.02, 1.02, 0.24], spine: [8, 8, 0], head: [16, 8, 0] } },
      { t: 0.25, s: { handR: [-0.02, 1.12, 0.36], spine: [6, 4, 0] } },
      {
        t: 0.5,
        ease: 'hit',
        s: { handR: [-0.5, 1.08, 0.38], spine: [4, -18, 0], head: [12, -16, 0], palmR: 60 },
      },
      { t: 0.68, s: { handR: [-0.5, 0.98, 0.2], spine: [4, -14, 0], head: [12, -10, 0], palmR: 60 } },
    ],
    {
      footL: [0.13, 0, 0.12],
      footR: [-0.13, 0, -0.1],
      reachR: 1,
      reachL: 1,
      handL: [0.14, 1.03, 0.24],
      load: [0.03, 0.98, 0.24],
      elbowL: 30,
    },
  );
  humanClip('sow', { steps: 24, seconds: 2 }, {}, sow);

  // Maaien met een sikkel: voorovergebogen, links een bos halmen vast, rechts snijden
  const reap = keyed(
    [
      { t: 0, s: { tool: [-0.34, 0.52, 0.5], toolUp: [0.5, -0.1, 0.8] } },
      {
        t: 0.4,
        ease: 'hit',
        s: { tool: [-0.02, 0.44, 0.44], toolUp: [0.95, -0.05, 0.3], spine: [40, 16, 0] },
      },
      {
        t: 0.55,
        s: {
          tool: [-0.04, 0.5, 0.36],
          toolUp: [0.9, 0.05, 0.4],
          spine: [36, 14, 0],
          handL: [0.24, 0.6, 0.42],
        },
      },
      {
        t: 0.8,
        s: { tool: [-0.36, 0.6, 0.4], toolUp: [0.4, 0, 0.9], spine: [34, -12, 0], handL: [0.2, 0.52, 0.55] },
      },
    ],
    {
      hips: [0, -0.17, -0.12],
      hipsTurn: [28, 0, 0],
      spine: [40, -8, 0],
      head: [46, 0, 0],
      footL: [0.2, 0, 0.22],
      footR: [-0.2, 0, -0.12],
      holdR: 1,
      gripR: 0.06,
      toolFace: [0.3, 0, 1],
      reachL: 1,
      handL: [0.14, 0.5, 0.58],
      elbowL: 30,
      elbowR: 50,
    },
  );
  humanClip('reap', { steps: 24, seconds: 1.5 }, {}, reap);

  // Bessen plukken: om de beurt links en rechts, dan in de mand
  const pick = keyed(
    [
      { t: 0, s: { handR: [-0.1, 0.98, 0.62], handL: [0.12, 0.86, 0.4], head: [16, -4, 0] } },
      { t: 0.2, s: { handR: [-0.06, 0.88, 0.4], handL: [0.16, 1.0, 0.5], head: [20, 4, 0] } },
      { t: 0.42, s: { handR: [-0.02, 0.62, 0.3], handL: [0.16, 1.1, 0.64], head: [18, 8, 0] } },
      { t: 0.62, s: { handR: [-0.2, 0.9, 0.5], handL: [0.12, 0.92, 0.42], head: [18, 0, 0] } },
      { t: 0.82, s: { handR: [-0.22, 1.08, 0.62], handL: [0.04, 0.64, 0.3], head: [14, -8, 0] } },
    ],
    {
      hips: [0, -0.1, -0.06],
      hipsTurn: [14, 0, 0],
      spine: [20, 0, 0],
      footL: [0.16, 0, 0.12],
      footR: [-0.16, 0, -0.08],
      reachL: 1,
      reachR: 1,
      elbowL: 30,
      elbowR: 30,
    },
  );
  humanClip('pick', { steps: 28, seconds: 2.2 }, {}, pick);

  // Timmeren: links vasthouden, rechts slaan
  const nailHit: Partial<Stance> = {
    tool: [-0.18, 1.2, 0.36],
    toolUp: [0.3, 0.15, 0.92],
    toolFace: [0.95, 0, -0.2],
    spine: [10, 8, 0],
  };
  const hammer = keyed(
    [
      { t: 0, s: nailHit },
      { t: 0.14, ease: 'settle', s: { ...nailHit, tool: [-0.2, 1.22, 0.33], toolUp: [0.1, 0.35, 0.9] } },
      {
        t: 0.6,
        s: {
          tool: [-0.36, 1.42, 0.14],
          toolUp: [-0.35, 0.85, 0.1],
          toolFace: [0.6, 0.1, 0.8],
          spine: [2, -14, 0],
        },
      },
      { t: 1, ease: 'hit', s: nailHit },
    ],
    {
      footL: [0.17, 0, 0.16],
      footR: [-0.17, 0, -0.12],
      hips: [0, -0.05, 0],
      head: [8, 6, 0],
      holdR: 1,
      gripR: 0.05,
      reachL: 1,
      handL: [0.16, 1.18, 0.5],
      elbowL: 20,
      elbowR: 50,
    },
    false,
  );
  humanClip('hammer', { steps: 20, seconds: 0.85 }, {}, hammer);

  // Hetzelfde, maar laag en op één knie
  const lowHit: Partial<Stance> = {
    tool: [-0.16, 0.62, 0.34],
    toolUp: [0.25, -0.25, 0.92],
    toolFace: [0.3, -0.95, 0],
    spine: [28, 6, 0],
  };
  const hammerLow = keyed(
    [
      { t: 0, s: lowHit },
      { t: 0.14, ease: 'settle', s: { ...lowHit, tool: [-0.17, 0.66, 0.32], toolUp: [0.2, 0.1, 0.95] } },
      {
        t: 0.6,
        s: {
          tool: [-0.3, 1.02, 0.2],
          toolUp: [-0.15, 0.95, -0.1],
          toolFace: [0.1, 0.1, 1],
          spine: [16, -10, 0],
        },
      },
      { t: 1, ease: 'hit', s: lowHit },
    ],
    {
      hips: [0, -0.44, 0],
      hipsTurn: [8, 0, 0],
      head: [34, 4, 0],
      footL: [0.14, 0, 0.28],
      footR: [-0.12, 0, -0.42],
      soleR: [58, 0],
      kneeR: 0,
      holdR: 1,
      gripR: 0.05,
      reachL: 1,
      handL: [0.14, 0.46, 0.5],
      elbowL: 20,
      elbowR: 40,
    },
    false,
  );
  humanClip('hammerLow', { steps: 20, seconds: 0.8 }, {}, hammerLow);

  // Scheppen: steken, optillen en opzij gooien
  const dig = keyed(
    [
      {
        t: 0,
        s: { tool: [-0.1, 0.92, 0.12], toolUp: [0.12, -0.62, 0.78], spine: [34, 4, 0], head: [34, 0, 0] },
      },
      {
        t: 0.3,
        s: {
          hips: [0, -0.16, 0],
          tool: [-0.1, 0.78, 0.1],
          toolUp: [0.12, -0.3, 0.95],
          spine: [38, 4, 0],
          head: [36, 0, 0],
        },
      },
      {
        t: 0.5,
        s: { tool: [-0.16, 0.92, 0.2], toolUp: [0.4, 0.12, 0.9], spine: [16, 16, 0], head: [16, 20, 0] },
      },
      {
        t: 0.64,
        ease: 'hit',
        s: {
          tool: [0.0, 1.02, 0.24],
          toolUp: [0.92, 0.25, 0.3],
          spine: [8, 38, 0],
          head: [6, 46, 0],
          toolFace: [0.2, -0.6, -0.7],
        },
      },
      {
        t: 0.8,
        s: { tool: [-0.06, 0.98, 0.2], toolUp: [0.5, -0.25, 0.8], spine: [18, 18, 0], head: [20, 16, 0] },
      },
    ],
    {
      hips: [0, -0.1, 0],
      hipsTurn: [10, 0, 0],
      footL: [0.2, 0, 0.22],
      footR: [-0.18, 0, -0.14],
      toolFace: [0, 0.8, 0.6],
      holdL: 1,
      holdR: 1,
      gripR: 0.06,
      gripL: 0.52,
      elbowL: 30,
      elbowR: 40,
    },
  );
  humanClip('dig', { steps: 28, seconds: 1.9 }, both, dig);

  // Een motorzaag of drilboor: stevig vasthouden, alles trilt
  const drillBase: Partial<Stance> = {
    hips: [0, -0.1, -0.03],
    hipsTurn: [10, 0, 0],
    spine: [16, 0, 0],
    head: [30, 0, 0],
    footL: [0.2, 0, 0.16],
    footR: [-0.2, 0, -0.14],
    tool: [0, 1.0, 0.42],
    toolUp: [0, -1, 0.12],
    toolFace: [0, 0.1, 1],
    reachL: 1,
    reachR: 1,
    handL: [0.17, 1.04, 0.36],
    handR: [-0.17, 1.04, 0.36],
    elbowL: 55,
    elbowR: 55,
  };
  humanClip('drill', { steps: 8, seconds: 0.18 }, {}, t => ({
    ...STAND,
    ...drillBase,
    hips: [0, -0.1 + 0.006 * wave(t), -0.03],
    spine: [16 + wave(t, 2), 0, 0],
    tool: [0, 1.0 + 0.018 * wave(t), 0.42],
    handL: [0.17, 1.04 + 0.018 * wave(t), 0.36],
    handR: [-0.17, 1.04 + 0.018 * wave(t), 0.36],
  }));
  humanClip('sawTree', { steps: 12, seconds: 0.5 }, both, t => ({
    ...STAND,
    hips: [0, -0.16 + 0.004 * wave(t, 2), 0],
    hipsTurn: [12, 0, 0],
    spine: [22, 6, 0],
    head: [22, 4, 0],
    footL: [0.22, 0, 0.22],
    footR: [-0.2, 0, -0.18],
    tool: [-0.16, 0.86, 0.34 + 0.02 * wave(t)],
    toolUp: [0.3, 0, 0.95],
    toolFace: [0.95, 0, -0.3],
    holdL: 1,
    holdR: 1,
    gripR: 0,
    gripL: 0.24,
    elbowL: 45,
    elbowR: 40,
  }));

  // Vissen: de hengel uitwerpen en wachten
  const fish = keyed(
    [
      { t: 0, s: { tool: [-0.12, 1.02, 0.26], toolUp: [0, 0.42, 0.9] } },
      { t: 0.4, s: { tool: [-0.12, 1.04, 0.25], toolUp: [0.04, 0.46, 0.88], head: [8, 14, 0] } },
      { t: 0.7, s: { tool: [-0.12, 1.0, 0.27], toolUp: [0, 0.36, 0.93], head: [12, 0, 0] } },
      { t: 0.8, s: { tool: [-0.14, 1.22, 0.16], toolUp: [-0.05, 0.95, 0.15], spine: [-6, 0, 0] } },
      { t: 0.9, ease: 'hit', s: { tool: [-0.12, 1.05, 0.3], toolUp: [0, 0.35, 0.94], spine: [8, 0, 0] } },
    ],
    {
      // (het snoer hangt aan de kant van het blad: naar beneden dus)
      toolFace: [0, -1, 0.1],
      holdR: 1,
      holdL: 1,
      gripR: 0.05,
      gripL: 0.32,
      elbowL: 30,
      footL: [0.14, 0, 0.12],
      footR: [-0.14, 0, -0.08],
    },
  );
  humanClip('fish', { steps: 32, seconds: 6 }, both, t => breathe(fish(t), t, 3));
}

// ---- Uitrusten ----
function resting(): void {
  const knees: Partial<Stance> = {
    hips: [0, -0.8, -0.1],
    hipsTurn: [-12, 0, 0],
    spine: [38, 0, 0],
    head: [6, 0, 0],
    footL: [0.16, 0, 0.42],
    footR: [-0.16, 0, 0.36],
    reachL: 1,
    reachR: 1,
    handL: [0.14, 0.44, 0.36],
    handR: [-0.14, 0.42, 0.34],
    elbowL: 50,
    elbowR: 50,
  };
  const sit = keyed([
    { t: 0, s: knees },
    { t: 0.25, s: { ...knees, head: [2, 30, 0], spine: [36, 6, 0] } },
    { t: 0.5, s: { ...knees, head: [16, 6, 0] } },
    // Handen warmen aan het vuur
    {
      t: 0.66,
      s: {
        ...knees,
        head: [12, 0, 0],
        handL: [0.12, 0.52, 0.52],
        handR: [-0.1, 0.52, 0.52],
        spine: [42, 0, 0],
      },
    },
    {
      t: 0.8,
      s: {
        ...knees,
        head: [12, -8, 0],
        handL: [0.08, 0.5, 0.5],
        handR: [-0.08, 0.53, 0.52],
        spine: [42, 0, 0],
      },
    },
  ]);
  humanClip('sit', { steps: 36, seconds: 12 }, {}, t => breathe(sit(t), t, 4));

  // Zittend een verhaal vertellen: met één hand wijzen en draaien, en de anderen aankijken
  const tale = keyed([
    { t: 0, s: { ...knees, head: [0, 8, 0], handR: [-0.24, 0.54, 0.4], palmR: 50 } },
    { t: 0.18, s: { ...knees, head: [-4, 26, 0], handR: [-0.36, 0.64, 0.4], spine: [34, 6, 0], palmR: 80 } },
    { t: 0.32, s: { ...knees, head: [2, 22, 0], handR: [-0.2, 0.52, 0.44], palmR: 40 } },
    { t: 0.5, s: { ...knees, head: [-3, -18, 0], handR: [-0.38, 0.6, 0.32], spine: [34, -6, 0], palmR: 80 } },
    { t: 0.64, s: { ...knees, head: [4, -22, 0], handR: [-0.24, 0.68, 0.4], palmR: 30 } },
    { t: 0.8, s: { ...knees, head: [8, 0, 0], handR: [-0.2, 0.5, 0.42], palmR: 60 } },
  ]);
  humanClip('sitTalk', { steps: 32, seconds: 6 }, {}, t => breathe(tale(t), t, 3));

  // Op een bank (zitvlak op 45 cm)
  const bench: Partial<Stance> = {
    hips: [0, -0.37, -0.08],
    hipsTurn: [-6, 0, 0],
    spine: [10, 0, 0],
    head: [4, 0, 0],
    footL: [0.13, 0, 0.36],
    footR: [-0.13, 0, 0.3],
    reachL: 1,
    reachR: 1,
    handL: [0.13, 0.68, 0.24],
    handR: [-0.13, 0.68, 0.22],
    elbowL: 40,
    elbowR: 40,
    palmL: 80,
    palmR: 80,
  };
  const benchMoves = keyed([
    { t: 0, s: bench },
    { t: 0.3, s: { ...bench, head: [0, 36, 0], spine: [8, 8, 0] } },
    { t: 0.55, s: { ...bench, head: [4, 26, 0], handR: [-0.18, 0.98, 0.34] } },
    { t: 0.62, s: { ...bench, head: [-2, 28, 0], handR: [-0.26, 1.02, 0.34] } },
    { t: 0.8, s: { ...bench, head: [10, -20, 0] } },
  ]);
  humanClip('bench', { steps: 36, seconds: 11 }, {}, t => breathe(benchMoves(t), t, 4));
}

// ---- Geraakt worden en vallen ----
function falling(): void {
  const hit = keyed(
    [
      { t: 0, s: {} },
      {
        t: 0.3,
        ease: 'settle',
        s: {
          hips: [0, -0.05, -0.05],
          spine: [-14, 12, 0],
          head: [-16, 14, 0],
          armL: [30, 34, 60, 0],
          armR: [24, 34, 50, 0],
        },
      },
      { t: 1, s: {} },
    ],
    {},
    false,
  );
  humanClip('hit', { steps: 10, seconds: 0.35, loop: false }, {}, hit);

  // Wat hij in zijn handen had, valt naast hem op de grond
  const dropped: Partial<Stance> = {
      tool: [-0.6, 0.035, 0.1],
      toolUp: [-0.35, 0.0, 0.94],
      toolFace: [1, 0.05, 0.3],
      other: [0.56, 0.03, 0.12],
      otherUp: [0.3, 0, 1],
      otherFace: [0, 1, 0],
      toolSize: 1,
    },
    dropping: Partial<Stance> = {
      tool: [-0.46, 0.42, 0.24],
      toolUp: [-0.4, 0.45, 0.8],
      toolFace: [0.8, 0, 0.5],
      other: [0.46, 0.4, 0.2],
      otherUp: [0.2, 0.75, 0.6],
      otherFace: [0.4, 0.6, 0.6],
    },
    inHand: Partial<Stance> = {
      tool: [-0.34, 0.95, 0.14],
      toolUp: [-0.05, 1, 0.12],
      toolFace: [0, -0.1, 1],
      other: [0.33, 0.95, 0.16],
      otherUp: [0, 1, 0.05],
      otherFace: [0.6, 0, 0.8],
    };
  // Achterover vallen
  const flatBack: Partial<Stance> = {
    ...dropped,
    hips: [0, -0.81, -0.3],
    hipsTurn: [-88, 6, 0],
    spine: [2, 0, 0],
    head: [-76, 22, 0],
    footL: [0.2, 0.0, 0.5],
    footR: [-0.16, 0.0, 0.52],
    soleL: [-70, 28],
    soleR: [-66, 34],
    kneeL: 10,
    kneeR: 24,
    // (de armen liggen plat op de grond: één langs het hoofd, één naast het lijf)
    armL: [-9, 72, 48, 85],
    armR: [-9, 38, 34, -85],
    cloak: [80, 0],
  };
  const back = keyed(
    [
      { t: 0, s: inHand },
      {
        t: 0.16,
        ease: 'settle',
        s: {
          ...inHand,
          hips: [0, -0.08, -0.08],
          spine: [-12, 10, 0],
          head: [-22, 10, 0],
          armL: [44, 30, 50, 0],
          armR: [38, 30, 50, 0],
        },
      },
      {
        t: 0.42,
        s: {
          ...dropping,
          hips: [0, -0.42, -0.24],
          hipsTurn: [-34, 6, 0],
          spine: [-4, 6, 0],
          head: [-10, 12, 0],
          footL: [0.16, 0, 0.16],
          footR: [-0.14, 0, 0.06],
          soleL: [-12, 16],
          soleR: [0, 20],
          armL: [60, 50, 40, 0],
          armR: [70, 50, 40, 0],
          cloak: [40, 0],
        },
      },
      { t: 0.68, ease: 'hit', s: flatBack },
      { t: 0.76, ease: 'settle', s: { ...flatBack, hips: [0, -0.795, -0.3], head: [-70, 22, 0] } },
      { t: 0.86, s: flatBack },
      { t: 1, s: flatBack },
    ],
    {},
    false,
  );
  humanClip('fallBack', { steps: 24, seconds: 1.1, loop: false }, {}, back);

  // Door de knieën en voorover
  const flatFront: Partial<Stance> = {
    ...dropped,
    hips: [0.02, -0.82, 0.18],
    hipsTurn: [86, -8, 0],
    spine: [4, 0, 0],
    head: [78, -50, 0],
    footL: [0.12, 0.08, -0.95],
    footR: [-0.22, 0.08, -0.86],
    soleL: [148, 14],
    soleR: [148, 24],
    kneeL: 4,
    kneeR: 34,
    armL: [10, 128, 62, -70],
    armR: [8, 30, 36, 70],
    cloak: [84, 0],
  };
  const front = keyed(
    [
      { t: 0, s: inHand },
      {
        t: 0.14,
        ease: 'settle',
        s: { ...inHand, spine: [18, -10, 0], head: [24, -6, 0], hips: [0, -0.1, 0] },
      },
      {
        t: 0.44,
        s: {
          ...dropping,
          hips: [0, -0.48, 0.08],
          hipsTurn: [14, -4, 0],
          spine: [30, -10, 0],
          head: [44, -10, 0],
          footL: [0.13, 0, -0.3],
          footR: [-0.14, 0, -0.26],
          soleL: [52, 4],
          soleR: [56, 4],
          armL: [50, 20, 40, 0],
          armR: [40, 20, 40, 0],
        },
      },
      { t: 0.74, ease: 'hit', s: flatFront },
      { t: 1, s: flatFront },
    ],
    {},
    false,
  );
  humanClip('fallFront', { steps: 24, seconds: 1.2, loop: false }, {}, front);
}
