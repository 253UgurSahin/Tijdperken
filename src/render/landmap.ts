// De kaarten waaruit de grond getekend wordt: kleur en grondsoort per tegel, waar de wegen lopen en van wie het land is.
import * as T3 from 'three';
import { CN, CS, H, W, onMapSize } from '../config';
import { NOBODY, manyPlayers, playerOnLand } from '../game/players';
import { ownerAt, rivalColour, settled } from '../game/rivals';
import { G } from '../game/state';
import { distanceToRoad, roadDirection, roadPieces, type RoadPiece } from '../util/roadfield';
import { BIOME, biome, ground, road } from '../world/world';
import { R3 } from './scene';

/*
 * Het zijn kleine plaatjes van één puntje per tegel; de videokaart laat ze zacht in elkaar overlopen en maakt er in
 * groundshader.ts gras, zand, bosgrond en wegen van. Alleen de wegen hebben meer puntjes, want die zijn smal.
 */

/** Puntjes per tegel in de wegenkaart. */
const ROAD_RES = 4;
/** Zo ver (in tegels) van het midden van een weg weet de wegenkaart nog hoe ver het is. */
export const ROAD_REACH = 0.8;
/** Zo breed (in tegels) is de zachte overgang van bewoond land naar de wildernis. */
const WILD_RAMP = 3;

/** Een leeg plaatje van w bij h puntjes met vier getallen per puntje. */
function makeMap(w: number, h: number, smooth = true): T3.DataTexture {
  const t = new T3.DataTexture(new Uint8Array(w * h * 4), w, h, T3.RGBAFormat);
  t.magFilter = t.minFilter = smooth ? T3.LinearFilter : T3.NearestFilter;
  t.needsUpdate = true;
  return t;
}
const bytesOf = (t: T3.DataTexture) => t.image.data as unknown as Uint8Array;

/**
 * Voor de shader (gedeelde objecten: bij een andere kaartgrootte komt er een nieuw plaatje in).
 * - uLand: de kleur van de grond, en hoe wild het er is (0 = bewoond, 1 = wildernis)
 * - uSoil: zand, bosgrond, steen en zout (wat overblijft is gras)
 * - uRoads: hoe dicht bij een zandpad, klinkerweg en asfaltweg, en welke kant de weg op loopt
 * - uOwner: per gebied van 16 bij 16 tegels de kleur van de eigenaar (doorzichtig: van niemand)
 */
export const LAND_MAPS = {
  uLand: { value: makeMap(W, H) },
  uSoil: { value: makeMap(W, H) },
  uRoads: { value: makeMap(W * ROAD_RES, H * ROAD_RES) },
  uOwner: { value: makeMap(CN, CN, false) },
  uMapSize: { value: new T3.Vector2(W, H) },
  uChunks: { value: CN },
};
onMapSize(() => {
  const { uLand, uSoil, uRoads, uOwner, uMapSize, uChunks } = LAND_MAPS;
  for (const map of [uLand, uSoil, uRoads, uOwner]) map.value.dispose();
  uLand.value = makeMap(W, H);
  uSoil.value = makeMap(W, H);
  uRoads.value = makeMap(W * ROAD_RES, H * ROAD_RES);
  uOwner.value = makeMap(CN, CN, false);
  uMapSize.value.set(W, H);
  uChunks.value = CN;
  pending.clear();
});

/** Welke grondsoort bij elk landschap hoort: zand, bosgrond, steen en zout (0..1, de rest is gras). */
const SOILS: Record<number, readonly [number, number, number, number]> = {
  [BIOME.WATER]: [1, 0, 0, 0], // de bodem van zee en rivier
  [BIOME.BEACH]: [1, 0, 0, 0],
  [BIOME.DESERT]: [1, 0, 0, 0],
  [BIOME.SALT]: [0, 0, 0, 1],
  [BIOME.FOREST]: [0, 1, 0, 0],
  [BIOME.HILLS]: [0, 0, 0.36, 0], // gras met kale, stenige plekken
  [BIOME.MOUNTAIN]: [0, 0, 1, 0],
};
const GRASSY = [0, 0, 0, 0] as const;

const roadAt = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : road[y * W + x]);
/** De kleur '#rrggbb' als [r, g, b]. */
const rgb = (hex: string) => [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16));
/** De rand om je eigen land als je alleen speelt. Speel je samen, dan heeft elk dorp zijn eigen kleur. */
const MY_LAND = '#ecd696';
/** De kleur van de eigenaar van gebied `c`, of null als het van niemand is. */
function ownerColour(c: number): string | null {
  const rival = ownerAt((c % CN) * CS, Math.floor(c / CN) * CS);
  if (rival) return rivalColour(rival);
  if (!manyPlayers()) return G.unl[c] === 1 ? MY_LAND : null;
  const nr = playerOnLand(c);
  return nr === NOBODY ? null : G.players[nr].colour;
}

/** Hoe wild tegel (x, y) is: 0 op bewoond land, en vanaf WILD_RAMP tegels daarbuiten 1. */
function wildnessAt(x: number, y: number): number {
  const cx = x >> 4,
    cy = y >> 4;
  if (settled(x, y)) return 0;
  let nearest = WILD_RAMP;
  for (let ny = Math.max(0, cy - 1); ny <= Math.min(CN - 1, cy + 1); ny++)
    for (let nx = Math.max(0, cx - 1); nx <= Math.min(CN - 1, cx + 1); nx++) {
      if (!settled(nx * CS, ny * CS)) continue;
      const dx = Math.max(0, nx * CS - x - 0.5, x + 0.5 - (nx + 1) * CS),
        dy = Math.max(0, ny * CS - y - 0.5, y + 0.5 - (ny + 1) * CS);
      nearest = Math.min(nearest, Math.hypot(dx, dy));
    }
  const t = nearest / WILD_RAMP;
  return t * t * (3 - 2 * t);
}

