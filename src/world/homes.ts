// Samen spelen: waar de dorpen van de spelers liggen, en die van de rivalen ertussen. Puur (alleen de kaart).
// De spelers wonen in een kring rond het midden, met teamgenoten naast elkaar. Daarna krijgt elk dorp dezelfde
// kansen: vlak, droog land bij het stamhuis en elke grondstof op een redelijke afstand.
import type { GeneratedWorld } from './generate';
import { BIOME, TER, connectRegions, ensureReachable, reachableFrom, isPassable } from './generate';
import { MAX_RIVALS } from '../data/rivals';
import { NI, NODES } from '../data/nodes';
import { mulberry32 } from '../util/random';
import { candidates, type RivalSite, type SiteOption, type SiteSearch } from './rivalsites';

/** Een startplek: het midden van het stamhuis en de vier gebieden eromheen. */
export interface Home {
  x: number;
  y: number;
  chunks: number[];
}

// Zo ver van het midden wonen de spelers, als deel van de kaart
const RING = 0.3;
// Hoe streng we zoeken: eerst veel ruimte en veel land, en lukt dat niet, dan steeds wat minder
const HOME_TRIES = [
  { minDist: 40, land: 0.6, spacing: 0.75 },
  { minDist: 30, land: 0.45, spacing: 0.6 },
  { minDist: 24, land: 0.3, spacing: 0.45 },
  { minDist: 0, land: 0.15, spacing: 0.3 },
];
// Twee dorpen liggen nooit dichter bij elkaar dan dit (in tegels): elk heeft een blok van 32 bij 32
const NEAREST_NEIGHBOUR = 48;
// Zo ver blijven rivalen van elk dorp en van elkaar
const RIVAL_TRIES = [
  { minDist: 0, land: 0.45, gap: 66 },
  { minDist: 0, land: 0.3, gap: 56 },
  { minDist: 0, land: 0.25, gap: 46 },
];

const away = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** Alles wat het zoeken naar plekken nodig heeft, vanaf het midden van de kaart. */
function searchFrom(ter: Uint8Array, W: number, H: number, R: () => number): SiteSearch {
  const cx = W / 2,
    cy = H / 2,
    reach = reachableFrom(ter, W, H, cy * W + cx);
  return {
    ok: (x, y) => x >= 0 && y >= 0 && x < W && y < H && reach[y * W + x] && isPassable(ter[y * W + x]),
    ter,
    W,
    CN: W / 16,
    cx,
    cy,
    R,
  };
}

/** Kies voor elke speler een startplek. `teams` is per speler zijn teamnummer. */
export function pickHomes(ter: Uint8Array, W: number, H: number, seed: number, teams: number[]): Home[] {
  const R = mulberry32((seed >>> 0) + 8128),
    search = searchFrom(ter, W, H, R),
    count = teams.length,
    ring = W * RING,
    startAngle = R() * Math.PI * 2,
    ideal = 2 * ring * Math.sin(Math.PI / Math.max(2, count));
  // Teamgenoten na elkaar in de kring
  const order = teams.map((_, nr) => nr).sort((a, b) => teams[a] - teams[b] || a - b);
  const options = HOME_TRIES.map(rule => candidates(rule, search));
  const homes: Home[] = [];
  order.forEach((nr, place) => {
    const angle = startAngle + (place * Math.PI * 2) / count,
      want = { x: search.cx + Math.cos(angle) * ring, y: search.cy + Math.sin(angle) * ring },
      taken = homes.filter(Boolean);
    for (let k = 0; k < HOME_TRIES.length && !homes[nr]; k++) {
      const gap = Math.max(NEAREST_NEIGHBOUR, ideal * HOME_TRIES[k].spacing),
        fits = options[k].filter(o => taken.every(h => away(h, { x: o.x + 1, y: o.y + 1 }) >= gap)),
        best = lowest(fits, o => away(o, want) / 20 + o.jitter);
      if (best) homes[nr] = { x: best.x + 1, y: best.y + 1, chunks: best.chunks };
    }
    // Nergens plek (een kaart met bijna alleen water)? Dan maken we straks zelf land op de goede plek
    if (!homes[nr]) homes[nr] = homeAt(want.x, want.y, W);
  });
  return homes;
}

