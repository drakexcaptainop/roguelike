// Bodies for the people and creatures of the lagoon and the archive. They face +z, about 45 units tall.
// Each builder may return `animate(motion, reduced)` for parts the shared poses do not move.
import { group, TAU } from './resources.js';
import { graveBodies, graveHover } from './grave-actors.js';
import { rosterBodies, rosterHover } from './roster-bodies.js';

const ink = '#1b2029';
const paper = '#e9e0c4';
const brass = '#c19a5d';

function arm(body, m, x, y, z, color, length, size, hand = ink) {
  const joint = group(body, x, y, z);
  m(joint, 'taper', color, 0, -length * .42, 0, size, length, size);
  m(joint, 'round', hand, 0, -length * .9, 1, size, size * .8, size);
  return joint;
}

function eyes(body, m, y, z, color, spread = 3, size = 2.8) {
  for (const side of [-1, 1]) m(body, 'jewel', color, side * spread, y, z, size, size, 2, 'glow');
}

// A drowned figure wound in weed, with the line it throws coiled in one hand.
function tideMourner(body, m, color, feet, arms) {
  m(body, 'taper', '#1f4b52', 0, 15, -1, 25, 29, 21);
  m(body, 'stone', '#2e6a6c', 0, 27, 0, 18, 17, 14);
  m(body, 'round', '#23545c', 0, 37, 1, 17, 16, 16);
  m(body, 'round', '#a9cfc4', 0, 35, 6, 10, 12, 7);
  eyes(body, m, 36, 9.6, '#061318', 2.4);
  m(body, 'box', '#12282e', 0, 31.5, 9.5, 3, 4, 1.5);
  for (let i = 0; i < 7; i++) {
    const angle = i * TAU / 7 + .3;
    m(body, 'box', i % 2 ? '#4f8f63' : '#386f57', Math.sin(angle) * 10, 19 - i % 3 * 3, Math.cos(angle) * 9,
      2.6, 21 - i % 3 * 3, 1.2).rotation.set(Math.cos(angle) * .2, angle, Math.sin(angle) * -.2);
  }
  for (const [x, h] of [[-5, 11], [1, 15], [6, 8]]) m(body, 'spike', '#e68f86', x, 44 + h * .2, -2, 3.5, h, 3.5).rotation.z = x * -.04;
  for (const side of [-1, 1]) {
    const joint = arm(body, m, side * 11, 30, 1, '#2a5e62', 24, 6, '#9cc4b9');
    m(joint, 'box', '#4f8f63', side * 2, -20, -1, 1.6, 15, 3);
    arms.push(joint);
  }
  for (const [size, y] of [[13, -22], [9, -25]]) {
    m(arms[1], 'disc', color, 0, y, 3, size, 1, size, 'glow');
  }
}

// A small flier made of loose leaves.
function pageMoth(body, m, color) {
  m(body, 'taper', '#6f6451', 0, 22, -2, 9, 22, 10).rotation.x = Math.PI / 2;
  m(body, 'round', '#d9cfae', 0, 24, 9, 10, 10, 9);
  eyes(body, m, 25, 13, color, 3, 3.4);
  for (const side of [-1, 1]) {
    m(body, 'box', '#4d4438', side * 4, 33, 12, 1, 12, 1).rotation.z = side * -.55;
    m(body, 'jewel', color, side * 8, 38, 12, 3, 3, 3, 'glow');
  }
  const wings = [-1, 1].map(side => {
    const wing = group(body, side * 3, 24, 0);
    const fore = m(wing, 'box', paper, side * 12, 0, 5, 23, 1, 15);
    fore.rotation.y = side * -.25;
    m(wing, 'box', '#cbbf9b', side * 10, -1, -9, 18, 1, 12).rotation.y = side * .4;
    for (let i = 0; i < 3; i++) m(wing, 'box', '#6c6358', side * 13, .8, 1 + i * 3.8, 14 - i * 2, .3, 1).rotation.y = side * -.25;
    return wing;
  });
  return (motion, reduced) => {
    const flap = reduced ? .3 : Math.sin(motion * 19) * .65 + .1;
    wings[0].rotation.z = -flap;
    wings[1].rotation.z = flap;
  };
}

