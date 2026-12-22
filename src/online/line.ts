// De lijn met de server: verbinden, berichten heen en weer, en vanzelf opnieuw verbinden als hij wegvalt.
import type { ToBrowser, ToServer } from '../net/messages';

/** Wie wil weten wat er over de lijn komt. */
export interface LineListener {
  /** Een bericht uit de wachtkamer, van een andere speler of over het begin van het spel. */
  message(message: ToBrowser): void;
  /** Nieuws over de wereld (zie net/frame.ts). */
  news(bytes: ArrayBuffer): void;
  /** De lijn is er (weer), of viel net weg. */
  connected(yes: boolean): void;
}

// Zo lang wachten we tot we het opnieuw proberen (ms): eerst snel, daarna steeds rustiger
const RETRY = [300, 1000, 2000, 4000, 8000];
// Zo vaak kijken we of de server nog antwoordt, en na zoveel stilte (ms) beginnen we opnieuw
const CHECK_EVERY = 4000,
  SILENT_TOO_LONG = 12_000;

/** Het adres van de server: hetzelfde als de pagina, maar dan met ws(s) ervoor. */
function serverAddress(): string {
  const url = new URL('ws', document.baseURI);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.search = url.hash = '';
  return url.href;
}

export class Line {
  private socket: WebSocket | null = null;
  private tries = 0;
  private retry = 0;
  private check = 0;
  private heardAt = 0;
  private stopped = false;
  /** Hoe lang een berichtje heen en terug onderweg is (ms), of 0 zolang we het niet weten. */
  delay = 0;

  /** `hello` geeft wat we als eerste zeggen, elke keer dat er (weer) verbinding is. */
  constructor(
    private hello: () => ToServer,
    private listener: LineListener,
  ) {
    this.open();
    this.check = window.setInterval(() => this.stillThere(), CHECK_EVERY);
  }

  private open(): void {
    const socket = new WebSocket(serverAddress());
    this.socket = socket;
    socket.binaryType = 'arraybuffer';
    this.heardAt = performance.now();
    socket.onopen = () => {
      this.tries = 0;
      this.listener.connected(true);
      this.send(this.hello());
    };
    socket.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
      this.heardAt = performance.now();
      if (typeof data !== 'string') {
        this.listener.news(data);
        return;
      }
      const message = JSON.parse(data) as ToBrowser;
      if (message.m === 'ping') this.delay = performance.now() - message.at;
      else this.listener.message(message);
    };
    socket.onclose = () => {
      if (this.stopped || this.socket !== socket) return;
      this.listener.connected(false);
      const wait = RETRY[Math.min(this.tries++, RETRY.length - 1)];
      this.retry = window.setTimeout(() => this.open(), wait);
    };
  }

  /** Is het te lang stil (laptop dicht geweest, wifi weg)? Dan is de lijn dood, ook al weet de browser dat nog niet. */
  private stillThere(): void {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    if (performance.now() - this.heardAt > SILENT_TOO_LONG) {
      this.socket.close();
      return;
    }
    this.send({ m: 'ping', at: performance.now() });
  }

  send(message: ToServer): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }

  /** Klaar: ophangen en niet opnieuw proberen. */
  close(): void {
    this.stopped = true;
    clearTimeout(this.retry);
    clearInterval(this.check);
    this.socket?.close();
  }
}
