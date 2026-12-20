# Chronicle Engine

Chronicle Engine is a mobile-first Vue 3 and TypeScript gamebook runtime. Book rules and runtime state are separate from Vue, and adventures are loaded as semantic JSON.

## Features

- Book 1 character creation with Standard or Hard mode, randomized Combat Skill and Endurance, five Kai Disciplines, Weaponskill, Gold Crowns, and the starting equipment table.
- Action Chart inventory split across weapons, backpack, worn equipment, hand-carried items, Special Items, Meals, and the belt pouch.
- Reusable condition/effect evaluation, story flags, random checks, Combat Results Table combat, evasion, death, save/load, and adventure completion.
- Persistent browser save slots and cross-adventure character progression.
- Local XHTML folder, multi-file, ZIP, and EPUB imports parsed in a Web Worker.
- Development-only loading of local adventure data and illustrations. Sourcebook files are not included in production bundles.

## Setup and commands

Requires Node.js 26 (see `.nvmrc`) and npm 10+.

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## GitHub Pages deployment

The repository includes `.github/workflows/deploy-pages.yml`. It runs typecheck, tests, production
build, and a source-content guard before publishing `dist/` through GitHub Pages.

To publish the application:

1. Push the repository to GitHub with the default branch named `main`.
2. In **Settings → Pages**, select **GitHub Actions** as the source.
3. Push to `main` or run **Deploy to GitHub Pages** manually from the Actions tab.
4. Open the Pages URL shown in the workflow environment.

The Vite build uses a relative base and hash routing, so it works as a project site under
`/<repository-name>/`. The production build does not load the development-only sourcebook
middleware.

### Private test content

The public Pages build intentionally contains no sourcebook-derived text, JSON, or illustrations.
Generate the semantic JSON locally with `npm run parse:book1`, then import that file in the browser
using **Import JSON**. This keeps the test book on the device instead of distributing it through
the public site.

The **Import a local XHTML adventure** controls also accept numbered XHTML/HTML files, a folder,
ZIP, or EPUB. EPUB spine order is respected. The selected files are parsed locally in a Web Worker;
they are not uploaded. The semantic adventure and referenced raster images are stored in the
browser's IndexedDB and are available after reload. Imports require IndexedDB support.

Browser imports are limited to 128 MiB compressed archives, 64 MiB per extracted file, 256 MiB
total imported content, and 10,000 files. Numbered sections are turned into playable nodes;
reference and front-matter pages are skipped. Choices, discipline and Gold conditions, combat,
random-table ranges, common inventory actions, and local illustrations are translated into the
runtime schema. Unsupported or incomplete details are reported as import warnings for review.
Only PNG, JPEG, GIF, and WebP illustrations are retained; external assets are never fetched.

GitHub Pages is public by default. A truly private Pages site requires GitHub Enterprise Cloud;
a private repository alone does not make the published site private. Do not publish source-derived
content unless its license permits redistribution.

## Sourcebook data workflow and licensing

Keep all source XHTML, extracted draft JSON, normalized adventure JSON, and illustrations under `sourceBook/`. Do not copy these files into `src/`, `public/`, `content/`, or a deployment bundle unless the relevant license explicitly permits it.

Regenerate both Book 1 JSON files in order with one command:

```bash
npm run parse:book1
```

This runs the existing `tools/parse_sourcebook.py` over the local XHTML directory, writes `flight-from-the-dark.draft.json`, then runs `tools/normalize_adventure.py` to always refresh `flight-from-the-dark.semantic.json`. The runtime never reads the draft file. In development, the Vite-only middleware loads files ending in `.semantic.json` from `sourceBook/sourceJson/`; malformed semantic JSON is reported as an error instead of being silently skipped.

The sourcebook data stays local under `sourceBook/` and is not copied into the production bundle. The Vite middleware is registered only during development. A production/GitHub Pages build can use synthetic adventures or user-provided JSON through **Import JSON**; publish source-derived data only after resolving its licensing.

See [CONTENT-LICENSE.md](./CONTENT-LICENSE.md) before sharing or publishing any derived content.

## Data model and extension points

The typed domain model is in `src/types/game.ts`. It keeps these layers distinct:

1. Raw XHTML and source illustrations in `sourceBook/`.
2. Draft JSON produced by `tools/parse_sourcebook.py`.
3. Normalized semantic adventures produced by `tools/normalize_adventure.py`.
4. Runtime rules and entities in `src/data/book1Rules.ts` and state transitions in `src/engine/`.
5. Local browser source adapters and semantic conversion in `src/services/browserImport/`.
6. Vue presentation in `src/views/` and `src/components/`.

