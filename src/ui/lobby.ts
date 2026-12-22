// Samen spelen in het titelscherm: een spel maken of meedoen, en daarna de wachtkamer waar je vrienden binnenkomen.
import { sfx } from '../audio/sound';
import { DIFFICULTIES } from '../data/difficulty';
import { MAPS, MAP_SIZES } from '../data/maps';
import { DEFAULT_PEOPLE, PEOPLE, isPeopleUnlocked } from '../data/peoples';
import { MAX_PLAYERS, PLAYER_COLOURS, TEAM_NAMES } from '../data/players';
import { MAX_RIVALS, RIVAL, rivalLineup } from '../data/rivals';
import {
  sizeFor,
  teamOf,
  victoriesFor,
  whyNotBegin,
  type RoomMode,
  type RoomOptions,
  type RoomView,
  type Seat,
} from '../net/messages';
import {
  changeMe,
  changeOptions,
  codeFromLink,
  createGame,
  forgetGame,
  inviteLink,
  joinGame,
  knownGames,
  leaveGame,
  listen,
  myName,
  rememberName,
  say,
  session,
} from '../online/session';
import { codeFromSeed, randomSeed, seedFromCode } from '../util/seedcode';
import { pickHomes, pickRivalsBetween } from '../world/homes';
import { esc } from './format';
import { ico } from './glyphs';
import { label } from './newgame';
import { bannerHTML, peoplePickHTML, playerProfile, showPeoplePicker } from './peoples';
import { paintWorldMap, type Spot } from './worldmap';

/** Welk scherm er staat: de deur (maken of meedoen), kiezen wie je bent, even wachten, of de wachtkamer. */
type Page = 'door' | 'choose' | 'wait' | 'room';

const MODES: { k: RoomMode; n: string; d: string; g: string }[] = [
  { k: 'coop', n: 'Samen', d: 'Jullie zijn één team tegen de aanvallers en de rivalen.', g: '⛨' },
  { k: 'teams', n: 'Teams', d: 'Kies ieder een team. Het laatste team dat overeind staat, wint.', g: '⚔' },
  { k: 'ffa', n: 'Ieder voor zich', d: 'Iedereen tegen iedereen.', g: '♛' },
];

let el: HTMLElement | null = null;
let page: Page = 'door';
let goBack: () => void = () => {};
/** Wat er misging, in gewone taal. Staat onder de knoppen tot je iets anders doet. */
let problem = '';
let waitingFor = '';
let choices: { seat: number; name: string }[] = [];
let wantedCode = '';
let copied = false;
let people = DEFAULT_PEOPLE;

/** Open "Samen spelen" in het titelscherm. Kwam je via een uitnodiging binnen, dan staat de code er al. */
export function showLobby(title: HTMLElement, { onBack }: { onBack: () => void }): void {
  el = title;
  goBack = onBack;
  problem = '';
  wantedCode = codeFromLink() || wantedCode;
  page = session.room ? 'room' : 'door';
  el.onclick = onClick;
  el.onchange = onChange;
  el.oninput = null;
  el.onkeydown = onKey;
  draw();
  el.scrollTop = 0;
  // Bekende van dit spel (na verversen)? Dan meteen weer naar binnen
  if (page === 'door' && codeFromLink() && myName() && knownGames().some(g => g.code === wantedCode))
    enter(() => joinGame(wantedCode, myName(), people));
}
/** Staat dit scherm nu in beeld? */
const shown = (): boolean => !!el && !el.hidden && !!el.querySelector('.lb');

/** Het spel begint: dit scherm hoeft niets meer te tekenen. */
export function closeLobby(): void {
  el = null;
  page = 'door';
}

// ---- Wat er gebeurt (zie online/session.ts) ----

