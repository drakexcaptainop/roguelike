import { BOUNDS, ENTRY, instantiateLayout, layouts } from './layouts.js';
import { eliteAffixes } from '../encounters/behaviors.js';
import { randomSource } from '../engine/math.js';
import { LAGOON_ARCHIVE, OLD_CACHES, withPockets } from './lagoon-archive.js';
import { GALLOWMERE_CELLARS, GALLOWMERE_OLD_CACHES } from './gallowmere-cellars.js';

export const START = 'T3';
export const OPPOSITE = Object.freeze({ north: 'south', south: 'north', east: 'west', west: 'east', up: 'down', down: 'up' });
export const DIRECTION = Object.freeze({
  north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0], up: [0, 0], down: [0, 0]
});
export const LOCK_LABEL = Object.freeze({ closed: 'Passage closed', bar: 'Barred gate', gap: 'Root Leap', lift: 'Lift locked',
  'tide-dive': 'Needs Tide Dive', blink: 'Needs Blink', grapple: 'Needs Grapple',
  'root-leap': 'Needs Root Leap', 'bell-lift': 'Lift locked' });
export const EDGE_HALF_WIDTH = 39;

const meadow = Object.fromEntries(layouts['marmalade-meadows'].map(layout => [layout.id, layout]));
const wall = (prop, left, top, right, bottom) => ({ kind: 'wall', prop, left, top, right, bottom });
const growth = (kind, prop, x, y, radius) => ({ kind, prop, x, y, radius });
const grass = (x, y, r) => growth('grass', 'grass', x, y, r);
const mushroom = (x, y) => growth('breakable', 'mushroom', x, y, 18);
const layout = (id, terrain, points = []) => ({
  id, terrain, entry: ENTRY, spawns: points.map(([x, y, ...tags]) => ({ x, y, tags: ['ground', ...tags] }))
});
// Stage 7 rosters. Meadows: jack, pest, brute, slinger. Whisperwood: hushling, listener, stalker, choir.
// Rootways: grub, puffer, warden, weaver.
const J = 'hedge-jack', P = 'pinwheel-pest', H = 'honeycap-brute', S = 'marble-slinger';
const U = 'hushling', T = 'thorn-listener', V = 'veil-stalker', C = 'moss-choir';
const B = 'burrow-grub', F = 'spore-puffer', K = 'knot-warden', W = 'rootweaver';
const trunk = (x, y, r, prop = 'trunk') => growth('wall', prop, x, y, r);
const fern = (x, y, r) => growth('grass', 'fern', x, y, r);
const pool = (x, y, r) => growth('deep', 'pool', x, y, r);
const shoal = (x, y, r) => growth('shallow', 'shallows', x, y, r);
const gap = (left, top, right, bottom) => ({ kind: 'void', prop: 'ledge', left, top, right, bottom, leapOnly: true });
const cairn = (x, y) => ({ waycairn: { x, y } });
const cache = (x, y, ability, echoes) => ({ treasure: { x, y, ability, echoes } });

function screen(id, name, x, y, type, layout, links, encounter = [], extras = {}) {
  const [region, danger, layer] = {
    T: ['lanternrest', 0, 'surface'], M: ['marmalade-meadows', 1, 'surface'],
    W: ['whisperwood', 2, 'surface'], R: ['rootways', 2, 'under'],
    L: ['drowned-lagoon', 2, 'surface'], D: ['sunken-archive', 3, 'under'],
    G: ['gallowmere', 3, 'surface'], K: ['bone-cellars', 4, 'under']
  }[id[0]];
  return { id, name, x, y, type, layer, layout, encounter, region, danger,
    exits: Object.fromEntries(Object.entries(links).map(([dir, exit]) =>
      [dir, typeof exit === 'string' ? { to: exit } : exit])), ...extras };
}

const OLD = { ...OLD_CACHES, ...GALLOWMERE_OLD_CACHES };

