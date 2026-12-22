// Is hier een server om samen te spelen? Onze eigen server zet daarvoor een merkje in de pagina (zie server/files.ts).
// Staat het spel op een gewone website of in de Claude-artifact, dan is dat merkje er niet: dan speel je alleen.

/** Het merkje: een <meta> met deze naam in de pagina. */
export const SERVER_MARK = 'tijdperken-server';

/** Kun je hier samen spelen? (Bij het ontwikkelen altijd: dan draait de server ernaast, zie vite.config.ts.) */
export const serverHere = (): boolean =>
  import.meta.env.DEV || !!document.querySelector(`meta[name="${SERVER_MARK}"]`);