listen('room', () => {
  if (!el) return;
  page = session.room?.started ? 'wait' : 'room';
  waitingFor = 'De wereld wordt gemaakt…';
  problem = '';
  draw();
});
listen('choose', seats => {
  choices = seats;
  page = 'choose';
  if (shown()) draw();
});
listen('refused', text => {
  problem = text;
  if (shown()) draw();
});
listen('end', reason => {
  problem = reason;
  page = 'door';
  if (shown()) draw();
});
listen('said', () => {
  const log = el?.querySelector('.lbsaid');
  if (!log) return;
  log.innerHTML = saidHTML();
  log.scrollTop = log.scrollHeight;
});
listen('connected', yes => {
  if (!shown()) return;
  problem = yes ? '' : 'Geen verbinding met de server. We proberen het opnieuw…';
  draw();
});

// ---- De deur: maken of meedoen ----

function doorHTML(): string {
  const games = knownGames().slice(0, 4);
  const again = games
    .map(
      g => `<div class="lbknown"><button data-lb="again" data-code="${esc(g.code)}">
        <b>${esc(g.code)}</b><small>${esc(g.names.slice(0, 5).join(', '))}</small></button>
        <button class="quiet x" data-lb="forget" data-code="${esc(g.code)}" title="Uit deze lijst halen" aria-label="Uit deze lijst halen">${ico('✕')}</button></div>`,
    )
    .join('');
  return `<h1 class="ngtitle">Speel met vrienden</h1>
    <p class="lbintro">Iedereen krijgt een eigen dorp op dezelfde kaart. Maak een spel en stuur je vrienden de link.</p>
    <div class="lbname">${label('Jouw naam')}
      <input id="lbName" maxlength="16" value="${esc(myName())}" placeholder="Hoe heet je?" autocomplete="nickname" spellcheck="false" aria-label="Jouw naam" /></div>
    <div class="lbdoors">
      <section>${label('Nieuw spel')}
        <button class="mbtn primary" data-lb="create"><span>Maak een spel</span><small>jij kiest de wereld</small></button></section>
      <section>${label('Meedoen')}
        <div class="seedrow"><input id="lbCode" maxlength="5" value="${esc(wantedCode)}" placeholder="Code" autocomplete="off"
          autocapitalize="characters" spellcheck="false" aria-label="Code van het spel" />
        <button data-lb="join">Doe mee</button></div>
        <p class="nghint">De code of de link krijg je van wie het spel maakte.</p></section>
    </div>
    ${again ? `<section>${label('Verder spelen', 'spellen waar je aan meedeed')}<div class="lbagain">${again}</div></section>` : ''}`;
}

function chooseHTML(): string {
  const buttons = choices
    .map(c => `<button data-lb="seat" data-seat="${c.seat}"><b>${esc(c.name)}</b></button>`)
    .join('');
  return `<h1 class="ngtitle">Wie ben jij?</h1>
    <p class="lbintro">Dit spel is al bezig. Deze spelers zijn er nu niet: kies wiens dorp je overneemt.</p>
    <div class="lbseats">${buttons}</div>`;
}

const waitHTML = (): string =>
  `<div class="lbwait"><span class="lbspin" aria-hidden="true"></span><h1 class="ngtitle">${waitingFor}</h1></div>`;

// ---- De wachtkamer ----

