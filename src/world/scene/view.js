import * as THREE from '#three';
import { DAMAGE_COLOR } from '../../engine/damage.js';
import { RARITY_COLOR } from '../../presentation/cards.js';
import { STATUS_STYLE } from '../../presentation/status-style.js';
import { LOCK_LABEL } from '../world.js';
import { model } from './actors.js';
import { arenaFeatures, bossCues } from './boss.js';
import { combatHalos, groundEffect, sparks } from './effects.js';
import { sceneResources, group } from './resources.js';
import { campaignFeature } from '../../engine/campaign.js';
import { buildStoryModel, buildStoryModels } from './story-models.js';
import { scenery } from './scenery.js';
import { buildWeaponModel } from './weapon-model.js';
import { buildMovementFloor, movementEffects } from './movement.js';
import { styledEffect, telegraphColor } from './telegraph-styles.js';
import { MARKED_STATUSES, statusMarkers } from './status-markers.js';
import { enemyFx, eliteAura } from './enemy-fx.js';
import { enemyStateFx } from './enemy-state.js';
import { eliteStyle } from '../../presentation/elite-style.js';

const clamp = value => Math.max(0, Math.min(1, value));

function dropColor(catalog, drop) {
  const registry = { ability: catalog.abilities, relic: catalog.relics, item: catalog.items,
    weapon: catalog.weapons, infusion: catalog.infusions }[drop.kind];
  const definition = drop.definition ?? (registry?.has(drop.id) ? registry.get(drop.id) : undefined);
  return {
    color: drop.kind === 'ability' ? RARITY_COLOR[definition?.rarity] ?? '#ffe2a3' : definition?.color ?? '#ffce78',
    text: definition?.name ?? '✦', definition
  };
}

function lightning(parent, art, event) {
  const points = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    const kink = i === 0 || i === 12 ? 0 : Math.sin(i * 2.37) * 8;
    points.push(new THREE.Vector3(event.x + Math.cos(event.angle) * u * event.radius - Math.sin(event.angle) * kink,
      9 + Math.sin(u * Math.PI) * 13,
      event.y + Math.sin(event.angle) * u * event.radius + Math.cos(event.angle) * kink));
  }
  const geometry = art.retain(new THREE.BufferGeometry().setFromPoints(points));
  const material = art.retain(new THREE.LineBasicMaterial({ color: event.color, transparent: true, depthWrite: false }));
  const node = new THREE.Line(geometry, material);
  parent.add(node);
  return { node, dispose() { node.removeFromParent(); geometry.dispose(); material.dispose(); } };
}

function weaponShot(node, mesh, shot, color, r) {
  const part = (kind, x, y, z, w, h, d, tint = color) => mesh(node, kind, tint, x, y, z, w, h, d, 'glow');
  if (shot.shape === 'arrow' || shot.shape === 'ray') {
    const length = shot.shape === 'arrow' ? 18 + 10 * shot.charge : 24;
    part('box', -4, 10, 0, length, shot.shape === 'arrow' ? 1.3 : 3, 2);
    part('jewel', 8, 10, 0, 9, 4, 5, '#fff0cb');
    for (const z of [-3, 3]) part('jewel', -length * .55, 10, z, 6, 1.6, 3);
  } else if (shot.shape === 'crescent') {
    for (let i = 0; i < 7; i++) {
      const angle = (i - 3) * .37;
      const edge = part('jewel', Math.cos(angle) * 11, 10, Math.sin(angle) * 15, 4.6, 3, 8);
      edge.rotation.y = -angle;
    }
  } else {
    part(shot.shape === 'wisp' ? 'round' : 'stone', 0, 10, 0, r * 1.8, r * 1.7, r * 1.6);
    for (let i = 1; i < 4; i++) part('jewel', -i * 5, 10 + i % 2 * 2, (i % 2 ? 1 : -1) * i, 7 - i, 6 - i, 5 - i);
  }
  if (shot.infusion) {
    const accent = { fire: 'spike', frost: 'jewel', storm: 'box', venom: 'round', blood: 'taper', moonlight: 'disc', 'kiln-brand': 'spike' }[shot.infusion];
    for (let i = 0; i < 4; i++) {
      const piece = part(accent, -5 - i * 5, 8 + i % 2 * 6, (i % 2 ? 1 : -1) * (4 + i), 3, 5.5, 3);
      piece.rotation.z = .5 + i * .6;
    }
  }
}

