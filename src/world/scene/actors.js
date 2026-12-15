import { group } from './resources.js';
import { buildWeaponModel } from './weapon-model.js';
import { findInfusion, starterWeapon } from '../../heroes/weapons.js';
import { deepBodies, hoverHeight } from './deep-actors.js';
import { roleStyle } from '../../presentation/role-style.js';
import { attackPoses } from './attack-poses.js';

const ink = '#2d2937';
const brass = '#b98955';
const bone = '#ebc8a0';
const spark = '#fff0b3';

// Wind-up, held and release poses for the large bosses, chosen by the shape of the warning.
function bossPoses(body, arms, actor) {
  const mother = actor.definition.id === 'mother-gumroot';
  let pending, strike;

  function kindOf(tell) {
    if (tell.shape === 'line') return 'lunge';
    if (tell.shape === 'cone') return 'sweep';
    return Math.hypot(tell.x - actor.x, tell.y - actor.y) <= (tell.radius ?? 0) + actor.radius ? 'slam' : 'cast';
  }

  return function pose(time, now, tell, reduced) {
    if (pending && pending.tell !== tell && pending.tell.remaining <= .12 && !pending.tell.cancelled) {
      strike = { kind: pending.kind, until: now + .24 };
    }
    pending = tell ? { tell, kind: kindOf(tell) } : undefined;
    const open = now < actor.openUntil;
    if (open) {
      // Stuck: slumped forward, sagging and off balance.
      strike = undefined;
      const sway = reduced ? 0 : Math.sin(time * 5) * .08;
      body.rotation.set(.55, 0, .2 + sway);
      body.scale.set(1.12, .72, 1.12);
      for (const [index, arm] of arms.entries()) arm.rotation.set(-.35, 0, (index ? 1 : -1) * .95);
      return;
    }
    if (strike && now < strike.until && (!tell || tell.remaining > .3)) {
      const push = reduced ? .5 : Math.max(0, (strike.until - now) / .24);
      if (strike.kind === 'slam') {
        body.scale.set(1 + .34 * push, 1 - .34 * push, 1 + .34 * push);
        for (const arm of arms) arm.rotation.set(-.6, 0, 0);
      } else if (strike.kind === 'lunge') {
        body.position.z = 17 * push;
        body.rotation.set(.5 * push, 0, 0);
        for (const arm of arms) arm.rotation.set(-1.6, 0, 0);
      } else if (strike.kind === 'sweep') {
        body.rotation.set(.15, -1.1 * push, 0);
        for (const [index, arm] of arms.entries()) arm.rotation.set(-1.3, 0, (index ? 1 : -1) * 1.1);
      } else {
        body.rotation.set(.3 * push, 0, 0);
        for (const arm of arms) arm.rotation.set(-1.1, 0, 0);
      }
      return;
    }
    if (!tell) {
      if (!reduced && mother) body.scale.multiplyScalar(1 + Math.sin(time * 2.2) * .025);
      else if (!reduced) body.rotation.z += Math.sin(time * 1.4) * .04;
      return;
    }
    // Rises quickly, then holds: a delayed beat stays visibly loaded until it goes.
    const p = Math.sqrt(Math.max(0, Math.min(1, 1 - tell.remaining / (tell.delay || 1))));
    const tense = !reduced && tell.remaining < .2 ? Math.sin(time * 80) * 1.7 : 0;
    body.position.x = tense;
    const { kind } = pending;
    if (kind === 'slam') {
      body.rotation.set(-.42 * p, 0, 0);
      if (mother) body.scale.set(1 + .13 * p, 1 + .25 * p, 1 + .13 * p);
      else body.scale.set(1 - .08 * p, 1 + .3 * p, 1 - .08 * p);
      for (const [index, arm] of arms.entries()) arm.rotation.set(-.3 * p, 0, (index ? 1 : -1) * 2.35 * p);
    } else if (kind === 'lunge') {
      body.position.z = -11 * p;
      body.rotation.set(-.34 * p, 0, 0);
      body.scale.set(1, 1 - .14 * p, 1 + .16 * p);
      for (const arm of arms) arm.rotation.set(1.5 * p, 0, 0);
    } else if (kind === 'sweep') {
      body.rotation.set(-.12 * p, 1.05 * p, -.14 * p);
      for (const [index, arm] of arms.entries()) arm.rotation.set(.4 * p, 0, index ? 1.9 * p : -.3 * p);
    } else {
      body.rotation.set(-.2 * p, 0, 0);
      body.position.y += 6 * p;
      for (const [index, arm] of arms.entries()) arm.rotation.set(!mother && !index ? -.5 * p : -2.7 * p, 0, 0);
    }
  };
}