function roomHTML(room: RoomView): string {
  const isHost = session.you === room.host,
    me = room.seats[session.you],
    reason = whyNotBegin(
      room.seats.map((seat, nr) => (nr === room.host ? { ...seat, ready: true } : seat)),
      room.options,
    );
  const action = isHost
    ? `<button class="mbtn primary ngstart" data-lb="begin" ${reason ? 'disabled' : ''}><span>Begin het spel</span><small>${reason || summary(room)}</small></button>`
    : `<button class="mbtn ${me.ready ? '' : 'primary'} ngstart" data-lb="ready"><span>${me.ready ? `${ico('✓')} Je bent klaar` : 'Ik ben klaar'}</span><small>${me.ready ? `${esc(room.seats[room.host].name)} begint het spel` : summary(room)}</small></button>`;
  return `<div class="lbhead"><h1 class="ngtitle">Wachtkamer</h1>
      <button class="lbinvite" data-lb="copy" title="Kopieer de link"><small>${copied ? 'Link gekopieerd!' : 'Nodig vrienden uit'}</small>
        <b>${esc(room.code)}</b>${ico(copied ? '✓' : '⧉')}</button></div>
    <div class="nggrid">
      <div class="ngcol">
        ${seatsHTML(room)}
        ${meHTML(me, room)}
        ${chatHTML()}
        ${action}
      </div>
      <div class="ngcol ${isHost ? '' : 'lbview'}">
        ${isHost ? '' : `<p class="nghint">${esc(room.seats[room.host].name)} kiest de wereld.</p>`}
        ${optionsHTML(room, isHost)}
      </div>
    </div>`;
}

const summary = ({ options, seats }: RoomView): string => {
  const { n } = MAPS.find(m => m.k === options.map)!,
    rivals = options.rivals ? `, ${options.rivals} ${options.rivals === 1 ? 'rivaal' : 'rivalen'}` : '';
  return `${seats.length} ${seats.length === 1 ? 'speler' : 'spelers'}, ${n.toLowerCase()}, ${DIFFICULTIES[options.diff].n.toLowerCase()}${rivals}`;
};

function seatsHTML({ seats, host, options }: RoomView): string {
  const rows = seats.map((seat, nr) => {
    const team = options.mode === 'teams' ? `<span class="lbteam">${TEAM_NAMES[seat.team]}</span>` : '';
    const state = !seat.online
      ? '<em>weg</em>'
      : nr === host
        ? '<em>maakte dit spel</em>'
        : seat.ready
          ? `<em class="ok">${ico('✓')} klaar</em>`
          : '<em>kiest nog</em>';
    const kick =
      session.you === host && nr !== host
        ? `<button class="quiet x" data-lb="kick" data-seat="${nr}" title="${esc(seat.name)} eruit halen" aria-label="${esc(seat.name)} eruit halen">${ico('✕')}</button>`
        : '';
    return `<li class="${nr === session.you ? 'me' : ''}" style="--p:${seat.colour}"><i class="lbdot"></i>
      ${bannerHTML(PEOPLE[seat.people], 'xs')}<b>${esc(seat.name)}</b>${team}${state}${kick}</li>`;
  });
  return `<section>${label('Spelers', `${seats.length} van ${MAX_PLAYERS}`)}<ul class="lbplayers">${rows.join('')}</ul></section>`;
}

function meHTML(me: Seat, { seats, options }: RoomView): string {
  const colours = PLAYER_COLOURS.map(c => {
    const taken = seats.some(seat => seat !== me && seat.colour === c.hex);
    return `<button class="lbcol ${me.colour === c.hex ? 'on' : ''}" data-colour="${c.hex}" style="--p:${c.hex}" title="${c.n}" aria-label="${c.n}" ${taken ? 'disabled' : ''}></button>`;
  }).join('');
  // Zoveel teams als er spelers zijn, en minstens twee
  const teams =
    options.mode === 'teams'
      ? `<div class="seg rivseg">${TEAM_NAMES.slice(0, Math.max(2, Math.min(4, seats.length)))
          .map((n, k) => `<button class="${me.team === k ? 'on' : ''}" data-team="${k}">${n}</button>`)
          .join('')}</div>`
      : '';
  return `<section>${label('Jij')}<div class="lbme">
    <input id="lbName" maxlength="16" value="${esc(me.name)}" spellcheck="false" aria-label="Jouw naam" />
    <div class="lbcols">${colours}</div></div>
    ${peoplePickHTML(me.people)}${teams}</section>`;
}

const saidHTML = (): string =>
  session.said
    .slice(-30)
    .map(s => `<p><b style="--p:${s.colour}">${esc(s.name)}</b> ${esc(s.text)}</p>`)
    .join('') || '<p class="lbquiet">Zeg hoi!</p>';
