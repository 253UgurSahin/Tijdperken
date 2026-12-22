import type { GameState, Meteor } from '../types';
// Meteorieten: af en toe slaat er een in. Rond de krater liggen daarna nieuwe ertsen,
// vooral van grondstoffen die bij jou schaars of op zijn. Zo raakt de wereld nooit helemaal leeg.
import { store } from '../core/store';
import { CN, CS, W } from '../config';
import { dayLength } from './events';
import { B } from '../data/buildings';
import { NI, NODES } from '../data/nodes';
import { RES } from '../data/resources';
import { avail, computeAvail } from './caches';
import { boom, burst } from './fx';
import { compass } from './military';
import { allBuildings, anyOf, asEach, asPlayer, livingPlayers } from './players';
import { G } from './state';
import { add, mul } from './bonus';
import { hasRule } from './mods';
import { bMaxHp } from './upgrades';
import { clamp, dist } from '../util/math';
import {
  amt,
  bmap,
  ground,
  inb,
  isUnl,
  markGroundDirty,
  node,
  nodeLists,
  passable,
  road,
  unreach,
} from '../world/world';
import { note, out, sfx, toast } from './signals';

const WARNING = 14; // seconden tussen de waarschuwing en de inslag
const FALL = 3.5; // de laatste seconden is de vuurbal te zien
const FIRST_DAY = 3; // eerste meteoriet niet vóór deze dag

// Welke ertsen een meteoriet kan brengen (bomen, struiken, zand en olie niet)
const METEOR_ORES = ['rock', 'copper', 'tin', 'iron', 'gold', 'coal', 'lithium', 'starmetal'];

/** Elke speltik: plan de volgende meteoriet, tel af en laat hem inslaan. */
export function updateMeteors(dt: number): void {
  if (G.nextMeteor == null) {
    // Met de spelregel Meteorietenregen valt de eerste al op dag 1
    const firstDay = hasRule('meteorShower') ? 1 : FIRST_DAY;
    G.nextMeteor = (firstDay - 1) * dayLength() + dayLength() * (0.5 + Math.random());
  }
  const living = livingPlayers();
  // In het Sterrentijdperk is sterrenmetaal nodig: de eerste meteoriet komt dan snel
  if (!G.starMeteor && living.some(p => p.age >= 8)) {
    G.starMeteor = true;
    G.nextMeteor = Math.min(G.nextMeteor, G.t + 20);
  }
  const m = G.meteor;
  if (!m) {
    // Samen komt hij elke keer bij iemand anders neer
    if (G.t >= G.nextMeteor && living.length) asPlayer(anyOf(living)!, announce);
    return;
  }
  m.t -= dt;
  if (m.t <= FALL && !m.falling) {
    m.falling = true;
    asEach(nearPlayers(m), () => sfx('meteor'));
  }
  if (m.t <= 0) asPlayer(G.players[m.pl ?? 0], () => impact(m));
}

// Zo dichtbij (in tegels vanaf je stamhuis) merk je een meteoriet die bij een ander neerkomt
const NOTICE = 55;
/** Wie deze meteoriet merkt: bij wie hij neerkomt, en wie daar dichtbij woont. */
const nearPlayers = (m: Meteor): GameState[] =>
  livingPlayers().filter(p => p.nr === (m.pl ?? 0) || dist(p.home.x, p.home.y, m.x, m.y) < NOTICE);

