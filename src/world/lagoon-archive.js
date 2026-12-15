// Stage 6a: the Drowned Lagoon (L) and the Sunken Archive (D): layouts, pockets behind movement locks
// and the screen list. world.js turns the rows into screens.
import { BOUNDS, ENTRY } from './layouts.js';

const rect = (kind, prop, left, top, right, bottom) => ({ kind, prop, left, top, right, bottom });
const circle = (kind, prop, x, y, radius) => ({ kind, prop, x, y, radius });
const wall = (prop, left, top, right, bottom) => rect('wall', prop, left, top, right, bottom);
const solid = (prop, left, top, right, bottom) => ({ ...wall(prop, left, top, right, bottom), solid: true });
const post = (prop, x, y, radius) => circle('wall', prop, x, y, radius);
const lamp = (x, y) => post('lamp', x, y, 10);
const pool = (x, y, r) => circle('deep', 'pool', x, y, r);
const water = (left, top, right, bottom) => rect('deep', 'pool', left, top, right, bottom);
const plank = (left, top, right, bottom) => rect('ground', 'plank', left, top, right, bottom);
const shoal = (x, y, r) => circle('shallow', 'shallows', x, y, r);
const reeds = (x, y, r) => circle('grass', 'grass', x, y, r);
const room = (id, terrain, points = [], extras = {}) => ({
  id, terrain, entry: ENTRY, ...extras,
  spawns: points.map(([x, y, ...tags]) => ({ x, y, tags: ['ground', ...tags, ...(x >= 690 ? ['far'] : [])] }))
});

export const LOCK_ACTION = Object.freeze({ 'tide-dive': 'Dive across', blink: 'Blink through', grapple: 'Swing across',
  'root-leap': 'Leap across' });

// A corner pocket holding a chest, drawn for the top right and mirrored into the other corners.
// `banks` are [outside, inside]; C at either end crosses with the learned movement.
export function pocket(corner, lock) {
  const mx = x => corner.endsWith('l') ? BOUNDS.left + BOUNDS.right - x : x;
  const my = y => corner.startsWith('b') ? BOUNDS.top + BOUNDS.bottom - y : y;
  const place = feature => ({ ...feature,
    left: Math.min(mx(feature.left), mx(feature.right)), right: Math.max(mx(feature.left), mx(feature.right)),
    top: Math.min(my(feature.top), my(feature.bottom)), bottom: Math.max(my(feature.top), my(feature.bottom)) });
  const at = (x, y) => ({ x: mx(x), y: my(y) });
  const shapes = {
    'tide-dive': { outside: 725, edge: 756, deep: 212, terrain: [
      { ...water(756, 62, 826, 212), needs: 'tide-dive' }, { ...water(826, 142, 906, 212), needs: 'tide-dive' }] },
    blink: { outside: 778, edge: 811, deep: 157, terrain: [
      rect('grate', 'bars', 811, 62, 826, 157), solid('shelf', 826, 142, 906, 157)] },
    'root-leap': { outside: 665, edge: 700, deep: 222, terrain: [
      { ...rect('void', 'ledge', 700, 62, 826, 222), leapOnly: true },
      { ...rect('void', 'ledge', 826, 142, 906, 222), leapOnly: true }] },
    grapple: { outside: 665, edge: 700, deep: 222, terrain: [
      { ...rect('void', 'ledge', 700, 62, 826, 222), needs: 'gale-glide' },
      { ...rect('void', 'ledge', 826, 142, 906, 222), needs: 'gale-glide' }] }
  };
  const { outside, edge, deep, terrain } = shapes[lock];
  const banks = [at(outside, 100), at(850, 108)];
  return {
    terrain: terrain.map(place), cache: at(882, 86),
    anchors: lock === 'grapple' ? banks : [],
    lock: { lock, label: LOCK_ACTION[lock], banks, area: place({ left: edge, top: 62, right: 906, bottom: deep }) }
  };
}

// Adds pockets to a layout and returns the screen fields that go with them.
export function withPockets(layout, pockets) {
  return {
    layout: { ...layout, terrain: [...layout.terrain, ...pockets.flatMap(entry => entry.pocket.terrain)],
      anchors: [...(layout.anchors ?? []), ...pockets.flatMap(entry => entry.pocket.anchors)] },
    locks: pockets.map(entry => entry.pocket.lock),
    caches: pockets.map(({ pocket, id, echoes, gear }) => ({ id, ...pocket.cache, echoes, gear }))
  };
}

