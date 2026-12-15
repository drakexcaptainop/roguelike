import { bossAddBehavior, bossEncounter } from './lifecycle.js';
import { kilnPhases, kilnReading } from './patterns.js';
import { catalogOptions, catalogPhases } from './catalog.js';
import { vaneOptions, vanePhases } from './vane.js';
import { motherGumroot } from './gumroot.js';
import { surveyorOptions, surveyorPhases } from './surveyor.js';

const encounters = [
  ['root-surveyor', 'The Root Surveyor', 525, 23, 12, 95, '#a8ed8b', surveyorPhases, surveyorOptions],
  ['drowned-vane', 'Vane of the Drowned Dial', 680, 31, 20, 103, '#e3ae73', vanePhases, vaneOptions],
  ['unbound-catalog', 'The Unbound Catalog', 920, 19, 37, 108, '#b5b9ff', catalogPhases, catalogOptions],
  ['last-kiln', 'The Last Kiln', 1135, 36, 33, 115, '#ff9378', kilnPhases, { reading: kilnReading }]
].map(([id, name, hp, armor, resist, speed, color, rotation, options]) => {
  const { behavior, phases, hooks } = bossEncounter(id, rotation, options);
  return {
    behavior,
    definition: { id, name, hp, armor, resist, speed, color, phases, hooks, radius: 34,
      behavior: id, loot: id, type: 'MAGICAL', damage: 0,
      range: 355, windup: 0.65, cooldown: 1, encounterScaled: true }
  };
});

export const bossBehaviors = [...encounters.map(entry => entry.behavior), motherGumroot.behavior, bossAddBehavior];
export const bossDefinitions = encounters.map(entry => entry.definition);
export { folioAnchor } from './lifecycle.js';
export { motherGumroot };
