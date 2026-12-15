export const WIDTH = 960;
export const HEIGHT = 540;
export const BOUNDS = Object.freeze({ left: 55, top: 62, right: 906, bottom: 478 });
export const ENTRY = Object.freeze({ x: 131, y: 270 });
export const EXIT = Object.freeze({ x: 874, y: 270, radius: 34 });
export const ROOMS_PER_FLOOR = 3;

const rect = (kind, prop, left, top, right, bottom) => ({ kind, prop, left, top, right, bottom });
const circle = (kind, prop, x, y, radius) => ({ kind, prop, x, y, radius });
const trunk = (x, y, r) => circle('wall', 'trunk', x, y, r);
const grass = (x, y, r) => circle('grass', 'grass', x, y, r);
const pool = (x, y, r) => circle('deep', 'pool', x, y, r);
const shallows = (x, y, r) => circle('shallow', 'shallows', x, y, r);
const mushroom = (x, y) => circle('breakable', 'mushroom', x, y, 18);
const barrel = (x, y) => circle('breakable', 'barrel', x, y, 15);
const crate = (x, y) => rect('breakable', 'crate', x - 15, y - 14, x + 15, y + 14);
const column = (x, y) => circle('wall', 'column', x, y, 22);
const grave = (x, y) => rect('wall', 'grave', x - 11, y - 16, x + 11, y + 16);
const light = (x, y, radius) => circle('hazard', 'beam', x, y, radius);
const strike = (x, y, radius) => circle('hazard', 'lightning', x, y, radius);
const grate = (x, y) => circle('hazard', 'grate', x, y, 35);
const coffin = (x, y) => rect('breakable', 'coffin', x - 12, y - 21, x + 12, y + 21);
const gap = (left, top, right, bottom) => rect('void', 'ledge', left, top, right, bottom);
const bridge = (left, top, right, bottom, prop = 'plank') => rect('ground', prop, left, top, right, bottom);
const water = (left, top, right, bottom) => rect('deep', 'pool', left, top, right, bottom);

function layout(id, terrain, coordinates, entryY = 270, exitY = 270) {
  const names = ['near bank', 'middle approach', 'outer approach', 'rear approach'];
  const spawns = coordinates.map(([x, y, ...tags], i) => ({
    x, y, name: names[i], tags: ['ground', ...tags, ...(x >= 690 ? ['far'] : [])]
  }));
  return { id, terrain, spawns, entry: { ...ENTRY, y: entryY }, exit: { ...EXIT, y: exitY } };
}