export const WORLD = Object.freeze(Object.fromEntries([
  screen('T1', 'Lantern Square', 0, 0, 'npc', layout('lantern-square', [
    wall('cottage', 153, 102, 335, 194), wall('cottage', 635, 103, 805, 185),
    wall('cottage', 669, 351, 826, 444), wall('planter', 211, 352, 318, 383)
  ]), { north: 'T2', west: 'T3', east: 'M1' }, [], { waycairn: { x: 475, y: 330 } }),
  screen('T2', 'Kettle Forge', 0, -1, 'npc', layout('kettle-forge', [
    wall('forge', 362, 117, 587, 244), wall('planter', 161, 246, 245, 276),
    wall('cottage', 704, 147, 845, 244)
  ]), { south: 'T1' }, [], { story: [{ id: 'fennick', x: 614, y: 279 }] }),
  screen('T3', 'Old Cairn', -1, 0, 'quiet', layout('old-cairn', [
    growth('wall', 'standing-stone', 401, 146, 25), growth('wall', 'standing-stone', 533, 149, 20),
    growth('wall', 'standing-stone', 308, 294, 19), grass(650, 362, 54)
  ]), { east: 'T1' }, [], { waycairn: { x: 475, y: 260 }, story: [{ id: 'choir-rubbing', x: 403, y: 197 }] }),
  screen('M1', 'Gate Field', 1, 0, 'combat', layout('gate-field', [
    grass(677, 330, 59), mushroom(599, 164), mushroom(380, 368), wall('fence', 222, 137, 408, 153)
  ], [[675, 317, 'grass'], [720, 181]]), { west: 'T1', east: 'M2' }, [[P], [S]],
  { waycairn: { x: 230, y: 260 } }),
  screen('M2', 'Mushroom Stair', 2, 0, 'combat', meadow['spore-crossing'],
    { west: 'M1', north: 'M3', east: 'M4', south: 'M10' }, [[H, S, J], [J, P, S], [P, J, S]]),
  screen('M3', 'Bus Graveyard', 2, -1, 'combat', meadow['bus-loop'],
    { south: 'M2', north: { to: 'W10', lock: 'bar', label: 'Barred from the far side', gate: 'bus-graveyard' } },
    [[S, S, J], [H, J, P], [P, S, H]]),
  screen('M4', 'Flower Ring', 3, 0, 'ambush', layout('flower-ring', [
    grass(330, 173, 52), grass(677, 363, 57), mushroom(306, 358), mushroom(700, 140),
    growth('wall', 'standing-stone', 479, 265, 38)
  ], [[330, 173, 'grass'], [674, 369, 'grass'], [730, 206], [390, 396]]),
    { west: 'M2', south: 'M5', east: 'M6' }, [[J, J, H], [P, S, J], [S, P, H]]),
  screen('M5', 'Sleeping Screen', 3, 1, 'quiet', layout('sleeping-screen', [
    wall('screen', 377, 217, 580, 289), grass(630, 354, 77), mushroom(342, 159), mushroom(662, 174)
  ]), { north: 'M4', west: 'M10', east: 'M7' }, [], { story: [{ id: 'sleeping-glass', x: 550, y: 314 }] }),
  screen('M6', 'Long Furrow', 4, 0, 'combat', layout('long-furrow', [
    grass(274, 174, 65), grass(667, 384, 63), wall('fence', 242, 349, 384, 364),
    wall('fence', 579, 165, 789, 181), mushroom(535, 310)
  ], [[274, 172, 'grass'], [669, 384, 'grass'], [709, 216], [373, 254]]),
    { west: 'M4', south: 'M7', east: 'M8', north: 'W1' }, [[S, H, J], [J, P, J], [H, S, P]]),
  screen('M7', 'Picnic Hollow', 4, 1, 'treasure', layout('picnic-hollow', [
    wall('picnic', 574, 224, 658, 270), grass(286, 148, 60), grass(752, 364, 52), mushroom(354, 336)
  ]), { north: 'M6', west: 'M5', south: 'L1' }, [],
    { treasure: { x: 543, y: 294, ability: 'suture-shot', echoes: 45 } }),
  screen('M8', 'Gumroot Nursery', 5, 0, 'combat', meadow['jam-orchard'],
    { west: 'M6', east: 'M9' }, [[H, H, J], [S, H, J], [J, P, H]], { waycairn: { x: 210, y: 267 } }),
  screen('M9', "Mother’s Bowl", 6, 0, 'boss', meadow['mother-glade'],
    { west: 'M8' }, 'mother-gumroot'),
  screen('M10', 'Broken Fence', 2, 1, 'combat', layout('broken-fence', [
    wall('fence', 141, 390, 322, 405), wall('fence', 702, 390, 804, 405),
    gap(420, 385, 641, 425),
    // These two enclose the cache, so nothing may pass through them.
    { ...wall('fence', 404, 385, 420, 478), solid: true }, { ...wall('fence', 641, 385, 657, 478), solid: true },
    grass(736, 156, 51), mushroom(372, 191)
  ], [[736, 162, 'grass'], [649, 295], [267, 247]]), { north: 'M2', east: 'M5' }, [[J, S], [S, H, J], [P, S, J]],
    { ...cache(531, 453, 'ashen-wheel', 85), secret: {
      lock: 'gap', x: 531, y: 387, label: 'Broken crossing',
      banks: [{ x: 531, y: 356 }, { x: 531, y: 448 }]
    } }),
  screen('W1', 'Treeline', 4, -1, 'quiet', layout('treeline', [
    trunk(239, 149, 61), trunk(735, 370, 61), trunk(698, 121, 46),
    fern(340, 365, 67), fern(612, 206, 58)
  ]), { south: 'M6', north: 'W2' }, [], { ...cairn(481, 269), story: [{ id: 'name-strips', x: 625, y: 155 }] }),
  screen('W2', 'Listening Path', 4, -2, 'combat', layout('listening-path', [
    trunk(237, 345, 60), trunk(473, 238, 45), trunk(717, 154, 49),
    fern(285, 191, 57), fern(667, 350, 65)
  ], [[287, 192, 'grass'], [665, 353, 'grass'], [746, 385, 'far'], [551, 161]]),
  { south: 'W1', west: 'W3', east: 'W4', north: 'W6' }, [[V, U, T], [C, C, V], [T, U, V]]),
  screen('W3', 'Fern Hollow', 3, -2, 'ambush', layout('fern-hollow', [
    gap(95, 62, 130, 478), trunk(309, 120, 43), trunk(582, 380, 61),
    fern(322, 265, 72), fern(648, 165, 69)
  ], [[319, 265, 'grass'], [649, 163, 'grass'], [746, 360, 'far'], [430, 384]]),
  { east: 'W2', north: 'W5', west: { to: 'W10', lock: 'gap', leapPoint: { x: 155, y: 270 }, arrivalPoint: { x: 155, y: 270 } } },
  [[V, V, U], [C, C, T, U], [U, V, T, C]]),
  screen('W4', 'Fallen Giant', 5, -2, 'combat', layout('fallen-giant', [
    wall('log', 297, 178, 597, 225), trunk(696, 333, 44), fern(323, 351, 63), fern(700, 153, 51)
  ], [[320, 351, 'grass'], [702, 149, 'grass'], [783, 253, 'far'], [500, 338]]),
  { west: 'W2', north: 'W7', east: 'W9', down: { to: 'R8', lock: 'lift', gate: 'old-lift', point: { x: 791, y: 399 } } },
  [[V, C, C], [T, U, V], [U, U, T]]),
  screen('W5', 'Witch’s Ring', 3, -3, 'combat', layout('witch-ring', [
    trunk(220, 128, 47), trunk(753, 410, 39), fern(343, 358, 62),
    ...[[403, 195], [532, 166], [618, 220], [608, 309], [451, 312]].map(([x, y]) => growth('wall', 'standing-stone', x, y, 12))
  ], [[341, 361, 'grass'], [511, 243], [755, 165, 'far'], [760, 332, 'far']]),
  { south: 'W3', east: 'W6' }, [[C, C, C], [T, V, C], [U, C, V]]),
  screen('W6', 'Lantern Glade', 4, -3, 'npc', layout('lantern-glade', [
    trunk(225, 147, 58), trunk(716, 359, 58), fern(316, 381, 59), fern(630, 157, 50),
    growth('wall', 'standing-stone', 557, 223, 17)
  ]), { west: 'W5', south: 'W2', east: 'W7', north: 'W8' }, [], cairn(477, 276)),
  screen('W7', 'Shield Walk', 5, -3, 'combat', layout('shield-walk', [
    trunk(250, 116, 47), trunk(687, 350, 57), wall('log', 302, 323, 406, 351), fern(627, 163, 58)
  ], [[626, 161, 'grass'], [506, 249], [759, 262, 'far'], [756, 415]]),
  { west: 'W6', south: 'W4' }, [[T, T, V], [U, V, C, C], [T, U, C]]),
  screen('W8', 'Hollow Trunk', 4, -4, 'combat', layout('hollow-trunk', [
    trunk(491, 198, 82, 'hollow-trunk'), trunk(745, 131, 49), fern(262, 349, 62),
    wall('log', 627, 326, 716, 352)
  ], [[261, 349, 'grass'], [616, 263], [781, 247, 'far'], [390, 314]]),
  { south: 'W6', down: { to: 'R1', point: { x: 530, y: 328 } } }, [[V, T, U], [C, C, U], [V, V, C]]),
  screen('W9', 'Thorn Gate', 6, -2, 'combat', layout('thorn-gate', [
    trunk(287, 153, 52), trunk(633, 351, 55), wall('fence', 795, 143, 890, 172),
    wall('fence', 794, 363, 885, 392), fern(423, 340, 62)
  ], [[423, 337, 'grass'], [631, 177], [744, 245, 'far'], [735, 383]]),
  { west: 'W4', east: 'G1' }, [[V, T, C], [U, U, C, T], [T, V, C, C]]),
  screen('W10', 'Owl’s Height', 2, -2, 'treasure', layout('owls-height', [
    gap(835, 62, 867, 478), trunk(225, 133, 63), trunk(722, 372, 57), fern(269, 358, 61),
    growth('wall', 'standing-stone', 525, 155, 22)
  ]), { east: { to: 'W3', lock: 'gap', leapPoint: { x: 809, y: 270 }, arrivalPoint: { x: 809, y: 270 } },
    south: { to: 'M3', lock: 'bar', gate: 'bus-graveyard', opensHere: true, lever: { x: 515, y: 414 } } }, [],
    cache(479, 254, 'hush-bolt', 70)),

  screen('R1', 'Root Stair', 4, -4, 'quiet', layout('root-stair', [
    wall('root', 232, 137, 467, 186), wall('root', 642, 339, 815, 381), shoal(639, 207, 51)
  ]), { up: { to: 'W8', point: { x: 497, y: 122 } }, south: 'R2' }, [], { ...cairn(480, 300), story: [{ id: 'survey-plate', x: 341, y: 229 }] }),
  screen('R2', 'Dripping Way', 4, -3, 'combat', layout('dripping-way', [
    wall('root', 270, 141, 418, 184), wall('root', 521, 340, 708, 384),
    pool(637, 157, 43), fern(303, 354, 61), shoal(476, 256, 54)
  ], [[305, 350, 'grass'], [480, 256, 'water'], [747, 171, 'far'], [749, 322]]),
  { north: 'R1', west: 'R3', east: 'R4', south: 'R6' }, [[B, K], [F, W], [B, B, F]]),
  screen('R3', 'Glow Cistern', 3, -3, 'combat', layout('glow-cistern', [
    pool(446, 221, 88), shoal(592, 312, 63), shoal(307, 323, 56),
    wall('root', 193, 137, 308, 177), fern(728, 373, 55)
  ], [[588, 307, 'water'], [303, 322, 'water'], [731, 374, 'grass'], [763, 167, 'far']]),
  { east: 'R2', south: 'R5' }, [[F, B, W], [K, F], [W, B, F]]),
  screen('R4', 'Beetle Tunnels', 5, -3, 'ambush', layout('beetle-tunnels', [
    wall('root', 309, 143, 496, 185), wall('root', 635, 321, 807, 362),
    fern(342, 361, 55), shoal(590, 207, 58), mushroom(512, 319)
  ], [[343, 362, 'grass'], [588, 209, 'water'], [765, 177, 'far'], [792, 409, 'far']]),
  { west: 'R2', south: 'R8' }, [[B, B, K], [F, W, B], [K, F, W, B]]),
  screen('R5', 'Bellows Cache', 3, -2, 'treasure', layout('bellows-cache', [
    wall('root', 202, 334, 348, 375), wall('root', 621, 145, 795, 182),
    wall('planter', 548, 271, 593, 302), shoal(255, 184, 57)
  ]), { north: 'R3', east: 'R6' }, [], cache(505, 256, 'bellbreak', 80)),
  screen('R6', 'Choked Gallery', 4, -2, 'combat', layout('choked-gallery', [
    wall('root', 277, 185, 423, 221), wall('root', 603, 311, 785, 349),
    shoal(666, 177, 57), fern(318, 349, 55)
  ], [[318, 351, 'grass'], [669, 174, 'water'], [748, 234, 'far'], [560, 290]]),
  { west: 'R5', north: 'R2', south: 'R7' }, [[B, F, K], [W, K], [F, F, B]], cairn(492, 268)),
  screen('R7', 'Surveyor’s Heart', 4, -1, 'boss', layout('surveyors-heart', [
    wall('root', 217, 129, 365, 171), wall('root', 620, 358, 794, 397), pool(231, 374, 55), pool(757, 155, 54),
    fern(367, 212, 43), fern(588, 345, 40)
  ], [[582, 243]]), { north: 'R6' }, 'root-surveyor'),
  screen('R8', 'Old Lift', 5, -2, 'combat', layout('old-lift', [
    wall('root', 272, 159, 407, 193), shoal(651, 158, 53), fern(343, 365, 57),
    wall('screen', 691, 344, 757, 384)
  ], [[342, 363, 'grass'], [652, 157, 'water'], [771, 208, 'far'], [514, 349]]),
  { north: 'R4', up: { to: 'W4', lock: 'lift', gate: 'old-lift', opensHere: true,
    lever: { x: 644, y: 311 }, point: { x: 631, y: 385 } } }, [[K, W], [B, B, F, W], [F, K, B]]),
  ...[...LAGOON_ARCHIVE, ...GALLOWMERE_CELLARS].map(({ id, name, x, y, type, layout, links, encounter, extras }) =>
    screen(id, name, x, y, type, layout, links, encounter, extras))
].map(node => [node.id, OLD[node.id] ? { ...node, ...withPockets(node.layout, OLD[node.id]) } : node])));

