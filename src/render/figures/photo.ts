// Het model voor een portret: een dorpeling, soldaat, vijand of machine in een rustige houding, klaar voor de foto.
import * as T3 from 'three';
import type { Foe, Unit, Villager } from '../../types';
import { G } from '../../game/state';
import { actOf } from './acts';
import { rowAt } from './bake';
import { prepareFigures, standAlone, type Actor } from './draw';
import { fighterKey, type Fighter } from './fighters';
import './gear';
import { FIGURE_UNIFORMS, makeFigureMaterial } from './look';
import { riderOf } from './mounts';
import './people';
import { METRE, frame, placeParts, type Role } from './stage';
import { sculpt } from './statue';
import { uniformOf } from './uniforms';
import { restWith, toolOfJob, villagerRole } from './villagers';

/*
 * De fotograaf (snap in icons.ts) kijkt altijd schuin van boven. Mensen kantelen we een stukje achterover, zodat je hun
 * gezicht ziet en niet de bovenkant van hun hoed. Hoe ruim iets in beeld komt, staat in het model zelf: er zit een
 * onzichtbaar kader in met precies de goede maat (daar meet snap zijn beeld aan af).
 */
const TO_CAMERA = new T3.Vector3(3, 2.6, 3).normalize(),
  RIGHT = new T3.Vector3(1, 0, -1).normalize(),
  UP = new T3.Vector3().crossVectors(TO_CAMERA, RIGHT);

/** Hoe iets op de foto komt: hoe gedraaid en gekanteld (radialen), en welk stuk (meters); zonder stuk: helemaal. */
interface Shot {
  angle: number;
  tilt: number;
  /** Het midden van het beeld, en hoeveel je daarboven en daaronder ziet. */
  middle?: [number, number, number];
  half?: number;
}
const PERSON: Shot = { angle: 0.42, tilt: 0.36, middle: [0, 1.5, 0.03], half: 0.43 },
  RIDER: Shot = { angle: 0.1, tilt: 0.3, middle: [0, 1.88, 0.36], half: 0.8 },
  WHOLE: Shot = { angle: -0.1, tilt: 0.14 };

// ---- Wie er poseert ----

/** Elke soort heeft een eigen gezicht: van de naam maken we een vast nummer. */
function numberOf(name: string): number {
  let n = 7;
  for (const letter of name) n = (n * 31 + letter.charCodeAt(0)) % 997;
  return n;
}
const HERE = { x: 0, y: 0, hp: 1, mhp: 1, path: null, tgt: null, anim: 0, dir: 1, cd: 0 };

function villager(job: string): Role {
  const v: Villager = {
    ...HERE,
    id: numberOf('dorpeling' + job),
    kind: 'v',
    owner: G.nr,
    name: '',
    job,
    state: 'idle',
    carry: { res: null, amt: 0 },
    timer: 0,
    wait: 0,
    keep: null,
    res: null,
    threat: 0,
    hidden: false,
  };
  const r = villagerRole(v);
  restWith(r, toolOfJob(job), 0, job);
  return r;
}
const unit = (k: string): Unit => ({
  ...HERE,
  id: numberOf(k),
  kind: 'u',
  owner: G.nr,
  k,
  order: 'guard',
  gx: 0,
  gy: 0,
  scan: 0,
  pt: 0,
});
/** Een vijand op nummer (zie FOES), of een kampioen (`boss` = zijn tijdperk). */
const foe = (type: number, boss?: number): Foe => ({
  ...HERE,
  id: 100 + type * 7 + (boss ?? 0),
  kind: 'f',
  type,
  boss,
  dmg: 0,
  spd: 0,
  r: 1,
  rate: 1,
  air: false,
  proj: false,
  big: false,
  rt: 0,
  pt: 0,
  alpha: 1,
  camp: 0,
  hx: 0,
  hy: 0,
});
/** Zet een soldaat of vijand op het toneel zoals in het spel, zonder doel: dan staat hij rustig op wacht. */
function fighter(e: Fighter): Role {
  const act = actOf(e);
  if (!act) throw new Error('Geen figuur voor ' + fighterKey(e));
  const r = act.start(e);
  act.step(r, e, 1);
  // Het begin van een beweging: dan kijkt iedereen recht vooruit
  for (const part of [r, ...r.mates]) if (part.clip) part.row = rowAt(part.clip, 0);
  return r;
}

// ---- De foto ----

