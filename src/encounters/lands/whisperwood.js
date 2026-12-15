// Whisperwood (danger 2): Phase 1 stubs. Every id below exists with placeholder numbers and the generic role behavior from kit.js.
// Phase 2 fills in real stats, attacks and AI, and writes what each enemy does and how to beat it here.
import { rosterEnemy, stubBehaviors } from './kit.js';

const land = 'whisperwood';
export const enemies = [
  rosterEnemy(land, { id: 'hushling', name: 'Hushling', role: 'mimic', hp: 120, speed: 130, radius: 16, armor: 6, resist: 12,
    color: '#b9d7e8', reach: 70,
    attacks: [{ id: 'echo-dash', telegraph: .45, shape: 'lane' }, { id: 'nip', telegraph: .4, shape: 'cone' }],
    weakness: 'Stand still and it loses the copy.', death: 'whisper-fade' }),
  rosterEnemy(land, { id: 'thorn-listener', name: 'Thorn Listener', role: 'sentry', hp: 150, speed: 0, radius: 20, armor: 14, resist: 10,
    color: '#6fa86a', range: 300, melee: false, spawnTag: 'far',
    attacks: [{ id: 'thorn-volley', telegraph: .5, shape: 'lane' }, { id: 'thorn-burst', telegraph: .6, shape: 'ring' }],
    weakness: 'Only wakes to noise: hit it from quiet.', death: 'thorn-scatter' }),
  rosterEnemy(land, { id: 'veil-stalker', name: 'Veil Stalker', role: 'flanker', hp: 100, speed: 160, radius: 15, armor: 4, resist: 14,
    color: '#c5b8f0', reach: 66, hides: true,
    attacks: [{ id: 'backstab', telegraph: .4, shape: 'cone' }, { id: 'veil-lunge', telegraph: .5, shape: 'lane' }],
    weakness: 'Shows itself when it attacks; face it and it circles.', death: 'veil-tear' }),
  rosterEnemy(land, { id: 'moss-choir', name: 'Moss Choir', role: 'support', hp: 80, speed: 90, radius: 14, armor: 2, resist: 18,
    color: '#9bd37a', range: 280, melee: false, spawnTag: 'far',
    attacks: [{ id: 'chorus', telegraph: .65, shape: 'ring', heavy: true }, { id: 'hymn', telegraph: .5, shape: 'lane' }],
    weakness: 'Kill them one at a time: the song weakens.', death: 'moss-puff' })
];
export const behaviors = stubBehaviors(enemies);
