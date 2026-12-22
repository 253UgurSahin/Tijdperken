// Het licht in de Sterrenpoort: een draaikolk van vloeibaar licht met rimpels, en de felheid van alles wat eraan gloeit.
import * as T3 from 'three';
import { TAU } from '../../config';
import { detail, mat, mk } from '../kit';

/*
 * Het is geen filmpje en ook geen eigen shader. Er liggen drie dunne lagen op elkaar: een donkere met rimpels, en twee
 * met een web van licht, zoals zonlicht op de bodem van een zwembad. Elk beeldje schuiven hun plaatjes een klein beetje
 * op, elk een andere kant uit (zie flowGate). Waar de webben elkaar kruisen, glinstert het: zo lijkt het licht te stromen.
 */

/** Hoe breed het licht is (tot onder de draaiende binnenring), en hoe diep de draaikolk naar achteren trekt. */
const WIDE = 0.725,
  DEEP = 0.12,
  /** Dicht bij het midden houden de ringen van punten op: daar is alles wit. */
  HEART = 0.045;

// ---- De plaatjes ----

/** Een plaatje van `size` bij `size` waarvan de randen op elkaar aansluiten. `light` geeft de helderheid (0..1). */
export function tilePicture(size: number, light: (u: number, v: number) => number): T3.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const bright = light((i % size) / size, Math.floor(i / size) / size);
    data.fill(Math.round(Math.min(1, Math.max(0, bright)) * 255), i * 4, i * 4 + 3);
    data[i * 4 + 3] = 255;
  }
  const t = new T3.DataTexture(data, size, size);
  t.wrapS = t.wrapT = T3.RepeatWrapping;
  t.magFilter = T3.LinearFilter;
  t.minFilter = T3.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/**
 * Een web van licht, zoals golven het op de bodem van een zwembad tekenen. Een bekende rekensom: elk punt schuift vijf
 * keer een stukje op, elke keer afhankelijk van waar het net terechtkwam. Waar veel punten bij elkaar komen, is het fel.
 * `moment` kiest een ander tafereel van hetzelfde water.
 */
function web(moment: number): T3.DataTexture {
  const STEPS = 5,
    THIN = 0.0052; // (hoe dun de lijnen zijn)
  return tilePicture(128, (u, v) => {
    const x = u * TAU - 250,
      y = v * TAU - 250;
    let px = x,
      py = y,
      sum = 1;
    for (let n = 1; n <= STEPS; n++) {
      const t = moment * (1 - 3.5 / n),
        [oldX, oldY] = [px, py];
      px = x + Math.cos(t - oldX) + Math.sin(t + oldY);
      py = y + Math.sin(t - oldY) + Math.cos(t + oldX);
      sum += 1 / Math.hypot((x * THIN) / Math.sin(px + t), (y * THIN) / Math.cos(py + t));
    }
    return 1.15 * Math.pow(Math.abs(1.17 - Math.pow(sum / STEPS, 1.4)), 6.5);
  });
}
const NEAR_WEB = web(23.7),
  FAR_WEB = web(31.2);
/** Rimpels: kringen die van binnen naar buiten lopen, zoals na een steentje in een vijver. */
const RIPPLES = tilePicture(64, (u, v) => {
  const wave = Math.sin(TAU * (3 * v + 0.07 * Math.sin(TAU * 2 * u) + 0.05 * Math.sin(TAU * (3 * u + v))));
  return 0.6 + 0.4 * wave * Math.abs(wave);
});

// ---- Het materiaal ----

/** Materiaal dat alleen licht geeft: een plaatje met per hoekpunt een kleur. Ook voor de lichtzuil (zie finalefx.ts). */
export function pureLight(map: T3.Texture, adds = true): T3.MeshBasicMaterial {
  return new T3.MeshBasicMaterial({
    map,
    vertexColors: true,
    transparent: true,
    depthWrite: !adds, // (licht houdt niets tegen; de donkere laag in de poort wel: daar kijk je niet doorheen)
    side: T3.DoubleSide,
    forceSinglePass: true, // (één keer tekenen is genoeg: het is overal even dun)
    fog: false,
    blending: adds ? T3.AdditiveBlending : T3.NormalBlending,
  });
}
/** Onderop de donkere laag met rimpels, daarboven de twee webben van licht. */
export const GATE_MAT = pureLight(RIPPLES, false);
const NEAR_LIGHT = pureLight(NEAR_WEB),
  FAR_LIGHT = pureLight(FAR_WEB);
/** Alles aan de poort wat vast gloeit: groeven, tekens op de draaiende ring en strips langs de trap. */
export const GATE_GLOW = mat('#4b3a86', { e: '#8f6dff', ei: 1.25 }) as T3.MeshStandardMaterial;
/** De sluitingen die al opgeladen zijn: warm goud, zodat ze opvallen tussen het paars. */
export const LOCK_GLOW = mat('#4a2c08', { e: '#ffa62e', ei: 1.7 }) as T3.MeshStandardMaterial;

/**
 * Laat het licht een stukje verder stromen. `power` is hoe sterk de poort is: 0 = net begonnen met opladen, 1 = vol,
 * en hoger tijdens de flits aan het begin en aan het eind.
 */
export function flowGate(time: number, power: number): void {
  RIPPLES.offset.y = (time * 0.22) % 1;
  NEAR_WEB.offset.set((time * 0.021) % 1, (time * 0.075) % 1);
  FAR_WEB.offset.set((-time * 0.032) % 1, (time * 0.043) % 1);
  // Ademen: heel langzaam iets feller en weer zwakker
  const breath = 1 + 0.07 * Math.sin(time * 1.7);
  GATE_MAT.color.setScalar(0.8 + 0.25 * power);
  NEAR_LIGHT.color.setScalar((0.75 + 0.45 * power) * breath);
  FAR_LIGHT.color.setScalar((0.6 + 0.4 * power) * (2 - breath));
  GATE_GLOW.emissiveIntensity = (1.05 + 0.4 * power) * breath;
}

