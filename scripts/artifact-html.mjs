// Maakt van de één-bestand-build een pagina voor de Claude-artifact:
// de artifact zet zelf het <html>/<head>/<body>-skelet eromheen, dus die tags halen we weg.
import fs from 'node:fs';

const file = 'dist-artifact/index.html';
let html = fs.readFileSync(file, 'utf8');
html = html
  .replace(/<!doctype html>/i, '')
  .replace(/<\/?html[^>]*>/gi, '')
  .replace(/<\/?head>/gi, '')
  .replace(/<\/?body[^>]*>/gi, '')
  .replace(/<meta charset="utf-8"\s*\/?>\s*/i, '')
  .replace(/<meta name="viewport"[^>]*>\s*/i, '')
  .trim();
// Korte beschrijving waarmee de pagina op claude.ai te vinden is (hoort meteen na de titel)
const about =
  'Een strategiespel in de browser (RTS en stadsbouwer in 3D). Je leidt een stam door negen tijdperken, van de ' +
  'steentijd tot de sterren: bouwen, grondstoffen verzamelen, onderzoek doen, een leger sturen en je dorp ' +
  'verdedigen tegen aanvallen. Je kiest zelf hoe je wint. Realistische 3D-wereld met seizoenen, dag en nacht. ' +
  'Doet denken aan Age of Empires en Anno.';
html = html.replace('</title>', `</title>\n<meta name="claude:search" content="${about}">`);
fs.writeFileSync('dist-artifact/tijdperken.html', html + '\n');
console.log('dist-artifact/tijdperken.html', Math.round(html.length / 1024) + ' kB');
