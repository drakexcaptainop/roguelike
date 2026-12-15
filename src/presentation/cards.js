import { renderAbilityCard } from '../cards/index.js';
import { drawHero } from '../art/characters.js';

export const RARITY_COLOR = Object.freeze({
  common: '#b7c2bd', rare: '#8cbcff', epic: '#d7a1ff', legendary: '#ffd28d'
});

export function cardButton({ name, icon, color, subtitle, description, footer }, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'card';
  button.style.setProperty('--card-accent', color);
  for (const [className, content] of [
    ['card-icon', icon], ['card-name', name], ['card-subtitle', subtitle],
    ['card-description', description], ['card-footer', footer]
  ]) {
    if (!content) continue;
    const line = document.createElement('span');
    line.className = className;
    line.textContent = content;
    button.append(line);
  }
  button.addEventListener('click', onClick);
  return button;
}

export function abilityCard(ability, level, action, frame) {
  return renderAbilityCard(ability, { level, onSelect: action, reveal: true, frame });
}

export function classCard(hero, abilities, onSelect) {
  const portrait = document.createElement('canvas');
  portrait.className = 'class-portrait';
  portrait.width = 176;
  portrait.height = 120;
  const context = portrait.getContext('2d');
  if (context) drawHero(context, { x: 88, y: 91, radius: 30, id: hero.look ?? hero.id, angle: -.22 });

  const extra = document.createElement('span');
  extra.className = 'class-details';
  for (const [className, value] of [
    ['class-weapon', `${hero.weapon.name} · ${hero.weapon.damage} damage · ${hero.weapon.kind}`],
    ['class-stats', `${hero.hp} HP · ${hero.armor ?? 0} armor · ${hero.resist ?? 0} resist · ${hero.speed} speed`],
    ['class-spells', abilities.map(ability => ability.name).join(' · ')],
    ['class-passive', hero.passive && `${hero.passive.name} · ${hero.passive.description}`]
  ]) {
    if (!value) continue;
    const line = document.createElement('span');
    line.className = className;
    line.textContent = value;
    extra.append(line);
  }
  const card = renderAbilityCard({ ...hero, type: hero.weapon.type }, {
    onSelect, artwork: context ? portrait : undefined, extra, showCooldown: false, kind: 'class'
  });
  card.style.setProperty('--hero-accent', hero.color);
  return card;
}
