// Paneel "Dorp": hoeveel dorpelingen welk werk doen.
import { store } from '../../core/store';
import { sfx } from '../../audio/sound';
import { B } from '../../data/buildings';
import { GATHER, RES } from '../../data/resources';
import { avail } from '../../game/caches';
import { popCap, popNow, trainCost } from '../../game/entities';
import { noRoomText, whyNoTraining } from '../../game/population';
import { G } from '../../game/state';
import { hasNoWork } from '../../game/villagers';
import { selectIdle } from '../../input/input';
import { costHTML, gem } from '../format';
import { sigs } from '../../core/redraw';
import { setHTML } from '../header';
import { CB } from '../inspector';
import { commonMissing, gradeSummary, unlinkedHomes } from '../../game/houses';
import { HOUSE_GRADES } from '../../data/houses';
import { SERVICE_BY_KEY } from '../../data/services';
import { $ } from '../../util/dom';
import { give } from '../send';

// Staan de vaste taken open? null = nog niet aangeklikt: dan open zodra iemand een vaste taak heeft.
// Meestal kiezen dorpelingen zelf hun werk, dus de lange lijst met plusjes en minnetjes is dicht.
let fixedJobsOpen: boolean | null = null;

export function renderJobs() {
  const counts: Record<string, number> = { auto: 0, build: 0 };
  for (const v of G.vs) counts[v.job] = (counts[v.job] || 0) + 1;
  const rows = ['build', ...GATHER.filter(r => RES[r].age <= G.age)],
    inside = G.vs.filter(v => v.hidden).length,
    fixed = G.vs.length - counts.auto,
    open = fixedJobsOpen ?? fixed > 0;
  $('#popSect').textContent = `${G.vs.length} dorpelingen`;
  const hint = welvaartHint(); // één keer per keer tekenen: dit loopt alle huizen langs
  const sig = JSON.stringify([
    counts,
    rows,
    G.autoTrain,
    G.selfWork,
    G.training,
    G.trainQ,
    popNow(),
    popCap(),
    G.res.food >= trainCost(),
    inside,
    Object.keys(avail).join(),
    open,
    gradeSummary(),
    hint,
  ]);
  const adv = G.age >= 1 || G.vs.length >= 12;
  const { text: peopleText, warn } = peopleLine(inside);
  // Eén regel per taak: wie er nu op staan, met min en plus
  const jobRows = () =>
    rows
      .map(r => {
        const c = counts[r] || 0,
          col = r === 'build' ? '#d9773a' : RES[r].c,
          n = r === 'build' ? 'Bouwers' : RES[r].n,
          av = r === 'build' || avail[r];
        return `<div class="jobrow">${r === 'build' ? `<i class="gem" style="--c:${col}"></i>` : gem(r)}<span class="${av ? '' : 'na'}">${n}</span><button data-minus="${r}" ${c ? '' : 'disabled'} aria-label="Minder ${n}">−</button><b class="${c ? '' : 'zero'}">${c}</b><button data-plus="${r}" ${counts.auto ? '' : 'disabled'} aria-label="Meer ${n}">+</button></div>`;
      })
      .join('');
  setHTML(
    $('#jobs'),
    'jobs',
    sig + adv + peopleText,
    () => `<div class="jobrow auto"><i class="gem" style="--c:#cfc6b0"></i><span>Werken vanzelf</span><span></span><b>${counts.auto}</b><span></span></div>
    ${
      adv
        ? `<details class="fold jobsfix" ${open ? 'open' : ''}><summary>Taken zelf verdelen${fixed ? `<span class="small">${fixed} vast</span>` : ''}</summary>${jobRows()}</details>`
        : '<p class="why" style="margin:6px 0 0">Je dorpelingen kiezen zelf het werk dat het hardst nodig is.</p>'
    }
    <div class="cmd" style="margin-top:10px">${CB('data-act="train"', '☺', 'Trainen', { dis: !(popNow() < popCap() && G.res.food >= trainCost()), cost: costHTML({ food: trainCost() }, true), tip: 'Train een dorpeling in het stamhuis' })}${adv ? CB('data-act="idle"', '☉', 'Zonder werk', { tip: 'Kies de volgende die niets doet (I), of met Shift allemaal' }) + CB('data-act="auto"', '↻', G.autoTrain ? 'Vanzelf trainen: aan' : 'Vanzelf trainen: uit', { on: G.autoTrain, tip: 'Het stamhuis traint vanzelf dorpelingen als er voedsel en plek is' }) + CB('data-act="self"', '↺', G.selfWork ? 'Helpt mee: aan' : 'Helpt mee: uit', { on: G.selfWork, tip: 'Vindt iemand niets te doen voor zijn vaste taak, dan helpt hij zolang ergens anders mee' }) : ''}</div>
    <div class="statline ${warn ? 'warn' : ''}"><i class="dot"></i>${peopleText}</div>${welvaartBar(hint)}`,
  );
}