const chatHTML = (): string => `<section class="lbchat">${label('Praten')}
    <div class="lbsaid" aria-live="polite">${saidHTML()}</div>
    <input id="lbSay" maxlength="200" placeholder="Typ en druk op Enter" autocomplete="off" aria-label="Bericht" /></section>`;

/** Een rij knoppen waarvan er één aan staat. Wie het spel niet maakte, kan alleen kijken. */
function pick(name: string, options: [string | number, string][], now: string | number, open: boolean) {
  return `<div class="seg rivseg">${options
    .map(
      ([value, text]) =>
        `<button class="${value === now ? 'on' : ''}" data-opt="${name}" data-v="${value}" aria-pressed="${value === now}" ${open ? '' : 'disabled'}>${text}</button>`,
    )
    .join('')}</div>`;
}

function optionsHTML({ options: o, seats }: RoomView, open: boolean): string {
  const off = open ? '' : 'disabled';
  const modes = MODES.map(
    m =>
      `<button class="ngtile ${m.k === o.mode ? 'on' : ''}" data-opt="mode" data-v="${m.k}" aria-pressed="${m.k === o.mode}" ${off}>${ico(m.g)}<b>${m.n}</b></button>`,
  ).join('');
  const maps = MAPS.map(m => [m.k, m.n] as [string, string]),
    size = sizeFor(seats.length, o.size),
    sizes = MAP_SIZES.map(z => [z.n, z.name] as [number, string]);
  const wins = victoriesFor(o)
    .map(
      v =>
        `<button class="vic lbvic ${o.victories.includes(v.k) ? 'on' : ''}" data-vic="${v.k}" role="checkbox" aria-checked="${o.victories.includes(v.k)}" title="${esc(v.d)}" ${off}>
          <span class="vbox">${o.victories.includes(v.k) ? ico('✓') : ''}</span><span class="vtxt"><b>${v.n}</b></span></button>`,
    )
    .join('');
  const others = o.mode === 'coop' ? 'wat het eerst lukt' : 'of als laatste overeind staan';
  return `<section>${label('Hoe spelen jullie?')}<div class="ngtiles">${modes}</div>
      <p class="nghint">${MODES.find(m => m.k === o.mode)!.d}</p></section>
    <section class="lbworld"><div class="ngmap"><canvas width="${size}" height="${size}" aria-label="Kaartje van de wereld"></canvas></div>
      <div>${label('Kaart')}${pick('map', maps, o.map, open)}${pick('size', sizes, size, open)}
        <div class="seedrow"><input id="lbSeed" value="${esc(o.code)}" maxlength="10" spellcheck="false" autocomplete="off" aria-label="Zaadcode" ${off} />
        <button data-lb="dice" title="Willekeurige wereld" ${off}>${ico('⚄')}</button></div></div></section>
    <section>${label('Moeilijkheid')}${pick(
      'diff',
      DIFFICULTIES.map((d, k) => [k, d.n]),
      o.diff,
      open,
    )}<p class="nghint">${DIFFICULTIES[o.diff].d}</p></section>
    <section class="lbtwo"><div>${label('Rivalen')}${pick(
      'rivals',
      Array.from({ length: MAX_RIVALS + 1 }, (_, k) => [k, k ? String(k) : 'Geen']),
      o.rivals,
      open,
    )}</div>
      <div>${label("Aanvallen 's nachts")}${pick(
        'raids',
        [
          ['yes', 'Aan'],
          ['no', 'Uit'],
        ],
        o.raids && !DIFFICULTIES[o.diff].peaceful ? 'yes' : 'no',
        open && !DIFFICULTIES[o.diff].peaceful,
      )}</div></section>
    <section>${label('Winnen', others)}<div class="lbvics">${wins}</div></section>`;
}

