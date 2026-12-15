// Bodies for the enemy overhaul roster, one model per id built from a role silhouette. They face +z and stand
// about 45 units tall at radius 16. Each builder may return `animate(motion, reduced)` for parts the shared poses
// do not move. Sentries have no legs: they are rooted to a plinth.
import { group, TAU } from './resources.js';

const ink = '#1c1a24';
const bone = '#e6dcc2';
const brass = '#c19a5d';

function limb(body, m, x, y, z, color, length, size, hand = ink) {
  const joint = group(body, x, y, z);
  m(joint, 'taper', color, 0, -length * .42, 0, size, length, size);
  m(joint, 'round', hand, 0, -length * .9, 1, size, size * .8, size);
  return joint;
}

function eyes(body, m, y, z, color, spread = 3, size = 2.8) {
  for (const side of [-1, 1]) m(body, 'jewel', color, side * spread, y, z, size, size, 2, 'glow');
}

function pair(body, m, color, y, spread, length, size, arms, hand) {
  for (const side of [-1, 1]) arms.push(limb(body, m, side * spread, y, 0, color, length, size, hand));
}

function legs(body, m, color, feet, spread = 5, length = 12, size = 6) {
  for (const side of [-1, 1]) feet.push(limb(body, m, side * spread, 12, 0, color, length, size));
}

// ---- Marmalade Meadows ----

// Skirmisher: a hedge with legs; leaves for hair, a toothy grin, springy.
function hedgeJack(body, m, color, feet, arms) {
  m(body, 'stone', '#3f6b3a', 0, 22, -1, 24, 26, 22);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    m(body, 'stone', i % 2 ? '#6aa04a' : '#4d8040', Math.sin(a) * 9, 26 + i % 3 * 4, Math.cos(a) * 8, 9, 8, 9);
  }
  m(body, 'box', '#241c1f', 0, 21, 10, 11, 4, 2);
  for (const x of [-3.6, -1.2, 1.2, 3.6]) m(body, 'box', bone, x, 21, 11.4, 1.8, 2.4, 1);
  eyes(body, m, 27, 10, color, 4.4, 3.4);
  legs(body, m, '#5a4b32', feet, 6, 14, 5);
  pair(body, m, '#4d8040', 24, 12, 13, 5, arms, '#6aa04a');
  m(body, 'spike', '#ff8fb0', 0, 38, -2, 4, 8, 4, 'glow');
  return (motion, reduced) => { body.scale.y = 1 + (reduced ? 0 : Math.sin(motion * 2) * .03); };
}

// Charger: a round pest with a spinning pinwheel, a horn that points the way it will run, dizzy stars.
function pinwheelPest(body, m, color, feet, arms) {
  m(body, 'round', '#f3c6a0', 0, 18, 0, 26, 24, 26);
  m(body, 'spike', '#fff0d0', 0, 20, 17, 7, 14, 7).rotation.x = Math.PI / 2;
  eyes(body, m, 23, 11, '#2b2320', 4.4, 3.2);
  legs(body, m, '#c79a78', feet, 6, 9, 5);
  pair(body, m, '#e9b88e', 17, 13, 10, 5, arms, '#f3c6a0');
  const spin = group(body, 0, 36, -2);
  m(body, 'column', '#a89078', 0, 31, -2, 2, 10, 2);
  for (let i = 0; i < 4; i++) {
    const blade = m(spin, 'box', i % 2 ? '#ff7a6a' : color, 0, 0, 0, 14, 1.4, 6, 'glow');
    blade.position.set(Math.cos(i * TAU / 4) * 5, 0, Math.sin(i * TAU / 4) * 5);
    blade.rotation.y = -i * TAU / 4;
  }
  spin.rotation.x = Math.PI / 2;
  const stars = [0, 1, 2].map(() => m(body, 'jewel', '#fff0a3', 0, 38, 0, 3.5, 3.5, 3.5, 'glow'));
  return (motion, reduced) => {
    spin.rotation.z = reduced ? 0 : motion * 3.2;
    for (const [i, star] of stars.entries()) {
      const a = (reduced ? 0 : motion * 1.8) + i * TAU / 3;
      star.position.set(Math.cos(a) * 11, 33, Math.sin(a) * 11);
    }
  };
}

