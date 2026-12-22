// Op de server: zoekt uit wat er in de wereld veranderd is sinds het vorige bericht. Alleen dat gaat over de lijn.
//
// De spiegel onthoudt van elk ding wat de browsers er al van weten. Bij elk bericht vergelijkt hij dat met hoe het
// er nu voor staat. Wie later binnenkomt (of even weg was), krijgt eerst alles wat de anderen al weten.
import type { GameOpts, GameState, LogEntry, PlayerSetup, VTarget } from '../types';
import { W } from '../config';
import { allBuildings, allUnits, allVillagers, asEach, asPlayer, teamPlayers } from '../game/players';
import { G } from '../game/state';
import { bMaxHp } from '../game/upgrades';
import { packZeros, toBase64 } from '../util/pack';
import { amt, node, road } from '../world/world';
import { roundPlace, type Place } from './frame';
import { KINDS, MOVING, OWN, SHAPES, TIE, WORLD, type Kind, type Shape, type Way } from './shape';

/** Een getal, tekst, ja/nee, lijstje of object: alles wat in JSON past. */
type Wire = unknown;

/** Wat er in de wereld veranderd is: voor alle spelers hetzelfde bericht. */
export interface News {
  /** Wanneer de server dit bericht maakte (ms, op zijn eigen klok): zo speelt de browser het op tijd af. */
  a?: number;
  /** Speltijd en uur van de dag. */
  t: number;
  c: number;
  /** De wereld zelf: [veld, waarde, veld, waarde, ...]. */
  w?: Wire[];
  /** Nieuwe en veranderde dingen: [soort, nummer, veld, waarde, veld, waarde, ...]. */
  e?: Wire[][];
  /** Wat er niet meer is: [soort, nummer, 1 als het verslagen of verwoest is, soort, nummer, ...]. */
  d?: number[];
  /** Tegels: [tegel, bron, hoeveel, weg, tegel, bron, ...]. */
  g?: number[];
}

/** Wat alleen voor één speler is. */
export interface OwnNews {
  /** Velden van zijn dorp (OWN in net/shape.ts): [veld, waarde, ...]. */
  o?: Wire[];
  /** Zijn voorraad en zijn tellers, voor zover ze veranderd zijn. */
  r?: Record<string, number>;
  s?: Record<string, number | boolean>;
  /** Nieuwe regels in zijn logboek, de nieuwste eerst. */
  l?: LogEntry[];
  /** Wat de rivalen van zijn team vinden: [rivaal, veld, waarde, ...]. */
  b?: Wire[][];
  /** De voorraad van zijn teamgenoten: [speler, voorraad]. */
  m?: [number, Record<string, number>][];
}

/** Waarmee een browser zijn kopie van de wereld begint. De kaart zelf maakt hij opnieuw uit de zaadcode. */
export interface WorldStart {
  seed: number;
  size: number;
  opts: GameOpts;
  players: PlayerSetup[];
  /** Wegen, bronnen en hoeveel er ligt, ingepakt (zie util/pack.ts). */
  road: string;
  node: string;
  amt: string;
}

// Zo vaak gaat elk soort veld mee: bij elke zoveelste keer (er gaan tien berichten per seconde)
const EVERY: Partial<Record<Way, number>> = { bar: 5, slow: 5, clock: 20 };

/** Wat er van een waarde over de lijn gaat. Lijstjes en objecten worden tekst: dan zijn ze te vergelijken. */
function outward(way: Way, value: unknown): Wire {
  if (value === undefined || value === null) return null;
  switch (way) {
    case 'whole': // (naar boven: wie nog een half leven heeft, is niet dood)
      return Math.ceil(value as number);
    case 'tenth':
    case 'bar':
    case 'clock':
      return Math.round((value as number) * 10) / 10;
    case 'cent':
    case 'kick':
      return Math.round((value as number) * 100) / 100;
    case 'link':
      return (value as { id: number }).id;
    case 'goal':
      return goalText(value as VTarget);
    case 'load':
      return loadText(value as { res: string | null; amt: number });
    case 'json':
    case 'slow':
      return JSON.stringify(value);
    default:
      return value;
  }
}
/** Een bron op tegel 80 is 'n80', akker 12 is 'f12', bouwplaats 12 is 's12' en repareren aan gebouw 12 is 'r12'. */
const goalText = (t: VTarget): string => (t.k === 'node' ? `n${t.i}` : GOAL_LETTER[t.k] + t.b.id);
const GOAL_LETTER = { farm: 'f', site: 's', fix: 'r' };
const loadText = (carry: { res: string | null; amt: number }): string =>
  carry.res && carry.amt ? `${carry.res} ${Math.floor(carry.amt)}` : '';

/** Is dit veld genoeg veranderd om te sturen? */
function changed(way: Way, before: Wire, now: Wire): boolean {
  if (before === now) return false;
  // Een klokje dat afloopt, sturen we alleen als het opnieuw begint
  if (way === 'kick') return Number(now) > Number(before);
  return true;
}

