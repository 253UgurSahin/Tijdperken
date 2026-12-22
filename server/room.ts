// Eén spel met vrienden: eerst de wachtkamer (wie doet er mee, welke wereld), daarna de wereld zelf.
// De wereld rekent in een eigen draad (server/world.ts); deze klasse zit tussen die draad en de browsers in.
import { randomBytes } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import type { WebSocket } from 'ws';
import { MAX_PLAYERS, freeColour } from '../src/data/players';
import {
  changeOptions,
  changeSeat,
  cleanChat,
  cleanName,
  cleanPeople,
  firstOptions,
  sizeFor,
  teamOf,
  whyNotBegin,
  type RoomOptions,
  type RoomView,
  type Seat,
  type ToBrowser,
  type ToServer,
} from '../src/net/messages';
import { seedFromCode } from '../src/util/seedcode';
import type { SavedRoom, Saves } from './saves';
import type { FromWorld, ToWorld, WorldJob } from './talk';

/** Een plek met alles wat de server erover weet. Het briefje (token) krijgt alleen die speler zelf. */
interface OwnSeat extends Seat {
  token: string;
  socket: WebSocket | null;
  /** De lijn van deze speler loopt vol: even niets sturen, en daarna alles opnieuw. */
  behind: boolean;
  /** Wanneer hij wegviel (ms), of 0 als hij er is. */
  leftAt: number;
}

const newToken = (): string => randomBytes(18).toString('base64url');
export const send = (socket: WebSocket, message: ToBrowser): void => {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
};

const SAVE_EVERY = 60_000;
// In de wachtkamer: wie zijn pagina ververst, houdt zijn plek nog even
const KEEP_SEAT = 45_000;
// Staat er zoveel klaar voor een speler (bytes), dan kan zijn lijn het niet bijhouden
const TOO_MUCH = 3_000_000;
// Een wereld waar iemand speelt, zegt tien keer per seconde iets. Is het zo lang stil, dan is hij vastgelopen.
// (Een nieuwe wereld maken duurt op een trage server een paar seconden: ook dan is het even stil.)
const TOO_QUIET = 30_000;
// Loopt een wereld zo vaak vast binnen een paar minuten, dan houden we op met opnieuw proberen
const MOST_CRASHES = 3;
// Zoveel geheugen (MB) mag één wereld gebruiken. Gewoon is het een tiende: zo kan hij de server nooit laten vollopen
const MOST_MEMORY = 700;

export class Room {
  private seats: OwnSeat[] = [];
  private host = 0;
  private options: RoomOptions = firstOptions();
  private started = false;
  private world: Worker | null = null;
  /** De wereld zoals hij het laatst bewaard is. */
  private saved: string | null = null;
  private day = 1;
  /** Wanneer de wereld voor het laatst iets zei. */
  private lastWord = 0;
  private crashes: number[] = [];
  private saveTimer: NodeJS.Timeout | null = null;
  /** Wie wacht er tot de wereld bewaard is? */
  private waitingForSave: (() => void)[] = [];
  lastUsed = Date.now();

  constructor(
    readonly code: string,
    private saves: Saves,
    private worldFile: URL,
  ) {}

  /** Maak een bewaard spel weer open. */
  static from(saved: SavedRoom, saves: Saves, worldFile: URL): Room {
    const room = new Room(saved.code, saves, worldFile);
    room.options = saved.options;
    room.host = saved.host;
    room.started = true;
    room.saved = saved.world;
    room.day = saved.day;
    room.seats = saved.seats.map(seat => ({
      ...seat,
      ready: true,
      online: false,
      socket: null,
      behind: false,
      leftAt: Date.now(),
    }));
    return room;
  }

  get empty(): boolean {
    return this.seats.every(seat => !seat.online);
  }
  /** Rekent de wereld van dit spel nu? */
  get running(): boolean {
    return !!this.world;
  }

  // ---- Binnenkomen en weggaan ----

