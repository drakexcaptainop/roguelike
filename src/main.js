import { Game } from './engine/game.js';
import { startApp } from './app.js';
import { createMeta } from './presentation/meta.js';
import { journeySlot } from './engine/journey-save.js';

let storage;
try {
  storage = window.localStorage;
} catch {
  // Records remain in memory when this origin cannot access storage.
}
startApp(new Game(), { storage, saveSlot: journeySlot(storage), meta: createMeta(storage) });
