// Poses for the roster enemies, chosen by what the attack really is (`attackKind`, shared with the sound cues), so the
// silhouette says which attack is coming before the ground does: a lunge coils back, a slam rears up with both arms
// overhead, a sweep twists the whole body, a bolt points one arm, a toll floats and spreads the arms, a cast raises
// both, a pull leans away. The wind-up eases in and holds; at the strike the pose snaps through for a moment.
import { attackKind } from '../../presentation/enemy-cues.js';

const FAMILY = Object.freeze({ lunge: 'lunge', trail: 'lunge', slam: 'slam', sweep: 'sweep', bolt: 'shoot', toll: 'toll',
  burst: 'cast', cast: 'cast', glyph: 'cast', dig: 'slam', hiss: 'toll', pull: 'pull' });

export const poseFamily = tell => FAMILY[attackKind(tell)] ?? 'cast';

export function attackPoses(body, arms, actor) {
  let pending, strike;
  // Returns the wind-up load 0..1 and the kind of the attack in progress, so the model can charge a cue light.
  return function pose(time, now, tell, reduced) {
    if (pending && pending.tell !== tell && pending.tell.remaining <= .12) {
      strike = { family: pending.family, until: now + .22 };
    }
    pending = tell ? { tell, family: poseFamily(tell) } : undefined;
    if (now < actor.openUntil) {
      // Punish window: slumped forward and off balance, arms hanging wide.
      strike = undefined;
      const sway = reduced ? 0 : Math.sin(time * 5) * .08;
      body.rotation.set(.55, 0, .2 + sway);
      body.scale.set(1.1, .76, 1.1);
      for (const [index, arm] of arms.entries()) arm.rotation.set(-.3, 0, (index ? 1 : -1) * .9);
      return { load: 0 };
    }
    if (strike && now < strike.until && (!tell || tell.remaining > .3)) {
      const push = reduced ? .5 : Math.max(0, (strike.until - now) / .22);
      const { family } = strike;
      if (family === 'slam') {
        body.scale.set(1 + .3 * push, 1 - .3 * push, 1 + .3 * push);
        for (const arm of arms) arm.rotation.set(-.5, 0, 0);
      } else if (family === 'lunge') {
        body.position.z = 16 * push;
        body.rotation.set(.5 * push, 0, 0);
        for (const arm of arms) arm.rotation.set(-1.6, 0, 0);
      } else if (family === 'sweep') {
        body.rotation.set(.12, -1.1 * push, 0);
        for (const [index, arm] of arms.entries()) arm.rotation.set(-1.3, 0, (index ? 1 : -1) * 1.1);
      } else if (family === 'shoot') {
        body.position.z = -5 * push;
        arms.forEach((arm, index) => arm.rotation.set(index ? -1.5 : -.2, 0, 0));
      } else if (family === 'toll') {
        body.scale.setScalar(1 + .2 * push);
        for (const [index, arm] of arms.entries()) arm.rotation.set(-.6, 0, (index ? 1 : -1) * 2.4);
      } else if (family === 'pull') {
        body.position.z = -8 * push;
        body.rotation.set(-.3 * push, 0, 0);
        arms.forEach((arm, index) => arm.rotation.set(index ? 1.2 : 0, 0, 0));
      } else {
        body.rotation.set(.3 * push, 0, 0);
        for (const arm of arms) arm.rotation.set(-1.1, 0, 0);
      }
      return { load: 0 };
    }
    if (!tell) return { load: 0 };
    // Rises quickly, then holds: a long beat stays visibly loaded until it goes.
    const load = Math.max(0, Math.min(1, 1 - tell.remaining / (tell.delay || 1)));
    const p = Math.sqrt(load);
    const tense = !reduced && tell.remaining < .2 ? Math.sin(time * 80) * 1.5 : 0;
    body.position.x = tense;
    const { family } = pending;
    if (family === 'slam') {
      body.rotation.set(-.42 * p, 0, 0);
      body.scale.set(1 - .08 * p, 1 + .3 * p, 1 - .08 * p);
      for (const arm of arms) arm.rotation.set(-2.7 * p, 0, 0);
    } else if (family === 'lunge') {
      body.position.z = -11 * p;
      body.rotation.set(-.34 * p, 0, 0);
      body.scale.set(1, 1 - .14 * p, 1 + .16 * p);
      arms.forEach((arm, index) => arm.rotation.set(index ? 1.5 * p : .6 * p, 0, 0));
    } else if (family === 'sweep') {
      body.rotation.set(-.12 * p, 1.05 * p, -.14 * p);
      for (const [index, arm] of arms.entries()) arm.rotation.set(.4 * p, 0, index ? 1.9 * p : -.3 * p);
    } else if (family === 'shoot') {
      body.rotation.set(-.08 * p, 0, 0);
      arms.forEach((arm, index) => arm.rotation.set(index ? -1.55 * p : .3 * p, 0, 0));
    } else if (family === 'toll') {
      body.position.y += 7 * p;
      body.rotation.set(-.25 * p, 0, 0);
      for (const [index, arm] of arms.entries()) arm.rotation.set(-.5 * p, 0, (index ? 1 : -1) * 2.3 * p);
    } else if (family === 'pull') {
      body.rotation.set(.25 * p, 0, 0);
      arms.forEach((arm, index) => arm.rotation.set(index ? -1.5 * p : -.4 * p, 0, 0));
    } else {
      body.rotation.set(-.2 * p, 0, 0);
      body.position.y += 5 * p;
      for (const arm of arms) arm.rotation.set(-2.7 * p, 0, 0);
    }
    return { load, family };
  };
}
