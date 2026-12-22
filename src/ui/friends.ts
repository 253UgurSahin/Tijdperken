// Wat er in beeld is als je samen speelt: wie er meedoen, het gesprek, een plek aanwijzen en een cadeau sturen.
import { sfx } from '../audio/sound';
import { redraw } from '../core/redraw';
import { store } from '../core/store';
import { AGES } from '../data/ages';
import { RES, RKEYS } from '../data/resources';
import type { GameState } from '../types';
import { G, newGame } from '../game/state';
import { onWorldThere, stopOnline } from '../online/play';
import { leaveGame, listen, say, session, type Said } from '../online/session';
import { centerOn, s2t } from '../render/camera';
import { addPing, pointAt } from '../render/pings';
import { $ } from '../util/dom';
import { esc, fmtShort, gem } from './format';
import { ico } from './glyphs';
import { setHTML } from './header';
import { showToast, toast } from './hud';
import { closeLobby } from './lobby';
import { hideTitle, showTitle } from './modals';
import { give } from './send';
import { load } from './storage';

const list = $('#friends'),
  talk = $('#talk'),
  log = $('#talkLog'),
  form = $('#talkForm'),
  input = $<HTMLInputElement>('#talkInput'),
  toButton = $('#talkTo'),
  lost = $('#lineLost');

// ---- Beginnen en stoppen ----

