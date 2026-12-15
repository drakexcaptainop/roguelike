// Stage 6b: Gallowmere (G) and the Bone Cellars (K): layouts, pockets behind movement locks and the screen
// list. world.js turns the rows into screens. Grid north is y-1; every linked pair is adjacent.
import { ENTRY } from './layouts.js';
import { LOCK_ACTION, extra, withPockets } from './lagoon-archive.js';

const rect = (kind, prop, left, top, right, bottom) => ({ kind, prop, left, top, right, bottom });
const circle = (kind, prop, x, y, radius) => ({ kind, prop, x, y, radius });
const wall = (prop, left, top, right, bottom) => rect('wall', prop, left, top, right, bottom);
const solid = (prop, left, top, right, bottom) => ({ ...wall(prop, left, top, right, bottom), solid: true });
const post = (prop, x, y, radius) => circle('wall', prop, x, y, radius);
const fence = (left, top, right, bottom) => wall('iron-fence', left, top, right, bottom);
const lamp = (x, y) => post('gas-lamp', x, y, 9);
const stone = (x, y) => wall('gravestone', x - 12, y - 18, x + 12, y + 18);
const casket = (x, y) => wall('coffin', x - 14, y - 26, x + 14, y + 26);
const crypt = (left, top, right, bottom) => wall('crypt-door', left, top, right, bottom);
const puddle = (x, y, r) => circle('shallow', 'shallows', x, y, r);
const arch = (left, top, right, bottom) => wall('bone-arch', left, top, right, bottom);
const shelf = (left, top, right, bottom) => wall('ossuary-shelf', left, top, right, bottom);
const mouth = (left, top, right, bottom) => wall('kiln-mouth', left, top, right, bottom);
const heap = (x, y, r) => post('ash-heap', x, y, r);
const vent = (x, y) => circle('hazard', 'vent', x, y, 38);
const room = (id, terrain, points = [], extras = {}) => ({
  id, terrain, entry: ENTRY, ...extras,
  spawns: points.map(([x, y, ...tags]) => ({ x, y, tags: ['ground', ...tags, ...(x >= 690 ? ['far'] : [])] }))
});

// A broken bell-tower span in Raven Rooftops: Grapple posts stand on both banks.
const spanBanks = [{ x: 750, y: 270 }, { x: 880, y: 270 }];
const brokenSpan = {
  terrain: [{ ...rect('void', 'ledge', 784, 62, 836, 478), needs: 'gale-glide' }],
  anchors: spanBanks,
  lock: { lock: 'grapple', label: LOCK_ACTION.grapple, banks: spanBanks }
};
// An iron grate east of the Skull Gallery.
const skullGrate = {
  terrain: [rect('grate', 'bars', 780, 190, 795, 350), solid('ossuary-shelf', 780, 175, 906, 190),
    solid('ossuary-shelf', 780, 350, 906, 365)],
  lock: { lock: 'blink', label: LOCK_ACTION.blink, banks: [{ x: 748, y: 270 }, { x: 828, y: 270 }] }
};

// Stage 7 rosters. Gallowmere: hound, lamplighter, weeper, hearse bearer. Cellars: crawler, thrall, sentinel, furnace.
const h = 'grave-hound', l = 'lamplighter', e = 'weeper', b = 'hearse-bearer';
const c = 'ash-crawler', t = 'kiln-thrall', s = 'cinder-sentinel', f = 'bone-furnace';