// Bruiser: broad, with a honey cap that drips and fists glued with sweetness.
function honeycapBrute(body, m, color, feet, arms) {
  m(body, 'stone', '#9c6a3c', 0, 17, -2, 34, 28, 30);
  m(body, 'round', '#ffb43c', 0, 31, 0, 40, 18, 36);
  for (const [x, z, h] of [[-12, 8, 9], [-2, 13, 12], [10, 9, 8], [14, -2, 10], [-14, -4, 7]]) {
    m(body, 'taper', '#ffd980', x, 26 - h * .3, z, 3.6, h, 3.6);
  }
  m(body, 'round', '#f3d8b0', 0, 24, 11, 16, 12, 10);
  eyes(body, m, 25, 15, '#2b2320', 4, 3.4);
  m(body, 'box', '#2b2320', 0, 20, 15.6, 8, 2, 1);
  legs(body, m, '#7a4f2c', feet, 8, 11, 9);
  pair(body, m, '#9c6a3c', 22, 18, 16, 10, arms, '#ffb43c');
  return (motion, reduced) => { body.scale.x = 1 + (reduced ? 0 : Math.sin(motion * 1.6) * .02); };
}

// Ranged: lean, a bag of marbles on the back and a sling in the hand; marbles orbit the shoulder.
function marbleSlinger(body, m, color, feet, arms) {
  m(body, 'taper', '#6a5a8a', 0, 15, -1, 16, 19, 12);
  m(body, 'round', '#f3d0a8', 0, 31, 1, 11, 11, 10);
  m(body, 'round', '#ff8fb0', 0, 36, 0, 14, 7, 13);
  eyes(body, m, 31, 5.4, '#2b2320', 2.6, 2.4);
  m(body, 'round', '#8a6a48', 0, 18, -9, 12, 14, 8);
  legs(body, m, '#4a3f58', feet, 4, 11, 4.4);
  pair(body, m, '#6a5a8a', 24, 8, 11, 4.4, arms, '#f3d0a8');
  m(arms[1], 'box', '#8a6a48', 0, -8, 6, 1.4, 1.4, 12);
  const marbles = [['#7fd0ff', 0], ['#ff8fb0', 1], ['#ffe27a', 2]].map(([c]) => m(body, 'round', c, 0, 0, 0, 5, 5, 5, 'glow'));
  return (motion, reduced) => {
    for (const [i, marble] of marbles.entries()) {
      const a = (reduced ? 0 : motion * 2.2) + i * TAU / 3;
      marble.position.set(Math.cos(a) * 9 - 6, 34 + Math.sin(a * 2) * 2, Math.sin(a) * 9);
    }
  };
}

// ---- Whisperwood ----

// Mimic: a pale child made of leaf-ear and moss, with a faint copy standing a step behind.
function hushling(body, m, color, feet, arms) {
  m(body, 'taper', '#cfe0d2', 0, 15, 0, 17, 22, 14);
  m(body, 'round', '#e8f2e6', 0, 31, 1, 13, 13, 12);
  eyes(body, m, 32, 6.4, '#2e4a3c', 3, 3);
  for (const side of [-1, 1]) m(body, 'spike', '#9fc4a8', side * 8, 37, 0, 5, 12, 3).rotation.z = side * -.55;
  legs(body, m, '#b3cdb8', feet, 4.4, 11, 4.4);
  pair(body, m, '#cfe0d2', 24, 8.4, 11, 4.4, arms, '#e8f2e6');
  const echo = group(body, 0, 0, -10);
  m(echo, 'taper', color, 0, 15, 0, 17, 22, 14, 'glow');
  m(echo, 'round', color, 0, 31, 1, 13, 13, 12, 'glow');
  return (motion, reduced) => {
    echo.position.x = reduced ? 3 : Math.sin(motion * 1.4) * 5;
    echo.visible = true;
  };
}

