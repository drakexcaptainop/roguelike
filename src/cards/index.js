import { drawIcon, iconPaths } from './icons.js';

const damageLabels = Object.freeze({
  physical: 'Physical', magical: 'Magical', pure: 'Pure', utility: 'Utility'
});
const rarityLabels = Object.freeze({
  common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', legendary: 'Legendary'
});

function lookup(token, labels, fallback) {
  const key = typeof token === 'string' ? token.trim().toLowerCase() : '';
  return Object.hasOwn(labels, key) ? key : fallback;
}

/** Create a self-contained card from a plain ability definition. */
export function renderAbilityCard(ability, {
  document: doc = globalThis.document, onSelect, reveal = false, tilt = true, level,
  artwork, extra, showCooldown = true, kind = 'ability', frame
} = {}) {
  if (!doc) throw new Error('renderAbilityCard requires a DOM document');

  function element(tag, part, text) {
    const node = doc.createElement(tag);
    node.className = `ability-card${part ? `__${part}` : ''}`;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const type = lookup(ability.damageType ?? ability.type, damageLabels, 'utility');
  const rarity = lookup(ability.rarity, rarityLabels, 'common');
  const card = element(onSelect ? 'button' : 'article');
  card.dataset.damageType = type;
  card.dataset.rarity = rarity;
  if (frame) card.dataset.frame = frame;
  if (ability.id != null) card.dataset.abilityId = ability.id;
  if (kind === 'class') card.classList.add('ability-card--class');
  if (onSelect) {
    card.type = 'button';
    card.addEventListener('click', () => onSelect(ability));
  }
  if (reveal) card.classList.add('ability-card--revealed');

  const face = element('span', 'face');
  const art = element('span', 'art');
  const icon = element('span', 'icon');
  if (!artwork) {
    if (iconPaths[ability.id]) icon.append(drawIcon(doc, ability.id));
    else icon.textContent = ability.icon || '✧';
  }
  art.setAttribute('aria-hidden', 'true');
  art.append(artwork ?? icon);

  const cooldown = Number.isFinite(ability.cooldown) ? Math.max(0, ability.cooldown) : null;
  const gem = element('span', 'cooldown');
  gem.append(
    element('span', 'sr-only', 'Cooldown '),
    element('span', 'cooldown-value', cooldown === null ? '—' : `${cooldown}s`)
  );
  gem.title = cooldown === null ? 'Cooldown unavailable' : `${cooldown} second cooldown`;

  const details = element('span', 'details');
  const rarityMark = element('span', 'rarity', rarityLabels[rarity]);
  const metadata = element('span', 'meta');
  metadata.append(element('span', 'damage', damageLabels[type]));
  if (Number.isInteger(level) && level > 0) metadata.append(element('span', 'level', `Level ${level}`));
  if (kind !== 'class') details.append(rarityMark);
  details.append(
    element('span', 'name', ability.name || 'Unnamed ability'),
    metadata,
    element('span', 'description', ability.description ?? '')
  );
  if (extra) details.append(extra);
  face.append(art);
  if (showCooldown) face.append(gem);
  face.append(details);
  card.append(face);

  if (tilt) {
    card.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      const bounds = card.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      card.style.setProperty('--ability-tilt-x', `${-y * 14}deg`);
      card.style.setProperty('--ability-tilt-y', `${x * 16}deg`);
    });
    const resetTilt = () => {
      card.style.removeProperty('--ability-tilt-x');
      card.style.removeProperty('--ability-tilt-y');
    };
    card.addEventListener('pointerleave', resetTilt);
    card.addEventListener('pointercancel', resetTilt);
  }

  return card;
}
