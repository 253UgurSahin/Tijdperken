// Vervoer over de weg: dragers, ossenkarren, paard-en-wagens, vrachtwagens en drones die goederen brengen en halen.
// Waar ze rijden en wat ze meenemen, bepalen de spelregels (game/carts.ts); hier staat hoe dat eruitziet.
import { store } from '../../core/store';
import { LANE_OFFSET, pointOnRoute, type CartKind } from '../../data/carts';
import { carts, type Cart } from '../../game/carts';
import { G } from '../../game/state';
import { clip } from './bake';
import { HORSE_PART, OX_PART } from './beasts';
import { BEAST_AT, SEAT } from './cartshapes';
import { villagerLook, type Look } from './dress';
import { extraVillager } from './extra';
import { wear } from './fighters';
import { GOODS, goodsColour, goodsOf } from './goods';
import { MARK, mark } from './marks';
import { bits, horseCoat } from './mounts';
import { HORSE_PACE } from './riding';
import { dust, exhaust } from './shots';
import {
  METRE,
  angleTo,
  depthInView,
  drawRole,
  frame,
  moveRole,
  newMate,
  newRole,
  place,
  play,
  playMate,
  turnTo,
  type Mate,
  type Pace,
  type Role,
} from './stage';
import { clamp01, pick01, pickOne } from './vec';
import { actPorter, villagerRole } from './villagers';

/** Een voertuig met wielen: vorm, wielbeweging (zie machinerig.ts), grootte, maten in meters en lak. */
interface Wheeled {
  kind: string;
  moves: string;
  size: number;
  tall: number;
  long: number;
  paint: number[];
  pulledBy?: 'os' | 'paard';
  engine?: { back: number; high: number };
}
const VEHICLES: Record<Exclude<CartKind, 'porter' | 'drone'>, Wheeled> = {
  oxcart: {
    kind: 'kar-os',
    moves: 'oxcart',
    size: 0.78,
    tall: 2,
    long: 4.8,
    paint: [0x86653f],
    pulledBy: 'os',
  },
  wagon: {
    kind: 'kar-paard',
    moves: 'wagon',
    size: 0.78,
    tall: 2.3,
    long: 5,
    paint: [0x3f5b45, 0x6a3a2c, 0x35506a, 0x7a6236],
    pulledBy: 'paard',
  },
  truck: {
    kind: 'kar-vracht',
    moves: 'lorry',
    size: 0.8,
    tall: 2,
    long: 4,
    paint: [0x3d5a44, 0x7a2f28, 0x2f4560, 0x5a5a4a],
    engine: { back: 2, high: 0.4 },
  },
};
/** In het moderne tijdperk een nieuwere vrachtwagen. */
const MODERN: Wheeled = {
  ...VEHICLES.truck,
  kind: 'kar-truck',
  moves: 'truck',
  size: 0.76,
  tall: 2.3,
  long: 4.6,
  paint: [0xc23b2a, 0x2a6aa8, 0xe0a42a, 0xdedfda, 0x3a7a4a],
};
const OX_PACE: Pace = { slow: 'oxWalk', middle: 'oxTrot', fast: 'oxTrot', middleFrom: 2.4, fastFrom: 99 };
const OX_COATS = [0x7a4a2c, 0x8a5c38, 0x5c3a26, 0xb08a62, 0x3f2c22];
/** Zo hoog vliegt een vrachtdrone (tegels). */
const HIGH = 1.4;

const onTheRoad = new Map<number, Role>();

const plainLook = (kind: string, size: number, clothB: number, res: string): Look => ({
  kind,
  clothA: goodsColour(res),
  clothB,
  hair: 0x3a342c,
  skin: 0xc99a78,
  parts: 0,
  size,
  woman: false,
});
const wheeledFor = (kind: CartKind): Wheeled =>
  kind === 'truck' && G.age >= 6 ? MODERN : VEHICLES[kind as keyof typeof VEHICLES];

/** Een nieuwe kar op het toneel, met lading, trekdier en menner. */
function newCart(c: Cart): Role {
  const body = extraVillager(c.id * 7 + 3);
  body.x = place.x;
  body.y = place.z;
  if (c.kind === 'porter') return villagerRole(body);
  if (c.kind === 'drone') {
    const r = newRole(body, plainLook('kar-drone', 0.85, 0, c.res), '');
    wear(r.actors[0], r.look);
    return r;
  }
  const how = wheeledFor(c.kind),
    r = newRole(body, plainLook(how.kind, how.size, pickOne(how.paint, pick01(c.id * 3.1)), c.res), '');
  wear(r.actors[0], r.look);
  r.actors[0].parts = bits([GOODS[goodsOf(c.res)]]);
  if (!how.pulledBy) return r;
  const which = how.pulledBy === 'os' ? 'oxcart' : 'wagon',
    beast = newMate(how.pulledBy, [0, 0, BEAST_AT[which]]),
    driver = newMate('', SEAT[which]);
  if (how.pulledBy === 'os') {
    beast.actor.skin = pickOne(OX_COATS, pick01(c.id * 5.7));
    beast.actor.parts = bits([OX_PART.horns, OX_PART.yoke]);
  } else {
    [beast.actor.skin, beast.actor.hair] = horseCoat(c.id);
    beast.actor.parts = bits([HORSE_PART.bridle, HORSE_PART.harness]);
  }
  // (iemand in een broek: een lange rok hangt raar over de bok)
  let who = c.id * 7 + 3;
  while (villagerLook(who, G.age, 'auto').woman) who++;
  wear(driver.actor, villagerLook(who, G.age, 'auto'));
  r.mates.push(beast, driver);
  return r;
}

