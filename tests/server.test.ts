// De server voor samen spelen: de wachtkamer, het bewaren van spellen en het geven van bestanden.
import { mkdtemp, readFile, readdir, rm, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { WebSocket } from 'ws';
import { pathFor } from '../server/files';
import { Room } from '../server/room';
import { Saves, isCode, type SavedRoom } from '../server/saves';
import {
  changeOptions,
  changeSeat,
  cleanChat,
  cleanName,
  cleanPeople,
  firstOptions,
  sizeFor,
  teamOf,
  victoriesFor,
  whyNotBegin,
  type Seat,
  type ToBrowser,
} from '../src/net/messages';

const seat = (over: Partial<Seat> = {}): Seat => ({
  name: 'Ada',
  people: 'friezen',
  team: 0,
  colour: '#3d7fd9',
  ready: true,
  online: true,
  ...over,
});

describe('berichten netjes maken', () => {
  it('namen: kort, zonder rare tekens, en nooit leeg', () => {
    expect(cleanName('  Bas \n\t de   Boer ')).toBe('Bas de Boer');
    expect(cleanName('<img src=x onerror=alert(1)>')).not.toMatch(/[<>"]/);
    expect(cleanName("D'Arc")).toBe('D’Arc');
    expect(cleanName('x'.repeat(99))).toHaveLength(16);
    for (const raw of ['', '   ', null, 12, '<>']) expect(cleanName(raw)).toBe('Speler');
  });
  it('praten: niet te lang en op één regel', () => {
    expect(cleanChat('hoi\nhallo')).toBe('hoi hallo');
    expect(cleanChat('a'.repeat(999))).toHaveLength(200);
    expect(cleanChat({ text: 'hoi' })).toBe('');
  });

  it('keuzes voor de wereld: onzin verandert niets', () => {
    const now = firstOptions();
    expect(changeOptions(now, null)).toEqual(now);
    expect(
      changeOptions(now, { mode: 'oorlog', diff: 99, rivals: -4, map: 'maan', code: '???' }),
    ).toMatchObject({
      mode: 'coop',
      code: now.code,
    });
    expect(changeOptions(now, { victories: ['onzin'] }).victories).toEqual(['age']);
    expect(changeOptions(now, { rivals: 2 }).rivals).toBe(2);
  });
  it('woorden die JavaScript zelf op elke lijst zet, zijn geen kaart of volk', () => {
    for (const word of ['toString', 'constructor', '__proto__']) {
      expect(changeOptions(firstOptions(), { map: word }).map).toBe('continent');
      expect(cleanPeople(word)).toBe('friezen');
      expect(changeSeat(seat({ people: 'hanze' }), { people: word }, []).people).toBe('hanze');
    }
  });
  it('tegen elkaar kun je niet winnen met Overleven of Verovering', () => {
    const keys = (mode: 'coop' | 'teams' | 'ffa') => victoriesFor({ mode, rivals: 2 }).map(v => v.k);
    expect(keys('coop')).toContain('survive');
    expect(keys('teams')).not.toContain('survive');
    expect(keys('ffa')).not.toContain('conquest');
    // Stond dat aan en kiest de maker daarna Teams, dan blijft er toch een doel over
    const now = changeOptions(firstOptions(), { victories: ['survive'] });
    expect(changeOptions(now, { mode: 'teams' }).victories).toEqual(['age']);
  });

  it('jouw plek: een kleur die een ander heeft, krijg je niet', () => {
    const bas = seat({ name: 'Bas', colour: '#d1423a' });
    expect(changeSeat(bas, { colour: '#3d7fd9' }, [seat()]).colour).toBe('#d1423a');
    expect(changeSeat(bas, { colour: 'red; background:url(x)' }, []).colour).toBe('#d1423a');
    expect(changeSeat(bas, { team: 3, people: 'niemand', ready: false }, [seat()])).toMatchObject({
      team: 3,
      people: 'friezen',
      ready: false,
    });
  });

  it('teams en kaartgrootte volgen uit hoe jullie spelen', () => {
    const seats = [seat({ team: 1 }), seat({ team: 0 }), seat({ team: 1 })];
    expect(seats.map((_, nr) => teamOf(nr, seats, 'coop'))).toEqual([0, 0, 0]);
    expect(seats.map((_, nr) => teamOf(nr, seats, 'teams'))).toEqual([1, 0, 1]);
    expect(seats.map((_, nr) => teamOf(nr, seats, 'ffa'))).toEqual([0, 1, 2]);
    expect([1, 3, 5, 8].map(n => sizeFor(n, 0))).toEqual([256, 256, 384, 512]);
    // Een te kleine kaart voor zoveel spelers wordt vanzelf groter
    expect(sizeFor(8, 256)).toBe(512);
  });

  it('beginnen kan pas als het klopt', () => {
    const options = firstOptions(),
      two = [seat(), seat({ name: 'Bas', team: 1 })];
    expect(whyNotBegin([seat()], options)).toBe('');
    expect(whyNotBegin([seat()], { ...options, mode: 'ffa' })).toMatch('tegenstander');
    expect(whyNotBegin(two, { ...options, mode: 'teams' })).toBe('');
    expect(whyNotBegin([two[0], seat()], { ...options, mode: 'teams' })).toMatch('hetzelfde team');
    expect(whyNotBegin([two[0], seat({ name: 'Bas', ready: false })], options)).toMatch('Bas');
  });
});

describe('bestanden', () => {
  it('geeft alleen iets uit de map van het spel', () => {
    expect(pathFor('/spel/dist', '/')).toBe('/spel/dist/index.html');
    expect(pathFor('/spel/dist', '/js/index.js?v=2')).toBe('/spel/dist/js/index.js');
    for (const url of ['/../package.json', '/%2e%2e/package.json', '/js/..%2f..%2fgeheim', '/%00', '/%zz'])
      expect(pathFor('/spel/dist', url), url).toBeNull();
    // Een map ernaast met bijna dezelfde naam hoort er ook niet bij
    expect(pathFor('/spel/dist', '/../dist-server/main.js')).toBeNull();
  });
});

describe('spellen bewaren', () => {
  let folder = '';
  const room = (code: string, day = 3): SavedRoom => ({
    code,
    options: firstOptions(),
    seats: [],
    host: 0,
    world: '{}',
    day,
    savedAt: '',
  });
  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'tijdperken-'));
  });
  afterAll(() => rm(folder, { recursive: true, force: true }));

  it('alleen echte codes worden een bestand', () => {
    expect(isCode('HK4P2')).toBe(true);
    for (const code of ['../ab', 'hk4p2', 'HK4P', 'HK4P22', null]) expect(isCode(code)).toBe(false);
  });
  it('geeft terug wat er het laatst bewaard is, ook als het vlak na elkaar gebeurt', async () => {
    const saves = new Saves(folder);
    await saves.open();
    await Promise.all([
      saves.save(room('AAAAA', 1)),
      saves.save(room('AAAAA', 2)),
      saves.save(room('AAAAA', 3)),
    ]);
    expect((await saves.load('AAAAA'))?.day).toBe(3);
    expect(await saves.load('BBBBB')).toBeNull();
    expect(await readdir(folder)).toEqual(['AAAAA.json']);
  });
  it('ruimt spellen op die maanden niet gespeeld zijn, en laat de rest staan', async () => {
    const saves = new Saves(folder);
    await saves.save(room('CCCCC'));
    const longAgo = new Date(Date.now() - 100 * 24 * 3600 * 1000);
    await utimes(join(folder, 'CCCCC.json'), longAgo, longAgo);
    await saves.open();
    expect(await saves.load('CCCCC')).toBeNull();
    expect(JSON.parse(await readFile(join(folder, 'AAAAA.json'), 'utf8')).day).toBe(3);
  });
});

