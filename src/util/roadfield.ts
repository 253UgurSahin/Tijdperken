// De vorm van de wegen als rekenwerk (zonder three.js): hoe loopt een weg over de tegels, en hoe ver ligt een punt ervan af?

/*
 * Het spel kent alleen "op deze tegel ligt een weg". Hier maken we daar een lijn van: recht als hij rechtdoor gaat, een
 * mooie bocht als hij afslaat, schuin als twee tegels elkaar alleen met een hoekje raken, en een vlak plein als er vier
 * bij elkaar liggen. De videokaart tekent de weg daarna op basis van de afstand tot die lijn.
 */

/** Eén stukje weg op een tegel. `tier` is het soort weg (1 zand, 2 klinkers, 3 asfalt). */
export type RoadPiece = { tier: number } & (
  | { kind: 'line'; ax: number; ay: number; bx: number; by: number }
  /** Een kwart cirkel rond hoekpunt (cx, cy) van de tegel; (sx, sy) wijst van die hoek naar het midden. */
  | { kind: 'bend'; cx: number; cy: number; sx: number; sy: number }
  /** Een plein: het vlak tussen de middens van vier wegtegels. */
  | { kind: 'square'; x0: number; y0: number; x1: number; y1: number }
);

/** Welk soort weg ligt er op tegel (x, y)? 0 = geen (ook buiten de kaart). */
export type RoadAt = (x: number, y: number) => number;

const STRAIGHT = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;
const SLANTED = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** De stukken weg op tegel (x, y): van het midden naar elke kant waar de weg verder gaat. */
export function roadPieces(roadAt: RoadAt, x: number, y: number): RoadPiece[] {
  const tier = roadAt(x, y);
  if (!tier) return [];
  const mx = x + 0.5,
    my = y + 0.5;
  const ways = STRAIGHT.filter(([dx, dy]) => roadAt(x + dx, y + dy)),
    // Schuin alleen als er geen weg recht omheen loopt: anders was elke bocht ook een schuin stuk
    corners = SLANTED.filter(
      ([dx, dy]) => roadAt(x + dx, y + dy) && !roadAt(x + dx, y) && !roadAt(x, y + dy),
    );
  const pieces: RoadPiece[] = [];
  const turnsOff = ways.length === 2 && ways[0][0] + ways[1][0] !== 0 && ways[0][1] + ways[1][1] !== 0;
  if (turnsOff && !corners.length) {
    const sx = -(ways[0][0] + ways[1][0]),
      sy = -(ways[0][1] + ways[1][1]);
    pieces.push({ kind: 'bend', tier, cx: mx - sx / 2, cy: my - sy / 2, sx, sy });
  } else {
    for (const [dx, dy] of [...ways, ...corners])
      pieces.push({ kind: 'line', tier, ax: mx, ay: my, bx: mx + dx / 2, by: my + dy / 2 });
    // Een losse wegtegel: een rond plekje
    if (!pieces.length) pieces.push({ kind: 'line', tier, ax: mx, ay: my, bx: mx, by: my });
  }
  const others = [roadAt(x + 1, y), roadAt(x, y + 1), roadAt(x + 1, y + 1)];
  if (others.every(Boolean))
    pieces.push({ kind: 'square', tier: Math.min(tier, ...others), x0: mx, y0: my, x1: mx + 1, y1: my + 1 });
  return pieces;
}

/** Afstand (in tegels) van punt (u, v) tot het midden van een stuk weg. */
export function distanceToRoad(p: RoadPiece, u: number, v: number): number {
  if (p.kind === 'square')
    return Math.hypot(Math.max(p.x0 - u, 0, u - p.x1), Math.max(p.y0 - v, 0, v - p.y1));
  if (p.kind === 'bend') {
    const dx = u - p.cx,
      dy = v - p.cy;
    // Binnen de kwart cirkel: afstand tot de boog. Daarbuiten: tot het dichtstbijzijnde uiteinde
    if (dx * p.sx >= 0 && dy * p.sy >= 0) return Math.abs(Math.hypot(dx, dy) - 0.5);
    return Math.min(Math.hypot(dx - p.sx / 2, dy), Math.hypot(dx, dy - p.sy / 2));
  }
  const dx = p.bx - p.ax,
    dy = p.by - p.ay,
    long = dx * dx + dy * dy,
    t = long ? Math.max(0, Math.min(1, ((u - p.ax) * dx + (v - p.ay) * dy) / long)) : 0;
  return Math.hypot(u - p.ax - dx * t, v - p.ay - dy * t);
}

/**
 * Welke kant loopt de weg op tegel (x, y) op? 'x' of 'y' voor een recht stuk, null voor een bocht, kruising, plein of
 * geen weg. Voor de middenstreep op asfalt.
 */
export function roadDirection(roadAt: RoadAt, x: number, y: number): 'x' | 'y' | null {
  if (!roadAt(x, y)) return null;
  const sideways = !!(roadAt(x + 1, y) || roadAt(x - 1, y)),
    upwards = !!(roadAt(x, y + 1) || roadAt(x, y - 1));
  if (sideways === upwards) return null;
  return sideways ? 'x' : 'y';
}
