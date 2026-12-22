// Schermen: titelscherm, pauze, instellingen en hulp. (Winst en verlies: zie ui/endscreen.ts.)
import { confirmTwice } from './confirm';
import type { NewGameOptions } from '../types';
import { store } from '../core/store';
import { setSound, setVolume, sfx, sndOn } from '../audio/sound';
import { setMusic, setMusicVolume } from '../audio/music';
import { setColorBlind } from '../render/kit';
import { SET, applyLayoutSettings, resetSet, saveSet } from '../core/settings';
import { AGES } from '../data/ages';
import { MAP } from '../data/maps';
import { DEFAULT_PEOPLE, isPeopleUnlocked } from '../data/peoples';
import { DIFF_NAMES } from '../data/score';
import { DAILY, SCENARIOS, goalText } from '../data/scenarios';
import {
  MANUAL_SLOTS,
  filledCount,
  latestSlot,
  replaceWarningText,
  savedAtText,
  slotName,
  slotTitle,
} from '../data/saveslots';
import {
  currentMeta,
  isLiveGame,
  liveGameAtRisk,
  listSlots,
  loadSlot,
  parkLiveGame,
  save,
  wipe,
} from './storage';
import { currentChallenge } from '../game/scenario';
import { G, newGame, placeName } from '../game/state';
import { setView } from '../input/input';
import { measureHud } from '../main';
import { dailyLine, medalCount, modsHTML, showChallenges } from './challenges';
import { fmt } from './format';
import { ico } from './glyphs';
import { lastSpeed, menuSpeed, toast } from './hud';
import { newGameDraft, showNewGame } from './newgame';
import { peopleBarHTML, playerProfile } from './peoples';
import { achievementCount, showProfile } from './profile';
import { showLoadScreen, showSaveScreen } from './saveslots';
import { $ } from '../util/dom';
import { showTogether, togetherAvailable } from './together';
import { copyInvite, showLobby } from './lobby';
import { serverHere } from '../online/server';
import { leaveGame, lineDelay, session } from '../online/session';
import { LEVELS, setQuality } from '../render/quality';
import {
  currentTitleView,
  forgetPlayCamera,
  savedPlayCamera,
  setTitleView,
  withPlayCamera,
} from '../render/camera';
import type { PlayCamera } from '../render/camera';
import { startGlide } from '../render/cinematic';
import { cam } from '../render/scene';
import { give } from './send';

let prevSpeed = 1;
// Wat er moet gebeuren als het open venster dichtgaat (op welke manier dan ook), of null
let onModalClose: (() => void) | null = null;
/** Opties voor een venster (zie openModal hieronder). */
interface ModalOpts {
  locked?: boolean;
  cls?: string;
  onClose?: (() => void) | null;
}
/**
 * Open een venster en zet het spel stil. Met `locked` gaat het niet dicht met Esc of een klik
 * ernaast: je moet echt iets kiezen (zoals een zegening). `cls` geeft het blad een extra class.
 * `onClose` draait als dit venster dichtgaat, ook met Esc of een klik ernaast.
 */
