// Een nieuw tijdperk in beeld: de banner, de fanfare, en de kleur van het hele scherm. (De regels: game/age.ts.)
import { store } from '../core/store';
import { sfx } from '../audio/sound';
import { AGES } from '../data/ages';
import { B, ROADS } from '../data/buildings';
import { RES } from '../data/resources';
import { CHAPTERS } from '../game/chapters';
import { G } from '../game/state';
import { roadTier } from '../game/upgrades';
import { redraw } from '../core/redraw';
import { screenEffect, showBanner } from './hud';
import { buildResBar } from './resources';
import { ageTimeline } from './format';
import { $ } from '../util/dom';
import { startAgeCinematic } from '../render/cinematic';

/**
 * Een nieuw tijdperk: banner, fanfare en de camera zweeft even uit boven je stad (zie render/cinematic.ts).
 * Win je ermee (`justWon`), dan speelt alleen de overwinningsfanfare: niet twee fanfares door elkaar.
 */
export function showNewAge(age: number, justWon: boolean): void {
  const A = AGES[age];
  showBanner(
    `<div class="in"><div class="eyebrow">Hoofdstuk ${A.r}</div><div class="t">${A.n}</div><div class="y">${A.y} · ${CHAPTERS[age].t}</div></div>`,
  );
  startAgeCinematic();
  screenEffect('age'); // een zachte gloed in de kleur van het nieuwe tijdperk rond de rand van het scherm
  onAgeChange();
  if (!justWon) sfx('ageup');
  // De nieuwe grondstoffen lichten even op in de strook bovenaan
  setTimeout(
    () =>
      document.querySelectorAll<HTMLElement>('#resbar .res').forEach(el => {
        if (RES[el.dataset.k!].age === age) {
          el.classList.add('new');
          setTimeout(() => el.classList.remove('new'), 3000);
        }
      }),
    60,
  );
}
/** Het scherm in de kleuren en namen van je tijdperk zetten. */
export function onAgeChange() {
  store.curAge = G.age;
  document.body.dataset.age = String(G.age);
  const A = AGES[G.age];
  B.road.n = ROADS[roadTier()].n;
  B.road.cost = ROADS[roadTier()].cost;
  $('#locEyebrow').textContent = A.n;
  $('#ageNum').textContent = A.r;
  $('#ageLine').outerHTML = ageTimeline(G.age).replace('<ol ', '<ol id="ageLine" ');
  paintAgeColour(A.acc);
  buildResBar(true);
  redraw('cats', 'grid', 'ins');
}

// De kleur van het tijdperk kleurt de hele interface mee (CSS-variabele --acc).
// Daarop kiezen we donkere of lichte tekst, wat het best leesbaar is.
export function paintAgeColour(acc: string): void {
  const n = parseInt(acc.slice(1), 16);
  const lin = (c: number): number => ((c /= 255) <= 0.04 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  const darkText = (lum + 0.05) / 0.07 > 1.05 / (lum + 0.05);
  const root = document.documentElement.style;
  root.setProperty('--acc', acc);
  root.setProperty('--on-acc', darkText ? '#2b2520' : '#fffaf2');
  // Met de muis op een knop wordt hij lichter, of donkerder als de letters licht zijn
  root.setProperty('--hover-to', darkText ? '#fff' : '#000');
}