/** Vergelijkt één ding met wat er al bekend is, en schrijft wat er anders is achter in `row`. */
function compare(shape: Shape, thing: object, known: Wire[], due: (way: Way) => boolean, row: Wire[]): void {
  const values = thing as Record<string, unknown>;
  for (let k = 0; k < shape.length; k++) {
    const [field, way] = shape[k];
    if (!due(way)) continue;
    const now = outward(way, values[field]);
    if (changed(way, known[k], now)) row.push(k, forMessage(way, now));
    known[k] = now;
  }
}
/** Lijstjes bewaren we als tekst, maar in het bericht staan ze gewoon. */
const forMessage = (way: Way, wire: Wire): Wire =>
  (way === 'json' || way === 'slow') && typeof wire === 'string' ? JSON.parse(wire) : wire;

/** Alles wat er van dit ding bekend is, voor wie er net bij komt. */
function tellAll(shape: Shape, known: Wire[], row: Wire[]): Wire[] {
  for (let k = 0; k < shape.length; k++)
    if (known[k] !== null && known[k] !== undefined) row.push(k, forMessage(shape[k][1], known[k]));
  return row;
}

const always = () => true;

/** Een ding in de wereld, voor zover de spiegel dat moet weten. */
interface Thing {
  id?: number;
  /** Spelers hebben geen id maar een nummer. */
  nr?: number;
  dead?: boolean;
  hidden?: boolean;
  retreat?: boolean;
}
const numberOf = (thing: Thing): number => thing.id ?? thing.nr ?? 0;

/** Alle dingen van een soort die er nu zijn. */
function listOf(kind: Kind): Thing[] {
  switch (kind) {
    case 'player':
      return G.players;
    case 'rival':
      return G.rivals;
    case 'camp':
      return G.camps;
    case 'building':
      return allBuildings();
    case 'rivalBuilding':
      return G.rivals.flatMap(r => r.bs);
    case 'villager':
      return allVillagers();
    case 'unit':
      return allUnits();
    case 'foe':
      return G.foes;
  }
}

/** Reken voor elk gebouw uit hoeveel levens het hooguit heeft: dat hangt af van de bonussen van zijn eigenaar. */
function countFullHp(): void {
  asEach(G.players, () => {
    for (const b of G.bs) b.mhp = bMaxHp(b);
  });
}

/** De spiegel van de hele wereld, voor alle spelers samen. */
export class Mirror {
  private beat = 0;
  private world: Wire[] = [];
  /** Per soort: van elk nummer wat er al bekend is (en het ding zelf). */
  private known = KINDS.map(() => new Map<number, { thing: Thing; wires: Wire[] }>());
  /** Waar iedereen liep in het vorige bericht. */
  private places = new Map<number, Place>();
  private tiles = { road: road.slice(), node: node.slice(), amt: amt.slice() };

  /** Wat er veranderd is sinds de vorige keer. */
  news(): { news: News; places: Place[] } {
    this.beat++;
    const news: News = { t: Math.round(G.t * 100) / 100, c: Math.round(G.clock * 1000) / 1000 };
    const w: Wire[] = [];
    compare(WORLD, G, this.world, always, w);
    if (w.length) news.w = w;
    const rows: Wire[][] = [],
      gone: number[] = [];
    if (this.beat % 5 === 1) countFullHp();
    KINDS.forEach((kind, n) => this.compareKind(kind, n, rows, gone));
    if (rows.length) news.e = rows;
    if (gone.length) news.d = gone;
    const tiles = this.changedTiles();
    if (tiles.length) news.g = tiles;
    return { news, places: this.moved() };
  }

  private compareKind(kind: Kind, n: number, rows: Wire[][], gone: number[]): void {
    const shape = SHAPES[kind],
      known = this.known[n],
      list = listOf(kind),
      seen = new Set<number>();
    for (const thing of list) {
      const id = numberOf(thing);
      seen.add(id);
      let before = known.get(id);
      const isNew = !before;
      if (!before) known.set(id, (before = { thing, wires: shape.map(() => null) }));
      const due = isNew ? always : (way: Way) => (this.beat + id) % (EVERY[way] ?? 1) === 0;
      const row: Wire[] = [n, id];
      compare(shape, thing, before.wires, due, row);
      if (isNew || row.length > 2) rows.push(row);
    }
    if (seen.size === known.size) return;
    for (const [id, { thing }] of known)
      if (!seen.has(id)) {
        // Verslagen, of gewoon vertrokken (gevlucht, naar huis)? Alleen wie verslagen is, valt om in beeld.
        gone.push(n, id, thing.dead && !thing.retreat && !thing.hidden ? 1 : 0);
        known.delete(id);
        this.places.delete(id);
      }
  }

