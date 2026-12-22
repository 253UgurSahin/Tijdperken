// Als een stamhuis valt. Alleen: dan is het spel verloren. Samen: zolang een bondgenoot zijn stamhuis nog heeft,
// bouwen zij dat van jou weer op. Pas als alle stamhuizen van een team tegelijk weg zijn, ligt dat team eruit.
import type { Building, GameState } from '../types';
import { B } from '../data/buildings';
import { LAST_TEAM } from '../data/victories';
import { CN, W } from '../config';
import { bmap, passable, setBlk } from '../world/world';
import { computeAvail } from './caches';
import { gain } from './economy';
import { placeBuilding } from './entities';
import { burst, fxRing } from './fx';
import { sendHome } from './military';
import { NOBODY, asEach, asPlayer, livingTeams, manyPlayers, teamPlayers } from './players';
import { note, out, sfx, toast } from './signals';
import { G, bById } from './state';
import { noteMates, tellAll } from './tell';
import { layStartRoads } from './roads';
import { winWith } from './victory';
import { refreshWonders } from './wonders';

/** Zoveel seconden duurt het tot je bondgenoten een gevallen stamhuis weer hebben opgebouwd. */
export const REBUILD_TIME = 90;
// Met zoveel van zijn levens komt het terug
const REBUILD_HEALTH = 0.5;
// Dit deel van de voorraad gaat naar wie een team verslaat
const LOOT_SHARE = 0.5;

const hallOf = (player: GameState): Building | undefined => player.bs.find(b => b.type === 'townhall');

/** Het stamhuis `hall` van wie aan de beurt is, is net verwoest. `side`: door welke speler (of NOBODY). */
export function hallFell(hall: Building, side: number): void {
  if (!manyPlayers()) {
    G.over = true;
    out.gameOver(false, 900);
    return;
  }
  if (teamPlayers().some(hallOf)) {
    G.rebuild = { at: G.t + REBUILD_TIME, x: hall.x, y: hall.y };
    toast(`Je stamhuis is gevallen! Je bondgenoten bouwen het in ${REBUILD_TIME} seconden weer op.`, 'bad');
    sfx('alarm');
    noteMates(`Het stamhuis van ${G.name} is gevallen. Bescherm dat van jullie: dan komt het terug.`, 'bad', [
      hall.x + 1,
      hall.y + 1,
    ]);
    return;
  }
  teamFell(G.team, side);
}

/** Is het tijd, dan staat het stamhuis er weer (elke speltik, voor wie aan de beurt is). */
export function rebuildHall(): void {
  if (!G.rebuild || G.t < G.rebuild.at) return;
  const spot = freeSpot(G.rebuild.x, G.rebuild.y);
  G.rebuild = null;
  const hall = placeBuilding('townhall', spot.x, spot.y, true);
  hall.hp *= REBUILD_HEALTH;
  layStartRoads(hall);
  fxRing(hall.x + 1, hall.y + 1, '#ffffff');
  toast('Je stamhuis staat er weer, dankzij je bondgenoten.', 'good');
  sfx('done');
}

/** De oude plek, of als daar intussen iets staat de dichtstbijzijnde vrije plek op je eigen land. */
function freeSpot(x: number, y: number): { x: number; y: number } {
  const free = (tx: number, ty: number) => {
    for (let dy = 0; dy < 2; dy++)
      for (let dx = 0; dx < 2; dx++) {
        const i = (ty + dy) * W + tx + dx;
        if (tx + dx >= W || ty + dy >= W || !passable(i) || bmap[i]) return false;
        if (!G.unl[((ty + dy) >> 4) * CN + ((tx + dx) >> 4)]) return false;
      }
    return true;
  };
  for (let r = 0; r < 24; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++)
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && x + dx >= 0 && y + dy >= 0 && free(x + dx, y + dy))
          return { x: x + dx, y: y + dy };
  return { x, y };
}

/** Alle stamhuizen van dit team zijn weg: het ligt eruit. Hun land komt vrij; de buit is voor wie het deed. */
function teamFell(team: number, side: number): void {
  const losers = teamPlayers(team),
    names = losers.map(p => p.name).join(' en ');
  const loot: Record<string, number> = {};
  asEach(losers, () => {
    for (const k in G.res) {
      loot[k] = (loot[k] || 0) + Math.floor(G.res[k] * LOOT_SHARE);
      G.res[k] = 0;
    }
    ruin();
    G.over = true;
    G.rebuild = null;
    out.gameOver(false, 900);
  });
  refreshWonders();
  sendHome(losers.map(p => p.nr)); // wie hen aanviel, heeft hier niets meer te zoeken
  tellAll(losers.length > 1 ? `${names} liggen eruit.` : `${names} ligt eruit.`, 'age');
  if (side !== NOBODY)
    asPlayer(G.players[side], () => {
      gain(loot);
      note(`Je krijgt de helft van de voorraad van ${names}.`, 'good');
    });
  // Is er nog maar één team over (en waren het er meer), dan heeft dat gewonnen
  const left = livingTeams();
  if (left.length === 1) asPlayer(teamPlayers(left[0])[0], () => winWith(LAST_TEAM));
}

/** Het dorp van wie aan de beurt is stort in: gebouwen, volk en leger verdwijnen en het land is weer vrij. */
function ruin(): void {
  for (const b of G.bs) {
    const d = B[b.type];
    b.dead = true;
    setBlk(b, false);
    for (let dy = 0; dy < d.size; dy++)
      for (let dx = 0; dx < d.size; dx++) bmap[(b.y + dy) * W + b.x + dx] = 0;
    bById.delete(b.id);
    if (!d.wall) burst(b.x + d.size / 2, b.y + d.size / 2, '#8a7a62');
  }
  for (const e of [...G.us, ...G.vs]) e.dead = true;
  G.bs = [];
  G.us = [];
  G.vs = [];
  G.unl.fill(0);
  computeAvail();
}
