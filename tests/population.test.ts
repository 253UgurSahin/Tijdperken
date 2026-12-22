// Hoeveel mensen er in een dorp passen, wanneer het stamhuis vanzelf traint, en wanneer er genoeg voorraad is.
import { beforeEach, describe, expect, it } from 'vitest';
import { AGE_UP } from '../src/data/ages';
import { B } from '../src/data/buildings';
import { ENOUGH_WITHOUT_WORK, MOST_PEOPLE, villagersFor } from '../src/data/population';
import { SCENARIOS } from '../src/data/scenarios';
import { computeAvail, computeCaches, wanted } from '../src/game/caches';
import { runCommand } from '../src/game/commands';
import { waitReason } from '../src/game/economy';
import { popCap, popNow, spawnUnit, spawnVillager } from '../src/game/entities';
import {
  needsHouse,
  noRoomText,
  nothingToDo,
  villagersToCome,
  wantsVillager,
  whyNoTraining,
} from '../src/game/population';
import { loadGame, serialize } from '../src/game/save';
import { G, newGame } from '../src/game/state';
import { build, play, playUntil } from './help/village';

/** Dorpelingen erbij tot er n zijn, naast het stamhuis. */
function people(n: number): void {
  while (G.vs.length < n) spawnVillager(G.home.x + 1 + (G.vs.length % 9) * 0.3, G.home.y + 3.5);
}
/** Zet er woningen bij tot er plek is voor minstens n mensen. */
function homesFor(n: number): void {
  G.age = 8;
  while (popCap() < n) build('arcology', 6);
}
const stock = (n: number) => {
  for (const res in G.res) G.res[res] = n;
};

beforeEach(() => {
  newGame({ seed: 1234, size: 256, rivals: 0 });
  G.peaceful = true;
  G.day = 2;
  G.clock = 8;
  stock(400);
  computeCaches();
  computeAvail();
});

describe('hoogstens 200 inwoners', () => {
  it('meer woningen dan nodig geven niet meer plek, en het spel zegt waarom er niemand bij kan', () => {
    homesFor(MOST_PEOPLE);
    build('arcology', 6);
    expect(popCap()).toBe(MOST_PEOPLE);
    people(MOST_PEOPLE);
    expect(noRoomText()).toBe('Je dorp is vol: hoogstens 200 inwoners');
    expect(needsHouse()).toBe(false);
  });

  it('met te weinig woningen zegt het spel dat je er een moet bouwen', () => {
    people(popCap());
    expect(noRoomText()).toBe('Geen plek: bouw eerst een woning');
    expect(needsHouse()).toBe(true);
  });

  it('soldaten tellen mee, en een kazerne wacht als het dorp vol is', () => {
    homesFor(MOST_PEOPLE);
    for (let k = 0; k < 3; k++) build('arcology', 6); // (huizen zonder weg geven straks minder plek)
    const barracks = build('barracks', 6);
    barracks.roadFree = true; // (anders is het pad de eerste reden die je ziet)
    people(MOST_PEOPLE - 1);
    spawnUnit('spear', G.home.x + 4, G.home.y + 4);
    expect(popNow()).toBe(MOST_PEOPLE);
    barracks.q.push('spear');
    play(1);
    expect(barracks.q.length).toBe(1);
    expect(barracks.blocked).toBe(true);
    expect(waitReason(barracks)).toContain('hoogstens 200');
  });

  it('in een oud spel met meer inwoners gaat niemand weg, er komt alleen niemand meer bij', () => {
    homesFor(MOST_PEOPLE);
    people(MOST_PEOPLE + 40);
    stock(9000);
    loadGame(serialize());
    expect(G.vs.length).toBe(MOST_PEOPLE + 40);
    play(20);
    expect(G.vs.length).toBe(MOST_PEOPLE + 40);
  });

  it('geen enkel tijdperk of uitdaging vraagt meer mensen dan er in een dorp passen', () => {
    for (const up of AGE_UP) if (up) expect(up.pop).toBeLessThanOrEqual(MOST_PEOPLE / 2);
    for (const s of SCENARIOS) if (s.goal.type === 'pop') expect(s.goal.value).toBeLessThan(MOST_PEOPLE / 2);
  });
});