describe('de wachtkamer', () => {
  /** Een nagemaakte verbinding, die onthoudt wat hij kreeg. */
  function line() {
    const got: ToBrowser[] = [];
    const socket = {
      OPEN: 1,
      readyState: 1,
      bufferedAmount: 0,
      send: (text: string) => got.push(JSON.parse(text) as ToBrowser),
      close: vi.fn(),
    } as unknown as WebSocket;
    const room = () => got.filter(m => m.m === 'room').at(-1)!;
    return { socket, got, room };
  }
  const newRoom = () => new Room('HK4P2', new Saves('/bestaat-niet'), new URL('file:///geen-wereld.js'));

  it('iedereen krijgt een eigen naam en kleur, en alleen zijn eigen briefje', () => {
    const room = newRoom(),
      [a, b] = [line(), line()];
    expect(room.enter(a.socket, { name: 'Ada' })).toBe('');
    expect(room.enter(b.socket, { name: 'Ada' })).toBe('');
    const { seats } = b.room().room;
    expect(seats.map(s => s.name)).toEqual(['Ada', 'Ada 2']);
    expect(seats[0].colour).not.toBe(seats[1].colour);
    expect(a.room().token).not.toBe(b.room().token);
    expect(JSON.stringify(b.room().room)).not.toContain(a.room().token);
  });
  it('na acht spelers zit het vol', () => {
    const room = newRoom();
    for (let k = 0; k < 8; k++) expect(room.enter(line().socket, { name: 'Speler' })).toBe('');
    expect(room.enter(line().socket, { name: 'Te laat' })).toMatch('vol');
  });
  it('alleen wie het spel maakte kiest de wereld; daarna moet iedereen opnieuw klaar zijn', () => {
    const room = newRoom(),
      [a, b] = [line(), line()];
    room.enter(a.socket, { name: 'Ada' });
    room.enter(b.socket, { name: 'Bas' });
    room.hear(b.socket, { m: 'me', me: { ready: true } });
    room.hear(b.socket, { m: 'options', options: { rivals: 3 } });
    expect(a.room().room.options.rivals).toBe(1);
    expect(a.room().room.seats[1].ready).toBe(true);
    room.hear(a.socket, { m: 'options', options: { rivals: 3 } });
    expect(b.room().room.options.rivals).toBe(3);
    expect(b.room().room.seats[1].ready).toBe(false);
  });
  it('gaat de maker weg, dan kiest de volgende; wie zijn pagina ververst houdt zijn plek', () => {
    const room = newRoom(),
      [a, b, again] = [line(), line(), line()];
    room.enter(a.socket, { name: 'Ada' });
    room.enter(b.socket, { name: 'Bas' });
    const { token } = b.room();
    room.leave(b.socket, false);
    expect(a.room().room.seats[1].online).toBe(false);
    room.enter(again.socket, { name: 'Bas', token });
    expect(again.room()).toMatchObject({ you: 1, room: { host: 0 } });
    room.leave(a.socket, true);
    expect(again.room()).toMatchObject({ you: 0, room: { host: 0 } });
    expect(again.room().room.seats.map(s => s.name)).toEqual(['Bas']);
  });
  it('de maker kan iemand eruit halen, een ander niet', () => {
    const room = newRoom(),
      [a, b] = [line(), line()];
    room.enter(a.socket, { name: 'Ada' });
    room.enter(b.socket, { name: 'Bas' });
    room.hear(b.socket, { m: 'kick', seat: 0 });
    expect(b.room().room.seats).toHaveLength(2);
    room.hear(a.socket, { m: 'kick', seat: 1 });
    expect(a.room().room.seats).toHaveLength(1);
    expect(b.got.at(-1)).toMatchObject({ m: 'no', gone: true });
    expect(b.socket.close).toHaveBeenCalled();
  });
  it('wie een dorp overneemt van iemand die weg is, brengt zijn eigen naam mee', async () => {
    // Een wereld die niets doet, behalve antwoorden als hij bewaard moet worden
    const quietWorld = `import { parentPort } from 'node:worker_threads';
      parentPort.on('message', m => m.do === 'save' && parentPort.postMessage({ is: 'save', text: '{}', day: 1, age: 0 }));`,
      saves = { save: () => Promise.resolve() } as unknown as Saves,
      room = new Room('HK4P2', saves, new URL(`data:text/javascript,${encodeURIComponent(quietWorld)}`)),
      [a, b, c] = [line(), line(), line()];
    room.enter(a.socket, { name: 'Ada' });
    room.enter(b.socket, { name: 'Bas' });
    room.hear(b.socket, { m: 'me', me: { ready: true } });
    room.hear(a.socket, { m: 'begin' });
    // Zolang iedereen er is, kan er niemand bij
    expect(room.enter(c.socket, { name: 'Cem', seat: 1 })).toMatch('iedereen is er');
    room.leave(b.socket, true);
    expect(room.enter(c.socket, { name: 'Cem' })).toBe('');
    expect(c.got.at(-1)).toEqual({ m: 'choose', code: 'HK4P2', seats: [{ seat: 1, name: 'Bas' }] });
    expect(room.enter(c.socket, { name: 'Cem', seat: 1 })).toBe('');
    expect(a.room().room.seats.map(s => [s.name, s.online])).toEqual([
      ['Ada', true],
      ['Cem', true],
    ]);
    await room.close();
  });
  it('een wereld die vastloopt, gaat vanzelf verder vanaf het laatst bewaarde moment', async () => {
    // Deze wereld bewaart één keer en blijft dan eeuwig rondjes draaien. Vanaf een bewaard spel gaat het wel goed.
    const stuckWorld = `import { parentPort, workerData } from 'node:worker_threads';
      if (!workerData.saved) {
        parentPort.postMessage({ is: 'save', text: 'bewaard', day: 3, age: 0 });
        for (;;);
      }
      parentPort.on('message', m => {
        if (m.do === 'come') parentPort.postMessage({ is: 'start', nr: m.nr, world: workerData.saved });
        if (m.do === 'save') parentPort.postMessage({ is: 'save', text: 'bewaard', day: 3, age: 0 });
      });`,
      kept = vi.fn(() => Promise.resolve()),
      saves = { save: kept } as unknown as Saves,
      room = new Room('HK4P2', saves, new URL(`data:text/javascript,${encodeURIComponent(stuckWorld)}`)),
      a = line(),
      started = () => a.got.some(m => m.m === 'start');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const clock = vi.spyOn(Date, 'now');
    room.enter(a.socket, { name: 'Ada' });
    room.hear(a.socket, { m: 'begin' });
    await vi.waitFor(() => expect(kept).toHaveBeenCalled(), 5000);
    room.tidy();
    expect(started()).toBe(false);
    // Een minuut later zegt hij nog steeds niets
    clock.mockReturnValue(Date.now() + 60_000);
    room.tidy();
    await vi.waitFor(() => expect(started()).toBe(true), 5000);
    expect(a.got.at(-1)).toEqual({ m: 'start', nr: 0, world: 'bewaard' });
    await room.close();
    vi.restoreAllMocks();
  });
  it('praten komt bij iedereen aan', () => {
    const room = newRoom(),
      [a, b] = [line(), line()];
    room.enter(a.socket, { name: 'Ada' });
    room.enter(b.socket, { name: 'Bas' });
    room.hear(b.socket, { m: 'chat', text: ' Hoi! ', team: true });
    expect(a.got.at(-1)).toEqual({ m: 'chat', from: 1, text: 'Hoi!', team: false });
  });
});