onWorldThere(() => {
  closeLobby();
  hideTitle();
  lost.hidden = true;
  document.body.classList.add('online');
  pointAt.send = (x, y) => say({ m: 'point', x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
  $('#saved').lastChild!.textContent = 'De server bewaart jullie spel';
  renderFriends();
});

listen('end', reason => {
  if (!store.online) return;
  stopOnline();
  document.body.classList.remove('online');
  pointAt.send = null;
  lost.hidden = true;
  openTalk(false);
  log.innerHTML = '';
  // Achter het titelscherm ligt weer je eigen spel (of een nieuwe wereld)
  if (!load()) newGame();
  showTitle();
  if (reason) toast(reason, 'bad');
});

// Neemt iemand een dorp over, dan staat dat dorp vanaf nu op zijn naam
listen('room', () => {
  if (!store.online) return;
  for (const [nr, seat] of (session.room?.seats ?? []).entries())
    if (G.players[nr]) G.players[nr].name = seat.name;
  redraw('friends');
});

listen('connected', yes => {
  if (!store.online) return;
  lost.hidden = yes;
  if (yes) showToast('De verbinding is er weer.', 'good');
});

// ---- Wie er meedoen ----

/** Welke speler staat opengeklapt (met de knoppen om iets te sturen)? */
let opened = -1;
const GIFTS = [50, 200];

function rowHTML(p: GameState): string {
  const seat = session.room?.seats[p.nr],
    mate = p.team === G.team && p !== G;
  const state = p.over
    ? 'verslagen'
    : p.rebuild
      ? 'stamhuis gevallen'
      : seat && !seat.online
        ? 'even weg'
        : AGES[p.age].n;
  const cls = [p === G && 'me', p.over && 'out', seat && !seat.online && 'away', opened === p.nr && 'open'];
  return `<div class="fr ${cls.filter(Boolean).join(' ')}" style="--p:${p.colour}">
    <button data-fr="${p.nr}" title="${p === G ? 'Naar je dorp' : `Naar het dorp van ${esc(p.name)}`}"><i class="lbdot"></i><b>${esc(p.name)}</b><small>${state}</small></button>
    ${mate && !p.over ? `<button class="quiet frgift" data-gift="${p.nr}" title="Stuur ${esc(p.name)} iets" aria-label="Stuur ${esc(p.name)} iets" aria-expanded="${opened === p.nr}">${ico('✚')}</button>` : ''}
    ${opened === p.nr && mate ? giftHTML(p) : ''}</div>`;
}
/** Wat je kunt sturen: van elke grondstof die je hebt, met erbij wat je teamgenoot nu heeft. */
function giftHTML(mate: GameState): string {
  const rows = RKEYS.filter(k => G.res[k] >= GIFTS[0]).map(
    k => `<div class="frres">${gem(k)}<span>${RES[k].n}<small>${fmtShort(mate.res[k] ?? 0)}</small></span>
      ${GIFTS.map(n => `<button data-send="${k}" data-n="${n}" ${G.res[k] >= n ? '' : 'disabled'}>${n}</button>`).join('')}</div>`,
  );
  return `<div class="frgifts">${rows.join('') || '<p>Je hebt zelf te weinig om iets te sturen.</p>'}</div>`;
}

/** Ververs de lijst met spelers (bij elke verversing van het scherm, zie main.ts). */
export function renderFriends(): void {
  // Is je stamhuis gevallen, dan kijk je mee: alles wat bij een eigen dorp hoort, gaat uit beeld (styles/friends.css)
  const watching = store.online && G.over;
  document.body.classList.toggle('watching', watching);
  list.hidden = !store.online;
  if (list.hidden) return;
  const teams = [...new Set(G.players.map(p => p.team))].sort((a, b) =>
    a === G.team ? -1 : b === G.team ? 1 : a - b,
  );
  const key = JSON.stringify([
    G.players.map(p => [p.age, p.over, !!p.rebuild, session.room?.seats[p.nr]?.online]),
    opened,
    opened >= 0 &&
      RKEYS.map(k => [Math.floor(G.res[k] / 10), Math.floor((G.players[opened].res[k] ?? 0) / 10)]),
  ]);
  setHTML(
    list,
    'friends',
    key,
    () =>
      (watching
        ? '<p class="frwatch"><b>Je stamhuis is gevallen.</b> Je kijkt nu mee met de anderen.</p>'
        : '') +
      teams
        .map(team => {
          const members = G.players.filter(p => p.team === team);
          // (iedereen in één team, of ieder voor zich: dan zeggen kopjes niets)
          const head =
            teams.length > 1 && teams.length < G.players.length
              ? `<div class="frteam">${team === G.team ? 'Jouw team' : 'Tegenstanders'}</div>`
              : '';
          return head + members.map(rowHTML).join('');
        })
        .join('') +
      `<button class="frtalk" data-talk title="Praten (Enter)">${ico('✉')}Praten</button>` +
      (watching ? '<button class="frtalk" data-stop>Spel verlaten</button>' : ''),
  );
}

list.addEventListener('click', e => {
  const t = (e.target as HTMLElement).closest('button');
  if (!t || t.disabled) return;
  sfx('tick');
  const { fr, gift, send, n } = t.dataset;
  if (t.dataset.stop !== undefined) return leaveGame();
  if (t.dataset.talk !== undefined) openTalk(!talking());
  else if (fr) {
    const { home } = G.players[Number(fr)];
    centerOn(home.x, home.y);
  } else if (gift) opened = opened === Number(gift) ? -1 : Number(gift);
  else if (send) give({ c: 'gift', to: opened, res: send, n: Number(n) });
  redraw('friends');
});

// ---- Praten ----

// Zo lang blijft een regel in beeld (ms) als je niet aan het typen bent
const READ_TIME = 12_000;
/** Praat je met alleen je team, of met iedereen? */
let teamOnly = false;
const talking = (): boolean => !form.hidden;

function addLine({ name, colour, text, team }: Said): void {
  const p = document.createElement('p');
  p.innerHTML = `${team ? '<i>team</i> ' : ''}<b style="--p:${colour}">${esc(name)}</b> ${esc(text)}`;
  log.append(p);
  while (log.children.length > 40) log.firstElementChild!.remove();
  log.scrollTop = log.scrollHeight;
  setTimeout(() => p.classList.add('old'), READ_TIME);
}
listen('said', said => {
  if (!store.online) return;
  talk.hidden = false;
  addLine(said);
  if (said.from !== session.you) sfx('select', 0.5);
});

function openTalk(open: boolean): void {
  form.hidden = !open;
  talk.hidden = !store.online || (!open && !log.children.length);
  talk.classList.toggle('open', open);
  if (!open) {
    input.blur();
    return;
  }
  const rivalTeams = G.players.some(p => p.team !== G.team);
  toButton.hidden = !rivalTeams || G.players.filter(p => p.team === G.team).length < 2;
  showTalkTo();
  input.value = '';
  input.focus();
  log.scrollTop = log.scrollHeight;
}
function showTalkTo(): void {
  toButton.textContent = teamOnly && !toButton.hidden ? 'Team' : 'Iedereen';
}
toButton.onclick = () => {
  teamOnly = !teamOnly;
  showTalkTo();
  input.focus();
};
addEventListener('keydown', e => {
  if (!store.online || !$('#modal').hidden || !$('#title').hidden) return;
  if (talking() && document.activeElement === input) {
    if (e.key === 'Escape') openTalk(false);
    else if (e.key === 'Tab' && !toButton.hidden) {
      e.preventDefault();
      toButton.click();
    } else if (e.key === 'Enter') {
      if (input.value.trim()) say({ m: 'chat', text: input.value, team: teamOnly && !toButton.hidden });
      openTalk(false);
      e.preventDefault();
    }
    e.stopPropagation();
    return;
  }
  if (e.key === 'Enter' && !(e.target as HTMLElement).closest?.('button,input,textarea,select')) {
    e.preventDefault();
    openTalk(true);
  }
});

// ---- Een plek aanwijzen: Alt + klik in de wereld (op de minikaart: zie render/minimap.ts) ----

$('#cv').addEventListener(
  'pointerdown',
  e => {
    if (!e.altKey || e.button !== 0 || !pointAt.send) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    pointAt.send(...(s2t(e.clientX, e.clientY) as [number, number]));
  },
  { capture: true },
);
listen('point', (from, x, y) => {
  const p = G.players[from];
  if (!store.online || !p) return;
  addPing(x, y, p === G ? 'Hier' : p.name, p.colour);
  sfx('select');
});