// Sentry: a rooted stump with a ring of big ear-fans; thorns bristle when it is angry.
function thornListener(body, m, color, feet, arms) {
  m(body, 'column', '#5b4632', 0, 8, 0, 26, 16, 24);
  m(body, 'taper', '#6d543a', 0, 24, 0, 20, 22, 18);
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + .6;
    const ear = m(body, 'round', '#9a8a6a', Math.sin(a) * 13, 30 + i * 2, Math.cos(a) * 11, 3, 18, 12);
    ear.rotation.set(0, a, Math.sin(a) * .5);
    m(body, 'round', '#d9c9a6', Math.sin(a) * 14.5, 30 + i * 2, Math.cos(a) * 12.5, 1.4, 14, 8);
  }
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7;
    m(body, 'spike', '#8da86a', Math.sin(a) * 13, 12 + i % 3 * 5, Math.cos(a) * 12, 3, 11, 3).rotation.set(Math.cos(a) * .7, 0, -Math.sin(a) * .7);
  }
  eyes(body, m, 28, 9, color, 3.2, 3);
  m(body, 'box', '#241c18', 0, 22, 9.4, 7, 1.6, 1);
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + .4;
    m(body, 'taper', '#5b4632', Math.sin(a) * 15, 2, Math.cos(a) * 15, 5, 11, 5).rotation.set(Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1);
  }
}

// Flanker: tall, thin and dim, wrapped in a veil that trails; only the eyes give it away.
function veilStalker(body, m, color, feet, arms) {
  m(body, 'taper', '#3c3a52', 0, 18, -1, 14, 28, 10);
  m(body, 'round', '#4c4a68', 0, 36, 1, 11, 13, 10);
  m(body, 'taper', '#2a2840', 0, 40, 0, 15, 12, 14);
  eyes(body, m, 36, 5.4, color, 2.4, 2.6);
  legs(body, m, '#2a2840', feet, 3.6, 13, 3.8);
  pair(body, m, '#3c3a52', 29, 7, 16, 3.6, arms, '#8a78c0');
  for (const x of [-1, 1]) m(arms[x > 0 ? 1 : 0], 'spike', '#cfd4e8', 0, -16, 4, 2, 9, 2).rotation.x = Math.PI / 2;
  const veil = m(body, 'box', '#55527a', 0, 22, -8, 16, 30, .8);
  return (motion, reduced) => {
    veil.rotation.x = reduced ? .1 : .15 + Math.sin(motion * 2.2) * .12;
    veil.rotation.z = reduced ? 0 : Math.sin(motion * 1.7) * .05;
  };
}

// Support: a small mossy singer with a wide open mouth; three of them stand in a choir.
function mossChoir(body, m, color, feet, arms) {
  m(body, 'round', '#6c8a58', 0, 14, 0, 19, 20, 17);
  m(body, 'stone', '#8fb06e', 0, 24, 0, 16, 10, 14);
  m(body, 'round', '#241c18', 0, 17, 8, 7, 8, 3);
  eyes(body, m, 23, 7.6, '#f4f0c8', 3.6, 2.6);
  for (const x of [-6, 0, 6]) m(body, 'spike', '#b4d88a', x, 33 - Math.abs(x) * .3, -1, 3.4, 9, 3.4);
  legs(body, m, '#4a6a3c', feet, 4.4, 8, 4);
  pair(body, m, '#6c8a58', 14, 10, 8, 3.6, arms, '#8fb06e');
  const notes = [0, 1].map(i => m(body, 'jewel', color, 0, 38, 4, 3.2, 4.4, 3.2, 'glow'));
  return (motion, reduced) => {
    for (const [i, note] of notes.entries()) {
      const u = reduced ? .5 : (motion * .8 + i * .5) % 1;
      note.position.set(Math.sin(u * 6) * 5 + (i ? 7 : -7), 34 + u * 12, 6);
    }
  };
}

