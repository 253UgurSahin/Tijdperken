// Zoekt bij elke soldaat en vijand uit hoe hij op het toneel hoort: te voet, te paard, als dier of als machine.
import { fighterKey, onFoot, type Act, type Fighter } from './fighters';
import { riderOf } from './mounts';
import { onHorse, wolfAct } from './riding';
import { machineAct } from './rolling';
import { uniformOf } from './uniforms';
import './mech';

const acts = new Map<string, Act | null>();

function makeAct(key: string): Act | null {
  if (key === 'wolf') return wolfAct;
  const uniform = uniformOf(key),
    rider = riderOf(key);
  return uniform ? onFoot(uniform) : rider ? onHorse(rider) : machineAct(key);
}

/** Hoe deze soldaat of vijand zich gedraagt (null: van deze soort is er geen figuur). */
export function actOf(e: Fighter): Act | null {
  const key = fighterKey(e);
  let act = acts.get(key);
  if (act === undefined) acts.set(key, (act = makeAct(key)));
  return act;
}
