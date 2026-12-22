// De finale in 3D: terwijl de sterrenpoort oplaadt, springen zijn sluitingen één voor één aan en stijgt er een zuil van licht op.
import * as T3 from 'three';
import { SET } from '../core/settings';
import { store } from '../core/store';
import { TAU } from '../config';
import { viewYaw } from '../core/view';
import { chargeFrac } from '../data/finale';
import { isCharging } from '../game/finale';
import { asEach } from '../game/players';
import { G } from '../game/state';
import { hash2 } from '../util/random';
import { pool } from './decals';
import { LAYER, emit } from './particles';
import { CAM3 } from './scene';
import { bRec } from './sync';
import { hornBolts } from './wonders/gatebolts';
import { flowGate, pureLight, tilePicture } from './wonders/gatelight';
import { LOCKS, RING, lightLocks } from './wonders/gatering';
import { PYLONS, PYLON_TOP } from './wonders/stargate';

// ---- De zuil: platte vlakken die altijd naar de camera draaien, met een plaatje dat naar de randen toe verdwijnt ----

/** Slierten licht: fel in het midden, naar opzij helemaal weg, en van onder naar boven steeds een beetje anders. */
const STREAMS = tilePicture(64, (u, v) => {
  const ACROSS = 14,
    ALONG = 4,
    soft = (t: number) => t * t * (3 - 2 * t),
    x = u * ACROSS,
    y = v * ALONG,
    [i, k] = [Math.floor(x), Math.floor(y)],
    [fx, fy] = [soft(x - i), soft(y - k)],
    // (de laatste rij grenst aan de eerste: zo loopt het plaatje eindeloos door)
    at = (a: number, b: number) => hash2(a % ACROSS, b % ALONG, 83),
    low = at(i, k) * (1 - fx) + at(i + 1, k) * fx,
    high = at(i, k + 1) * (1 - fx) + at(i + 1, k + 1) * fx,
    wisp = low * (1 - fy) + high * fy,
    aside = (u - 0.5) * 2;
  return Math.exp(-aside * aside * 7) * (1 - aside ** 8) * (0.4 + 0.75 * wisp);
});
/** De felle straal in het midden: smal en zacht, met golven die er snel doorheen omhoog schieten. */
const CORE_STREAMS = tilePicture(32, (u, v) => {
  const aside = (u - 0.5) * 2,
    wave = 0.82 + 0.18 * Math.sin(v * Math.PI * 4);
  return (
    (0.75 * Math.exp(-aside * aside * 26) + 0.4 * Math.exp(-aside * aside * 6)) * (1 - aside ** 4) * wave
  );
});
/** Een zachte ronde gloed. */
const HALO = tilePicture(64, (u, v) => {
  const far = Math.hypot(u - 0.5, v - 0.5) * 2;
  return Math.pow(Math.max(0, 1 - far), 2.2);
});

/** Hoe hoog de zuil is: ruim boven de rand van het beeld uit. */
const TALL = 60;
/** Een staand vlak van 2 breed en 1 hoog, met de voet op 0. `light`: hoe fel het is op welke hoogte. */
function column(light: readonly (readonly [number, number])[]): T3.BufferGeometry {
  const g = new T3.PlaneGeometry(2, 1, 1, light.length - 1),
    spots = g.attributes.position as T3.BufferAttribute,
    picture = g.attributes.uv as T3.BufferAttribute,
    colours = new Float32Array(spots.count * 3);
  for (let i = 0; i < spots.count; i++) {
    const [high, bright] = light[Math.floor(i / 2)];
    spots.setY(i, high);
    picture.setY(i, high * (TALL / 7)); // (elke zeven tegels herhaalt het plaatje)
    colours.fill(bright, i * 3, i * 3 + 3);
  }
  return g.setAttribute('color', new T3.BufferAttribute(colours, 3));
}
/** De brede zuil komt zacht op vanaf het bordes; de felle straal begint vlak boven de bovenste sluiting. */
const WIDE_COLUMN = column([
    [0, 0],
    [0.02, 0.35],
    [0.045, 1],
    [0.3, 0.8],
    [1, 0.15],
  ]),
  THIN_COLUMN = column([
    [0, 0],
    [0.004, 0.5],
    [0.014, 1],
    [0.1, 0.9],
    [0.4, 0.6],
    [1, 0.2],
  ]);
