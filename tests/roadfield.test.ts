// Toetst de vorm van de wegen: rechte stukken, bochten, pleinen en de afstand tot het midden.
import { describe, expect, it } from 'vitest';
import { distanceToRoad, roadDirection, roadPieces, type RoadPiece } from '../src/util/roadfield';

/** Een klein kaartje: elk cijfer is het soort weg op die tegel (een punt is geen weg). */
function mapOf(...rows: string[]) {
  return (x: number, y: number) => Number(rows[y]?.[x] ?? 0) || 0;
}
/** Hoe ver punt (u, v) van het midden van de dichtstbijzijnde weg ligt, zoals de wegenkaart het uitrekent. */
function gap(roadAt: (x: number, y: number) => number, u: number, v: number): number {
  const pieces: RoadPiece[] = [];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) pieces.push(...roadPieces(roadAt, x, y));
  return Math.min(...pieces.map(p => distanceToRoad(p, u, v)));
}

describe('de vorm van de wegen', () => {
  it('geen weg geeft geen stukken', () => {
    expect(roadPieces(mapOf('...', '...'), 1, 1)).toEqual([]);
  });

  it('een rechte weg loopt door het midden van de tegels', () => {
    const road = mapOf('.....', '11111', '.....');
    for (const u of [0.5, 1.2, 2.5, 3.9]) expect(gap(road, u, 1.5)).toBeCloseTo(0);
    expect(gap(road, 2.5, 1.9)).toBeCloseTo(0.4);
  });

  it('een bocht is rond: het midden van de hoektegel ligt er net naast', () => {
    const road = mapOf('.....', '.111.', '.1...', '.1...');
    const corner = roadPieces(road, 1, 1);
    expect(corner).toHaveLength(1);
    expect(corner[0].kind).toBe('bend');
    // De boog gaat van de rechterkant naar de onderkant van tegel (1, 1)
    expect(distanceToRoad(corner[0], 2, 1.5)).toBeCloseTo(0);
    expect(distanceToRoad(corner[0], 1.5, 2)).toBeCloseTo(0);
    expect(distanceToRoad(corner[0], 1.5, 1.5)).toBeGreaterThan(0.15);
  });

  it('schuin rakende tegels worden verbonden, maar niet als er al een weg omheen loopt', () => {
    const slanted = mapOf('1....', '.1...', '.....');
    expect(gap(slanted, 1, 1)).toBeCloseTo(0);
    const around = mapOf('11...', '.1...', '.....');
    expect(roadPieces(around, 0, 0).every(p => p.kind === 'line' && p.ay === p.by)).toBe(true);
  });

  it('vier wegtegels bij elkaar vormen een plein zonder gat', () => {
    const road = mapOf('.....', '.22..', '.22..', '.....');
    expect(gap(road, 2, 2)).toBe(0);
    expect(gap(road, 1.7, 2.3)).toBe(0);
  });

  it('een losse tegel is een rond plekje', () => {
    const road = mapOf('.....', '.1...', '.....');
    expect(gap(road, 1.5, 1.5)).toBe(0);
    expect(gap(road, 1.9, 1.5)).toBeCloseTo(0.4);
  });

  it('de middenstreep hoort alleen op rechte stukken', () => {
    const road = mapOf('.3...', '33333', '.....');
    expect(roadDirection(road, 3, 1)).toBe('x');
    expect(roadDirection(road, 1, 0)).toBe('y');
    expect(roadDirection(road, 1, 1)).toBeNull();
    expect(roadDirection(road, 0, 0)).toBeNull();
  });
});
