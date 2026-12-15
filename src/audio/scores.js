export const musicScores = {
  lanternrest: {
    bpm: 69, root: 53, chords: [0, -5, -2, 5], wave: 'sine',
    melody: [19, null, 24, 21, null, 16, null, 19],
    counter: [null, null, null, null, null, null, null, null], pulse: []
  },
  'marmalade-meadows': {
    bpm: 98, root: 55, chords: [0, 5, 7, 2], wave: 'triangle',
    melody: [12, 16, null, 19, 21, null, 19, 14],
    counter: [null, null, 24, 23, null, 28, null, 26], pulse: [0, 4]
  },
  whisperwood: {
    bpm: 75, root: 50, chords: [0, -2, 3, -5], wave: 'sine',
    melody: [12, null, 19, null, 15, null, 14, null],
    counter: [null, 24, null, 22, null, 19, null, 17], pulse: [0, 6]
  },
  rootways: {
    bpm: 66, root: 38, chords: [0, 1, -5, -2], wave: 'sine',
    melody: [31, null, null, 26, null, 29, null, 18],
    counter: [null, 22, null, null, 19, null, 24, null], pulse: [2, 7]
  },
  'drowned-lagoon': {
    bpm: 86, root: 54, chords: [0, 4, -3, 2], wave: 'sine',
    melody: [24, null, 22, null, 19, 26, null, 17],
    counter: [null, 31, null, 28, null, null, 26, 22], pulse: [0, 4, 7],
    // Water slapping the planks, and a far bell under it.
    ambience: { wash: [2, 18], washPitch: 640, drops: { 13: 1760, 27: 1318 } }
  },
  'sunken-archive': {
    bpm: 58, root: 41, chords: [0, 1, -4, -2], wave: 'sine',
    melody: [24, null, null, 27, null, 23, null, null],
    counter: [null, null, 31, null, 30, null, null, 26], pulse: [0, 5],
    // Water dripping off the shelves and the rustle of loose pages.
    ambience: { wash: [23], washPitch: 3100, drops: { 3: 2093, 12: 1568, 17: 2349, 30: 1864 } }
  },
  stormspire: {
    bpm: 112, root: 47, chords: [0, 6, 2, -1], wave: 'triangle',
    melody: [31, null, 25, 28, null, 26, null, 23],
    counter: [null, 19, null, 18, 22, null, 24, null], pulse: [0, 3, 7]
  },
  gallowmere: {
    bpm: 62, root: 45, chords: [0, 1, 5, -2], wave: 'sine',
    melody: [24, null, null, 25, null, 22, null, 19],
    counter: [null, null, 27, null, 31, null, 29, null], pulse: [0, 6],
    // A slow tolling bell, a choir holding open fifths, and wind in the iron fences.
    ambience: { wash: [9, 25], washPitch: 900, drops: { 0: 220, 16: 196, 22: 392 }, choir: [0, 4] }
  },
  'bone-cellars': {
    bpm: 52, root: 36, chords: [0, -2, 1, -5], wave: 'triangle',
    melody: [12, null, null, null, 13, null, 10, null],
    counter: [null, null, 24, null, null, 25, null, 22], pulse: [0, 3],
    // A low drone under dry crackle, and the odd tick of cooling brick.
    ambience: { wash: [11, 27], washPitch: 260, drops: { 5: 1480, 21: 1175 }, drone: true,
      crackle: [2, 3, 7, 10, 14, 15, 19, 23, 26, 30] }
  },
  'moon-cathedral': {
    bpm: 63, root: 43, chords: [0, -4, 1, -2], wave: 'sine',
    melody: [24, null, null, 25, 19, null, 16, null],
    counter: [30, null, null, 32, null, 25, null, 29], pulse: [0, 5]
  },
  'mother-gumroot': {
    bpm: 125, root: 48, chords: [0, 3, -2, 2], wave: 'triangle',
    melody: [7, null, 15, 12, 10, null, 3, 12],
    counter: [null, 19, null, 22, null, 24, 17, null], pulse: [0, 3, 4, 7]
  },
  'root-surveyor': {
    bpm: 118, root: 40, chords: [0, 5, 3, -2], wave: 'triangle',
    melody: [12, null, 19, 15, 12, null, 22, 19],
    counter: [null, 24, 31, null, 27, null, 24, 22], pulse: [0, 2, 4, 5, 7]
  },
  'drowned-vane': {
    bpm: 132, root: 42, chords: [0, 1, -3, 6], wave: 'triangle',
    melody: [12, 19, null, 18, 13, 19, null, 24],
    counter: [24, null, 31, 25, null, 30, null, 25], pulse: [0, 3, 5, 6]
  },
  'unbound-catalog': {
    bpm: 108, root: 49, chords: [0, 4, 6, -3], wave: 'sine',
    melody: [24, 17, null, 28, 19, null, 26, 17],
    counter: [31, null, 25, 32, null, 27, 34, null], pulse: [0, 2, 3, 6]
  },
  'bell-warden': {
    bpm: 122, root: 43, chords: [0, 1, -4, 5], wave: 'triangle',
    melody: [12, null, 24, 12, 19, null, 13, 24],
    counter: [24, 31, null, 25, null, 30, 24, null], pulse: [0, 2, 4, 6, 7]
  },
  'last-kiln': {
    bpm: 148, root: 38, chords: [0, -1, 3, 1], wave: 'triangle',
    melody: [12, 19, 13, 12, null, 24, 18, 12],
    counter: [24, 30, null, 27, 25, 31, null, 24], pulse: [0, 1, 3, 4, 6, 7]
  },
  'bell-tower-matriarch': {
    bpm: 136, root: 43, chords: [0, 0, -3, 1], wave: 'triangle',
    melody: [12, 18, null, 12, 19, 13, 18, null],
    counter: [24, null, 25, 24, null, 30, null, 25], pulse: [0, 2, 3, 4, 6, 7]
  }
};