const layouts = {
  G1: room('mourners-gate', [fence(180, 118, 360, 132), fence(600, 118, 780, 132), lamp(250, 385), lamp(715, 385),
    stone(330, 345), stone(372, 360), puddle(630, 335, 62), casket(765, 215)]),
  G2: room('lamplit-avenue', [lamp(250, 150), lamp(250, 390), lamp(690, 150), fence(330, 215, 450, 229),
    fence(560, 320, 700, 334), stone(560, 150), puddle(430, 395, 48)],
  [[620, 215], [650, 405], [560, 270], [770, 330], [380, 305]]),
  G3: room('chapel-square', [crypt(520, 92, 740, 150), lamp(250, 150), lamp(700, 380), fence(180, 330, 330, 344),
    stone(330, 380), stone(372, 392), puddle(300, 235, 52)]),
  G4: room('coffin-row', [casket(300, 170), casket(380, 170), casket(300, 370), casket(380, 370), lamp(250, 270),
    stone(560, 400), puddle(570, 190, 50)],
  [[560, 300], [620, 160], [690, 380], [760, 300], [540, 110]]),
  G5: room('tolling-crossroads', [crypt(150, 110, 330, 190), crypt(630, 110, 810, 190), crypt(150, 350, 330, 430),
    crypt(630, 350, 810, 430), post('bell', 480, 270, 24), lamp(400, 215), lamp(560, 325)],
  [[400, 330], [570, 215], [640, 270], [330, 270], [480, 160]], { entry: { x: 320, y: 270 } }),
  G6: room('raven-rooftops', [crypt(190, 100, 340, 170), crypt(520, 350, 700, 410), crypt(560, 100, 700, 150),
    lamp(420, 300), lamp(260, 380), puddle(330, 250, 46)],
  [[620, 215], [470, 360], [330, 215], [710, 300], [650, 450]]),
  G7: room('iron-fence-maze', [fence(210, 110, 224, 350), fence(224, 336, 360, 350), fence(320, 190, 334, 336),
    fence(334, 190, 470, 204), fence(430, 270, 444, 420), fence(444, 270, 600, 284), fence(560, 120, 574, 270),
    fence(640, 200, 654, 420), lamp(160, 420)],
  [[530, 215], [370, 380], [690, 300], [580, 420], [270, 240]]),
  G8: room('hearse-yard', [wall('coffin', 400, 322, 560, 348), lamp(320, 150), lamp(640, 150), fence(180, 380, 330, 394),
    fence(600, 250, 740, 264), stone(210, 160), puddle(560, 175, 46)],
  [[560, 245], [650, 340], [330, 305], [770, 255], [460, 400]], { entry: { x: 400, y: 245 } }),
  G9: room('belfry-stair', [post('bell', 470, 150, 28), crypt(300, 330, 500, 380), lamp(300, 150), lamp(640, 400),
    stone(700, 150)]),
  G10: room('fog-market', [crypt(210, 110, 300, 160), crypt(430, 360, 530, 410), fence(580, 110, 720, 124),
    fence(560, 400, 700, 414), lamp(380, 270), stone(300, 380), stone(650, 270), casket(480, 140)],
  [[600, 210], [690, 340], [540, 300], [380, 180], [740, 200]]),
  G11: room('bell-court', [post('bell', 220, 120, 24), post('bell', 220, 420, 24), post('bell', 700, 120, 24),
    post('bell', 700, 420, 24), lamp(160, 150), lamp(800, 270)], [[600, 262]], { entry: { x: 150, y: 270 } }),
  G12: room('quiet-mausoleum', [crypt(260, 100, 440, 170), crypt(260, 370, 440, 440), crypt(540, 100, 720, 160),
    stone(560, 370), stone(600, 395), lamp(500, 270), puddle(800, 400, 40)]),
  K1: room('cellar-stair', [shelf(150, 62, 330, 112), arch(430, 62, 560, 100), shelf(150, 430, 330, 478),
    heap(620, 395, 34), mouth(700, 250, 790, 330)]),
  K2: room('ossuary-hall', [shelf(210, 100, 340, 140), shelf(210, 400, 340, 440), arch(520, 110, 640, 150),
    arch(520, 390, 640, 430), heap(430, 270, 30), vent(700, 270)],
  [[600, 215], [600, 325], [780, 150], [770, 400], [450, 175]]),
  K3: room('ash-drifts', [heap(280, 150, 40), heap(660, 410, 46), heap(610, 130, 32), heap(430, 395, 38),
    vent(560, 270), vent(740, 150)],
  [[640, 250], [480, 300], [750, 330], [350, 270], [690, 190]]),
  K4: room('skull-gallery', [shelf(215, 130, 400, 165), shelf(215, 375, 400, 410), arch(470, 220, 560, 250),
    arch(470, 290, 560, 320), vent(680, 270), mouth(600, 390, 690, 440)],
  [[530, 150], [530, 400], [650, 190], [650, 350], [440, 270], [740, 270]]),
  K5: room('cold-hearth', [mouth(700, 150, 830, 260), shelf(160, 120, 330, 160), shelf(160, 380, 330, 420),
    arch(540, 395, 660, 430), heap(630, 140, 28)]),
  K6: room('bone-vault', [shelf(260, 120, 420, 160), shelf(260, 380, 420, 420), shelf(540, 120, 700, 160),
    shelf(540, 380, 700, 420), arch(790, 220, 840, 320), heap(500, 270, 22)]),
  K7: room('last-kiln-hall', [arch(170, 110, 260, 150), arch(700, 110, 790, 150), arch(170, 390, 260, 430),
    arch(700, 390, 790, 430), mouth(840, 205, 900, 335)], [[600, 262]], { entry: { x: 480, y: 120 } }),
  K8: room('cinder-chute', [shelf(390, 130, 560, 165), shelf(390, 380, 560, 415), heap(705, 390, 40),
    arch(160, 330, 260, 380), vent(660, 200)],
  [[640, 270], [520, 250], [740, 140], [760, 330], [470, 325]])
};

