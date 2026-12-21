// Hangt het scherm en het geluid aan de seinen van de spelregels (zie game/signals.ts).
import { sfx, sfxPlace } from '../audio/sound';
import { sigs } from '../core/redraw';
import { SET } from '../core/settings';
import { store } from '../core/store';
import { screenRight } from '../core/view';
import { markTip, tipSeen } from '../core/tips';
import { CX, CY } from '../config';
import { noteFlow, noteSupply } from '../game/carts';
import { showEffect } from '../game/fx';
import { connectSignals } from '../game/signals';
import { G, bById } from '../game/state';
import { setZoom } from '../input/input';
import { clearSel } from '../input/selection';
import { centerOn } from '../render/camera';
import { bigMapOpen, setBigMap } from '../render/minimap';
import { cam } from '../render/scene';
import { $ } from '../util/dom';
import { clamp } from '../util/math';
import { onAgeChange, showNewAge } from './age';
import { showDealResult } from './diplomacy';
import { showFinaleBanner } from './finale';
import { flyToBar } from './flyres';
import { hallHit, screenEffect, setSpeed, showToast, toast } from './hud';
import { rate } from './resources';
import { endGame } from './results';

// Zover (in tegels) hoor je iets als je helemaal ingezoomd bent; uitgezoomd hoor je verder, maar zachter
const NEAR = 14;
/** Hoe hard en van welke kant je iets op (x, y) hoort, met de camera van nu. */
function hearing(x: number, y: number): { volume: number; pan: number } {
  const reach = NEAR / clamp(cam.z, 0.4, 2),
    away = Math.hypot(x - cam.x, y - cam.y) / reach,
    loud = clamp(0.45 + cam.z * 0.4, 0.5, 1);
  return {
    volume: loud * clamp(1.5 - away, 0, 1),
    pan: clamp((screenRight(x - cam.x, y - cam.y) / reach) * 0.6, -0.8, 0.8),
  };
}

/** Wat er van het vorige spel in beeld kan blijven hangen (plaatsmodus, bevelen, pings, tempo's): allemaal weg. */
function forgetLastGame(): void {
  Object.assign(store, {
    placing: null,
    expandMode: false,
    cmdMode: null,
    demoMode: false,
    demolishArm: 0,
    raidPing: null,
    notePos: null,
    rateSnap: null,
    rateT: 0,
  });
  for (const k in rate) delete rate[k]; // oude tempo's zouden grondstoffen ten onrechte rood kleuren
  for (const k in sigs) sigs[k] = null;
  if (bigMapOpen()) setBigMap(false);
  $('#resPop').hidden = true;
}

/** Een nieuwe of geladen wereld staat klaar: laat hem zien. */
function showWorld(fresh: boolean): void {
  clearSel();
  forgetLastGame();
  if (fresh) {
    centerOn(CX, CY, true);
    setZoom(1);
  }
  // Je allereerste spel: dan is de eerste aanval een oefening (opslag van vroeger weet dit nog niet)
  const games = store.profile?.games ?? 0;
  if (fresh) G.practice = games === 0;
  else G.practice ??= games <= 1;
  onAgeChange();
  setSpeed(1);
}

connectSignals({
  toast: showToast,
  tip(key, text, kind) {
    if (tipSeen(key)) return;
    markTip(key);
    toast(text, kind);
  },
  sound: sfx,
  soundAt(name, x, y, gap) {
    const { volume, pan } = hearing(x, y);
    sfxPlace(name, gap, volume, pan);
  },
  effect: showEffect,
  screenEffect,
  hallHit,
  flyToBar,
  shake(strength) {
    if (SET.shake) store.shake = Math.max(store.shake, strength);
  },
  hitStop: seconds => (store.hitStop = seconds),
  raidPing: (x, y, more) => (store.raidPing = { x, y, t: 8, more }),
  finaleBanner: showFinaleBanner,
  finaleFlash: () => (store.finaleFlash = performance.now()),
  newAge: showNewAge,
  gameOver: endGame,
  dealResult: showDealResult,
  worldReady: showWorld,
  flow(id, input, output) {
    const b = bById.get(id);
    if (b) noteFlow(b, input, output);
  },
  supply(id, cost) {
    const b = bById.get(id);
    if (b) noteSupply(b, cost);
  },
});
