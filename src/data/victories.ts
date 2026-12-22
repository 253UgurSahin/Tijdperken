// Manieren om te winnen: welke doelen er zijn, hoe ver je bent, en wat het eindscherm dan zegt. Puur.
import { AGES } from './ages';
import { CHARGE_NIGHTS, chargePercent } from './finale';

/** Zoveel nachten moet je doorstaan voor de overwinning "Overleven". */
export const SURVIVE_NIGHTS = 30;
/** Het tijdperk voor het korte spel: de Gouden Eeuw. */
export const SHORT_AGE = 4;
/** Het tijdperk voor een snel spel (ongeveer 25 minuten, drie tijdperken): de IJzertijd. */
export const QUICK_AGE = 2;
/** Zoveel wereldwonderen moet je tegelijk hebben voor de overwinning "Wonderen". */
export const WONDER_GOAL = 4;
const LAST_AGE = AGES.length - 1;
/** Samen spelen met meer teams: je wint ook als alle andere teams verslagen zijn. */
export const LAST_TEAM = 'lastteam';

/*
 * Feiten (`f`) die de doelen gebruiken, zoals game/victory.ts ze verzamelt:
 * age (tijdperk), day (dag), stargate (sterrenpoort af en opgeladen), charging (sterrenpoort laadt op),
 * charge (hoe vol, 0 tot 1), stargateBusy (sterrenpoort neergezet),
 * campsLeft (kampen die nog over zijn), wonders (wereldwonderen die nu van jou zijn),
 * rivals (rivalen in dit spel), rivalsBeaten (rivalen verslagen),
 * otherTeams (andere teams in dit spel), otherTeamsLeft (andere teams die er nog zijn).
 *
 * Elke manier om te winnen:
 * - k: vaste sleutel (wordt bewaard in G.opts.victories), n: naam, d: wat je moet doen, g: pictogram
 * - len: hoe lang een spel ongeveer duurt
 * - on: staat standaard aan bij een nieuwe wereld
 * - always: hoort er altijd bij als er meer teams zijn; daarom staat hij niet tussen de keuzes
 * - needsRivals: alleen te kiezen als er minstens één rivaal meedoet
 * - full: een volledige overwinning; alleen die telt voor prestaties als "win een spel"
 * - frac(f): hoe ver je bent, van 0 tot 1 (1 = gewonnen); text(f): hetzelfde in een paar woorden
 * - end: teksten voor het eindscherm; story(f) krijgt ook f.place (naam van je stad) en f.ageName
 */
/** Feiten over het spel waarmee de doelen rekenen (zie victoryFacts in game/victory.ts). */
export interface VictoryFacts {
  age: number;
  day: number;
  stargate?: boolean;
  /** De sterrenpoort laadt op, en hoe vol hij is (0 tot 1). */
  charging?: boolean;
  charge?: number;
  stargateBusy?: boolean;
  campsLeft?: number;
  wonders?: number;
  rivals?: number;
  rivalsBeaten?: number;
  /** Samen spelen: de andere teams, en hoeveel daarvan er nog overeind staan. */
  otherTeams?: number;
  otherTeamsLeft?: number;
  /** Naam van je stad en van je tijdperk: alleen voor het verhaal op het eindscherm. */
  place?: string;
  ageName?: string;
}

/** Feiten voor het verhaal op het eindscherm: daar zijn de naam van je stad en je tijdperk zeker bekend. */
export interface VictoryStoryFacts extends VictoryFacts {
  place: string;
  ageName: string;
}

/** Een manier om te winnen (zie de uitleg hierboven). */
export interface VictoryDef {
  k: string;
  n: string;
  d: string;
  g: string;
  len: string;
  on?: boolean;
  always?: boolean;
  needsRivals?: boolean;
  full?: boolean;
  frac: (f: VictoryFacts) => number;
  text: (f: VictoryFacts) => string;
  end: { eyebrow: string; title: string; story: (f: VictoryStoryFacts) => string };
}