const to = (screen, more = {}) => ({ to: screen, ...more });
const cairn = (x, y) => ({ waycairn: { x, y } });
const story = (id, x, y) => ({ story: [{ id, x, y }] });
const behind = (door, layout, more = {}) => ({
  layout: { ...layout, terrain: [...layout.terrain, ...door.terrain], anchors: [...(layout.anchors ?? []), ...(door.anchors ?? [])] },
  locks: [door.lock], ...more
});
// The Skull Gallery has both a grate and a Grapple cache.
const skullGallery = () => {
  const gate = behind(skullGrate, layouts.K4);
  const more = withPockets(gate.layout, [extra('cache-k4', 'tl', 'grapple', 130, 'weapon')]);
  return { layout: more.layout, locks: [...gate.locks, ...more.locks], caches: more.caches };
};

// Old lands gain one more reason to return: a Grapple cache in M5, a Root Leap cache in W7, a flooded one in G4.
export const GALLOWMERE_OLD_CACHES = Object.freeze({
  M5: [extra('cache-m5', 'tr', 'grapple', 90, 'infusion')],
  W7: [extra('cache-w7', 'tr', 'root-leap', 100, 'weapon')]
});

const rows = [
  ['G1', 'Mourners’ Gate', 7, -2, 'quiet', { west: 'W9', east: 'G2', south: 'G4' }, [],
    { ...cairn(475, 250), story: [{ id: 'mourners-register', x: 560, y: 215 }] }],
  ['G2', 'Lamplit Avenue', 8, -2, 'combat', { west: 'G1', east: 'G3', south: 'G5' }, [[h, h, e], [l, e, h], [e, e, l, h]]],
  ['G3', 'Chapel Square', 9, -2, 'npc', { west: 'G2', south: 'G6' }, [],
    { story: [{ id: 'candle-window', x: 630, y: 192 }] }],
  ['G4', 'Coffin Row', 7, -1, 'combat', { north: 'G1', east: 'G5', south: 'G7' }, [[b, h, e], [l, l, e, h], [h, e, b]],
    withPockets(layouts.G4, [extra('cache-g4', 'tr', 'tide-dive', 110, 'infusion')])],
  ['G5', 'Tolling Crossroads', 8, -1, 'ambush', { north: 'G2', west: 'G4', east: 'G6', south: 'G8' },
    [[h, h, l, e], [b, e, h, l], [e, e, l, h]]],
  ['G6', 'Raven Rooftops', 9, -1, 'combat', { north: 'G3', west: 'G5', east: to('G9', { lock: 'grapple' }) },
    [[e, e, h], [l, e, h, e], [b, l, e]], behind(brokenSpan, layouts.G6)],
  ['G7', 'Iron Fence Maze', 7, 0, 'combat', { north: 'G4', east: 'G8' }, [[h, l, b], [e, h, l, h], [e, h, h]]],
  ['G8', 'Hearse Yard', 8, 0, 'combat', { north: 'G5', west: 'G7', east: 'G10', south: 'G11', down: 'K1' },
    [[b, h, h, e], [l, l, e], [e, e, b]], cairn(400, 245)],
  ['G9', 'Widow’s Belfry Stair', 10, -1, 'treasure', { west: 'G6' }, [],
    { treasure: { x: 650, y: 270, ability: 'thorn-circuit', echoes: 240, rich: true, item: 'moonwax' } }],
  ['G10', 'Fog Market', 9, 0, 'ambush', { west: 'G8',
    east: to('G12', { lock: 'gap', leapPoint: { x: 809, y: 270 }, arrivalPoint: { x: 809, y: 270 } }) },
  [[e, e, b, h], [h, h, l, e, b], [b, l, e, e, h]],
  { layout: { ...layouts.G10, terrain: [...layouts.G10.terrain, { ...rect('void', 'ledge', 836, 62, 868, 478), leapOnly: true }] } }],
  ['G11', 'Bell Warden’s Court', 8, 1, 'boss', { north: 'G8',
    up: { to: null, lock: 'bell-lift', closed: true, gate: 'bell-lift', label: 'Lift locked',
      unlockedLabel: 'The lift hums but the chain is cut above', point: { x: 760, y: 160 } },
    down: to('K8', { lock: 'lift', gate: 'cinder-chute', point: { x: 760, y: 390 } }) }, 'bell-warden'],
  ['G12', 'Quiet Mausoleum', 10, 0, 'treasure', { west: to('G10', { lock: 'gap', leapPoint: { x: 155, y: 270 },
    arrivalPoint: { x: 155, y: 270 } }) }, [],
  { treasure: { x: 700, y: 270, ability: 'moth-parliament', echoes: 260, rich: true, item: 'moonwax' },
    story: [{ id: 'mausoleum-tablet', x: 520, y: 330 }],
    layout: { ...layouts.G12, terrain: [...layouts.G12.terrain, { ...rect('void', 'ledge', 95, 62, 130, 478), leapOnly: true }] } }],
  ['K1', 'Cellar Stair', 8, 0, 'quiet', { up: 'G8', east: 'K2' }, [], { ...cairn(400, 250) }],
  ['K2', 'Ossuary Hall', 9, 0, 'combat', { west: 'K1', south: 'K3', east: 'K4' }, [[c, c, t, s], [f, t, c, s], [c, c, f, t]],
    story('ossuary-tags', 420, 360)],
  ['K3', 'Ash Drifts', 9, 1, 'combat', { north: 'K2', east: 'K5', west: 'K8' }, [[c, c, c, t], [t, t, s, c], [f, c, c, s]]],
  ['K4', 'Skull Gallery', 10, 0, 'ambush', { west: 'K2', south: 'K5', east: to('K6', { lock: 'blink' }) },
    [[c, c, t, t, s], [f, t, s, c, c], [t, t, f, c, s]], skullGallery()],
  ['K5', 'Cold Hearth', 10, 1, 'quiet', { north: 'K4', west: 'K3', south: 'K7' }, [],
    { ...cairn(480, 255), story: [{ id: 'cold-hearth', x: 620, y: 345 }] }],
  ['K6', 'Bone Vault', 11, 0, 'treasure', { west: 'K4' }, [],
    { treasure: { x: 690, y: 270, ability: 'shelter-kiln', echoes: 320, rich: true } }],
  ['K7', 'The Last Kiln', 10, 2, 'boss', { north: 'K5' }, 'last-kiln'],
  ['K8', 'Cinder Chute', 8, 1, 'combat', { east: 'K3', up: to('G11', { lock: 'lift', gate: 'cinder-chute',
    opensHere: true, lever: { x: 320, y: 150 }, point: { x: 230, y: 150 } }) }, [[c, t, s, c], [f, s, t, c], [c, c, t, t]]]
];

export const GALLOWMERE_CELLARS = rows.map(([id, name, x, y, type, links, encounter, extras = {}]) =>
  ({ id, name, x, y, type, links, encounter, extras, layout: extras.layout ?? layouts[id] }));