const FLAT = new T3.PlaneGeometry(2, 2);
FLAT.setAttribute('color', new T3.Float32BufferAttribute(new Array(12).fill(1), 3));

/** Een vlak van licht uit de voorraad (zie pool in decals.ts), elk met zijn eigen kleur en felheid. */
const glowing = (
  name: string,
  shape: T3.BufferGeometry,
  picture: T3.Texture,
  colour: string,
  bright: number,
) => {
  const m = pool(name, () => new T3.Mesh(shape, pureLight(picture)));
  m.material.color.set(colour);
  m.material.opacity = bright;
  return m;
};

// ---- Elk beeldje ----

let sparkT = 0,
  lastTM = 0;
/**
 * Zo lang (in ms) nadat de poort openging, spat er een krans van vonken uit de ring. Niet meteen: de camera is dan nog
 * onderweg naar de poort (zie startGateCinematic).
 */
const BURSTS_AT = [1100, 2300, 3500];
let burstsFor = 0, // bij welke lichtflits we nu tellen
  burstsDone = 0;
/** Is het nu tijd voor de volgende krans? */
function timeForBurst(): boolean {
  if (!store.finaleFlash) return false;
  if (burstsFor !== store.finaleFlash) {
    burstsFor = store.finaleFlash;
    burstsDone = 0;
  }
  const late = performance.now() - store.finaleFlash - BURSTS_AT[burstsDone];
  if (!(late >= 0)) return false; // nog niet, of ze zijn allemaal geweest
  burstsDone++;
  return late < 1000; // (stond het tabblad stil, dan slaan we hem over)
}

/**
 * Elk beeldje: het licht in de poorten stroomt, en zolang er een oplaadt (of open is) staat er een lichtzuil boven.
 * `dark` is hoe donker het is (0 = dag, 1 = nacht).
 */
export function drawFinaleFx(dark: number) {
  const dt = Math.min(0.1, store.TM - lastTM);
  lastTM = store.TM;
  STREAMS.offset.y = -((store.TM * 0.16) % 1);
  CORE_STREAMS.offset.y = -((store.TM * 0.45) % 1);
  // Een korte flits als het opladen begint en als de poort opengaat (zachter als lichtflitsen uit staan)
  const flash = store.finaleFlash
    ? Math.max(0, 1 - (performance.now() - store.finaleFlash) / 1600) * (SET.flash ? 1 : 0.25)
    : 0;
  const burst = timeForBurst();
  let strongest = 0.7;
  asEach(G.players, () => (strongest = Math.max(strongest, drawGateLight(dt, flash, dark, burst))));
  flowGate(store.TM, strongest + flash);
}

/**
 * Alles rond de sterrenpoort van wie aan de beurt is. Geeft hoe sterk die poort nu is (0..1).
 * `burst`: spat er nu een krans vonken uit, als hij open is?
 */
