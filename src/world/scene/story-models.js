import { direction } from '../../engine/math.js';
import { STORY_FEATURES } from '../story.js';
import { model } from './actors.js';
import { group } from './resources.js';

function landmark(parent, art, point, look) {
  const node = group(parent, point.x, 0, point.y);
  node.name = point.id;
  const m = art.mesh;
  if (look === 'tablet') {
    m(node, 'stone', '#77717b', 0, 2, 0, 33, 11, 22);
    m(node, 'box', '#a4978d', 0, 14, 0, 17, 21, 5).rotation.x = -.19;
    for (const y of [10, 14, 18]) m(node, 'box', '#514553', 0, y, 3, y === 18 ? 7 : 10, 1, 1);
    return { height: 30 };
  }
  if (look === 'terminal') {
    const screen = group(node);
    screen.rotation.y = -.25;
    m(screen, 'box', '#604b4c', 0, 8, 0, 23, 12, 16);
    m(screen, 'box', '#777563', 0, 16, 0, 27, 15, 13);
    m(screen, 'box', '#5d9b87', 0, 17, 7, 21, 10, 2, 'glow');
    m(screen, 'box', '#bedaab', 0, 18, 8.2, 12, 1, .4, 'glow');
    m(screen, 'box', '#bedaab', -3, 15, 8.2, 6, 1, .4, 'glow');
    return { height: 29 };
  }
  if (look === 'tags') {
    m(node, 'taper', '#7d5944', 0, 18, 0, 8, 36, 7);
    m(node, 'box', '#886753', 0, 32, 0, 34, 3, 4);
    for (const [index, x] of [-11, -3, 6, 13].entries()) {
      const height = 5 + index % 2 * 3;
      m(node, 'box', '#ad8f70', x, 31 - height * .5, 1, .6, height, .6);
      const tag = m(node, 'box', index % 2 ? '#a87b51' : '#b6a177', x, 25 - height * .5, 1, 5, 12, 1.9);
      tag.rotation.z = index % 2 ? -.18 : .12;
    }
    return { height: 41 };
  }
  if (look === 'bellows' || look === 'satchel') {
    m(node, 'box', '#76645a', 0, 3, 0, 26, 6, 20);
    m(node, 'taper', look === 'bellows' ? '#724d45' : '#977454', 0, 8, 0, 21, 10, 15).rotation.z = .22;
    for (let i = -7; i <= 7; i += 4) m(node, 'box', '#bc9770', i, 11, 0, 1.6, 2, 14);
    m(node, 'taper', '#bc9568', 14, 7, 0, 6, 9, 5).rotation.z = -1.4;
    return { height: 20 };
  }
  if (look === 'cage' || look === 'cart' || look === 'chest') {
    const w = look === 'cart' ? 56 : look === 'cage' ? 41 : 34;
    m(node, 'box', '#6d4f43', 0, 5, 0, w, 7, 24);
    if (look === 'chest') {
      m(node, 'box', '#9d7154', 0, 13, 0, w, 13, 24);
      m(node, 'jewel', '#ffd38f', 0, 13, 13, 7, 9, 7, 'glow');
      for (const x of [-10, 10]) m(node, 'box', '#c49a65', x, 20, 0, 3.4, 2, 26);
    } else {
      for (let x = -w / 2 + 2; x < w / 2; x += 8) m(node, 'box', '#98694e', x, 11, 12, 2.3, 20, 3);
      m(node, 'box', '#ac8661', 0, 22, 0, w, 3, 24);
      if (look === 'cart') for (const x of [-19, 19]) {
        const wheel = m(node, 'column', '#52434a', x, 9, 15, 19, 3, 19);
        wheel.rotation.x = Math.PI / 2;
        m(node, 'jewel', '#b3906b', x, 9, 17, 6, 6, 5);
      }
    }
    return { height: 36 };
  }
  if (look === 'circle' || look === 'moonfall') {
    for (let i = 0; i < 11; i++) {
      const a = i * Math.PI * 2 / 11;
      const radius = look === 'circle' ? 38 : 29;
      m(node, 'stone', i % 2 ? '#655863' : '#8d7b7d', radius * Math.cos(a), 3,
        radius * Math.sin(a), 10 + i % 4, 8, 9);
    }
    m(node, 'jewel', look === 'moonfall' ? '#bcebe0' : '#dbbe95', 0, 10, 0,
      look === 'moonfall' ? 18 : 5, look === 'moonfall' ? 25 : 22, 8, 'glow').rotation.z = .38;
    return { height: 30 };
  }
  if (look === 'mirror' || look === 'shrine') {
    m(node, 'stone', '#5a5062', 0, 3, 0, 31, 11, 19);
    m(node, 'jewel', '#9a799a', 0, 18, 0, 26, 38, 13);
    m(node, 'jewel', look === 'mirror' ? '#b6b2de' : '#db9de1', 0, 18, 6, 16, 28, 4, 'glow');
    return { height: 41 };
  }
  if (look === 'bell') {
    m(node, 'stone', '#685b62', 0, 2, 0, 22, 7, 17);
    m(node, 'taper', '#d6ab6a', 0, 8, 0, 9, 11, 9);
    return { height: 20 };
  }
  if (look === 'candle-window') {
    // A chapel window with one candle burning behind the glass.
    m(node, 'box', '#4a4852', 0, 4, 0, 38, 8, 14);
    for (const side of [-1, 1]) m(node, 'box', '#5b5963', side * 17, 28, 0, 6, 46, 12);
    m(node, 'box', '#5b5963', 0, 53, 0, 40, 6, 12);
    m(node, 'spike', '#5b5963', 0, 62, 0, 28, 14, 10);
    m(node, 'box', '#241a2e', 0, 28, 1, 28, 42, 3);
    m(node, 'box', '#ffb15f', 0, 24, 2.6, 18, 28, 1, 'glow');
    for (const [x, y, w, h] of [[0, 24, 1.6, 28], [0, 24, 18, 1.6]]) m(node, 'box', '#2a2230', x, y, 3.4, w, h, .8);
    m(node, 'column', '#f1e8cc', 0, 11, 6, 3.4, 8, 3.4);
    m(node, 'spike', '#ffd88a', 0, 17, 6, 3.4, 6, 3.4, 'glow');
    return { height: 62 };
  }
  if (look === 'ledger') {
    for (const x of [-9, 9]) m(node, 'box', '#4a352b', x, 8, 0, 4, 16, 11);
    const book = group(node, 0, 18, 0);
    book.rotation.x = .42;
    m(book, 'box', '#6d3f42', 0, 0, 0, 34, 3, 23);
    for (const side of [-1, 1]) {
      m(book, 'box', '#efe5c6', side * 8, 2.2, 0, 15, 1.6, 20).rotation.z = side * -.08;
      for (let i = 0; i < 5; i++) m(book, 'box', '#5d5360', side * 8, 3.4, -7 + i * 3.5, 11, .3, .9);
    }
    m(book, 'box', '#c2594f', 1, 3.2, 8, 2, .6, 12);
    m(node, 'column', '#e8d9a8', 20, 5, 4, 4, 10, 4);
    m(node, 'jewel', '#9dffc0', 20, 13, 4, 4, 7, 4, 'glow');
    return { height: 34 };
  }
  m(node, 'stone', '#626273', 0, 6, 0, 27, 22, 19);
  const plate = group(node, 0, 15, 1);
  plate.rotation.x = -.63;
  m(plate, 'box', '#aa895e', 0, 0, 0, 19, 11, 2);
  m(plate, 'box', '#524d59', 0, 0, 1.3, 14, 7, .8);
  m(plate, 'jewel', '#c5e4a5', 1, 0, 2, 4, 4, 1.5, 'glow');
  return { height: 27 };
}