// A slow clerk in iron bindings, with a seal stamp for a fist.
function binder(body, m, color, feet, arms) {
  m(body, 'box', '#3c3a45', 0, 21, -1, 26, 24, 19);
  for (const y of [13, 29]) m(body, 'box', '#8f8a80', 0, y, -1, 28, 3.4, 21);
  m(body, 'box', brass, 0, 21, 10, 8, 10, 2);
  m(body, 'jewel', color, 0, 21, 11.5, 4, 6, 3, 'glow');
  m(body, 'box', '#55505a', 0, 39, 1, 14, 13, 13);
  m(body, 'box', ink, 0, 39, 8, 11, 5, 1.5);
  m(body, 'box', color, 0, 39, 9, 9, 1.6, 1, 'glow');
  m(body, 'box', '#74543f', 0, 27, -14, 21, 25, 8);
  for (const x of [-7, 0, 7]) m(body, 'box', paper, x, 40, -14, 4, 4, 6);
  for (const side of [-1, 1]) {
    feet.push(arm(body, m, side * 7, 11, 0, '#322f3a', 11, 10));
    m(body, 'stone', '#77727c', side * 15, 31, -1, 13, 12, 15);
    arms.push(arm(body, m, side * 17, 28, 1, '#46424f', 17, 10, '#77727c'));
  }
  m(arms[1], 'column', brass, 0, -19, 4, 14, 8, 14);
  m(arms[1], 'disc', color, 0, -23.4, 4, 12, 1, 12, 'glow');
  for (let i = 0; i < 4; i++) m(arms[0], 'box', '#a8a49c', 0, -16 - i * 4, 5, i % 2 ? 2 : 5, 4.4, i % 2 ? 5 : 2);
}

// The ferryman: hooded, head always down over the water, leaning on a pole.
function oss(body, m, color, feet, arms) {
  m(body, 'taper', '#37505a', 0, 15, -1, 24, 30, 20);
  m(body, 'stone', color, 0, 27, -1, 18, 15, 14);
  m(body, 'box', '#6d5a41', 0, 18, 1, 19, 3, 15);
  const head = group(body, 0, 33, 3);
  head.rotation.x = .62;
  m(head, 'round', '#2a3f49', 0, 3, -1, 17, 16, 17);
  m(head, 'round', '#0d151a', 0, 1, 6, 10, 9, 6);
  m(head, 'taper', '#b9a980', 0, 10, -1, 25, 7, 25);
  m(head, 'box', '#c9d3c8', 0, -5, 7, 6, 9, 2);
  for (const side of [-1, 1]) arms.push(arm(body, m, side * 10, 28, 3, '#37505a', 14, 6, '#c2b29c'));
  const pole = group(body, 12, 0, 9);
  pole.rotation.z = -.12;
  m(pole, 'column', '#8b6b45', 0, 30, 0, 2.6, 66, 2.6);
  m(pole, 'box', '#8b6b45', 3, 62, 0, 8, 2, 2);
  m(pole, 'box', '#ffd896', 6, 56, 0, 6, 8, 6, 'glow');
  m(pole, 'spike', '#5a4a52', 6, 62, 0, 10, 6, 10);
}

