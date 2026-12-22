// Opslaan en laden in de browser: drie eigen plekken en één automatische (zie data/saveslots.ts).
import type { GameState } from '../types';
import { SET } from '../core/settings';
import { store } from '../core/store';
import { W } from '../config';
import {
  AUTO_SLOT,
  MANUAL_SLOTS,
  OLD_SAVE_KEY,
  SLOTS,
  SLOT_INDEX_KEY,
  cleanSlotIndex,
  cleanSlotMeta,
  latestSlot,
  metaFromSave,
  sameGame,
  saveErrorText,
  slotKey,
} from '../data/saveslots';
import type { SlotIndex, SlotMeta } from '../data/saveslots';
import { loadGame, serialize } from '../game/save';
import { currentChallenge } from '../game/scenario';
import { G, placeName } from '../game/state';
import { setZoom } from '../input/input';
import { clampCam } from '../render/camera';
import { cam } from '../render/scene';
import { $ } from '../util/dom';
import { toast } from './hud';

/** Het lopende spel als tekst, met de plek van de camera erbij. */
export const gameText = (): string => serialize({ x: cam.x, y: cam.y, z: cam.z });

/** Een spel laden uit tekst, en de camera terugzetten. Geeft false als het geen goede opslag is. */
export function loadText(text: string): boolean {
  const loaded = loadGame(text);
  if (!loaded) return false;
  if (loaded.view) {
    cam.x = loaded.view.x;
    cam.y = loaded.view.y;
    setZoom(loaded.view.z || 1);
    clampCam();
  }
  liveGame = G;
  return true;
}

// Het spel dat nu draait en echt gespeeld wordt (geladen of opgeslagen). Een nieuwe wereld is een ander object,
// zo weet "Verder spelen" of het dit spel kan voortzetten of de nieuwste opslag moet laden.
let liveGame: GameState | null = null;
/** Draait er een spel dat je kunt voortzetten (geladen of opgeslagen, en niet verloren)? */
export const isLiveGame = (): boolean => !!G && !store.online && liveGame === G && !G.over;

// Browsers noemen een volle opslag elk anders
const isQuotaError = (e: unknown): boolean =>
  e instanceof DOMException &&
  (e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014);

/**
 * De lijst met kaartjes. Staat er op een plek wel een opslag maar geen kaartje (bijv. omdat de lijst niet
 * bewaard kon worden), dan maken we het kaartje uit de opslag zelf: zo is geen enkele opslag onzichtbaar.
 */
function readIndex(): SlotIndex {
  let index: SlotIndex;
  try {
    index = cleanSlotIndex(JSON.parse(localStorage.getItem(SLOT_INDEX_KEY) || '{}'));
  } catch (e) {
    index = cleanSlotIndex({});
  }
  for (const id of SLOTS) {
    if (index[id]) continue;
    try {
      const text = localStorage.getItem(slotKey(id));
      if (text) index[id] = metaFromSave(JSON.parse(text));
    } catch (e) {
      // Niet te lezen: de plek lijkt leeg, maar de opslag zelf blijft staan
    }
  }
  return index;
}
function writeIndex(index: SlotIndex): void {
  localStorage.setItem(SLOT_INDEX_KEY, JSON.stringify(index));
}

/**
 * De ene opslag van vóór de plekken verhuist naar de automatische plek, of (staat daar al iets) naar
 * de eerste lege eigen plek. Pas als dat gelukt is, gaat de oude weg. Is er geen plek vrij, dan blijft
 * hij gewoon staan. Zo raak je nooit een spel kwijt.
 */
function moveOldSave(): void {
  try {
    const old = localStorage.getItem(OLD_SAVE_KEY);
    if (!old) return;
    const index = readIndex();
    // Staat precies deze opslag al op een plek? Dan hoeft hij er niet nog een keer bij.
    const alreadyMoved = SLOTS.some(id => index[id] && localStorage.getItem(slotKey(id)) === old);
    if (!alreadyMoved) {
      const free = SLOTS.find(id => !index[id]);
      if (!free) return;
      localStorage.setItem(slotKey(free), old);
      index[free] = metaFromSave(JSON.parse(old));
      writeIndex(index);
    }
    localStorage.removeItem(OLD_SAVE_KEY);
  } catch (e) {
    // Opslag vol of de oude opslag is kapot: dan blijft hij gewoon staan
  }
}
moveOldSave();

