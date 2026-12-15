// One file per land. Each exports `enemies` (definitions) and `behaviors`. This registry joins them in
// world order and tells the test room, the balance script and the tests which ids belong to which land.
import * as meadows from './meadows.js';
import * as whisperwood from './whisperwood.js';
import * as rootways from './rootways.js';
import * as lagoon from './lagoon.js';
import * as archive from './archive.js';
import * as gallowmere from './gallowmere.js';
import * as cellars from './cellars.js';

export const LANDS = Object.freeze([
  { id: 'meadows', name: 'Marmalade Meadows', region: 'marmalade-meadows', danger: 1, module: meadows },
  { id: 'whisperwood', name: 'Whisperwood', region: 'whisperwood', danger: 2, module: whisperwood },
  { id: 'rootways', name: 'Rootways', region: 'rootways', danger: 2, module: rootways },
  { id: 'lagoon', name: 'Drowned Lagoon', region: 'drowned-lagoon', danger: 2, module: lagoon },
  { id: 'archive', name: 'Sunken Archive', region: 'sunken-archive', danger: 3, module: archive },
  { id: 'gallowmere', name: 'Gallowmere', region: 'gallowmere', danger: 3, module: gallowmere },
  { id: 'cellars', name: 'Bone Cellars', region: 'bone-cellars', danger: 4, module: cellars }
].map(land => Object.freeze({ ...land, enemies: land.module.enemies, ids: land.module.enemies.map(enemy => enemy.id) })));

export const landEnemies = LANDS.flatMap(land => land.enemies);
export const landBehaviors = LANDS.flatMap(land => land.module.behaviors);
export const rosterIds = landEnemies.map(enemy => enemy.id);
export const landOf = id => LANDS.find(land => land.ids.includes(id));

// [{ land, name, ids }] for menus: the test room lists enemies grouped by land with this.
export const enemyGroups = () => LANDS.map(land => ({ land: land.id, name: land.name, ids: land.ids }));