/** Kies een plek bij de speler die aan de beurt is, en waarschuw. */
function announce() {
  const spot = pickSpot();
  // Volgende: sneller als er grondstoffen op zijn, anders na 1,5 tot 3 dagen
  const scarce = scarceOres().length;
  const wait = scarce ? 1 + Math.random() : 1.5 + Math.random() * 1.5;
  // Sterrentijdperk: vaker. Bonussen (zoals Sterrenkaarten) maken het nog vaker.
  const often = (G.age >= 8 ? 0.6 : 1) / mul('meteor.rate');
  // Met meer spelers vallen er meer: ieder krijgt er zo ongeveer evenveel als iemand die alleen speelt
  G.nextMeteor = G.t + (dayLength() * wait * often) / livingPlayers().length;
  if (!spot) return;
  G.meteor = { x: spot[0] + 0.5, y: spot[1] + 0.5, t: WARNING, falling: false, pl: G.nr };
  asEach(nearPlayers(G.meteor), () => {
    store.notePos = [spot[0], spot[1]];
    toast(
      `Een vallende ster! Over ${WARNING} seconden slaat een meteoriet in, in het ${compass(spot[0], spot[1])}.`,
      'age',
    );
    sfx('alarm');
  });
}

/**
 * Een plek op land, liefst net binnen of vlak naast je gebied, en niet op het stamhuis.
 * Met het Ruimtestation (bonus 'meteor.aim') valt hij in je eigen land, en niet op je gebouwen.
 */
function pickSpot() {
  if (add('meteor.aim') > 0) {
    const aimed = aimedSpot();
    if (aimed) return aimed;
  }
  for (let tries = 0; tries < 400; tries++) {
    const a = Math.random() * Math.PI * 2,
      r = 8 + Math.random() * (14 + G.unl.filter(Boolean).length * 1.2),
      x = Math.round(G.home.x + Math.cos(a) * r),
      y = Math.round(G.home.y + Math.sin(a) * r);
    if (!inb(x - 4, y - 4) || !inb(x + 4, y + 4)) continue;
    if (!passable(y * W + x)) continue;
    if (allBuildings().some(b => b.type === 'townhall' && dist(x, y, b.x + 1, b.y + 1) < 7)) continue;
    // Liever bij jouw land: buiten je gebied slaagt alleen een deel van de pogingen
    if (!isUnl(x, y) && Math.random() < 0.5) continue;
    return [x, y];
  }
  return null;
}

// Een vrije plek in je eigen land, ver genoeg van al je gebouwen zodat er niets beschadigd raakt
function aimedSpot() {
  const mine = [];
  for (let c = 0; c < CN * CN; c++) if (G.unl[c]) mine.push(c);
  for (let tries = 0; tries < 400 && mine.length; tries++) {
    const c = mine[(Math.random() * mine.length) | 0];
    const x = (c % CN) * CS + 3 + ((Math.random() * (CS - 6)) | 0),
      y = Math.floor(c / CN) * CS + 3 + ((Math.random() * (CS - 6)) | 0);
    if (!inb(x - 4, y - 4) || !inb(x + 4, y + 4) || !passable(y * W + x)) continue;
    const near = G.bs.some(b => {
      const s = B[b.type].size;
      return dist(b.x + s / 2, b.y + s / 2, x, y) < 4 + s / 2;
    });
    if (!near) return [x, y];
  }
  return null;
}

/** Ertsen van dit tijdperk die nu niet in je gebied te vinden zijn. */
function scarceOres() {
  return METEOR_ORES.filter(k => NODES[NI[k]].age <= G.age && !avail[NODES[NI[k]].res]);
}

/** Kies de ertsen voor deze meteoriet: schaarse eerst, anders wat je het minst hebt. */
function pickOres() {
  const usable = METEOR_ORES.filter(k => NODES[NI[k]].age <= G.age);
  const scarce = scarceOres();
  const byStock = [...usable].sort((a, b) => G.res[NODES[NI[a]].res] - G.res[NODES[NI[b]].res]);
  // In het Sterrentijdperk is sterrenmetaal altijd de hoofdzaak
  const first =
    G.age >= 8 ? 'starmetal' : scarce.length ? scarce[(Math.random() * scarce.length) | 0] : byStock[0];
  const second = byStock.find(k => k !== first) || 'rock';
  return [first, second];
}

