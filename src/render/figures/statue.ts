// Rekent een figuur uit tot een stilstaand beeld: gewone hoekpunten, zonder botten. Voor een standbeeld, en om te
// weten hoe groot iets is.
import * as T3 from 'three';
import { ROW_SIZE, clip, poseRows, rowAt } from './bake';
import { figureShape, newActor, prepareFigures, type Actor } from './draw';
import { DRAGON_KIND } from './dragon';
import { SHIP_KIND } from './ghostship';
import { CROWN, TREE_KIND } from './worldtree';
import './mech';
import { boneMoves, boneTurns } from './pose';
import { METRE } from './rig';
import { TINT, type Lod } from './shape';
import { fighterLook, uniformOf } from './uniforms';
import { lerp, type V3 } from './vec';

/** De eigen kleuren van een figuur, op volgorde van TINT (de eerste is wit: een vaste kleur blijft zoals hij is). */
function tintsOf(a: Actor): V3[] {
  const slots: number[] = [];
  slots[TINT.none] = 0xffffff;
  slots[TINT.clothA] = a.clothA;
  slots[TINT.clothB] = a.clothB;
  slots[TINT.hair] = a.hair;
  slots[TINT.skin] = a.skin;
  slots[TINT.team] = a.team;
  return slots.map((n): V3 => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]);
}

/** Dit figuur, in de houding en op de plek die hij nu heeft, als gewone vorm met kleuren per hoekpunt. */
export function sculpt(a: Actor, lod: Lod): T3.BufferGeometry {
  const s = figureShape(a.kind, lod),
    { rows } = poseRows(),
    offset = Math.floor(a.row) * ROW_SIZE,
    tints = tintsOf(a),
    cos = Math.cos(a.angle),
    sin = Math.sin(a.angle);
  const positions: number[] = [],
    normals: number[] = [],
    colours: number[] = [];
  /** Tussen twee botten in, en dan met het hele figuur mee gedraaid. */
  const turned = (p: V3, q: V3, share: number): V3 => {
    const x = lerp(q[0], p[0], share),
      z = lerp(q[2], p[2], share);
    return [x * cos + z * sin, lerp(q[1], p[1], share), z * cos - x * sin];
  };
  for (const i of s.index) {
    const [bone1, bone2, share, part] = s.bones.subarray(i * 4, i * 4 + 4);
    if (part && !((a.parts >> (part - 1)) & 1)) continue; // (een los deel dat hij niet draagt)
    const at: V3 = [s.positions[i * 3], s.positions[i * 3 + 1], s.positions[i * 3 + 2]],
      facing: V3 = [s.normals[i * 3], s.normals[i * 3 + 1], s.normals[i * 3 + 2]],
      p = turned(boneMoves(rows, offset, bone1, at), boneMoves(rows, offset, bone2, at), share / 255),
      n = turned(boneTurns(rows, offset, bone1, facing), boneTurns(rows, offset, bone2, facing), share / 255),
      tint = tints[s.looks[i * 4 + 1]];
    positions.push(a.x + p[0] * a.size, a.y + p[1] * a.size, a.z + p[2] * a.size);
    normals.push(...n);
    for (let k = 0; k < 3; k++) colours.push(s.colours[i * 3 + k] * tint[k]);
  }
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new T3.Float32BufferAttribute(normals, 3));
  g.setAttribute('color', new T3.Float32BufferAttribute(colours, 3));
  g.normalizeNormals();
  return g;
}

/** Een standbeeld van een soldaat te voet of een mech, in rusthouding: de voeten staan op 0 en hij kijkt langs +z. */
export function soldierStatue(key: string, team: number, lod: Lod): T3.BufferGeometry {
  prepareFigures();
  const uniform = uniformOf(key)!, // (alleen voor soldaten met een uniform)
    look = fighterLook(uniform, 1, 0),
    a = newActor(look.kind);
  a.clothA = look.clothA;
  a.clothB = look.clothB;
  a.hair = look.hair;
  a.skin = look.skin;
  a.parts = look.parts;
  a.team = team;
  a.size = METRE * look.size;
  a.row = rowAt(clip(uniform.weapon + 'Guard'), 0);
  return sculpt(a, lod);
}

/**
 * Wat er leeft of zweeft op een legendarisch bouwwerk: welke vorm, in welke houding hij op een plaatje staat, en hoe hij
 * staat (0 = met zijn voorkant naar de camera, in radialen). `parts`: de losse delen op een plaatje.
 */
export const LEGEND_BEINGS: Record<string, { kind: string; clip: string; turn: number; parts?: number }> = {
  dragon: { kind: DRAGON_KIND, clip: 'dragonRest', turn: 0 },
  dutchman: { kind: SHIP_KIND, clip: 'ghostSail', turn: 1.2 },
  worldtree: { kind: TREE_KIND, clip: 'treeStand', turn: 0, parts: 1 << (CROWN - 1) },
};

/** Zo'n wezen als stilstaand model, voor het pictogram en het voorbeeld bij het bouwen. Hij kijkt naar de camera. */
export function legendStatue(type: string, lod: Lod): T3.BufferGeometry {
  prepareFigures();
  const { kind, clip: pose, turn, parts = 0 } = LEGEND_BEINGS[type],
    a = newActor(kind);
  a.size = METRE;
  a.parts = parts;
  a.angle = Math.PI / 4 + turn;
  a.row = rowAt(clip(pose), 0);
  const g = sculpt(a, lod);
  g.userData.merged = true; // (hoort bij één model: weg als het model weggaat, zie disposeMerged in kit.ts)
  return g;
}
