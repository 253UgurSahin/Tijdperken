// De uitleg: korte kaartjes per onderwerp, en een blad met alle toetsen.
import { sfx } from '../audio/sound';
import { serverHere } from '../online/server';
import { $ } from '../util/dom';
import { TOUCH } from './format';
import { ico } from './glyphs';
import { openModal } from './modals';

/** Eén kaartje: een pictogram, waar het over gaat, en één of twee zinnen. */
type Card = [glyph: string, title: string, text: string];
/** Eén toets (of muisknop) met wat hij doet. */
type Key = [keys: string, what: string];

const PAGES: Record<string, { name: string; cards?: Card[]; keys?: [string, Key[]][] }> = {
  start: {
    name: 'Begin',
    cards: [
      [
        '◎',
        'Je doel',
        'Breng je stam van de steentijd naar de sterren. Linksboven staat wat je nu moet doen, en wat je nodig hebt voor het volgende tijdperk.',
      ],
      [
        '⌂',
        'Bouwen',
        'Kies onderin een gebouw en klik op een groen veld. Muren en wegen sleep je in één lijn.',
      ],
      [
        '☺',
        'Werken',
        'Je dorpelingen zoeken zelf werk. Wil je iets anders? Klik ze aan en rechtsklik op een boom, akker of bouwplaats. Met Shift geef je ze een paar klussen achter elkaar.',
      ],
      [
        '⛨',
        'De nacht',
        "Elke tweede nacht vallen vijanden aan. Zorg op tijd voor torens en een leger. Wie 's nachts buiten het licht is, gaat naar huis.",
      ],
      [
        '★',
        'Zegeningen',
        'Na de eerste minuut en bij elk nieuw tijdperk kies je één van drie kaarten: een voordeel voor de rest van het spel.',
      ],
      [
        '↻',
        'Opslaan',
        'Gaat vanzelf, elke minuut. Onder Menu → Opslaan bewaar je een moment op één van drie plekken.',
      ],
    ],
  },
  town: {
    name: 'Dorp',
    cards: [
      [
        '☺',
        'Huizen groeien',
        'Een huis aan de weg, met voedsel, veiligheid, water en geloof in de buurt, wordt rijker. Rijke huizen betalen meer belasting.',
      ],
      [
        '➜',
        'Wegen',
        'Zonder weg werkt een gebouw minder goed. Klik het aan en kies Pad aanleggen. Over een weg loopt iedereen ook sneller.',
      ],
      [
        '▲',
        'Verbeteren',
        'In het paneel Verbeteren zie je precies wat elke stap oplevert: voor gebouwen, werktuigen, wapens en uitvindingen.',
      ],
      [
        '⬚',
        'Meer grond',
        'Met Uitbreiden koop je een stuk land aan je grens. Elk tijdperk laat er nieuwe grondstoffen zien, zoals koper, ijzer en olie.',
      ],
      [
        '⚘',
        'Sfeer',
        'Bomen, banken en beelden maken de huizen eromheen gezelliger. Fabrieken doen het omgekeerde.',
      ],
      [
        '★',
        'Wereldwonders',
        'Elk tijdperk heeft er één, zoals het Hunebed. Van elk wonder is er maar één op de wereld: wees de anderen voor.',
      ],
    ],
  },
  army: {
    name: 'Leger',
    cards: [
      [
        '◎',
        'Kiezen en sturen',
        'Sleep een kader om je soldaten en rechtsklik waar ze heen moeten. Met Shift geef je een paar opdrachten achter elkaar.',
      ],
      [
        '⚑',
        'In een rij zetten',
        'Sleep met de rechtermuisknop: je soldaten gaan precies op die lijn staan. Handig om een poort af te sluiten.',
      ],
      [
        '✚',
        'Groepen',
        'Klik op de + boven de kaart om van je selectie een groep te maken. Daarna kies je hem met één klik, of met F1 tot F5.',
      ],
      [
        '▣',
        'Opstelling en houding',
        'Blok, rij, wig of los: zo lopen en staan ze. De houding zegt of ze hun plek houden of achter vijanden aan gaan.',
      ],
      [
        '⚔',
        'Slim vechten',
        'Vanaf een heuvel schiet je 20% harder, en in de rug raak je 25% harder. Bij elke soldaat staat waar hij goed en slecht tegen is.',
      ],
      [
        '★',
        'Veteranen',
        'Na 3, 8 en 15 overwinningen wordt een soldaat sterker. Trek hem op tijd terug met Naar huis: hij is veel waard.',
      ],
    ],
  },
  defense: {
    name: 'Verdediging',
    cards: [
      [
        '⛨',
        'Torens',
        'Klik op een toren en kies op wie hij mikt. Met soldaten of dorpelingen erin schiet hij sneller.',
      ],
      [
        '🔔',
        'Alarmbel',
        'Luid de bel in het paneel Leger of druk op K: iedereen rent naar binnen. Nog een keer, en ze gaan weer aan het werk.',
      ],
      [
        '⚔',
        'Wie komt er?',
        'Dieven stelen, brandstichters gooien fakkels en stormrammen slaan muren stuk. Wijs een vijand aan om te lezen wat je ertegen doet.',
      ],
      [
        '▣',
        'Muren en poorten',
        'Vijanden moeten erdoorheen hakken, en ondertussen schieten je torens door. Je eigen mensen gebruiken de poort.',
      ],
      [
        '⚑',
        'Kampen',
        'Laat je een vijandelijk kamp met rust, dan groeit het: meer bewakers, maar ook meer buit. Verover het en het land is van jou.',
      ],
      [
        '✚',
        'Brand en schade',
        'Dorpelingen blussen en repareren zelf. Haast? Klik ze aan en rechtsklik op het gebouw.',
      ],
    ],
  },
  win: {
    name: 'Winnen',
    cards: [
      [
        '◎',
        'Kies je doel',
        'Bouw de sterrenpoort, overleef 30 nachten, versla alle rivalen of verzamel vier wonderen. Je kiest het bij Nieuwe wereld.',
      ],
      ['»', 'Even spelen?', 'Snel spel: drie tijdperken in ongeveer 25 minuten.'],
      [
        '⚖',
        'Rivalen',
        'Andere volken bouwen net als jij. Je kunt met ze praten, handelen of vechten. Valt hun stamhuis, dan is hun land van jou.',
      ],
      [
        '⚑',
        'Je volk',
        'Elk volk kan iets anders goed. Met prestaties speel je nieuwe volken vrij. Onder Menu staat wat het jouwe kan.',
      ],
      [
        '☉',
        'Uitdagingen',
        'Een lange winter, of een spel zonder leger: haal het doel op tijd en je krijgt een medaille. De wereld van de dag is voor iedereen gelijk.',
      ],
      [
        '⧉',
        'Zaadcode',
        'Met dezelfde code krijg je dezelfde wereld. Je vindt hem in het menu, onder Over deze wereld.',
      ],
    ],
  },
  friends: {
    name: 'Samen',
    cards: [
      [
        '⧉',
        'Beginnen',
        'Kies in het hoofdmenu Samen spelen, maak een spel en stuur de link naar je vrienden. Iedereen krijgt een eigen dorp.',
      ],
      [
        '⛨',
        'Samen of tegen elkaar',
        "Met z'n allen tegen de computer, in teams, of ieder voor zich. Het laatste team met een stamhuis wint.",
      ],
      ['✉', 'Praten', 'Druk op Enter en typ. Met Tab praat je alleen met je team.'],
      ['⚑', 'Aanwijzen', 'Alt en klik op de kaart: je vrienden zien waar je wijst.'],
      ['✚', 'Helpen', 'Klik op het plusje achter een teamgenoot om grondstoffen te sturen.'],
      [
        '↻',
        'Even weg',
        'Verbinding kwijt? Je komt vanzelf terug in je dorp. De server bewaart het spel, dus jullie kunnen later verder.',
      ],
    ],
  },
  keys: {
    name: 'Toetsen',
    keys: [
      [
        'Kaart',
        [
          ['Rechts slepen · WASD', 'verschuiven'],
          ['Muiswiel', 'zoomen'],
          [', en .', 'draaien'],
          ['V', 'van boven of in 3D'],
          ['Home', 'naar je stamhuis'],
        ],
      ],
      [
        'Kiezen',
        [
          ['Slepen', 'kader om wie je wilt'],
          ['Dubbelklik', 'alles van die soort'],
          ['Q · Ctrl + A', 'je hele leger'],
          ['I · Shift + I', 'wie geen werk heeft · allemaal'],
          ['Tab', 'volgende soort soldaat'],
          ['F1 – F5', 'groep (Ctrl+Shift: maken)'],
        ],
      ],
      [
        'Bevelen',
        [
          ['Rechtsklik', 'lopen, werken of aanvallen'],
          ['Shift + rechtsklik', 'daarna nog dit'],
          ['Rechts slepen', 'in een rij zetten'],
          ['F', 'aanvalsmars'],
          ['R', 'patrouille'],
          ['S · T', 'stop · naar huis'],
          ['K', 'alarmbel'],
        ],
      ],
      [
        'Bouwen',
        [
          ['Z X C B G N', 'soort gebouwen'],
          ['1 – 9', 'gebouw uit de balk'],
          ['E', 'gebied uitbreiden'],
          ['Delete', 'afbreken'],
          ['Shift + klik', 'vijf tegelijk trainen'],
          ['Spatie · [ ]', 'pauze · snelheid'],
          ['P · M', 'paneel · geluid'],
          ['Esc', 'annuleren, sluiten, menu'],
        ],
      ],
    ],
  },
};