/** Alle plekken met hun kaartje (plaats, volk, tijdperk, dag, tijd), of null als een plek leeg is. */
export const listSlots = (): SlotIndex => readIndex();

/** Het kaartje van het spel dat nu draait, zoals het na opslaan op een plek staat. */
export function currentMeta(at = Date.now()): SlotMeta {
  const challenge = currentChallenge();
  // Er is altijd een kaartje: we geven een object mee
  return cleanSlotMeta({
    place: placeName(),
    challenge: challenge ? challenge.n : '',
    people: G.people,
    age: G.age,
    day: G.day,
    at,
    won: G.won,
    seed: G.seed,
    map: G.opts.map,
    size: W,
  })!;
}

/**
 * Raak je het spel dat nu draait kwijt als er iets anders op de automatische plek komt (laden, nieuwe wereld,
 * uitdaging)? Ja, als het niet ook op een eigen plek (1, 2 of 3) staat. Een verloren spel telt niet.
 */
export function liveGameAtRisk(): boolean {
  if (!isLiveGame()) return false;
  const index = readIndex(),
    now = currentMeta();
  return !MANUAL_SLOTS.some(id => sameGame(index[id], now));
}

/**
 * Het spel dat nu draait veiligstellen voordat er iets anders op de automatische plek komt (nieuwe wereld,
 * snel spel, nog een keer): het gaat naar een vrije eigen plek. Geeft die plek, of '' als er niets te
 * bewaren valt of als alle eigen plekken vol zijn (dan moet de speler zelf kiezen).
 */
export function parkLiveGame(): string {
  if (!liveGameAtRisk()) return '';
  const free = MANUAL_SLOTS.find(id => !readIndex()[id]);
  if (!free) return '';
  return saveToSlot(free) === '' ? free : '';
}

/** Het spel op een plek bewaren. Geeft '' als het lukte, anders 'quota' (de opslag is vol) of 'blocked'. */
export function saveToSlot(id: string): string {
  liveGame = G;
  if (id !== AUTO_SLOT) {
    // Zelf opslaan: dit tabblad neemt het spel weer over
    otherTab = false;
    claimTab();
  }
  try {
    const index = readIndex(),
      key = slotKey(id),
      before = localStorage.getItem(key);
    localStorage.setItem(key, gameText());
    index[id] = currentMeta();
    try {
      writeIndex(index);
    } catch (e) {
      // De lijst past er niet meer bij: dan ook de opslag zelf terugdraaien, anders klopt het kaartje niet
      if (before) localStorage.setItem(key, before);
      else localStorage.removeItem(key);
      throw e;
    }
    return '';
  } catch (e) {
    return isQuotaError(e) ? 'quota' : 'blocked';
  }
}

/**
 * Het spel van een plek laden. Lukt het niet (leeg of kapot), dan blijft het huidige spel staan: gaat het
 * halverwege mis, dan zetten we het spel van daarvoor terug. Een kapotte opslag krijgt een eigen sleutel
 * (`-kapot`), zodat het automatisch opslaan er niet overheen schrijft en er niets verloren gaat.
 */
export function loadSlot(id: string): boolean {
  let text: string | null = null;
  try {
    text = localStorage.getItem(slotKey(id));
  } catch (e) {
    return false;
  }
  if (!text) return false;
  const backup = G ? gameText() : null;
  try {
    if (loadText(text)) return true;
  } catch (e) {
    console.error('Laden mislukt', e);
    if (backup)
      try {
        loadText(backup);
      } catch (e2) {
        console.error('Terugzetten mislukt', e2);
      }
  }
  keepBroken(id, text);
  return false;
}
// Een opslag die niet te laden is, bewaren we apart en halen we van de plek af
function keepBroken(id: string, text: string): void {
  try {
    localStorage.setItem(slotKey(id) + '-kapot', text);
    localStorage.removeItem(slotKey(id));
    const index = readIndex();
    index[id] = null;
    writeIndex(index);
  } catch (e) {
    // Opslag vol of geblokkeerd: dan blijft hij staan
  }
}

