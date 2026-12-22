// Laat de berichten van de server vloeiend zien.
//
// Berichten komen niet precies op tijd binnen: het ene doet er langer over dan het andere. Daarom lopen we expres een
// klein stukje achter (meestal iets meer dan een tiende seconde). Zo ligt het volgende bericht altijd al klaar, en
// loopt iedereen soepel van de ene plek naar de volgende.
import { unpackFrame, type Place } from '../net/frame';
import type { News, OwnNews } from '../net/mirror';
import { clamp } from '../util/math';

/** Wat er in één bericht van de server staat: voor iedereen (w), en alleen voor jou (m, met seinen in x). */
export interface Frame {
  w: News;
  m: OwnNews & { x?: [string, ...unknown[]][] };
  places: Place[];
  /** Wanneer de server dit bericht maakte (ms, op zijn klok). */
  at: number;
}

// Zo ver lopen we minstens en hooguit achter (ms)
const LEAST_BEHIND = 115,
  MOST_BEHIND = 500;
// Zoveel berichten kijken we terug om te zien hoe onregelmatig ze binnenkomen
const REMEMBER = 80;
// Lopen we zoveel achter of voor (ms), dan springen we in één keer naar de goede tijd
const JUMP = 600;
// Liggen er zoveel berichten klaar (het tabblad was verborgen), dan verwerken we ze alvast
const TOO_MANY = 40;

export class Playback {
  private queue: Frame[] = [];
  /** De tijd van de server die nu in beeld is, en het stukje tijd waar we nu doorheen lopen. */
  private clock = NaN;
  private from = 0;
  private to = 0;
  /** Hoeveel de klok hier voorloopt op die van de server, per bericht: het kleinste verschil is de snelste reis. */
  private gaps: number[] = [];
  private behind = LEAST_BEHIND;

  /** `apply` zet een bericht op zijn plek; `shown` is hoe ver het beeld was tussen de vorige twee (0 tot 1). */
  constructor(private apply: (frame: Frame, shown: number, seconds: number) => void) {}

  /** Een nieuw begin: vergeet alles van hiervoor. */
  restart(): void {
    this.queue = [];
    this.gaps = [];
    this.clock = NaN;
    this.behind = LEAST_BEHIND;
  }

  add(bytes: ArrayBuffer): void {
    const { text, places } = unpackFrame(bytes),
      { w, m } = JSON.parse(text) as Pick<Frame, 'w' | 'm'>,
      frame: Frame = { w, m, places, at: w.a ?? 0 };
    this.measure(performance.now() - frame.at);
    if (Number.isNaN(this.clock)) {
      // Het allereerste bericht: meteen laten zien
      this.clock = this.from = this.to = frame.at;
      this.apply(frame, 1, 0);
      return;
    }
    this.queue.push(frame);
    while (this.queue.length > TOO_MANY) this.next();
  }

  private measure(gap: number): void {
    this.gaps.push(gap);
    if (this.gaps.length > REMEMBER) this.gaps.shift();
    // Hoeveel later dan de snelste komen berichten binnen? De traagste paar tellen niet mee.
    const sorted = [...this.gaps].sort((a, b) => a - b),
      late = sorted[Math.floor(sorted.length * 0.95)] - sorted[0],
      want = clamp(LEAST_BEHIND + late, LEAST_BEHIND, MOST_BEHIND);
    // Meteen wat meer achterlopen als het nodig is; pas langzaam weer minder
    this.behind = Math.max(want, this.behind - 0.5);
  }

  private next(): void {
    const frame = this.queue.shift()!;
    this.apply(frame, this.part, (frame.at - this.to) / 1000);
    this.from = this.to;
    this.to = frame.at;
  }

  /** Hoe ver zijn we tussen de twee berichten van nu (0 tot 1)? */
  get part(): number {
    return this.to > this.from ? clamp((this.clock - this.from) / (this.to - this.from), 0, 1) : 1;
  }

  /** Een beeldje verder (dt in seconden). */
  step(dt: number): void {
    if (Number.isNaN(this.clock)) return;
    const goal = performance.now() - Math.min(...this.gaps) - this.behind,
      off = goal - this.clock;
    // Een beetje voor of achter? Dan loopt de klok heel iets langzamer of sneller: dat zie je niet.
    if (Math.abs(off) > JUMP) this.clock = goal;
    else this.clock += dt * 1000 * clamp(1 + off / 1000, 0.9, 1.1);
    while (this.queue.length && this.clock >= this.to) this.next();
    // Is het volgende bericht er nog niet, dan wachten we op het laatste
    if (this.clock > this.to) this.clock = this.to;
  }

  /** Voor de controle: hoeveel we achterlopen (ms) en hoeveel berichten er klaarliggen. */
  get state(): { behind: number; waiting: number } {
    return { behind: Math.round(this.behind), waiting: this.queue.length };
  }
}