/** De startplek op de hoek van vier gebieden die het dichtst bij (x, y) ligt. */
function homeAt(x: number, y: number, W: number): Home {
  const CN = W / 16,
    bx = Math.min(CN - 2, Math.max(2, Math.round(x / 16))),
    by = Math.min(CN - 2, Math.max(2, Math.round(y / 16)));
  return {
    x: bx * 16,
    y: by * 16,
    chunks: [(by - 1) * CN + bx - 1, (by - 1) * CN + bx, by * CN + bx - 1, by * CN + bx],
  };
}

function lowest<T>(list: T[], score: (item: T) => number): T | null {
  let best: T | null = null,
    bestScore = Infinity;
  for (const item of list) {
    const s = score(item);
    if (s < bestScore) {
      bestScore = s;
      best = item;
    }
  }
  return best;
}

/** Maak elk dorp klaar: droog land rond het stamhuis, en elke grondstof op een redelijke afstand. */
export function prepareHomes(
  world: Pick<GeneratedWorld, 'ter' | 'biome' | 'node' | 'amt'>,
  W: number,
  H: number,
  homes: Home[],
  seed: number,
): void {
  const { ter, biome, node, amt } = world,
    R = mulberry32((seed >>> 0) + 1234);
  const around = (home: Home, change: (i: number) => void) => {
    for (let y = home.y - 3; y <= home.y + 3; y++)
      for (let x = home.x - 3; x <= home.x + 3; x++) change(y * W + x);
  };
  for (const home of homes)
    around(home, i => {
      node[i] = 0;
      ter[i] = TER.LAND;
      biome[i] = BIOME.GRASS;
    });
  // Een doorgang naar elk dorp, ook als er zelf land gemaakt is
  connectRegions(ter, biome, node, W, H, (H / 2) * W + W / 2);
  const place = (x: number, y: number, r: number, k: string) => {
    for (let ty = Math.floor(y - r); ty <= y + r; ty++)
      for (let tx = Math.floor(x - r); tx <= x + r; tx++) {
        if (tx < 0 || ty < 0 || tx >= W || ty >= H || Math.hypot(tx - x, ty - y) > r || R() > 0.72) continue;
        if (isPassable(ter[ty * W + tx])) node[ty * W + tx] = NI[k];
      }
  };
  for (const home of homes) ensureReachable({ ter, node, W, H, start: { x: home.x, y: home.y }, R, place });
  for (const home of homes) around(home, i => (node[i] = 0));
  // Wat er net bij kwam, heeft nog geen hoeveelheid
  for (let i = 0; i < node.length; i++) {
    if (!node[i]) amt[i] = 0;
    else if (!isPassable(ter[i])) node[i] = amt[i] = 0;
    else if (!amt[i]) {
      const [least, most] = NODES[node[i]].amt;
      amt[i] = Math.round(least + R() * (most - least));
    }
  }
}

/** Kies plekken voor rivalen tussen de spelers in: zo ver mogelijk van elk dorp en van elkaar. */
export function pickRivalsBetween(
  ter: Uint8Array,
  W: number,
  H: number,
  seed: number,
  homes: { x: number; y: number }[],
): RivalSite[] {
  const search = searchFrom(ter, W, H, mulberry32((seed >>> 0) + 5150)),
    sites: RivalSite[] = [];
  for (const rule of RIVAL_TRIES) {
    const options = candidates(rule, search);
    while (sites.length < MAX_RIVALS) {
      const space = (o: SiteOption) => Math.min(...[...homes, ...sites].map(p => away(p, o))),
        fits = options.filter(
          o => space(o) >= rule.gap && !sites.some(s => s.chunks.some(c => o.chunks.includes(c))),
        ),
        best = lowest(fits, o => o.jitter * 20 - space(o));
      if (!best) break;
      sites.push({ x: best.x, y: best.y, chunks: best.chunks });
    }
  }
  return sites;
}