export function screenSeed(seed, id, cycle = 0) {
  let hash = seed ^ Math.imul(cycle, 0x9e3779b9);
  for (const letter of id) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x7feb352d);
  return (hash ^ (hash >>> 15)) >>> 0;
}

export function screenLayout(node, seed) {
  return instantiateLayout(node.layout, randomSource(screenSeed(seed, node.id)));
}

export function screenEncounter(node, seed, cycle, catalog) {
  if (node.type === 'boss') return [catalog.bosses.get(node.encounter)];
  if (!node.encounter.length) return [];
  const groups = node.encounter;
  // Cycle through each screen's authored groups in a seed-specific order.
  const offset = screenSeed(seed, node.id, 0) % groups.length;
  const stride = groups.length === 3 && screenSeed(seed, node.id, 19) % 2 ? 2 : 1;
  const lineup = groups[(offset + (cycle % groups.length) * stride) % groups.length];
  const random = randomSource(screenSeed(seed, node.id, cycle));
  const elite = node.danger >= 2 && random() < (node.danger === 2 ? .27 : .32) ? Math.floor(random() * lineup.length) : -1;
  const affix = elite >= 0 ? eliteAffixes[Math.floor(random() * eliteAffixes.length)] : undefined;
  return lineup.map((id, index) => {
    const definition = catalog.enemies.get(id);
    return index === elite ? { ...definition, hp: Math.round(definition.hp * 1.24),
      damage: definition.damage * 1.12, affixes: [affix], loot: 'elite' } : definition;
  });
}

export function doorway(node, dir, inset = 0) {
  const point = node.exits[dir]?.point;
  if (point) return point;
  const { left, top, right, bottom } = BOUNDS;
  const x = (left + right) / 2, y = (top + bottom) / 2;
  return {
    west: { x: left + inset, y }, east: { x: right - inset, y },
    north: { x, y: top + inset }, south: { x, y: bottom - inset },
    up: { x: 760, y: 160 }, down: { x: 760, y: 390 }
  }[dir];
}

export function exitAvailable(world, node, dir, gates, abilities) {
  const exit = node.exits[dir];
  if (!exit || exit.closed || !Object.hasOwn(world, exit.to)) return false;
  if (exit.lock === 'gap') return abilities.has('root-leap') || abilities.has('gale-glide');
  if (exit.lock === 'tide-dive' || exit.lock === 'blink') return abilities.has(exit.lock);
  if (exit.lock === 'grapple') return abilities.has('grapple') || abilities.has('gale-glide');
  if (exit.lock) return Boolean(exit.gate && gates.has(exit.gate));
  return true;
}