// ---- Rootways ----

// Ambusher: a fat segmented grub with mandibles, half out of a dirt mound.
function burrowGrub(body, m, color, feet) {
  m(body, 'disc', '#5a4632', 0, .4, 0, 40, 1, 40);
  for (let i = 0; i < 4; i++) m(body, 'round', i % 2 ? '#d8c29a' : '#e8d6b0', 0, 9 + i * 1.5, -8 + i * 6, 17 - i * 1.2, 14 - i * .6, 12);
  m(body, 'round', '#b8946a', 0, 14, 16, 15, 14, 13);
  for (const side of [-1, 1]) {
    m(body, 'spike', '#3a2a22', side * 5, 11, 24, 3.4, 11, 3.4).rotation.x = Math.PI / 2 + side * .4;
    m(body, 'jewel', color, side * 5, 19, 20, 3.4, 3.4, 2.6, 'glow');
  }
  for (const [x, z] of [[-17, 4], [15, -9], [-8, -16], [10, 14]]) m(body, 'stone', '#6b563c', x, 3, z, 9, 7, 8);
  feet.length = 0;
  return (motion, reduced) => { body.rotation.z = reduced ? 0 : Math.sin(motion * 2.4) * .06; };
}

// Zoner: a swollen puffball on stubby legs, spore sacs all over.
function sporePuffer(body, m, color, feet, arms) {
  m(body, 'round', '#b8a07a', 0, 20, 0, 30, 30, 28);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399, y = 14 + i * 3.2;
    m(body, 'round', i % 2 ? '#d9e69a' : color, Math.sin(a) * 12, y, Math.cos(a) * 11, 6, 6, 6, 'glow');
  }
  eyes(body, m, 24, 13, '#2b2320', 4.4, 3);
  m(body, 'round', '#241c18', 0, 18, 14, 6, 4, 2);
  legs(body, m, '#7a6a4a', feet, 7, 8, 5);
  pair(body, m, '#b8a07a', 18, 14, 7, 4, arms, '#d9e69a');
  const puffs = [0, 1, 2].map(() => m(body, 'round', color, 0, 0, 0, 5, 5, 5, 'glow'));
  return (motion, reduced) => {
    body.scale.set(1 + (reduced ? 0 : Math.sin(motion * 2.2) * .04), 1 + (reduced ? 0 : Math.sin(motion * 2.2 + 1.5) * .05), 1);
    for (const [i, puff] of puffs.entries()) {
      const u = reduced ? .4 : (motion * .5 + i / 3) % 1;
      puff.position.set(Math.sin(i * 2.1) * 12, 32 + u * 14, Math.cos(i * 2.1) * 12);
      puff.scale.setScalar(5 * (1 - u * .6));
    }
  };
}

// Tank: bark armour, a huge shield of knotted wood held in front, a small head behind it.
function knotWarden(body, m, color, feet, arms) {
  m(body, 'stone', '#5a4632', 0, 18, -3, 32, 32, 26);
  m(body, 'round', '#7a6144', 0, 36, 0, 14, 13, 12);
  eyes(body, m, 37, 6, color, 3, 2.6);
  m(body, 'taper', '#47362a', 0, 41, -1, 17, 10, 15);
  legs(body, m, '#47362a', feet, 8, 12, 9);
  pair(body, m, '#5a4632', 26, 17, 18, 9, arms, '#7a6144');
  const shield = group(body, 0, 22, 17);
  m(shield, 'box', '#6d5238', 0, 0, 0, 34, 38, 7);
  m(shield, 'box', '#8a6a48', 0, 0, 3.6, 28, 32, 2);
  for (const y of [-10, 0, 10]) m(shield, 'box', '#3d2f23', 0, y, 5, 28, 2, 1);
  m(shield, 'jewel', color, 0, 0, 6, 6, 8, 3, 'glow');
  for (let i = 0; i < 5; i++) m(body, 'spike', '#8da86a', (i - 2) * 6, 40, -8, 4, 10, 4);
}