export const layouts = {
  'marmalade-meadows': [
    layout('bus-loop', [rect('wall', 'bus', 388, 186, 544, 277), grass(700, 350, 73),
      mushroom(308, 352), mushroom(586, 129), grass(208, 134, 52)],
    [[700, 350, 'grass'], [652, 160], [772, 224], [539, 362]]),
    layout('jam-orchard', [grass(546, 146, 73), grass(688, 360, 62), mushroom(565, 211),
      mushroom(410, 321), rect('wall', 'screen', 303, 176, 355, 218)],
    [[546, 146, 'grass'], [688, 360, 'grass'], [746, 180], [586, 299]], 340, 210),
    layout('fridge-bend', [rect('wall', 'fridge', 475, 245, 525, 365), grass(620, 143, 61),
      mushroom(340, 138), mushroom(382, 420), barrel(689, 294), crate(592, 380)],
    [[620, 143, 'grass'], [642, 377], [743, 208], [799, 372]], 180, 350),
    layout('spore-crossing', [grass(604, 340, 78), grass(312, 181, 62),
      mushroom(385, 245), mushroom(462, 188), mushroom(507, 281), mushroom(396, 380)],
    [[604, 340, 'grass'], [638, 148], [756, 214], [744, 388]]),
    layout('mother-glade', [grass(280, 124, 61), grass(720, 412, 58),
      mushroom(383, 113), mushroom(540, 428)], [[622, 260]])
  ],
  whisperwood: [
    layout('s-root-trail', [trunk(325, 148, 63), trunk(476, 385, 64), trunk(668, 139, 55),
      grass(535, 165, 55), rect('wall', 'log', 674, 339, 782, 372)],
    [[535, 165, 'grass'], [648, 251], [782, 189], [790, 422]], 340, 264),
    layout('split-bole', [trunk(448, 270, 102), trunk(692, 399, 52), grass(683, 141, 59),
      mushroom(302, 363), trunk(196, 147, 35)],
    [[683, 141, 'grass'], [623, 273], [780, 320], [567, 402]], 263, 225),
    layout('fallen-crown', [rect('wall', 'log', 286, 179, 616, 223), trunk(693, 290, 59),
      grass(521, 346, 65), grass(747, 137, 55), mushroom(385, 398)],
    [[521, 346, 'grass'], [638, 407], [747, 137, 'grass'], [794, 273]], 147, 349),
    layout('fern-ladders', [trunk(322, 318, 49), trunk(535, 171, 49), trunk(704, 344, 58),
      grass(437, 277, 63), grass(681, 146, 62)],
    [[437, 277, 'grass'], [681, 146, 'grass'], [630, 394], [791, 236]], 340, 166),
    layout('surveyor-clearing', [trunk(275, 79, 50), trunk(785, 454, 54),
      grass(705, 108, 58), trunk(353, 465, 38)], [[625, 270]])
  ],
  'drowned-lagoon': [
    layout('ring-of-reeds', [shallows(473, 265, 164), pool(473, 265, 111), shallows(680, 354, 84),
      circle('wall', 'idol', 653, 138, 26)],
    [[680, 354, 'water'], [682, 235], [752, 148], [761, 380]], 271, 310),
    layout('double-ferry', [water(421, 61, 503, 161), water(421, 240, 503, 344),
      water(421, 425, 503, 479), bridge(420, 161, 504, 240), bridge(420, 344, 504, 425),
      shallows(615, 278, 83), barrel(743, 193)],
    [[615, 278, 'water'], [684, 374], [760, 291], [671, 146]], 188, 355),
    layout('idol-inlet', [water(300, 62, 520, 219), pool(771, 410, 76), shallows(600, 190, 88),
      circle('wall', 'idol', 430, 339, 39), barrel(678, 308), crate(740, 246)],
    [[608, 172, 'water'], [610, 346], [773, 198], [543, 253]], 319, 225),
    layout('shoal-stitches', [pool(352, 350, 95), pool(556, 143, 73), shallows(697, 279, 108),
      circle('wall', 'idol', 563, 388, 28)],
    [[697, 279, 'water'], [643, 216], [762, 380], [540, 288]], 206, 322),
    layout('drowned-dial', [water(210, 62, 670, 118), water(325, 424, 783, 478),
      shallows(690, 140, 59), shallows(285, 392, 54)], [[624, 260]])
  ],
  stormspire: [
    layout('two-chain-span', [gap(401, 62, 546, 160), gap(401, 242, 546, 337), gap(401, 425, 546, 478),
      bridge(400, 160, 547, 242, 'chain'), bridge(400, 337, 547, 425, 'chain'),
      strike(690, 255, 54), barrel(756, 177)],
    [[704, 139, 'perch'], [677, 351], [768, 252], [590, 223]], 190, 359),
    layout('broken-suspension', [gap(412, 239, 535, 478), gap(448, 62, 497, 149),
      bridge(410, 149, 536, 239, 'chain'), strike(630, 355, 49),
      circle('wall', 'rock', 707, 193, 33)],
    [[591, 146, 'perch'], [635, 329], [788, 355], [790, 192]], 335, 210),
    layout('thunder-key', [gap(292, 62, 605, 184), gap(310, 349, 697, 478),
      bridge(309, 240, 597, 312, 'chain'), strike(523, 276, 39), strike(739, 361, 46)],
    [[695, 187, 'perch'], [646, 276], [777, 361], [762, 258]], 273, 256),
    layout('shattered-eye', [gap(374, 203, 575, 322), gap(617, 62, 689, 190),
      bridge(354, 124, 603, 201, 'chain'), strike(681, 323, 55), strike(543, 382, 34)],
    [[604, 237, 'perch'], [677, 346], [773, 200], [765, 397]], 211, 320),
    layout('bell-tower-crown', [gap(55, 62, 287, 149), gap(715, 392, 906, 478),
      strike(417, 181, 44), strike(715, 333, 42)], [[628, 256, 'perch']])
  ],
  gallowmere: [
    layout('gallows-cross', [rect('wall', 'iron', 257, 62, 326, 193), rect('wall', 'iron', 258, 349, 325, 478),
      circle('wall', 'fountain', 525, 264, 54), grate(666, 263), coffin(688, 156), grave(734, 375)],
    [[642, 175], [638, 352], [764, 242], [796, 400]]),
    layout('lantern-alley', [rect('wall', 'iron', 390, 62, 470, 213), rect('wall', 'iron', 542, 325, 630, 478),
      grate(498, 274), coffin(697, 279), grave(640, 160), crate(758, 365)],
    [[555, 171], [681, 388], [773, 256], [804, 389]], 345, 257),
    layout('coffin-market', [coffin(393, 193), coffin(392, 341), coffin(528, 211), grave(548, 342),
      grate(650, 174), grate(650, 363), rect('wall', 'iron', 739, 235, 761, 313)],
    [[633, 222], [641, 319], [777, 160], [794, 390]], 166, 367),
    layout('sunken-courtyard', [circle('wall', 'fountain', 612, 288, 63), grave(415, 162),
      coffin(457, 350), grate(451, 254), grave(707, 151), grave(732, 397)],
    [[570, 163], [592, 392], [771, 238], [787, 350]], 320, 202),
    layout('catalog-square', [grave(337, 106), grave(693, 429), coffin(773, 118), grate(560, 366)],
    [[622, 259]])
  ],
  'moon-cathedral': [
    layout('split-nave', [column(318, 184), column(318, 358), column(519, 185), column(519, 358),
      column(711, 181), column(711, 357), light(425, 258, 45), light(606, 267, 49)],
    [[600, 159], [611, 382], [758, 258], [810, 409]]),
    layout('choir-screen', [rect('wall', 'arch', 450, 62, 490, 210), rect('wall', 'arch', 450, 330, 490, 478),
      column(662, 270), light(562, 185, 45), light(564, 358, 45)],
    [[625, 153], [634, 384], [760, 258], [795, 394]], 178, 340),
    layout('shattered-transept', [rect('wall', 'arch', 552, 246, 702, 292), column(395, 133), column(395, 414),
      light(634, 170, 44), light(646, 377, 38), coffin(782, 166)],
    [[601, 150], [616, 391], [785, 252], [789, 389]], 357, 185),
    layout('wax-labyrinth', [column(353, 263), column(483, 167), column(483, 371), column(694, 264),
      light(564, 260, 52), light(728, 382, 42), coffin(733, 140)],
    [[634, 161], [634, 351], [784, 236], [813, 385]], 185, 342),
    layout('kiln-apse', [column(330, 103), column(753, 109), column(333, 433), column(756, 431),
      light(486, 151, 40), light(559, 395, 40)], [[624, 262]])
  ]
};

export function roomLayout({ biome, index, random, previous }) {
  const pool = layouts[biome.id] ?? layouts['marmalade-meadows'];
  const choices = pool.slice(0, -1).filter(room => room.id !== previous);
  const chosen = index === 2 ? pool.at(-1) : choices[Math.floor(random() * choices.length)];
  return instantiateLayout(chosen, random);
}

export function instantiateLayout(chosen, random) {
  return { ...chosen, bounds: BOUNDS, terrain: chosen.terrain.map(feature => ({
    ...feature, ...(feature.kind === 'breakable' && { hp: feature.prop === 'mushroom' ? 32 : 44 }),
    ...(feature.kind === 'hazard' && { next: 1.8 + random() * 2 })
  })), artSeed: Math.floor(random() * 4294967296) };
}

export function assignSpawns(layout, definitions) {
  const points = [...layout.spawns];
  const assigned = new Array(definitions.length);
  for (const [index, definition] of definitions.entries()) {
    const tag = definition.spawnTag;
    const match = tag ? points.findIndex(point => point.tags.includes(tag)) : -1;
    if (match !== -1) assigned[index] = points.splice(match, 1)[0];
  }
  return definitions.map((_, index) => assigned[index] ?? points.shift());
}