  /**
   * Iemand opent dit spel. Geeft terug waarom het niet kan, of een lege tekst als het gelukt is (of als hij eerst
   * moet kiezen wie hij is).
   */
  enter(socket: WebSocket, hello: { name: string; people?: string; token?: string; seat?: number }): string {
    this.lastUsed = Date.now();
    const known = this.seats.findIndex(seat => !!hello.token && seat.token === hello.token);
    if (known >= 0) {
      this.sitDown(known, socket);
      return '';
    }
    if (this.started) return this.takeOver(socket, hello);
    if (this.seats.length >= MAX_PLAYERS) return `Dit spel zit vol (${MAX_PLAYERS} spelers).`;
    const taken = this.seats.map(seat => seat.colour);
    this.seats.push({
      name: this.freeName(cleanName(hello.name)),
      people: cleanPeople(hello.people),
      team: this.seats.length % 2,
      colour: freeColour(taken),
      ready: false,
      online: false,
      token: newToken(),
      socket: null,
      behind: false,
      leftAt: 0,
    });
    this.sitDown(this.seats.length - 1, socket);
    return '';
  }
  /** Het spel is al bezig: je kunt alleen de plek nemen van iemand die er nu niet is. */
  private takeOver(socket: WebSocket, { name, seat: wanted }: { name: string; seat?: number }): string {
    const free = this.seats.map((seat, nr) => ({ seat: nr, name: seat.name, online: seat.online }));
    const open = free.filter(seat => !seat.online).map(({ seat, name }) => ({ seat, name }));
    if (!open.length) return 'Dit spel is al begonnen, en iedereen is er.';
    if (wanted === undefined || !open.some(seat => seat.seat === wanted)) {
      send(socket, { m: 'choose', code: this.code, seats: open });
      return '';
    }
    const seat = this.seats[wanted],
      newName = cleanName(name);
    if (seat.name !== newName) seat.name = this.freeName(newName);
    seat.token = newToken();
    this.sitDown(wanted, socket);
    return '';
  }
  private freeName(name: string): string {
    let free = name;
    for (let k = 2; this.seats.some(seat => seat.name === free); k++) free = `${name} ${k}`;
    return free;
  }

  private sitDown(nr: number, socket: WebSocket): void {
    const seat = this.seats[nr];
    if (seat.socket && seat.socket !== socket) {
      send(seat.socket, { m: 'no', text: 'Je speelt verder in een ander venster.', gone: true });
      seat.socket.close();
    }
    Object.assign(seat, { socket, online: true, leftAt: 0, behind: false });
    this.tellRoom();
    if (!this.started) return;
    this.startWorld();
    this.come(nr);
  }

  /** Vertel de wereld dat deze speler er is: hij krijgt dan alles vanaf het begin. */
  private come(nr: number): void {
    this.say({ do: 'come', nr, name: this.seats[nr].name });
  }
  /** Van wie is deze verbinding? */
  private seatOf = (socket: WebSocket): number => this.seats.findIndex(seat => seat.socket === socket);

  /** Een verbinding is weg. `forGood`: hij koos zelf om weg te gaan. */
  leave(socket: WebSocket, forGood: boolean): void {
    const nr = this.seatOf(socket);
    if (nr < 0) return;
    const seat = this.seats[nr];
    Object.assign(seat, { socket: null, online: false, leftAt: Date.now() });
    this.lastUsed = Date.now();
    if (!this.started && forGood) this.removeSeat(nr);
    if (this.started) this.say({ do: 'go', nr });
    this.tellRoom();
    if (this.started && this.empty) void this.rest();
  }
  private removeSeat(nr: number): void {
    this.seats.splice(nr, 1);
    if (this.host > nr || this.host >= this.seats.length) this.host = Math.max(0, this.host - 1);
  }
  /**
   * De server roept dit steeds aan. In de wachtkamer: ruim plekken op van wie wegging en niet terugkwam. Tijdens het
   * spel: leeft de wereld nog?
   */
  tidy(): void {
    if (this.started) {
      if (!this.world || Date.now() - this.lastWord < TOO_QUIET) return;
      console.error(`[${this.code}] de wereld zegt niets meer.`);
      if (this.empty) this.stopWorld();
      else this.restart();
      return;
    }
    const before = this.seats.length;
    for (let nr = this.seats.length - 1; nr >= 0; nr--) {
      const { online, leftAt } = this.seats[nr];
      if (!online && Date.now() - leftAt > KEEP_SEAT) this.removeSeat(nr);
    }
    if (this.seats.length !== before) this.tellRoom();
  }