export function buildWorldScene(room) {
  const scene = new THREE.Scene();
  const art = sceneResources();
  // Arena features come and go during a fight, so the static scenery leaves them out.
  const fixedRoom = { ...room, terrain: (room.terrain ?? []).filter(feature => !feature.arena) };
  const landscape = scenery(scene, art, fixedRoom);
  const storyModels = buildStoryModels(scene, art, room);
  const campaignModels = new Map();
  const live = group(scene);
  const movementFloor = buildMovementFloor(scene, art, fixedRoom);
  const arena = arenaFeatures(group(scene), art, room);
  const cues = bossCues(live, art);
  const movement = movementEffects(live, art);
  const particles = sparks(live, art);
  const drawHalos = combatHalos(live, art);
  const fx = enemyFx(live, art);
  const enemyState = enemyStateFx(live, art);
  const flashed = new WeakMap();
  const dead = new WeakSet();
  const fireLight = new THREE.PointLight('#ff813f', 0, 146, 1.65);
  live.add(fireLight);
  const active = new Map();
  const labels = [];
  const brief = [];
  const displayVector = new THREE.Vector3();
  const tetherAxis = new THREE.Vector3(0, 1, 0);
  let echo;
  const m = art.mesh;
  function track(key, factory) {
    let item = active.get(key);
    if (!item) {
      item = factory();
      active.set(key, item);
    }
    item.used = true;
    return item;
  }
  function label(x, z, height, text, color = '#ffe8bd', kind = 'label', fraction, icons) {
    labels.push({ x, z, height, text, color, kind, fraction, icons });
  }
  function emit(event, time, reduced) {
    if (cues.emit(event, time)) return;
    if (event.kind !== 'weaponSwing' || !['arrow', 'wisp', 'ray', 'ember', 'crescent'].includes(event.shape)) {
      particles.emit(event, time, reduced);
    }
    if (movement.emit(event, time, reduced)) return;
    const { kind, x, y, radius, color = '#ffe3a5' } = event;
    if (brief.length >= 32) return;
    if (kind === 'abilityCast' || kind === 'weaponImpact') {
      brief.push({ ...event, color, born: time });
      return;
    }
    if (kind === 'stormArc' || (kind === 'weaponSwing' && ['slice', 'cleave', 'thrust', 'crush', 'orbit', 'beam'].includes(event.shape))) {
      const shape = kind === 'stormArc' || event.shape === 'thrust' ? 'line' :
        event.shape === 'beam' ? 'cone' : ['slice', 'cleave', 'crush'].includes(event.shape) ? 'sweep' : 'circle';
      brief.push({ ...event, color, born: time, attackShape: event.shape, shape, length: radius,
        width: event.width ?? 3.5, innerRadius: radius - (event.shape === 'crush' ? 22 : event.shape === 'cleave' ? 16 : 8) });
      return;
    }
    if (brief.length >= 24 || ![x, y, radius].every(Number.isFinite) || !(radius > 0) ||
        !['arc', 'burst', 'dash', 'root-leap', 'grassFire', 'frostCrust'].includes(kind)) return;
    brief.push({ ...event, color, born: time, shape: kind === 'arc' ? 'cone' : 'circle' });
  }
  function update(game, time, words, deaths, reduced, glow = false) {
    for (const item of active.values()) item.used = false;
    labels.length = 0;
    const actors = [game.player, ...room.enemies, ...game.summons]
      .filter(actor => actor && actor.hp > 0);
    landscape.update(game, time, actors, reduced);
    arena.update(time, actors, reduced);
    const points = game.campaign.points();
    const visible = new Set(points.map(point => point.id + ':' + point.x + ':' + point.y));
    for (const [key, item] of campaignModels) if (!visible.has(key)) {
      item.root.removeFromParent();
      campaignModels.delete(key);
    }
    for (const point of points) {
      const key = point.id + ':' + point.x + ':' + point.y;
      if (!campaignModels.has(key)) campaignModels.set(key, buildStoryModel(scene, art, point, campaignFeature(point.id)));
    }
    const interaction = game.mode === 'playing' && game.nearbyInteraction();
    for (const { point, pose, height } of [...storyModels, ...campaignModels.values()]) {
      pose?.(game.player, time, reduced);
      if (['story', 'campaign'].includes(interaction?.kind) && interaction.point?.id === point.id) {
        label(point.x, point.y, height, 'C · ' + interaction.label, '#fff1c5', 'story');
      }
    }
    for (const { dir, x, z } of landscape.thresholds) {
      const exit = room.screen.exits[dir];
      const locked = game.exitStatus(dir);
      const destination = game.world[exit.to]?.name ?? exit.label ?? '';
      const text = locked ? room.sealed ? 'Sealed' : (LOCK_LABEL[exit.lock] ?? exit.label ?? locked) : destination;
      label(x, z, 9, text, locked ? '#ffc098' : '#fff0bf', 'door');
    }
    if (room.screen.secret && !game.movementAbilities.has('root-leap')) {
      const { x, y, lock } = room.screen.secret;
      label(x, y, 4, LOCK_LABEL[lock] + ' required', '#ffc098', 'door');
    }
    for (const [index, actor] of actors.entries()) drawActor(actor, 0, index < 9);
    for (const { target, born } of deaths) drawActor(target, clamp((time - born) / .32), false);
    function drawActor(actor, dying, shadow) {
      const { root, update: pose, tetherKey, markerKey, auraKey } = track(actor, () => model(live, art, actor));
      // The soonest warning this actor owns drives a boss's wind-up pose.
      let tell;
      for (const entry of game.telegraphs) {
        if (entry.source === actor && !entry.cancelled && (!tell || entry.remaining < tell.remaining)) tell = entry;
      }
      const { height, color, state } = pose(time, game.time, dying, reduced, shadow, tell);
      root.visible = true;
      if (dying) {
        if (actor.side === 'enemy' && !dead.has(actor)) {
          dead.add(actor);
          fx.death(actor, time, reduced);
        }
        return;
      }
      if (actor.side === 'enemy') {
        const flash = actor.hitFlash > .088;
        if (flash && !flashed.get(actor)) fx.hit(actor, time, reduced);
        flashed.set(actor, flash);
      }
      const marked = new Set(MARKED_STATUSES.filter(id => actor.statuses?.has(id)));
      if (marked.size && !actor.untargetable) track(markerKey, () => ({ ...statusMarkers(live, art), }))
        .update(actor, marked, time, reduced, height);
      const eliteAffix = actor.side === 'enemy' ? actor.affixes?.[0] : undefined;
      if (eliteAffix && !actor.untargetable && !actor.hidden) {
        track(auraKey, () => { const aura = eliteAura(live, art); return { aura, dispose: () => aura.dispose() }; })
          .aura.update(actor, eliteAffix, time, reduced, height, game.time);
      }
      if (state) {
        const directional = state === 'guard';
        const ring = track(directional ? root : tetherKey, () => groundEffect(live, art,
          { shape: directional ? 'guard' : 'circle', radius: actor.radius + 5, innerRadius: actor.radius + 3 }, color));
        ring.node.material.color.set(color);
        ring.node.children[0].material.color.set(color);
        ring.update({ x: actor.x, y: actor.y, angle: directional ? actor.aim : 0 }, .45);
      }
      if (actor.tether?.hp > 0 && actor.ai?.action && actor.definition.id !== 'moss-choir') {
        const { node } = track(actor.tether === actor ? actor.ai : actor.ai.action, () =>
          ({ node: m(live, 'column', '#ffe7ad', 0, 0, 0, 1.7, 1, 1.7, 'glow') }));
        const to = actor.tether;
        node.position.set((actor.x + to.x) / 2, height * .48, (actor.y + to.y) / 2);
        displayVector.set(to.x - actor.x, 0, to.y - actor.y);
        node.scale.y = displayVector.length();
        node.quaternion.setFromUnitVectors(tetherAxis, displayVector.normalize());
      }
      if (actor.untargetable) return;
      const { x, y, hp, maxHp } = actor;
      const fraction = clamp(hp / maxHp);
      const affix = actor.affixes?.[0];
      const look = affix ? eliteStyle(affix) : undefined;
      const status = Array.from(actor.statuses?.entries() ?? []).slice(0, 6).map(([id, effect]) => ({
        id, stacks: effect.stacks?.length, color: STATUS_STYLE[id]?.[1]
      }));
      if ((fraction < 1 && !actor.isBoss) || affix) {
        label(x, y, height + 3, look ? look.tag + ' ' + actor.definition.name : '',
          look ? look.text : actor.side === 'enemy' ? '#f99581' : '#9bebc3', 'health', fraction);
        if (look?.line) label(x, y, height + 24, look.line, look.text, 'elite');
      }
      if (status.length) label(x, y, height + 13, '', '#f1dce5', 'status', undefined, status);
    }
    // Tiles that go off one after another (the index wraith's glyphs) are numbered by how soon each lands.
    const sequences = new Map();
    for (const tell of game.telegraphs) {
      if (tell.cancelled || tell.style !== 'glyph' || !tell.source) continue;
      const list = sequences.get(tell.source) ?? [];
      list.push(tell);
      sequences.set(tell.source, list);
    }
    for (const list of sequences.values()) list.sort((a, b) => a.remaining - b.remaining);
    for (const hazard of [...game.zones, ...game.telegraphs]) {
      if (hazard.cancelled || (hazard.source?.hp <= 0 && !hazard.persistOnDeath && 'delay' in hazard)) continue;
      const hostile = ['enemy', 'terrain'].includes(hazard.source?.side);
      const progress = 'delay' in hazard ? clamp(1 - hazard.remaining / (hazard.delay || 1)) : 0;
      const list = sequences.get(hazard.source);
      const extra = { order: list ? list.indexOf(hazard) + 1 : 0, total: list?.length ?? 0,
        // A binder's seal only roots when one of its allies stands within 190 px of the glyph.
        rooted: hazard.source?.definition?.id === 'binder' && room.enemies.some(other =>
          other !== hazard.source && other.hp > 0 && Math.hypot(other.x - hazard.x, other.y - hazard.y) <= 190) };
      track(hazard, () => styledEffect(live, art, { ...hazard, foreground: 'delay' in hazard }, telegraphColor(hazard, hostile)))
        .update(hazard, (hostile ? .22 : .13) + progress * .34, 'delay' in hazard ? 1.04 : .69, extra);
    }
    enemyState.update(game, time, actors, reduced);
    // The rope of a pull: from whoever hauls you in to you, for as long as the pull lasts.
    const pull = game.player?.statuses?.get('pull');
    if (pull?.source && pull.source !== game.player && pull.source.hp > 0) {
      const { node } = track(pull, () => ({ node: m(live, 'column', '#d9c3ff', 0, 0, 0, 3, 1, 3, 'glow') }));
      displayVector.set(game.player.x - pull.source.x, 0, game.player.y - pull.source.y);
      node.position.set((game.player.x + pull.source.x) / 2, 16, (game.player.y + pull.source.y) / 2);
      node.scale.y = Math.max(1, displayVector.length());
      node.quaternion.setFromUnitVectors(tetherAxis, displayVector.normalize());
    }
    while (brief.length && time - brief[0].born >= .3) brief.shift();
    const glows = [];
    const { player } = game;
    if (player?.infusion && player.hp > 0) {
      const infusion = game.catalog.infusions.get(player.infusion);
      glows.push({ x: player.x, y: player.y, color: infusion.color, size: 80, alpha: .34 });
    }
    fireLight.intensity = player?.infusion === 'fire' && player.hp > 0 ? 490 + (reduced ? 0 : Math.sin(time * 19) * 55) : 0;
    if (fireLight.intensity) fireLight.position.set(player.x, 29, player.y);
    for (const effect of brief) {
      const age = time - effect.born;
      const fade = 1 - age / .3;
      if (effect.kind === 'abilityCast') {
        if (age < .24) label(effect.x, effect.y, 46 + (reduced ? 0 : age * 25), '', effect.color, 'sigil',
          undefined, [{ id: effect.abilityId }]);
      }
      if (effect.infusion || effect.kind === 'abilityCast' || effect.kind === 'stormArc') {
        if (glows.length < 8) glows.push({ ...effect, size: effect.heavy ? 112 : 76, alpha: fade * .54 });
      }
      if (effect.kind === 'abilityCast' || effect.kind === 'weaponImpact') continue;
      if (effect.kind === 'stormArc') {
        const bolt = track(effect, () => lightning(live, art, effect));
        bolt.node.material.opacity = fade * .8;
        continue;
      }
      const footprint = effect.kind === 'weaponSwing' || effect.shape === 'cone' ? effect :
        { ...effect, innerRadius: Math.max(0, effect.radius - 4) };
      const trail = track(effect, () => groundEffect(live, art, footprint, effect.color));
      const angle = effect.attackShape === 'slice' ? effect.angle + (age - .1) * 2.7 : effect.angle;
      trail.update({ ...effect, angle }, fade * .29, 1.24);
      if (effect.shape === 'circle') {
        const scale = .35 + age * 2.15;
        trail.node.scale.set(scale, 1, scale);
      }
    }
    for (const shot of game.projectiles) {
      const color = shot.color ?? DAMAGE_COLOR[shot.type] ?? '#ffe1ae';
      const { node, ball, pips } = track(shot, () => {
        const node = group(live);
        const r = shot.radius ?? 5;
        if (shot.weaponId) {
          weaponShot(node, m, shot, color, r);
          return { node };
        }
        if (shot.wallBounces > 0) {
          // A marble: a bright glass ball with a dark rim and a stripe, and one pip above it per bounce it has left.
          const ball = group(node);
          m(ball, 'round', '#1b1424', 0, r * 1.4, 0, r * 2.9, r * 2.9, r * 2.9);
          m(ball, 'round', color, 0, r * 1.4, 0, r * 2.5, r * 2.5, r * 2.5, 'glow');
          m(ball, 'box', '#ffffff', 0, r * 1.4, 0, r * 2.6, r * .55, r * 2.6, 'glow');
          m(ball, 'jewel', '#ffffff', r * .5, r * 2.2, r * .5, r * .8, r * .8, r * .8, 'glow');
          const pips = [0, 1, 2].map(i => m(node, 'jewel', '#fff3a0', (i - 1) * r * 1.2, r * 3.6, 0, r * .9, r * 1.1, r * .9, 'glow'));
          return { node, ball, pips };
        }
        m(node, 'disc', color, 0, .7, 0, r * 2, 1, r * 2, 'glow');
        m(node, 'jewel', color, 0, 4, 0, r * 1.65, r * 1.3, r * 1.27, 'glow');
        m(node, 'spike', color, -r * 1.6, 3.7, 0, r * 1.1, r * 3.35, r * 1.1, 'glow').rotation.z = Math.PI / 2;
        return { node };
      });
      node.position.set(shot.x, 0, shot.y);
      node.rotation.y = -(shot.angle ?? 0);
      if (ball) {
        ball.rotation.z = reduced ? 0 : -time * 9;
        const left = Math.max(0, (shot.wallBounces ?? 0) - (shot.bounces ?? 0));
        for (const [i, pip] of pips.entries()) pip.visible = i < left;
      }
      if (shot.shape === 'crescent') node.rotation.y += reduced ? 0 : time * 18;
      if ((shot.infusion || shot.type === 'MAGICAL' || shot.type === 'PURE') && glows.length < 8) {
        glows.push({ x: shot.x, y: shot.y, color, size: (shot.radius ?? 5) * 8, alpha: .46 });
      }
    }
    drawHalos(glows, glow);
    for (const bomb of game.bombs) {
      if (bomb.hp <= 0 || bomb.tell?.cancelled) continue;
      const { node, shell } = track(bomb, () => {
        const node = group(live);
        const shell = group(node);
        m(node, 'disc', '#3b2c3e', 0, .5, 0, 21, 1, 21);
        m(shell, 'round', '#534651', 0, bomb.mine ? 4 : 8, 0, 18, bomb.mine ? 8 : 17, 18);
        m(shell, 'jewel', '#ffce8b', 0, bomb.mine ? 8 : 17, 0, 4, 7, 4, 'glow');
        return { node, shell };
      });
      node.position.set(bomb.x, 0, bomb.y);
      shell.position.y = bomb.lift ?? 0;
    }
    for (const drop of game.drops) {
      const { node, gem, color, text } = track(drop, () => {
        const { color, text, definition } = dropColor(game.catalog, drop);
        const node = group(live);
        m(node, 'disc', '#393340', 0, .55, 0, 22, 1, 22);
        const gem = drop.kind === 'weapon' ? buildWeaponModel(node, art, definition, null, drop.quality).node :
          m(node, 'jewel', color, 0, 17, 0, 14, 19, 14, 'glow');
        if (drop.kind === 'weapon') gem.scale.setScalar(.65);
        return { node, gem, color, text };
      });
      node.position.set(drop.x, 0, drop.y);
      gem.position.y = 17 + Math.sin(time * 4 + drop.x) * 3;
      gem.rotation.y = time * 1.35;
      const equipment = drop.kind === 'weapon' || drop.kind === 'infusion';
      const icons = drop.kind === 'item' ? undefined : [{ id: drop.id }];
      const name = interaction?.drop === drop ? 'C · ' + text : equipment || !icons ? text : '';
      label(drop.x, drop.y, 32, name, color, 'sigil', undefined, icons);
    }
    const marker = game.echoMarker;
    if (marker?.screen === room.screen.id) {
      if (!echo) echo = m(live, 'jewel', '#bcdefa', 0, 0, 0, 15, 25, 15, 'glow');
      echo.visible = true;
      echo.position.set(marker.x, 17 + Math.sin(time * 4) * 3, marker.y);
      echo.rotation.y = time;
      label(marker.x, marker.y, 36, marker.amount + ' lost echoes', '#dbf1ff');
    } else if (echo) {
      echo.visible = false;
    }
    for (const word of words) {
      const age = clamp((time - word.born) / .8);
      label(word.x, word.y, reduced ? 35 : 30 + age * 25, word.label, word.color, 'word', 1 - age);
    }
    cues.update(game, time, reduced, label);
    movementFloor.update(game, time, reduced, label);
    movement.update(game, time, reduced, label);
    particles.update(time);
    fx.update(time);
    for (const [key, item] of active) {
      if (item.used) continue;
      if (item.dispose) item.dispose();
      else (item.node ?? item.root).removeFromParent();
      active.delete(key);
    }
  }

  return {
    scene, update, labels, emit,
    get resources() { return art.count; },
    // Number of live state marks (hidden tells, punish windows, auras, lamps, tethers) the scene is drawing.
    get marks() { return enemyState.count(); },
    dispose() {
      scene.traverse(node => {
        if (node.isLight) node.shadow?.dispose();
      });
      enemyState.dispose();
      art.dispose();
      active.clear();
      scene.clear();
    }
  };
}
