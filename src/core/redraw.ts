// Welke delen van het scherm opnieuw gemaakt moeten worden. Zonder scherm (op de server) doet dit niets.
import { store } from './store';

/**
 * Per deel van het scherm een handtekening van wat er nu staat. Blijft die gelijk, dan hoeft de HTML niet
 * opnieuw gemaakt te worden (zie setHTML in ui/header.ts). Leeg (null) = in elk geval opnieuw maken.
 */
export const sigs: Record<string, string | null> = {};

/** Deze delen van het scherm zijn veranderd: maak ze bij de volgende ververs-beurt opnieuw. */
export function redraw(...parts: string[]): void {
  for (const part of parts) sigs[part] = null;
  store.uiDirty = true;
}
