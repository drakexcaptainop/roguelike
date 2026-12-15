// Elite affixes. Each has a name tag, an aura color and one line of text for the screen, plus a rule.
// The first three keep their ids and number fields so old saves and old tests still work.
// Hooks: update({ game, enemy, player, dt }) runs every step; died({ game, enemy }) when it dies;
// allyDied({ game, enemy, ally }) when another enemy in the room dies; reflect for mirror.
import { burstTell } from './elite-support.js';

const MINIONS = { 'marmalade-meadows': 'hedge-jack', whisperwood: 'hushling', rootways: 'burrow-grub',
  'drowned-lagoon': 'tide-mourner', 'sunken-archive': 'page-moth', gallowmere: 'grave-hound', 'bone-cellars': 'ash-crawler' };

export const eliteAffixes = [
  { id: 'ironbound', name: 'Ironbound', tag: 'IRONBOUND', aura: '#b9c2cc', armor: 20, poiseMult: 1.8,
    text: 'Plated: shrugs off staggers.' },
  { id: 'inkwarded', name: 'Inkwarded', tag: 'INKWARDED', aura: '#6b5bd6', resist: 25,
    text: 'Re-inks a ward every nine seconds.',
    update({ game, enemy }) {
      if (game.time < (enemy.eliteAt ?? 0) || enemy.statuses.has('shield')) return;
      enemy.eliteAt = game.time + 9;
      game.applyStatus(enemy, 'shield', 8, { source: enemy, power: 26 });
    } },
  { id: 'fleet', name: 'Fleet', tag: 'FLEET', aura: '#7be0ff', speed: 1.18,
    text: 'Bursts into a sprint when you dash.',
    update({ game, enemy, player }) {
      if (game.time - (player.dashedAt ?? -Infinity) > .12 || game.time < (enemy.eliteAt ?? 0)) return;
      enemy.eliteAt = game.time + 3;
      game.applyStatus(enemy, 'haste', 1.2, { source: enemy, power: .5 });
    } },
  { id: 'volatile', name: 'Volatile', tag: 'VOLATILE', aura: '#ff8a3d',
    text: 'Dies in a blast. The ring shows first.',
    died({ game, enemy }) { burstTell(game, enemy, { radius: 78, delay: .7, color: '#ff8a3d' }); } },
  { id: 'vengeful', name: 'Vengeful', tag: 'VENGEFUL', aura: '#e0405a',
    text: 'Enrages for six seconds when an ally falls.',
    allyDied({ game, enemy }) {
      if (game.time < (enemy.enragedUntil ?? 0) - 4) return;
      enemy.enragedUntil = game.time + 6;
      game.applyStatus(enemy, 'haste', 6, { source: enemy, power: .25 });
      enemy.damage *= 1.2;
      game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius * 2, label: 'ENRAGED', color: '#ff7a8a' });
      game.schedule(6, () => { enemy.damage /= 1.2; });
    } },
  { id: 'shielded', name: 'Shielded', tag: 'SHIELDED', aura: '#7fd6ff',
    text: 'A ward must be broken before it can be hurt.',
    spawn({ game, enemy }) { game.applyStatus(enemy, 'shield', 600, { source: enemy, power: Math.round(enemy.maxHp * .4) }); } },
  { id: 'summoner', name: 'Summoner', tag: 'SUMMONER', aura: '#9be86a',
    text: 'Calls two minions once, when first hurt.',
    update({ game, enemy }) {
      if (enemy.summoned || enemy.hp > enemy.maxHp * .92) return;
      enemy.summoned = true;
      const id = MINIONS[game.room.screen.region] ?? 'page-moth';
      if (!game.catalog.enemies.has(id)) return;
      for (const side of [-1, 1]) {
        const minion = game.spawnEnemy(id, { x: enemy.x + side * 46, y: enemy.y + 22, noLoot: true });
        if (!minion) continue;
        minion.hp = minion.maxHp = Math.max(1, Math.round(minion.maxHp * .5));
        minion.damage *= .7;
      }
      game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius * 2, label: 'SUMMON', color: '#b9f08a' });
    } },
  { id: 'mirror', name: 'Mirror', tag: 'MIRROR', aura: '#e8f2ff',
    text: 'Throws back one shot of its type every five seconds.',
    // Which type bounces off is fixed by the enemy, so the player can learn it and swap.
    reflect({ game, enemy, type, projectile }) {
      const mine = enemy.entityId % 2 ? 'MAGICAL' : 'PHYSICAL';
      if (type !== mine || game.time < (enemy.eliteAt ?? 0)) return false;
      enemy.eliteAt = game.time + 5;
      const player = game.quarry();
      game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius * 2, label: 'REFLECT', color: '#e8f2ff' });
      game.fire(enemy, Math.atan2(player.y - enemy.y, player.x - enemy.x), { speed: 360, range: 520,
        damage: Math.max(6, (projectile?.damage ?? 12) * .6), type: mine, radius: 7, color: '#e8f2ff' });
      return true;
    } },
  { id: 'hunter', name: 'Hunter', tag: 'HUNTER', aura: '#c4a35a',
    text: 'Always goes for your back.' }
];

export const eliteById = id => eliteAffixes.find(affix => affix.id === id);

export function eliteSpawned(game, enemy) {
  for (const affix of enemy.affixes) affix.spawn?.({ game, enemy });
}

export function updateElites(game, enemy, player, dt) {
  for (const affix of enemy.affixes) affix.update?.({ game, enemy, player, dt });
}

export function eliteDied(game, enemy) {
  for (const affix of enemy.affixes) affix.died?.({ game, enemy });
  for (const ally of game.room.enemies) {
    if (ally === enemy || ally.hp <= 0) continue;
    for (const affix of ally.affixes) affix.allyDied?.({ game, enemy: ally, ally: enemy });
  }
}

// True when a mirror elite turned the shot back.
export function eliteReflects(game, enemy, type, projectile) {
  return enemy.affixes.some(affix => affix.reflect?.({ game, enemy, type, projectile }));
}
