// Feest: na een goede dag voor het dorp juicht iedereen even. Het werk gaat gewoon door; dit is alleen om te zien.
import { G } from './state';

/** Zo lang (seconden) duurt het juichen na iets kleins, en na iets groots zoals een nieuw tijdperk. */
const SHORT = 4;
const LONG = 8;

/** Er is iets te vieren: een aanval afgeslagen of een kamp veroverd, of (`big`) een nieuw tijdperk of een wonder. */
export function celebrate(big = false): void {
  G.joy = Math.max(G.joy, G.t + (big ? LONG : SHORT));
}
/** Juicht het dorp van deze speler nu? (Het scherm laat zijn mensen dan springen.) */
export const isCheering = (nr: number): boolean => (G.players[nr]?.joy ?? 0) > G.t;
