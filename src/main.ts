// Startpunt van het spel: laadt alle onderdelen en draait de spellus (elk beeldje opnieuw tekenen).
import './styles/index.css';
import { loadingDone, setLoading } from './core/loading';
// Laad alle onderdelen in een vaste volgorde, zodat hun opstartcode (scène, knoppen) draait.
import './config';
import './util/dom';
import './util/math';
import './util/random';
import './core/settings';
import './core/profile';
import './data/achievements';
import './data/ages';
import './data/buildings';
import './data/names';
import './data/nodes';
import './data/resources';
import './data/score';
import './data/tech';
import './data/units';
import './world/pathfinding';
import './world/world';
import './game/age';
import './game/buildings';
import './game/caches';
import './game/chapters';
import './game/economy';
import './game/entities';
import './game/events';
import './game/fx';
import './game/military';
import './game/placement';
import './game/save';
import './game/state';
import './game/time';
import './game/update';
import './game/upgrades';
import './game/villagers';
import './render/scene';
import './render/camera';
import './render/kit';
import './render/models';
import './render/decals';
import './render/effects';
import './render/ghost';
import { photosReady, preparePhotos, takePhotos } from './render/icons';
import './render/lighting';
import './render/minimap';
import './render/nodes';
import './render/overlay';
import './render/people';
import './render/picking';
import './render/render';
import './render/sync';
import './render/terrain';
import './input/cursors';
import './input/input';
import './input/nozoom';
import './input/selection';
import './audio/sound';
import './ui/format';
import './ui/achievements';
import './ui/connect';
import './ui/age';
import './ui/blessings';
import './ui/buildmenu';
import './ui/coach';
import './ui/endscreen';
import './ui/event';
import './ui/header';
import './ui/hover';
import './ui/hud';
import './ui/inspector';
import './ui/modals';
import './ui/objectives';
import './ui/panel';
import './ui/peoples';
import './ui/profile';
import './ui/panes/defense';
import './ui/panes/jobs';
import './ui/panes/log';
import './ui/panes/upgrades';
import './ui/rivals';
import './ui/resources';
import { store } from './core/store';
import { SET } from './core/settings';
import { RKEYS } from './data/resources';
import { G, newGame } from './game/state';
import { sel } from './core/sel';
import { gameText, load, loadText, save } from './ui/storage';
import { tickView } from './ui/tickview';
import { rememberPositions, update } from './game/update';
import { drag, keys, mouse, refreshMouseTile, setView } from './input/input';
import {
  TITLE_REACH,
  TURN_SPEED,
  clampCam,
  forgetPlayCamera,
  panScreen,
  rememberPlayCamera,
  s2t,
  savedPlayCamera,
  setTitleView,
  turnCamera,
  updateCamera,
  updateTurn,
  withPlayCamera,
} from './render/camera';
import { inGlide, stopCinematic } from './render/cinematic';
import { viewYaw } from './core/view';
import { renderMini } from './render/minimap';
import { prepareFrame, render } from './render/render';
import { askAllShaders } from './render/later';
import { materialsLoaded, showMaterialsNow, stepMaterials } from './render/matload';
import { treesLoading } from './render/treeatlas';
import { shadersReady } from './render/warmup';
import { R3, cam, worldEl } from './render/scene';
import { onAgeChange } from './ui/age';
import { checkBlessing } from './ui/blessings';
import { renderCmd } from './ui/buildmenu';
import { updateHeader, updateWorldTop } from './ui/header';
import { updateHover } from './ui/hover';
import { renderInspector } from './ui/inspector';
import { renderGroups } from './ui/army';
import { showTitle } from './ui/modals';
import { renderChronicle } from './ui/objectives';
import { renderDefense } from './ui/panes/defense';
import { renderJobs } from './ui/panes/jobs';
import { renderLog } from './ui/panes/log';
import { renderFriends } from './ui/friends';
import { renderUpgrades } from './ui/panes/upgrades';
import { renderRivals } from './ui/rivals';
import { renderTopBars } from './ui/finale';
import { rate, tickResourceNumbers } from './ui/resources';
import { $, isCompact } from './util/dom';
import { measure } from './core/perf';
import { errorHooks, reportError } from './core/errors';
import { tickMusic } from './audio/music';
import { darkness } from './game/time';
import { isRaider } from './game/military';
import { setColorBlind } from './render/kit';
import { COARSE, initQuality, tickQuality } from './render/quality';
import { menuSpeed, setSpeed, toast } from './ui/hud';
import { playOnline } from './online/play';
import { codeFromLink } from './online/session';
import { serverHere } from './online/server';
import { AGES } from './data/ages';
import { QUICK_AGE } from './data/victories';
import { pruneSelection } from './input/selection';

