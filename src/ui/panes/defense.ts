// Paneel "Leger".
import type { Foe } from '../../types';
import { store } from '../../core/store';
import { DAYLEN } from '../../config';
import { B } from '../../data/buildings';
import { FOES, UNITS } from '../../data/units';
import { bossForAge, bossName } from '../../data/bosses';
import { FINALE_SIDES } from '../../data/finale';
import { bossComesTonight, liveBoss } from '../../game/bosses';
import { isCharging } from '../../game/finale';
import { has } from '../../game/economy';
import { isMarching, isRaider } from '../../game/military';
import { raidDirection, raidSize, specialists } from '../../game/raids';
import { dayPace } from '../../game/mods';
import { armyOutside, unitRank } from '../../game/army';
import { bestVeteran, rankName } from '../../data/army';
import { repairCost } from '../../game/repair';
import { arrivalHour, clockText } from '../../game/rivals';
import { G } from '../../game/state';
import { sel } from '../../core/sel';
import { hoursUntilRaid, nextRaid } from '../../game/time';
import { bMaxHp } from '../../game/upgrades';
import { selectArmy } from '../../input/input';
import { clearSel } from '../../input/selection';
import { centerOn } from '../../render/camera';
import { circ, portrait } from '../../render/icons';
import { costHTML } from '../format';
import { ico } from '../glyphs';
import { sigs } from '../../core/redraw';
import { setHTML } from '../header';
import { toast } from '../hud';
import { toggleBell } from '../defend';
import { CB } from '../inspector';
import { $ } from '../../util/dom';
import { dist } from '../../util/math';
import { give } from '../send';
import { sendHome } from '../../input/orders';

// Wat de aanvalskaart zegt: een aanval in je land, rivalen onderweg, of wanneer de volgende nachtelijke aanval komt
function raidCardText(raidNow: number, marching: Foe[], hrs: number | null, secs: number | null) {
  const live = liveBoss();
  // (een kampioen in het veld hoort altijd bij een tijdperk met een kampioen: zie makeBoss)
  if (raidNow && live)
    return {
      title: `${raidNow} aanvallers in je land`,
      sub: `Geleid door ${bossName(bossForAge(live.boss)!)}`,
    };
  if (raidNow) {
    // Wie er nog meedoet: zo weet je waar je op moet letten
    const roles = G.foes.filter(isRaider).flatMap(f => f.role ?? []),
      special = specialists(roles);
    return {
      title: `${raidNow} ${raidNow === 1 ? 'aanvaller' : 'aanvallers'} in je land`,
      sub: special ? `Waaronder ${special}` : 'Dorpelingen schuilen',
    };
  }
  if (marching.length) {
    const n = marching.length;
    return {
      title: `Onderweg: ${n} ${n === 1 ? 'soldaat' : 'soldaten'} van een rivaal`,
      sub: `Rond ${clockText(arrivalHour(marching))} hier · maak je leger klaar`,
    };
  }
  if (G.peaceful) return { title: 'Vredige modus', sub: 'Aanvallen staan uit' };
  // Is secs leeg, dan wordt deze titel hieronder toch vervangen
  let title = `Aanval over ${Math.ceil(secs! / 60)} min`;
  if (secs == null) title = 'Geen aanval gepland';
  // secs is alleen leeg als hrs leeg is, dus hier is hrs er zeker
  else if (hrs! <= 0.01) title = 'Aanval begint';
  // Komt er echt een kampioen mee, of komen ze tijdens de finale uit drie richtingen? Dan staat dat erbij.
  const raidDay = nextRaid()?.day;
  const boss = raidDay == null ? null : bossComesTonight(raidDay);
  const extra = (boss ? ` · met ${boss.n}` : '') + (isCharging() ? ` · uit ${FINALE_SIDES} richtingen` : '');
  // 's Avonds zien verkenners waar ze vandaan komen
  const from = raidDirection() ? ` uit het ${raidDirection()}` : '';
  const sub = `±${raidSize()} ${FOES[G.age].n.toLowerCase()}${from}${extra}${G.speed ? '' : ' · gepauzeerd'}`;
  return { title, sub };
}