function drawGateLight(dt: number, flash: number, dark: number, burst: boolean): number {
  const gate = G.bs.find(b => b.type === 'stargate' && b.done);
  if (!gate) return 0;
  const open = !!(G.finale && G.finale.done),
    charging = isCharging(),
    charge = charging ? chargeFrac(G.finale) : 1;
  // De sluitingen gaan één voor één aan. Die nu aan de beurt is, knippert.
  const full = Math.floor(charge * LOCKS),
    blinks = Math.sin(store.TM * 5) > 0 ? 1 : 0,
    model = bRec.get(gate.id)?.g;
  if (model) lightLocks(model, charging ? full + blinks : LOCKS);

  const x = gate.x + 1,
    z = gate.y + 1;
  // In het donker valt het paarse licht ook op de grond rondom
  if (dark > 0.02) {
    const ground = glowing('gateground', FLAT, HALO, '#7a55ff', dark * (0.85 + flash));
    ground.position.set(x, 0.06, z);
    ground.rotation.x = -Math.PI / 2;
    ground.scale.setScalar(3);
  }
  if (!charging && !open) return 0.7;

  if (open && burst) openingBurst(x, z);
  const turn = viewYaw(),
    pulse = 0.5 + Math.sin(store.TM * (2 + charge * 4)) * 0.5,
    boost = (open ? 1.35 : 1) + flash;
  const wide = glowing(
    'gateglow',
    WIDE_COLUMN,
    STREAMS,
    '#8a63ff',
    (0.3 + charge * 0.4 + pulse * 0.06) * boost,
  );
  wide.position.set(x, 0.3, z);
  wide.scale.set(1.15 + charge * 0.5, TALL, 1);
  wide.rotation.y = turn;
  const top = RING.y + (RING.outer + 0.08) * RING.tall;
  const core = glowing(
    'gatecore',
    THIN_COLUMN,
    CORE_STREAMS,
    '#e2d6ff',
    (0.4 + charge * 0.45 + pulse * 0.1) * boost,
  );
  core.position.set(x, top, z);
  core.scale.set(0.36 + charge * 0.34, TALL, 1);
  core.rotation.y = turn;
  // Een ster van licht waar de straal uit de bovenste sluiting komt, en een gloed achter de hele ring
  const star = glowing('gatestar', FLAT, HALO, '#efe6ff', (0.4 + charge * 0.25 + pulse * 0.1) * boost);
  star.position.set(x, top + 0.12, z);
  star.quaternion.copy(CAM3.quaternion);
  star.scale.setScalar(0.42 + charge * 0.3 + pulse * 0.06);
  const halo = glowing('gatehalo', FLAT, HALO, '#7a55ff', (0.3 + charge * 0.45 + pulse * 0.06) * boost);
  halo.position.set(x - Math.sin(turn) * 0.8, RING.y, z - Math.cos(turn) * 0.8);
  halo.quaternion.copy(CAM3.quaternion);
  halo.scale.setScalar(2.1 + charge * 0.5);
  sparks(x, z, dt * (6 + charge * 20));
  // (is hij eenmaal open, dan knettert het alleen nog af en toe)
  if (SET.flash) hornBolts(x, z, store.TM, open ? 0.1 : charge);
  return charging ? 0.15 + charge * 0.85 : 1.1;
}

/** De poort gaat open: een golf van licht, en een krans van vonken die uit de ring naar alle kanten spat. */
function openingBurst(x: number, z: number): void {
  const COLOURS = [0xfff4dc, 0xd9c9ff, 0x9d7bff, 0xffd98a],
    // (de krans staat rechtop en kijkt naar jou toe, net als de ring)
    [rightX, rightZ] = [Math.cos(viewYaw()), -Math.sin(viewYaw())];
  for (let k = 0; k < 170; k++) {
    const a = Math.random() * TAU,
      aside = Math.cos(a),
      up = Math.sin(a) * RING.tall,
      speed = 0.8 + Math.random() * 3.4;
    emit(
      LAYER.glow,
      x + rightX * aside * RING.outer,
      RING.y + up * RING.outer,
      z + rightZ * aside * RING.outer,
      rightX * aside * speed + (Math.random() - 0.5) * 0.8,
      up * speed + 0.7,
      rightZ * aside * speed + (Math.random() - 0.5) * 0.8,
      1.1 + Math.random() * 1.3,
      0.09,
      0.012,
      COLOURS[k % COLOURS.length],
      1,
      -1.3,
    );
  }
  if (SET.flash) emit(LAYER.glow, x, RING.y, z, 0, 0, 0, 0.9, 0.8, 5.5, 0xcbb8ff, 0.75);
}

/** Vonken die opstijgen: rond het bordes en uit de kristallen op de zuilen. Meer naarmate de poort voller is. */
function sparks(x: number, z: number, count: number): void {
  sparkT -= count;
  while (sparkT < 0) {
    sparkT += 1;
    if (Math.random() < 0.6) {
      const a = Math.random() * Math.PI * 2,
        r = 0.3 + Math.random() * 0.9;
      const [sx, sz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      emit(LAYER.glow, sx, 0.4, sz, 0, 2 + Math.random() * 2, 0, 2.2, 0.045, 0.01, 0xcbb8ff, 0.9);
      continue;
    }
    // (het model staat een achtste slag gedraaid, zie stargate.ts)
    const [px, pz] = PYLONS[Math.floor(Math.random() * PYLONS.length)],
      [sx, sz] = [(px + pz) * Math.SQRT1_2, (pz - px) * Math.SQRT1_2],
      drift = 0.5 + Math.random() * 0.3;
    // Van het kristal schuin omhoog naar het midden van de ring
    emit(
      LAYER.glow,
      x + sx,
      PYLON_TOP + 0.15,
      z + sz,
      -sx * drift,
      0.55 + Math.random() * 0.3,
      -sz * drift,
      1.3,
      0.038,
      0.01,
      0xe6dcff,
      0.9,
    );
  }
}
