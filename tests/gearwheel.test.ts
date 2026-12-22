// De tandwielen van het Groot Uurwerk: ze draaien tegen elkaar in, en er valt altijd een tand in een gat.
import { describe, expect, it } from 'vitest';
import { cogRadius, drivenBy, type Cog } from '../src/render/legends/gearwheel';

const TURN = Math.PI * 2;
/** Hoe ver we op tijdstip t in een tand zitten, gezien in de richting `way` (0 = midden op een tand, 0,5 = in een gat). */
function place(cog: Cog, way: number, t: number): number {
  const angle = way - (cog.from + cog.speed * t),
    part = (angle / TURN) * cog.teeth;
  return part - Math.floor(part);
}

describe('tandwielen', () => {
  const big: Cog = { x: 0.1, y: 0.8, teeth: 32, speed: -0.3, from: 0.2 };

  for (const [teeth, way] of [
    [12, 2.27],
    [22, -0.8],
    [15, 4],
  ]) {
    const small = drivenBy(big, teeth, way);

    it(`een wiel met ${teeth} tanden raakt het grote wiel precies`, () => {
      const apart = Math.hypot(small.x - big.x, small.y - big.y);
      expect(apart).toBeCloseTo(cogRadius(32) + cogRadius(teeth), 6);
    });

    it(`een wiel met ${teeth} tanden draait de andere kant op, in de juiste verhouding`, () => {
      expect(small.speed * teeth).toBeCloseTo(-big.speed * big.teeth, 6);
    });

    it(`een tand van het wiel met ${teeth} tanden valt steeds in een gat`, () => {
      for (let t = 0; t < 40; t += 1.7) {
        // Samen is dat altijd een halve tand: waar de een een tand heeft, heeft de ander een gat
        const both = place(big, way, t) + place(small, way + Math.PI, t);
        expect(Math.abs((both % 1) - 0.5)).toBeLessThan(1e-6);
      }
    });
  }
});
