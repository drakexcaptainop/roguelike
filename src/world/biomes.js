export const biomes = [
  { id: 'marmalade-meadows', name: 'Marmalade Meadows', light: '#fff0b5' },
  { id: 'whisperwood', name: 'Whisperwood', light: '#b5eea4' },
  { id: 'drowned-lagoon', name: 'Drowned Lagoon', light: '#bdfded' },
  { id: 'stormspire', name: 'Stormspire Isles', light: '#d2e2ff' },
  { id: 'gallowmere', name: 'Gallowmere', light: '#ffaf92' },
  { id: 'moon-cathedral', name: 'Hollow Moon Cathedral', light: '#e5d8ff' },
  { id: 'lanternrest', name: 'Lanternrest', light: '#ffcf91' },
  { id: 'rootways', name: 'Rootways', light: '#98ddc6' },
  { id: 'sunken-archive', name: 'Sunken Archive', light: '#a8e6a0' },
  { id: 'bone-cellars', name: 'Bone Cellars', light: '#ff9a5c' }
];
export const BIOME_IDS = Object.freeze(biomes.filter(({ id }) => !['lanternrest', 'rootways', 'sunken-archive', 'bone-cellars'].includes(id)).map(({ id }) => id));
