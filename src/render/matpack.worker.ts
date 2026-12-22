// Achtergrondtaak: pakt de plaatjes van een materiaal uit en maakt ze klaar, zonder dat het spel even stilstaat.
import { packLayer, type Pixels } from './matpack';

/** Een vraag van het spel: maak van deze twee bestanden één materiaal. */
export interface PackRequest {
  layer: number;
  colour: Blob;
  quads: Blob;
}

async function pixelsOf(file: Blob): Promise<Pixels> {
  // (geen kleurcorrectie: de getallen in het bestand moeten precies zo blijven)
  const image = await createImageBitmap(file, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = new OffscreenCanvas(image.width, image.height);
  const pen = canvas.getContext('2d', { willReadFrequently: true })!; // (een 2d-canvas is er altijd)
  pen.drawImage(image, 0, 0);
  image.close();
  return pen.getImageData(0, 0, canvas.width, canvas.height);
}

// In een achtergrondtaak is `self` de postbus. (De types van de pagina kennen die niet, vandaar deze korte omschrijving.)
const mailbox = self as unknown as {
  onmessage: ((e: MessageEvent<PackRequest>) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};
mailbox.onmessage = async e => {
  const { layer, colour, quads } = e.data;
  try {
    const packed = packLayer(layer, await pixelsOf(colour), await pixelsOf(quads));
    // De getallen zelf verhuizen mee in plaats van gekopieerd te worden: dat kost geen tijd
    mailbox.postMessage(
      { layer, packed },
      [...packed.colour, ...packed.detail].map(a => a.buffer),
    );
  } catch (err) {
    mailbox.postMessage({ layer, error: String(err) });
  }
};