// Controller: a robed weaver with long root-arms and a crown of tendrils.
function rootweaver(body, m, color, feet, arms) {
  m(body, 'taper', '#3f5a3a', 0, 15, -1, 22, 28, 16);
  m(body, 'round', '#8a9a6a', 0, 33, 1, 12, 13, 11);
  eyes(body, m, 34, 6, color, 2.8, 2.8);
  const tendrils = Array.from({ length: 6 }, (_, i) => {
    const a = i * TAU / 6;
    const t = group(body, Math.sin(a) * 6, 40, Math.cos(a) * 5);
    m(t, 'taper', '#6a8a4a', 0, 6, 0, 3.4, 14, 3.4);
    t.rotation.set(Math.cos(a) * .6, 0, -Math.sin(a) * .6);
    return t;
  });
  for (const side of [-1, 1]) {
    const joint = limb(body, m, side * 10, 28, 1, '#4a6a3c', 28, 5, '#8a9a6a');
    m(joint, 'spike', '#8da86a', 0, -29, 2, 3, 12, 3).rotation.x = Math.PI;
    arms.push(joint);
  }
  m(body, 'column', '#6a8a4a', 0, 3, 0, 24, 2, 24);
  feet.length = 0;
  return (motion, reduced) => {
    for (const [i, t] of tendrils.entries()) t.rotation.x = Math.cos(i * TAU / 6) * .6 + (reduced ? 0 : Math.sin(motion * 2 + i) * .22);
  };
}

// ---- Drowned Lagoon ----

// Skirmisher (rework): a sleek, low swimmer with a fin crest; it sits low and lunges.
function marshDiver(body, m, color, feet, arms) {
  m(body, 'stone', '#2c6c70', 0, 15, -2, 18, 17, 30);
  m(body, 'round', '#4ab696', 0, 17, 12, 13, 13, 14);
  m(body, 'spike', '#193846', 0, 14, 19, 5, 10, 5).rotation.x = Math.PI / 2;
  eyes(body, m, 21, 15, '#fff2a8', 4.4, 3);
  for (let i = 0; i < 4; i++) m(body, 'spike', '#adf3cc', 0, 25 + i * .5, 6 - i * 7, 3, 12 - i * 2, 6);
  m(body, 'spike', color, 0, 14, -20, 12, 20, 4).rotation.x = -1.2;
  for (const side of [-1, 1]) {
    feet.push(limb(body, m, side * 6, 10, 0, '#235c60', 10, 4));
    const fin = limb(body, m, side * 9, 18, 4, '#2c6c70', 12, 4, '#adf3cc');
    arms.push(fin);
  }
  return (motion, reduced) => { body.rotation.z = reduced ? 0 : Math.sin(motion * 3) * .05; };
}

// Zoner/support: a drowned bell-ringer with a sunk bell on a pole; the bell swings through each ring.
function bellHand(body, m, color, feet, arms) {
  m(body, 'taper', '#3a5a60', 0, 15, -1, 22, 28, 18);
  m(body, 'round', '#9cc4b9', 0, 33, 2, 12, 13, 11);
  eyes(body, m, 34, 7, '#061318', 2.4, 2.8);
  for (const x of [-4, 0, 4]) m(body, 'box', '#4f8f63', x, 41, -1, 1.6, 9, 1.6);
  legs(body, m, '#2a4a50', feet, 5, 11, 5);
  for (const side of [-1, 1]) arms.push(limb(body, m, side * 11, 29, 1, '#3a5a60', 20, 5, '#9cc4b9'));
  m(body, 'column', '#6a5a42', 0, 52, 8, 2.2, 26, 2.2);
  const bell = group(body, 0, 41, 8);
  m(bell, 'taper', brass, 0, -4, 0, 18, 15, 18);
  m(bell, 'round', '#8a6a3c', 0, -12, 0, 5, 5, 5);
  m(bell, 'jewel', color, 0, -12, 0, 4, 4, 4, 'glow');
  m(bell, 'box', '#6e4a3a', 0, 2, 0, 3, 4, 3);
  m(body, 'box', '#4f8f63', 0, 30, 9, 1.4, 14, 1.4);
  return (motion, reduced) => { bell.rotation.z = reduced ? .15 : Math.sin(motion * 2.2) * .35; };
}