export const extra = (id, corner, lock, echoes, gear) => ({ id, pocket: pocket(corner, lock), echoes, gear });

// Old lands gain a cache each, seen from the start and opened with a movement found here.
export const OLD_CACHES = Object.freeze({
  M7: [extra('cache-m7', 'tr', 'tide-dive', 70, 'weapon')],
  W1: [extra('cache-w1', 'bl', 'tide-dive', 80, 'infusion')],
  M3: [extra('cache-m3', 'tr', 'blink', 80, 'infusion')],
  R5: [extra('cache-r5', 'br', 'blink', 95, 'weapon')]
});

// Doorways behind a lock: a water pocket on the west of Bell Roofs, an iron grate east of the Gallery.
const westDive = {
  terrain: [[55, 120, 230, 190], [150, 190, 230, 350], [55, 350, 230, 420]]
    .map(sides => ({ ...water(...sides), needs: 'tide-dive' })),
  lock: { lock: 'tide-dive', label: LOCK_ACTION['tide-dive'], banks: [{ x: 258, y: 270 }, { x: 122, y: 270 }] }
};
const eastGrate = {
  terrain: [rect('grate', 'bars', 780, 190, 795, 350), solid('shelf', 780, 175, 906, 190), solid('shelf', 780, 350, 906, 365)],
  lock: { lock: 'blink', label: LOCK_ACTION.blink, banks: [{ x: 748, y: 270 }, { x: 828, y: 270 }] }
};
const behind = (door, layout) => ({ layout: { ...layout, terrain: [...layout.terrain, ...door.terrain] }, locks: [door.lock] });

// Stage 7 rosters. Lagoon: mourner, diver, bell hand, barnacle knight. Archive: moth, binder, index wraith, ink scribe.
const m = 'tide-mourner', d = 'marsh-diver', B = 'bell-hand', N = 'barnacle-knight';
const p = 'page-moth', k = 'binder', I = 'index-wraith', X = 'ink-scribe';

