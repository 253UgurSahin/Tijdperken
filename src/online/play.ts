// Het spel terwijl je samen speelt: de server rekent, deze browser laat het zien (zie net/replica.ts).
import { store } from '../core/store';
import { updateCarts } from '../game/carts';
import { out, type ShotLook } from '../game/signals';
import { G } from '../game/state';
import type { WorldStart } from '../net/mirror';
import {
  applyNews,
  applyOwn,
  flyShots,
  recountReplica,
  replicaReady,
  showShot,
  startReplica,
  tickReplica,
} from '../net/replica';
import { cam } from '../render/scene';
import { showSpeed } from '../ui/hud';
import { sendCommandsTo } from '../ui/send';
import { tickView } from '../ui/tickview';
import { clamp } from '../util/math';
import { Playback, type Frame } from './playback';
import { listen, say } from './session';

/** De wereld die net binnenkwam, tot het eerste bericht erbij is: samen vormen ze het begin. */
let arriving: { nr: number; world: WorldStart } | null = null;
let whenReady: () => void = () => {};
/** Wat er moet gebeuren zodra de wereld in beeld kan (het titelscherm weg). */
export const onWorldThere = (run: () => void): void => {
  whenReady = run;
};

const playback = new Playback(show);

listen('start', (nr, world) => {
  arriving = { nr, world };
  playback.restart();
});
listen('news', bytes => {
  if (arriving) {
    const again = store.online;
    startReplica(arriving.world, arriving.nr);
    arriving = null;
    store.online = true;
    sendCommandsTo(command => say({ m: 'do', c: command }));
    playback.add(bytes);
    replicaReady(!again);
    showSpeed();
    whenReady();
  } else if (store.online) playback.add(bytes);
});

/** Zet een bericht op zijn plek. `seconds`: hoeveel tijd er sinds het vorige bericht voorbijging. */
function show({ w, m, places }: Frame, shown: number, seconds: number): void {
  const speed = G.speed;
  applyNews(w, places, shown);
  applyOwn(m);
  if (G.speed !== speed) showSpeed();
  for (const [name, ...args] of m.x ?? []) {
    if (name === 'shot') showShot(...(args as [number, number, number, number, ShotLook]));
    else (out as unknown as Record<string, ((...a: unknown[]) => void) | undefined>)[name]?.(...args);
  }
  const passed = Math.min(1, seconds) * G.speed;
  if (!passed) return;
  flyShots(passed);
  updateCarts(passed);
}

// Zover (in tegels) zie en hoor je kleine dingen als je helemaal ingezoomd bent; uitgezoomd is dat verder
const NEAR = 20;
const reach = (): number => NEAR / clamp(cam.z, 0.4, 2);
const near = (x: number, y: number): boolean => Math.hypot(x - cam.x, y - cam.y) < reach();

/** Waar je kijkt, vertellen we de server af en toe: hij stuurt alleen geluiden en vonken van daar. */
const looking = { x: NaN, y: NaN, r: 0, wait: 0 };
function tellWhereILook(dt: number): void {
  looking.wait -= dt;
  const r = reach() * 1.3;
  if (looking.wait > 0) return;
  if (Math.hypot(looking.x - cam.x, looking.y - cam.y) < 2 && Math.abs(looking.r - r) < 3) return;
  Object.assign(looking, { x: cam.x, y: cam.y, r, wait: 0.4 });
  say({ m: 'look', x: Math.round(cam.x), y: Math.round(cam.y), r: Math.round(r) });
}

/** Elk beeldje van het samen spelen (in plaats van zelf rekenen, zie main.ts). */
export function playOnline(dt: number): void {
  playback.step(dt);
  store.alpha = playback.part;
  const passed = G.over ? 0 : dt * G.speed;
  if (passed) {
    tickReplica(passed, near);
    tickView(passed, false);
  }
  recountReplica(dt);
  tellWhereILook(dt);
}

/** Terug naar alleen spelen: bevelen gaan weer naar de regels in deze browser. */
export function stopOnline(): void {
  arriving = null;
  store.online = false;
  store.alpha = 1;
  sendCommandsTo(null);
  playback.restart();
}
/** Voor de controle (zie debug.ts). */
export const playbackState = (): Playback['state'] => playback.state;
