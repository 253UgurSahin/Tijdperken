// Zon, maan, seizoenen en lampen bij nacht.
import * as T3 from 'three';
import { store } from '../core/store';
import { SET } from '../core/settings';
import { lights } from '../game/caches';
import { allBuildings } from '../game/players';
import { G } from '../game/state';
import { chargeFrac } from '../data/finale';
import { isCharging } from '../game/finale';
import { FAR_DIST, camDist, isFar } from './camera';
import { GLOWS, glowAt, glowsBegin, glowsEnd } from './decals';
import { lampSwitchAt, nightWarmup, setCityNight, setLitLamps } from './kit';
import { doorLight, litShares } from './nightclock';
import { B } from '../data/buildings';
import type { Building } from '../types';
import { nearestK } from '../util/nearest';
import { CAM3, PL, R3, S3, SUN_DIR, cam, hemi, sun } from './scene';
import { keepsLight, setBloomDarkness, setGradeTime } from './post';
import { toLight, toScreen } from './truelight';
import { sunDirAt } from '../util/sunpath';
import { setSkyShine } from './surface';

// Alle lichtkleuren hieronder zijn echte lichtsterktes (zie truelight.ts), geen schermkleuren.
// Zonlicht: perzik bij zonsopkomst, warm wit rond 12 uur, goud en dan oranje bij zonsondergang.
// 's Nachts schijnt de maan (COLD).
const DAWN = new T3.Color(1.0, 0.68, 0.42),
  NOON = new T3.Color(1.0, 0.93, 0.82),
  EVE = new T3.Color(1.0, 0.6, 0.3),
  EVE_LATE = new T3.Color(1.0, 0.4, 0.17),
  COLD = new T3.Color(0.42, 0.56, 0.95),
  // Licht van de lucht: blauwig overdag, paarsig in de schemering, donkerblauw 's nachts
  SKYD = new T3.Color(0.68, 0.84, 1.12),
  SKY_DUSK = new T3.Color(0.72, 0.6, 0.88),
  SKYN = new T3.Color(0.2, 0.3, 0.62),
  // Licht dat van de grond terugkaatst op muren: warm van gras en aarde overdag, donkerblauw 's nachts
  BOUNCE_DAY = new T3.Color(0.36, 0.33, 0.22),
  BOUNCE_NIGHT = new T3.Color(0.05, 0.07, 0.13),
  // Nevel in de verte (schermkleuren: die rekent de shader zelf om)
  FOGD = new T3.Color('#b9c6cc'),
  FOGN = new T3.Color('#0f1626'),
  FOGDUSK = new T3.Color('#d9a67f'),
  // Bewolkt (regen of sneeuw): lucht en nevel trekken grijs
  OVERCAST = new T3.Color('#bcc4cc');
// Hoe sterk zon, maan en lucht schijnen. Zon tegen lucht is ongeveer 4 op 1, zoals op een heldere dag buiten.
const SUN_POWER = 2.75,
  MOON_POWER = 0.62,
  SKY_POWER = 0.76,
  SKY_POWER_NIGHT = 0.52;
/** De lucht is aan de kant van de zon lichter dan aan de andere kant: zo ver helt het licht van de lucht daarheen. */
const SKY_LEAN = 0.3;
// Sfeer per tijdperk, heel subtiel: Gouden Eeuw warm, industrie wat heiiger, sterrentijd koeler.
// [zonkleur, mistkleur, hoe sterk (0..1)]
const AGE_MOOD = (
  [
    null,
    null,
    null,
    null,
    ['#ffe0a8', '#b9b394', 0.35],
    ['#f2e8d8', '#a9a69c', 0.5],
    null,
    ['#eef4ff', '#9fb2bc', 0.3],
    ['#e2e4ff', '#9ea4c8', 0.4],
  ] as ([string, string, number] | null)[]
).map((m): [T3.Color, T3.Color, number] | null => m && [new T3.Color(m[0]), new T3.Color(m[1]), m[2]]);
// Zoveel lichtvlekken van lampen op de grond hooguit (de dichtstbijzijnde)
const MAX_GLOWS = 96;
// Zoveel huizen hooguit met een warm schijnsel voor de deur (de dichtstbijzijnde)
const MAX_DOORS = 64;
// Kleur van de lichtvlekken: warm (vuur, olielamp) en koel (elektrisch). Het warme licht is diep oranje: geler
// wordt op groen maanlichtgras olijfgroen in plaats van warm.
const GLOW_WARM = new T3.Color(255 / 255, 128 / 255, 50 / 255),
  GLOW_COLD = new T3.Color(200 / 255, 225 / 255, 255 / 255),
  // Licht uit een deur: dezelfde gele kleur als de ramen erboven, zodat het bij het huis hoort (geen vuurtje)
  GLOW_DOOR = new T3.Color(255 / 255, 195 / 255, 120 / 255),
  PL_WARM = new T3.Color('#ff7f36'),
  PL_COLD = new T3.Color('#dfe8ff');
