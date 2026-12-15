import { bossDefinitions, motherGumroot } from './boss/index.js';

const champion = (id, name, hp, speed, radius, color, damage, flies, cooldown) => ({
  id, name, hp, speed, radius, color, damage, flies, cooldown, behavior: id, loot: 'champion',
  armor: 12, resist: 18, range: 270, windup: .76, type: 'PHYSICAL', melee: true, encounterScaled: true,
  phases: [{ below: .7 }, { below: .34 }]
});

export const bosses = [
  ...bossDefinitions,
  { ...champion('mother-gumroot', 'Mother Gumroot', 465, 89, 35, '#ffb986', 22, false, 1.8),
    phases: motherGumroot.phases, hooks: motherGumroot.hooks },
  champion('bell-tower-matriarch', 'The Bell-Tower Matriarch', 755, 175, 32, '#accaff', 25, true, 2.25),
  { ...champion('bell-warden', 'The Bell Warden', 860, 72, 40, '#d9bd78', 26, false, 2.4), loot: 'bell-warden' }
];
