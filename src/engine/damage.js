export const DAMAGE = Object.freeze({ PURE: 'PURE', MAGICAL: 'MAGICAL', PHYSICAL: 'PHYSICAL' });
export const DAMAGE_COLOR = Object.freeze({ PURE: '#fff0a4', MAGICAL: '#c2a0ff', PHYSICAL: '#ff9c7d' });

export function mitigate(amount, type, { armor = 0, resist = 0 } = {}) {
  if (!Object.hasOwn(DAMAGE, type)) throw new Error('Unknown damage type: ' + type);
  const protection = type === DAMAGE.PHYSICAL ? armor : type === DAMAGE.MAGICAL ? resist : 0;
  return Math.max(0, amount) * (1 - protection / (100 + Math.abs(protection)));
}