export function openModal(html: string, { locked = false, cls = '', onClose = null }: ModalOpts = {}) {
  $('#sheet').innerHTML = html;
  $('#sheet').className = cls ? `sheet ${cls}` : 'sheet';
  $('#sheet').onkeydown = null; // alleen het pauzemenu zet er pijltjes-besturing op (zie openPause)
  store.modalLocked = locked;
  onModalClose = onClose;
  if ($('#modal').hidden) prevSpeed = G.speed;
  $('#modal').hidden = false;
  // Een nieuw venster begint bovenaan, ook als het vorige naar beneden was gescrold.
  // (Pas na het tonen: in een verborgen venster telt de scrollpositie niet.)
  $('#sheet').scrollTop = 0;
  menuSpeed(0);
}
/** Venster dicht en het spel op gewone snelheid verder (na het laden van een opslag). */
export function closeModalAndPlay() {
  prevSpeed = 1;
  closeModal();
}
export function closeModal() {
  $('#modal').hidden = true;
  store.modalLocked = false;
  menuSpeed($('#title').hidden ? prevSpeed : 0);
  // Eerst leegmaken: zo kan onClose zelf weer een venster openen of sluiten
  const afterClose = onModalClose;
  onModalClose = null;
  if (afterClose) afterClose();
}
$('#modal').addEventListener('click', e => {
  if ((e.target as HTMLElement).id === 'modal' && !store.modalLocked) {
    closeModal();
    return;
  }
  // Knoppen in de instellingen
  const sb = (e.target as HTMLElement).closest<HTMLElement>('[data-tab],[data-set],[data-seg]');
  if (sb) {
    if (sb.dataset.tab) setTab = sb.dataset.tab;
    else if (sb.dataset.set) changeSetting(sb.dataset.set);
    else {
      // Geen tab en geen schakelaar: dan is het een keuzeknop, en die heeft altijd data-seg en data-v
      const raw = sb.dataset.v!;
      changeSetting(sb.dataset.seg!, isNaN(+raw) ? raw : +raw);
    }
    sfx('tick');
    showSettings();
    return;
  }
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-m]');
  if (!t) return;
  const m = t.dataset.m;
  if (m === 'close') closeModal();
  else if (m === 'invite') void inviteFriends(t);
  else if (m === 'leave') {
    if (confirmTwice('leave'))
      leaveGame(); // (ui/friends.ts brengt je dan naar het hoofdmenu)
    else (t.querySelector('.tl') ?? t).textContent = 'Zeker? Klik nogmaals';
  } else if (m === 'save') showSaveScreen();
  else if (m === 'load') showLoadScreen();
  else if (m === 'new' || m === 'newok') {
    // In het pauzemenu ('new') eerst een tweede klik; op het eindscherm ('newok') meteen
    if (m === 'new' && !confirmTwice('pause-new')) {
      const span = t.querySelector('span');
      if (span) span.textContent = 'Zeker? Klik nogmaals';
      else t.textContent = 'Zeker? Klik nogmaals';
      return;
    }
    // Naar het nieuw-spelscherm. Een verloren spel hoeft niet bewaard; anders kun je nog terug ("Verder spelen").
    if (G.over) wipe();
    else save();
    prevSpeed = 1;
    closeModal();
    showTitle({ setup: true });
  } else if (m === 'help') showHelp();
  else if (m === 'settings') showSettings();
  else if (m === 'profile') showProfile({ back: openPause });
  else if (m === 'title') {
    save();
    $('#modal').hidden = true;
    showTitle();
  } else if (m === 'pause') {
    if ($('#title').hidden) openPause();
    else closeModal();
  } else if (m === 'resetset') {
    resetSet();
    if (!sndOn) setSound(true);
    setVolume(SET.vol);
    setQuality(SET.quality);
    store.uiDirty = true;
    setTimeout(measureHud, 30);
    toast('Instellingen staan weer op standaard.');
    showSettings();
  }
});
$('#modal').addEventListener('input', e => {
  // Schuifjes: waarde direct toepassen en het getal ernaast bijwerken
  const input = e.target as HTMLInputElement;
  const k = input.dataset.range;
  if (!k) return;
  const pct = +input.value;
  // Na elk schuifje staat een <output> met het getal (zie showSettings)
  input.nextElementSibling!.textContent = pct + '%';
  if (k === 'vol') {
    setVolume(pct / 100);
    sfx('tick', 0.1);
  } else if (k === 'musicVol') {
    setMusicVolume(pct / 100);
  } else if (k === 'camSpeed') {
    SET.camSpeed = pct / 100;
    saveSet();
  } else if (k === 'gfx.scale') {
    SET.gfx.scale = pct / 100;
    saveSet();
    setQuality('custom');
  }
});
$('#modal').addEventListener('change', e => {
  const input = e.target as HTMLInputElement;
  if (input.id === 'peace') give({ c: 'peaceful', on: input.checked });
});

