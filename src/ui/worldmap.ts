// Het kaartje van een wereld die nog moet beginnen, zoals je het ziet bij het kiezen van een zaadcode.
import { NORMAL_SIZE } from '../data/maps';
import { BIOME, generateWorld, type GeneratedWorld } from '../world/generate';

/** Welke wereld: zelfde zaad, kaartsoort en grootte = dezelfde wereld. */
export interface WorldChoice {
  seed: number;
  map: string;
  size: number;
}
/** Een dorp op het kaartje: `big` is een speler, anders een rivaal. */
export interface Spot {
  x: number;
  y: number;
  colour: string;
  big: boolean;
}

// Kleuren per landschap, zoals de grond in het spel (iets feller, want het kaartje is klein)
const COLORS: Record<number, number[]> = {
  [BIOME.BEACH]: [196, 176, 124],
  [BIOME.GRASS]: [104, 136, 64],
  [BIOME.FOREST]: [60, 92, 46],
  [BIOME.HILLS]: [128, 122, 80],
  [BIOME.MOUNTAIN]: [146, 140, 132],
  [BIOME.DESERT]: [214, 186, 128],
  [BIOME.SALT]: [222, 222, 212],
};
const INK = '#2b2520';

/** Plaatje van een wereld van n bij n tegels: kleur per landschap, met schaduw zodat je de bergen ziet. */
function worldImage(world: GeneratedWorld, n: number): ImageData {
  const img = new ImageData(n, n);
  const { biome, elev, levels } = world;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      let c: number[];
      if (biome[i] === BIOME.WATER) {
        const deep = Math.min(1, Math.max(0, (levels.sea - elev[i]) / (levels.sea - levels.deep)));
        c = [70 - deep * 26, 112 - deep * 34, 128 - deep * 24];
      } else {
        // Licht van linksboven: een helling naar het licht toe is lichter
        const up = elev[Math.max(0, y - 1) * n + Math.max(0, x - 1)];
        const shade = 1 + Math.max(-0.25, Math.min(0.25, (elev[i] - up) * 9));
        c = COLORS[biome[i]].map(v => v * shade);
      }
      img.data.set([c[0], c[1], c[2], 255], i * 4);
    }
  return img;
}

/** Een paar werelden onthouden, zodat heen en weer klikken tussen kaartsoorten meteen werkt. */
const made = new Map<string, { img: ImageData; ter: Uint8Array }>();
const MOST_MADE = 8;
const keyOf = ({ seed, map, size }: WorldChoice) => `${seed}:${map}:${size}`;
let timer = 0;

/**
 * Teken het kaartje. Een nieuwe wereld maken duurt even: dan gebeurt het na een korte pauze (wie een code typt,
 * wil niet bij elke letter wachten). `spots` geeft de dorpen op deze kaart. `now` geeft de keuze op dat moment,
 * of null als het kaartje niet meer in beeld is.
 */
export function paintWorldMap(
  canvas: HTMLCanvasElement,
  choice: WorldChoice,
  spots: (ter: Uint8Array) => Spot[],
  now: () => WorldChoice | null,
): void {
  const world = made.get(keyOf(choice));
  // Terwijl de wereld gemaakt wordt, vervaagt het oude kaartje even (zie .ngmap in newgame.css)
  canvas.parentElement!.classList.toggle('busy', !world);
  clearTimeout(timer);
  if (world) {
    draw(canvas, choice.size, world.img, spots(world.ter));
    return;
  }
  timer = window.setTimeout(() => {
    const wanted = now();
    if (!wanted) return;
    const key = keyOf(wanted);
    if (!made.has(key)) {
      const fresh = generateWorld(wanted.seed, wanted.size, wanted.size, wanted.map);
      made.set(key, { img: worldImage(fresh, wanted.size), ter: fresh.ter });
      if (made.size > MOST_MADE) made.delete(made.keys().next().value!);
    }
    if (canvas.isConnected) paintWorldMap(canvas, wanted, spots, now);
  }, 280);
}

function draw(canvas: HTMLCanvasElement, size: number, img: ImageData, spots: Spot[]): void {
  if (canvas.width !== size) canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.putImageData(img, 0, 0);
  // Dorpen even groot op het scherm, hoe groot de kaart ook is
  const k = size / NORMAL_SIZE;
  ctx.lineWidth = 5 * k;
  ctx.strokeStyle = INK;
  for (const { x, y, colour, big } of spots) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, (big ? 9 : 6) * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}