// Eén regel over je veteranen (soldaten met een rang, zie game/army.ts), met de beste bij naam
function veteranLine() {
  const vets = G.us.filter(u => unitRank(u) > 0);
  const best = bestVeteran(vets);
  if (!best) return '';
  const count = `${vets.length} ${vets.length === 1 ? 'veteraan' : 'veteranen'}`;
  const name = UNITS[best.k].n.toLowerCase(),
    rank = rankName(unitRank(best)).toLowerCase();
  return `<div class="statline"><i class="dot"></i>${count} · beste: ${name} (${rank}, ${best.kills} overwinningen)</div>`;
}
/** De alarmbel, naast de tekst over de volgende aanval. */
function bellHTML(): string {
  const tip = G.bell
    ? 'Het is veilig: iedereen weer aan het werk (K)'
    : 'Iedereen naar binnen, de torens eerst: daar schieten ze mee (K)';
  return `<button class="bellbtn ${G.bell ? 'on' : ''}" data-act="bell" aria-pressed="${G.bell}" title="${tip}">${ico('🔔')}<span>${G.bell ? 'Veilig' : 'Alarm'}</span></button>`;
}
export function renderDefense() {
  const th = G.bs.find(b => b.type === 'townhall'),
    hp = th ? th.hp / bMaxHp(th) : 0, // tegen de echte max: die groeit met tijdperk, verbeteringen en de Piramide
    raidNow = G.foes.filter(isRaider).length,
    marching = G.foes.filter(isMarching), // soldaten van rivalen die nog onderweg zijn: nog niet in je land
    hrs = hoursUntilRaid(),
    rc = repairCost();
  // Uren op de klok omrekenen naar echte seconden (met Snelle dagen loopt de klok sneller)
  const secs = hrs == null ? null : (hrs * DAYLEN) / 24 / dayPace() / (G.speed || 1);
  const card = raidCardText(raidNow, marching, hrs, secs);
  const army: Record<string, number> = {};
  G.us.forEach(u => (army[u.k] = (army[u.k] || 0) + 1));
  const vetLine = veteranLine();
  {
    const tw = G.bs.filter(b => b.done && b.type !== 'townhall' && B[b.type].def).length;
    $('#defSect').textContent = `${tw} ${tw === 1 ? 'toren' : 'torens'} · ${G.us.length} soldaten`;
  }
  const sig = JSON.stringify([
    Math.round(hp * 50),
    raidNow,
    card.title,
    card.sub,
    secs == null ? -1 : Math.round(secs / 5),
    G.speed ? 1 : 0,
    rc && has(rc),
    !!rc,
    army,
    vetLine,
    G.peaceful,
    G.bell,
    G.camps.filter(c => c.alive).length,
  ]);
  setHTML(
    $('#defense'),
    'def',
    sig,
    () => `<div class="hlt"><span>Stamhuis${hp < 0.995 && !raidNow ? ' · herstelt vanzelf' : ''}</span><b>${Math.round(hp * 100)}%</b></div><div class="bar ${hp < 0.4 ? 'bad' : ''}"><i style="width:${hp * 100}%"></i></div>
    <div class="raidcard ${raidNow ? 'now' : ''}"><canvas class="moon" width="60" height="60"></canvas><div><b>${card.title}</b><small>${card.sub}</small></div>${bellHTML()}</div>
    <div class="cmd" style="margin-top:10px">${rc ? CB('data-act="repair"', '✚', 'Herstel', { dis: !has(rc), cost: costHTML(rc, true), tip: 'Herstel alle gebouwen' }) : ''}${CB('data-act="army"', '⚔', 'Kies leger', { dis: !G.us.length, tip: 'Selecteer het hele leger' })}${CB('data-act="rally"', '⌂', 'Naar huis', { dis: !G.us.length, tip: 'Leger terug naar het stamhuis' })}${CB('data-act="camps"', '◎', 'Naar kamp', { tip: 'Camera naar het dichtstbijzijnde vijandelijke kamp' })}</div>
    ${
      G.us.length
        ? `<div class="stack" style="margin-top:10px">${Object.keys(army)
            .map(
              k =>
                `<span title="${UNITS[k].n}"><img src="${portrait('u', k)}" alt=""><b>${army[k]}</b></span>`,
            )
            .join('')}</div>`
        : '<div class="statline"><i class="dot"></i>Geen leger · bouw een kazerne</div>'
    }${vetLine}
    <div class="statline"><i class="dot"></i>${G.camps.filter(c => c.alive).length} vijandelijke kampen</div>`,
  );
  const m = document.querySelector<HTMLCanvasElement>('#defense .moon');
  if (m) {
    const x = m.getContext('2d')!;
    x.clearRect(0, 0, 60, 60);
    circ(x, 30, 30, 22, raidNow ? '#d97c6e' : '#d7c69a');
    circ(x, 38, 24, 18, raidNow ? '#f6e3df' : '#f1ece0');
  }
}
$('#defense').addEventListener('click', e => {
  const t = (e.target as HTMLElement).closest('button');
  if (!t || t.disabled) return;
  if (t.dataset.act === 'repair') {
    give({ c: 'repair' });
  } else if (t.dataset.act === 'bell') toggleBell();
  else if (t.dataset.act === 'army') selectArmy();
  else if (t.dataset.act === 'camps') {
    // Het kamp dat het dichtst bij je dorp ligt
    const { x, y } = G.home;
    const c = G.camps.filter(c => c.alive).sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))[0];
    if (c) {
      centerOn(c.x + 1, c.y + 1);
      clearSel();
      sel.camp = c.id;
      store.uiDirty = true;
    }
  } else if (t.dataset.act === 'rally') {
    sendHome(armyOutside().map(u => u.id));
    toast('Het leger keert terug naar het stamhuis.');
  }
  sigs.def = null;
  store.uiDirty = true;
});
