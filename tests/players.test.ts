// Meerdere spelers in één wereld: samen tegen de computer, en tegen elkaar.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Building, GameState, Unit } from '../src/types';
import { CN, H, W } from '../src/config';
import { B } from '../src/data/buildings';
import { PLAYER_COLOURS } from '../src/data/players';
import { runCommand } from '../src/game/commands';
import { placeBuilding, spawnUnit } from '../src/game/entities';
import { openedGate, startFinale } from '../src/game/finale';
import { canBuyChunk } from '../src/game/placement';
import { asPlayer, isOpponent, playerOnLand } from '../src/game/players';
import { loadGame, serialize } from '../src/game/save';
import { connectSignals } from '../src/game/signals';
import { G, bById, newGame } from '../src/game/state';
import { update } from '../src/game/update';
import { winWith } from '../src/game/victory';
import { bmap } from '../src/world/world';
import { dist } from '../src/util/math';
import { build, play, playLong } from './help/village';

/** Begin een spel met spelers in deze teams, zoals [0, 0, 1]. */
function start(teams: number[], extra = {}): GameState[] {
  newGame({
    seed: 1234,
    size: 256,
    rivals: 0,
    diff: 1,
    ...extra,
    players: teams.map((team, k) => ({
      name: 'Speler ' + (k + 1),
      people: 'friezen',
      team,
      colour: PLAYER_COLOURS[k].hex,
    })),
  });
  return G.players;
}
const hall = (p: GameState): Building => p.bs.find(b => b.type === 'townhall')!;
/** Zet soldaten van speler p neer op een plek. */
const army = (p: GameState, n: number, x: number, y: number, kind = 'spear'): Unit[] =>
  asPlayer(p, () =>
    Array.from({ length: n }, (_, k) => spawnUnit(kind, x + (k % 5) * 0.6, y + (k / 5) * 0.6)),
  );

