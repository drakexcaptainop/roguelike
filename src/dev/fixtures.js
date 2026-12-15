// Test-room tools that are not meant to become game content.
const dummy = (id, name, armor, resist, color) => ({
  id, name, behavior: 'dummy', look: 'gumroot', color, hp: 5000, speed: 0, radius: 20, armor, resist,
  damage: 0, type: 'PHYSICAL', range: 0, windup: 0, cooldown: 1, loot: 'standard', noLoot: true
});

export const fixtures = {
  behaviors: [{ id: 'dummy', update({ enemy }) { if (enemy.hp < enemy.maxHp * .3) enemy.hp = enemy.maxHp; } }],
  enemies: [
    dummy('dummy-plain', 'Dummy · no defense', 0, 0, '#d9c7a3'),
    dummy('dummy-armored', 'Dummy · 40 armor', 40, 0, '#ffb070'),
    dummy('dummy-warded', 'Dummy · 40 magic resist', 0, 40, '#9ab8ff')
  ]
};
