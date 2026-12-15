# Ability cards

Load `src/cards/cards.css` from your HTML and import `renderAbilityCard` from `src/cards/index.js`. The renderer creates original card art from CSS and the ability glyph.

```html
<link rel="stylesheet" href="./src/cards/cards.css">
```

```js
import { renderAbilityCard } from './src/cards/index.js';

const card = renderAbilityCard({
  id: 'needle-rush',
  name: 'Needle Rush',
  icon: '➶',
  type: 'PHYSICAL',
  rarity: 'rare',
  cooldown: 5.8,
  description: 'Throw three needles that slow enemies.'
}, {
  reveal: true,
  level: 2,
  onSelect: (ability) => chooseAbility(ability.id)
});
dropTray.append(card);
```

- `type` or `damageType` takes `physical`, `magical`, or `pure` in any case. Use `null` for utility abilities. `rarity` takes `common`, `uncommon`, `rare`, `epic`, or `legendary`, with common as the default. Labels accompany the colors and gems.
- `cooldown` is the displayed ability cooldown in seconds. Pass the resolved definition if upgrades change it. `level` is an optional positive integer. Names and descriptions are inserted as plain text.
- `onSelect` opts into a native button that works with keyboard and pointer. Without a callback, the card is an `article`. The optional `document` lets the caller provide a DOM from another realm or a test double.
- `reveal: true` plays the drop animation when the card is mounted. Render a new card for each new drop. Pass `tilt: false` to disable pointer tilt. The stylesheet honors the user's reduced-motion setting.
- Set `--ability-card-width` on the card or an ancestor to change the maximum width from `17rem`. Cards fill the available width up to that maximum.

Run `node --test tests/audio-cards.test.mjs` from the project root.
