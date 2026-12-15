// Drowned Lagoon (danger 2): Phase 1 stubs. New ids use placeholder numbers and the generic role behavior from kit.js; reworked ids keep
// their old behavior and gain roster fields. Attacks marked planned are not built yet.
// Phase 2 fills in real stats, attacks and AI, and writes what each enemy does and how to beat it here.
import { bestiary } from '../legacy.js';
import { reworked, rosterEnemy, stubBehaviors } from './kit.js';

const land = 'lagoon';
const old = id => bestiary.find(enemy => enemy.id === id);
export const enemies = [
  reworked(land, old('tide-mourner'), { role: 'controller', reach: 90,
    attacks: [{ id: 'drag-line', telegraph: .85, shape: 'line', heavy: true }, { id: 'wail-burst', telegraph: .65, shape: 'ring', heavy: true },
      { id: 'second-drag', telegraph: .85, shape: 'line', planned: true }],
    weakness: 'A dash, dive or step aside slips the line.', death: 'tide-splash' }),
  reworked(land, old('marsh-diver'), { role: 'skirmisher', reach: 58,
    attacks: [{ id: 'surface-slam', telegraph: 1.05, shape: 'ring', heavy: true }, { id: 'spit', telegraph: .53, shape: 'lane' }],
    weakness: 'Vulnerable when it surfaces.', death: 'ripple' }),
  rosterEnemy(land, { id: 'bell-hand', name: 'Bell Hand', role: 'zoner', hp: 130, speed: 85, radius: 18, armor: 6, resist: 20,
    color: '#c8b27a', range: 290, melee: false, type: 'MAGICAL', spawnTag: 'far',
    attacks: [{ id: 'toll', telegraph: .7, shape: 'ring', heavy: true }, { id: 'ring-shot', telegraph: .5, shape: 'lane' }],
    weakness: 'Its pulse pushes you: use the room, not the middle.', death: 'bell-clang' }),
  rosterEnemy(land, { id: 'barnacle-knight', name: 'Barnacle Knight', role: 'tank', hp: 210, speed: 78, radius: 22, armor: 26, resist: 12,
    color: '#8fb0a8', reach: 100, heavy: true, poise: 58, formation: 'barnacle',
    attacks: [{ id: 'spear-thrust', telegraph: .6, shape: 'lane', heavy: true }, { id: 'shield-sweep', telegraph: .65, shape: 'arc', heavy: true }],
    weakness: 'Split the line and it breaks formation.', death: 'shell-crack' })
];
export const behaviors = stubBehaviors(enemies);