/** De allereerste wereld: een snel spel op een gewone kaart (zie data/victories.ts). */
const FIRST_GAME = { victories: ['quick'], size: 256 };

let skipFrame = false;
let lastT = performance.now(),
  acc = 0,
  uiT = 0,
  miniT = 0,
  miniYaw = NaN, // de draaiing waarmee de minikaart het laatst getekend is
  saveT = 0,
  savedDay = -1; // de dag waarop het laatst automatisch opgeslagen is
// (één keer opzoeken, niet elk beeldje)
const modalEl = $('#modal'),
  titleEl = $('#title');
const edge = { x: -1, y: -1 };
addEventListener('mousemove', e => {
  edge.x = e.clientX;
  edge.y = e.clientY;
});
document.addEventListener('mouseleave', () => {
  edge.x = -1;
});
addEventListener('blur', () => {
  edge.x = -1;
});
/**
 * Elk beeldje. Het volgende beeldje vragen we meteen aan: zo stopt de lus nooit, ook niet als er in een van de
 * onderdelen iets misgaat (dan wordt de fout gemeld en gaat het volgende beeldje gewoon door).
 */
function frame(now: number) {
  requestAnimationFrame(frame);
  try {
    tick(now);
  } catch (e) {
    reportError('de spellus', e);
  }
}
function tick(now: number) {
  const realDt = (now - lastT) / 1000,
    rdt = Math.min(0.1, realDt);
  lastT = now;
  if (modalEl.hidden) {
    const pp = 900 * rdt * (SET.camSpeed || 1);
    let kx = 0,
      ky = 0;
    if (keys.has('w') || keys.has('arrowup')) ky -= 1;
    if ((keys.has('s') && !sel.us.size) || keys.has('arrowdown')) ky += 1;
    if (keys.has('a') || keys.has('arrowleft')) kx += 1;
    if (keys.has('d') || keys.has('arrowright')) kx -= 1;
    if (SET.edge && edge.x >= 0 && !drag && !mouse.touch && titleEl.hidden) {
      const m = 10;
      if (edge.x < m) kx += 1;
      else if (edge.x > innerWidth - m) kx -= 1;
      if (edge.y < m) ky -= 1;
      else if (edge.y > innerHeight - m) ky += 1;
    }
    if (kx || ky) panScreen(kx * pp, ky * pp);
    // Draaien met , en . (alleen in 3D; in het bovenaanzicht zet de toets eerst 3D aan, zie input.ts)
    const turn = (keys.has('.') ? 1 : 0) - (keys.has(',') ? 1 : 0);
    if (turn) turnCamera(turn * TURN_SPEED * rdt * (SET.camSpeed || 1));
  }
  updateTurn(rdt);
  if (!titleEl.hidden) orbitTitle(rdt);
  else if (titleYaw !== null) {
    // Het titelscherm is dicht (meestal via leaveTitle, die zelf de camera terugzet of laat glijden)
    // Ging het anders (bijv. een script), zet dan zelf de camera van de speler terug
    titleYaw = null;
    const home = savedPlayCamera();
    if (!inGlide()) {
      if (home) Object.assign(cam, home);
      setTitleView(null);
    }
    forgetPlayCamera();
  }
  if (cam.tx != null) {
    const k = 1 - Math.pow(0.002, rdt);
    cam.x += (cam.tx - cam.x) * k;
    cam.y += (cam.ty! - cam.y) * k;
    if (Math.abs(cam.tx - cam.x) < 0.02 && Math.abs(cam.ty! - cam.y) < 0.02) cam.tx = null;
  }
  // Vloeiend zoomen: elke beeldje een stukje dichter bij de gewenste zoom
  if (cam.tz != null) {
    const before = cam.anchor && s2t(cam.anchor[0], cam.anchor[1]);
    cam.z += (cam.tz - cam.z) * (1 - Math.pow(0.00002, rdt));
    if (Math.abs(cam.tz - cam.z) < 0.001) cam.z = cam.tz;
    updateCamera();
    if (before) {
      const after = s2t(cam.anchor![0], cam.anchor![1]);
      cam.x += before[0] - after[0];
      cam.y += before[1] - after[1];
      cam.tx = null;
      clampCam();
    }
    if (cam.z === cam.tz) cam.tz = null;
  }
  if (store.shake > 0) store.shake = Math.max(0, store.shake - rdt);
  refreshMouseTile(); // de camera kan verschoven zijn: dan ligt er een andere tegel onder de muis
  let t0 = performance.now();
  if (store.online) playOnline(rdt);
  else if (G.speed && !G.over) {
    // Hit-stop: na een grote klap (kampioen verslagen, kamp veroverd) loopt de tijd heel even bijna stil.
    // Dat geeft gewicht aan het moment; het spel zelf rekent gewoon door, alleen langzamer.
    const slow = store.hitStop > 0 ? 0.12 : 1;
    if (store.hitStop > 0) store.hitStop -= rdt;
    acc += rdt * G.speed * slow;
    let n = 0;
    while (acc >= 1 / 30 && n < 16) {
      rememberPositions();
      update(1 / 30);
      tickView(1 / 30);
      acc -= 1 / 30;
      n++;
    }
    if (n >= 16) acc = 0;
  }
  // Hoe ver we tussen twee speltikken zitten (0..1): figuren worden daar tussenin getekend,
  // zodat ze ook op een 120 Hz-scherm vloeiend lopen terwijl het spel 30 keer per seconde rekent.
  if (!store.online) store.alpha = G.speed && !G.over ? Math.min(1, acc * 30) : 1;
  measure('sim', t0);
  t0 = performance.now();
  // Achter een venster (pauze, een keuze) is de wereld wazig en staat hij meestal stil: dan is 30 beeldjes
  // per seconde genoeg. Dat scheelt de videokaart de helft, vooral op grote schermen.
  skipFrame = !modalEl.hidden && !skipFrame;
  if (!skipFrame) render();
  // Muziek: overdag licht, 's nachts rustig, donkerder tijdens een aanval (niet op het titelscherm)
  tickMusic(titleEl.hidden ? darkness() : 0.5, titleEl.hidden && G.foes.some(isRaider));
  // Echte tijd (tot 1 s), anders lijkt een traag apparaat sneller dan het is
  const frameTime = Math.min(1, realDt);
  // Niet op het titelscherm: dat wijde shot is zwaarder dan het spel en zou de kwaliteit onnodig omlaag zetten
  if (titleEl.hidden) tickQuality(frameTime);
  if (SET.fps) showFps(frameTime);
  measure('render', t0);
  t0 = performance.now();
  updateHover();
  uiT -= rdt;
  if (uiT <= 0 || store.uiDirty) {
    if (uiT <= 0) mouse.moved = true; // de wereld onder de muis verandert ook stil: uitleg bijwerken (op de klok)
    uiT = 0.25;
    store.uiDirty = false;
    if (store.curAge !== G.age) onAgeChange();
    pruneSelection();
    updateHeader();
    updateWorldTop();
    renderChronicle();
    renderUpgrades();
    renderJobs();
    renderDefense();
    renderRivals();
    renderTopBars(); // balken bovenaan: de sterrenpoort die oplaadt en een kampioen
    renderLog();
    renderFriends(); // samen spelen: wie er meedoen
    renderInspector();
    renderGroups(); // groepenbalk boven de onderbalk (zie ui/army.ts)
    renderCmd();
    checkBlessing(); // ligt er een zegening klaar om te kiezen?
  }
  takePhotos(); // plaatjes voor de menu's: een paar per beeldje, zodat er niets hapert
  tickResourceNumbers(rdt); // grondstofgetallen tellen vloeiend op
  measure('ui', t0);
  miniT -= rdt;
  // Draait het beeld, dan draait de minikaart vlot mee (anders is hij elke 0,4 seconde genoeg)
  const turned = viewYaw() !== miniYaw;
  if (miniT <= 0 || (turned && miniT < 0.35)) {
    miniT = 0.4;
    miniYaw = viewYaw();
    t0 = performance.now();
    renderMini();
    measure('mini', t0);
  }
  store.rateT -= rdt;
  if (store.rateT <= 0) {
    store.rateT = 5;
    if (store.rateSnap) {
      const gt = G.t - store.rateSnap.t;
      if (gt > 0)
        for (const k of RKEYS) {
          const r = ((G.res[k] - store.rateSnap.r[k]) / gt) * 60;
          rate[k] = rate[k] === undefined ? r : rate[k] * 0.6 + r * 0.4;
        }
    }
    store.rateSnap = { t: G.t, r: { ...G.res } };
  }
  // Echte tijd tellen (ook als het spel hapert), zodat automatisch opslaan echt elke minuut gebeurt.
  // Ook bij elke nieuwe dag: dan kun je altijd verder vanaf de laatste ochtend.
  saveT += Math.min(realDt, 5);
  if (G.day !== savedDay) {
    savedDay = G.day;
    saveT = 61;
  }
  if (saveT > 60) {
    saveT = 0;
    // Niet op het titelscherm: daar ligt soms een wereld waarin je nog niet speelt
    if (!G.over && SET.autosave && titleEl.hidden) save();
  }
}
// ---- Het titelscherm: een laag shot van je dorp, met een camera die langzaam rond het stamhuis draait ----
let titleYaw: number | null = null; // de draaiing van het titelshot; null als het titelscherm dicht is
// Kanteling en zoom van het titelshot per kwaliteit
const WIDE_TITLE = { pitch: 0.5, z: 0.8 },
  MID_TITLE = { pitch: 0.6, z: 0.85 },
  LIGHT_TITLE = { pitch: 0.7, z: 0.9 };