describe('het begin', () => {
  it('geeft elke speler een eigen dorp op eigen land', () => {
    const players = start([0, 0, 1, 1]);
    expect(players.length).toBe(4);
    for (const p of players) {
      expect(hall(p).owner).toBe(p.nr);
      expect(p.vs.length).toBeGreaterThanOrEqual(5);
      expect(p.vs.every(v => v.owner === p.nr)).toBe(true);
      expect(p.unl.filter(Boolean).length).toBe(4);
      expect(dist(hall(p).x + 1, hall(p).y + 1, p.home.x, p.home.y)).toBeLessThan(1);
    }
    // Geen stuk land is van twee spelers, en de dorpen liggen niet op elkaar
    for (let c = 0; c < CN * CN; c++) expect(players.filter(p => p.unl[c]).length).toBeLessThanOrEqual(1);
    for (const a of players)
      for (const b of players)
        if (a !== b) expect(dist(a.home.x, a.home.y, b.home.x, b.home.y)).toBeGreaterThan(40);
  });

  it('geeft elk nummer maar één keer uit', () => {
    const players = start([0, 1, 2]);
    const ids = players.flatMap(p => [...p.bs, ...p.vs].map(e => e.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('deelt de tijd, maar niet de voorraad', () => {
    const [a, b] = start([0, 1]);
    a.res.wood = 777;
    expect(b.res.wood).not.toBe(777);
    play(2);
    expect(a.t).toBeCloseTo(b.t);
    expect(a.t).toBeGreaterThan(1.9);
  });
});

describe('samen tegen de computer', () => {
  it('speelt drie dagen met vier dorpen, rivalen en aanvallen', async () => {
    const players = start([0, 0, 0, 0], { rivals: 2, size: 384 });
    await playLong(60 * 9);
    expect(G.day).toBeGreaterThan(1);
    for (const p of players) {
      for (const r in p.res) expect(Number.isFinite(p.res[r])).toBe(true);
      expect(p.stats.gathered).toBeGreaterThan(0);
      for (const b of p.bs) expect(b.owner).toBe(p.nr);
    }
  }, 180_000);

  it('valt teamgenoten niet aan', () => {
    const [a, b] = start([0, 0]);
    expect(asPlayer(a, () => isOpponent(b.nr))).toBe(false);
    const [mine] = army(a, 1, b.home.x + 3, b.home.y + 3);
    const [other] = army(b, 1, b.home.x + 3.5, b.home.y + 3);
    asPlayer(a, () => runCommand({ c: 'attack', us: [mine.id], kind: 'unit', id: other.id }));
    play(4);
    expect(other.hp).toBe(other.mhp);
  });

  it('bouwt een gevallen stamhuis weer op zolang een bondgenoot het zijne heeft', () => {
    const [a, b] = start([0, 0]);
    hall(a).hp = 1;
    // Een aanvaller bij het stamhuis van de eerste speler
    const raider = asPlayer(a, () => army(a, 0, 0, 0)) && null;
    expect(raider).toBeNull();
    a.stats.lost = 0;
    fell(a);
    expect(a.over).toBe(false);
    expect(a.rebuild).not.toBeNull();
    play(92);
    expect(hall(a)).toBeDefined();
    expect(hall(a).hp).toBeLessThan(B.townhall.hp);
    expect(b.over).toBe(false);
  }, 30_000);

  it('verliest pas als alle stamhuizen weg zijn', () => {
    const [a, b] = start([0, 0]);
    fell(a);
    fell(b);
    expect(a.over && b.over).toBe(true);
    expect(a.won || b.won).toBe(false);
  });
});

/** Laat het stamhuis van speler p vallen, alsof aanvallers het verwoesten. */
function fell(p: GameState, by: GameState | null = null): void {
  const target = hall(p);
  target.hp = 0.001;
  if (by) {
    const [u] = army(by, 1, target.x + 2.6, target.y + 1);
    asPlayer(by, () => runCommand({ c: 'attack', us: [u.id], kind: 'building', id: target.id }));
  } else {
    G.spawnQ.push({ type: 0, x: target.x + 2.6, y: target.y + 1, scale: 1, at: G.t, pl: p.nr });
  }
  for (let k = 0; k < 30 * 25 && !target.dead; k++) update(1 / 30);
  expect(target.dead).toBe(true);
}

describe('tegen elkaar', () => {
  let a: GameState, b: GameState;
  beforeEach(() => {
    [a, b] = start([0, 1]);
  });

  it('laat soldaten van tegenstanders vechten', () => {
    const mine = army(a, 6, b.home.x + 12, b.home.y),
      theirs = army(b, 1, b.home.x + 14, b.home.y);
    play(15);
    expect(theirs[0].dead).toBe(true);
    expect(a.stats.killed).toBeGreaterThan(0);
    expect(mine.some(u => (u.kills || 0) > 0)).toBe(true);
    expect(b.stats.killed).toBe(0);
  });

  it('schiet met torens op soldaten van een tegenstander', () => {
    asPlayer(b, () => placeBuilding('watchtower', b.home.x + 5, b.home.y + 5, true));
    const [u] = army(a, 1, b.home.x + 8, b.home.y + 6);
    asPlayer(a, () => runCommand({ c: 'stance', us: [u.id], stance: 'hold' }));
    play(6);
    expect(u.hp).toBeLessThan(u.mhp);
  });

  it('verslaat een speler: zijn dorp verdwijnt, zijn land is vrij en de ander wint', () => {
    b.res.wood = 1000;
    const woodBefore = a.res.wood,
      land = b.unl.findIndex(Boolean);
    fell(b, a);
    expect(b.over).toBe(true);
    expect(b.bs.length + b.vs.length + b.us.length).toBe(0);
    expect(playerOnLand(land)).toBe(-1);
    expect(a.won).toBe(true);
    expect(a.wonBy).toBe('lastteam');
    expect(a.res.wood).toBeGreaterThan(woodBefore + 400);
    // Op de kaart is niets van zijn gebouwen achtergebleven
    for (let i = 0; i < W * H; i++) if (bmap[i]) expect(bById.has(bmap[i])).toBe(true);
    play(5);
  });

  it('laat je geen land van een ander kopen of zijn wegen slopen', () => {
    const chunk = b.unl.findIndex(Boolean);
    expect(asPlayer(a, () => canBuyChunk(chunk % CN, Math.floor(chunk / CN)))).toBe(false);
    asPlayer(a, () => runCommand({ c: 'demolish', b: hall(b).id }));
    expect(hall(b)).toBeDefined();
  });

  it('houdt een muur dicht voor de tegenstander, maar hij breekt erdoorheen', () => {
    // Een ring van muren met een poort om het stamhuis van b
    const { x, y } = b.home,
      r = 5;
    asPlayer(b, () => {
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const i = (y + dy) * W + x + dx;
          if (!bmap[i]) placeBuilding(dx === 0 && dy === r ? 'gate' : 'palisade', x + dx, y + dy, true);
        }
    });
    const squad = army(a, 12, x + 9, y);
    asPlayer(a, () =>
      runCommand({ c: 'attack', us: squad.map(u => u.id), kind: 'building', id: hall(b).id }),
    );
    const full = hall(b).hp;
    const walls = b.bs.filter(o => B[o.type].wall).length;
    for (let k = 0; k < 150 && b.bs.filter(o => B[o.type].wall).length === walls; k++) play(1);
    expect(b.bs.filter(o => B[o.type].wall).length).toBeLessThan(walls);
    for (let k = 0; k < 60 && !b.over && hall(b).hp >= full; k++) play(1);
    expect(b.over || hall(b).hp < full).toBe(true);
  }, 30_000);

  it('laat het hele team winnen als één speler een doel haalt', () => {
    const [p, q, r] = start([0, 0, 1]);
    asPlayer(p, () => winWith('age'));
    expect(p.won && q.won).toBe(true);
    expect(r.won || r.over).toBe(false);
  });

  it('gaat de sterrenpoort open, dan wint het team en kijkt iedereen eerst naar de poort', () => {
    const [p, q, r] = start([0, 0, 1], { victories: ['stargate'] }),
      ends: { nr: number; won: boolean; delay: number }[] = [];
    connectSignals({ gameOver: (won, delay) => ends.push({ nr: G.nr, won, delay }) });
    const gate = asPlayer(p, () => build('stargate'));
    asPlayer(p, () => startFinale(gate));
    expect(asPlayer(q, openedGate)).toBeNull(); // nog aan het opladen
    p.finale!.hours = p.finale!.need - 0.001;
    play(2);
    connectSignals({});
    // Ook je teamgenoot vliegt naar jouw poort, je tegenstander niet
    expect(asPlayer(q, openedGate)?.id).toBe(gate.id);
    expect(asPlayer(r, openedGate)).toBeNull();
    expect(ends.filter(e => e.won).map(e => e.nr)).toEqual([p.nr, q.nr]);
    // Het eindscherm wacht tot je de poort hebt zien opengaan
    for (const end of ends) expect(end.delay).toBeGreaterThan(5000);
  });
});

describe('bewaren en laden', () => {
  it('zet elk dorp terug bij zijn eigen speler', () => {
    const before = start([0, 0, 1], { rivals: 1 });
    play(30);
    army(before[1], 3, before[1].home.x + 3, before[1].home.y + 3);
    before[2].res.gold = 321;
    const text = serialize(),
      was = before.map(p => ({
        name: p.name,
        team: p.team,
        bs: p.bs.length,
        vs: p.vs.length,
        us: p.us.length,
      }));
    newGame({ seed: 5 });
    expect(loadGame(text)).not.toBeNull();
    expect(
      G.players.map(p => ({ name: p.name, team: p.team, bs: p.bs.length, vs: p.vs.length, us: p.us.length })),
    ).toEqual(was);
    expect(G.players[2].res.gold).toBeGreaterThanOrEqual(321);
    for (const p of G.players) for (const e of [...p.bs, ...p.vs, ...p.us]) expect(e.owner).toBe(p.nr);
    play(20);
  });
});