// Steeds hergebruikte lijsten (geen nieuwe lijsten per beeldje): lampen en huizen in de buurt
const nearLamps: (typeof lights)[number][] = [],
  nearHomes: Building[] = [];
// Hangen de lampen (PL) nu in de scène, en zijn we "ver" voor de lampen? (zie lighting)
let lampsIn = true,
  lampsFar = false;
// Staan de onzichtbare ramen en lampkop voor het vooraf klaarmaken al in de scène? (zie lighting)
let warmupAdded = false;
/**
 * Lampen in of uit de scène halen betekent andere shaders (met of zonder puntlichten). Die van de nacht
 * maken we één keer vooraf klaar, bij het eerste beeldje: anders hapert het spel bij de eerste schemering.
 */
export function precompileNightShaders(): void {
  const hadLamps = lampsIn,
    glowsShown = GLOWS.visible;
  if (!hadLamps) for (const p of PL) S3.add(p);
  // (de lichtvlekken zijn overdag verborgen; even zichtbaar, zodat ook hun shader klaar is)
  GLOWS.visible = true;
  try {
    R3.compile(S3, CAM3);
  } finally {
    if (!hadLamps) for (const p of PL) S3.remove(p);
    GLOWS.visible = glowsShown;
  }
}
const moodSun = new T3.Color('#ffffff'),
  moodFog = FOGD.clone(),
  wantSun = new T3.Color(),
  wantFog = new T3.Color(),
  fogNow = new T3.Color(),
  sunTint = new T3.Color();
// Zachte overgang van 0 (bij a) naar 1 (bij b), zoals smoothstep in een shader (b mag kleiner zijn dan a)
function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
// Langzaam naar de sfeer van het huidige tijdperk schuiven, zodat een nieuw tijdperk zacht invalt.
// dt is echte tijd: zo gaat het bij 30 en bij 120 beeldjes per seconde even snel.
function updateMood(dt: number) {
  const m = AGE_MOOD[G.age];
  wantSun.setRGB(1, 1, 1);
  wantFog.copy(FOGD);
  if (m) {
    wantSun.lerp(m[0], m[2]);
    wantFog.lerp(m[1], m[2]);
  }
  const k = 1 - Math.exp(-dt / 0.8);
  moodSun.lerp(wantSun, k);
  moodFog.lerp(wantFog, k);
}
/** Hoe bewolkt het is (0..1): het trekt dicht als het gaat regenen of sneeuwen, en klaart daarna langzaam op. */
let wet = 0,
  lastGameHour = -1;
function updateOvercast(dt: number) {
  const want = G.rain ? 1 : 0;
  // Springt de speltijd (nieuw spel, opgeslagen spel geladen), dan meteen het goede weer: anders blijft
  // een droog nieuw spel na een regenachtig spel nog een minuut grijs
  const gameHour = G.day * 24 + G.clock,
    jumped = gameHour < lastGameHour || gameHour - lastGameHour > 1;
  lastGameHour = gameHour;
  if (jumped) wet = want;
  // In zo'n 15 tellen dicht, in ongeveer een minuut weer open
  wet += (want - wet) * (1 - Math.exp(-dt / (want > wet ? 5 : 20)));
}

// ---- De zon draait mee met de klok (de baan zelf staat in util/sunpath.ts) ----
// 's Nachts staat er een vaste maan, rechts in het standaardbeeld: zo licht de andere kant van de huizen koel op
const MOON_DIR = new T3.Vector3(0.62, 0.72, -0.3).normalize();
const sunNow = new T3.Vector3();
let lastTM = 0;
// Tijdens de finale kleurt de lucht paars, sterker naarmate de sterrenpoort voller is.
// Bij het begin en bij het opengaan is er even een felle lichtflits (store.finaleFlash).
const VIOLET = new T3.Color('#a98bff'),
  VIOLET_FOG = new T3.Color('#4a3a7a');
