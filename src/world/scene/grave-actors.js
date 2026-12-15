// Bodies for the people and creatures of Gallowmere and the Bone Cellars. They face +z, about 45 units tall.
// Each builder may return `animate(motion, reduced)` for parts the shared poses do not move.
import { group, TAU } from './resources.js';

const ink = '#1b1620';
const bone = '#d9ceb2';
const brass = '#b98a46';
const ash = '#6d655f';

function arm(body, m, x, y, z, color, length, size, hand = ink) {
  const joint = group(body, x, y, z);
  m(joint, 'taper', color, 0, -length * .42, 0, size, length, size);
  m(joint, 'round', hand, 0, -length * .9, 1, size, size * .8, size);
  return joint;
}

function eyes(body, m, y, z, color, spread = 3, size = 2.8) {
  for (const side of [-1, 1]) m(body, 'jewel', color, side * spread, y, z, size, size, 2, 'glow');
}

// A hovering mourner in a shroud with no legs, hands pressed to a veiled face.
function weeper(body, m, color, feet, arms) {
  m(body, 'taper', '#3d3a52', 0, 16, -1, 25, 32, 20);
  for (let i = 0; i < 6; i++) {
    const angle = i * TAU / 6;
    m(body, 'spike', i % 2 ? '#2f2c40' : '#46435e', Math.sin(angle) * 9, 2 + i % 2 * 3, Math.cos(angle) * 8, 6, 14 - i % 3 * 3, 4)
      .rotation.x = Math.PI;
  }
  m(body, 'stone', '#524f6c', 0, 30, 0, 19, 14, 14);
  m(body, 'round', '#d7d3e2', 0, 38, 2, 12, 14, 11);
  m(body, 'taper', '#2d2a3f', 0, 40, 0, 17, 13, 16);
  eyes(body, m, 38, 8, '#0c0a14', 2.6, 3);
  for (const side of [-1, 1]) m(body, 'box', color, side * 2.6, 33, 8, .9, 8, .9, 'glow');
  for (const side of [-1, 1]) arms.push(arm(body, m, side * 11, 31, 2, '#46435e', 22, 6, '#cfcadd'));
  const veil = m(body, 'box', '#55506f', 0, 40, 7, 14, 17, .9);
  return (motion, reduced) => { veil.rotation.x = reduced ? 0 : Math.sin(motion * 2.4) * .08; };
}

// Slow and armoured: a coffin on its back, a black plume on the helm.
function hearseBearer(body, m, color, feet, arms) {
  m(body, 'box', '#2a2833', 0, 20, -1, 30, 26, 20);
  for (const y of [11, 29]) m(body, 'box', '#6a6678', 0, y, -1, 32, 3.4, 22);
  m(body, 'box', brass, 0, 20, 10, 8, 10, 2);
  m(body, 'box', '#3a3744', 0, 38, 1, 16, 14, 14);
  m(body, 'box', ink, 0, 38, 8.2, 12, 5, 1.5);
  m(body, 'box', color, 0, 38, 9, 10, 1.6, 1, 'glow');
  m(body, 'spike', '#14121a', 0, 50, -2, 6, 14, 6).rotation.x = -.5;
  const coffinNode = group(body, 0, 36, -15);
  coffinNode.rotation.x = -.18;
  m(coffinNode, 'box', '#4a3830', 0, 0, 0, 22, 34, 11);
  m(coffinNode, 'taper', '#4a3830', 0, 20, 0, 14, 8, 11);
  m(coffinNode, 'box', brass, 0, 4, 5.8, 10, 1.6, .8);
  m(coffinNode, 'box', brass, 0, 8, 5.8, 1.6, 12, .8);
  const lid = group(coffinNode, 0, 12, 6);
  m(lid, 'box', '#5a4338', 0, 0, 0, 20, 12, 1.4);
  for (const side of [-1, 1]) {
    feet.push(arm(body, m, side * 8, 12, 0, '#2a2833', 12, 11));
    m(body, 'stone', '#5a566a', side * 17, 31, -1, 14, 12, 16);
    arms.push(arm(body, m, side * 18, 28, 1, '#3a3744', 18, 10, '#5a566a'));
  }
  return (motion, reduced) => { lid.rotation.x = reduced ? 0 : Math.max(0, Math.sin(motion * 1.3)) * .18; };
}

