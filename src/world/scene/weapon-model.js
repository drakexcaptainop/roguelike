import { group } from './resources.js';

const steel = '#d2d8d9', dark = '#483747', brass = '#bc884e', wood = '#705044';

export function buildWeaponModel(parent, art, weapon, infusion, quality = 'standard', offHand = false) {
  const node = group(parent);
  const tint = infusion?.color ?? weapon.color;
  const metal = quality === 'worn' ? '#969398' : quality === 'masterwork' ? '#f2dfad' : steel;
  const part = (shape, color, x, y, z, w, h, d, glow) =>
    art.mesh(node, shape, color, x, y, z, w, h, d, glow ? 'glow' : 'solid');
  const bar = (from, to, thickness, color) => {
    const dx = to[0] - from[0], dz = to[1] - from[1];
    const mesh = part('box', color, (from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2,
      thickness, thickness, Math.hypot(dx, dz));
    mesh.rotation.y = Math.atan2(dx, dz);
    return mesh;
  };
  let tip = 20;
  const shape = weapon.shape;
  if (shape === 'slice' || shape === 'cleave') {
    tip = shape === 'slice' ? 19 : 36;
    part('box', wood, 0, 0, -3, 3, 3, 11);
    part('box', brass, 0, 0, 3, shape === 'slice' ? 9 : 15, 2.5, 3);
    part('box', metal, 0, 0, tip * .53, shape === 'slice' ? 4.4 : 8, 2.6, tip - 8);
    part('jewel', metal, 0, 0, tip - 3, shape === 'slice' ? 5 : 8.6, 2.6, 13);
    part('box', tint, offHand ? -1.6 : 1.6, 1.5, tip * .48, 1.3, .9, tip - 9, Boolean(infusion));
  } else if (shape === 'thrust' || shape === 'crescent') {
    tip = shape === 'thrust' ? 37 : 24;
    part('box', wood, 0, 0, 7, 2.8, 2.8, 45);
    part('box', brass, 0, 0, 21, 4, 4, 5);
    if (shape === 'thrust') {
      part('jewel', metal, 0, 0, tip - 4, 9, 3, 19);
      part('jewel', tint, 0, 1.5, tip - 3, 3, 2, 12, Boolean(infusion));
    } else {
      const hilts = [[-2, 21], [7, 25], [15, 23], [21, 17], [22, 8]];
      for (let i = 1; i < hilts.length; i++) bar(hilts[i - 1], hilts[i], i === 4 ? 2.6 : 4.5, i % 2 ? metal : tint);
    }
  } else if (shape === 'crush') {
    tip = 25;
    part('box', wood, 0, 0, 5, 3.8, 3.8, 32);
    part('box', '#626445', 0, 0, 22, 17, 11, 12);
    for (const x of [-8, 8]) {
      part('box', metal, x, 0, 22, 4, 12, 12);
      part('jewel', tint, x * 1.1, 5, 22, 5, 4, 8, Boolean(infusion));
    }
  } else if (shape === 'orbit') {
    tip = 28;
    part('box', wood, 0, 0, 0, 3.4, 3.4, 14);
    for (let i = 0; i < 5; i++) part('jewel', metal, Math.sin(i) * 1.9, 0, 7 + i * 4, 4, 2 + i % 2 * 2, 5);
    part('stone', dark, 0, 0, tip, 12, 11, 12);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * .4;
      part('spike', tint, Math.cos(a) * 6, 0, tip + Math.sin(a) * 6, 3, 7, 3, Boolean(infusion))
        .rotation.set(Math.PI / 2, a, 0);
    }
  } else if (shape === 'arrow') {
    tip = 12;
    const limbs = [[-17, -4], [-12, 4], [-6, 9], [0, 10], [6, 9], [12, 4], [17, -4]];
    for (let i = 1; i < limbs.length; i++) bar(limbs[i - 1], limbs[i], 2.5, i % 2 ? wood : tint);
    bar(limbs[0], limbs.at(-1), .85, metal);
    part('jewel', metal, 0, 1.4, 16, 4, 2, 10);
  } else if (shape === 'beam') {
    tip = 15;
    part('box', dark, 0, 0, 2, 8, 3, 5);
    part('box', brass, 0, 0, 8, 13, 12, 3);
    part('box', brass, 0, 0, 22, 13, 12, 3);
    for (const x of [-5, 5]) for (const y of [-5, 5]) part('box', '#61434a', x, y, 15, 1.5, 1.5, 15);
    part('jewel', tint, 0, 0, tip, 8, 8, 12, true);
  } else {
    tip = shape === 'ray' ? 24 : 18;
    part('box', shape === 'ember' ? dark : wood, 0, 0, 1, 2.6, 2.6, tip + 11);
    if (shape === 'ray') {
      part('round', tint, 0, 0, tip, 8, 8, 8, true);
      for (const x of [-5, 5]) part('spike', brass, x, 0, tip - 2, 2.4, 11, 2.4).rotation.x = Math.PI / 2;
    } else part('jewel', tint, 0, 0, tip, shape === 'wisp' ? 5 : 11, shape === 'wisp' ? 5 : 11, 12, true);
  }

  const accents = [];
  if (infusion) {
    for (let i = 0; i < 5; i++) {
      const x = (i % 2 ? -1 : 1) * (2 + i * .65);
      const z = tip - i * 3.2;
      const geometry = { fire: 'spike', frost: 'jewel', storm: 'box', venom: 'round', blood: 'taper', moonlight: 'jewel' }[infusion.look ?? infusion.id] ?? 'jewel';
      const mesh = part(geometry, tint, x, 2.4, z, 1.8 + i % 2,
        { fire: 7, frost: 5, storm: 1.1, venom: 2.7, blood: 2, moonlight: 1.4 }[infusion.look ?? infusion.id] ?? 4,
        infusion.id === 'frost' ? 3.5 : 2.1, true);
      mesh.rotation.z = (i % 2 ? -1 : 1) * .56;
      accents.push({ mesh, x, z });
    }
  }
  return {
    node,
    update(time, reduced) {
      for (const [i, { mesh, x, z }] of accents.entries()) {
        const turn = reduced ? i : time * (infusion.id === 'storm' ? 21 : 7) + i * 1.37;
        const wobble = Math.sin(turn);
        mesh.position.set(x + wobble * .85, 2.4 + wobble * (infusion.id === 'fire' ? 2.3 : 1.1), z);
        if (infusion.id === 'storm') mesh.rotation.y = turn * .29;
        if (infusion.id === 'venom' || infusion.id === 'blood') mesh.position.y -= (turn % 3) * 1.5;
      }
    }
  };
}
