// Alles wat aan het begin van een spel nog niet in beeld is, maar later wel: ramen bij nacht, pijlen, rook, goud, ...
// Hun shaders maken we toch alvast klaar (zie warmup.ts), anders hapert het spel als ze voor het eerst nodig zijn.
import * as T3 from 'three';
import { coverageMaterial } from './coverage';
import { FIRE } from './flame';
import { GATE_MAT } from './gatemodel';
import { BEACONM, CYANM, GLASS, GLOWM, LAMPM, PINKM, VCMAT, VCMAT_B, VIOLETM, WIN, mat } from './kit';
import { outlineMaterial } from './outline';
import { rockMaterial } from './rocks';
import { TREE_MATERIALS, treeShadow } from './treelook';
import { usingMaterials } from './matload';
import { postMaterials } from './post';
import { CAM3, R3, S3 } from './scene';
import { askShaders, drawnIn, example, type Drawn } from './warmup';

/** Een licht dat door iets heen schijnt, zoals de stralen bij de legendarische gebouwen. */
const beam = new T3.MeshStandardMaterial({ transparent: true, opacity: 0.2, depthWrite: false });

/** Waar gebouwen van gemaakt zijn (ook nodig voor de plaatjes in de menu's). */
export const buildingExamples = (): Drawn[] =>
  [
    ...[VCMAT_B, VCMAT, WIN, GLASS, LAMPM, GLOWM, BEACONM, CYANM, VIOLETM, PINKM, beam, FIRE, GATE_MAT],
    mat('#e2b13c', { m: 0.6, r: 0.35 }), // metaal
    mat('#cdeaff', { t: 1, o: 0.3, r: 0.1 }), // glas
  ].map(m => example(m));

/** Wat er later in de wereld verschijnt. `realNature`: echte bomen en rotsen (niet op beeldkwaliteit Laag). */
export function laterExamples(realNature: boolean): Drawn[] {
  const examples = [
    ...buildingExamples(),
    example(outlineMaterial()),
    example(coverageMaterial(new T3.Texture())),
    example(new T3.MeshBasicMaterial({ transparent: true, depthWrite: false })), // ringen, rook en stof
    example(new T3.MeshBasicMaterial()), // pijlen en kogels
  ];
  if (realNature) {
    const [kind, tree] = Object.entries(TREE_MATERIALS)[0]; // (alle bomen delen één shader)
    examples.push(
      example(tree, 'coloured', treeShadow(kind)),
      example(rockMaterial({ stone: '#ffffff' }), 'coloured', 'plain'),
      example(rockMaterial({ stone: '#ffffff' }, true), 'coloured', 'plain'),
    );
  }
  return examples;
}

/** Vraag alle shaders van het spel aan: van wat er nu in de wereld staat, van wat er later komt en de nabewerking. */
export function askAllShaders(): void {
  askShaders(R3, S3, CAM3, [...drawnIn(S3), ...laterExamples(usingMaterials())], postMaterials());
}
