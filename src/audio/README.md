# Game audio

`index.js` exports `createGameAudio`, `SFX_IDS`, and `BIOME_IDS`. The module uses only Web Audio and JavaScript. It can be imported in Node and creates its browser audio context on `unlock()`.

```js
import { createGameAudio } from './src/audio/index.js';

const audio = createGameAudio();
audio.setScene({ biome: 'marmalade-meadows', boss: false });

startButton.addEventListener('click', async () => {
  if (await audio.unlock()) audio.playSfx('pickup');
});

// On room and encounter changes
audio.setScene({ biome: 'drowned-lagoon', boss: false });
audio.setIntensity(.65);

// On boss entry and defeat
audio.setScene({ boss: true });
audio.playSfx('boss-enter');
// Later, resume the current biome score.
audio.setScene({ boss: false });
audio.setIntensity(0);
audio.playSfx('boss-defeat');
```

- Stage 6b adds a `bone-cellars` score (low drone and crackle) and a `bell-warden` boss score, and rewires Gallowmere to a slow bell and choir. Score `ambience` may also carry `drone`, `choir` and `crackle`.
- The six land scores, use different motifs, tempos, and rhythms. Each boss score has its own combat pulse and counter-melody. Score changes start on the next bar that has yet to be scheduled.
- `setScene({ biome, boss, bossId })` updates supplied fields and starts music once audio is unlocked. `boss` is a boolean. Supply a boss ID from `BOSS_SCORE_IDS` to select its theme, or omit it for the Root Surveyor score. Unknown biome IDs retain the current biome. `setIntensity(0…1)` fades the counter-melody and percussion. During the boss score, both layers stay audible at a minimum intensity.
- `playSfx(id, { gain })` accepts gain from 0 to 1 and returns whether the cue was scheduled. Use `swing`, `shoot`, `cast`, `dash`, `hurt`, `heal`, `pickup`, `drop`, `hit-physical`, `hit-magical`, `hit-pure`, `boss-enter`, or `boss-defeat`. Cues require a running context and can be skipped under heavy overlap.
- `setVolume('master' | 'music' | 'sfx', value)` accepts a 0–1 slider value. `setMuted(true)` silences the mix while the score keeps playing. `stopMusic()` clears the scheduler and cancels scheduled music voices. `setScene()` starts it again.
- `await dispose()` releases the mixer and closes the context it owns. To share an existing context, pass `createGameAudio({ context })`. The caller retains ownership of an injected context. `unlock()` returns `false` when audio is unavailable or cannot start and can be retried from a later user gesture.

Run `node --test tests/audio-cards.test.mjs` from the project root.

- Enemy overhaul cues: `enemy-windup-<kind>` plays when a warning starts and `enemy-strike-<kind>` when it lands, for kinds lunge, slam, sweep, bolt, toll, burst, glyph, pull, trail, dig, hiss (the kind is chosen by `src/presentation/enemy-cues.js` from the warning's shape, style and owner, the same function the 3D scene uses for poses). The per-land `enemy-<land>-strike` cue plays quietly under the strike for timbre, and `enemy-reveal` marks the veil stalker unveiling.