// Tank: barnacle-crusted armour, a tower shield on the left, a long spear on the right.
function barnacleKnight(body, m, color, feet, arms) {
  m(body, 'stone', '#5a6a64', 0, 18, -2, 28, 30, 22);
  m(body, 'round', '#7d8f86', 0, 35, 1, 13, 13, 12);
  m(body, 'taper', '#45524c', 0, 40, 0, 16, 8, 14);
  m(body, 'box', '#10201f', 0, 36, 6.4, 9, 2.4, 1);
  eyes(body, m, 36, 6, color, 2.6, 2);
  for (const [x, y, z] of [[-9, 24, 8], [8, 30, 9], [-4, 14, 10], [11, 18, 7], [0, 36, -6]]) {
    m(body, 'round', '#d9d4c0', x, y, z, 6, 4.4, 6);
  }
  legs(body, m, '#45524c', feet, 6.4, 12, 7);
  const left = limb(body, m, -14, 27, 1, '#5a6a64', 16, 7, '#7d8f86');
  const right = limb(body, m, 14, 27, 1, '#5a6a64', 16, 7, '#7d8f86');
  arms.push(left, right);
  m(left, 'box', '#6a7a70', -4, -7, 7, 8, 32, 14);
  for (const y of [-14, -4, 6]) m(left, 'round', '#d9d4c0', -4, y, 14, 5, 4, 3);
  m(right, 'box', '#8a7a5a', 0, -8, 14, 2.4, 2.4, 52);
  m(right, 'spike', '#d8d2b8', 0, -8, 42, 5, 12, 3).rotation.x = Math.PI / 2;
}

// ---- Sunken Archive ----

// Zoner: a floating robe with no feet; glyph tiles orbit it and one burns at a time.
function indexWraith(body, m, color, feet, arms) {
  m(body, 'taper', '#3c3658', 0, 15, -1, 24, 32, 18);
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5;
    m(body, 'spike', '#2a2442', Math.sin(a) * 9, 2, Math.cos(a) * 8, 6, 13, 4).rotation.x = Math.PI;
  }
  m(body, 'round', '#cfc9e6', 0, 36, 2, 12, 13, 11);
  m(body, 'taper', '#2a2442', 0, 40, 0, 17, 12, 16);
  eyes(body, m, 36, 7, color, 2.8, 2.8);
  for (const side of [-1, 1]) arms.push(limb(body, m, side * 11, 31, 2, '#4c4670', 22, 5, '#cfc9e6'));
  const tiles = Array.from({ length: 4 }, (_, i) => {
    const t = m(body, 'box', i ? '#8a7fc0' : color, 0, 0, 0, 7, 1, 7, 'glow');
    t.userData.slot = i;
    return t;
  });
  feet.length = 0;
  return (motion, reduced) => {
    for (const tile of tiles) {
      const a = (reduced ? 0 : motion * .9) + tile.userData.slot * TAU / 4;
      tile.position.set(Math.cos(a) * 20, 24 + Math.sin(a * 2) * 3, Math.sin(a) * 20);
      tile.rotation.y = -a + Math.PI / 4;
    }
  };
}