export const VICTORIES: VictoryDef[] = [
  {
    // Een snel spel: drie tijdperken (steen, brons, ijzer) in ongeveer 25 minuten. Goed om even te spelen.
    k: 'quick',
    n: 'Snel spel',
    d: `Bereik de ${AGES[QUICK_AGE].n} (ongeveer 25 minuten)`,
    g: '»',
    len: 'Snel spel',
    frac: f => Math.min(1, f.age / QUICK_AGE),
    text: f => (f.age >= QUICK_AGE ? 'klaar' : ageWord(QUICK_AGE - f.age)),
    end: {
      eyebrow: 'Snel spel gewonnen',
      title: 'Het zwarte metaal.',
      story: f => `${f.place} smeedde zijn eerste ijzer na ${days(f.day)}.`,
    },
  },
  {
    k: 'stargate',
    n: 'Sterrenpoort',
    d: `Doorloop alle tijdperken, bouw de sterrenpoort en houd hem ${CHARGE_NIGHTS} nachten heel`,
    g: '✹',
    len: 'Lang spel',
    on: true,
    full: true,
    // De lading van de poort telt als het laatste stukje (maar pas als hij open is, is het 1)
    frac: f =>
      f.stargate ? 1 : Math.min(0.99, (Math.min(f.age, LAST_AGE) + (f.charge || 0)) / (LAST_AGE + 1)),
    text: f => {
      if (f.stargate) return 'klaar';
      if (f.age < LAST_AGE) return `tijdperk ${f.age + 1} van ${LAST_AGE + 1}`;
      // (wie charging meegeeft, geeft ook charge mee: zie victoryFacts in game/victory.ts)
      if (f.charging) return `laadt op: ${chargePercent(f.charge!)}%`;
      return f.stargateBusy ? 'in aanbouw' : 'nu bouwen';
    },
    end: {
      eyebrow: `Hoofdstuk ${AGES[LAST_AGE].r} voltooid`,
      title: 'Van vuursteen tot sterrenpoort.',
      story: f =>
        `${f.place} doorliep de hele geschiedenis in ${days(f.day)}. De sterrenpoort hield ${CHARGE_NIGHTS} nachten stand.`,
    },
  },
  {
    k: 'survive',
    n: 'Overleven',
    d: `Houd ${SURVIVE_NIGHTS} nachten stand`,
    g: '☾',
    len: 'Middellang spel',
    frac: f => Math.min(1, nightsSurvived(f) / SURVIVE_NIGHTS),
    text: f => `${Math.min(nightsSurvived(f), SURVIVE_NIGHTS)} van ${SURVIVE_NIGHTS} nachten`,
    end: {
      eyebrow: `${SURVIVE_NIGHTS} nachten overleefd`,
      title: 'Niets kon jullie breken.',
      story: f =>
        `${f.place} hield ${SURVIVE_NIGHTS} nachten stand en bereikte ${f.ageName.endsWith('tijdperk') ? 'het' : 'de'} ${f.ageName}.`,
    },
  },
  {
    k: 'age',
    n: AGES[SHORT_AGE].n,
    d: `Bereik de ${AGES[SHORT_AGE].n}`,
    g: '♛',
    len: 'Kort spel',
    frac: f => Math.min(1, f.age / SHORT_AGE),
    text: f => (f.age >= SHORT_AGE ? 'klaar' : ageWord(SHORT_AGE - f.age)),
    end: {
      eyebrow: 'Kort spel gewonnen',
      title: 'Een gouden eeuw.',
      story: f => `${f.place} bereikte de ${AGES[SHORT_AGE].n} in ${days(f.day)}.`,
    },
  },
  {
    k: 'conquest',
    n: 'Verovering',
    d: 'Versla alle rivalen: verwoest hun stamhuis',
    g: '⚔',
    len: 'Middellang spel',
    needsRivals: true,
    // Zonder rivals (undefined) is `f.rivals! > 0` gewoon false; daarna is het zeker een getal
    frac: f => (f.rivals! > 0 ? Math.min(1, (f.rivalsBeaten || 0) / f.rivals!) : 0),
    text: f =>
      f.rivals! > 0
        ? `${Math.min(f.rivalsBeaten || 0, f.rivals!)} van ${f.rivals} verslagen`
        : 'geen rivalen',
    end: {
      eyebrow: 'Alle rivalen verslagen',
      title: 'Het land is van jullie.',
      story: f => `${f.place} versloeg alle rivalen in ${days(f.day)}.`,
    },
  },
  {
    k: 'wonders',
    n: 'Wonderen',
    d: `Heb ${WONDER_GOAL} wereldwonderen tegelijk`,
    g: '★',
    len: 'Lang spel',
    frac: f => Math.min(1, (f.wonders || 0) / WONDER_GOAL),
    text: f => `${Math.min(f.wonders || 0, WONDER_GOAL)} van ${WONDER_GOAL} wonderen`,
    end: {
      eyebrow: `${WONDER_GOAL} wereldwonderen`,
      title: 'Een wonder van de wereld.',
      story: f => `${f.place} bezat ${WONDER_GOAL} wereldwonderen na ${days(f.day)}.`,
    },
  },
  {
    k: LAST_TEAM,
    n: 'Laatste team',
    d: 'Versla alle andere teams',
    g: '⚔',
    len: 'Tot het laatste stamhuis',
    always: true,
    full: true,
    frac: f => (f.otherTeams! > 0 ? 1 - f.otherTeamsLeft! / f.otherTeams! : 0),
    text: f => (f.otherTeamsLeft! > 0 ? `nog ${f.otherTeamsLeft} te gaan` : 'klaar'),
    end: {
      eyebrow: 'Alle andere teams verslagen',
      title: 'Als laatste overeind.',
      story: f => `Na ${days(f.day)} staat alleen het stamhuis van ${f.place} er nog.`,
    },
  },
];