function orbitTitle(rdt: number) {
  if (titleYaw === null) {
    // Net open: de camera van de speler onthouden ("Verder spelen" glijdt daarheen terug)
    stopCinematic();
    rememberPlayCamera();
    titleYaw = store.yaw;
  }
  if (SET.motion) titleYaw += rdt * 0.03;
  // Op "hoog" het wijde lage shot. Op "laag" en op een telefoon of tablet: steiler en dichterbij, dan is er
  // veel minder wereld te tekenen (het wijde shot heeft drie keer zoveel driehoeken). "Middel" zit ertussenin.
  const pose =
    store.quality === 'low' || COARSE ? LIGHT_TITLE : store.quality === 'mid' ? MID_TITLE : WIDE_TITLE;
  // Geen stamhuis: rond de onthouden plek van de speler (rememberPlayCamera hierboven zette die altijd al)
  const hall = G.bs.find(b => b.type === 'townhall'),
    home = savedPlayCamera()!;
  const hx = hall ? hall.x + 1 : home.x,
    hy = hall ? hall.y + 1 : home.y;
  // Het stamhuis rechts van het menu: het midden van het beeld 7 tegels naar links (langs 'rechts' op het
  // scherm). Op een telefoon of een staand scherm staat het menu eroverheen, dan het stamhuis in het midden.
  // En een paar tegels vooruit kijken: dan staat het dorp wat lager in beeld, met het land erachter.
  const side = isCompact() || innerHeight > innerWidth ? 0 : 7,
    ahead = 3;
  cam.x = hx - side * Math.cos(titleYaw) - ahead * Math.sin(titleYaw);
  cam.y = hy + side * Math.sin(titleYaw) - ahead * Math.cos(titleYaw);
  cam.z = pose.z;
  cam.tx = cam.tz = null;
  cam.anchor = null;
  clampCam();
  setTitleView({ pitch: pose.pitch, yaw: titleYaw, reach: TITLE_REACH });
}
// Teller met beeldjes per seconde (aan te zetten in de instellingen)
const fpsEl = Object.assign(document.createElement('div'), { id: 'fps', hidden: !SET.fps });
document.body.appendChild(fpsEl);
let fpsFrames = 0,
  fpsTime = 0;