// Support: a hunched scribe with an oversized quill and a bubbling inkpot slung at the hip.
function inkScribe(body, m, color, feet, arms) {
  m(body, 'taper', '#2f2a48', 0, 14, -2, 20, 26, 16).rotation.x = .18;
  m(body, 'round', '#e2d8c0', 0, 31, 5, 11, 12, 10);
  m(body, 'taper', '#2f2a48', 0, 36, 3, 15, 10, 13);
  eyes(body, m, 31, 10, color, 2.6, 2.6);
  legs(body, m, '#241f3a', feet, 5, 10, 4.6);
  pair(body, m, '#2f2a48', 24, 10, 14, 4.6, arms, '#e2d8c0');
  const quill = group(arms[1], 0, -8, 6);
  m(quill, 'box', '#e8e0cc', 0, 0, 14, 1.6, 1.6, 34);
  m(quill, 'spike', '#6a58a8', 0, 0, 35, 4, 10, 4).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) m(quill, 'box', '#cfc7e8', 0, 2 + i * 1.5, 4 + i * 4, .8, 6, 2.4).rotation.x = -.4;
  m(body, 'round', '#241f3a', -12, 12, 6, 9, 10, 9);
  const blob = m(body, 'round', color, -12, 18, 6, 6, 4, 6, 'glow');
  return (motion, reduced) => { blob.scale.y = 3 + (reduced ? 0 : Math.abs(Math.sin(motion * 3)) * 3); };
}

// ---- Gallowmere ----

// Duelist: a tall thin figure in a long coat, rapier in one hand and a lit lamp on a pole in the other.
function lamplighter(body, m, color, feet, arms) {
  m(body, 'taper', '#3a3040', 0, 17, -2, 18, 32, 13);
  m(body, 'round', '#e2d4c0', 0, 36, 1, 11, 12, 10);
  m(body, 'taper', '#251d2e', 0, 43, 0, 19, 7, 16);
  m(body, 'column', '#251d2e', 0, 40, 0, 16, 2, 16);
  eyes(body, m, 36, 5.4, '#ffeab0', 2.4, 2.4);
  legs(body, m, '#251d2e', feet, 4, 14, 4.4);
  for (const side of [-1, 1]) arms.push(limb(body, m, side * 9, 30, 0, '#3a3040', 17, 4.2, '#e2d4c0'));
  m(arms[1], 'jewel', '#f3ede0', 0, -9, 15, 2.8, 2.8, 32, 'glow');
  m(arms[1], 'box', brass, 0, -9, 3, 7, 2, 2);
  const lamp = group(arms[0], 0, -8, 6);
  m(lamp, 'box', '#5d4a3a', 0, 18, 0, 1.8, 36, 1.8);
  m(lamp, 'box', brass, 0, 38, 0, 9, 3, 9);
  m(lamp, 'jewel', '#ffd27a', 0, 44, 0, 8, 11, 8, 'glow');
  m(lamp, 'spike', brass, 0, 51, 0, 9, 5, 9);
  return (motion, reduced) => { lamp.rotation.z = reduced ? 0 : Math.sin(motion * 1.6) * .04; };
}

// ---- Bone Cellars ----

// Sentry: a squat kiln-mouth tower with a rotating nozzle on top and a breakable glowing core.
function cinderSentinel(body, m, color, feet, arms) {
  m(body, 'box', '#3a2622', 0, 12, 0, 30, 24, 26);
  m(body, 'box', '#4a2a24', 0, 27, 0, 24, 8, 22);
  m(body, 'box', '#120706', 0, 11, 13.2, 16, 14, 2);
  const core = m(body, 'jewel', color, 0, 14, 13.4, 11, 14, 4, 'glow');
  for (const y of [5, 14, 22]) m(body, 'box', '#6a3f33', 0, y, 13.4, 30, 1.4, .6);
  const turret = group(body, 0, 36, 0);
  m(turret, 'column', '#2a1816', 0, 0, 0, 14, 8, 14);
  m(turret, 'box', '#5a3a30', 0, 5, 7, 6, 6, 18);
  m(turret, 'jewel', '#ff9a3a', 0, 5, 16, 5, 5, 3, 'glow');
  for (const i of [0, 1, 2]) m(body, 'spike', '#6a3f33', (i - 1) * 9, 31, -8, 4, 10, 4);
  feet.length = 0;
  return (motion, reduced) => {
    core.scale.set(11, 14 + (reduced ? 0 : Math.sin(motion * 5) * 2), 4);
    turret.rotation.y = reduced ? 0 : Math.sin(motion * .7) * .7;
  };
}