/** Zelfde figuren, maar iets lichter en altijd met alle fijne patronen (ook op lage beeldkwaliteit). */
let material: T3.MeshStandardMaterial | null = null;
/** Het materiaal van de figuren op de foto (apart, want op een foto staan de fijne patronen altijd aan). */
export function photoMaterial(): T3.MeshStandardMaterial {
  material ??= makeFigureMaterial({
    uPoses: FIGURE_UNIFORMS.uPoses,
    uFine: { value: 1 },
    uOwnLight: { value: 0.6 },
  });
  material.envMapIntensity = 1; // (ook 's nachts glimt metaal op een portret)
  return material;
}

/** Een onzichtbaar kader rond dit punt: snap() maakt het beeld precies zo groot. */
function pictureFrame(middle: T3.Vector3, half: number): T3.Mesh {
  const g = new T3.BufferGeometry(),
    edge = (2 * half) / Math.sqrt(3);
  g.boundingBox = new T3.Box3().setFromCenterAndSize(middle, new T3.Vector3(edge, edge, edge));
  const mesh = new T3.Mesh(g);
  mesh.visible = false;
  return mesh;
}
/** Het kleinste kader waar alle delen in passen. */
function fitAll(actors: Actor[], turned: T3.Quaternion): T3.Mesh {
  const p = new T3.Vector3(),
    low = new T3.Vector3(Infinity, Infinity, Infinity),
    high = low.clone().negate();
  for (const a of actors) {
    const g = sculpt(a, 2),
      at = g.attributes.position as T3.BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).applyQuaternion(turned);
      // Zoals de camera het ziet: opzij, omhoog en naar voren
      p.set(p.dot(RIGHT), p.dot(UP), p.dot(TO_CAMERA));
      low.min(p);
      high.max(p);
    }
    g.dispose();
  }
  const mid = low.clone().add(high).multiplyScalar(0.5),
    centre = new T3.Vector3()
      .addScaledVector(RIGHT, mid.x)
      .addScaledVector(UP, mid.y)
      .addScaledVector(TO_CAMERA, mid.z);
  return pictureFrame(centre, Math.max(high.x - low.x, high.y - low.y) * 0.53);
}

/**
 * Het model voor een portret. `kind` is 'v' (dorpeling, `key` = zijn taak), 'u' (soldaat, `key` = zijn soort),
 * 'f' (vijand, `key` = zijn nummer) of 'b' (kampioen, `key` = zijn tijdperk, 1 tot en met 8). Mensen komen met hoofd en
 * borst in beeld, ruiters met het hoofd van hun paard erbij, dieren en machines helemaal.
 */
export function portraitModel(kind: string, key: string | number): T3.Group {
  prepareFigures();
  // Voor de foto staat de tijd even stil: dan ziet hetzelfde portret er altijd hetzelfde uit
  const now = frame.time;
  frame.time = 0;
  const e = kind === 'u' ? unit(String(key)) : kind === 'b' ? foe(0, Number(key)) : foe(Number(key)),
    r = kind === 'v' ? villager(String(key)) : fighter(e),
    who = kind === 'v' ? 'v' : fighterKey(e),
    uniform = uniformOf(who),
    shot = kind === 'v' || (uniform && !uniform.wide) ? PERSON : riderOf(who) ? RIDER : WHOLE;
  r.angle = shot.angle;
  placeParts(r);
  frame.time = now;

  const actors = [...r.actors.filter(a => a.parts || !a.optional), ...r.mates.map(m => m.actor)],
    picture = new T3.Group(),
    tilted = new T3.Group();
  tilted.quaternion.setFromAxisAngle(RIGHT, -shot.tilt);
  for (const a of actors) {
    const mesh = standAlone(a, photoMaterial(), tilted);
    mesh.geometry.boundingBox = new T3.Box3(); // (leeg: alleen het kader telt mee voor de maat)
  }
  picture.add(tilted);
  if (shot.middle) {
    const m = METRE * r.look.size,
      [left, up, ahead] = shot.middle,
      sin = Math.sin(shot.angle),
      cos = Math.cos(shot.angle),
      middle = new T3.Vector3(left * cos + ahead * sin, up, ahead * cos - left * sin).multiplyScalar(m);
    picture.add(pictureFrame(middle.applyQuaternion(tilted.quaternion), shot.half! * m));
  } else picture.add(fitAll(actors, tilted.quaternion));
  return picture;
}