// Vane: a living sundial under a weathercock.
function drownedVane(body, m, color, feet, arms) {
  m(body, 'taper', '#3e6b66', 0, 11, -2, 30, 22, 28);
  m(body, 'column', '#7c6a52', 0, 23, -2, 25, 5, 25);
  const dial = group(body, 0, 30, 2);
  m(dial, 'column', brass, 0, 0, 3, 33, 5, 33).rotation.x = Math.PI / 2;
  m(dial, 'column', '#2d4a50', 0, 0, 6, 26, 2, 26).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const angle = i * TAU / 12;
    m(dial, 'box', '#e8d7a6', Math.sin(angle) * 10.5, Math.cos(angle) * 10.5, 7.4, 1.6, 4, 1).rotation.z = -angle;
  }
  const hand = group(dial, 0, 0, 8.4);
  m(hand, 'box', color, 0, 5, 0, 2.4, 11, 1.4, 'glow');
  m(dial, 'spike', '#e8d7a6', 0, 0, 12, 5, 9, 5).rotation.x = Math.PI / 2;
  const cock = group(body, 0, 53, 0);
  m(body, 'column', '#8a7156', 0, 48, 0, 3, 12, 3);
  m(cock, 'box', brass, 0, 0, 0, 3, 3, 30);
  m(cock, 'spike', color, 0, 0, 19, 9, 11, 9).rotation.x = Math.PI / 2;
  m(cock, 'box', '#b9795a', 0, 4, -15, 2, 12, 10);
  eyes(cock, m, 3, 8, '#fff2c2', 3.4);
  for (const side of [-1, 1]) {
    const joint = arm(body, m, side * 18, 33, 0, '#5d8a7c', 18, 7);
    m(joint, 'jewel', '#9fd8c8', side * 4, -23, 3, 6, 25, 12).rotation.z = side * .25;
    m(joint, 'box', '#4f8f63', 0, -10, -4, 2, 18, 4);
    arms.push(joint);
  }
  return (motion, reduced) => {
    hand.rotation.z = reduced ? -.7 : -motion * 1.1;
    cock.rotation.y = reduced ? 0 : Math.sin(motion * .8) * .7;
  };
}

// The Unbound Catalog: a torn-open card cabinet with page wings and loose cards circling it.
function unboundCatalog(body, m, color, feet, arms) {
  m(body, 'box', '#4f3b52', 0, 23, -2, 25, 30, 18);
  m(body, 'box', brass, 0, 39.5, -2, 28, 3, 21);
  for (let row = 0; row < 3; row++) for (const side of [-1, 1]) {
    const out = row === 1 && side > 0 ? 7 : 0;
    m(body, 'box', '#8a6a55', side * 6, 14 + row * 9, 8 + out, 10, 7.4, 2);
    m(body, 'jewel', '#ffd58c', side * 6, 14 + row * 9, 9.6 + out, 2.4, 2.4, 2, 'glow');
  }
  for (const side of [-1, 1]) {
    const leaf = m(body, 'box', paper, side * 8, 47, 1, 16, 2, 15);
    leaf.rotation.z = side * .42;
    for (let i = 0; i < 3; i++) m(body, 'box', '#7a6a86', side * 8, 48.6, -3 + i * 4, 10, .5, 1).rotation.z = side * .42;
  }
  m(body, 'jewel', color, 0, 53, 2, 10, 13, 8, 'glow');
  for (const side of [-1, 1]) {
    const wing = group(body, side * 14, 33, -3);
    for (let i = 0; i < 4; i++) {
      const page = m(wing, 'box', i % 2 ? '#d5ccb4' : paper, side * (4 + i * 4.5), -7 - i * 4, -i * 1.5, 6, 22 - i * 2, 1.4);
      page.rotation.z = side * (.5 + i * .13);
    }
    arms.push(wing);
  }
  const orbit = group(body, 0, 30, 0);
  for (let i = 0; i < 6; i++) {
    const angle = i * TAU / 6;
    m(orbit, 'box', paper, Math.sin(angle) * 29, i % 3 * 6 - 6, Math.cos(angle) * 29, 7, 10, .8).rotation.y = angle;
  }
  return (motion, reduced) => { orbit.rotation.y = reduced ? .2 : motion * .9; };
}

export const deepBodies = Object.freeze({
  'tide-mourner': tideMourner, 'page-moth': pageMoth, binder, oss,
  'drowned-vane': drownedVane, 'unbound-catalog': unboundCatalog, ...graveBodies, ...rosterBodies
});

// How high each floats above the floor.
export const hoverHeight = Object.freeze({ 'page-moth': 9, 'unbound-catalog': 7, ...graveHover, ...rosterHover });