// ---- De vormen ----

/** Een kleur (rood, groen, blauw) bij een plek: t loopt van 0 in het midden tot 1 aan de rand. */
type Shine = (t: number) => readonly [number, number, number];
const mix = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, Math.max(0, k));

/** Van blauwpaars aan de rand naar bijna wit in het midden, met een lichte rand waar het de ring raakt. */
const DARK: Shine = t => {
  const heart = Math.exp(-t * 5.5),
    rim = Math.max(0, t - 0.86) * 3.2;
  return [0.2 + 0.8 * heart + 0.5 * rim, 0.1 + 0.85 * heart + 0.35 * rim, 0.46 + 0.6 * heart + 0.7 * rim];
};
const NEAR: Shine = t => {
  const k = mix(1, 0.62, t);
  return [0.78 * k, 0.62 * k, 1.05 * k];
};
const FAR: Shine = t => {
  const k = mix(0.8, 0.5, t);
  return [0.42 * k, 0.62 * k, 1.1 * k];
};

/** Los opgebouwde vlakjes met een plek op het plaatje en een kleur per hoekpunt. */
class Sheet {
  private readonly spots: number[] = [];
  private readonly picture: number[] = [];
  private readonly colours: number[] = [];
  private readonly corners: number[] = [];
  /** Een rooster van punten van `wide` bij `high` vakjes; `point` geeft per kruispunt de plek, het plaatje en de kleur. */
  grid(
    wide: number,
    high: number,
    point: (a: number, b: number) => { at: number[]; uv: number[]; colour: readonly number[] },
  ): this {
    const start = this.spots.length / 3;
    for (let b = 0; b <= high; b++)
      for (let a = 0; a <= wide; a++) {
        const { at, uv, colour } = point(a / wide, b / high);
        this.spots.push(...at);
        this.picture.push(...uv);
        this.colours.push(...colour);
        if (a === wide || b === high) continue;
        const i = start + b * (wide + 1) + a;
        this.corners.push(i, i + 1, i + wide + 2, i, i + wide + 2, i + wide + 1);
      }
    return this;
  }
  shape(): T3.BufferGeometry {
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(this.spots, 3));
    g.setAttribute('uv', new T3.Float32BufferAttribute(this.picture, 2));
    g.setAttribute('color', new T3.Float32BufferAttribute(this.colours, 3));
    g.setIndex(this.corners);
    return g;
  }
}

/** Waar het midden van de poort zit, en hoeveel hoger dan breed hij is. */
type Middle = { y: number; tall: number };
/** Een ronde laag licht, `turns` keer het plaatje rondom. */
function whirl(sheet: Sheet, { y, tall }: Middle, turns: number, shine: Shine): Sheet {
  const sides = detail ? 64 : 24,
    rings = detail ? 11 : 5;
  return sheet.grid(sides, rings, (a, b) => {
    // Elke ring is even veel kleiner dan de vorige. Zo wordt het plaatje naar het midden toe steeds kleiner zonder uit te
    // rekken, en lijkt het alsof je een tunnel in kijkt.
    const r = b === 1 ? 0 : WIDE * Math.pow(HEART / WIDE, b * (rings / (rings - 1))),
      t = r / WIDE,
      down = Math.log(Math.max(r, HEART * 0.6)) / TAU,
      angle = a * TAU;
    return {
      at: [Math.cos(angle) * r, y + Math.sin(angle) * r * tall, -DEEP * Math.pow(1 - t, 1.6)],
      uv: [a * turns, down * turns],
      colour: shine(t),
    };
  });
}

/** Het schijnsel op de vloer voor en achter de poort: hetzelfde web van licht, dat naar de randen toe verdwijnt. */
function floorShine(sheet: Sheet, floor: number): void {
  for (const side of [1, -1])
    sheet.grid(8, 6, (a, b) => {
      const x = (a - 0.5) * 1.24,
        z = 0.14 + b * 0.56,
        fade = Math.max(0, 1 - Math.hypot(x / 0.62, b)) * 0.55;
      return { at: [x, floor, side * z], uv: [x * 0.9, z * 0.9], colour: [0.7 * fade, 0.5 * fade, fade] };
    });
}

const shapes = new Map<string, T3.BufferGeometry>();
function once(name: string, make: () => Sheet): T3.BufferGeometry {
  const key = name + (detail ? '' : '|ver');
  let g = shapes.get(key);
  if (!g) shapes.set(key, (g = make().shape()));
  return g;
}

/** Zet het licht in de ring. `floor` is de hoogte van het bordes ervoor. */
export function gateLight(g: T3.Object3D, middle: Middle, floor: number): void {
  const layers: [T3.BufferGeometry, T3.Material][] = [
    [once('diep', () => whirl(new Sheet(), middle, 1, DARK)), GATE_MAT],
    [once('ver', () => whirl(new Sheet(), middle, 6, FAR)), FAR_LIGHT],
    [
      once('dichtbij', () => {
        const sheet = whirl(new Sheet(), middle, 4, NEAR);
        floorShine(sheet, floor);
        return sheet;
      }),
      NEAR_LIGHT,
    ],
  ];
  for (const [shape, material] of detail ? layers : [layers[0], layers[2]]) {
    const o = mk(shape, material, g, 0, 0, 0, 1, 1, 1);
    o.castShadow = o.receiveShadow = false;
    o.userData.noOutline = true; // (zie outline.ts)
  }
}
