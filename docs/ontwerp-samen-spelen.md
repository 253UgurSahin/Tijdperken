# Zo zit het spel in elkaar (alleen en samen spelen)

Dit is het ontwerp voor versie 2. Het doel: hetzelfde spel alleen spelen of samen met vrienden, zonder de
regels twee keer te schrijven.

## De drie lagen

1. **Regels** (`src/game`, `src/world`, `src/data`): alles wat bepaalt wat er gebeurt. Deze laag kent geen
   scherm, geen muis en geen geluid. Daardoor draait hij in je browser én op een server.
2. **Beeld en geluid** (`src/render`, `src/audio`): tekent wat de regels bijhouden. Verandert zelf niets.
3. **Menu's en besturing** (`src/ui`, `src/input`): zetten een klik om in een **opdracht**.

Er zijn twee vaste wegen tussen die lagen:

- **Opdrachten** (`src/game/commands/`): alles wat een speler kan doen gaat als een klein bericht naar de
  regels, zoals "deze soldaten naar die plek" of "bouw hier een huis". Alleen spelen: meteen uitgevoerd.
  Samen spelen: eerst naar de server.
- **Seinen** (`src/game/signals.ts`): de regels melden wat een speler hoort te zien of te horen, zoals een
  melding, een geluid op een plek of het eindscherm. In de browser hangt daar het echte scherm aan, op de
  server gaat het naar de juiste speler.

## Alleen spelen

Blijft zoals het was: alles draait in je eigen browser, zonder server en zonder internet. Opslaan staat ook
gewoon in de browser.

## Samen spelen

- De **server** rekent het spel uit (30 keer per seconde) en stuurt ongeveer 10 keer per seconde wat er
  veranderd is. Elke browser tekent het zelf en maakt de bewegingen ertussen vloeiend.
- Iedereen heeft een **eigen dorp** op dezelfde kaart. Vooraf kies je teams: samen tegen de computer, of tegen
  elkaar.
- Meedoen gaat met een **link**: geen account nodig.
- De server is één programma dat ook de website zelf geeft. Met Docker start je hem met één opdracht.
- De server **vertrouwt geen enkel bericht**: hij kijkt eerst na of een opdracht kan. Elk getal heeft een grens
  (`src/game/commands/shapes.ts`), want een muur van een miljard tegels zou de server nooit afkrijgen.
- Elk spel rekent in een **eigen draad**. Loopt er een vast, dan merken de andere spellen daar niets van. De server
  start hem zelf opnieuw, vanaf het laatste moment dat hij bewaard is (hooguit een minuut terug).

## Meerdere spelers in de regels

- `G` is overal "het spel zoals de speler van nu het ziet": zijn eigen voorraad, gebouwen, volk en leger, en
  samen met de anderen dezelfde wereld (tijd, vijanden, kampen, buurvolken).
- De regels werken steeds voor één speler tegelijk; `asPlayer(speler, ...)` wisselt van speler.
- Alleen spelen is hetzelfde, maar dan met één speler.

## Tekenen zonder haperen

Een **shader** is een klein programma voor de videokaart. Er een maken duurt soms een halve seconde, en zo lang
staat het beeld stil. Daarom:

- Vraagt het spel bij het laden alle shaders tegelijk aan (`src/render/warmup.ts`), ook die pas later nodig zijn.
  Die staan in `src/render/later.ts`. Komt er een nieuw soort materiaal bij, zet daar dan een voorbeeld van in.
- Zitten alle lampen in elke shader (`src/render/lamps.ts`). Een lamp erbij geeft dus geen nieuwe shader.
- Tekenen we iedereen die loopt of vecht samen, in een paar grote stapels (`src/render/figures/`).
- Komen de plaatjes in de menu's één voor één (`src/render/icons.ts`), en verschijnen ze zodra ze klaar zijn.