/** Het trekdier loopt in de maat van de weg, en draait een bocht eerder in dan de kar. */
function pull(r: Role, beast: Mate, how: Wheeled, driving: boolean, ahead: number): void {
  const pace = how.pulledBy === 'os' ? OX_PACE : HORSE_PACE,
    v = r.speed / (METRE * r.look.size),
    stand = how.pulledBy === 'os' ? 'oxStand' : 'horseStand',
    name = v < pace.middleFrom! ? pace.slow : v < pace.fastFrom! ? pace.middle : pace.fast;
  if (driving) playMate(r, beast, name, r.way / clip(name).stride, 0.25);
  else playMate(r, beast, stand, frame.time / 12 + r.e.id, 0.3);
  const bend = Math.max(-0.7, Math.min(0.7, angleTo(r.angle, ahead))),
    far = BEAST_AT[how.pulledBy === 'os' ? 'oxcart' : 'wagon'];
  beast.turn += (bend - beast.turn) * Math.min(1, frame.dt * 5);
  beast.left = Math.sin(beast.turn) * far * 0.8;
  beast.ahead = far * (0.2 + 0.8 * Math.cos(beast.turn));
}

/** Eén kar bijwerken en tekenen. `d` = hoe ver hij op zijn route is (tegels). */
function showCart(r: Role, c: Cart, d: number, depth: number): void {
  const moved = moveRole(r, 0, 0),
    size = METRE * r.look.size;
  // Uit een deur komen en naar binnen gaan: niet ineens, maar in een halve tel
  r.shown = clamp01(Math.min(d, c.len - d) / 0.35 + 0.05);
  r.way += moved / size;
  if (c.kind === 'porter') {
    actPorter(r, moved, c.res);
    mark(MARK.shade, r.x, r.z, 0.2, 0, 0.34 * r.shown, 0.02);
    drawRole(r, depth, 0);
    return;
  }
  // De richting: van een punt achter de kar naar een punt ervoor. Zo rijdt hij een bocht vloeiend.
  const back = pointOnRoute(c.route, d - 0.4, 0),
    front = pointOnRoute(c.route, d + 0.4, 0),
    next = pointOnRoute(c.route, d + 0.75, 0),
    goal =
      Math.hypot(front.x - back.x, front.y - back.y) > 0.1
        ? Math.atan2(front.x - back.x, front.y - back.y)
        : front.a;
  if (!r.onScreen) r.angle = goal;
  if (c.kind === 'drone') {
    turnTo(r, goal, 0.93);
    r.lift = (HIGH + Math.sin(frame.time * 2 + c.id) * 0.05) / size;
    play(r, r.speed > 0.8 ? 'droneFly' : 'droneHover', frame.time / 0.09 + c.id * 0.3, 0.3);
    mark(MARK.shade, r.x, r.z, 0.2, 0, 0.2 * r.shown, 0.02);
    drawRole(r, depth, 0, 1.4);
    return;
  }
  const how = wheeledFor(c.kind),
    driving = r.speed > 0.12,
    roll = how.moves + 'Roll';
  turnTo(r, goal, 0.95);
  play(r, driving ? roll : how.moves + 'Wait', driving ? r.way / clip(roll).stride : 0, 0.15);
  if (how.pulledBy) {
    pull(r, r.mates[0], how, driving, Math.atan2(next.x - r.x, next.y - r.z));
    playMate(r, r.mates[1], 'driveSit', frame.time / 8 + pick01(c.id), 0.3);
  }
  if (driving) dust(r, moved, 0.7, 0.05);
  if (how.engine && Math.random() < frame.dt * 4) exhaust(r, how.engine.back, how.engine.high);
  mark(MARK.shade, r.x, r.z, how.long * size * 0.36, 0, 0.3 * r.shown, 0.02);
  drawRole(r, depth, 0, Math.max(how.tall, how.long * 0.6));
}

/** Elk beeldje: alle karren op hun plek zetten en tekenen. */
export function showCarts(): void {
  if (!frame.dots)
    for (const c of carts) {
      // (tussen twee speltikken in; onder nul wacht hij nog binnen tot de deur vrij is)
      const d = c.prevD + (c.d - c.prevD) * store.alpha;
      if (d < 0) continue;
      const p = pointOnRoute(c.route, d, c.fly ? 0 : LANE_OFFSET);
      let r = onTheRoad.get(c.id);
      place.x = p.x;
      place.z = p.y;
      if (!r) onTheRoad.set(c.id, (r = newCart(c)));
      r.frame = frame.n;
      const depth = depthInView(p.x, c.fly ? HIGH : 0.3, p.y, 1.2);
      if (!depth) {
        r.onScreen = false;
        continue;
      }
      if (r.onScreen) {
        // Bij een bocht springt de rijbaan naar de andere kant van de weg: dat halen we rustig in
        const quick = 1 - Math.pow(0.72, frame.dt * 60);
        place.x = r.ruleX + (p.x - r.ruleX) * quick;
        place.z = r.ruleZ + (p.y - r.ruleZ) * quick;
      }
      showCart(r, c, d, depth);
      r.onScreen = true;
    }
  for (const [id, r] of onTheRoad) if (r.frame !== frame.n) onTheRoad.delete(id);
}

/** Nieuw spel: alle karren van het toneel. */
export function forgetCarts(): void {
  onTheRoad.clear();
}
