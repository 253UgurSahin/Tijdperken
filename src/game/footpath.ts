// Hoe dorpelingen lopen: rechtdoor waar het kan, over de weg waar die ligt, en ieder rechts van het midden. Zo lopen
// ze elkaar niet voor de voeten.
import type { Path, Tile, Villager } from '../types';
import { W } from '../config';
import { keepsRight } from '../data/work';
import { dist } from '../util/math';
import { findPath, straightWay } from '../world/pathfinding';
import { road, unreach } from '../world/world';
import { G } from './state';

/** Zoveel tegels kijkt hij vooruit om een bocht af te snijden. */
const LOOK_AHEAD = 12;
/** Pas vanaf zoveel tegels heeft het zin om rechts te houden. */
const BEND_FROM = 2.5;
/** Kan hij ergens niet komen, dan probeert niemand het de eerste tijd opnieuw (seconden). */
const SKIP_FOR = 40;

/**
 * Loop naar precies (x, y) en doe daar `on` (zie arrive in game/villagers.ts). `face`: welke kant hij daar op kijkt.
 * Geeft false als er geen weg naartoe is: dan denkt hij zo opnieuw na.
 */
export function walkTo(v: Villager, x: number, y: number, on: string, face?: number): boolean {
  const path = footpath(v, x, y);
  if (!path) {
    if (v.tgt?.k === 'node') unreach[v.tgt.i] = G.t + SKIP_FOR;
    v.tgt = null;
    v.keep = null;
    v.spot = null;
    v.state = 'idle';
    v.wait = 0.6;
    return false;
  }
  v.path = path;
  v.face = face;
  v.state = 'walk';
  v.on = on;
  return true;
}

/** De route naar precies (x, y), of null als hij daar niet kan komen. (Een punt van de route is een tegel plus een halve.) */
function footpath(v: Villager, x: number, y: number): Path | null {
  const tiles = findPath(v.x | 0, v.y | 0, x | 0, y | 0, false);
  if (!tiles) return null;
  const path = cutCorners(v, tiles);
  path.pop();
  // Is het één recht stuk, dan komt er halverwege een punt bij: zo loopt hij ook daar rechts van het midden
  if (!path.length && dist(v.x, v.y, x, y) > BEND_FROM) path.push([(v.x + x) / 2 - 0.5, (v.y + y) / 2 - 0.5]);
  onTheRight(v, path, x, y);
  path.push([x - 0.5, y - 0.5]);
  return path;
}

/** Door het veld loop je rechtdoor. Een stuk weg blijft zoals het is: daar loop je sneller. */
function cutCorners(v: Villager, tiles: Tile[]): Path {
  const onRoad = ([x, y]: Tile) => road[y * W + x] > 0,
    path: Path = [];
  let fromX = v.x,
    fromY = v.y;
  for (let k = 0; k < tiles.length; k++) {
    let far = k;
    while (far + 1 < tiles.length && far - k < LOOK_AHEAD && !onRoad(tiles[far])) {
      const [x, y] = tiles[far + 1];
      if (!straightWay(fromX, fromY, x + 0.5, y + 0.5, false)) break;
      far++;
    }
    k = far;
    path.push([...tiles[k]]);
    fromX = tiles[k][0] + 0.5;
    fromY = tiles[k][1] + 0.5;
  }
  return path;
}

/** Schuif elk punt een stukje naar rechts, gezien vanuit de kant die hij op loopt. */
function onTheRight(v: Villager, path: Path, endX: number, endY: number): void {
  const aside = keepsRight(v.id);
  let fromX = v.x - 0.5,
    fromY = v.y - 0.5;
  for (let k = 0; k < path.length; k++) {
    const [x, y] = path[k],
      [toX, toY] = path[k + 1] ?? [endX - 0.5, endY - 0.5],
      dx = toX - fromX,
      dy = toY - fromY,
      length = Math.hypot(dx, dy) || 1;
    path[k] = [x - (dy / length) * aside, y + (dx / length) * aside];
    fromX = x;
    fromY = y;
  }
}