/** De regel onder de knoppen: waarom er niemand bij komt, of wat je volk nu doet. */
function peopleLine(inside: number): { text: string; warn: boolean } {
  const hasHouse = G.bs.some(b => b.type !== 'townhall' && B[b.type].pop);
  if (popNow() >= popCap())
    return { text: hasHouse ? noRoomText() : 'Bouw een hut voor meer inwoners', warn: hasHouse };
  if (G.training)
    return { text: `Traint een dorpeling${G.trainQ ? ` · ${G.trainQ} in wachtrij` : ''}`, warn: false };
  const why = whyNoTraining();
  if (why) return { text: why, warn: false };
  const idle = G.vs.filter(hasNoWork).length;
  return { text: `${inside ? inside + ' binnen · ' : ''}${idle} zonder werk`, warn: false };
}

/**
 * Hoe welvarend je huizen zijn, als een gekleurde balk met een korte tip eronder (zie game/houses.ts).
 * Pas vanaf drie huizen: daarvoor is er nog weinig te kiezen.
 */
function welvaartBar(hint: string): string {
  const count = gradeSummary(),
    total = HOUSE_GRADES.reduce((n, g) => n + count[g.k], 0);
  if (total < 3) return '';
  // Van prachtig naar vervallen, zoals een ranglijst
  const shown = HOUSE_GRADES.slice()
    .reverse()
    .filter(g => count[g.k]);
  const parts = shown
    .map(g => `<i style="flex:${count[g.k]};background:${g.c}" title="${g.n}: ${count[g.k]}"></i>`)
    .join('');
  const words = shown.map(g => `${count[g.k]} ${g.n.toLowerCase()}`).join(' · ');
  return `<div class="charmbar welvaartbar" aria-label="Welvaart van je huizen: ${words}"><div class="lbl">Welvaart <span>${words}</span></div><div class="bar">${parts}</div>${hint ? `<p class="why">${hint}</p>` : ''}</div>`;
}

/** Eén tip voor de meeste huizen: eerst een weg, dan de voorziening die het vaakst mist, dan versiering. */
function welvaartHint(): string {
  const loose = unlinkedHomes();
  if (loose >= 2) return `${loose} huizen liggen niet aan de weg en vervallen: leg een pad`;
  const miss = commonMissing();
  if (miss && miss.homes >= 2 && miss.homes * 3 >= miss.total) {
    const s = SERVICE_BY_KEY[miss.k];
    return `Veel huizen missen ${s.n.toLowerCase()}: zet ${s.need} tussen je huizen`;
  }
  const count = gradeSummary();
  if (count.basic + count.neat > count.well + count.rich)
    return 'Versiering (tabblad Sfeer) laat huizen verder groeien';
  return '';
}
$('#jobs').addEventListener('click', e => {
  // Vaste taken open- of dichtklappen: onthouden voordat de browser het blok omzet
  const summary = (e.target as HTMLElement).closest('.jobsfix > summary');
  if (summary) {
    // De ouder van deze summary is altijd het uitklapblok (details.jobsfix)
    fixedJobsOpen = !(summary.parentElement as HTMLDetailsElement).open;
    sfx('tick');
    return;
  }
  const t = (e.target as HTMLElement).closest('button');
  if (!t) return;
  const { plus, minus, act } = t.dataset;
  if (plus) give({ c: 'moreWork', job: plus });
  else if (minus) give({ c: 'lessWork', job: minus });
  else if (act === 'train') give({ c: 'trainVillager' });
  else if (act === 'idle') selectIdle(e.shiftKey);
  else if (act === 'auto') give({ c: 'autoTrain', on: !G.autoTrain });
  else if (act === 'self') give({ c: 'selfWork', on: !G.selfWork });
  sigs.jobs = null;
  store.uiDirty = true;
});
