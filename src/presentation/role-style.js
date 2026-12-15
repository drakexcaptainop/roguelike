// One colour and short label per enemy role. The model sets, the dev panel and the HUD share them.
export const ROLE_STYLE = Object.freeze({
  bruiser: { color: '#d9824a', label: 'Bruiser' },
  skirmisher: { color: '#8fd06a', label: 'Skirmisher' },
  ranged: { color: '#7fc7ff', label: 'Ranged' },
  support: { color: '#e8b6ff', label: 'Support' },
  tank: { color: '#b9c2cc', label: 'Tank' },
  flanker: { color: '#8a78c0', label: 'Flanker' },
  zoner: { color: '#ffd27a', label: 'Zoner' },
  sentry: { color: '#b5a878', label: 'Sentry' },
  controller: { color: '#7ad7a0', label: 'Controller' },
  charger: { color: '#ff7a6a', label: 'Charger' },
  mimic: { color: '#cfe9d8', label: 'Mimic' },
  duelist: { color: '#ffd98a', label: 'Duelist' }
});

export const roleStyle = role => Object.hasOwn(ROLE_STYLE, role) ? ROLE_STYLE[role] : undefined;