const champions = new Set(['mother-gumroot', 'root-surveyor', 'drowned-vane', 'unbound-catalog', 'last-kiln', 'bell-tower-matriarch', 'bell-warden']);

function staff(arm, m, color, sigil = 'jewel') {
  m(arm, 'box', '#705346', 0, 0, 10, 2, 34, 2);
  m(arm, sigil, color, 0, 18, 10, 9, 11, 9, 'glow');
}

function limb(body, m, x, y, z, color, length, size) {
  const joint = group(body, x, y, z);
  m(joint, 'taper', color, 0, -length * .34, 0, size, length, size);
  m(joint, 'round', ink, 0, -length * .79, 1.5, size * .85, size * .59, size * 1.13);
  return joint;
}

function twoEyes(body, m, y, z, color, spread = 3) {
  for (const side of [-1, 1]) m(body, 'jewel', color, spread * side, y, z, 3, 3, 2, 'glow');
}

function humanoid(body, m, id, color, feet, arms, equipped) {
  const rogue = id === 'rogue', priest = id === 'priest', druid = id === 'druid';
  const tinker = id === 'rust-tinker', witch = id === 'bog-witch', acolyte = id === 'candle-acolyte';
  const duelist = id === 'lantern-duelist', smith = id === 'fennick';
  const robe = priest || witch || acolyte || id === 'warlock';
  const cloak = rogue ? '#327b70' : priest ? '#a88c5a' : druid ? '#657747' :
    witch ? '#705783' : acolyte ? '#a35a49' : id === 'warlock' ? '#644a85' : '#80645a';
  m(body, 'taper', cloak, 0, 16, -2, robe ? 22 : 17, 21, 15);
  m(body, 'stone', color, 0, 23, 1, 17, 13, 12);
  m(body, 'box', ink, 0, 15, 1, 17, 3.5, 12);
  m(body, 'box', brass, 0, 15, 7.4, 4, 3, 1.6);
  m(body, rogue || witch ? 'stone' : 'round', cloak, 0, 34, 0, 14, 14, 13);
  m(body, 'stone', smith ? bone : ink, 0, 33, 5, 10, 8, 6);
  twoEyes(body, m, 34.5, 7, priest ? '#ffe9b5' : color);
  for (const side of [-1, 1]) {
    feet.push(limb(body, m, side * 5, 12, 0, ink, 12, 6));
    arms.push(limb(body, m, side * 9.6, 25, 0, cloak, 11, 6));
    m(body, 'stone', color, side * 9, 25, 0, 8, 7, 9);
  }
  if (!equipped && (rogue || duelist)) {
    for (const arm of rogue ? arms : [arms[1]]) {
      m(arm, 'box', brass, 0, -7, 5, 7, 2, 2);
      m(arm, 'jewel', '#e8e4d2', 0, -8, 13, 6, 2, duelist ? 26 : 17);
    }
    if (duelist) m(body, 'jewel', color, -9, 30, 3, 6, 9, 8, 'glow');
  } else if (tinker || smith) {
    m(body, 'box', '#504350', 0, 21, -8, 16, 18, 7);
    m(arms[1], 'box', woodForTools, 0, -7, 8, 3, 3, 19);
    m(arms[1], 'box', brass, 0, -7, 18, 10, 10, 7);
    if (tinker) {
      m(body, 'box', brass, 0, 34, 5, 14, 6, 7);
      twoEyes(body, m, 34, 9, '#ffbc69', 4);
    }
    if (smith) {
      const kettle = '#9e8076';
      m(body, 'round', kettle, 0, 37, -1, 17, 15, 15);
      m(body, 'column', '#c3a484', 0, 44, -1, 11, 2, 11);
      m(body, 'round', brass, 0, 46, -1, 4, 4, 4);
      m(body, 'taper', kettle, 9, 39, 0, 6, 10, 5).rotation.z = -1.05;
      m(body, 'taper', '#bea08b', 14, 43, 0, 4, 6, 4).rotation.z = -.58;
      m(body, 'box', '#795e59', -9, 42, -2, 7, 2, 3);
      m(body, 'box', '#795e59', -12, 38, -2, 2, 9, 3);
      m(body, 'box', '#795e59', -9, 34, -2, 7, 2, 3);
      m(body, 'box', ink, 0, 36, 6.5, 10, 3.5, 1.9);
      twoEyes(body, m, 36, 7.8, '#ffda9c', 2.8);
      m(body, 'box', '#78594a', 0, 17, 7, 11, 17, 2);
    }
  } else if (!equipped) {
    staff(arms[1], m, color, priest ? 'round' : 'jewel');
  }
  if (witch || druid) {
    for (const side of [-1, 1]) {
      m(body, 'spike', witch ? '#635180' : '#c4b584', side * 6.5, 41, -1, 6, 14, 6).rotation.z = side * -.32;
    }
  }
  if (witch) m(body, 'column', '#615077', 0, 38, 0, 24, 3, 24);
  if (acolyte || priest) {
    m(body, 'column', '#f4d99c', 0, 41, 0, 6, 7, 6);
    m(body, 'jewel', '#ffb95e', 0, 47, 0, 5, 9, 5, 'glow');
  }
  if (id === 'mara') {
    m(body, 'box', '#b29569', 0, 22, -8, 15, 19, 8);
    for (const side of [-1, 1]) m(body, 'column', '#ebd4a0', side * 7, 28, -9, 5, 14, 5).rotation.z = side * .64;
    m(body, 'spike', '#528679', 0, 40, -1, 17, 10, 15).rotation.z = .24;
  }
  if (id === 'pim') {
    m(body, 'round', '#dd8868', 0, 38, 0, 21, 12, 20);
    for (const x of [-5, 0, 5]) m(body, 'round', '#ffe2a6', x, 42, 3, 3, 2, 4);
    m(arms[0], 'round', '#a8a9a2', 0, -7, 6, 13, 13, 4);
    for (const x of [-3, 0, 3]) m(arms[0], 'round', ink, x, -7, 8, 1.7, 1.7, 1);
  }
  if (id === 'corvin') {
    m(body, 'taper', '#34313f', 0, 17, -6, 22, 26, 11);
    m(body, 'spike', '#705861', 0, 37, 0, 17, 13, 15);
    m(arms[0], 'box', '#825b48', 0, -9, 8, 9, 13, 9);
    m(arms[0], 'box', '#ffd889', 0, -9, 13, 6, 8, 2, 'glow');
    m(arms[1], 'jewel', '#e2d7b8', 0, -7, 12, 5, 2, 26);
  }
  if (id === 'widow') {
    m(body, 'taper', '#563e68', 0, 13, -3, 27, 29, 21);
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const wing = m(body, 'stone', i === 1 ? '#b589c3' : '#7c6089', side * (10 + i * 3), 21 + i * 4,
        -7, 11, 22, 5);
      wing.rotation.z = side * (.3 + i * .29);
    }
    m(body, 'jewel', '#d7b3d6', 0, 34, 4, 15, 13, 9);
    twoEyes(body, m, 34, 9, '#fff0bf');
  }
  if (id === 'bram') {
    m(body, 'column', '#987252', 0, 36, -1, 22, 3, 20);
    m(body, 'taper', '#af9967', 0, 41, 0, 14, 8, 12);
    m(body, 'stone', '#ded1b4', 0, 29, 5, 10, 11, 7);
    m(body, 'box', '#866052', 0, 20, -9, 17, 22, 8);
  }
  if (id === 'echo') {
    m(body, 'round', '#b2e0ff', 0, 36, 2, 12, 14, 10, 'glow');
    m(body, 'stone', '#86c7e4', 0, 20, 3, 16, 19, 12, 'glow');
  }
  if (id === 'warlock') {
    for (const side of [-1, 1]) m(body, 'jewel', color, side * 9, 38, -4, 4, 8, 4, 'glow');
  }
}
const woodForTools = '#775545';

