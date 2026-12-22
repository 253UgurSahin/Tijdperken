// Samen spelen over de lijn: de kopie in de browser moet precies gelijklopen met de wereld op de server.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { packFrame, packPlaces, unpackFrame, unpackPlaces } from '../src/net/frame';
import type { News, OwnNews } from '../src/net/mirror';
import type { Building, GameState } from '../src/types';

/** Een los exemplaar van het hele spel: zo draaien de server en de browser hier naast elkaar in één test. */
async function ownCopy() {
  vi.resetModules();
  const state = await import('../src/game/state'),
    players = await import('../src/game/players'),
    update = await import('../src/game/update'),
    entities = await import('../src/game/entities'),
    commands = await import('../src/game/commands'),
    signals = await import('../src/game/signals'),
    world = await import('../src/world/world'),
    mirror = await import('../src/net/mirror'),
    replica = await import('../src/net/replica'),
    config = await import('../src/config');
  return { state, players, update, entities, commands, signals, world, mirror, replica, config };
}
type Copy = Awaited<ReturnType<typeof ownCopy>>;

const setup = (name: string, team: number, colour: string) => ({ name, people: 'friezen', team, colour });
const PLAYERS = [setup('Ada', 0, '#3d7fd9'), setup('Bas', 0, '#d1423a'), setup('Cem', 1, '#4fa845')];

let server: Copy, browser: Copy;
const ME = 1;

beforeAll(async () => {
  server = await ownCopy();
  browser = await ownCopy();
});

/** Een bericht gaat echt als bytes over de lijn. */
function send(content: { w: News; m: OwnNews }, places: Parameters<typeof packPlaces>[0]) {
  const bytes = packFrame(JSON.stringify(content), packPlaces(places));
  const { text, places: there } = unpackFrame(bytes.buffer as ArrayBuffer);
  return { ...(JSON.parse(text) as { w: News; m: OwnNews }), places: there };
}

/** Begin een spel op de server en laat de browser meekijken. */
function connect(seed: number) {
  server.state.newGame({ seed, players: PLAYERS, size: 256, rivals: 1 });
  const all = new server.mirror.Mirror(),
    own = new server.mirror.OwnMirror(server.state.G.players[ME]);
  all.news();
  browser.replica.startReplica(JSON.parse(JSON.stringify(all.start())), ME);
  const first = all.everything();
  const got = send({ w: first.news, m: own.news() }, first.places);
  browser.replica.applyNews(got.w, got.places);
  browser.replica.applyOwn(got.m);
  browser.replica.replicaReady();
  return function play(seconds: number) {
    for (let k = 0; k < seconds * 30; k++) {
      server.update.update(1 / 30);
      if (k % 3 !== 2) continue;
      const { news, places } = all.news();
      const { w, m, places: there } = send({ w: news, m: own.news() }, places);
      browser.replica.applyNews(w, there);
      browser.replica.applyOwn(m);
      browser.replica.flyShots(0.1);
      browser.replica.tickReplica(0.1, () => true);
      browser.replica.recountReplica(0.1);
    }
  };
}

const ids = (list: { id: number }[]) => list.map(e => e.id).sort((a, b) => a - b);

/** Staat er in de browser precies wat er op de server staat? */
function expectSame() {
  const s = server.state.G,
    b = browser.state.G;
  expect(b.day).toBe(s.day);
  s.players.forEach((there: GameState, nr: number) => {
    const here = b.players[nr];
    expect(here.age).toBe(there.age);
    expect(here.unl).toEqual(there.unl);
    expect(here.home).toEqual(there.home);
    for (const list of ['bs', 'vs', 'us'] as const) expect(ids(here[list])).toEqual(ids(there[list]));
    for (const e of [...there.vs, ...there.us]) {
      const copy = [...here.vs, ...here.us].find(o => o.id === e.id)!;
      expect(Math.abs(copy.x - e.x)).toBeLessThan(0.02);
      expect(Math.abs(copy.y - e.y)).toBeLessThan(0.02);
      expect(copy.hp).toBe(Math.ceil(e.hp));
      expect(copy.hidden).toBe(e.hidden);
    }
    for (const e of there.bs) {
      const copy = here.bs.find(o => o.id === e.id)!;
      expect([copy.type, copy.x, copy.y, copy.done, copy.lvl]).toEqual([e.type, e.x, e.y, e.done, e.lvl]);
    }
  });
  expect(ids(b.foes)).toEqual(ids(s.foes));
  expect(ids(b.camps)).toEqual(ids(s.camps));
  expect(b.rivals.map(r => [r.k, r.age, r.dead, r.chunks, ids(r.bs)])).toEqual(
    s.rivals.map(r => [r.k, r.age, r.dead, r.chunks, ids(r.bs)]),
  );
  for (const layer of ['node', 'amt', 'road', 'bmap', 'blk'] as const)
    expect(Buffer.compare(bytesOf(browser.world[layer]), bytesOf(server.world[layer])), layer).toBe(0);
}
const bytesOf = (a: Uint8Array | Uint16Array | Int32Array) =>
  Buffer.from(a.buffer, a.byteOffset, a.byteLength);