/** Het kaartje: wie waar begint, in ieders eigen kleur, met de rivalen ertussen. */
function paintMap(room: RoomView): void {
  const canvas = el?.querySelector<HTMLCanvasElement>('.ngmap canvas');
  const choice = () => {
    const now = session.room,
      seed = now && seedFromCode(now.options.code);
    if (!now || seed === null || !shown()) return null;
    return { seed, map: now.options.map, size: sizeFor(now.seats.length, now.options.size) };
  };
  const wanted = choice();
  if (!canvas || !wanted) return;
  paintWorldMap(canvas, wanted, ter => homesOn(ter, room, wanted), choice);
}
function homesOn(ter: Uint8Array, room: RoomView, { seed, size }: { seed: number; size: number }): Spot[] {
  const { seats, options } = room;
  // Dezelfde teamnummers als in het spel zelf (zie baseGame in game/state.ts)
  const teams = seats.map((_, nr) => teamOf(nr, seats, options.mode)),
    order = [...new Set(teams)].sort((a, b) => a - b);
  // Alleen begin je in het midden
  const homes =
    seats.length === 1
      ? [{ x: size / 2, y: size / 2 }]
      : pickHomes(
          ter,
          size,
          size,
          seed,
          teams.map(t => order.indexOf(t)),
        );
  const lineup = rivalLineup(seed);
  const rivals = pickRivalsBetween(ter, size, size, seed, homes).slice(0, options.rivals);
  return [
    ...rivals.map((s, k) => ({ x: s.x + 1, y: s.y + 1, colour: RIVAL[lineup[k].k].c, big: false })),
    ...homes.map((home, nr) => ({ x: home.x, y: home.y, colour: seats[nr].colour, big: true })),
  ];
}

// ---- Tekenen ----

/** Teken het scherm opnieuw. Wie aan het typen is, merkt daar niets van: de cursor blijft waar hij was. */
function draw(): void {
  if (!el) return;
  const typing = document.activeElement as HTMLInputElement | null,
    id = typing?.id ?? '',
    text = typing?.value,
    at = typing?.selectionStart ?? null;
  const { room } = session;
  const body =
    page === 'room' && room
      ? roomHTML(room)
      : page === 'choose'
        ? chooseHTML()
        : page === 'wait'
          ? waitHTML()
          : doorHTML();
  el.innerHTML = `<div class="tw ng lb ${page}">
    <div class="nghead"><button class="quiet ngback" data-lb="back">${ico('←')}${page === 'room' ? 'Weggaan' : 'Terug'}</button>
      <div class="eyebrow">Samen spelen</div></div>
    ${body}
    <p class="nghint warn lbproblem" role="alert">${esc(problem)}</p></div>`;
  if (page === 'room' && room) paintMap(room);
  const log = el.querySelector('.lbsaid');
  if (log) log.scrollTop = log.scrollHeight;
  const input = id.startsWith('lb') ? el.querySelector<HTMLInputElement>('#' + id) : null;
  if (!input || text === undefined) return;
  input.value = text;
  input.focus({ preventScroll: true });
  if (at !== null) input.setSelectionRange(at, at);
}

// ---- Klikken en typen ----

const nameField = (): string => el?.querySelector<HTMLInputElement>('#lbName')?.value.trim() ?? '';

/** Naar binnen: eerst een naam, dan even wachten op de server. */
function enter(go: () => void): void {
  waitingFor = 'Verbinden met de server…';
  problem = '';
  page = 'wait';
  draw();
  go();
}
function withName(go: (name: string) => void): void {
  const name = nameField() || myName();
  if (!name) {
    problem = 'Vul eerst je naam in, dan weten je vrienden wie je bent.';
    draw();
    el?.querySelector<HTMLInputElement>('#lbName')?.focus();
    return;
  }
  rememberName(name);
  enter(() => go(name));
}

