// Tests voor de echte materialen: staan alle plaatjes klaar, worden ze goed ingepakt en liggen ze recht op een vorm?
import * as T3 from 'three';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LAYER, MATERIALS } from '../src/data/materials';
import { packMaterial } from '../src/render/matpack';
import { unfold } from '../src/render/unfold';

describe('de lijst met materialen', () => {
  it('heeft voor elk materiaal twee plaatjes en een regel in de bronnenlijst', () => {
    const files = readdirSync('public/textures'),
      sources = readFileSync('public/textures/BRONNEN.md', 'utf8');
    for (const { name } of MATERIALS) {
      expect(files).toContain(name + '.webp');
      expect(files).toContain(name + '-d.webp');
      expect(sources).toContain(`| ${name} |`);
    }
  });

  it('staat in dezelfde volgorde als in het script dat de plaatjes maakt', () => {
    const script = readFileSync('scripts/textures/materialen.py', 'utf8');
    const names = [...script.matchAll(/dict\(naam='([a-z]+)'/g)].map(m => m[1]);
    expect(names).toEqual(MATERIALS.map(m => m.name));
    expect(LAYER.baksteen).toBe(names.indexOf('baksteen'));
  });
});

describe('hoeveel je van de foto ziet', () => {
  it('ligt voor elk materiaal tussen niets en alles', () => {
    for (const { name, photo } of MATERIALS) {
      expect(photo, name).toBeGreaterThan(0);
      expect(photo, name).toBeLessThanOrEqual(1);
    }
  });

  it('is op gras en aarde minder dan op muren en daken: de grond moet rustig zijn', () => {
    const photo = (name: keyof typeof LAYER) => MATERIALS[LAYER[name]].photo;
    for (const soil of ['gras', 'wei', 'bos', 'aarde'] as const)
      for (const wall of ['baksteen', 'planken', 'riet', 'dakpan'] as const)
        expect(photo(soil)).toBeLessThan(photo(wall));
  });
});

describe('een materiaal inpakken voor de videokaart', () => {
  // Een plaatje van 2 bij 2 in één kleur, en vier vakken van 2 bij 2: vlak, vlak, ruwheid 102, hoogte 200
  const plain = (size: number, value: (x: number, y: number) => number) => {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) data.fill(value(x, y), (y * size + x) * 4, (y * size + x) * 4 + 4);
    return { data, width: size, height: size };
  };
  const quads = plain(4, (x, y) => (y < 2 ? 127.5 : x < 2 ? 102 : 200));

  it('maakt steeds kleinere versies, tot één pixel', () => {
    const packed = packMaterial(
      plain(2, x => (x ? 100 : 200)),
      quads,
    );
    expect(packed.colour.map(level => level.length)).toEqual([16, 4]);
    expect([...packed.colour[1]]).toEqual([150, 150, 150, 200]); // het gemiddelde, met de hoogte erachter
  });

  it('houdt een vlak oppervlak vlak en even ruw', () => {
    const [nx, ny, rough] = packMaterial(
      plain(2, () => 128),
      quads,
    ).detail[1];
    expect(Math.abs(nx - 127)).toBeLessThanOrEqual(1);
    expect(Math.abs(ny - 127)).toBeLessThanOrEqual(1);
    expect(Math.abs(rough - 102)).toBeLessThanOrEqual(1);
  });

  it('maakt een foto rustiger zonder de kleur te veranderen', () => {
    const stripes = plain(2, x => (x ? 178 : 78));
    const [large, small] = packMaterial(stripes, quads, 0.5).colour;
    expect([large[0], large[4]]).toEqual([103, 153]); // half zoveel verschil tussen donker en licht
    expect(small[0]).toBe(128); // en gemiddeld precies even licht
  });

  it('maakt bobbels minder diep', () => {
    // Het vak linksboven is de helling opzij: hier zo scheef als het kan
    const slanted = plain(4, (x, y) => (x < 2 && y < 2 ? 255 : 127.5));
    const grey = plain(2, () => 128);
    expect(packMaterial(grey, slanted).detail[0][0]).toBe(255);
    expect(packMaterial(grey, slanted, 1, 0.5).detail[0][0]).toBe(191);
    expect(packMaterial(grey, slanted, 1, 0).detail[0][0]).toBe(128);
  });

  it('weigert plaatjes die niet bij elkaar passen', () => {
    expect(() =>
      packMaterial(
        plain(2, () => 128),
        plain(2, () => 128),
      ),
    ).toThrow();
  });
});

describe('een materiaal over een vorm leggen', () => {
  const placeOn = (shape: T3.BufferGeometry, matrix: T3.Matrix4, grain = false) => {
    const placed = (shape.index ? shape.toNonIndexed() : shape.clone()).applyMatrix4(matrix);
    return { placed, spots: unfold(shape, matrix, placed, grain) };
  };
  const spread = (spots: Float32Array, part: 0 | 1, from = 0, to = spots.length / 2) => {
    const values = Array.from({ length: to - from }, (_, i) => spots[(from + i) * 2 + part]);
    return Math.max(...values) - Math.min(...values);
  };
  const place = (w: number, h: number, d: number, turn = 0) =>
    new T3.Matrix4().compose(
      new T3.Vector3(3, 0, 5),
      new T3.Quaternion().setFromEuler(new T3.Euler(0, turn, 0)),
      new T3.Vector3(w, h, d),
    );
  const box = new T3.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

  it('houdt op een muur de echte maten aan, ook als het huis gedraaid staat', () => {
    const { spots } = placeOn(box, place(2, 1.5, 1, 0.4));
    // De derde zijde van een BoxGeometry (hoekpunt 12 t/m 17) is de bovenkant, de vijfde (24 t/m 29) de voorkant
    expect(spread(spots, 0, 24, 30)).toBeCloseTo(2, 4);
    expect(spread(spots, 1, 24, 30)).toBeCloseTo(1.5, 4);
    expect(spread(spots, 0, 12, 18)).toBeCloseTo(2, 4);
    expect(spread(spots, 1, 12, 18)).toBeCloseTo(1, 4);
  });

  it('begint de rijen stenen rondom op dezelfde hoogte', () => {
    const { placed, spots } = placeOn(box, place(2, 1.5, 1, 0.4));
    const places = placed.attributes.position as T3.BufferAttribute;
    for (let i = 0; i < 12; i++) expect(spots[i * 2 + 1]).toBeCloseTo(places.getY(i), 4);
  });

  it('laat houtnerf langs een balk lopen, hoe die ook ligt', () => {
    for (const [w, h, d] of [
      [3, 0.1, 0.1],
      [0.1, 3, 0.1],
      [0.1, 0.1, 3],
    ])
      expect(spread(placeOn(box, place(w, h, d), true).spots, 0)).toBeGreaterThan(2.9);
  });

  it('wikkelt een materiaal om een toren heen', () => {
    const tower = new T3.CylinderGeometry(0.5, 0.5, 1, 24);
    const { spots } = placeOn(tower, place(1, 2, 1));
    const wall = tower.groups[0].count;
    expect(spread(spots, 0, 0, wall)).toBeCloseTo(Math.PI, 2); // de omtrek
    expect(spread(spots, 1, 0, wall)).toBeCloseTo(2, 4); // de hoogte
  });
});
