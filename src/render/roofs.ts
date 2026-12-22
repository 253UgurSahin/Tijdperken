// Daken voor de bouwdoos: met een echte dikte, een overstek, een nok, en onder een zadeldak de topgevel van de muur.
import * as T3 from 'three';
import { SURFACE, describeHex } from '../util/surfacekind';
import { C, GB, GPRISM, GPYR, M_, darker, detail, gCyl, isMesh, lighter, mat, mk, type Paint } from './kit';

/** Hoe een dak gemaakt is: dikte van het pakket, hoe ver het buiten de muur steekt, en de afwerking. */
interface RoofBuild {
  thick: number;
  /** Overstek aan de goot (langs de helling) en aan de kopse kant. */
  eave: number;
  verge: number;
  ridge: 'thatch' | 'tile' | 'metal' | 'none';
  /** Planken langs de schuine randen en onder de goot. */
  boards: boolean;
}
const THATCH: RoofBuild = { thick: 0.08, eave: 0.07, verge: 0.06, ridge: 'thatch', boards: false },
  TILES: RoofBuild = { thick: 0.032, eave: 0.05, verge: 0.045, ridge: 'tile', boards: true },
  WOOD: RoofBuild = { thick: 0.03, eave: 0.05, verge: 0.05, ridge: 'none', boards: false },
  SHEET: RoofBuild = { thick: 0.02, eave: 0.03, verge: 0.03, ridge: 'metal', boards: false };

function buildOf(c: string): RoofBuild {
  const { kind } = describeHex(c);
  if (kind === SURFACE.thatch) return THATCH;
  if (kind === SURFACE.tiles) return TILES;
  if (kind === SURFACE.wood) return WOOD;
  return SHEET;
}

/** De muur waar een dak op rust: zijn maat langs de nok en dwars daarop, en zijn kleur. */
interface WallUnder {
  along: number;
  across: number;
  colour: string;
}
const WALL_KINDS = new Set<number>([SURFACE.masonry, SURFACE.plaster, SURFACE.wood]);
/** Zoekt de muur recht onder dit dak: het grootste blok met zijn bovenkant op de dakvoet. */
function wallUnder(g: T3.Object3D, x: number, y: number, z: number, ry: number, d: number): WallUnder | null {
  let found: WallUnder | null = null;
  for (const o of g.children) {
    if (!isMesh(o) || o.geometry !== GB) continue;
    const top = o.position.y + o.scale.y;
    if (Math.abs(top - y) > 0.07 || Math.abs(o.position.x - x) > 0.12 || Math.abs(o.position.z - z) > 0.12)
      continue;
    if (o.scale.y < 0.12) continue; // een vloer of lijst, geen muur
    const paint = (o.material as T3.MeshStandardMaterial).color;
    const colour = paint ? '#' + paint.getHexString() : '';
    if (!WALL_KINDS.has(describeHex(colour).kind)) continue;
    // Staat het dak een kwart gedraaid op de muur, dan wisselen breedte en diepte
    const quarter = Math.abs(Math.sin(o.rotation.y - ry)) > 0.7;
    const along = quarter ? o.scale.z : o.scale.x,
      across = quarter ? o.scale.x : o.scale.z;
    if (across > d + 0.02 || (found && along * across <= found.along * found.across)) continue;
    found = { along, across, colour };
  }
  return found;
}

const GABLES = new Map<number, T3.BufferGeometry>();
/**
 * De twee topgevels onder een zadeldak, 1 breed en hoog. `share` is hoe diep de muur is ten opzichte van het dak: de
 * muur gaat eerst een stukje recht omhoog tot aan het dakvlak en loopt dan schuin naar de nok.
 */
function gableShape(share: number): T3.BufferGeometry {
  const key = Math.round(share * 50);
  const cached = GABLES.get(key);
  if (cached) return cached;
  const half = Math.min(1, key / 50) / 2,
    knee = 1 - half * 2;
  // De omtrek van de gevel (z, y), rondom te beginnen linksonder
  const rim = [
    [-half, -0.02],
    [half, -0.02],
    [half, knee],
    [0, 1],
    [-half, knee],
  ];
  const spots: number[] = [];
  for (const side of [1, -1])
    for (let i = 1; i < rim.length - 1; i++) {
      // (aan de andere kant loopt de driehoek de andere kant op, zodat de voorkant naar buiten wijst)
      const [p, q] = side > 0 ? [rim[i + 1], rim[i]] : [rim[i], rim[i + 1]];
      spots.push(side / 2, rim[0][1], rim[0][0], side / 2, p[1], p[0], side / 2, q[1], q[0]);
    }
  const shape = new T3.BufferGeometry();
  shape.setAttribute('position', new T3.Float32BufferAttribute(spots, 3));
  shape.computeVertexNormals();
  GABLES.set(key, shape);
  return shape;
}

/**
 * Een zadeldak van w (langs de nok) bij d, h hoog, met de dakvoet op hoogte y. Een groot dak krijgt van dichtbij twee
 * dikke dakvlakken met overstek; de driehoek eronder is van dezelfde steen of hetzelfde hout als de muur.
 */