  /** De tegels waar iets veranderde. We vergelijken er vier tegelijk: zo kost de hele kaart maar een ogenblik. */
  private changedTiles(): number[] {
    const out: number[] = [],
      old = this.tiles;
    const four = (a: Uint8Array) => new Uint32Array(a.buffer, a.byteOffset, a.length >> 2);
    const two = (a: Uint16Array) => new Uint32Array(a.buffer, a.byteOffset, a.length >> 1);
    const n0 = four(old.node),
      n1 = four(node),
      r0 = four(old.road),
      r1 = four(road),
      a0 = two(old.amt),
      a1 = two(amt);
    for (let q = 0; q < n1.length; q++) {
      if (n0[q] === n1[q] && r0[q] === r1[q] && a0[q * 2] === a1[q * 2] && a0[q * 2 + 1] === a1[q * 2 + 1])
        continue;
      for (let i = q * 4; i < q * 4 + 4; i++)
        if (old.node[i] !== node[i] || old.road[i] !== road[i] || old.amt[i] !== amt[i]) {
          out.push(i, node[i], amt[i], road[i]);
          old.node[i] = node[i];
          old.road[i] = road[i];
          old.amt[i] = amt[i];
        }
    }
    return out;
  }

  /** Wie er een stukje gelopen heeft, op nummer. */
  private moved(): Place[] {
    const moved: Place[] = [];
    for (const kind of MOVING)
      for (const thing of listOf(kind) as Place[] & Thing[]) {
        const x = roundPlace(thing.x),
          y = roundPlace(thing.y),
          before = this.places.get(thing.id);
        if (before && before.x === x && before.y === y) continue;
        const place = { id: thing.id, x, y };
        this.places.set(thing.id, place);
        moved.push(place);
      }
    return moved.sort((a, b) => a.id - b.id);
  }

  /** Waarmee een nieuwe browser begint: de kaart... */
  start(): WorldStart {
    const { road, node, amt } = this.tiles;
    const pack = (bytes: Uint8Array) => toBase64(packZeros(bytes));
    return {
      seed: G.seed,
      size: W,
      opts: G.opts,
      players: G.players.map(({ name, people, team, colour }) => ({ name, people, team, colour })),
      road: pack(road),
      node: pack(node),
      amt: pack(new Uint8Array(amt.buffer, amt.byteOffset, amt.byteLength)),
    };
  }
  /** ... en alles wat de anderen al weten. */
  everything(): { news: News; places: Place[] } {
    const news: News = { t: G.t, c: G.clock, w: tellAll(WORLD, this.world, []), e: [] };
    KINDS.forEach((kind, n) => {
      for (const [id, { wires }] of this.known[n]) news.e!.push(tellAll(SHAPES[kind], wires, [n, id]));
    });
    return { news, places: [...this.places.values()].sort((a, b) => a.id - b.id) };
  }
}

/** Een voorraad om te sturen: naar beneden afgerond, zodat je nooit denkt iets te kunnen betalen wat net niet kan. */
const roundDown = (n: number): number => Math.floor(n * 10) / 10;

/** De spiegel van wat één speler over zijn eigen dorp weet. */
export class OwnMirror {
  private beat = 0;
  private own: Wire[] = [];
  private res: Record<string, number> = {};
  private stats: Record<string, number | boolean> = {};
  private ties = new Map<number, Wire[]>();
  private lastLog = -1;

  constructor(private player: GameState) {}

  /** Wat er voor deze speler veranderd is sinds de vorige keer. */
  news(): OwnNews {
    return asPlayer(this.player, () => {
      this.beat++;
      const first = this.beat === 1,
        news: OwnNews = {},
        due = first ? always : (way: Way) => this.beat % (EVERY[way] ?? 1) === 0;
      const o: Wire[] = [];
      compare(OWN, G, this.own, due, o);
      if (o.length) news.o = o;
      for (const k in G.res) {
        const now = roundDown(G.res[k]);
        if (this.res[k] !== now) (news.r ??= {})[k] = this.res[k] = now;
      }
      // Tellers en teamgenoten hoeven niet tien keer per seconde
      if (first || this.beat % 5 === 0)
        for (const k in G.stats)
          if (this.stats[k] !== G.stats[k]) (news.s ??= {})[k] = this.stats[k] = G.stats[k];
      if (first || this.beat % 10 === 0) news.m = this.mates();
      this.addLog(news);
      this.addTies(news, due);
      return news;
    });
  }

  private mates(): OwnNews['m'] {
    const mates = teamPlayers().filter(p => p !== this.player);
    if (!mates.length) return undefined;
    return mates.map(p => {
      const res: Record<string, number> = {};
      for (const k in p.res) if (p.res[k] >= 1) res[k] = Math.floor(p.res[k]);
      return [p.nr, res];
    });
  }

  private addLog(news: OwnNews): void {
    const fresh = G.log.filter(entry => entry.id > this.lastLog);
    if (!fresh.length) return;
    news.l = fresh;
    this.lastLog = fresh[0].id;
  }

  private addTies(news: OwnNews, due: (way: Way) => boolean): void {
    for (const r of G.rivals) {
      let known = this.ties.get(r.id);
      if (!known) this.ties.set(r.id, (known = TIE.map(() => null)));
      const row: Wire[] = [r.id];
      compare(TIE, r.ties[G.team], known, due, row);
      if (row.length > 1) (news.b ??= []).push(row);
    }
  }
}