describe('vanzelf trainen', () => {
  it('zonder kazerne vult het stamhuis alle plekken, met een kazerne blijft een kwart vrij', () => {
    expect(villagersFor(40, false)).toBe(40);
    expect(villagersFor(40, true)).toBe(30);
  });

  it('traint door tot er alleen nog plek voor soldaten is', () => {
    for (let k = 0; k < 6; k++) build('hut', 5);
    build('barracks', 7);
    G.age = 1;
    // (het aantal plekken verandert mee met hoe welvarend de huizen zijn)
    const most = () => villagersFor(popCap(), true);
    // (genoeg te doen: er is van alles nodig, en eten is er genoeg om te trainen)
    const busy = () => {
      stock(0);
      G.res.food = 2000;
      return G.vs.length >= most();
    };
    expect(playUntil(busy, 300)).toBe(true);
    playUntil(() => busy() && false, 30);
    expect(G.vs.length).toBe(most());
    expect(popCap() - popNow()).toBeGreaterThan(3);
    expect(villagersToCome()).toBe(0);
    expect(whyNoTraining()).toContain('plekken vrij voor soldaten');
  });

  it('wat je zelf vraagt, komt er altijd bij zolang er plek is', () => {
    build('barracks', 7);
    build('hut', 5);
    people(villagersFor(popCap(), true));
    G.age = 1;
    const before = G.vs.length;
    G.autoTrain = false;
    runCommand({ c: 'trainVillager' });
    playUntil(() => G.vs.length > before, 30);
    expect(G.vs.length).toBe(before + 1);
  });

  it('vraagt het volgende tijdperk meer mensen, dan gaat dat voor op plek voor soldaten', () => {
    build('barracks', 7);
    build('hut', 5);
    G.age = 0;
    const needed = AGE_UP[1]!.pop;
    G.vs.length = 5;
    expect(popCap()).toBe(needed);
    expect(villagersFor(needed, true)).toBeLessThan(needed);
    expect(villagersToCome()).toBe(needed - 5);
  });

  it('stopt als er geen werk is voor de mensen die er al zijn', () => {
    for (let k = 0; k < 4; k++) build('hut', 5);
    people(AGE_UP[1]!.pop); // (genoeg voor de Bronstijd)
    expect(wantsVillager()).toBe(true);
    G.vs.slice(0, ENOUGH_WITHOUT_WORK).forEach(v => {
      v.state = 'idle';
      v.on = 'rest';
    });
    expect(nothingToDo()).toBe(true);
    expect(wantsVillager()).toBe(false);
    expect(whyNoTraining()).toContain('geen werk');
    // Maar als het volgende tijdperk meer mensen vraagt, gaat het toch door: anders kom je er nooit
    G.age = 1;
    expect(wantsVillager()).toBe(true);
  });

  it('raadt op tijd een woning aan, ook als de laatste plekken voor soldaten zijn', () => {
    build('barracks', 7);
    for (let k = 0; k < 6; k++) build('hut', 5);
    G.age = 1;
    people(villagersFor(popCap(), true) - 1);
    expect(popCap() - popNow()).toBeGreaterThan(3);
    expect(needsHouse()).toBe(true);
  });
});

describe('genoeg is genoeg', () => {
  it('van wat er ruim genoeg is, haalt niemand uit zichzelf nog meer', () => {
    build('farm', 5);
    G.autoTrain = false;
    stock(100);
    computeCaches();
    G.res.food = wanted.food * 3 + 50;
    play(60);
    expect(G.vs.some(v => v.res === 'food' && v.state === 'gather')).toBe(false);
    expect(G.vs.some(v => v.res === 'wood' || v.res === 'stone')).toBe(true);
  });

  it('is er van alles ruim genoeg, dan heeft iedereen vrij en komt er ook niemand bij', () => {
    build('campfire', 5);
    for (let k = 0; k < 4; k++) build('hut', 7);
    people(AGE_UP[1]!.pop);
    stock(50000);
    play(20); // (wie al in opleiding was, komt er nog bij)
    const before = G.vs.length;
    play(40);
    expect(G.vs.every(v => v.on === 'rest')).toBe(true);
    expect(G.vs.length).toBe(before);
    // En zodra er weer iets op is, gaan ze meteen aan het werk
    G.res.wood = 0;
    play(5);
    expect(G.vs.some(v => v.on !== 'rest')).toBe(true);
  });

  it('een vaste taak gaat altijd door, hoeveel er ook ligt', () => {
    stock(50000);
    runCommand({ c: 'job', vs: [G.vs[0].id], job: 'wood' });
    const before = G.res.wood;
    play(90);
    expect(G.res.wood).toBeGreaterThan(before);
  });
});

it('elke woning past nog in een vol dorp: geen enkele geeft meer plek dan de grens', () => {
  for (const d of Object.values(B)) if (d.pop) expect(d.pop).toBeLessThan(MOST_PEOPLE);
});