/** Korte regel voor de knop Laden, zoals "laatste: vandaag 14:32". */
function lastSaveLine() {
  const slots = listSlots(),
    latest = latestSlot(slots);
  // latestSlot geeft alleen een plek waar een opslag staat
  return latest ? `laatste: ${savedAtText(slots[latest]!.at)}` : 'nog niets opgeslagen';
}
/** Korte regel voor de knop Prestaties, zoals "12 van 40 gehaald". */
function achievementsLine() {
  const { got, total } = achievementCount();
  return `${got} van ${total} gehaald`;
}
export function openPause() {
  const stats = [
    `${fmt(G.stats.gathered)} grondstoffen`,
    `${G.stats.killed} vijanden verslagen`,
    `${G.stats.camps} kampen veroverd`,
    `${Object.keys(G.tech).length} uitvindingen`,
    `${G.blessings.length} ${G.blessings.length === 1 ? 'zegening' : 'zegeningen'}`,
  ].join(' · ');
  // Je wereld in één regel, zodat je de zaadcode kunt delen (in een uitdaging staat de naam ervoor)
  const challenge = currentChallenge();
  const world = `${challenge ? `${challenge.n} · ` : ''}Zaadcode <b>${G.opts.seedCode}</b> · ${MAP[G.opts.map].n} · ${DIFF_NAMES[G.diff]}`;
  // In een uitdaging: het doel en wat elke spelregel doet, zodat je het ook op een telefoon kunt nalezen
  const challengeInfo = challenge
    ? `<div class="sect">Doel: ${goalText(challenge.goal)}</div>${modsHTML(challenge)}`
    : '';
  // Zelfde stijl als het hoofdmenu: links een lijst over de wazige wereld, de gegevens van je wereld ingeklapt
  const item = (key: string, label: string, sub: string, cls = '') =>
    `<button class="titem ${cls}" data-m="${key}" role="menuitem"><span class="tl">${label}</span><span class="ts">${sub}</span></button>`;
  // Samen spelen: het spel staat op de server en loopt door, dus er valt niets te bewaren of te laden
  const { room } = session;
  const items =
    store.online && room
      ? `${item('close', 'Hervatten', 'terug naar het spel (Esc)', 'primary')}
      ${item('invite', 'Vrienden uitnodigen', `code ${room.code} · klik om de link te kopiëren`)}
      ${item('settings', 'Instellingen', 'geluid · beeld · besturing')}
      ${item('help', 'Uitleg', 'besturing en spelregels')}
      ${item('profile', 'Prestaties', achievementsLine())}
      ${item('leave', 'Spel verlaten', 'je dorp blijft bestaan · kom terug met dezelfde link')}`
      : `${item('close', 'Hervatten', 'terug naar het spel (Esc)', 'primary')}
      ${item('save', 'Opslaan', 'kies uit drie plekken')}
      ${item('load', 'Laden', lastSaveLine())}
      ${item('settings', 'Instellingen', 'geluid · beeld · besturing')}
      ${item('help', 'Uitleg', 'besturing en spelregels')}
      ${item('profile', 'Prestaties', achievementsLine())}
      ${item('title', 'Hoofdmenu', 'je spel wordt eerst opgeslagen')}`;
  openModal(
    `<div class="thome phome">
    <div class="tbrand"><div class="tag">${store.online ? `Samen · ${lineText()}` : 'Gepauzeerd'}</div><div class="pplace">${placeName()}</div><div class="pmeta">dag ${G.day} · ${AGES[G.age].n}</div></div>
    <nav class="tmenu" role="menu" aria-label="Pauzemenu">
      ${items}
    </nav>
    <details class="pinfo"><summary>Over deze wereld</summary><div class="pcard"><p>${stats}</p><p class="pworld">${world}</p>${challengeInfo}${peopleBarHTML()}</div></details>
  </div>`,
    { cls: 'pause' },
  );
  const sheet = $('#sheet');
  const list = [...sheet.querySelectorAll<HTMLElement>('.titem')];
  // Muis en pijltjes wijzen dezelfde keuze aan (zoals in het hoofdmenu)
  for (const b of list) b.onmouseenter = () => b.focus({ preventScroll: true });
  sheet.onkeydown = e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const at = list.indexOf(document.activeElement as HTMLElement);
    list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus();
    sfx('tick');
  };
  if (!matchMedia('(pointer:coarse)').matches) list[0].focus({ preventScroll: true });
}
/** Kopieer de link van dit spel, en laat even zien dat het gelukt is. */
async function inviteFriends(button: HTMLElement): Promise<void> {
  if (session.room && (await copyInvite(session.room.code)))
    button.querySelector('.ts')!.textContent = 'link gekopieerd · stuur hem naar je vrienden';
}
/** Hoe goed de verbinding is, in een paar woorden. */
function lineText(): string {
  const ms = Math.round(lineDelay());
  if (!session.connected) return 'geen verbinding';
  return `verbinding ${ms < 90 ? 'goed' : ms < 220 ? 'redelijk' : 'traag'} (${ms} ms)`;
}
// Instellingen: vier tabbladen. Elke knop zegt met data-* wat hij verandert, zodat één
// klik-afhandeling (hieronder) alles kan doen.
let setTab = 'game';
/** Alle instellingen als lijst met sleutels: zo kan één knop elke instelling lezen en omzetten. */
type SettingsList = Record<string, unknown>;
const SET_TABS = [
  ['game', 'Spel'],
  ['view', 'Beeld'],
  ['sound', 'Geluid'],
  ['control', 'Besturing'],
];
function showSettings() {
  const row = (l: string, d: string, ctrl: string) =>
    `<div class="setrow"><div><b>${l}</b><small>${d}</small></div>${ctrl}</div>`;
  const tog = (k: string, l: string, d: string, on = (SET as SettingsList)[k]) =>
    row(
      l,
      d,
      `<button class="tog ${on ? 'on' : ''}" data-set="${k}" role="switch" aria-checked="${!!on}" aria-label="${l}"></button>`,
    );
  const seg = (
    k: string,
    l: string,
    d: string,
    opts: [string | number, string][],
    cur = (SET as SettingsList)[k],
  ) =>
    row(
      l,
      d,
      `<div class="seg" role="radiogroup" aria-label="${l}">${opts
        .map(
          ([v, t]) =>
            `<button class="${cur === v ? 'on' : ''}" data-seg="${k}" data-v="${v}" role="radio" aria-checked="${cur === v}">${t}</button>`,
        )
        .join('')}</div>`,
    );
  const slider = (
    k: string,
    l: string,
    d: string,
    min: number,
    max: number,
    step: number,
    val: number,
    show: string,
  ) =>
    row(
      l,
      d,
      `<span class="rng"><input type="range" data-range="${k}" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${l}"><output>${show}</output></span>`,
    );
  const inGame = $('#title').hidden && G && !G.over;
  // In een uitdaging kun je de vredige modus niet aanzetten: dan zou het doel te makkelijk worden
  const peaceToggle = inGame && !G.scenario;
  const gfx = SET.gfx;
  const custom = SET.quality === 'custom';
  // Nog geen (of een onbekende) stand: dan tonen we Hoog
  const nowLevel =
    store.quality === 'custom' ? 'aangepast' : (LEVELS[store.quality!] || LEVELS.high).name.toLowerCase();
  const tabs: Record<string, string> = {
    game:
      tog('coach', 'Tutorial', 'Stap-voor-stap hulp: "volgende stap" en oplichtende knoppen') +
      tog('tips', 'Uitleg bij de muis', 'Tooltips als je over iets heen beweegt') +
      tog('hp', 'Levensbalken altijd tonen', 'Ook bij gezonde eenheden en gebouwen') +
      tog('autosave', 'Automatisch opslaan', 'Elke minuut, en als je het tabblad verlaat') +
      (peaceToggle
        ? tog(
            'peaceful',
            'Vredige modus',
            "Geen aanvallen 's nachts · je score telt dit spel half",
            G.peaceful,
          )
        : '') +
      `<div class="setbtns"><button data-m="help">Uitleg en sneltoetsen</button></div>`,
    view:
      seg(
        'quality',
        'Beeldkwaliteit',
        SET.quality === 'auto'
          ? `Past zich aan je apparaat aan (nu: ${nowLevel})`
          : custom
            ? 'Kies hieronder zelf'
            : 'Vaste kwaliteit',
        [
          ['auto', 'Auto'],
          ['low', 'Laag'],
          ['mid', 'Middel'],
          ['high', 'Hoog'],
          ['custom', 'Eigen'],
        ],
      ) +
      (custom
        ? `<div class="setsub">${
            slider(
              'gfx.scale',
              'Resolutie',
              'Lager = sneller, maar wat waziger',
              50,
              100,
              5,
              Math.round(gfx.scale * 100),
              Math.round(gfx.scale * 100) + '%',
            ) +
            tog('gfx.shadows', 'Schaduwen', 'Zon en gebouwen werpen schaduw', gfx.shadows) +
            tog('gfx.bloom', 'Gloed', 'Zachte gloed rond vuur en lampen', gfx.bloom) +
            tog('gfx.outline', 'Omlijning', 'Rand om wat je selecteert of aanwijst', gfx.outline) +
            tog('gfx.particles', 'Effecten', 'Rook, stof en vonken', gfx.particles !== false)
          }</div>`
        : '') +
      tog('V2', 'Bovenaanzicht (2D)', 'Camera recht van boven. Uit: 3D, dat je rond kunt draaien', store.V2) +
      tog('shake', 'Schermschudden', 'Bij inslagen en instortende gebouwen') +
      tog(
        'flash',
        'Lichtflitsen',
        'Flits bij een treffer op het stamhuis, een nieuw tijdperk en de finale. Uit: rustiger voor de ogen',
      ) +
      tog(
        'colorblind',
        'Kleurenblindvriendelijk',
        'Vijanden oranje in plaats van rood, zodat ze ook tegen groen opvallen',
      ) +
      tog(
        'motion',
        'Animaties',
        'Uit: rustiger. Geen bewegende knoppen, geen camerazwaai bij een nieuw tijdperk, getallen springen meteen',
      ) +
      seg('uiScale', 'Grootte interface', 'Maakt panelen en tekst groter of kleiner', [
        [0.9, 'S'],
        [1, 'M'],
        [1.15, 'L'],
        [1.3, 'XL'],
      ]) +
      (innerWidth / innerHeight > 2.15
        ? tog('hudWide', 'HUD over volle breedte', 'Ultrabreed scherm: panelen in de hoeken')
        : '') +
      tog('fps', 'Beeldjes per seconde', 'Toon een teller rechtsboven'),
    sound:
      tog('sound', 'Geluid', 'Alle geluid aan of uit (sneltoets M)', sndOn) +
      slider(
        'vol',
        'Volume',
        'Hoe hard alles klinkt',
        0,
        100,
        5,
        Math.round(SET.vol * 100),
        Math.round(SET.vol * 100) + '%',
      ) +
      tog('music', 'Muziek', "Zachte achtergrondmuziek, overdag licht en 's nachts rustig") +
      slider(
        'musicVol',
        'Volume muziek',
        'Los van het hoofdvolume',
        0,
        100,
        5,
        Math.round(SET.musicVol * 100),
        Math.round(SET.musicVol * 100) + '%',
      ) +
      tog('alerts', 'Meldingen', 'Alarm bij aanvallen en vallende meteorieten') +
      tog('uiSounds', 'Klikgeluiden', 'Tikjes bij knoppen en selecteren') +
      tog('muteHidden', 'Stil op de achtergrond', 'Geen geluid als je een ander tabblad bekijkt'),
    control:
      tog('dragSelect', 'Slepen = selecteren', 'Uit: linkermuis slepen verschuift de kaart') +
      tog('edge', 'Randscrollen', 'Kaart schuift als de muis de rand van het scherm raakt') +
      slider(
        'camSpeed',
        'Camerasnelheid',
        'Voor WASD, pijltjes en randscrollen',
        50,
        200,
        10,
        Math.round(SET.camSpeed * 100),
        Math.round(SET.camSpeed * 100) + '%',
      ) +
      tog('invertZoom', 'Zoomen omkeren', 'Muiswiel de andere kant op'),
  };
  openModal(`<button class="quiet x" data-m="pause" aria-label="Terug">${ico('✕')}</button><div class="eyebrow">Instellingen</div><h1>Zoals jij het wilt</h1>
  <div class="settabs" role="tablist">${SET_TABS.map(([k, l]) => `<button role="tab" aria-selected="${setTab === k}" class="${setTab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
  <div class="setpane" role="tabpanel">${tabs[setTab]}</div>
  <div class="row"><button class="primary" data-m="pause">Klaar</button><button class="quiet" data-m="resetset">Standaard herstellen</button></div>`);
}

/** Een instelling omzetten of kiezen, en meteen laten werken. */
function changeSetting(k: string, v?: string | number) {
  if (k === 'sound') return setSound(!sndOn);
  if (k === 'music') return setMusic(!SET.music);
  if (k === 'colorblind') {
    SET.colorblind = !SET.colorblind;
    saveSet();
    return setColorBlind(SET.colorblind); // (figuren worden vanzelf opnieuw gemaakt, zie entKey in render/sync.ts)
  }
  if (k === 'V2') return setView(!store.V2, true);
  if (k === 'peaceful') return give({ c: 'peaceful', on: !G.peaceful });
  // Bij Beeldkwaliteit is v altijd een woord, zoals 'auto' of 'high'
  if (k === 'quality') return setQuality(v as string);
  if (k.startsWith('gfx.')) {
    const g = k.slice(4);
    const gfx: SettingsList = SET.gfx;
    gfx[g] = v === undefined ? !gfx[g] : v;
    saveSet();
    return setQuality('custom');
  }
  const all: SettingsList = SET;
  all[k] = v === undefined ? !all[k] : v;
  saveSet();
  applyLayoutSettings();
  if (k === 'hp') store.uiDirty = true;
  if (k === 'coach' || k === 'uiScale' || k === 'hudWide') setTimeout(measureHud, 30);
}

/**
 * Titelscherm dicht. Met `glideTo` glijdt de camera van het titelshot daarheen; anders (een nieuw of geladen
 * spel zette de camera al neer) gaat meteen het gewone beeld aan.
 */
export function hideTitle(glideTo: PlayCamera | null = null): void {
  const el = $('#title');
  el.hidden = true;
  el.classList.remove('home');
  document.body.classList.remove('titled');
  menuSpeed(lastSpeed || 1); // het tempo van voor het menu (2× of 4×) blijft
  const view = currentTitleView();
  forgetPlayCamera();
  if (glideTo && view) startGlide(view, glideTo);
  else {
    // (nog geen titelbeeld, bijv. Enter in het allereerste beeldje: dan meteen naar het doel)
    if (glideTo) Object.assign(cam, glideTo);
    setTitleView(null);
  }
}

/** Wat het titelscherm meteen opent (zie showTitle hieronder). */
interface TitleOpts {
  setup?: boolean;
  /** Meteen naar Samen spelen (je kwam binnen via een uitnodiging). */
  friends?: boolean;
  challenges?: boolean;
  focus?: string | null;
}
/**
 * Het titelscherm: verder spelen, een nieuwe wereld, uitdagingen, prestaties, uitleg en instellingen.
 * Met `setup` opent meteen het nieuw-spelscherm (zie ui/newgame.ts), met `challenges` de lijst met
 * uitdagingen (zie ui/challenges.ts); `focus` is dan de uitdaging die open staat.
 */
export function showTitle({
  setup = false,
  friends = false,
  challenges = false,
  focus = null,
}: TitleOpts = {}) {
  // Is er iets om mee verder te spelen: het spel dat nu draait (na Hoofdmenu), of een opslag?
  const has_ = isLiveGame() || !!latestSlot(listSlots());
  // Zonder opslag ligt er al een verse wereld achter het titelscherm: die zaadcode bieden we als eerste aan
  const fresh = !has_ && G && G.t <= 5;
  const draft = newGameDraft(fresh);
  const el = $('#title');
  menuSpeed(0);
  el.hidden = false;
  el.scrollTop = 0; // altijd bovenaan beginnen, ook als je eerder naar beneden scrolde
  document.body.classList.add('titled');
  // Het hoofdmenu: groot logo en één lijst met keuzes, zoals in een echte game. "Nieuw spel" opent een tweede
  // lijst met de vier manieren om te beginnen. Pijltjes omhoog/omlaag en Enter werken ook.
  let submenu = false;
  const item = (key: string, label: string, sub: string, cls = '') =>
    `<button class="titem ${cls}" data-t="${key}" role="menuitem"><span class="tl">${label}</span><span class="ts">${sub}</span></button>`;
  const drawHome = () => {
    // "Verder spelen": het spel dat nu draait, anders de nieuwste opslag. Bij een uitdaging staat haar naam
    // erbij, anders de naam van je stad.
    const slots = listSlots();
    const newest = latestSlot(slots);
    const next = isLiveGame() ? currentMeta() : newest ? slots[newest] : null;
    const saved = filledCount(slots);
    const items = submenu
      ? [
          item('quick', 'Snel spel', '±25 minuten · drie tijdperken · meteen beginnen', 'primary'),
          item('new', 'Nieuwe wereld', 'kies je volk, de kaart en hoe je wint'),
          item('challenges', 'Uitdagingen', `${medalCount()} van ${SCENARIOS.length} medailles`),
          item('daily', 'Wereld van de dag', dailyLine()),
          item('back', '← Terug', 'naar het hoofdmenu', 'back'),
        ]
      : [
          next
            ? item(
                'cont',
                'Verder spelen',
                `${slotTitle(next)} · dag ${next.day} · ${AGES[next.age].n}`,
                'primary',
              )
            : '',
          item('newmenu', 'Nieuw spel', 'snel spel · nieuwe wereld · uitdagingen', next ? '' : 'primary'),
          serverHere()
            ? item('friends', 'Samen spelen', 'maak een spel en nodig je vrienden uit')
            : `<button class="titem" data-t="together" role="menuitem" hidden><span class="tl">Ranglijst</span><span class="ts">van vandaag · dorpen van anderen</span></button>`,
          saved ? item('load', 'Laden', `${saved} ${saved === 1 ? 'opslag' : 'opslagen'}`) : '',
          item('profile', 'Prestaties', achievementsLine()),
          item('settings', 'Instellingen', 'geluid · beeld · besturing'),
          item('help', 'Uitleg', 'besturing en spelregels'),
        ];
    el.classList.add('home');
    el.innerHTML = `<div class="thome">
      <div class="tbrand">
        <div class="tag">${submenu ? 'Nieuw spel' : 'Van vuursteen tot sterrenpoort'}</div>
        <div class="logo">Tijdperken</div>
      </div>
      <nav class="tmenu ${submenu ? 'sub' : ''}" role="menu" aria-label="${submenu ? 'Nieuw spel' : 'Hoofdmenu'}">${items.join('')}</nav>
      <div class="tfoot">Negen tijdperken, van vuursteen tot sterrenpoort · je voortgang blijft in deze browser bewaard</div>
    </div>`;
    el.onclick = onHomeClick;
    el.oninput = el.onchange = null;
    el.onkeydown = onHomeKey;
    // Muis en toetsenbord wijzen dezelfde keuze aan: zo licht er altijd maar één regel op
    for (const b of el.querySelectorAll<HTMLElement>('.titem'))
      b.onmouseenter = () => b.focus({ preventScroll: true });
    // De ranglijst is er alleen in de Claude-artifact: de knop verschijnt pas als de gedeelde opslag er is
    if (!submenu && !serverHere())
      togetherAvailable().then(ok => {
        const button = el.querySelector<HTMLElement>('[data-t="together"]');
        if (ok && button) button.hidden = false;
      });
    // Met het toetsenbord meteen kunnen kiezen: de eerste keuze krijgt de focus (zonder te scrollen)
    if (!matchMedia('(pointer:coarse)').matches)
      el.querySelector<HTMLElement>('.titem')?.focus({ preventScroll: true });
  };
  // Pijltjes kiezen een andere regel; Escape gaat in het submenu terug
  const onHomeKey = (e: KeyboardEvent) => {
    const list = [...el.querySelectorAll<HTMLElement>('.titem:not([hidden])')];
    const at = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      list[(at + step + list.length) % list.length]?.focus();
      sfx('tick');
    } else if (e.key === 'Escape' && submenu) {
      e.preventDefault();
      e.stopPropagation();
      submenu = false;
      drawHome();
    }
  };
  // Een sub-scherm (nieuwe wereld, uitdagingen, ...) gebruikt het gewone kaartje: dan is het geen hoofdmenu meer
  const leaveHome = () => {
    el.classList.remove('home');
    el.onkeydown = null;
  };
  // Een nieuwe wereld of uitdaging beginnen: nieuwe wereld, meteen bewaren, titelscherm dicht
  const startGame = (opts: NewGameOptions) => {
    // Voor de zekerheid: nooit beginnen met een volk dat (weer) op slot zit
    if (opts.people && !isPeopleUnlocked(opts.people, playerProfile())) opts.people = DEFAULT_PEOPLE;
    // Je spel van nu eerst op een vrije eigen plek zetten, zodat het niet stilletjes verdwijnt
    const parked = withPlayCamera(parkLiveGame); // (bewaard met de camera van de speler, niet het titelshot)
    newGame(opts);
    save(); // de nieuwe wereld meteen bewaren: hij komt op de automatische plek, in plaats van het vorige spel
    hideTitle();
    if (parked) toast(`Je vorige spel staat bewaard op ${slotName(parked)}.`, 'good');
  };
  // Snel spel vraagt om een tweede klik als je spel van nu anders verloren gaat (alle eigen plekken vol)
  let quickArmedAt = 0;
  const quickGame = () => {
    const atRisk = liveGameAtRisk() && !MANUAL_SLOTS.some(id => !listSlots()[id]);
    const armed = performance.now() - quickArmedAt;
    if (atRisk && !(armed > 400 && armed < 6000)) {
      quickArmedAt = performance.now();
      toast(replaceWarningText(currentMeta()) + ' Klik nogmaals op Snel spel om door te gaan.', 'bad');
      return;
    }
    startGame({ people: draft.people, diff: draft.diff, size: 256, victories: ['quick'], rivals: 1 });
  };
  // Staat je spel van nu alleen op de automatische plek? Dan zegt een zin onder Begin dat het daarna weg is.
  const replaceWarning = () => (liveGameAtRisk() ? replaceWarningText(currentMeta()) : '');
  const openSetup = () => {
    leaveHome();
    showNewGame(el, draft, { warning: replaceWarning(), onBack: drawHome, onStart: startGame });
  };
  const openChallenges = (focusOn: string | null = null) => {
    leaveHome();
    showChallenges(el, { focus: focusOn, warning: replaceWarning(), onBack: drawHome, onStart: startGame });
  };
  const onHomeClick = (e: MouseEvent) => {
    const t = (e.target as HTMLElement).closest('button');
    if (!t) return;
    sfx('tick');
    const k = t.dataset.t;
    if (k === 'newmenu' || k === 'back') {
      submenu = k === 'newmenu';
      drawHome();
      return;
    }
    if (k === 'help') showHelp();
    else if (k === 'settings') showSettings();
    // Hoe het venster ook dichtgaat (Klaar, Esc of een klik ernaast): daarna het titelscherm opnieuw tekenen
    else if (k === 'profile') showProfile({ onClose: drawHome });
    // Snel spel: meteen beginnen met je laatste volk en moeilijkheid, een gewone kaart en één doel
    else if (k === 'quick') quickGame();
    else if (k === 'load') showLoadScreen({ onLoaded: () => hideTitle(), onClose: drawHome });
    else if (k === 'cont') continueGame();
    else {
      // De schermen hieronder vullen het titelscherm zelf (met een kaartje); Terug brengt je hier weer
      leaveHome();
      if (k === 'new') openSetup();
      else if (k === 'challenges') openChallenges();
      else if (k === 'daily') openChallenges(DAILY);
      else if (k === 'together') showTogether(el, { onBack: drawHome });
      else if (k === 'friends') showLobby(el, { onBack: drawHome });
    }
  };
  // Verder met het spel dat nu draait, of de nieuwste opslag laden (bijv. na een verloren spel).
  // Lukt laden niet, dan meteen het laadscherm met de melding erin: een gewone melding valt achter het titelscherm.
  // Daarna glijdt de camera van het titelshot naar waar je speelde (of naar de camera uit de opslag).
  const continueGame = () => {
    const newest = latestSlot(listSlots());
    const live = isLiveGame(),
      titleCam = { x: cam.x, y: cam.y, z: cam.z };
    if (!live && !(newest && loadSlot(newest))) {
      showLoadScreen({
        onLoaded: () => hideTitle(),
        onClose: drawHome,
        message: 'Deze opslag kon niet geladen worden. Kies een andere plek.',
      });
      return;
    }
    let target = live ? savedPlayCamera() : null;
    if (!live) {
      // De opslag zette de camera al neer: dat is het doel, en de vlucht begint nog bij het titelshot
      target = { x: cam.x, y: cam.y, z: cam.z };
      Object.assign(cam, titleCam);
    }
    hideTitle(target);
  };
  if (setup) openSetup();
  else if (friends) showLobby(el, { onBack: drawHome });
  else if (challenges) openChallenges(focus);
  else drawHome();
}
$('#menuBtn').onclick = () => openPause();
export function showHelp() {
  openModal(`<button class="quiet x" data-m="close" aria-label="Sluiten">${ico('✕')}</button><div class="eyebrow">Welkom in ${placeName()}</div><h1>Bouw. Groei. Overleef.</h1>
  <p>Leid je stam van de <b>steentijd</b> naar het <b>sterrentijdperk</b>, in negen hoofdstukken. Elk tijdperk onthult nieuwe grondstoffen op de kaart: koper en tin, ijzer, goud, kolen, olie en zand, lithium en tot slot sterrenmetaal uit meteorieten. In de Gouden Eeuw maak je buskruit in een kruitmolen.</p>
  <p>Je <b>dorpelingen</b> werken vanzelf op wat het hardst nodig is. Wil je regie, geef ze dan een vaste taak in het paneel <b>Dorp</b>, of selecteer ze en klik op een boom, ader of bouwplaats.</p>
  <p>'s <b>Nachts</b> gaan dorpelingen buiten het licht naar huis. Elke tweede nacht vallen vijanden aan. Bouw torens, train een <b>leger</b> en verover de kampen op de kaart voor buit en grond.</p>
  <p>Herken iedereen aan de schijf eronder: <b>blauw</b> is jouw leger, <b>rood</b> is de vijand, licht zijn je dorpelingen. Soms valt er een <b>meteoriet</b>: rond de krater liggen daarna nieuwe ertsen.</p>
  <p><b>Je leger besturen.</b> Maak van een selectie een <b>groep</b>: klik op de <b>+</b> rechts boven de onderbalk (of Ctrl+Shift+F1 – F5). Daarna kies je de groep met één klik of F1 – F5; nog een keer klikken brengt je ernaartoe. Groep veranderen: selecteer eenheden en rechtsklik of Ctrl-klik op de groep (telefoon: vasthouden). Een rood stipje betekent: die groep vecht. Lopen ze samen, dan gaan ze in <b>formatie</b>: de voorhoede voorop, schutters erachter en geschut achteraan, en ze komen tegelijk aan in het tempo van de traagste. Met <b>Naar huis</b> rent iedereen op volle snelheid. Wie vecht, wordt beter: na 3, 8 en 15 verslagen vijanden wordt een soldaat <b>veteraan</b>, <b>elite</b> en <b>held</b>, telkens met 10% meer schade en leven. Je ziet het aan de gouden streepjes boven zijn hoofd.</p>
  <p><b>Muren</b> houden vijanden echt tegen: ze moeten erdoorheen hakken. Bouw een <b>poort</b> zodat je eigen mensen erdoor kunnen. <b>Wegen</b> laten iedereen sneller lopen. In het paneel <b>Verbeteren</b> zie je per verbetering precies wat ze oplevert (nu → straks): werktuigen, wapens, gebouwen en uitvindingen, en soms vraagt een <b>gebeurtenis</b> om een keuze.</p>
  <p>Elk nieuw tijdperk ontgrendelt <b>verbeteringen</b> voor wat je al hebt: gebouwen gaan een niveau omhoog, je dorpelingen krijgen betere werktuigen en je leger beter pantser. Welke er klaarstaan, zie je in het paneel <b>Verbeteren</b>.</p>
  <p>Zin in iets anders? Onder <b>Uitdagingen</b> staan opdrachten met eigen regels, zoals een lange winter of geen leger, en een doel binnen een tijd. Haal je het, dan krijg je een medaille. De <b>wereld van de dag</b> is elke dag nieuw en voor iedereen hetzelfde.</p>
  <p>Even spelen? Kies <b>Snel spel</b>: drie tijdperken in ongeveer 25 minuten. Bij een <b>nieuwe wereld</b> kies je je volk, de moeilijkheid, de kaart en hoe je wint: de sterrenpoort bouwen, 30 nachten overleven, een kort spel tot de Gouden Eeuw of alle rivalen verslaan (Verovering). Je doelen staan op de doelenkaart onder <b>Winnen</b> (op een telefoon: knop <b>Doel</b>). Met dezelfde <b>zaadcode</b> krijg je dezelfde wereld; je vindt hem onder <b>Menu</b>.</p>
  <p><b>Rivalen</b> zijn andere volken op de kaart (je kiest er 0 tot 3 bij een nieuwe wereld). Ze bouwen en gaan door de tijdperken net als jij, en vallen soms overdag aan. Hun land heeft hun kleur; in het paneel <b>Leger</b> zie je hoe sterk ze zijn. Verwoest hun stamhuis: dan zijn ze verslagen en wordt hun land van jou. Versla ze allemaal en je wint met <b>Verovering</b>.</p>
  <p>Elk tijdperk heeft één <b>wereldwonder</b>, zoals het Hunebed of de Eiffeltoren (bouwcategorie <b>Wonderen</b>). Elk wonder bestaat maar één keer per wereld en geeft een sterke bonus. Een rivaal met het karakter Bouwer bouwt ook wonderen. Op de doelenkaart zie je als hij ervoor spaart of eraan bouwt: sloop zijn bouwplaats of wees sneller. Is hij eerder klaar, dan is het wonder bezet tot je het verwoest of hem verslaat. Met vier wonderen tegelijk kun je winnen.</p>
  <p>Elk <b>volk</b> heeft eigen voordelen; je ziet ze onder <b>Menu</b>, en in het overzicht onderin als je niets hebt geselecteerd.</p>
  <p>Onderweg haal je <b>prestaties</b>, zoals een nieuw tijdperk of een veroverd kamp. Sommige spelen een nieuw volk vrij. Aan het eind krijg je een <b>score</b> en misschien een medaille. Alles staat onder <b>Prestaties</b> in het menu.</p>
  <p><b>Opslaan</b> gaat vanzelf, elke minuut. Wil je een moment bewaren, kies dan onder <b>Menu → Opslaan</b> een van drie plekken; onder <b>Laden</b> ga je daar weer naartoe.</p>
  <p>Na je eerste minuut en bij elk nieuw tijdperk kies je een <b>zegening</b>: één van drie kaarten met een voordeel voor de rest van het spel. Sommige hebben ook een nadeel. Je zegeningen staan bovenaan <b>Verbeteren</b>.</p>
  <div class="keys"><kbd>Slepen</kbd><span>Selectiekader (met Shift: erbij)</span><kbd>Rechts slepen · WASD</kbd><span>Kaart verschuiven · scroll om te zoomen</span><kbd>Klik</kbd><span>Bekijken en selecteren</span><kbd>Dubbelklik · Ctrl-klik</kbd><span>Alles van dat soort in beeld</span><kbd>Rechtsklik</kbd><span>Opdracht: lopen, aanvallen, verzamelen</span><kbd>Q · I</kbd><span>Hele leger · stilstaande dorpelingen</span><kbd>E</kbd><span>Gebied uitbreiden</span><kbd>V</kbd><span>Bovenaanzicht (2D) of 3D</span><kbd>, · . · middelste muisknop</kbd><span>3D-beeld draaien (ook met de knoppen op de minikaart, of met twee vingers)</span><kbd>Spatie · [ ]</kbd><span>Pauze · langzamer / sneller</span><kbd>1 – 9</kbd><span>Gebouw uit de bouwbalk kiezen</span><kbd>Ctrl+Shift+F1 – F5 · F1 – F5</kbd><span>Groep maken · groep kiezen (twee keer: ernaartoe). Of met de knoppen rechts boven de onderbalk</span><kbd>S · F · R</kbd><span>Leger: stop · aanvalsmars · patrouille</span><kbd>Shift-klik trainen</kbd><span>Vijf eenheden tegelijk in de wachtrij</span><kbd>Slepen bij muur of weg</kbd><span>Hele lijn in één keer bouwen</span><kbd>Delete</kbd><span>Sloopmodus (of: geselecteerd gebouw afbreken)</span><kbd>Z X C B G N</kbd><span>Bouwcategorie wisselen (G: sfeer, N: wereldwonderen)</span><kbd>P · M</kbd><span>Paneel · geluid</span><kbd>Esc</kbd><span>Annuleren</span></div>
  <div class="row"><button class="primary" data-m="close">Op avontuur →</button></div>`);
}