  // ---- De wachtkamer ----

  private view(): RoomView {
    return {
      code: this.code,
      seats: this.seats.map(({ name, people, team, colour, ready, online }) => ({
        name,
        people,
        team,
        colour,
        ready,
        online,
      })),
      host: this.host,
      options: this.options,
      started: this.started,
    };
  }
  private tellRoom(): void {
    const room = this.view();
    this.seats.forEach((seat, you) => {
      if (seat.socket) send(seat.socket, { m: 'room', room, you, token: seat.token });
    });
  }
  private tellAll(message: ToBrowser, team?: number): void {
    this.seats.forEach((seat, nr) => {
      if (seat.socket && (team === undefined || this.teamOf(nr) === team)) send(seat.socket, message);
    });
  }
  private teamOf = (nr: number): number => teamOf(nr, this.seats, this.options.mode);

  /** Een bericht van iemand in dit spel. */
  hear(socket: WebSocket, message: ToServer): void {
    const nr = this.seatOf(socket);
    if (nr < 0) return;
    const isHost = nr === this.host;
    switch (message.m) {
      case 'chat': {
        const text = cleanChat(message.text);
        // (alleen voor je team kan pas als het spel bezig is)
        const team = this.started && message.team ? this.teamOf(nr) : undefined;
        if (text) this.tellAll({ m: 'chat', from: nr, text, team: team !== undefined }, team);
        return;
      }
      case 'point': {
        const { x, y } = message;
        if (this.started && Number.isFinite(x) && Number.isFinite(y))
          this.tellAll({ m: 'point', from: nr, x, y }, this.teamOf(nr));
        return;
      }
      case 'do':
        this.say({ do: 'command', nr, command: message.c });
        return;
      case 'look': {
        const { x, y, r } = message;
        if ([x, y, r].every(Number.isFinite)) this.say({ do: 'look', nr, x, y, r });
        return;
      }
      case 'again':
        this.come(nr);
        return;
      case 'kick':
        if (isHost && message.seat !== nr) this.kick(message.seat);
        return;
    }
    // De rest kan alleen in de wachtkamer
    if (this.started) return;
    if (message.m === 'me') {
      const seat = this.seats[nr];
      const others = this.seats.filter(other => other !== seat);
      Object.assign(seat, changeSeat(seat, message.me, others));
    } else if (message.m === 'options' && isHost) {
      this.options = changeOptions(this.options, message.options);
      // Een andere wereld? Dan moet iedereen opnieuw zeggen dat het goed is
      for (const seat of this.seats) seat.ready = false;
    } else if (message.m === 'begin' && isHost) {
      this.begin(socket);
      return;
    }
    this.tellRoom();
  }
  private kick(nr: number): void {
    const seat = this.seats[nr];
    if (!seat) return;
    if (seat.socket) {
      send(seat.socket, { m: 'no', text: 'Je bent uit dit spel gehaald.', gone: true });
      seat.socket.close();
    }
    if (this.started) {
      // Zijn dorp blijft staan: iemand anders kan het overnemen
      Object.assign(seat, { socket: null, online: false, leftAt: Date.now(), token: newToken() });
      this.say({ do: 'go', nr });
    } else this.removeSeat(nr);
    this.tellRoom();
  }

  private begin(socket: WebSocket): void {
    this.seats[this.host].ready = true;
    // Wie er niet meer is, doet niet mee
    for (let nr = this.seats.length - 1; nr >= 0; nr--) if (!this.seats[nr].online) this.removeSeat(nr);
    const reason = whyNotBegin(this.seats, this.options);
    if (reason) {
      send(socket, { m: 'no', text: reason });
      this.tellRoom();
      return;
    }
    this.started = true;
    this.startWorld();
    this.tellRoom();
    this.seats.forEach((seat, nr) => {
      if (seat.online) this.come(nr);
    });
  }

  // ---- De wereld ----

  private say(message: ToWorld): void {
    this.world?.postMessage(message);
  }