// Layers play on the same score clock so the mixer can bring them in mid-bar.
export function scheduleScoreStep(score, step, time, tone, noise) {
  const beat = 30 / score.bpm;
  const position = step % 8;
  const root = score.root + score.chords[Math.floor(step / 8) % score.chords.length];
  const hz = (interval) => 440 * 2 ** ((root + interval - 69) / 12);

  if (position === 0 || position === 4) {
    tone('base', time, hz(-12), hz(-12), beat * 3.8, .1, 'triangle', .045);
  }
  const melody = score.melody[position];
  if (melody !== null) {
    tone('base', time, hz(melody), hz(melody), beat * Math.min(1.7, 7.9 - position), .052, score.wave, .02);
  }
  const counter = score.counter[position];
  if (counter !== null) {
    tone('combat', time, hz(counter), hz(counter), beat * .88, .044, 'sine');
  }
  if (score.pulse.includes(position)) {
    tone('pulse', time, 92, 43, .12, .1, 'sine');
    noise('pulse', time, .09, .029, position % 2 ? 2400 : 420);
  }
  const { ambience } = score;
  if (ambience) {
    const drop = ambience.drops[step % 32];
    if (drop) tone('base', time, drop, drop * .72, .16, .016, 'sine', .004);
    if (ambience.wash.includes(step % 32)) noise('base', time, .34, .011, ambience.washPitch);
    if (ambience.drone && step % 8 === 0) tone('base', time, hz(-24), hz(-24), beat * 8, .05, 'triangle', .6);
    if (ambience.choir?.includes(step % 8) && position === step % 8) {
      for (const interval of [0, 7, 12]) tone('base', time, hz(interval), hz(interval), beat * 3.6, .014, 'sine', .5);
    }
    if (ambience.crackle?.includes(step % 32)) noise('base', time, .045, .016, 4800 + (step * 331) % 2600);
  }
}