const layouts = {
  L1: room('reed-gate', [wall('sunk-roof', 190, 96, 330, 150), post('statue-head', 650, 232, 28),
    shoal(250, 385, 60), shoal(700, 152, 70), reeds(690, 372, 60), wall('boat', 730, 405, 815, 436)]),
  L2: room('ring-of-reeds', [shoal(473, 265, 164), pool(473, 265, 111), shoal(680, 354, 84), post('idol', 653, 138, 26)],
    [[680, 354, 'water'], [682, 235], [752, 148], [761, 380]]),
  L3: room('ferry-landing', [water(55, 62, 190, 478), wall('boat', 195, 300, 240, 372),
    wall('stilt-house', 590, 92, 730, 160), wall('sunk-roof', 620, 372, 760, 420), shoal(290, 180, 55),
    lamp(330, 345)], [], { entry: { x: 330, y: 270 } }),
  L4: room('statue-shallows', [shoal(470, 262, 130), post('statue-head', 360, 160, 26), post('statue-head', 590, 190, 30),
    post('statue-head', 390, 390, 24)], [[620, 310, 'water'], [545, 112], [770, 330], [705, 420, 'water']]),
  L5: room('double-ferry', [water(560, 62, 640, 161), water(560, 240, 640, 344), water(560, 425, 640, 478),
    plank(559, 160, 641, 241), plank(559, 343, 641, 425), shoal(742, 278, 80), circle('breakable', 'barrel', 800, 185, 15)],
  [[720, 290, 'water'], [700, 390], [790, 300], [705, 140]], { entry: { x: 131, y: 270 } }),
  L6: room('bell-roofs', [wall('sunk-roof', 290, 92, 400, 150), wall('sunk-roof', 540, 330, 660, 380),
    wall('stilt-house', 590, 118, 700, 176), shoal(420, 405, 50)], [[600, 250], [430, 340], [722, 242], [545, 120]],
  { entry: { x: 480, y: 270 } }),
  L7: room('idol-inlet', [water(300, 62, 420, 219), pool(771, 410, 76), shoal(600, 190, 88), post('idol', 430, 339, 39),
    circle('breakable', 'barrel', 678, 308, 15), rect('breakable', 'crate', 725, 232, 755, 260)],
  [[600, 172, 'water'], [610, 346], [773, 198], [543, 253]]),
  L8: room('shoal-stitches', [pool(352, 350, 95), pool(556, 143, 73), shoal(697, 279, 108), post('idol', 563, 388, 28),
    wall('stilt-house', 190, 96, 300, 162)], [[697, 279, 'water'], [643, 216], [640, 410], [540, 288]]),
  L9: room('drowned-dial', [water(210, 62, 420, 118), water(540, 62, 670, 118), water(325, 424, 783, 478),
    shoal(690, 140, 59), shoal(285, 392, 54)], [[624, 260]]),
  L10: room('undertow-grotto', [shoal(470, 270, 140), pool(330, 150, 62), pool(560, 400, 55),
    post('statue-head', 330, 385, 30), wall('sunk-roof', 610, 100, 720, 150)]),
  D1: room('reading-stair', [wall('shelf', 150, 62, 330, 112), wall('shelf', 420, 62, 600, 112),
    wall('shelf', 150, 428, 330, 478), wall('reading-desk', 440, 330, 520, 370), lamp(245, 185), lamp(620, 395)]),
  D2: room('card-hall', [wall('card-cabinet', 200, 120, 310, 160), wall('card-cabinet', 250, 372, 350, 412),
    wall('card-cabinet', 600, 355, 700, 395), shoal(530, 210, 58), lamp(390, 130), lamp(760, 400)],
  [[625, 270], [745, 310], [520, 390], [800, 420], [560, 135]]),
  D3: room('flooded-stacks', [shoal(480, 290, 150), pool(330, 165, 55), pool(655, 385, 55),
    wall('shelf', 180, 362, 300, 402), wall('shelf', 620, 130, 760, 170), lamp(390, 105)],
  [[630, 260], [760, 255], [545, 420], [720, 100], [800, 420]]),
  D4: room('index-gallery', [wall('shelf', 220, 130, 420, 165), wall('shelf', 220, 380, 420, 415),
    wall('card-cabinet', 560, 150, 680, 185), wall('card-cabinet', 560, 360, 680, 395), lamp(440, 215), lamp(720, 205)],
  [[600, 270], [715, 120], [710, 420], [505, 310], [515, 110]]),
  D5: room('quiet-desk', [wall('shelf', 160, 90, 330, 130), wall('shelf', 620, 410, 800, 450),
    wall('reading-desk', 640, 195, 710, 232), lamp(725, 260), lamp(265, 395)]),
  D6: room('sealed-wing', [wall('shelf', 260, 120, 420, 160), wall('shelf', 260, 380, 420, 420),
    wall('shelf', 540, 120, 700, 160), wall('shelf', 540, 380, 700, 420), wall('card-cabinet', 790, 230, 840, 310),
    lamp(480, 130), lamp(480, 410)]),
  D7: room('catalog-rotunda', [wall('card-cabinet', 170, 108, 265, 150), wall('card-cabinet', 700, 108, 795, 150),
    wall('card-cabinet', 170, 390, 265, 432), wall('card-cabinet', 700, 390, 795, 432), lamp(330, 100), lamp(330, 440)],
  [[600, 270]]),
  D8: room('return-chute', [wall('shelf', 390, 130, 560, 165), wall('shelf', 390, 380, 560, 415), pool(705, 390, 50),
    lamp(160, 280)], [[640, 270], [520, 250], [625, 140], [760, 200], [470, 325]])
};

const to = (screen, more = {}) => ({ to: screen, ...more });
const cairn = (x, y) => ({ waycairn: { x, y } });
const grappleExtra = (screen, id, echoes, gear) => withPockets(layouts[screen], [extra(id, 'tr', 'grapple', echoes, gear)]);

