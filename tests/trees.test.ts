// De vormen van de echte bomen: elke soort heeft drie versies, en ver weg moeten ze licht zijn.
import type { BufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';
import { CELLS_WIDE } from '../src/render/treeatlas';
import { PART, REAL_TREES, treeShape } from '../src/render/treeshapes';

const triangles = (g: { attributes: Record<string, { count: number }> }) => g.attributes.position.count / 3;

describe('echte bomen', () => {
  for (const kind of REAL_TREES) {
    const shapes = {
      close: treeShape(kind, 'close'),
      near: treeShape(kind, 'near'),
      far: treeShape(kind, 'far'),
    };

    it(kind + ' wordt lichter naarmate hij verder weg staat', () => {
      expect(triangles(shapes.close)).toBeLessThan(900);
      expect(triangles(shapes.near)).toBeLessThan(triangles(shapes.close));
      expect(triangles(shapes.far)).toBeLessThan(triangles(shapes.near));
      expect(triangles(shapes.far)).toBeLessThan(80);
    });

    it(kind + ' gebruikt alleen vakken en soorten die bestaan', () => {
      const leaf = shapes.near.attributes.leaf as BufferAttribute;
      for (let i = 0; i < leaf.count; i++) {
        expect(leaf.getX(i)).toBeLessThan(CELLS_WIDE * CELLS_WIDE);
        expect(Object.values(PART)).toContain(leaf.getY(i));
        expect(leaf.getW(i)).toBeGreaterThanOrEqual(0);
        expect(leaf.getW(i)).toBeLessThanOrEqual(1);
      }
    });

    it(kind + ' staat met zijn voet op de grond', () => {
      shapes.near.computeBoundingBox();
      const box = shapes.near.boundingBox!; // (net uitgerekend)
      expect(box.min.y).toBeGreaterThan(-0.25);
      expect(box.max.y).toBeLessThan(2.6);
    });
  }
});
