import * as THREE from '#three';
import { drawIcon } from '../cards/icons.js';
import { DAMAGE_COLOR } from '../engine/damage.js';
import { arenaCamera, hudViewport } from './scene/camera.js';
import { buildWorldScene } from './scene/view.js';
import { buildPortrait } from './scene/portrait.js';
import { screenLayout } from './world.js';

export function createRenderer(canvas, game, { glow = () => true } = {}) {
  const doc = canvas.ownerDocument;
  const layer = doc.createElement('div');
  layer.className = 'world-labels';
  layer.setAttribute('aria-hidden', 'true');
  const error = doc.createElement('p');
  error.className = 'world-error';
  error.setAttribute('role', 'alert');
  error.hidden = true;
  if (canvas.parentElement) canvas.parentElement.append(layer, error);
  const view = arenaCamera();
  const reduced = doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
  let renderer;
  let ready = false;
  function fault(text) {
    ready = false;
    layer.hidden = true;
    error.hidden = false;
    error.textContent = text;
  }
  try {
    const context = canvas.getContext('webgl2', { antialias: true });
    if (!context?.getContextAttributes?.()) throw new Error('WebGL 2 unavailable');
    renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    ready = true;
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      fault('The world view lost its WebGL connection. Your journey is paused while it reconnects.');
      if (game.mode === 'playing') game.togglePause();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      error.hidden = true;
      layer.hidden = false;
      ready = true;
    });
  } catch {
    fault('Hollow Cairn needs WebGL 2 to draw the world. Enable hardware acceleration or open it in a WebGL 2 browser.');
  }

  const start = game.world[game.startScreen];
  const titleRoom = { ...screenLayout(start, 219), biome: game.catalog.biomes.get(start.region), screen: start };
  const labels = [];
  let scene, current, previousScreen;
  let time = 0, transition = 0, shake = 0, flash = 0, titleTime = 0, title = '';
  let width, height, pixelRatio, preview;
  let frameCost = 1 / 60, glowBudget = true;
  const words = [], deaths = [];

  const bindings = [
    game.on('room', ({ room, firstRegion }) => {
      if (previousScreen !== room.screen.id) transition = .24;
      previousScreen = room.screen.id;
      shake = flash = 0;
      words.length = deaths.length = 0;
      if (firstRegion) {
        title = room.biome.name;
        titleTime = 2.45;
      }
    }),
    game.on('damage', ({ target, amount, type }) => {
      if (target === game.player) shake = Math.max(shake, Math.min(.24, .075 + amount * .006));
      if (amount > 0) word({ x: target.x, y: target.y, label: Math.round(amount), color: DAMAGE_COLOR[type] });
    }),
    game.on('heal', ({ target, amount }) => {
      if (amount > 0) word({ x: target.x, y: target.y, label: '+' + Math.round(amount), color: '#9aeab6' });
    }),
    game.on('phase', () => { shake = .24; }),
    ...['bossRead', 'bossPhase', 'bossOpen'].map(name => game.on(name, event => {
      if (name === 'bossPhase') { shake = .34; flash = .26; }
      if (name === 'bossOpen') shake = Math.max(shake, .16);
      if (current === game.room) scene?.emit({ ...event, kind: name }, time, reduced?.matches);
    })),
    game.on('clear', ({ boss }) => { shake = boss ? .28 : .16; flash = .22; }),
    game.on('stagger', () => { shake = Math.max(shake, .17); }),
    game.on('effect', event => {
      if (event.kind === 'word') word(event);
      else if (current === game.room) scene?.emit(event, time, reduced?.matches);
    }),
    game.on('kill', ({ target }) => {
      if (target.side === 'enemy' && !target.isBomb && deaths.length < 18) deaths.push({ target, born: time });
    })
  ];
  function word(event) {
    if (words.length < 22) words.push({ ...event, born: time });
  }
  function fit() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(2, doc.defaultView?.devicePixelRatio ?? 1);
    if (rect.width > 0 && rect.height > 0 && (rect.width !== width || rect.height !== height || ratio !== pixelRatio)) {
      width = rect.width;
      height = rect.height;
      pixelRatio = ratio;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      const geometry = hudViewport(width, height);
      canvas.parentElement?.style.setProperty('--hud-height', geometry.hudHeight + 'px');
      canvas.parentElement?.style.setProperty('--hud-bottom', geometry.hudBottom + 'px');
      view.resize(width, height, geometry);
    }
    return rect;
  }
  function drawPortrait(rect, anchor) {
    if (!anchor || !game.player || game.mode === 'select') return;
    const bounds = anchor.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const { definition } = game.player;
    if (definition.id !== preview?.id) {
      preview?.dispose();
      preview = buildPortrait(definition);
    }
    preview.pose(game.player, time, bounds.width / bounds.height, reduced?.matches);
    const x = bounds.left - rect.left, y = rect.bottom - bounds.bottom;
    renderer.setScissorTest(true);
    renderer.setViewport(x, y, bounds.width, bounds.height);
    renderer.setScissor(x, y, bounds.width, bounds.height);
    renderer.render(preview.scene, preview.camera);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, width, height);
  }
  function syncLabels(entries, aim) {
    let index = 0;
    function place({ x, y }, text, color, kind, fraction, icons) {
      let node = labels[index++];
      if (!node) {
        node = doc.createElement('span');
        labels.push(node);
        layer.append(node);
      }
      node.hidden = false;
      const className = 'world-tag world-tag-' + kind;
      if (node.className !== className) node.className = className;
      if (icons) {
        const signature = icons.map(icon => icon.id + ':' + (icon.stacks ?? 0)).join(',') + '|' + text;
        if (node.dataset.icons !== signature) {
          node.dataset.icons = signature;
          const marks = icons.map(({ id, stacks, color: tint }) => {
            const icon = doc.createElement('span');
            if (tint) icon.style.color = tint;
            icon.append(drawIcon(doc, id));
            if (stacks > 1) icon.append(doc.createTextNode(stacks));
            return icon;
          });
          if (text) marks.push(doc.createTextNode(text));
          node.replaceChildren(...marks);
        }
      } else if (node.dataset.icons || node.textContent !== text) {
        delete node.dataset.icons;
        node.textContent = text;
      }
      node.style.left = x + '%';
      node.style.top = y + '%';
      node.style.color = color;
      node.style.opacity = kind === 'word' ? Math.min(1, fraction * 2.7) :
        kind === 'title' ? Math.min(1, fraction * 2.3) : 1;
      node.style.setProperty('--hp', (fraction ?? 0) * 100 + '%');
    }
    for (const item of entries) place(view.project(item.x, item.z, item.height), String(item.text), item.color, item.kind, item.fraction, item.icons);
    if (game.mode === 'playing') {
      if (aim) place(view.project(aim.x, aim.y, 0), '', '', 'aim');
      if (titleTime > 0) place({ x: 50, y: 20 }, title, '#ffebc5', 'title',
        reduced?.matches ? 1 : Math.min(titleTime, (2.45 - titleTime) * 2));
    }
    for (; index < labels.length; index++) labels[index].hidden = true;
  }
  return {
    get ready() { return ready; },
    aim(clientX, clientY) {
      if (ready) return view.aim(clientX, clientY, fit());
    },
    draw(dt, pointer, portrait) {
      if (!ready) return;
      const rect = fit();
      const room = game.room ?? titleRoom;
      if (room !== current) {
        scene?.dispose();
        scene = buildWorldScene(room);
        current = room;
      }
      const active = game.mode === 'playing' ? dt : 0;
      if (active) {
        frameCost += (active - frameCost) * .035;
        if (frameCost > .0184) glowBudget = false;
        if (frameCost < .01695) glowBudget = true;
      }
      time += active;
      transition = Math.max(0, transition - active);
      titleTime = Math.max(0, titleTime - active);
      flash = Math.max(0, flash - active);
      shake = Math.max(0, shake - active);
      while (words.length && time - words[0].born >= .8) words.shift();
      while (deaths.length && time - deaths[0].born >= .32) deaths.shift();
      const strength = active && !reduced?.matches ? shake * 16 : 0;
      view.place(Math.sin(time * 99) * strength, Math.cos(time * 112) * strength * .64);
      if (game.room) scene.update(game, time, words, deaths, reduced?.matches, glow() && glowBudget);
      renderer.render(scene.scene, view.camera);
      drawPortrait(rect, portrait);
      layer.style.setProperty('--fade', reduced?.matches ? 0 : transition * 3.2);
      layer.style.setProperty('--flash', reduced?.matches ? 0 : flash * .75);
      const cursor = pointer && view.aim(pointer.x, pointer.y, rect);
      syncLabels(game.room ? scene.labels : [], cursor);
    },
    dispose() {
      bindings.forEach(unbind => unbind());
      scene?.dispose();
      preview?.dispose();
      renderer?.dispose();
      layer.remove();
      error.remove();
    }
  };
}