const rows = [
  ['L1', 'Reed Gate', 4, 2, 'quiet', { north: 'M7', south: 'L2', west: 'L3' }, [],
    { ...cairn(395, 250), story: [{ id: 'drowned-plaque', x: 590, y: 330 }] }],
  ['L2', 'Plank Market', 4, 3, 'combat', { north: 'L1', east: 'L4', south: 'L5', west: 'L6' }, [[d, N, B], [m, B, N], [m, d, B]]],
  ['L3', 'Ferry Landing', 3, 2, 'npc', { east: 'L1', south: 'L6' }, []],
  ['L4', 'Statue Shallows', 5, 3, 'combat', { west: 'L2', south: 'L7' }, [[m, d, B], [N, N, B], [d, m, N]],
    grappleExtra('L4', 'cache-l4', 90, 'weapon')],
  ['L5', 'Double Ferry', 4, 4, 'ambush', { north: 'L2', east: 'L7', west: 'L8' }, [[d, d, B], [m, N, B, d], [B, m, d]]],
  ['L6', 'Bell Roofs', 3, 3, 'combat', { north: 'L3', east: 'L2', west: to('L10', { lock: 'tide-dive' }), down: 'D1' },
    [[m, B, d], [N, d, B], [d, B, m]], behind(westDive, layouts.L6)],
  ['L7', 'Idol Inlet', 5, 4, 'combat', { north: 'L4', west: 'L5', south: 'L9' }, [[N, m, B], [d, N, B], [m, m, N]],
    cairn(225, 345)],
  ['L8', 'Stilt Houses', 3, 4, 'combat',
    { east: 'L5', down: to('D8', { lock: 'lift', gate: 'return-chute', point: { x: 230, y: 390 } }) },
    [[d, N, B], [B, m, N], [N, m, d]], grappleExtra('L8', 'cache-l8', 100, 'infusion')],
  ['L9', 'The Drowned Dial', 5, 5, 'boss', { north: 'L7' }, 'drowned-vane'],
  ['L10', 'Undertow Grotto', 2, 3, 'treasure', { east: 'L6' }, [],
    { treasure: { x: 250, y: 270, ability: 'starfall', echoes: 170, rich: true } }],
  ['D1', 'Reading Stair', 3, 3, 'quiet', { up: 'L6', east: 'D2' }, [],
    { ...cairn(320, 270), story: [{ id: 'index-terminal', x: 600, y: 270 }] }],
  ['D2', 'Card Hall', 4, 3, 'combat', { west: 'D1', south: 'D3', east: 'D4' }, [[I, p, p], [k, X, p], [p, p, I, X]],
    { ...grappleExtra('D2', 'cache-d2', 120, 'weapon'), story: [{ id: 'withdrawn-card', x: 615, y: 130 }] }],
  ['D3', 'Flooded Stacks', 4, 4, 'combat', { north: 'D2', east: 'D5', west: 'D8' }, [[k, I, X], [p, p, X], [X, I, k, p]]],
  ['D4', 'Index Gallery', 5, 3, 'ambush', { west: 'D2', south: 'D5', east: to('D6', { lock: 'blink' }) },
    [[p, p, I, X], [k, p, p, I, X], [X, I, p, k]], behind(eastGrate, layouts.D4)],
  ['D5', 'Quiet Desk', 5, 4, 'quiet', { north: 'D4', west: 'D3', south: 'D7' }, [],
    { ...cairn(390, 270), story: [{ id: 'passenger-ledger', x: 620, y: 262 }] }],
  ['D6', 'Sealed Wing', 6, 3, 'treasure', { west: 'D4' }, [],
    { treasure: { x: 700, y: 270, ability: 'glassbound-seam', echoes: 220, rich: true } }],
  ['D7', 'Catalog Rotunda', 5, 5, 'boss', { north: 'D5' }, 'unbound-catalog'],
  ['D8', 'Return Chute', 3, 4, 'combat', { east: 'D3', up: to('L8', { lock: 'lift', gate: 'return-chute',
    opensHere: true, lever: { x: 320, y: 150 }, point: { x: 230, y: 150 } }) }, [[X, I, p], [k, p, p], [I, k, X]]]
];

export const LAGOON_ARCHIVE = rows.map(([id, name, x, y, type, links, encounter, extras = {}]) =>
  ({ id, name, x, y, type, links, encounter, extras, layout: extras.layout ?? layouts[id] }));