// Bruiser: a walking furnace with a chimney, a bone heap on its back and a hot grate for a mouth.
function boneFurnace(body, m, color, feet, arms) {
  m(body, 'box', '#4a2a24', 0, 20, -2, 34, 34, 28);
  m(body, 'box', '#6b3f33', 0, 38, -2, 30, 5, 24);
  m(body, 'box', '#3a2622', 8, 52, -6, 11, 22, 11);
  m(body, 'box', '#120706', 0, 18, 12, 20, 18, 2);
  const fire = m(body, 'box', '#ff7a28', 0, 15, 13.2, 16, 12, 1.4, 'glow');
  m(body, 'box', '#ffc062', 0, 12, 14, 9, 6, 1, 'glow');
  for (const x of [-9, -3, 3, 9]) m(body, 'box', '#6a6678', x, 18, 13, 1.6, 18, 1.4);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.1;
    m(body, 'box', bone, Math.sin(a) * 11, 42 + i % 3 * 2.6, -8 + Math.cos(a) * 6, 3, 11, 3).rotation.set(Math.sin(a), a, Math.cos(a));
  }
  m(body, 'round', bone, -10, 41, -2, 8, 8, 8);
  legs(body, m, '#2a1816', feet, 9, 12, 11);
  pair(body, m, '#3a2622', 28, 20, 22, 10, arms, '#ff7a28');
  return (motion, reduced) => { fire.scale.set(16, reduced ? 12 : 11 + Math.sin(motion * 8) * 2.4, 1.4); };
}

// Skirmisher/pack (rework): a lean quadruped with a long jaw; pack members share the silhouette.
function graveHound(body, m, color, feet, arms) {
  m(body, 'stone', '#5d5367', 0, 17, -2, 18, 17, 30);
  m(body, 'round', '#6d6377', 0, 20, 14, 14, 14, 16);
  m(body, 'taper', '#ccbcad', 0, 15, 22, 9, 12, 7).rotation.x = Math.PI / 2;
  for (const x of [-2, 2]) m(body, 'spike', bone, x, 12.5, 26, 1.6, 4, 1.6).rotation.x = Math.PI;
  eyes(body, m, 24, 19, color, 3.4, 2.6);
  for (const side of [-1, 1]) {
    m(body, 'spike', '#6d6377', side * 4, 29, 11, 4, 8, 3).rotation.z = side * -.2;
    m(body, 'spike', '#887881', side * 3, 20, -18, 3, 17, 3).rotation.x = -1.2;
    feet.push(limb(body, m, side * 6, 11, 8, '#4a4056', 11, 4));
    feet.push(limb(body, m, side * 6, 11, -9, '#4a4056', 11, 4));
  }
  for (let i = 0; i < 5; i++) m(body, 'spike', '#2d2736', 0, 27 - i * .6, 7 - i * 5, 3, 6, 4);
  return (motion, reduced) => { body.scale.z = 1 + (reduced ? 0 : Math.sin(motion * 3) * .02); };
}

export const rosterBodies = Object.freeze({
  'hedge-jack': hedgeJack, 'pinwheel-pest': pinwheelPest, 'honeycap-brute': honeycapBrute, 'marble-slinger': marbleSlinger,
  hushling, 'thorn-listener': thornListener, 'veil-stalker': veilStalker, 'moss-choir': mossChoir,
  'burrow-grub': burrowGrub, 'spore-puffer': sporePuffer, 'knot-warden': knotWarden, rootweaver,
  'marsh-diver': marshDiver, 'bell-hand': bellHand, 'barnacle-knight': barnacleKnight,
  'index-wraith': indexWraith, 'ink-scribe': inkScribe, lamplighter,
  'cinder-sentinel': cinderSentinel, 'bone-furnace': boneFurnace, 'grave-hound': graveHound
});

// How high each floats above the floor.
export const rosterHover = Object.freeze({ 'index-wraith': 9, 'moss-choir': 3 });
