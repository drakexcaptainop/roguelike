const panelRoot = document.getElementById('dev-panel');
// A broken workshop entry should say what is wrong instead of leaving a blank page.
function fail(error) {
  console.error(error);
  const note = document.createElement('pre');
  note.className = 'dev-error';
  note.textContent = 'Test room could not start:\n\n' + (error.stack ?? error.message);
  panelRoot.replaceChildren(note);
}

async function boot() {
  const [{ Sandbox, devCatalog, emptyLoadout }, { createPanel }, { startApp }, { createMeta }, { journeySlot },
    { aliasIcon }, workshop] = await Promise.all([
    import('./sandbox.js'), import('./panel.js'), import('../app.js'), import('../presentation/meta.js'),
    import('../engine/journey-save.js'), import('../cards/icons.js'), import('./workshop.js')
  ]);
  const content = { ...workshop };
  for (const entry of Object.values(content).flat()) if (entry.look) aliasIcon(entry.id, entry.look);

  const key = 'hollow-cairn-testroom';
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(key)) ?? {}; } catch { /* Start fresh. */ }
  const save = () => { try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { /* Not persisted. */ } };

  const game = new Sandbox({ catalog: devCatalog(content) });
  Object.assign(game.options, prefs.options);
  Object.assign(game.loadout, emptyLoadout(), prefs.loadout);
  if (game.world[prefs.arena]) game.startScreen = prefs.arena;
  // No storage for saves or records, so testing never touches your real journey.
  const app = startApp(game, { saveSlot: journeySlot(), meta: createMeta() });
  game.start(game.catalog.classes.has(prefs.classId) ? prefs.classId : 'rogue');

  const arena = document.getElementById('arena');
  const panel = createPanel(game, panelRoot, { workshop: content, prefs, save, arena });
  game.on('start', () => queueMicrotask(panel.build));
  window.addEventListener('keydown', event => {
    if (event.repeat || game.mode !== 'playing' || event.target.closest?.('input, select')) return;
    if (event.code === 'KeyT') panel.spawnAtCursor(app.aim());
    else if (event.code === 'KeyG') game.replay();
  });
  setInterval(panel.draw, 150);
  window.testRoom = game; // For poking at things from the browser console.
}

boot().catch(fail);
