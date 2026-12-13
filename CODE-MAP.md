# Code map

Schema aggiornato sulla struttura attuale del progetto. Le funzioni elencate sono le funzioni pubbliche o i metodi principali; i piccoli callback inline dei template Vue non sono riportati.

```mermaid
flowchart LR
  subgraph UI[Vue UI]
    app["src/App.vue"]
    main["src/main.ts"]
    router["src/router/index.ts<br/>scrollBehavior"]
    home["src/views/HomeView.vue<br/>startNew<br/>continueMostRecent<br/>handleLoadSave<br/>advanceCompletedHero<br/>handleAdventureFileUpload"]
    creation["src/views/CharacterCreationView.vue<br/>wait<br/>rollValue<br/>valueFor<br/>activeRollTargets<br/>requestRoll<br/>confirmReroll<br/>dismissRerollNotice<br/>toggleDiscipline<br/>disciplineMark<br/>beginAdventure"]
    adventure["src/views/AdventureView.vue<br/>openSaveModal<br/>openLoadModal<br/>handleSaveNew<br/>handleOverwriteSave<br/>handleLoadSave<br/>returnToMenu"]
    sheet["src/views/CharacterSheetView.vue<br/>itemName"]
    header["src/components/AppHeader.vue<br/>goHome<br/>goSheet<br/>goAdventure"]
    summary["src/components/CharacterSummaryBar.vue"]
    combatPanel["src/components/CombatPanel.vue"]
    dicePanel["src/components/DicePanel.vue"]
    illustration["src/components/IllustrationPlaceholder.vue<br/>illustrationSource<br/>markUnavailable"]
    interaction["src/components/InteractionRenderer.vue<br/>chooseOption<br/>itemName<br/>canConfirmChoice<br/>confirmChoice"]
    inventoryPanel["src/components/InventoryPanel.vue<br/>itemName<br/>itemDesc<br/>isArmor<br/>isPotion<br/>isWorn"]
    saveModal["src/components/SaveLoadModal.vue<br/>formatTime<br/>handleSaveNew"]
  end

  subgraph State[Application state]
    store["src/stores/gameStore.ts<br/>initAdventures<br/>startNewAdventure<br/>chooseOption<br/>resolveInteraction<br/>resolveDiceCheck<br/>fightRound<br/>evadeCombat<br/>saveToSlot<br/>loadSave<br/>deleteSave<br/>exitToMenu"]
    types["src/types/game.ts<br/>domain types and contracts"]
    storage["src/services/storage.ts<br/>listSaves<br/>getSave<br/>saveGame<br/>deleteSave<br/>markCharacterPermanentlyDead<br/>canRestoreSave<br/>listCustomAdventures<br/>saveCustomAdventure<br/>clearAll"]
  end

  subgraph Engine[Game engine]
    gameEngine["src/engine/gameEngine.ts<br/>startAdventure<br/>getCurrentNode<br/>canGoBack<br/>goBack<br/>getEvaluatedChoices<br/>getInteractionOptions<br/>chooseOption<br/>resolveInteraction<br/>resolveNodeDiceCheck<br/>fightCombatRound<br/>evadeCombat<br/>addItem<br/>removeItem<br/>equipItem<br/>unequipItem<br/>consumePotion<br/>consumeMeal<br/>saveToSlot<br/>loadFromSave"]
    character["src/engine/characterCreation.ts<br/>createBook1Character<br/>completeAdventureForCharacter<br/>prepareCharacterForNextAdventure"]
    combat["src/engine/combat.ts<br/>computeEffectiveCombatSkill<br/>initCombatState<br/>canEvadeCombat<br/>resolveCombatRound<br/>evadeCombatRound<br/>applyEnemyMindblast"]
    combatTable["src/engine/combatResultsTable.ts<br/>getCombatRatioColumn<br/>lookupCombatResultsTable"]
    conditions["src/engine/conditions.ts<br/>evaluateCondition<br/>evaluateConditions"]
    effects["src/engine/effects.ts<br/>applyEffect<br/>applyEffects"]
    inventory["src/engine/inventory.ts<br/>cloneCharacter<br/>resolveItemDef<br/>getBackpackArticleCount<br/>hasItemInInventory<br/>listInventoryAtLocation<br/>canCarryItem<br/>addItemAtLocation<br/>removeItemAtLocation<br/>clearInventoryLocations<br/>addItemToCharacter<br/>equipSpecialOrArmor<br/>unequipItem<br/>removeItemFromCharacter<br/>transferBackpackToSpecial<br/>consumeMealFromInventory<br/>consumePotionFromInventory"]
  end

  subgraph Content[Adventure data and loading]
    rules["src/data/book1Rules.ts<br/>createEmptyInventory<br/>getNextRank<br/>catalogs and Book 1 rules"]
    adventures["src/data/adventures.ts<br/>loadStoredCustomAdventures<br/>fetchDevSourceAdventures<br/>listAdventureSummaries"]
    loader["src/services/adventureLoader.ts<br/>validateAdventure<br/>parseAdventureJson<br/>summarizeAdventure"]
    dice["src/services/dice.ts<br/>DiceService.rollDie<br/>DiceService.rollRandomTable<br/>getHistory<br/>getLastRoll<br/>clearHistory<br/>createSequenceRng<br/>createOutcomeRng"]
  end

  subgraph Import[Import and sourcebook pipeline]
    cli["tools/importer/cli.ts<br/>main"]
    html["tools/importer/htmlImporter.ts<br/>decodeEntities<br/>stripTags<br/>toSemanticChoiceLabel<br/>extractMainTextBlock<br/>extractMetadataFromHtml<br/>parseDisciplinesHtml<br/>parseSectionHtml<br/>LocalHtmlDirectoryImporter.importFromLocal"]
    importTypes["tools/importer/types.ts<br/>SourceImporter contracts"]
    parser["tools/parse_sourcebook.py<br/>parse_section<br/>event_to_effect<br/>item_location<br/>build_item_interactions<br/>extract_item_events<br/>extract_item_acquisitions<br/>parse_reference_page<br/>parse_book<br/>main"]
    normalizer["tools/normalize_adventure.py<br/>clean_prose<br/>normalize_interaction<br/>normalize_item_acquisitions<br/>semanticize_choice_label<br/>extract_choice_conditions<br/>normalize_node<br/>normalize_adventure<br/>main"]
    draft["sourceBook/sourceJson/<br/>flight-from-the-dark.draft.json"]
    semantic["sourceBook/sourceJson/<br/>flight-from-the-dark.semantic.json"]
  end

  main --> app
  main --> router
  router --> home
  router --> creation
  router --> adventure
  router --> sheet
  app --> header
  app --> store
  home --> store
  creation --> store
  creation --> character
  creation --> dice
  adventure --> store
  adventure --> summary
  adventure --> combatPanel
  adventure --> dicePanel
  adventure --> illustration
  adventure --> interaction
  adventure --> inventoryPanel
  adventure --> saveModal
  sheet --> store
  header --> store

  store --> gameEngine
  store --> storage
  store --> loader
  store --> dice
  store --> adventures
  store --> character
  gameEngine --> character
  gameEngine --> conditions
  gameEngine --> effects
  gameEngine --> combat
  gameEngine --> inventory
  gameEngine --> storage
  character --> inventory
  character --> dice
  combat --> combatTable
  combat --> inventory
  conditions --> inventory
  effects --> combat
  effects --> inventory
  effects --> rules
  inventory --> rules
  adventures --> loader
  adventures --> storage
  loader --> types
  storage --> types
  dice --> types
  gameEngine --> types
  character --> types
  combat --> types
  conditions --> types
  effects --> types
  inventory --> types
  rules --> types

  cli --> html
  cli --> importTypes
  html --> importTypes
  html --> types
  parser --> draft
  normalizer --> draft
  normalizer --> semantic
  semantic -. loaded at runtime .-> loader
```

## Lettura rapida

- `src/stores/gameStore.ts` è il coordinatore tra UI, motore, salvataggi e caricamento avventure.
- `src/engine/gameEngine.ts` gestisce la macchina a stati: nodi, scelte, interazioni, combattimento, dadi, effetti e finali.
- `src/engine/inventory.ts`, `conditions.ts` ed `effects.ts` sono il nucleo delle regole automatiche per oggetti e conseguenze.
- `tools/parse_sourcebook.py` trasforma l’XHTML originale in un draft arricchito; `tools/normalize_adventure.py` lo rende più vicino al formato consumato dal gioco.
- `src/services/adventureLoader.ts` è il confine di sicurezza tra JSON importato e applicazione.
- Le viste Vue orchestrano la presentazione; i componenti sotto `src/components/` rendono le singole parti della sessione.
