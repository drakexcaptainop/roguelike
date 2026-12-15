import { commonAbilities } from './common.js';
import { rareAbilities } from './rare.js';
import { epicAbilities } from './epic.js';
import { legendaryAbilities } from './legendary.js';

export const droppableAbilities = [
  ...commonAbilities,
  ...rareAbilities,
  ...epicAbilities,
  ...legendaryAbilities
];