function creature(body, m, id, color, feet, arms) {
  const mother = id === 'mother-gumroot';
  const bulb = id === 'gumroot' || mother;
  const shell = id === 'shellback';
  const root = id === 'root-surveyor';
  const harpy = id.includes('harpy') || id.includes('matriarch');
  const diver = id === 'marsh-diver';
  const hound = id === 'grave-hound';
  const kiln = id === 'last-kiln';
  const book = id === 'folio-anchor';
  const stalker = id === 'bramble-stalker';
  const trunk = bulb ? '#814b45' : shell ? '#566b51' : root || stalker ? '#585039' :
    harpy ? '#667a9d' : diver ? '#385f64' : kiln ? '#645055' : '#574e70';
  if (book) {
    m(body, 'jewel', '#5b4c7c', 0, 24, 0, 24, 36, 21);
    for (const side of [-1, 1]) {
      const page = m(body, 'box', bone, side * 8, 24, 5, 13, 22, 2);
      page.rotation.y = side * -.47;
      for (let i = 0; i < 4; i++) m(body, 'box', '#8d7290', side * 8, 18 + i * 4, 7 + i * .1, 7, 1, 1);
    }
    m(body, 'jewel', color, 0, 37, 1, 8, 10, 8, 'glow');
    return;
  }
  const broad = bulb || shell || kiln;
  m(body, bulb ? 'round' : 'stone', trunk, 0, broad ? 16 : 19, -3, broad ? 31 : 22, 26, broad ? 31 : 32);
  m(body, 'stone', color, 0, broad ? 21 : 23, broad ? 7 : 11, broad ? 23 : 17, 14, 14);
  twoEyes(body, m, broad ? 23 : 26, broad ? 13.3 : 17, kiln ? '#ffac5e' : spark, 4);
  if (bulb) {
    m(body, 'round', color, 0, 30, -3, mother ? 35 : 27, 12, mother ? 33 : 27);
    for (let i = 0; i < (mother ? 8 : 4); i++) {
      const angle = i * 1.73;
      const x = Math.sin(angle) * 12, z = Math.cos(angle) * 12 - 4;
      m(body, 'round', '#ffddd0', x, 34 - i % 2 * 2, z, 5, 2.8, 4);
      if (mother) m(body, 'spike', '#f9c29d', x, 38, z, 6, 12 - i % 3 * 2, 6).rotation.z = x * -.02;
    }
  }
  if (shell || kiln) {
    m(body, 'stone', shell ? '#708c65' : '#4a3a49', 0, 24, -7, 32, 25, 32);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 5;
      m(body, 'spike', kiln ? '#ff9360' : '#afbc8c', x, 36 - Math.abs(x) * .45, -7, 7, 11, 7, kiln ? 'glow' : undefined);
    }
  }
  for (const side of [-1, 1]) {
    feet.push(limb(body, m, side * (broad ? 8 : 6), 10, -2, trunk, 11, broad ? 9 : 6));
    arms.push(limb(body, m, side * (broad ? 15 : 10), 21, 2, trunk, root ? 20 : 12, broad ? 11 : 6));
    if (stalker || root) {
      m(body, 'spike', color, side * 7, 34, 0, 7, root ? 24 : 15, 7).rotation.z = side * -.57;
      m(arms.at(-1), 'jewel', root ? '#d6db99' : '#809d5c', side * 3, -9, 5, 8, 12, 11);
    }
    if (harpy || diver) {
      const fin = m(arms.at(-1), 'jewel', color, side * 9, 1, -6, harpy ? 25 : 19, 5, 24);
      fin.rotation.y = side * .43;
      if (harpy) m(arms.at(-1), 'jewel', '#eef2e9', side * 19, -2, -11, 9, 4, 16);
    }
    if (hound) {
      m(body, 'spike', color, side * 6, 32, 7, 7, 11, 7);
      feet.push(limb(body, m, side * 6, 11, -12, trunk, 11, 6));
    }
  }
  if (root) {
    m(body, 'jewel', '#e5f4a1', 0, 19, 12, 7, 12, 6, 'glow');
    m(body, 'box', '#a0805f', 0, 31, 8, 16, 3, 8);
    staff(arms[1], m, '#c7ea98');
  }
  if (diver || hound) m(body, 'spike', color, 0, 14, -19, 9, 18, 9).rotation.x = -1.08;
  if (!bulb && !shell && !root && !harpy && !diver && !hound && !kiln && !stalker) {
    m(body, 'jewel', color, 0, 33, -2, 12, 18, 12, 'glow');
  }
}