/** Een plek leegmaken. */
export function deleteSlot(id: string): void {
  try {
    localStorage.removeItem(slotKey(id));
    const index = readIndex();
    index[id] = null;
    writeIndex(index);
  } catch (e) {
    // Opslag niet bereikbaar: dan blijft alles zoals het was
  }
}

// Twee tabbladen met hetzelfde spel zouden elkaars opslag overschrijven. Elk tabblad heeft daarom een eigen
// nummer; wie het laatst opslaat, is de baas. Ziet een tabblad dat een ander tabblad opslaat, dan stopt het
// zelf met automatisch opslaan (zelf opslaan op een plek kan nog wel).
const OWNER_KEY = 'tijdperken-tab';
const tabId = Math.random().toString(36).slice(2);
let otherTab = false;
addEventListener('storage', e => {
  if (e.key !== OWNER_KEY || !e.newValue || e.newValue === tabId || otherTab) return;
  otherTab = true;
  toast('Dit spel is ook in een ander tabblad open. Hier wordt niet meer automatisch opgeslagen.', 'bad');
});
function claimTab(): void {
  try {
    localStorage.setItem(OWNER_KEY, tabId);
  } catch (e) {
    // (geen opslag: dan is er ook niets te overschrijven)
  }
}

// Een volle opslag melden we één keer, niet elke minuut opnieuw (tot opslaan weer lukt)
let autoSaveWarned = false;
/**
 * Automatisch opslaan: elke minuut, als je het tabblad verlaat, en voor je naar het hoofdmenu gaat.
 * (Samen spelen bewaart de server; je eigen spel op de automatische plek blijft dan gewoon staan.)
 */
export function save(): boolean {
  if (otherTab || store.online) return false;
  claimTab();
  const error = saveToSlot(AUTO_SLOT);
  const line = $('#saved').lastChild!; // de tekst achter het bolletje (zie index.html)
  if (!error) {
    line.textContent = `Automatisch opgeslagen op dag ${G.day}`;
    autoSaveWarned = false;
    return true;
  }
  line.textContent =
    error === 'quota' ? 'Opslaan mislukt: de opslag is vol' : 'Opslaan lukt niet in deze browser';
  if (!autoSaveWarned) toast(saveErrorText(error), 'bad');
  autoSaveWarned = true;
  return false;
}
/** De nieuwste opslag laden (bij het opstarten). Is die kapot, dan de volgende; zo raak je nooit alles kwijt. */
export function load(): boolean {
  for (let tries = 0; tries < SLOTS.length; tries++) {
    const id = latestSlot(readIndex());
    if (!id) return false;
    if (loadSlot(id)) return true;
    // (loadSlot heeft de kapotte plek apart gezet, dus de volgende ronde kiest een andere)
  }
  return false;
}
/**
 * Dit spel is voorbij: de automatische opslag weg, zodat "Verder spelen" er niet naar teruggaat.
 * Alleen als daar echt dit spel staat: een ander spel op die plek blijft bewaard.
 */
export function wipe(): void {
  if (store.online) return; // (dit spel staat op de server; je eigen spel hier blijft bewaard)
  if (sameGame(readIndex()[AUTO_SLOT], currentMeta())) deleteSlot(AUTO_SLOT);
}
// Je verlaat het tabblad: bewaren (alleen tijdens het spelen, niet op het titelscherm)
const saveOnLeave = () => {
  if (document.hidden && G && !G.over && SET.autosave && $('#title').hidden) save();
};
addEventListener('visibilitychange', saveOnLeave);
// (op iOS komt bij het sluiten van een tabblad soms alleen pagehide)
addEventListener('pagehide', () => {
  if (G && !G.over && SET.autosave && $('#title').hidden) save();
});