  private job(): WorldJob {
    const { map, size, diff, rivals, victories, raids, code } = this.options;
    if (this.saved) return { fresh: null, saved: this.saved, raids };
    const players = this.seats.map(({ name, people, colour }, nr) => ({
      name,
      people,
      colour,
      team: this.teamOf(nr),
    }));
    const seed = seedFromCode(code) ?? undefined;
    return {
      fresh: { seed, map, diff, rivals, victories, size: sizeFor(players.length, size), players },
      saved: null,
      raids,
    };
  }
  private startWorld(): void {
    if (this.world) return;
    const world = new Worker(this.worldFile, {
      workerData: this.job(),
      resourceLimits: { maxOldGenerationSizeMb: MOST_MEMORY },
    });
    this.world = world;
    this.lastWord = Date.now();
    world.on('message', (message: FromWorld) => this.fromWorld(message));
    world.on('error', error => {
      console.error(`[${this.code}] de wereld liep vast:`, error);
      if (this.world === world) this.restart();
    });
    this.saveTimer = setInterval(() => this.say({ do: 'save' }), SAVE_EVERY);
  }
  private stopWorld(): void {
    if (this.saveTimer) clearInterval(this.saveTimer);
    this.saveTimer = null;
    void this.world?.terminate();
    this.world = null;
    for (const done of this.waitingForSave.splice(0)) done();
  }
  /** Een vastgelopen wereld gaat verder vanaf het laatste moment dat hij bewaard is. */
  private restart(): void {
    this.stopWorld();
    const now = Date.now();
    this.crashes = [...this.crashes.filter(at => now - at < 5 * 60_000), now];
    if (this.crashes.length >= MOST_CRASHES) {
      this.tellAll({
        m: 'no',
        text: 'Het spel loopt steeds vast. Het laatste stuk is wel bewaard.',
        gone: true,
      });
      return;
    }
    this.startWorld();
    this.seats.forEach((seat, nr) => {
      if (seat.online) this.come(nr);
    });
  }

  private fromWorld(message: FromWorld): void {
    this.lastWord = Date.now();
    if (message.is === 'trouble') console.error(`[${this.code}] fout in de spelregels:`, message.text);
    else if (message.is === 'save') void this.keep(message.text, message.day);
    else {
      const seat = this.seats[message.nr];
      if (!seat?.socket) return;
      if (message.is === 'start') {
        seat.behind = false;
        send(seat.socket, { m: 'start', nr: message.nr, world: message.world });
      } else this.passOn(message.nr, seat, seat.socket, message.bytes);
    }
  }
  /** Geef een bericht door. Kan de lijn het niet bijhouden, dan slaan we over en sturen later alles opnieuw. */
  private passOn(nr: number, seat: OwnSeat, socket: WebSocket, bytes: Uint8Array): void {
    if (seat.behind) {
      if (socket.bufferedAmount > 0) return;
      seat.behind = false;
      this.come(nr);
      return;
    }
    if (socket.readyState !== socket.OPEN) return;
    socket.send(bytes);
    if (socket.bufferedAmount > TOO_MUCH) seat.behind = true;
  }

  // ---- Bewaren ----

  private async keep(world: string, day: number): Promise<void> {
    this.saved = world;
    this.day = day;
    await this.saves
      .save({
        code: this.code,
        options: this.options,
        seats: this.seats.map(({ name, people, team, colour, token }) => ({
          name,
          people,
          team,
          colour,
          token,
        })),
        host: this.host,
        world,
        day: this.day,
        savedAt: new Date().toISOString(),
      })
      .catch(error => console.error(`[${this.code}] bewaren lukte niet:`, error));
    for (const done of this.waitingForSave.splice(0)) done();
  }
  /** Bewaar de wereld nu, en wacht tot dat klaar is. */
  save(): Promise<void> {
    if (!this.world) return Promise.resolve();
    return new Promise(done => {
      this.waitingForSave.push(done);
      this.say({ do: 'save' });
    });
  }
  /** Niemand is er meer: bewaren en de wereld stilzetten. Komt er iemand terug, dan gaat hij weer verder. */
  private async rest(): Promise<void> {
    await this.save();
    if (this.empty) this.stopWorld();
  }
  async close(): Promise<void> {
    await this.save();
    this.stopWorld();
  }
}
