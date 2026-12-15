import { ENTRY, layouts } from '../world/layouts.js';
import { WORLD } from '../world/world.js';

const circle = (kind, prop, x, y, radius) => ({ kind, prop, x, y, radius });
const rect = (kind, prop, left, top, right, bottom) => ({ kind, prop, left, top, right, bottom });
const plain = (id, terrain) => ({ id, terrain, spawns: [], entry: ENTRY });

// One pocket behind each kind of lock around an open middle; grapple posts serve the two gaps.
const corner = (left, top, right, bottom) => ({ ...rect('wall', 'iron', left, top, right, bottom), solid: true });
const movementCourse = {
  ...plain('movement-course', [
    corner(55, 62, 195, 130), corner(580, 62, 906, 130), corner(55, 412, 195, 478), corner(580, 412, 906, 478),
    { ...rect('void', 'ledge', 150, 130, 195, 412), leapOnly: true },
    { ...rect('void', 'ledge', 580, 130, 800, 412), needs: 'gale-glide' },
    { ...rect('deep', 'pool', 195, 130, 580, 200), needs: 'tide-dive' },
    rect('grate', 'bars', 195, 400, 580, 412),
    circle('wall', 'column', 320, 345, 16), circle('wall', 'column', 470, 345, 16)
  ]),
  entry: { x: 390, y: 270 },
  anchors: [{ x: 100, y: 270 }, { x: 240, y: 270 }, { x: 540, y: 270 }, { x: 852, y: 270 }]
};

// To add a room, push a layout here: terrain pieces plus where the player starts.
const custom = [
  ['open', 'Open floor', 'marmalade-meadows', plain('open', [])],
  ['movement-course', 'Movement course', 'whisperwood', movementCourse],
  ['obstacles', 'Terrain course', 'whisperwood', plain('obstacles', [
    circle('grass', 'grass', 300, 160, 65), circle('deep', 'pool', 520, 390, 62),
    circle('shallow', 'shallows', 660, 160, 70), circle('wall', 'column', 480, 230, 24),
    rect('wall', 'log', 650, 300, 780, 334), circle('breakable', 'mushroom', 320, 340, 18),
    circle('breakable', 'barrel', 370, 380, 15),
    { ...rect('void', 'ledge', 780, 62, 830, 478), leapOnly: true }
  ])]
];

export function buildArenas() {
  const rows = [
    ...custom,
    ['gumroot-glade', 'Mother Gumroot’s room', 'marmalade-meadows', WORLD.M9.layout],
    ['surveyor-hall', 'Root Surveyor’s room', 'rootways', WORLD.R7.layout],
    ['vane-dial', 'Vane’s room', 'drowned-lagoon', WORLD.L9.layout],
    ['catalog-hall', 'Unbound Catalog’s room', 'sunken-archive', WORLD.D7.layout],
    ['bell-roofs', 'Bell roofs', 'drowned-lagoon', WORLD.L6.layout],
    ['flooded-stacks', 'Flooded stacks', 'sunken-archive', WORLD.D3.layout],
    ['index-gallery', 'Index gallery', 'sunken-archive', WORLD.D4.layout],
    ['bell-court', 'Bell Warden’s room', 'gallowmere', WORLD.G11.layout],
    ['last-kiln-hall', 'Last Kiln’s room', 'bone-cellars', WORLD.K7.layout],
    ['hearse-yard', 'Hearse yard', 'gallowmere', WORLD.G8.layout],
    ['fog-market', 'Fog market', 'gallowmere', WORLD.G10.layout],
    ['ash-drifts', 'Ash drifts', 'bone-cellars', WORLD.K3.layout],
    ['skull-gallery', 'Skull gallery', 'bone-cellars', WORLD.K4.layout],
    ...Object.entries(layouts).flatMap(([biome, rooms]) =>
      rooms.map(room => [biome + '-' + room.id, room.id.replaceAll('-', ' '), biome, room]))
  ];
  return Object.fromEntries(rows.map(([id, name, region, layout]) => [id, {
    id, name, region, layout: { ...layout, spawns: layout.spawns ?? [] }, x: 0, y: 0, danger: 2,
    type: 'quiet', layer: 'surface', exits: {}, encounter: []
  }]));
}
