// Plakt veel kleine vormpjes van dezelfde kleur aan elkaar tot één vorm: een hek, een stapel hout of een rij planten.
import * as T3 from 'three';

/*
 * Een gebouw bestaat uit losse onderdelen die aan het eind worden samengevoegd (zie mergeStatic in kit.ts). Hoe meer
 * onderdelen, hoe langer dat duurt. Een hek van dertig latjes is hiermee één onderdeel, en wordt maar één keer gemaakt.
 */
export class Joined {
  private spots: number[] = [];
  private normals: number[] = [];
  private shades: number[] = [];
  private shaded = false;
  private matrix = new T3.Matrix4();

  /** Een vorm erbij: op plek x, y, z, met maat sx, sy, sz en gedraaid (ry om de staande as, rx en rz scheef). */
  add(
    shape: T3.BufferGeometry,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
    ry = 0,
    rx = 0,
    rz = 0,
  ): this {
    const loose = shape.index ? shape.toNonIndexed() : shape.clone();
    if (!loose.attributes.normal) loose.computeVertexNormals();
    this.matrix.compose(
      new T3.Vector3(x, y, z),
      new T3.Quaternion().setFromEuler(new T3.Euler(rx, ry, rz, 'YXZ')),
      new T3.Vector3(sx, sy, sz),
    );
    loose.applyMatrix4(this.matrix);
    const count = loose.attributes.position.count,
      shade = loose.getAttribute('shade') as T3.BufferAttribute | undefined;
    for (let i = 0; i < count * 3; i++) {
      this.spots.push((loose.attributes.position as T3.BufferAttribute).array[i]);
      this.normals.push((loose.attributes.normal as T3.BufferAttribute).array[i]);
    }
    for (let i = 0; i < count; i++) this.shades.push(shade ? shade.getX(i) : 1);
    if (shade) this.shaded = true;
    loose.dispose();
    return this;
  }

  /**
   * Eén los driehoekje, met zijn richting (normal) en hoe licht het is (shade: 1 = de gewone kleur), voor het geheel of
   * voor elke hoek apart.
   */
  triangle(
    corners: readonly number[],
    normal: readonly number[],
    shade: number | readonly number[] = 1,
  ): this {
    const shades = typeof shade === 'number' ? [shade, shade, shade] : shade;
    this.spots.push(...corners);
    for (let i = 0; i < 3; i++) this.normals.push(normal[0], normal[1], normal[2]);
    this.shades.push(...shades);
    if (shades.some(s => s !== 1)) this.shaded = true;
    return this;
  }

  /** Hoeveel hoekpunten er tot nu toe in zitten. */
  get points(): number {
    return this.shades.length;
  }

  shape(): T3.BufferGeometry {
    const g = new T3.BufferGeometry();
    g.userData.small = true; // (veel kleine stukjes: zie surfaceOfPart in kit.ts)
    g.setAttribute('position', new T3.Float32BufferAttribute(this.spots, 3));
    g.setAttribute('normal', new T3.Float32BufferAttribute(this.normals, 3));
    // Hoe licht of donker elk punt is ten opzichte van zijn kleur (zie bakeColours in kit.ts)
    if (this.shaded) g.setAttribute('shade', new T3.Float32BufferAttribute(this.shades, 1));
    return g;
  }
}

const made = new Map<string, T3.BufferGeometry>();
/** De vorm met deze naam. Hij wordt de eerste keer gemaakt met `fill` en daarna hergebruikt. */
export function joined(name: string, fill: (j: Joined) => void): T3.BufferGeometry {
  let shape = made.get(name);
  if (!shape) {
    const j = new Joined();
    fill(j);
    shape = j.shape();
    made.set(name, shape);
  }
  return shape;
}