function finaleSky() {
  if (isCharging()) {
    const k = 0.1 + chargeFrac(G.finale) * 0.3 + Math.sin(store.TM * 1.6) * 0.04;
    hemi.color.lerp(VIOLET, k);
    fogNow.lerp(VIOLET_FOG, k * 0.7);
  }
  // (met lichtflitsen uit blijft de flits van de finale een zacht oplichten)
  const flash = store.finaleFlash
    ? (1 - (performance.now() - store.finaleFlash) / 1600) * (SET.flash ? 1 : 0.25)
    : 0;
  if (flash > 0) {
    hemi.intensity += flash * 1.2;
    sun.intensity += flash * 0.6;
  }
}
export function lighting(dk: number) {
  const dusk =
    G.clock >= 16.5 && G.clock < 20.5
      ? Math.sin(((G.clock - 16.5) / 4) * Math.PI)
      : G.clock >= 4.5 && G.clock < 7.5
        ? Math.sin(((G.clock - 4.5) / 3) * Math.PI) * 0.8
        : 0;
  // Echte tijd sinds het vorige beeldje (het eerste beeldje springt meteen naar de goede stand)
  const dt = lastTM ? Math.max(0, store.TM - lastTM) : 1e3;
  lastTM = store.TM;
  updateMood(dt);
  updateOvercast(dt);
  // Richting van het licht (camera.ts zet daar de schaduwen mee neer). 's Nachts is het de maan. De wissel is
  // kort en valt als het al flink donker is; het licht zakt dan even bijna helemaal weg en de richting draait
  // pas als het het zwakst is, zodat je de schaduwen niet ziet ronddraaien.
  sunNow.set(...sunDirAt(G.clock));
  const toMoon = smooth(0.6, 0.72, dk);
  SUN_DIR.copy(sunNow)
    .lerp(MOON_DIR, smooth(0.35, 0.65, toMoon))
    .normalize();
  const sinEl = SUN_DIR.y;
  hemi.position.set(SUN_DIR.x * SKY_LEAN, 1, SUN_DIR.z * SKY_LEAN);
  // Hoe laag de zon staat: 0 rond 12 uur, 1 vlak boven de horizon. Laag licht is warm.
  const low = smooth(0.83, 0.33, sunNow.y);
  sunTint.copy(G.clock < 12 ? DAWN : EVE);
  if (G.clock >= 12) sunTint.lerp(EVE_LATE, smooth(18.4, 19.8, G.clock));
  sun.color
    .copy(NOON)
    .multiply(moodSun)
    .lerp(sunTint, low * (1 - 0.7 * wet))
    .lerp(COLD, smooth(0.2, 0.78, dk));
  // Het licht neemt pas echt af als de zon ondergaat: rond half zeven is het nog gouden uur, om half negen
  // is het nacht (dk loopt van 0 overdag tot 0,78 midden in de nacht)
  const dim = 0.78 * smooth(0.1, 0.78, dk);
  // Een lage zon valt schuin op de grond, die daardoor donkerder wordt: dat maken we voor een deel goed.
  // Onder een grijze lucht is de zon veel zwakker en de lucht wat lichter: ongeveer even licht, maar zacht,
  // met vage schaduwen. 's Nachts is het maanlicht wat sterker dan het licht van de lucht, zodat de maan
  // echte schaduwen geeft.
  const lowLift = 1 + (0.83 / Math.max(sinEl, 0.4) - 1) * 0.45;
  const night = dim / 0.78;
  sun.intensity =
    (SUN_POWER * (1 - night) + MOON_POWER * night) *
    lowLift *
    (1 - 0.85 * Math.sin(Math.PI * toMoon)) *
    (1 - 0.65 * wet);
  hemi.color
    .copy(SKYD)
    .lerp(SKY_DUSK, dusk)
    .lerp(OVERCAST, wet * 0.6)
    .lerp(SKYN, night);
  hemi.groundColor.copy(BOUNCE_DAY).lerp(BOUNCE_NIGHT, Math.min(1, dk / 0.78));
  // 's Ochtends wat extra licht uit de lucht: dan staat de zon laag achter de stad en zie je vooral de
  // schaduwkant van de huizen (zo begint een nieuw spel om 7 uur niet donker)
  const morning = G.clock < 12 ? low * (1 - Math.min(1, dk / 0.4)) : 0;
  hemi.intensity =
    (SKY_POWER * (1 - night) + SKY_POWER_NIGHT * night) * (1 + 0.5 * wet) * (1 + 0.35 * morning);
  // Bij zonsopkomst en -ondergang kleurt de nevel aan de horizon warm; bij regen grijs
  fogNow
    .copy(moodFog)
    .lerp(FOGDUSK, dusk * 0.45 * (1 - wet))
    .lerp(OVERCAST, wet * 0.6)
    .lerp(FOGN, dk);
  finaleSky();
  setGradeTime(dusk * (1 - wet), wet);
  // (mist en achtergrondkleur zijn gezet in scene.ts)
  S3.fog!.color.copy(fogNow);
  // De achtergrond wordt zonder shader ingevuld: hier zelf omrekenen naar licht (en zo nodig naar het scherm)
  const back = toLight((S3.background as T3.Color).copy(fogNow));
  if (!keepsLight()) toScreen(back);
  setCityNight(dk, G.clock, G.age);
  setBloomDarkness(dk);
  // Metaal en glas spiegelen de lucht: 's nachts en onder een grijze lucht is daar weinig van over
  setSkyShine(Math.max(0.08, 1 - dk * 1.18) * (1 - 0.35 * wet));
  // Elke lamp gaat op een eigen moment aan (vast per plek, binnen een tel van uit naar aan, samen met zijn
  // lampkop): zo gaan de lampen 's avonds één voor één aan in plaats van allemaal tegelijk
  const lampOn = (L: { x: number; y: number }) =>
    Math.min(1, Math.max(0, (dk - lampSwitchAt(L.x, L.y)) / 0.03));
  // Lampen rond het beeld die aan zijn, de dichtstbijzijnde eerst. Elk krijgt een lichtvlek op de grond
  // (hooguit MAX_GLOWS: ver uitgezoomd zijn het er soms heel veel) en de dichtstbijzijnde zes ook echt licht.
  const all = nearestK(lights, cam.x, cam.y, camDist() * 1.2, MAX_GLOWS, nearLamps, L => lampOn(L) > 0);
  // Alleen de koppen van deze lampen gloeien: een lamp zonder stroom (en dus zonder lichtvlek) blijft dof
  setLitLamps(all);
  // Eén keer onzichtbare ramen en een lampkop in de scène, zodat hun shaders vooraf klaar zijn (zie nightWarmup
  // in kit.ts). (De lichtvlekken staan altijd in de scène: zie precompileNightShaders hierboven.)
  if (!warmupAdded) {
    warmupAdded = true;
    S3.add(nightWarmup());
  }
  glowsBegin();
  for (const L of all)
    glowAt(L.x, L.y, L.r, L.warm ? GLOW_WARM : GLOW_COLD, dk * (L.warm ? 0.42 : 0.32) * lampOn(L));
  if (dk > 0.05) doorSpills(dk);
  glowsEnd();
  // Ver uitgezoomd geen echte lampen: die zouden maar een paar plekjes midden in beeld verlichten,
  // en alle andere lampen niet. De lichtvlekken op de grond zijn dan genoeg.
  const far = isFar();
  // Overdag (en van ver) halen we de lampen helemaal uit de scène: anders rekent de videokaart voor elk
  // pixel zes lampen door die toch uit staan
  // (met wat marge rond de grens van "ver", anders wisselen de lampen steeds heen en weer bij het zoomen)
  if (camDist() > FAR_DIST * 1.15) lampsFar = true;
  else if (camDist() < FAR_DIST * 0.95) lampsFar = false;
  const wantLamps = dk >= 0.05 && !lampsFar;
  if (wantLamps !== lampsIn) {
    lampsIn = wantLamps;
    for (const p of PL)
      if (wantLamps) S3.add(p);
      else S3.remove(p);
  }
  PL.forEach((p, i) => {
    const L = all[i];
    if (!L || dk < 0.05 || far) {
      p.intensity = 0;
      return;
    }
    p.position.set(L.x, 1.3, L.y);
    p.distance = L.r * 1.9;
    p.color.copy(L.warm ? PL_WARM : PL_COLD);
    p.intensity = dk * (L.warm ? 0.95 : 1) * (1 + Math.sin(store.TM * 9 + i) * 0.05) * lampOn(L);
  });
}

/**
 * Warm schijnsel voor de deur van bewoonde huizen waar het licht brandt: een klein, zwak vlekje (alleen om te
 * zien, het is geen echte lamp: dorpelingen werken er niet beter door). Precies dezelfde regel als de ramen
 * (zie doorLight): brandt er licht achter de ramen, dan ook bij de deur.
 */
const isLitHome = (b: Building) => b.done && !!B[b.type].pop;
function doorSpills(dk: number) {
  const [evening, night] = litShares(G.clock);
  if (evening * night <= 0) return;
  const homes = nearestK(allBuildings(), cam.x, cam.y, camDist() * 1.1, MAX_DOORS, nearHomes, isLitHome);
  for (const b of homes) {
    const s = B[b.type].size;
    // (het midden van het huis: daar staat het model, en daarmee rekent ook de raam-shader)
    const houseLit = doorLight(b.x + s / 2, b.y + s / 2, evening, night);
    if (houseLit <= 0) continue;
    // De deur zit bij elk model aan de voorkant (de kant met de hoogste y, zie door() in kit.ts)
    glowAt(b.x + s / 2, b.y + s + 0.15, Math.min(0.6, 0.3 + 0.2 * s), GLOW_DOOR, dk * 0.5 * houseLit);
  }
}