function showFps(rdt: number) {
  fpsFrames++;
  fpsTime += rdt;
  if (fpsTime < 0.5) return;
  fpsEl.textContent = Math.round(fpsFrames / fpsTime) + ' fps';
  fpsFrames = fpsTime = 0;
}
export function measureHud() {
  const ds = document.documentElement.style,
    w = worldEl.getBoundingClientRect();
  if (isCompact()) {
    // (een verborgen deel, zoals #buffs zonder bonussen, telt niet mee: zijn onderkant is 0)
    const bt = Math.max(
      ...['#ageplate', '#resPanel', '#objectives', '#buffs'].map(s => $(s).getBoundingClientRect().bottom),
    );
    ds.setProperty('--topH', Math.round(bt - w.top) + 'px');
    ds.setProperty('--barH', $('#bar').offsetHeight + 'px');
    // (Hoe hoog de knoppen Dorp, Leger, ... zijn, meet ui/panel.ts: --sideH)
  } else {
    ds.removeProperty('--topH');
    ds.removeProperty('--barH');
    // Zo breed is het blok met tijd en tijdperk: de grondstoffenstrook blijft links daarvan (zie clarity.css)
    ds.setProperty('--agew', Math.ceil($('#ageplate').getBoundingClientRect().width) + 'px');
  }
}
try {
  const ro = new ResizeObserver(measureHud);
  for (const s of ['#ageplate', '#resPanel', '#objectives', '#buffs', '#bar']) ro.observe($(s));
} catch (e) {
  addEventListener('resize', measureHud);
}
/** Wat een nieuwe versie van de pagina meekrijgt van de vorige: de spelstand. */
interface HotData {
  save?: string | null;
}
/** Hot-reload van de claude.ai-artifactomgeving: een nieuwe versie speelt verder met de oude spelstand. */
interface HotReload {
  data?: HotData;
  ready?: (start: (data?: HotData) => void) => void;
  snapshot?: (take: () => HotData) => void;
}
// Alleen in de artifactomgeving van claude.ai staat er iets op window.claude.
declare global {
  interface Window {
    claude?: { hot?: HotReload };
  }
}
let started = false;
function start(data?: HotData) {
  if (started) return; // (de hot-reload-omgeving mag dit niet twee keer laten draaien: dan liepen er twee lussen)
  started = true;
  errorHooks.pause = () => menuSpeed(0);
  setColorBlind(!!SET.colorblind);
  errorHooks.toast = msg => toast(msg, 'bad');
  initQuality(); // kiest de beeldkwaliteit en zet daarna de schermgrootte
  try {
    if (localStorage.getItem('tijdperken-view') === '2d') store.V2 = true;
  } catch (e) {}
  setView(store.V2, true); // zonder melding: zet alleen de knoppen 2D/3D goed
  let ok = false;
  if (data && data.save) {
    try {
      ok = loadText(data.save);
    } catch (e) {
      ok = false;
    }
  }
  const fromHot = ok;
  if (!ok) ok = load();
  // Kwam je binnen via de link van een vriend? Dan eerst het spel van die vriend.
  const invited = !!codeFromLink() && serverHere();
  // De allereerste keer (geen opslag en nog nooit een spel gespeeld): meteen spelen, met een snel spel van
  // ongeveer 25 minuten. Het titelscherm met alle keuzes komt pas daarna.
  const firstVisit = !ok && !invited && (store.profile?.games ?? 0) === 0;
  if (!ok) newGame(firstVisit ? FIRST_GAME : {});
  if (fromHot) {
    // (verder spelen na een nieuwe versie van de pagina: geen titelscherm)
  } else if (firstVisit) {
    setSpeed(1);
    toast(`Welkom! Bereik de ${AGES[QUICK_AGE].n} in een snel spel. Volg de stap bovenin.`, 'age');
  } else showTitle({ friends: invited });
  measureHud();
  // Eerst alles klaarzetten zonder te tekenen: dan weten we welke shaders er nodig zijn (zie warmup.ts)
  try {
    prepareFrame();
    askAllShaders();
    preparePhotos();
  } catch (e) {
    reportError('het klaarzetten van de wereld', e);
  }
  askedAt = performance.now();
  requestAnimationFrame(waitForWorld);
}
/**
 * Zo lang (in milliseconden) blijft het laadscherm hooguit staan voor de foto's van steen, hout en blad, en voor de
 * shaders. Duurt het langer, dan begint het spel gewoon vast.
 */