function onClick(e: MouseEvent): void {
  const t = (e.target as HTMLElement).closest('button');
  if (!t || t.disabled) return;
  sfx('tick');
  const { lb, code, seat, colour, team, opt, v, vic } = t.dataset;
  if (colour) changeMe({ colour });
  else if (team !== undefined) changeMe({ team: Number(team) });
  else if (opt) changeOptions(readOption(opt, v!));
  else if (vic) toggleVictory(vic);
  else if (t.dataset.t === 'people') pickPeople();
  else if (lb === 'back') {
    if (page === 'room' || page === 'wait' || page === 'choose') leaveGame();
    else goBack();
  } else if (lb === 'create') withName(name => createGame(name, people));
  else if (lb === 'join') {
    wantedCode = (el?.querySelector<HTMLInputElement>('#lbCode')?.value ?? '').toUpperCase().trim();
    if (/^[A-Z0-9]{5}$/.test(wantedCode)) withName(name => joinGame(wantedCode, name, people));
    else {
      problem = 'Een code heeft vijf letters of cijfers, zoals HK4P2.';
      draw();
    }
  } else if (lb === 'again') withName(name => joinGame(code!, name, people));
  else if (lb === 'forget') {
    forgetGame(code!);
    draw();
  } else if (lb === 'seat') enter(() => joinGame(wantedCode, myName(), people, Number(seat)));
  else if (lb === 'copy') copyLink();
  else if (lb === 'kick') say({ m: 'kick', seat: Number(seat) });
  else if (lb === 'ready') changeMe({ ready: !session.room!.seats[session.you].ready });
  else if (lb === 'begin') say({ m: 'begin' });
  else if (lb === 'dice') changeOptions({ code: codeFromSeed(randomSeed()) });
}
function readOption(name: string, value: string): Partial<RoomOptions> {
  if (name === 'raids') return { raids: value === 'yes' };
  return { [name]: name === 'mode' || name === 'map' ? value : Number(value) };
}
/** Een manier om te winnen aan of uit. De laatste mag niet uit: er moet altijd een doel zijn. */
function toggleVictory(k: string): void {
  const now = session.room!.options.victories,
    next = now.includes(k) ? now.filter(v => v !== k) : [...now, k];
  if (next.length) changeOptions({ victories: next });
  else sfx('bad');
}
function pickPeople(): void {
  showPeoplePicker(session.room?.seats[session.you].people ?? people, k => {
    if (!isPeopleUnlocked(k, playerProfile())) return;
    people = k;
    changeMe({ people: k });
  });
}

/** Zet de link op het klembord. Lukt dat niet (bijv. zonder https), dan zie je hem om zelf te kopiëren. */
export async function copyInvite(code: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(inviteLink(code));
    return true;
  } catch {
    prompt('Kopieer deze link en stuur hem naar je vrienden:', inviteLink(code));
    return false;
  }
}
async function copyLink(): Promise<void> {
  copied = await copyInvite(session.room!.code);
  draw();
  setTimeout(() => {
    copied = false;
    if (shown() && page === 'room') draw();
  }, 2500);
}

function onChange(e: Event): void {
  const input = e.target as HTMLInputElement;
  if (page !== 'room') return;
  if (input.id === 'lbName' && input.value.trim()) {
    rememberName(input.value.trim());
    changeMe({ name: input.value });
  } else if (input.id === 'lbSeed') {
    if (seedFromCode(input.value) === null) {
      problem = 'Deze zaadcode klopt niet. Na TP- komen 4 tot 6 letters of cijfers.';
      draw();
    } else changeOptions({ code: input.value });
  }
}
function onKey(e: KeyboardEvent): void {
  const input = e.target as HTMLInputElement;
  if (e.key !== 'Enter' || input.tagName !== 'INPUT') return;
  if (input.id === 'lbSay') {
    if (input.value.trim()) say({ m: 'chat', text: input.value, team: false });
    input.value = '';
  } else if (input.id === 'lbCode') el?.querySelector<HTMLElement>('[data-lb="join"]')?.click();
  else input.blur();
}
