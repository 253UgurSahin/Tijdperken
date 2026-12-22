// Seinen: zo vertellen de spelregels wat een speler hoort te zien of te horen.
// De regels kennen zelf geen scherm en geen geluid. Daardoor draaien ze in je browser én op een server.
import type { Cost, Projectile, Tile } from '../types';
import { store } from '../core/store';
import { G } from './state';

/** Een effect over het hele scherm (zie styles/juice.css). */
export type ScreenEffect = 'age' | 'win' | 'hurt';
/** Een klein effect op een plek in de wereld (zie game/fx.ts). */
export type WorldEffect = 'chips' | 'float' | 'burst' | 'ring' | 'beam' | 'boom';

/**
 * Alles wat de regels kunnen melden. In de browser hangt hier het echte scherm aan (zie ui/connect.ts). Op de
 * server gaat elk sein als een klein berichtje naar de speler: daarom zijn het alleen getallen en teksten.
 */
export interface Signals {
  // ---- alleen voor de speler van wie de regels nu bezig zijn ----
  /** Een melding bovenin beeld. (In het logboek staat hij dan al, zie note hieronder.) */
  toast(text: string, kind: string): void;
  /** Uitleg die je maar één keer ziet. */
  tip(key: string, text: string, kind: string): void;
  sound(name: string, gap: number): void;
  screenEffect(kind: ScreenEffect): void;
  /** Je stamhuis wordt geraakt. */
  hallHit(): void;
  /** Een grondstof vliegt naar de teller bovenin. */
  flyToBar(x: number, y: number, res: string): void;
  /** Het beeld schudt even (0 tot 1). */
  shake(strength: number): void;
  /** Een grote klap: de tijd staat heel even bijna stil. */
  hitStop(seconds: number): void;
  /** Hier begint een aanval (`more`: ook hier). */
  raidPing(x: number, y: number, more: Tile[]): void;
  finaleBanner(lines: string[]): void;
  finaleFlash(): void;
  /** Je bent in een nieuw tijdperk. `justWon`: en daarmee win je meteen. */
  newAge(age: number, justWon: boolean): void;
  /** Gewonnen of verloren. `delay`: zoveel milliseconden wachten met het eindscherm. */
  gameOver(won: boolean, delay: number): void;
  /** Hoe je voorstel aan een rivaal afliep (voor het venster Diplomatie). */
  dealResult(rival: number, ok: boolean, text: string): void;
  /** De wereld staat klaar: net gemaakt (`fresh`) of geladen. */
  worldReady(fresh: boolean): void;
  /** Goederen die een gebouw verbruikte en maakte, en bouwstof voor een bouwplaats: voor de karren op de weg. */
  flow(building: number, input: Cost, output: Cost): void;
  supply(building: number, cost: Cost): void;

  // ---- voor iedereen die op die plek kijkt ----
  soundAt(name: string, x: number, y: number, gap: number): void;
  /**
   * Er wordt geschoten, vanaf (x, y). `from` en `at`: de nummers van de schutter en het doel. Alleen nodig als je
   * samen speelt: dan ziet je browser zo de pijl of kogel vliegen. (Alleen spelen? Dan vliegt hij al in G.proj.)
   */
  shot(from: number, at: number, x: number, y: number, look: ShotLook): void;
  /** `extra`: de kleur, en bij een zwevende tekst ook de tekst; `x2, y2`: het einde van een straal. */
  effect(kind: WorldEffect, x: number, y: number, colour: string, extra?: EffectExtra): void;
}

/** Wat een effect soms nog meer nodig heeft. */
export interface EffectExtra {
  text?: string;
  x2?: number;
  y2?: number;
  /** Hoe groot een ontploffing is (in tegels) en hoe lang hij duurt (in seconden). */
  r?: number;
  life?: number;
}

/** Hoe een schot eruitziet (zie Projectile in types.ts). */
export type ShotLook = Pick<Projectile, 'spd' | 'splash' | 'col' | 'foe' | 'big' | 'h0'>;

const nothing = () => {};
/** Zonder scherm (in een test, of voordat alles klaarstaat): elk sein verdwijnt gewoon. */
const SILENT: Signals = {
  toast: nothing,
  tip: nothing,
  sound: nothing,
  screenEffect: nothing,
  hallHit: nothing,
  flyToBar: nothing,
  shake: nothing,
  hitStop: nothing,
  raidPing: nothing,
  finaleBanner: nothing,
  finaleFlash: nothing,
  newAge: nothing,
  gameOver: nothing,
  dealResult: nothing,
  worldReady: nothing,
  flow: nothing,
  supply: nothing,
  soundAt: nothing,
  shot: nothing,
  effect: nothing,
};
/** De namen van alle seinen (de browser controleert hiermee wat er van de server komt). */
export const SIGNAL_NAMES = Object.keys(SILENT) as (keyof Signals)[];

/** Waar de seinen nu heen gaan. */
export let out: Signals = SILENT;
/** Hang een scherm (of de server) aan de seinen. Wat ontbreekt, blijft stil. */
export function connectSignals(receiver: Partial<Signals>): void {
  out = { ...SILENT, ...receiver };
}

// Zoveel regels bewaart het logboek
const LOG_SIZE = 40;

/** Een regel in het logboek. Staat store.notePos klaar, dan kun je op de regel klikken om daarheen te gaan. */
export function note(text: string, kind = ''): void {
  if (!G) return;
  const at = store.notePos;
  store.notePos = null;
  G.log.unshift({ d: G.day, t: text, k: kind, x: at?.[0], y: at?.[1], id: G.nid++ });
  G.log.length = Math.min(G.log.length, LOG_SIZE);
  store.uiDirty = true;
}
/** Een melding bovenin beeld, en in het logboek. kind: '' (gewoon), 'good', 'bad' of 'age'. */
export function toast(text: string, kind = ''): void {
  note(text, kind);
  out.toast(text, kind);
}
/** Een geluid voor deze speler, hooguit één keer per `gap` seconden. */
export function sfx(name: string, gap = 0.05): void {
  out.sound(name, gap);
}
/** Een geluid op een plek in de wereld: je hoort het als je daar kijkt. */
export function sfxAt(name: string, x: number, y: number, gap = 0.05): void {
  out.soundAt(name, x, y, gap);
}