/** Verschroeide grond rond een inslag op (cx, cy). Ook je browser doet dit, als je samen speelt (net/replica.ts). */
export function scorch(cx: number, cy: number): void {
  for (let y = cy - 3; y <= cy + 3; y++)
    for (let x = cx - 3; x <= cx + 3; x++) {
      const d = dist(x, y, cx, cy);
      if (!inb(x, y) || d > 3) continue;
      const i = (y * W + x) * 3,
        dark = clamp(1 - d / 3.2, 0, 1) * 0.6;
      for (let c = 0; c < 3; c++) ground[i + c] = ground[i + c] * (1 - dark) + [52, 40, 34][c] * dark;
      markGroundDirty(x, y);
    }
}

function impact(m: Meteor) {
  G.meteor = null;
  const witnesses = nearPlayers(m);
  const cx = Math.floor(m.x),
    cy = Math.floor(m.y);
  // Klap: explosie, rook en een schudden van het scherm
  boom(m.x, m.y, 2.6, 0.6);
  for (let k = 0; k < 8; k++)
    burst(m.x + (Math.random() - 0.5) * 3, m.y + (Math.random() - 0.5) * 3, '#5a4a3a');
  asEach(witnesses, () => {
    G.stats.meteors++;
    out.shake(0.8);
    sfx('boom');
  });

  // Gebouwen vlakbij raken beschadigd, maar storten niet in
  asEach(G.players, () => {
    for (const b of G.bs) {
      const s = B[b.type].size;
      if (dist(b.x + s / 2, b.y + s / 2, m.x, m.y) < 2.5 + s / 2) {
        b.hp = Math.max(1, b.hp - bMaxHp(b) * 0.4);
        b.flash = 0.4;
      }
    }
  });

  // De krater: wat er stond is weg, en de grond is verschroeid
  for (let y = cy - 3; y <= cy + 3; y++)
    for (let x = cx - 3; x <= cx + 3; x++) {
      if (!inb(x, y)) continue;
      const d = dist(x, y, cx, cy),
        i = y * W + x;
      if (d > 3) continue;
      if (d < 1.5 && !bmap[i]) node[i] = 0;
    }
  scorch(cx, cy);

  // Nieuwe ertsen in een ring rond de krater
  const [main, extra] = pickOres();
  let placed = 0;
  for (let y = cy - 5; y <= cy + 5; y++)
    for (let x = cx - 5; x <= cx + 5; x++) {
      const d = dist(x, y, cx, cy);
      if (d < 1.5 || d > 5 || !inb(x, y)) continue;
      const i = y * W + x;
      if (!passable(i) || bmap[i] || road[i] || node[i]) continue;
      const chance = (d < 3.5 ? 0.55 : 0.25) * mul('meteor.ore');
      if (Math.random() > chance) continue;
      const k = d < 3.5 ? main : Math.random() < 0.6 ? extra : 'rock';
      const t = NI[k];
      node[i] = t;
      amt[i] = Math.round(NODES[t].amt[1] * 1.4);
      unreach[i] = 0;
      nodeLists[t].push(i);
      placed++;
    }
  const names = [...new Set([main, extra].map(k => RES[NODES[NI[k]].res].n.toLowerCase()))];
  asEach(witnesses, () => {
    computeAvail();
    store.uiDirty = true;
    store.notePos = [cx, cy];
    toast(
      placed
        ? `Inslag! Rond de krater ligt nu nieuwe ${names.join(' en ')}${isUnl(cx, cy) ? '' : ' (buiten je gebied: breid uit om erbij te kunnen)'}.`
        : 'Inslag! De meteoriet viel op een kale plek.',
      'good',
    );
    note(`Meteoriet ingeslagen: nieuwe ${RES[NODES[NI[main]].res].n.toLowerCase()}.`, 'good');
  });
}

// Hoogte en positie van de vallende vuurbal, voor de weergave (null als er niets valt)
export function meteorPosition(): { x: number; y: number; h: number; k: number } | null {
  const m = G.meteor;
  if (!m || m.t > FALL) return null;
  const k = 1 - m.t / FALL; // 0 = net zichtbaar, 1 = inslag
  return { x: m.x + (1 - k) * 10, y: m.y - (1 - k) * 10, h: (1 - k) * 20, k };
}