describe('berichten inpakken', () => {
  it('bewaart plekken op een honderdste tegel, ook met grote gaten tussen de nummers', () => {
    const places = [
      { id: 3, x: 0, y: 511.99 },
      { id: 4, x: 120.5, y: 7.25 },
      { id: 200000, x: 300.333, y: 12 },
    ];
    const back = unpackPlaces(packPlaces(places));
    expect(back.map(p => p.id)).toEqual([3, 4, 200000]);
    back.forEach((p, k) => {
      expect(Math.abs(p.x - places[k].x)).toBeLessThan(0.01);
      expect(Math.abs(p.y - places[k].y)).toBeLessThan(0.01);
    });
  });
});

describe('de kopie in de browser', () => {
  it('begint met precies dezelfde wereld', () => {
    connect(4242);
    expect(browser.state.G.nr).toBe(ME);
    expect(browser.state.G.name).toBe('Bas');
    expectSame();
  });

  it('loopt gelijk terwijl er gebouwd, gekapt en gevochten wordt', () => {
    const play = connect(777);
    const { G } = server.state;
    // Iedereen krijgt wat om mee te spelen: een leger, een bouwplaats, en vijanden voor de deur
    server.players.asEach(G.players, () => {
      const me = server.state.G;
      for (const k in me.res) me.res[k] = 5000;
      const { x, y } = me.home;
      for (let k = 0; k < 6; k++)
        server.entities.spawnUnit(k % 2 ? 'slinger' : 'spear', x + 3 + k * 0.4, y + 3);
      server.commands.runCommand({ c: 'place', type: 'hut', x: x + 4, y: y - 4, vs: [] });
    });
    play(20);
    expectSame();
    const enemies = G.players.map(p => {
      const f = server.entities.spawnFoe(0, p.home.x + 6, p.home.y + 6, 1);
      f.pl = p.nr;
      f.aggro = true;
      return f;
    });
    play(1);
    expect(browser.state.G.foes.some(f => f.id === enemies[0].id)).toBe(true);
    play(59);
    expectSame();
  }, 120_000);

  it('kent zijn eigen voorraad, logboek en keuzes', () => {
    const play = connect(99);
    const there = server.state.G.players[ME];
    server.players.asPlayer(there, () => server.signals.toast('Hallo Bas', 'good'));
    there.res.wood = 321.27;
    there.tech.agri = 1;
    play(1);
    const { G } = browser.state;
    expect(G.log[0].t).toBe('Hallo Bas');
    expect(G.res.wood).toBeCloseTo(there.res.wood, 0);
    expect(G.res.wood).toBeLessThanOrEqual(there.res.wood);
    expect(G.tech.agri).toBe(1);
    // Van een teamgenoot weet hij de voorraad, van een tegenstander niet
    expect(G.players[0].res.wood).toBeGreaterThan(0);
    expect(G.players[2].res.wood).toBe(0);
  });

  it('haalt een gebouw weg dat gesloopt of verbeterd wordt', () => {
    const play = connect(123);
    const there = server.state.G.players[0];
    const hut = server.players.asPlayer(there, () =>
      server.entities.placeBuilding('hut', there.home.x + 5, there.home.y + 1, true),
    );
    play(0.5);
    const copy = () => browser.state.bById.get(hut.id) as Building | undefined;
    expect(copy()?.done).toBe(true);
    server.players.asPlayer(there, () => server.commands.runCommand({ c: 'demolish', b: hut.id }));
    play(0.5);
    expect(copy()).toBeUndefined();
    expectSame();
  });
});