export function gr(g: T3.Object3D, w: number, h: number, d: number, c: Paint, x = 0, y = 0, z = 0, ry = 0) {
  if (!detail || typeof c !== 'string' || h <= 0.15 || w * d <= 0.15)
    return mk(GPRISM, M_(c), g, x, y, z, w, h, d, ry);
  const build = buildOf(c),
    wall = wallUnder(g, x, y, z, ry, d),
    slope = Math.hypot(h, d / 2),
    tilt = Math.atan2(h, d / 2),
    cs = Math.cos(ry),
    sn = Math.sin(ry);
  // Een plek naast het midden van het dak: `lx` langs de nok, `lz` dwars erop
  const at = (lx: number, lz: number): [number, number] => [x + cs * lx + sn * lz, z - sn * lx + cs * lz];
  // Steekt het dak al buiten de muur, dan blijft het zo; anders maken we een overstek. Een dak dat smaller is dan de muur
  // ligt tussen twee opgemetselde gevels en houdt zijn eigen maat.
  const between = !!wall && w < wall.along - 0.02,
    wide = between || !wall ? w : Math.max(w, wall.along + build.verge * 2);
  if (wall && !between) {
    const gable = mk(gableShape(wall.across / d), mat(wall.colour), g, x, y, z, wall.along, h, d, ry);
    gable.castShadow = false; // (hij staat helemaal in de schaduw van zijn eigen dak)
  }
  const over = build.thick * 0.7, // zoveel steekt het dakpak boven het oude dakvlak uit
    ridgeUp = over * (h / (d / 2)),
    long = slope + build.eave + ridgeUp,
    middle = (slope + ridgeUp - build.eave) / 2; // het midden van het vlak, gemeten vanaf de dakvoet
  // Een plank of vlak dat met het dak mee schuin ligt. `lift` is hoe ver boven het dakvlak zijn onderkant ligt.
  const sloped = (
    side: number,
    paint: T3.Material,
    wd: number,
    tk: number,
    len: number,
    lx: number,
    m: number,
    lift: number,
  ) => {
    const lz = side * (d / 2 - (m * (d / 2)) / slope + (lift * h) / slope),
      ly = (m * h) / slope + (lift * (d / 2)) / slope;
    const [px, pz] = at(lx, lz);
    const o = mk(GB, paint, g, px, y + ly, pz, wd, tk, len);
    o.rotation.set(side * tilt, ry, 0, 'YXZ');
    return o;
  };
  const paint = mat(c),
    dark = mat(darker(c)),
    board = mat(C.woodd);
  let first: T3.Mesh | null = null;
  for (const side of [1, -1]) {
    const face = sloped(side, paint, wide, build.thick, long, 0, middle, over - build.thick);
    first ??= face;
    if (build.boards) {
      // Windveren: planken langs de schuine randen, en een goot of daklijst onderlangs
      for (const end of [1, -1])
        sloped(side, board, 0.018, 0.05, long, end * (wide / 2 + 0.006), middle, over - 0.045);
      sloped(side, board, wide, 0.03, 0.025, 0, -build.eave + 0.015, over - build.thick - 0.02);
    }
    // Riet: een tweede laag over de nok heen
    if (build.ridge === 'thatch')
      sloped(side, dark, wide * 1.005, 0.035, slope * 0.26, 0, slope * 0.87 + ridgeUp, over - 0.01);
  }
  const top = y + h + (over * slope) / (d / 2);
  if (build.ridge === 'tile' || build.ridge === 'metal') {
    const cap = mk(
      gCyl(0.03, 0.03, 6),
      build.ridge === 'tile' ? dark : paint,
      g,
      x,
      top - 0.012,
      z,
      1,
      wide * 1.01,
      1,
    );
    cap.position.set(at(-wide * 0.505, 0)[0], top - 0.012, at(-wide * 0.505, 0)[1]);
    cap.rotation.set(0, ry, -Math.PI / 2, 'YXZ');
  } else if (build.ridge === 'none') mk(GB, dark, g, x, top - 0.02, z, wide * 1.01, 0.03, 0.05, ry);
  return first!;
}

/** Een schilddak of torenspits met vier vlakken: w bij d onderaan, h hoog. Een groot dak krijgt een dikke onderrand. */
export function pr(g: T3.Object3D, w: number, h: number, d: number, c: Paint, x = 0, y = 0, z = 0, ry = 0) {
  if (detail && typeof c === 'string' && w * d > 0.08 && h > 0.12) {
    mk(GB, mat(darker(c)), g, x, y - 0.02, z, w * 1.01, 0.03, d * 1.01, ry);
  }
  return mk(GPYR, M_(c), g, x, y, z, w, h, d, ry);
}

/** Een kegel: een tentdak, een hoed of de punt van een paal. Grote kegels zijn daken en krijgen een dikke rand. */
export function cn(g: T3.Object3D, r: number, h: number, c: Paint, x = 0, y = 0, z = 0, seg = 10) {
  const cone = mk(gCyl(0, r, seg), M_(c), g, x, y, z, 1, h, 1);
  if (detail && typeof c === 'string' && r >= 0.3 && h >= 0.3) {
    const thatch = describeHex(c).kind === SURFACE.thatch,
      rim = thatch ? 0.055 : 0.025;
    mk(gCyl(r, r * 0.95, seg), mat(darker(c)), g, x, y - rim, z, 1, rim, 1);
    // Riet ligt in lagen: een tweede kap over de punt heen
    if (thatch) mk(gCyl(0, r * 0.46, seg), mat(lighter(c)), g, x, y + h * 0.575, z, 1, h * 0.5, 1);
  }
  return cone;
}