// Elke nieuwe dag begint na een doorstane nacht: op dag 31 heb je er 30 achter de rug
const nightsSurvived = (f: VictoryFacts) => Math.max(0, f.day - 1);
// "1 dag", "12 dagen"
const days = (n: number) => `${n} ${n === 1 ? 'dag' : 'dagen'}`;
// Wat er nog over is, zodat het niet leest alsof het spel minder tijdperken heeft: "nog 1 tijdperk"
const ageWord = (n: number) => `nog ${n} ${n === 1 ? 'tijdperk' : 'tijdperken'}`;

/** Overwinning op sleutel, zoals VICTORY.survive. */
export const VICTORY: Record<string, VictoryDef> = Object.fromEntries(VICTORIES.map(v => [v.k, v]));

/** De overwinningen die je kunt kiezen (zonder wat er altijd bij hoort). */
export const SELECTABLE_VICTORIES = VICTORIES.filter(v => !v.always);

/** Wat standaard aan staat bij een nieuwe wereld. */
export const DEFAULT_VICTORIES = SELECTABLE_VICTORIES.filter(v => v.on).map(v => v.k);

/** Kun je deze overwinning kiezen met zoveel rivalen? (Verovering vraagt minstens één rivaal.) */
export const victoryAllowed = (v: VictoryDef, rivals = 0): boolean =>
  !v.always && (!v.needsRivals || rivals > 0);

/**
 * Een nette lijst gekozen overwinningen: alleen bestaande en kiesbare, elk één keer, in vaste volgorde.
 * `rivals` is het aantal rivalen in het spel: zonder rivalen valt Verovering weg.
 * Een lege of kapotte lijst wordt de standaard: er is altijd minstens één manier om te winnen.
 */
export function cleanVictories(list: unknown, rivals = 0): string[] {
  const chosen = Array.isArray(list) ? list : [];
  const keys = SELECTABLE_VICTORIES.filter(v => victoryAllowed(v, rivals) && chosen.includes(v.k)).map(
    v => v.k,
  );
  return keys.length ? keys : DEFAULT_VICTORIES.slice();
}

/** De eerste gekozen overwinning die je nu haalt, of null. */
export function reachedVictory(keys: string[], f: VictoryFacts): string | null {
  const v = cleanVictories(keys, f.rivals || 0)
    .map(k => VICTORY[k])
    .find(v => v.frac(f) >= 1);
  return v ? v.k : null;
}
