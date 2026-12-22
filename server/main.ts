// De server voor samen spelen. Hij geeft het spel aan de browser en rekent de werelden uit.
//
// Instellen kan met omgevingsvariabelen: PORT (poort, 8080), DATA_DIR (map voor bewaarde spellen, ./data),
// MAX_GAMES (hoeveel spellen er tegelijk mogen draaien, 20).
import { randomInt } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { MAX_PLAYERS } from '../src/data/players';
import { LINE_VERSION, type ToServer } from '../src/net/messages';
import { sendFile } from './files';
import { Room, send } from './room';
import { Saves, isCode } from './saves';

const PORT = Number(process.env.PORT) || 8080,
  MAX_GAMES = Number(process.env.MAX_GAMES) || 20;
// Dit bestand wordt gebouwd naar dist-server/; het spel zelf staat ernaast in dist/
const SITE = process.env.SITE_DIR || fileURLToPath(new URL('../dist', import.meta.url)),
  WORLD = new URL('./world.js', import.meta.url);

const saves = new Saves(process.env.DATA_DIR || 'data');
const rooms = new Map<string, Room>();

// ---- Codes ----

// Zonder letters en cijfers die op elkaar lijken: je moet een code kunnen voorlezen
const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
async function newCode(): Promise<string> {
  for (;;) {
    const code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    if (!rooms.has(code) && !(await saves.load(code))) return code;
  }
}

/** Het spel met deze code: het draait al, of het is bewaard. */
async function findRoom(code: string): Promise<Room | null> {
  const open = rooms.get(code);
  if (open) return open;
  const saved = await saves.load(code);
  // (terwijl we lazen, kan een ander het al geopend hebben)
  if (rooms.has(code)) return rooms.get(code)!;
  if (!saved) return null;
  const room = Room.from(saved, saves, WORLD);
  rooms.set(code, room);
  return room;
}
const tooBusy = (): boolean =>
  [...rooms.values()].filter(room => !room.empty || room.running).length >= MAX_GAMES;

// ---- Verbindingen ----

/** Eén browser: in welk spel zit hij, en stuurt hij niet te veel? */
interface Client {
  room: Room | null;
  alive: boolean;
  /** Hoeveel berichten hij nog mag sturen; elke seconde komen er een paar bij. */
  budget: number;
  budgetAt: number;
  /** Hij is net bezig met binnenkomen. */
  entering: boolean;
  /** Hoeveel berichten van hem een fout gaven. Ons spel stuurt die nooit. */
  strange: number;
}
const clients = new Map<WebSocket, Client>();
const PER_SECOND = 60,
  AT_ONCE = 200;
/** Zoveel browsers tegelijk: alle spellen vol, en nog wat ruimte voor wie net komt kijken. */
const MOST_CLIENTS = MAX_GAMES * MAX_PLAYERS + 50;
/** Een spel maken, openen of beginnen kost de server veel werk: dat telt voor zoveel gewone berichten. */
const HEAVY_COST = 25;
/** Wie zo vaak een bericht stuurt dat een fout geeft, sluiten we af. */
const MOST_STRANGE = 5;

/** Mag deze browser nog een bericht sturen? Zo kan niemand de server overladen. */
function withinBudget(client: Client): boolean {
  const now = Date.now();
  client.budget = Math.min(AT_ONCE, client.budget + ((now - client.budgetAt) / 1000) * PER_SECOND);
  client.budgetAt = now;
  if (client.budget < 1) return false;
  client.budget--;
  return true;
}

async function enter(socket: WebSocket, client: Client, message: ToServer): Promise<void> {
  if (message.m !== 'create' && message.m !== 'join') return;
  if (message.v !== LINE_VERSION) {
    send(socket, { m: 'no', text: 'Er is een nieuwe versie van het spel. Ververs de pagina.', gone: true });
    return;
  }
  let room: Room | null = null;
  if (message.m === 'join') {
    const code = typeof message.code === 'string' ? message.code.toUpperCase().trim() : '';
    room = isCode(code) ? await findRoom(code) : null;
    if (!room) {
      send(socket, { m: 'no', text: `Er is geen spel met de code ${code.slice(0, 8)}.`, gone: true });
      return;
    }
  }
  // Is het vol, dan kun je nog wel meedoen met een spel waar al iemand zit, maar er geen nieuw bij openen
  if ((!room || room.empty) && tooBusy()) {
    send(socket, {
      m: 'no',
      text: 'Het is nu te druk op deze server. Probeer het straks nog eens.',
      gone: true,
    });
    return;
  }
  if (!room) {
    room = new Room(await newCode(), saves, WORLD);
    rooms.set(room.code, room);
  }
  // Is hij intussen alweer weg?
  if (!clients.has(socket)) return;
  const seat = message.m === 'join' ? message : { name: message.name, people: message.people };
  const reason = room.enter(socket, seat);
  if (reason) send(socket, { m: 'no', text: reason, gone: true });
  else client.room = room;
}