// Low and fast, with ember cracks and a trail of ash behind it.
function ashCrawler(body, m, color, feet, arms) {
  m(body, 'stone', '#3a2f2c', 0, 9, -2, 24, 12, 34);
  m(body, 'stone', '#4a3a35', 0, 12, 8, 18, 10, 16);
  m(body, 'stone', '#2a201e', 0, 14, 18, 12, 9, 12);
  eyes(body, m, 15, 23, color, 3, 3);
  for (let i = 0; i < 4; i++) m(body, 'box', '#ff7a28', i % 2 * 3 - 1.5, 15, -10 + i * 8, 9, .9, 1.4, 'glow').rotation.y = i * .5;
  for (const side of [-1, 1]) {
    feet.push(arm(body, m, side * 11, 8, 6, '#2a201e', 11, 5));
    feet.push(arm(body, m, side * 11, 8, -10, '#2a201e', 11, 5));
    arms.push(arm(body, m, side * 9, 11, 17, '#3a2f2c', 12, 5, '#ff9a4a'));
  }
  const trail = [0, 1, 2, 3].map(i => m(body, 'disc', i % 2 ? '#4b4541' : '#5a534d', 0, .6 + i * .05, -22 - i * 11, 14 - i * 2, 1, 11 - i * 2));
  const embers = [0, 1, 2].map(i => m(body, 'jewel', '#ff7a28', (i - 1) * 4, 2, -24 - i * 9, 3, 3, 3, 'glow'));
  return (motion, reduced) => {
    for (const [i, piece] of trail.entries()) piece.scale.x = (14 - i * 2) * (reduced ? 1 : 1 + Math.sin(motion * 6 + i) * .08);
    for (const [i, ember] of embers.entries()) ember.visible = reduced || Math.sin(motion * 9 + i * 2) > -.4;
  };
}

// Brick and slag with a burning aura; a hot brick glows in its right hand.
function kilnThrall(body, m, color, feet, arms) {
  m(body, 'box', '#5a3a30', 0, 18, -1, 22, 22, 15);
  for (const [x, y] of [[-4, 12], [5, 20], [-3, 26]]) m(body, 'box', '#ff7a28', x, y, 7, 8, 1.3, .8, 'glow');
  m(body, 'stone', '#6b4638', 0, 31, 0, 18, 14, 14);
  m(body, 'box', '#3a2622', 0, 40, 1, 12, 12, 11);
  eyes(body, m, 40, 7, '#ffb862', 3, 3);
  m(body, 'box', '#14090a', 0, 36.4, 7, 7, 1.8, 1);
  const flames = [0, 1, 2, 3, 4].map(i => {
    const angle = i * TAU / 5;
    return m(body, 'spike', i % 2 ? '#ff9a3a' : '#ffcf6a', Math.sin(angle) * 7, 50, Math.cos(angle) * 6 - 2, 6, 12, 6, 'glow');
  });
  for (const side of [-1, 1]) {
    feet.push(arm(body, m, side * 6, 10, 0, '#3a2622', 11, 7));
    arms.push(arm(body, m, side * 12, 28, 1, '#5a3a30', 17, 7, '#8a5a42'));
  }
  m(arms[1], 'box', '#c8501f', 0, -19, 3, 9, 6, 6);
  m(arms[1], 'box', '#ff9a3a', 0, -19, 3, 6, 3.5, 7, 'glow');
  // The burning ground the thrall stands in.
  const aura = m(body, 'disc', '#7a2e14', 0, .5, 0, 38, 1, 38);
  return (motion, reduced) => {
    for (const [i, flame] of flames.entries()) flame.scale.y = reduced ? 12 : 10 + Math.sin(motion * 11 + i * 1.7) * 4;
    const breath = reduced ? 38 : 38 + Math.sin(motion * 5) * 3;
    aura.scale.set(breath, 1, breath);
  };
}

// Sister Ilse of the Last Candle: veiled, hollow-eyed, holding one tall candle.
function ilse(body, m, color, feet, arms) {
  m(body, 'taper', '#d8d0c0', 0, 16, -1, 24, 32, 19);
  m(body, 'box', '#8a7a62', 0, 17, 1, 22, 3, 16);
  m(body, 'stone', '#e6dfd0', 0, 28, 0, 17, 13, 12);
  m(body, 'round', '#efe6d4', 0, 37, 1, 13, 14, 12);
  m(body, 'taper', '#cfc6b2', 0, 38, -2, 18, 17, 16);
  eyes(body, m, 37, 6.4, '#40343a', 2.7, 2.2);
  m(body, 'box', '#6c3d44', 0, 33, 6.4, 3.4, .8, .8);
  for (const side of [-1, 1]) arms.push(arm(body, m, side * 9, 28, 2, '#d8d0c0', 15, 6, '#efe6d4'));
  const candle = group(arms[1], 0, -16, 5);
  m(candle, 'column', '#f1e8cc', 0, 7, 0, 3.6, 14, 3.6);
  m(candle, 'column', '#bba98a', 0, 0, 0, 7, 1.4, 7);
  const flame = m(candle, 'spike', '#ffcf7f', 0, 17, 0, 4, 8, 4, 'glow');
  return (motion, reduced) => {
    flame.scale.y = reduced ? 8 : 7 + Math.sin(motion * 13) * 1.6;
    flame.rotation.z = reduced ? 0 : Math.sin(motion * 7) * .18;
  };
}