const PHOTOS_WAIT = 8000,
  SHADERS_WAIT = 15000;
let askedAt = 0;
function waitForWorld(): void {
  const waited = performance.now() - askedAt,
    photos = waited > PHOTOS_WAIT ? 1 : materialsLoaded() * (treesLoading() ? 0.9 : 1),
    shaders = waited > SHADERS_WAIT ? 1 : Math.min(shadersReady(R3), photosReady());
  setLoading(0.1 + photos * 0.5 + shaders * 0.4);
  if (photos < 1 || shaders < 1) {
    stepMaterials(0); // (elk beeldje gaat er een foto naar de videokaart)
    requestAnimationFrame(waitForWorld);
    return;
  }
  showMaterialsNow();
  lastT = performance.now(); // (het laden telt niet mee als speeltijd)
  requestAnimationFrame(frame);
  requestAnimationFrame(loadingDone); // (meteen na het eerste beeld)
}
if (import.meta.env.DEV) import('./debug');
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot)
  try {
    // (op het titelscherm met de camera van de speler, niet het draaiende titelshot)
    hot.snapshot(() => ({ save: G && !store.online ? withPlayCamera(gameText) : null }));
  } catch (e) {}
if (hot && hot.ready) hot.ready(start);
else start((hot && hot.data) || {});
