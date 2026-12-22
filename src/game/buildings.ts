import type { Building, Cost } from '../types';
// Wat gebouwen elke tik doen: produceren, trainen, stroom maken.
import { store } from '../core/store';
import { W } from '../config';
import { B } from '../data/buildings';
import { NI } from '../data/nodes';
import { UNITS } from '../data/units';
import { adjustPowerSup, genPower, goal, powerDem, powerRatio, powerSup } from './caches';
import { gain, has, pay } from './economy';
import { popCap, popNow, spawnUnit, spawnVillager, trainCost } from './entities';
import { placeFor } from './formation';
import { burn } from './fire';
import { floater } from './fx';
import { giveOrder } from './orders';
import { wantsVillager } from './population';
import { G } from './state';
import { mul } from './bonus';
import { bRate, lvlOf, towerDamage } from './upgrades';
import { towerUpdate } from './towers';
import { roadRate } from './roads';
import { out } from './signals';
// Elders importeren ze towerDamage nog uit dit bestand
export { towerDamage };
import { amt, node } from '../world/world';

/** Na elke ronde staat b.act van een fabriek hierop; daarna telt hij af (de tekening leest dit ook, voor de rook). */
export const CONV_ACT = 1.2;

export function bUpdate(b: Building, dt: number): void {
  if (b.flash) b.flash -= dt; // de treffer-flits loopt af (zie hit in military.ts)
  if (!b.done) return;
  if (b.fire) burn(b, dt);
  const d = B[b.type],
    pr = d.power ? powerRatio : 1;
  b.act -= dt;
  // Een fabriek pauzeert vanzelf als er genoeg is van wat hij maakt (b.plenty, zie game/caches.ts)
  if (d.conv && b.on && !b.plenty) {
    const mill = b.type === 'windmill' || b.type === 'powdermill' ? mul('mill.speed') : 1;
    // Zonder weg werkt hij maar op een derde, aan klinkers of asfalt juist sneller (zie game/roads.ts)
    b.ct += dt * pr * bRate(b) * roadRate(b) * mill * mul('conv.speed');
    if (b.ct >= d.conv.t) {
      // Wat het volgende tijdperk kost, gebruikt hij niet: dat bewaart hij (b.saving)
      b.saving = keptForGoal(d.conv.in);
      if (has(d.conv.in) && !b.saving) {
        pay(d.conv.in);
        gain(d.conv.out);
        out.flow(b.id, d.conv.in, d.conv.out); // alleen voor de karren op de weg (zie game/carts.ts)
        b.ct = 0;
        b.act = CONV_ACT;
        b.starved = false;
      } else {
        b.ct = d.conv.t;
        b.starved = !has(d.conv.in);
      }
    }
  } else if (d.conv && b.plenty) {
    b.starved = false;
    b.saving = '';
  }
  if (d.gen) {
    if (!b.on) b.run = false;
    else if (d.gen.solar) b.run = true;
    else {
      // Een centrale zonder zonlicht heeft altijd een stooktijd (t) en brandstof (in), zie data/buildings
      b.gt += dt;
      if (b.gt >= d.gen.t!) {
        b.gt = 0;
        // Alleen stoken als de stroom echt nodig is: overbodige centrales staan stil en sparen brandstof
        const needed = powerSup - (b.run ? genPower(b) : 0) < powerDem;
        const wasRunning = b.run;
        if (needed && has(d.gen.in!)) {
          pay(d.gen.in!);
          out.flow(b.id, d.gen.in!, {});
          b.run = true;
          b.act = d.gen.t!;
        } else b.run = false;
        // Meteen doorgeven: anders beslissen twee centrales in dezelfde tik allebei hetzelfde en gaan ze
        // om de beurt samen aan en uit
        if (b.run !== wasRunning) adjustPowerSup((b.run ? 1 : -1) * genPower(b));
      }
    }
  }
  // Ook een pomp pauzeert als er genoeg olie is: zo raakt de bron niet voor niets leeg
  if (d.pump && b.on && !b.plenty) {
    const i = b.y * W + b.x;
    if (node[i] === NI.oil && amt[i] > 0) {
      b.ct += dt * pr * bRate(b) * roadRate(b) * mul('conv.speed');
      if (b.ct >= d.pump.t) {
        b.ct = 0;
        amt[i]--;
        G.res.oil++;
        out.flow(b.id, {}, { oil: 1 });
        b.act = 1;
      }
    }
  }
  if (d.def) towerUpdate(b, dt, pr);
  if (d.train && b.q.length) {
    const U = UNITS[b.q[0]];
    b.blocked = popNow() >= popCap();
    if (!b.blocked) {
      b.qt += dt * pr * (1 + 0.2 * lvlOf(b)) * roadRate(b) * mul('train.speed');
      if (b.qt >= U.t) {
        b.qt = 0;
        const k = b.q.shift()!,
          s = d.size,
          u = spawnUnit(k, b.x + s / 2, b.y + s + 0.4);
        const rp = b.rally || {
          x: b.x + s / 2 + (Math.random() - 0.5) * 2,
          y: b.y + s + 1.5 + Math.random(),
        };
        u.stance = G.stance;
        giveOrder(u, { order: 'move', ...placeFor(u, rp.x, rp.y) });
        G.stats.trained++;
        // Per soort tellen, voor de doelen (de eerste keer staat er nog niets: dan 0)
        const count = G.stats[k];
        G.stats[k] = (typeof count === 'number' ? count : 0) + 1;
        floater(u.x, u.y, UNITS[k].n, '#ffffff');
        store.uiDirty = true;
      }
    }
  }
  if (b.type === 'townhall') {
    if (!G.training) {
      const c = trainCost();
      // Wat jij vraagt gaat voor. Anders traint het vanzelf, zolang er plek en werk is (zie game/population.ts)
      const asked = G.trainQ > 0 && popNow() < popCap();
      if (asked ? G.res.food >= c : G.res.food >= c + 30 && wantsVillager()) {
        G.res.food -= c;
        G.training = true;
        G.trainT = 0;
        if (asked) G.trainQ--;
      }
    } else {
      G.trainT += dt;
      // Pas als er nog plek is komt de dorpeling eruit (intussen kan een soldaat de laatste plek hebben genomen)
      if (G.trainT >= 8 && popNow() >= popCap()) G.trainT = 8;
      else if (G.trainT >= 8) {
        G.training = false;
        const v = spawnVillager(b.x + 1, b.y + 2.3);
        G.stats.born++;
        floater(v.x, v.y, '+1 dorpeling', '#ffffff');
        store.uiDirty = true;
      }
    }
  }
  // (De rook van een werkende fabriek komt uit zijn echte schoorstenen: zie chimneySmoke in render/sync.ts)
}

/**
 * De eerste grondstof uit `input` die een fabriek bewaart voor het volgende tijdperk: hem gebruiken zou de
 * voorraad onder de kosten van dat tijdperk brengen. Leeg als hij alles mag gebruiken.
 */
function keptForGoal(input: Cost): string {
  for (const k in input) {
    const need = goal[k] || 0;
    if (need > 0 && G.res[k] >= input[k] && G.res[k] - input[k] < need) return k;
  }
  return '';
}