// The Bell Warden: a hooded tolling figure inside a cage of bells.
function bellWarden(body, m, color, feet, arms) {
  m(body, 'taper', '#2a2833', 0, 18, -2, 30, 36, 24);
  m(body, 'stone', '#3a3744', 0, 37, 0, 24, 18, 18);
  m(body, 'taper', '#1c1a24', 0, 50, 0, 18, 20, 16);
  m(body, 'box', ink, 0, 49, 8, 11, 8, 1.4);
  eyes(body, m, 49.5, 9, color, 3, 3.2);
  for (const side of [-1, 1]) {
    m(body, 'box', '#4a3830', side * 22, 30, 0, 3, 62, 3);
    m(body, 'box', '#4a3830', side * 22, 30, -14, 3, 62, 3);
    m(body, 'box', '#4a3830', side * 22, 30, 14, 3, 62, 3);
  }
  for (const y of [2, 60]) m(body, 'box', '#4a3830', 0, y, 0, 46, 3, 3).rotation.y = 0;
  const bells = [];
  for (const [x, y, z] of [[-17, 58, 10], [17, 58, 10], [-17, 58, -10], [17, 58, -10], [0, 64, -2]]) {
    const holder = group(body, x, y, z);
    m(holder, 'taper', brass, 0, -5, 0, 8, 10, 8);
    m(holder, 'column', '#8f6a32', 0, -10.5, 0, 9, 1.8, 9);
    bells.push(holder);
  }
  for (const side of [-1, 1]) {
    const joint = arm(body, m, side * 16, 38, 2, '#3a3744', 28, 9, '#8a8696');
    m(joint, 'box', '#4a3830', 0, -30, 5, 3, 16, 3);
    m(joint, 'round', brass, 0, -40, 5, 8, 8, 8);
    arms.push(joint);
  }
  return (motion, reduced) => {
    for (const [i, bellNode] of bells.entries()) bellNode.rotation.z = reduced ? .1 : Math.sin(motion * 1.8 + i * 1.3) * .22;
  };
}

// The Last Kiln: a furnace with a lit mouth, a chimney and tongs for hands.
function lastKiln(body, m, color, feet, arms) {
  m(body, 'box', '#4a2a24', 0, 20, -3, 38, 36, 28);
  m(body, 'box', '#6b3f33', 0, 40, -3, 34, 5, 26);
  m(body, 'box', '#3a2622', 11, 54, -9, 12, 26, 12);
  m(body, 'box', '#2a1816', 11, 69, -9, 15, 4, 15);
  for (let y = 8; y < 36; y += 9) m(body, 'box', '#2c1814', 0, y, 11.3, 38, 1, .6);
  m(body, 'box', '#120706', 0, 18, 11.4, 22, 20, 2);
  const fire = m(body, 'box', '#ff7a28', 0, 15, 12.6, 18, 13, 1.4, 'glow');
  m(body, 'box', '#ffc062', 0, 12, 13.4, 10, 6, 1, 'glow');
  for (const x of [-12, 12]) m(body, 'box', '#6a6678', x, 20, 12.2, 3, 22, 2);
  m(body, 'box', '#6a6678', 0, 31, 12.2, 26, 3, 2);
  m(body, 'jewel', color, 0, 46, 8, 7, 10, 5, 'glow');
  for (const x of [-18, 18]) feet.push(arm(body, m, x * .55, 8, 0, '#2a1816', 10, 12));
  for (const side of [-1, 1]) {
    const joint = arm(body, m, side * 23, 30, 4, '#3a3744', 30, 8, '#8a8696');
    m(joint, 'box', '#8a8696', side * 2, -31, 3, 2, 14, 3).rotation.z = side * .25;
    m(joint, 'box', '#8a8696', side * -2, -31, 3, 2, 14, 3).rotation.z = side * -.25;
    arms.push(joint);
  }
  const sparks = [0, 1, 2, 3].map(i => m(body, 'jewel', '#ff9a3a', 11 + (i - 1.5) * 2, 80 + i * 4, -9, 2.6, 2.6, 2.6, 'glow'));
  return (motion, reduced) => {
    fire.scale.set(18, reduced ? 13 : 12 + Math.sin(motion * 9) * 2.4, 1.4);
    for (const [i, spark] of sparks.entries()) spark.position.y = 74 + ((reduced ? 0 : motion * 22 + i * 7) % 18) + i;
  };
}

export const graveBodies = Object.freeze({
  weeper, 'hearse-bearer': hearseBearer, 'ash-crawler': ashCrawler, 'kiln-thrall': kilnThrall, ilse,
  'bell-warden': bellWarden, 'last-kiln': lastKiln
});

// How high each floats above the floor.
export const graveHover = Object.freeze({ weeper: 10 });