An adventure is a map of semantic node IDs, with narrative text and explicit choices:

```json
{
  "id": "sample-adventure",
  "title": "Sample Adventure",
  "version": "1.0.0",
  "summary": "A synthetic example.",
  "startingNode": "forest-path",
  "nodes": {
    "forest-path": {
      "id": "forest-path",
      "title": "The Forest Path",
      "text": ["A track winds between the trees."],
      "illustrations": [
        {
          "asset": "ill1.png",
          "name": "Illustration I",
          "category": "primary"
        }
      ],
      "choices": [
        {
          "id": "follow-tracks",
          "label": "Follow the tracks",
          "target": "old-bridge",
          "conditions": [{ "type": "hasDiscipline", "disciplineId": "tracking" }]
        }
      ]
    },
    "old-bridge": {
      "id": "old-bridge",
      "title": "The Old Bridge",
      "text": ["The bridge creaks in the wind."],
      "choices": [],
      "automaticEffects": [{ "type": "setFlag", "flag": "bridgeSeen" }]
    }
  }
}
```

### Rules and entities

- `ItemDefinition` describes a reusable item, its category, and carrying location. `Inventory` stores item IDs in their Action Chart locations; add new definitions to `BOOK1_ITEMS` or an adventure's `items` catalog.
- `DisciplineDefinition` describes each Kai Discipline as data. Story choices use discipline conditions; passive and combat rules are resolved in engine helpers rather than Vue components.
- `Condition` supports item/disciplines, Endurance, Gold, story flags, combat state, completed adventures, and random-roll ranges.
- `Effect` supports inventory changes, Meal and Healing Potion consumption, stats, Gold, flags, combat/evasion, and adventure/death outcomes. Add effect behavior in `src/engine/effects.ts`.
- `InventoryLocation` keeps item mutations tied to weapons, worn slots, backpack, Special Items, and the belt pouch. Capacity and location checks run in the inventory/effect engine; Vue components do not mutate inventory directly.
- `CombatEncounter` and `EnemyDefinition` define an encounter. `src/engine/combat.ts` applies the random number and Combat Results tables, discipline bonuses, death checks, and book-rule evasion.
- `Progression` records completed adventures, unlocked ranks, and additional Discipline selections. `prepareCharacterForNextAdventure` validates and applies the next Discipline.

Choice conditions are all required. Effects are applied in order. Story-node IDs and all asset metadata remain semantic. Python extraction/normalization tools and browser import code both produce the runtime adventure schema; view components only present it. Source references are internal metadata and should not be rendered as player-facing page directions.

Each normalized story node uses three item-action fields: `effects` are high-confidence automatic effects applied on entry; `interactions` are player decisions that must be resolved before story progression; and `itemEvents` are the parser audit trail, retained for debugging and never rendered to players. `reviewFlags` remain review metadata. No separate `actions` representation is introduced. `InteractionRenderer.vue` displays `itemChoice` and `itemSelection` prompts; the engine validates selections, applies their effects atomically, and blocks navigation until each interaction is resolved. Unresolved amounts are not guessed: Gold rewards can be explicitly entered when the parsed amount is unknown, and invalid resolutions leave the interaction open with an error.

Interaction state, pending interactions, and the last confirmation are included in local saves so a reload can resume safely. The shared Python location rules live in `tools/item_rules.py`; the runtime catalog in `src/data/book1Rules.ts` follows the same mapping and inventory mutations validate against it. `actionChart` metadata is preserved from parser events into normalized effects. Legacy `itemAcquisitions` remains a fallback only when a draft has no parsed effects; it no longer replaces or drops current parser effects. To support another item, add its alias and carrying location in the Python rules and its typed definition in `src/data/book1Rules.ts`. The Adventure screen's Back control reverses in-memory gameplay steps for debugging; it is unavailable after Hard-mode death and does not create a save checkpoint.

## Tests and project layout

```text
src/
  components/    # Story, Action Chart, combat, dice, save/load UI
  data/          # Book 1 entities, rules, and adventure discovery
  engine/        # Character, inventory, conditions, effects, combat, navigation
  services/      # Dice, browser persistence, adventure validation
  stores/        # Pinia UI/runtime coordination
  types/         # Domain model
  views/         # Home, character creation, adventure, Action Chart
  styles/        # Mobile-first theme and layout
tools/
  parse_sourcebook.py
  normalize_adventure.py
  item_rules.py
src/services/browserImport/  # Local file adapters, EPUB/ZIP handling, worker parser, IndexedDB
tests/           # Synthetic rules and runtime tests
```
