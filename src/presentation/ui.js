import { STAGE_TWO_NOTES, NPCS } from '../world/stage-two.js';
import { abilityCard, classCard } from './cards.js';
import { CARD_FRAMES } from './meta.js';
import { FORGE_LINE, JOURNAL_NOTES, OPENING_LINE } from '../world/story.js';
import { forgeOffers } from '../engine/forge.js';
import { SLOT_KEYS } from '../engine/game.js';
import { decodeJourney, journeySlot } from '../engine/journey-save.js';
import { drawIcon } from '../cards/icons.js';
import { createHUD, helpControls } from './hud.js';
import { abilityDetails, equipmentIcon, weaponDetails } from './hud-details.js';
import { createTooltip } from './hud-tooltip.js';
import { worldMap } from './map.js';

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

function button(text, act, primary = false) {
  const node = element('button', primary ? 'menu-button primary' : 'menu-button', text);
  node.type = 'button';
  node.addEventListener('click', act);
  return node;
}

function meter(className, label) {
  const bar = element('progress', className);
  bar.setAttribute('aria-label', label);
  return bar;
}

function updateMeter(bar, value, max) {
  if (bar.max !== max) bar.max = max;
  if (bar.value !== value) bar.value = value;
}

export function createUI(game, { arena, overlay, hud, location, notice, mapButton, journalButton, help,
  helpContent, audioSettings, combatGlow, meta, wake, slot = journeySlot() }) {
  const doc = arena.ownerDocument;
  const tooltip = createTooltip(doc, arena.parentElement);
  const hudView = createHUD(game, { hud, location, tooltip });
  mapButton?.addEventListener('click', () => game.openMap());
  journalButton?.addEventListener('click', () => game.openJournal());
  helpContent?.append(helpControls(doc));
  const popovers = [help, audioSettings].filter(Boolean);
  for (const [control, id, name] of [
    [mapButton, 'map', 'Map'], [journalButton, 'journal', 'Journal'], [audioSettings?.querySelector('summary'), 'audio', 'Audio'],
    [help?.querySelector('summary'), 'help', 'Help']
  ]) {
    if (control) control.replaceChildren(drawIcon(doc, id), doc.createTextNode(name));
  }
  for (const popover of popovers) {
    popover.addEventListener('toggle', () => {
      if (!popover.open) return;
      for (const other of popovers) if (other !== popover) other.open = false;
    });
  }
  if (help) {
    help.querySelector('summary')?.addEventListener('click', () => {
      if (!help.open && game.mode === 'playing') game.togglePause();
    });
    help.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      help.open = false;
      help.querySelector('summary')?.focus();
    });
  }
  doc.addEventListener('pointerdown', event => {
    if (help?.open && !help.contains(event.target)) help.open = false;
  });

  const bossBar = element('section', 'boss-bar');
  const bossName = element('strong', 'boss-name');
  const bossPhase = element('span', 'boss-phase');
  const bossMeter = meter('boss-meter', 'Boss health');
  const bossTrack = element('div', 'boss-track');
  bossTrack.append(bossMeter);
  bossBar.append(bossName, bossPhase, bossTrack);
  bossBar.hidden = true;
  arena.after(bossBar);

  let selectPage = 'title';
  let mapLayer = 'surface';
  let lastBoss;
  let bossTicks = [];
  let shownPhase = 0;
  let rewardNotice;

  function panel(title, subtitle, body, kind) {
    const content = element('div', 'panel panel-' + kind);
    const heading = element('h1', '', title);
    heading.id = 'overlay-title';
    content.append(heading);
    if (subtitle) content.append(element('p', 'panel-subtitle', subtitle));
    content.append(body);
    tooltip.hide();
    overlay.replaceChildren(content);
    overlay.dataset.screen = kind;
    overlay.setAttribute('aria-labelledby', heading.id);
    overlay.setAttribute('role', 'dialog');
    overlay.hidden = false;
    overlay.scrollTop = 0;
    overlay.querySelector('.primary, button:not(:disabled)')?.focus({ preventScroll: true });
  }

  function titleScreen() {
    const body = element('div', 'title-content');
    const actions = element('div', 'menu-actions');
    const saved = decodeJourney(slot.raw, game.world, game.catalog);
    const resume = button('Continue', () => {
      wake();
      if (!game.load(slot.raw)) titleScreen();
    }, Boolean(saved));
    resume.disabled = !saved;
    actions.append(resume, button('New journey', () => {
      wake();
      if (slot.exists) confirmNew();
      else selectClass();
    }, !saved), button('Cairn records', () => {
      selectPage = 'records';
      showRecords();
    }));
    body.append(actions);
    if (slot.exists && !saved) body.append(element('p', 'save-warning', 'This journey cannot be loaded.'));
    panel('Hollow Cairn', 'The moon broke. The stones still remember.', body, 'title');
  }

  function confirmNew() {
    const body = element('div', 'menu-actions');
    body.append(button('Keep journey', titleScreen, true), button('Replace journey', selectClass));
    panel('Begin again?', 'Choosing a new delver will replace the journey in this slot.', body, 'confirm');
  }

  function selectClass() {
    const body = element('div', 'select-content');
    const grid = element('div', 'class-grid');
    for (const hero of game.catalog.classes.list) {
      const abilities = hero.starting.map(id => game.catalog.abilities.get(id));
      grid.append(classCard(hero, abilities, () => {
        wake();
        meta.begin();
        game.start(hero.id);
      }));
    }
    body.append(grid, button('Back to title', () => {
      selectPage = 'title';
      titleScreen();
    }));
    panel('Choose your delver', 'Every delver can learn the sigils found below.', body, 'classes');
  }

  function showRecords(focusId) {
    const { record } = meta;
    const body = element('div', 'records-content');
    const figures = element('dl', 'record-grid');
    for (const [label, value] of [
      ['Journeys', record.journeys], ['Screens charted', record.bestVisited],
      ['Most defeats', record.bestKills], ['Mother Gumroot defeats', record.gumrootWins]
    ]) {
      const stat = element('div', 'record-stat');
      stat.append(element('dt', '', label), element('dd', '', value));
      figures.append(stat);
    }
    const frames = element('div', 'frame-grid');
    let selected;
    for (const frame of CARD_FRAMES) {
      const unlocked = record.unlocked.includes(frame.id);
      const equipped = record.frame === frame.id;
      const option = button(equipped ? 'Equipped' : unlocked ? 'Equip frame' : 'Locked', () => {
        if (meta.equipFrame(frame.id)) showRecords(frame.id);
      });
      option.disabled = !unlocked;
      option.setAttribute('aria-pressed', String(equipped));
      option.setAttribute('aria-label', frame.name + ' · ' + option.textContent);
      if (frame.id === focusId) selected = option;
      const tile = element('div', 'frame-option');
      tile.dataset.frame = frame.id;
      tile.append(element('strong', '', frame.name), element('span', '', frame.requirement), option);
      frames.append(tile);
    }
    body.append(figures, element('h2', 'frame-heading', 'Card frames'), frames, button('Back to title', () => {
      selectPage = 'title';
      titleScreen();
    }));
    panel('Cairn records', null, body, 'records');
    selected?.focus({ preventScroll: true });
  }

  function chooseLoot() {
    const ability = game.catalog.abilities.get(game.pendingDrop.id);
    const current = game.player.slots;
    const duplicate = current.findIndex(slot => slot?.id === ability.id);
    const previousLevel = game.player.learned.get(ability.id) ?? 0;
    const maxed = previousLevel >= ability.maxLevel;
    const level = Math.min(ability.maxLevel, previousLevel + 1);
    const firstEmpty = current.findIndex(slot => !slot);
    const previewSlot = duplicate >= 0 ? duplicate : firstEmpty;
    const previewAction = !maxed && previewSlot >= 0 ? () => game.resolveDrop(previewSlot) : undefined;
    const body = element('div', 'loot-content');
    const choices = element('div', 'loot-choices');
    const preview = abilityCard(ability, level, previewAction, meta.record.frame);
    for (const [index, slot] of current.entries()) {
      const label = !slot ? (previousLevel ? 'Equip at level ' + level : 'Learn in empty slot') : duplicate === index
        ? 'Upgrade to level ' + level : 'Replace ' + game.catalog.abilities.get(slot.id).name;
      const choice = button(SLOT_KEYS[index] + ' · ' + label, () => game.resolveDrop(index));
      choice.disabled = maxed || (duplicate >= 0 && duplicate !== index);
      choices.append(choice);
    }
    choices.append(button(maxed ? 'Take 20 echoes' : duplicate >= 0 ? 'Upgrade equipped sigil' : 'Keep in satchel',
      () => game.resolveDrop()));
    body.append(preview, choices);
    panel(previousLevel > 0 ? 'A familiar sigil' : 'Claim the sigil',
      maxed ? 'This sigil has reached its highest level.' : 'Choose a slot for ' + ability.name + ', or keep it in your satchel.', body, 'loot');
  }

  // The learned movements, always including the hero's own dash.
  function movementChoices(dash) {
    const options = game.movementOptions?.() ?? (game.movementAbilities.has('root-leap') ?
      [{ id: 'root-leap', name: 'Root Leap', description: 'Leap across marked chasms.', learned: true }] : []);
    const learned = options.filter(option => option.learned);
    if (!learned.some(option => option.id === 'class-dash' || option.id === dash.id)) {
      learned.unshift({ id: 'class-dash', name: dash.name, description: dash.description, learned: true });
    }
    return learned;
  }

  function restMenu() {
    const body = element('div', 'rest-content');
    const loadout = element('div', 'rest-slots');
    function fillSlots() {
      loadout.replaceChildren();
      for (const [index, equipped] of game.player.slots.entries()) {
        const label = element('label', 'rest-slot');
        const select = element('select', '');
        const empty = element('option', '', 'Empty slot');
        empty.value = '';
        select.append(empty);
        for (const [id, level] of game.player.learned) {
          const ability = game.catalog.abilities.get(id);
          const option = element('option', '', ability.name + ' · Lv ' + level);
          option.value = id;
          select.append(option);
        }
        select.value = equipped?.id ?? '';
        select.addEventListener('change', () => {
          if (!game.equipAbility(index, select.value || null)) return;
          const controls = [...loadout.children].map(label => label.children[1]);
          for (const [slotIndex, control] of controls.entries()) control.value = game.player.slots[slotIndex]?.id ?? '';
        });
        label.append(element('kbd', '', SLOT_KEYS[index]), select);
        loadout.append(label);
      }
    }
    fillSlots();
    const satchel = element('div', 'satchel-icons');
    for (const [id, level] of game.player.learned) {
      const ability = game.catalog.abilities.get(id);
      const icon = element('span', 'satchel-icon');
      icon.tabIndex = 0;
      icon.setAttribute('aria-label', ability.name + ', level ' + level);
      icon.append(drawIcon(doc, id));
      tooltip.bind(icon, () => abilityDetails(ability, level));
      satchel.append(icon);
    }
    const actions = element('div', 'menu-actions');
    actions.append(button('Leave Waycairn', () => game.togglePause(), true),
      button('Travel map', () => game.openMap()));
    body.append(element('h2', 'satchel-heading', 'Ability satchel'), satchel, loadout);
    const dash = game.player.definition.dash;
    const learned = movementChoices(dash);
    if (learned.length > 1) {
      const label = element('label', 'rest-slot');
      const select = element('select', '');
      const choices = element('div', 'satchel-icons');
      for (const { id, name, description } of learned) {
        const option = element('option', '', name);
        option.value = id;
        select.append(option);
        const icon = element('span', 'satchel-icon');
        icon.tabIndex = 0;
        icon.setAttribute('aria-label', name);
        icon.append(drawIcon(doc, id === 'class-dash' ? dash.id : id));
        tooltip.bind(icon, () => ({ title: name, description, meta: 'Space · Movement' }));
        choices.append(icon);
      }
      select.value = game.movementSkill;
      select.addEventListener('change', () => {
        if (game.equipMovement(select.value) === false) select.value = game.movementSkill;
      });
      label.append(element('span', '', 'Space'), select);
      body.append(element('h2', 'satchel-heading', 'Movement'), choices, label);
    }
    body.append(actions);
    panel('Waycairn', game.room.screen.name + ' · Health and flasks restored', body, 'rest');
  }

  function dialogueMenu() {
    const { node } = game.dialogue;
    const body = element('div', 'story-dialogue');
    const portrait = element('div', 'story-portrait');
    portrait.append(drawIcon(doc, node.icon));
    const content = element('div', 'story-dialogue-body');
    const replies = element('div', 'story-replies');
    node.replies.forEach(({ text }, index) => {
      const choice = button('', () => game.reply(index), index === 0);
      choice.append(element('kbd', '', String(index + 1)), element('span', '', text));
      replies.append(choice);
    });
    content.append(element('p', 'story-line', node.text), replies);
    body.append(portrait, content);
    panel(node.title, null, body, 'dialogue');
  }

  function journalMenu() {
    const body = element('div', 'journal-content');
    const entries = element('ol', 'journal-entries');
    for (const id of [...game.journal].reverse()) {
      const note = JOURNAL_NOTES[id] ?? STAGE_TWO_NOTES[id];
      const item = element('li', 'journal-entry');
      item.append(element('span', 'journal-source', note.source),
        element('h2', '', note.title), element('p', '', note.text));
      entries.append(item);
    }
    if (!game.journal.size) body.append(element('p', 'journal-empty', 'Examine a landmark or speak to Fennick to record what you learn.'));
    else body.append(entries);
    body.append(button('Close journal', () => game.openJournal(), true));
    panel('Journal', null, body, 'journal');
  }

  function forgeMenu(purchase, scrollTop = 0) {
    const body = element('div', 'forge-content');
    const upgrades = element('div', 'forge-upgrades');
    const abilities = element('div', 'forge-abilities');
    const funds = element('strong', 'forge-funds', game.echoes + ' echoes');
    const listing = element('div', 'forge-ability-list');
    listing.setAttribute('aria-label', 'Learned sigils');
    let focusOffer;
    for (const offer of forgeOffers(game)) {
      const isAbility = offer.kind === 'ability';
      const item = element('article', 'forge-offer');
      const detail = element('div', 'forge-offer-detail');
      const name = element('strong', '', offer.name);
      const summary = offer.kind === 'health' ? '+' + offer.amount + ' maximum health' :
        offer.kind === 'flask' ? 'Flask capacity and charges +1 · ' + game.flask.max + ' / ' + offer.limit :
        offer.kind === 'infusion' ? game.catalog.infusions.get(offer.infusion).description :
        offer.kind === 'reforge' ? '+3 armor' : 'Level ' + offer.level + (offer.capped ? ' · Maximum level' : ' → ' + offer.next);
      detail.append(name, element('span', '', summary));
      const action = button(offer.capped ? ({ reforge: 'Reforged', infusion: 'Applied' }[offer.kind] ?? 'At maximum') : 'Buy · ' + offer.cost + ' echoes', () => {
        const previousScroll = listing.scrollTop;
        if (game.buyForgeUpgrade(offer.id) && game.mode === 'shop') forgeMenu(offer, previousScroll);
      });
      action.dataset.offer = offer.id;
      action.disabled = Boolean(offer.capped) || offer.cost > game.echoes;
      action.setAttribute('aria-label', offer.name + ' · ' + action.textContent);
      if (purchase?.id === offer.id && !action.disabled) focusOffer = action;
      if (isAbility) {
        const icon = element('span', 'satchel-icon');
        icon.tabIndex = 0;
        icon.setAttribute('aria-label', offer.name + ' · Level ' + offer.level);
        icon.append(drawIcon(doc, offer.id));
        tooltip.bind(icon, () => abilityDetails(game.catalog.abilities.get(offer.id), offer.level));
        item.append(icon);
      }
      item.append(detail, action);
      (isAbility ? listing : upgrades).append(item);
    }
    const result = element('p', 'forge-result', purchase ?
      (purchase.kind === 'ability' ? purchase.name + ' reached level ' + purchase.next + '.' :
        purchase.kind === 'health' ? 'Maximum health increased by ' + purchase.amount + '.' :
        purchase.kind === 'reforge' ? purchase.name + ' reforged. Armor increased by 3.' : 'Flask capacity increased by one.') : '');
    result.setAttribute('role', 'status');
    const grid = element('div', 'forge-grid');
    abilities.append(element('h2', '', 'Ability sigils'), listing);
    grid.append(upgrades, abilities);
    body.append(funds, grid, result, button('Back to Fennick', () => game.togglePause(), true));
    panel('Kettle Forge', FORGE_LINE, body, 'shop');
    listing.scrollTop = scrollTop;
    focusOffer?.focus({ preventScroll: true });
  }

  function equipmentMenu() {
    const { drop, offer } = game.pendingEquipment;
    const { player } = game;
    const weaponSwap = drop.kind === 'weapon';
    const incoming = weaponSwap ? drop : player.weapon;
    const incomingInfusion = weaponSwap ? null : drop.id;
    const paid = offer && forgeOffers(game).find(item => item.id === offer);
    const body = element('div', 'equipment-preview');
    const comparison = element('div', 'equipment-comparison');
    for (const [title, equipment, id] of [
      ['Equipped', player.weapon, player.infusion], [weaponSwap ? 'On the ground' : 'After infusion', incoming, incomingInfusion]
    ]) {
      const details = weaponDetails(game, equipment, id);
      const item = element('article', 'equipment-card');
      const infuse = id && game.catalog.infusions.get(id);
      item.append(element('h2', '', title), equipmentIcon(doc, game.equippedWeapon(player, equipment), infuse),
        element('strong', '', details.title), element('small', '', details.meta), element('p', '', details.description));
      const stats = element('ul', '');
      for (const line of details.stats) stats.append(element('li', '', line));
      item.append(stats);
      if (details.next) item.append(element('p', 'equipment-detail', details.next));
      comparison.append(item);
    }
    const warning = player.infusion ?
      (weaponSwap ? 'Swapping destroys the ' : 'Applying this replaces the ') +
      game.catalog.infusions.get(player.infusion).name + ' infusion.' :
      weaponSwap ? 'Your equipped weapon will drop at this spot.' : 'This infusion lasts until you replace it or swap weapons.';
    const actions = element('div', 'menu-actions');
    const take = weaponSwap ? 'Take weapon' : paid ? 'Infuse · ' + paid.cost + ' echoes' : 'Apply infusion';
    actions.append(button(paid ? 'Back to forge' : 'Leave', () => game.resolveEquipment(false), true),
      button(take, () => game.resolveEquipment(true)));
    body.append(comparison, element('p', 'equipment-warning', warning), actions);
    panel(weaponSwap ? 'Compare weapons' : 'Confirm infusion', null, body, 'equipment');
  }

  function marketMenu() {
    const body = element('div', 'forge-content');
    const stock = element('div', 'market-stock');
    for (const offer of game.campaign.marketOffers(game.market)) {
      const definition = offer.kind === 'trade' ? { name: 'Fennick’s bellows',
        description: 'Receive 110 echoes. Fennick will have to raise his prices permanently.' } :
        game.catalog[offer.kind === 'relic' ? 'relics' : offer.kind === 'ability' ? 'abilities' : 'items'].get(offer.id);
      const item = element('article', 'forge-offer market-offer');
      const detail = element('div', 'forge-offer-detail');
      detail.append(element('strong', '', definition.name), element('p', '', definition.description));
      const action = button(offer.bought ? 'Unavailable' : offer.kind === 'trade' ? 'Trade' : 'Buy · ' + offer.cost + ' echoes', () => {
        if (game.campaign.buy(offer.id)) marketMenu();
      });
      action.disabled = offer.bought || game.echoes < offer.cost;
      item.append(drawIcon(doc, offer.id), detail, action);
      stock.append(item);
    }
    body.append(element('strong', 'forge-funds', game.echoes + ' echoes'), stock,
      button('Back', () => game.togglePause(), true));
    panel(NPCS[game.market].name, null, body, 'market');
  }

  function mapMenu(focusLayer = false) {
    const body = worldMap(game, { element, button, layer: mapLayer, switchLayer(layer) {
      mapLayer = layer;
      mapMenu(true);
    } });
    panel('Wayfarer’s map', null, body, 'map');
    if (focusLayer) overlay.querySelector('[data-map-layer="' + mapLayer + '"]')?.focus({ preventScroll: true });
  }

  function updateMode() {
    const { mode, player } = game;
    tooltip.hide();
    hud.hidden = !player || mode === 'select';
    location.hidden = hud.hidden;
    if (mapButton) mapButton.hidden = !['playing', 'map', 'rest'].includes(mode);
    if (journalButton) {
      journalButton.hidden = !game.canOpenJournal();
      journalButton.setAttribute('aria-expanded', String(mode === 'journal'));
    }
    if (mode === 'playing' && help) help.open = false;
    hud.inert = mode !== 'playing';
    arena.inert = mode !== 'playing';
    if (mode === 'playing') {
      overlay.hidden = true;
      arena.focus({ preventScroll: true });
    } else if (mode === 'select') {
      if (selectPage === 'classes') selectClass();
      else if (selectPage === 'records') showRecords();
      else titleScreen();
    } else if (mode === 'loot' && game.pendingDrop) {
      chooseLoot();
    } else if (mode === 'equipment' && game.pendingEquipment) {
      equipmentMenu();
    } else if (mode === 'paused') {
      const body = element('div', 'menu-actions');
      body.append(button('Resume', () => game.togglePause(), true), button('Return to title', () => {
        selectPage = 'title';
        game.save();
        game.select();
      }));
      if (combatGlow) {
        const glowButton = button(combatGlow.get() ? 'Combat glow on' : 'Combat glow off', () => {
          const next = !combatGlow.get();
          combatGlow.set(next);
          setText(glowButton, next ? 'Combat glow on' : 'Combat glow off');
          glowButton.setAttribute('aria-pressed', String(next));
        });
        glowButton.setAttribute('aria-pressed', String(combatGlow.get()));
        body.append(glowButton);
      }
      const content = element('div', 'pause-content');
      content.append(body, helpControls(doc));
      panel('Paused', game.room.screen.name + ' · ' + game.room.biome.name, content, 'paused');
    } else if (mode === 'dialogue') {
      dialogueMenu();
    } else if (mode === 'shop') {
      forgeMenu();
    } else if (mode === 'market') {
      marketMenu();
    } else if (mode === 'journal') {
      journalMenu();
    } else if (mode === 'rest') {
      restMenu();
    } else if (mode === 'map') {
      mapLayer = game.room.screen.layer;
      mapMenu();
    } else if (mode === 'dead' && player) {
      const body = element('div', 'menu-actions');
      const marker = game.echoMarker;
      body.append(button('Return to ' + game.world[game.checkpoint].name, () => game.respawn(), true));
      panel('The cairn calls', marker ? marker.amount + ' echoes remain in ' + game.world[marker.screen].name + '.' :
        'The Waycairn draws you back.', body, 'dead');
    }
    updateNotice();
  }

  function updateNotice() {
    const active = game.mode === 'playing' && game.room;
    const player = game.player;
    const nearbyDrop = active && player && game.drops.find(drop => ['item', 'relic'].includes(drop.kind) &&
      Math.hypot(drop.x - player.x, drop.y - player.y) <= 94);
    const item = nearbyDrop && (nearbyDrop.kind === 'relic' ? game.catalog.relics : game.catalog.items).get(nearbyDrop.id);
    const interaction = active && game.nearbyInteraction();
    const opening = active && game.opening && game.room.screen.id === game.startScreen && game.time < 5;
    const drink = active && player.drinking > 0;
    const sealed = active && game.room.sealed;
    const reward = active && rewardNotice?.until > game.time;
    notice.hidden = !(interaction || opening || item || drink || sealed || reward);
    if (drink) {
      setText(notice, 'Drinking…');
    } else if (reward) {
      setText(notice, rewardNotice.text + (interaction && !interaction.locked ? ' · C ' + interaction.label : ''));
    } else if (opening) {
      setText(notice, OPENING_LINE + '  WASD move · Mouse attack · C rest');
    } else if (interaction) {
      setText(notice, (interaction.locked ? '' : 'C · ') + interaction.label);
    } else if (item) {
      setText(notice, item.name + ' · ' + item.description);
    } else if (sealed) {
      setText(notice, 'The passages are sealed');
    }
  }

  function updateBoss() {
    const boss = game.room?.enemies.find(enemy => enemy.hp > 0 &&
      (enemy.storyFight === 'widow' || (game.room.boss && (enemy.isBoss || enemy.definition.boss))));
    bossBar.hidden = !boss || !['playing', 'paused'].includes(game.mode);
    if (!boss) return;
    if (lastBoss !== boss) {
      lastBoss = boss;
      bossName.textContent = boss.definition.name;
      bossTicks = (boss.definition.phases ?? []).map(phase => {
        const tick = element('span', 'boss-tick');
        tick.style.left = 100 * phase.below + '%';
        return tick;
      });
      bossTrack.replaceChildren(bossMeter, ...bossTicks);
      shownPhase = 0;
      bossBar.dataset.beat = '';
    }
    const phase = boss.bossState?.phase ?? boss.phase ?? 0;
    const open = game.time < boss.openUntil;
    for (const [index, tick] of bossTicks.entries()) {
      const className = index < phase ? 'boss-tick reached' : 'boss-tick';
      if (tick.className !== className) tick.className = className;
    }
    // Alternating the value restarts the pulse on every new phase.
    if (phase !== shownPhase) bossBar.dataset.beat = phase > shownPhase ? (phase % 2 ? 'a' : 'b') : '';
    shownPhase = phase;
    bossBar.dataset.open = open ? 'yes' : '';
    setText(bossPhase, 'Phase ' + (phase + 1) + (bossTicks.length ? ' of ' + (bossTicks.length + 1) : '') +
      (open ? ' · Open' : ''));
    updateMeter(bossMeter, Math.max(0, boss.hp), boss.maxHp);
  }

  game.on('campaignNotice', ({ text }) => {
    rewardNotice = { until: game.time + 5, text };
  });
  game.on('movementUnlock', ({ name, shard }) => {
    rewardNotice = { until: game.time + 6, text: (shard ? 'Moon shard recovered · ' : '') + name + ' learned' };
  });
  game.on('mode', updateMode);
  game.on('start', () => { rewardNotice = undefined; });
  for (const event of ['clear', 'loadout', 'pickup']) game.on(event, updateNotice);
  game.on('room', ({ room, firstRegion }) => {
    meta.chart(game.visited.size);
    if (firstRegion) mapLayer = room.screen.layer;
    updateNotice();
  });
  game.on('kill', ({ target }) => {
    if (target.definition?.id !== 'mother-gumroot') return;
    meta.defeatGumroot();
    rewardNotice = { until: game.time + 4, text: 'Mother Gumroot felled · Jam Heart claimed' };
  });
  game.on('pickup', ({ drop }) => {
    const registry = { item: game.catalog.items, weapon: game.catalog.weapons, infusion: game.catalog.infusions }[drop.kind];
    if (!registry) return;
    const item = registry.get(drop.id);
    if (item.description) rewardNotice = { until: game.time + 3, text: item.name + ' · ' + item.description };
  });
  game.on('echoRecovery', ({ amount }) => {
    rewardNotice = { until: game.time + 2.4, text: 'Recovered ' + amount + ' echoes' };
  });
  game.on('save', ({ snapshot }) => meta.noteKills(snapshot.kills));
  arena.tabIndex = -1;
  updateMode();

  return {
    back() {
      selectPage = 'title';
      titleScreen();
    },
    portrait: hudView.portrait,
    deny: hudView.deny,
    closePopover() {
      const open = popovers.find(popover => popover.open);
      if (!open) return false;
      open.open = false;
      open.querySelector('summary')?.focus();
      return true;
    },
    draw() {
      updateBoss();
      updateNotice();
      hudView.draw();
    }
  };
}