export function buildStoryModel(parent, art, point, feature) {
  const root = group(parent);
  root.name = point.id;
  if (!['fennick', 'oss', 'ilse', 'pim-down'].includes(feature.model) && !feature.character) {
    return { root, point, ...landmark(root, art, point, feature.model) };
  }
  const id = feature.model === 'pim-down' ? 'pim' : feature.model;
  const radius = { pim: 12, bramble: 11, echo: 11, widow: 19 }[id] ?? 17;
  // Oss never turns or looks up, whoever stands beside him.
  const still = id === 'oss';
  const actor = { definition: { id, color: feature.color }, ...point, radius,
    side: 'npc', hp: 1, maxHp: 1, aim: Math.PI / 2, entityId: id.charCodeAt(0), downed: ['pim-down', 'traveler'].includes(feature.model) };
  const view = model(root, art, actor);
  view.update(0, 0, 0, false);
  return {
    root, point, height: actor.downed ? 21 : 44 * radius / 16,
    pose(player, time, reduced) {
      if (!still) actor.aim = direction(actor, player);
      view.update(time, time, 0, reduced);
    }
  };
}

export function buildStoryModels(parent, art, room) {
  return (room.screen.story ?? []).map(point => buildStoryModel(parent, art, point, STORY_FEATURES[point.id]));
}