let page = 'start';

function pageHTML(): string {
  const { cards, keys } = PAGES[page];
  if (keys)
    return `<div class="helpkeys">${keys
      .map(
        ([title, list]) =>
          `<section><h2>${title}</h2><dl>${list.map(([k, what]) => `<dt><kbd>${k}</kbd></dt><dd>${what}</dd>`).join('')}</dl></section>`,
      )
      .join('')}</div>`;
  return `<div class="helpcards">${cards!
    .map(
      ([glyph, title, text]) =>
        `<section><span class="g">${ico(glyph)}</span><div><h2>${title}</h2><p>${text}</p></div></section>`,
    )
    .join('')}</div>`;
}

/** Open de uitleg, op het blad waar je het laatst was. */
export function showHelp(): void {
  // Samen spelen kan alleen met een server, en op een telefoon zijn er geen toetsen
  const names = Object.keys(PAGES).filter(k => (k !== 'friends' || serverHere()) && (k !== 'keys' || !TOUCH));
  if (!names.includes(page)) page = 'start';
  const tabs = names.map(
    k =>
      `<button role="tab" data-help="${k}" aria-selected="${k === page}" class="${k === page ? 'on' : ''}">${PAGES[k].name}</button>`,
  );
  openModal(
    `<button class="quiet x" data-m="close" aria-label="Sluiten">${ico('✕')}</button><div class="eyebrow">Uitleg</div><h1>Zo speel je Tijdperken</h1>
    <div class="settabs" role="tablist">${tabs.join('')}</div>
    <div class="helppage" role="tabpanel">${pageHTML()}</div>`,
    { cls: 'help' },
  );
  $('#sheet .settabs').onclick = e => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-help]');
    if (!t) return;
    page = t.dataset.help!;
    sfx('tick');
    for (const b of document.querySelectorAll<HTMLElement>('#sheet [data-help]')) {
      b.classList.toggle('on', b === t);
      b.setAttribute('aria-selected', String(b === t));
    }
    $('#sheet .helppage').innerHTML = pageHTML();
  };
}