const clamp = value => Math.max(0, Math.min(1, value));

const clothed = new Set(['rogue', 'priest', 'warlock', 'druid', 'rust-tinker', 'bog-witch',
  'candle-acolyte', 'lantern-duelist', 'fennick', 'mara', 'pim', 'corvin', 'widow', 'bram', 'traveler', 'echo', 'caravan-trader']);

export function model(parent, art, actor) {
  const { definition } = actor;
  const id = actor.appearance ?? definition.look ?? definition.id;
  const color = actor.color ?? definition.color ?? '#a3edb9';
  const root = group(parent);
  root.name = definition.id;
  const facing = group(root);
  const body = group(facing);
  const feet = [], arms = [];
  const m = art.mesh;
  const equipped = Boolean(actor.definition.weapon || actor.mirrorWeapon);
  const size = (actor.radius ?? 16) / (champions.has(id) ? 21 : id === 'gumroot' || id === 'shellback' ? 21 : 16);
  facing.scale.setScalar(size);
  let animate;
  if (Object.hasOwn(deepBodies, id)) animate = deepBodies[id](body, m, color, feet, arms);
  else if (clothed.has(id)) humanoid(body, m, id, color, feet, arms, equipped);
  else if (id === 'bramble') {
    m(body, 'stone', '#d8cab5', 0, 14, -3, 17, 17, 28);
    m(body, 'round', '#e8d7b9', 0, 21, 11, 12, 13, 12);
    m(body, 'stone', '#69544e', 0, 16, 17, 7, 8, 8);
    for (const side of [-1, 1]) {
      m(body, 'spike', '#8e7974', side * 4, 29, 9, 5, 13, 6).rotation.z = side * -.4;
      for (const z of [-12, 6]) feet.push(limb(body, m, side * 6, 10, z, '#a99888', 11, 4));
    }
    m(body, 'jewel', '#f2ba64', 0, 13, 13, 6, 7, 6);
  } else creature(body, m, id, color, feet, arms);
  // Every enemy carries its role as a coloured sash and back-plate, so a roster reads by role at a glance.
  const role = roleStyle(definition.role);
  if (role && !champions.has(id) && definition.side !== 'player') {
    m(body, 'box', role.color, 0, 8, 0, 18, 2.2, 14, 'glow').scale.set(1, 1, 1);
    m(body, 'jewel', role.color, 0, 20, -12, 5, 7, 2.4, 'glow');
  }
  const cue = m(root, 'jewel', '#ffd092', 0, 47 * size, 0, 6, 8, 6, 'glow');
  const rings = {
    ward: '#b9ddff', elite: '#ffd085', guard: '#b8d0a0', parry: '#ffe3a1',
    stagger: '#fff3a1', frenzy: '#ff6670', hidden: '#85b9a4', submerged: '#9be6d7', windup: '#ffaf85',
    hurt: '#fff0db', grounded: '#cfb0ea', open: '#fff36b',
    alert: '#ff7a5a', lost: '#bcd8ee', lit: '#ffd27a', dark: '#7d8fb8', broken: '#ffb347'
  };
  const bossPose = ['mother-gumroot', 'root-surveyor', 'drowned-vane', 'unbound-catalog', 'bell-warden', 'last-kiln'].includes(id) ?
    bossPoses(body, arms, actor) : undefined;
  // Every roster enemy poses by what its attack really is: lunge, slam, sweep, bolt, toll, cast, pull.
  const rosterPose = !bossPose && !champions.has(id) && actor.side === 'enemy' && definition.attacks?.length ?
    attackPoses(body, arms, actor) : undefined;
  const parts = [];
  body.traverse(part => { if (part.isMesh) parts.push({ part, surface: part.material }); });
  const struck = art.material('#fff0dc', 'glow');
  let held = [], lastEquipment;
  let lastX = actor.x, lastZ = actor.y, stepAt = 0;
  function update(time, now, dying, reduced, shadow = true, tell) {
    for (const { part, surface } of parts) {
      part.castShadow = shadow;
      part.material = !reduced && actor.hitFlash > .088 ? struck : surface;
    }
    const { ai, x, y } = actor;
    const moved = Math.hypot(x - lastX, y - lastZ) > .02;
    if (moved) stepAt = time + .1;
    lastX = x;
    lastZ = y;
    const walking = time < stepAt;
    const motion = reduced ? 0 : time + (actor.entityId ?? 0) * .093;
    const stride = walking && !reduced ? Math.sin(motion * 14) : 0;
    const weapon = actor.mirrorWeapon ?? (actor.weapon ? starterWeapon(actor.weapon.id) : definition.weapon);
    const equipment = weapon?.id + '/' + actor.weapon?.quality + '/' + actor.infusion;
    if (equipped && weapon && arms.length > 1 && equipment !== lastEquipment) {
      lastEquipment = equipment;
      for (const view of held) view.node.removeFromParent();
      const infusion = findInfusion(actor.infusion);
      const hands = weapon.shape === 'slice' ? [0, 1] : [1];
      held = hands.map(index => {
        const view = buildWeaponModel(arms[index], art, weapon, infusion, actor.weapon?.quality, index === 0);
        view.node.position.set(0, -8, 5);
        return view;
      });
    }
    const heroPower = Math.max(0, Math.min(1, (actor.attackTimer ?? 0) / (weapon?.cooldown ?? 1)));
    const release = Math.sin(heroPower * Math.PI);
    const charge = actor.weaponCharge ?? 0;
    const windup = actor.windup > 0 ? 1 - Math.min(1, actor.windup / (definition.windup || .6)) : 0;
    const striking = Boolean(ai?.motion || ai?.strikeUntil > now || ai?.evade?.until > now);
    const recovering = ai?.recoverUntil > now;
    const hurt = actor.hitFlash > 0;
    root.position.set(x, 0, y);
    if (hurt && !reduced && Number.isFinite(actor.hitRecoilAngle)) {
      root.position.x += Math.cos(actor.hitRecoilAngle) * actor.hitFlash * 24;
      root.position.z += Math.sin(actor.hitRecoilAngle) * actor.hitFlash * 24;
    }
    facing.rotation.y = Math.PI / 2 - (actor.aim ?? 0);
    const travel = actor.dash?.duration > 0 ? 1 - actor.dash.remaining / actor.dash.duration : 0;
    const arc = Math.sin(Math.PI * Math.max(0, Math.min(1, travel)));
    body.position.y = (actor.lift ?? 0) + (actor.dash?.kind === 'root-leap' ? 31 * arc :
      actor.dash?.kind === 'gale-glide' ? 34 * Math.min(1, arc * 2.2) : 0) +
      (walking ? Math.abs(stride) * 2 : Math.sin(motion * 3) * .8);
    if (hoverHeight[id] && !dying) body.position.y += hoverHeight[id] + (reduced ? 0 : Math.sin(motion * 3.4) * 2.5);
    animate?.(motion, reduced);
    body.rotation.set(actor.downed ? 1.3 : dying ? dying * 1.46 : hurt ? -.16 : windup ? -.16 - windup * .27 : striking ? .28 : recovering ? .18 : stride * .09,
      0, heroPower > 0 ? Math.sin(heroPower * Math.PI) * .27 : 0);
    body.scale.setScalar(dying ? 1 - dying * .52 : hurt ? 1.045 : 1);
    body.visible = !actor.untargetable && !actor.hidden;
    body.position.x = body.position.z = 0;
    for (const arm of arms) arm.rotation.z = 0;
    // Concealed actors leave only a subtle low silhouette and a distinct ripple when submerged.
    if (actor.hidden && !actor.untargetable) {
      body.visible = true;
      body.scale.set(1, .2, 1);
    }
    if (actor.dash?.kind === 'gale-glide') body.rotation.x = .5;
    if (actor.dash?.kind === 'tide-dive') {
      // Sinks at the start, stays under, and rises just before surfacing.
      const under = Math.max(0, Math.min(1, travel / .2, (1 - travel) / .12));
      body.position.y -= 30 * under;
      body.scale.setScalar(1 - under * .45);
      body.visible = under < .95;
    }
    for (const [index, leg] of feet.entries()) leg.rotation.x = stride * (index % 2 ? .72 : -.72);
    for (const [index, arm] of arms.entries()) {
      const leverage = { slice: 1.1, cleave: 2, thrust: .8, crush: 2.75, orbit: 1.2,
        arrow: .85, wisp: .55, beam: .66, crescent: 1.6, ray: .65, ember: .8 }[weapon?.shape] ?? 1.76;
      arm.rotation.x = striking ? -1.22 : windup ? .35 + windup * 1.04 : recovering ? -.31 :
        charge > 0 ? .2 + charge * (weapon.shape === 'cleave' ? 1.3 : .55) :
        heroPower > 0 ? -release * leverage : stride * (index % 2 ? -.51 : .51);
      arm.rotation.y = weapon?.shape === 'slice' ? release * (index ? -.85 : .85) :
        weapon?.shape === 'orbit' ? release * 1.65 : weapon?.shape === 'cleave' ? release * 1.2 : 0;
      if (weapon?.shape === 'thrust') arm.position.z = release * 12;
      else arm.position.z = 0;
    }
    const open = !dying && now < actor.openUntil;
    let rosterLoad = 0;
    if (bossPose) {
      if (!dying) bossPose(time, now, tell, reduced);
    } else if (rosterPose && !dying && !actor.downed) {
      rosterLoad = rosterPose(time, now, tell, reduced).load;
    } else if (open) {
      body.rotation.set(.55, 0, .2);
      body.scale.y *= .78;
    }
    for (const view of held) {
      view.update(motion, reduced);
      view.node.traverse(part => { if (part.isMesh) part.castShadow = shadow; });
    }
    const ward = [...(actor.statuses?.values() ?? [])].some(effect => effect.definition?.absorbsDamage);
    // A front shield is a directional ring: the warden's bark, the knight's shield while its line holds, the shellback's shell.
    const shielded = id === 'shellback' ? !(ai?.guardBrokenUntil > now) :
      id === 'knot-warden' ? !open && !windup && !(ai?.staggerUntil > now) :
      id === 'barnacle-knight' ? actor.armor > (ai?.baseArmor ?? Infinity) : false;
    const lamplit = id === 'lamplighter' ? (ai?.lit ? 'lit' : 'dark') : '';
    const state = actor.untargetable ? 'submerged' : open ? 'open' : ai?.staggerUntil > now ? 'stagger' : ai?.parryUntil > now ? 'parry' :
      actor.hidden ? 'hidden' : ai?.frenzy || ai?.enraged || actor.phase > 1 ? 'frenzy' : ai?.broken ? 'broken' : windup ? 'windup' :
      ward ? 'ward' : ai?.groundedUntil > now ? 'grounded' : ai?.heardUntil > now ? 'alert' : ai?.confusedUntil > now ? 'lost' :
      lamplit || (actor.affixes?.length ? 'elite' : shielded ? 'guard' : hurt ? 'hurt' : '');
    const load = (bossPose || rosterPose) && tell ? clamp(1 - tell.remaining / (tell.delay || 1)) : 0;
    cue.visible = Boolean((state && state !== 'guard' && state !== 'open') || rosterLoad > 0) && !dying && !actor.untargetable && !actor.hidden;
    if (cue.visible) {
      // On the reworked bosses and the roster the gem swells with the wind-up and turns white just before the hit.
      cue.scale.set(6 + load * 12, 8 + load * 16, 6 + load * 12);
      cue.material = art.material(load && tell.remaining < .2 ? '#ffffff' : rings[state] ?? tell?.color ?? rings.windup, 'glow');
      cue.rotation.y = motion * 2;
    }
    return { state, color: rings[state], height: (champions.has(id) ? 46 : 43) * size + body.position.y };
  }
  return { root, update, tetherKey: {}, markerKey: {}, auraKey: {} };
}
