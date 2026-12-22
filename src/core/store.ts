// Gedeelde toestand die door meerdere onderdelen wordt aangepast.
// (Een geïmporteerde variabele kun je niet overschrijven, daarom staan ze samen in één object.)
import type { CoachAct, Tile } from '../types';
import type { Profile } from '../types';
/** Alle gedeelde toestand op één plek (zie de uitleg hierboven). */
export interface Store {
  /** Hoeveel fouten er zijn opgevangen (zie core/errors.ts). */
  errors?: number;
  /** "Hit-stop": zoveel seconden loopt de tijd heel even bijna stil, na een grote klap (zie main.ts). */
  hitStop: number;
  mapVersion: number;
  placing: string | null;
  expandMode: boolean;
  demolishArm: number;
  cmdMode: 'amove' | 'patrol' | null;
  demoMode: boolean;
  /** Waar een aanval begint; tijdens de finale (`more`) ook de plekken van de andere groepen. */
  raidPing: { x: number; y: number; t: number; more?: Tile[] } | null;
  shake: number;
  TM: number;
  /** Bovenaanzicht (2D) aan? Anders het 3D-aanzicht. */
  V2: boolean;
  /** Draaiing van de 3D-camera rond het midden van het beeld (radialen), en waar hij naartoe draait. */
  yaw: number;
  tyaw: number | null;
  nodeSnap: Uint8Array | null;
  nodeAge: number;
  uiDirty: boolean;
  tab: string;
  curAge: number;
  notePos: [number, number] | null;
  rateSnap: { t: number; r: Record<string, number> } | null;
  rateT: number;
  missionOpen: boolean;
  coachTile: string | null;
  coachAct: CoachAct | null;
  modalLocked: boolean;
  profile: Profile | null;
  achievementTimer: number;
  /** Speel je samen via de server? Dan rekent de server het spel uit, en staat het nooit stil voor een venster. */
  online: boolean;
  /** Hoe ver we tussen de vorige en de volgende speltik zitten (0-1), voor vloeiend tekenen. */
  alpha: number;
  /** Waar de muis boven hangt. */
  hover: { kind: string; id: number } | null;
  /** Van welke voorziening het bereik over de kaart staat (knop 'Toon bereik'), of null (zie render/coverage.ts). */
  coverView: string | null;
  /** Beeldkwaliteit: resolutie-factor, maximum aantal pixels, gekozen stand en meetwaarden. */
  resScale?: number;
  pixelBudget?: number;
  quality?: string;
  perf?: Record<string, number>;
  /** Geen deeltjes (rook, vonken): uitgezet in de instellingen of bij lage kwaliteit (zie render/quality.ts). */
  noParticles?: boolean;
  /** Tijdstip (performance.now) van de lichtflits als de sterrenpoort gaat opladen of opengaat. */
  finaleFlash?: number;
}
export const store: Store = {
  mapVersion: 0, // telt op als er iets op de kaart verandert (voor de minikaart)
  placing: null,
  hitStop: 0,
  expandMode: false,
  demolishArm: 0,
  cmdMode: null,
  demoMode: false,
  raidPing: null,
  shake: 0,
  TM: 0,
  V2: false,
  yaw: Math.PI / 4, // het vaste schuine aanzicht van vroeger (zie core/view.ts)
  tyaw: null,
  nodeSnap: null,
  nodeAge: -1,
  uiDirty: true,
  tab: 'home',
  curAge: -1,
  notePos: null,
  rateSnap: null,
  rateT: 0,
  missionOpen: false, // de eisen voor het volgende tijdperk zijn dichtgeklapt (klik om te openen)
  coachTile: null,
  coachAct: null,
  modalLocked: false, // het open venster gaat niet dicht met Esc of een klik ernaast
  profile: null, // spelersprofiel met prestaties en scores (zie core/profile.ts); leeg = alleen vrije volken
  achievementTimer: 0, // tijd tot het spel weer kijkt of je een prestatie hebt gehaald
  online: false,
  alpha: 1,
  hover: null,
  coverView: null,
};