function hear(socket: WebSocket, client: Client, raw: string): void {
  if (!withinBudget(client)) return;
  let message: ToServer;
  try {
    message = JSON.parse(raw) as ToServer;
  } catch {
    return; // geen bericht van ons spel
  }
  if (!message || typeof message !== 'object') return;
  if (message.m === 'ping') send(socket, { m: 'ping', at: Number(message.at) });
  else if (message.m === 'create' || message.m === 'join') {
    if (client.entering) return;
    client.entering = true;
    client.budget -= HEAVY_COST;
    client.room?.leave(socket, true);
    client.room = null;
    void enter(socket, client, message)
      .catch(error => console.error('Binnenkomen lukte niet:', error))
      .finally(() => (client.entering = false));
  } else if (message.m === 'leave') {
    client.room?.leave(socket, true);
    client.room = null;
  } else {
    if (message.m === 'begin') client.budget -= HEAVY_COST;
    client.room?.hear(socket, message);
  }
}

const http = createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end();
    return;
  }
  // Zo weet de browser dat hier een server voor samen spelen draait
  if (req.url?.split('?')[0].endsWith('/api/info')) {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ game: 'tijdperken', v: LINE_VERSION, games: rooms.size }));
    return;
  }
  sendFile(SITE, req, res).catch(error => {
    console.error('Bestand sturen lukte niet:', error);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
});

const sockets = new WebSocketServer({
  server: http,
  maxPayload: 64 * 1024,
  // Berichten inpakken scheelt ongeveer de helft; kleine berichtjes laten we zoals ze zijn
  perMessageDeflate: { threshold: 600, zlibDeflateOptions: { level: 4 }, concurrencyLimit: 4 },
});
sockets.on('connection', socket => {
  if (clients.size >= MOST_CLIENTS) {
    socket.close(1013); // (de browser probeert het vanzelf nog eens)
    return;
  }
  const client: Client = {
    room: null,
    alive: true,
    budget: AT_ONCE,
    budgetAt: Date.now(),
    entering: false,
    strange: 0,
  };
  clients.set(socket, client);
  socket.on('message', (data, isBinary) => {
    if (isBinary) return;
    // Een fout moeten we hier opvangen: anders blijft deze verbinding half open staan, en telt hij eeuwig mee
    try {
      hear(socket, client, data.toString());
    } catch (error) {
      console.error('Een bericht gaf een fout:', error);
      if (++client.strange >= MOST_STRANGE) socket.terminate();
    }
  });
  socket.on('pong', () => (client.alive = true));
  socket.on('close', () => forget(socket, client));
  socket.on('error', () => socket.terminate());
});
/** Deze browser is weg. */
function forget(socket: WebSocket, client: Client): void {
  clients.delete(socket);
  client.room?.leave(socket, false);
  client.room = null;
}

// Elke 20 seconden: leeft iedereen nog? (Zonder dit merkt niemand dat een laptop dichtgeklapt is.)
setInterval(() => {
  for (const [socket, client] of clients) {
    if (!client.alive) {
      socket.terminate();
      forget(socket, client);
      continue;
    }
    client.alive = false;
    socket.ping();
  }
  for (const [code, room] of rooms) {
    room.tidy();
    if (room.empty && !room.running && Date.now() - room.lastUsed > 60_000) rooms.delete(code);
  }
}, 20_000);

// ---- Starten en stoppen ----

let stopping = false;
async function stop(): Promise<void> {
  if (stopping) return;
  stopping = true;
  console.log('De server stopt. Eerst alles bewaren...');
  // (lukt het bewaren niet binnen vijf seconden, dan stoppen we toch)
  const inTime = new Promise(done => setTimeout(done, 5000));
  await Promise.race([Promise.all([...rooms.values()].map(room => room.close())), inTime]);
  process.exit(0);
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
// Eén fout mag niet alle spellen laten stoppen
process.on('unhandledRejection', error => console.error('Onverwachte fout:', error));
process.on('uncaughtException', error => console.error('Onverwachte fout:', error));

await saves.open();
// Lukt het starten niet (de poort is bijvoorbeeld al bezet), dan stoppen we meteen, met een duidelijke reden
http.once('error', (error: NodeJS.ErrnoException) => {
  console.error(error.code === 'EADDRINUSE' ? `Poort ${PORT} is al in gebruik.` : error);
  process.exit(1);
});
http.listen(PORT, () => console.log(`Tijdperken draait op http://localhost:${PORT}`));