/** Kleur, wildheid en grondsoort van één tegel. */
function paintLand(x: number, y: number): void {
  const i = y * W + x,
    land = bytesOf(LAND_MAPS.uLand.value),
    soil = bytesOf(LAND_MAPS.uSoil.value),
    kinds = SOILS[biome[i]] ?? GRASSY;
  for (let k = 0; k < 3; k++) land[i * 4 + k] = ground[i * 3 + k];
  land[i * 4 + 3] = wildnessAt(x, y) * 255;
  for (let k = 0; k < 4; k++) soil[i * 4 + k] = kinds[k] * 255;
}

/** De wegen op en vlak naast één tegel. */
function paintRoads(x: number, y: number): void {
  const out = bytesOf(LAND_MAPS.uRoads.value),
    pieces: RoadPiece[] = [];
  for (let ty = y - 1; ty <= y + 1; ty++)
    for (let tx = x - 1; tx <= x + 1; tx++) if (roadAt(tx, ty)) pieces.push(...roadPieces(roadAt, tx, ty));
  const way = roadDirection(roadAt, x, y),
    direction = way === 'x' ? 0 : way === 'y' ? 255 : 128;
  for (let py = 0; py < ROAD_RES; py++)
    for (let px = 0; px < ROAD_RES; px++) {
      const o = ((y * ROAD_RES + py) * W * ROAD_RES + x * ROAD_RES + px) * 4,
        u = x + (px + 0.5) / ROAD_RES,
        v = y + (py + 0.5) / ROAD_RES;
      out[o] = out[o + 1] = out[o + 2] = 0;
      out[o + 3] = direction;
      for (const p of pieces) {
        const near = Math.max(0, 1 - distanceToRoad(p, u, v) / ROAD_REACH) * 255,
          k = o + p.tier - 1;
        if (near > out[k]) out[k] = near;
      }
    }
}

/** Van wie elk gebied is (het zijn er maar een paar honderd: altijd allemaal opnieuw). */
function paintOwners(): void {
  const out = bytesOf(LAND_MAPS.uOwner.value);
  for (let c = 0; c < CN * CN; c++) {
    const colour = ownerColour(c),
      parts = colour ? rgb(colour) : [0, 0, 0];
    for (let k = 0; k < 3; k++) out[c * 4 + k] = parts[k];
    out[c * 4 + 3] = colour ? 255 : 0;
  }
  LAND_MAPS.uOwner.value.needsUpdate = true;
}

/** Alles opnieuw: een nieuwe of geladen wereld. */
export function paintAll(): void {
  pending.clear();
  bytesOf(LAND_MAPS.uRoads.value).fill(0);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      paintLand(x, y);
      if (hasRoadNear(x, y)) paintRoads(x, y);
    }
  paintOwners();
  for (const map of [LAND_MAPS.uLand, LAND_MAPS.uSoil, LAND_MAPS.uRoads]) map.value.needsUpdate = true;
}
function hasRoadNear(x: number, y: number): boolean {
  for (let ty = y - 1; ty <= y + 1; ty++)
    for (let tx = x - 1; tx <= x + 1; tx++) if (roadAt(tx, ty)) return true;
  return false;
}

// Tegels die opnieuw geschilderd moeten worden
const pending = new Set<number>();
export const repaintTile = (x: number, y: number) => pending.add(y * W + x);
export const pendingTiles = () => pending.size;

const patchPos = new T3.Vector2();
/** Schilder de veranderde tegels en stuur ze naar de videokaart (elk beeldje; meestal is er niets). */
export function flushTerrain(): void {
  if (!pending.size) return;
  let x0 = W,
    y0 = H,
    x1 = -1,
    y1 = -1;
  for (const i of pending) {
    const x = i % W,
      y = (i / W) | 0;
    paintLand(x, y);
    paintRoads(x, y);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  pending.clear();
  paintOwners();
  LAND_MAPS.uLand.value.needsUpdate = true;
  LAND_MAPS.uSoil.value.needsUpdate = true;
  sendRoads(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}

/** Stuur alleen het veranderde stuk van de wegenkaart (de hele kaart is 4 tot 16 MB: dat zou haperen). */
function sendRoads(x: number, y: number, w: number, h: number): void {
  const map = LAND_MAPS.uRoads.value;
  // Nog niet op de videokaart, of een heel groot stuk: dan gewoon alles in één keer
  if (!R3.properties.get(map).__webglTexture || w * h > (W * H) / 4) {
    map.needsUpdate = true;
    return;
  }
  const from = bytesOf(map),
    row = W * ROAD_RES * 4,
    pw = w * ROAD_RES,
    ph = h * ROAD_RES,
    part = new Uint8Array(pw * ph * 4);
  for (let py = 0; py < ph; py++) {
    const start = (y * ROAD_RES + py) * row + x * ROAD_RES * 4;
    part.set(from.subarray(start, start + pw * 4), py * pw * 4);
  }
  const patch = new T3.DataTexture(part, pw, ph, T3.RGBAFormat);
  patchPos.set(x * ROAD_RES, y * ROAD_RES);
  R3.copyTextureToTexture(patchPos, patch, map);
}
