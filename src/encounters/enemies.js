import { folioAnchor } from './boss/index.js';
import { bestiary } from './legacy.js';
import { landEnemies } from './lands/index.js';

export { bestiary };

// Land rosters first (grouped by land, which is the order the test room lists them), then every old id
// that no land reworked. Reworked ids come from their land file, so each id exists once.
const landIds = new Set(landEnemies.map(enemy => enemy.id));
export const enemies = [...landEnemies, ...bestiary.filter(enemy => !landIds.has(enemy.id)), folioAnchor];
