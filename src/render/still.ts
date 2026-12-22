// Zet de vaste onderdelen van een 3D-model "stil": de 3D-motor rekent hun plek dan niet elk beeldje opnieuw uit.
import type * as T3 from 'three';

/*
 * Waarom: three.js rekent normaal voor elk onderdeel in de wereld elk beeldje opnieuw uit waar het staat, ook
 * als het nooit beweegt. Een stad van een paar honderd gebouwen is duizenden onderdelen: dat rekenwerk was het
 * grootste eigen aandeel per beeldje. Een stilgezet onderdeel onthoudt zijn plek; alleen wat echt beweegt
 * (een vlam, een pomp, een wiek) rekent nog mee.
 */

/**
 * Beweegt dit onderdeel uit zichzelf? Vlam, pomp, draaiend, zwevend of slingerend deel, wijzer van een klok, of
 * geschut (zie sync.ts en turrets.ts).
 */
function movesByItself(o: T3.Object3D): boolean {
  const u = o.userData;
  return !!(u.fire || u.pump || u.spin || u.float || u.swing || u.hand || u.turret);
}

/** Zet alles in dit model stil, behalve de onderdelen die uit zichzelf bewegen. */
export function holdStill(root: T3.Object3D): void {
  root.traverse(o => {
    if (movesByItself(o)) return;
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  });
  // Eén keer alle plekken in de wereld goed zetten: daarna blijven ze zo
  root.updateMatrixWorld(true);
}

/**
 * Laat één onderdeel weer bewegen (een gebouw dat opveert, uit de grond rijst of instort), of zet het
 * daarna weer stil. Wat eronder hangt, beweegt vanzelf mee.
 */
export function setMoving(o: T3.Object3D, moving: boolean): void {
  if (o.matrixAutoUpdate === moving) return;
  // De stand van nu vastleggen: de motor rekent de plek in de wereld daarna nog één keer uit
  o.updateMatrix();
  o.matrixAutoUpdate = moving;
}
