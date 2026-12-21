import 'fake-indexeddb/auto';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { sourceBundleFromEpub } from '../src/services/browserImport/epubAdapter';
import {
  getLocalImportAsset,
  listLocalImports,
  saveLocalImport,
} from '../src/services/browserImport/localImportStorage';
import { parseSourceBundle } from '../src/services/browserImport/semanticParser';
import {
  normalizeSourcePath,
  sourceBundleFromFiles,
  type SourceBundle,
  type SourceFile,
} from '../src/services/browserImport/sourceBundle';
import { sourceBundleFromZip } from '../src/services/browserImport/zipAdapter';

describe('browser source import', () => {
  it('ignores EPUB editorial notes and keeps unlinked endings as narrative', async () => {
    const parsed = await parseSourceBundle({ sourceType: 'epub', files: [
      sourceFile('OEBPS/sect1.html', '<html><head><title>Test: 1</title></head><body><h3>1</h3><p class="choice"><a href="sect2.html">Turn to 2</a>.</p><div id="footnotes"><p>Choose <a href="sect3.html">section 3</a> instead.</p></div></body></html>'),
      sourceFile('OEBPS/sect2.html', '<html><body><h3>2</h3><p class="choice">Your mission ends here.</p></body></html>'),
      sourceFile('OEBPS/sect3.html', '<html><body><h3>3</h3><p>Unused.</p></body></html>'),
    ] });
    expect(parsed.adventure.nodes['section-1'].choices).toHaveLength(1);
    expect(parsed.adventure.nodes['section-2'].text).toEqual(['Your mission ends here.']);
    expect(parsed.warnings.some((warning) => warning.code === 'UNRESOLVED_CHOICE_TARGET')).toBe(false);
  });
  it('ignores the editorial footnote in Flight from the Dark EPUB section 349', async () => {
    const result = await parseSourceBundle({ sourceType: 'epub', files: [
      sourceFile('OEBPS/sect349.html', '<html><head><title>Flight from the Dark: 349</title></head><body><div id="body"><h3>349</h3><p>You thank him, place the chain around your neck, and slip the Crystal Star<sup>4</sup> inside your shirt. (Remember to mark this on your Action Chart.)</p><p class="choice"><a href="sect293.html">Turn to 293</a>.</p><div id="footnotes"><p>[4] Later books assume that you keep the Crystal Star Pendant. You may decide whether or not to keep the Pendant.</p></div></div></body></html>'),
      sourceFile('OEBPS/sect293.html', '<html><body><h3>293</h3><p>Continue.</p></body></html>'),
    ] });
    const node = result.adventure.nodes['section-349'];
    expect(node.effects).toContainEqual({ type: 'addItem', itemId: 'crystal-star-pendant', quantity: 1, location: 'specialItems', actionChart: true });
    expect(node.interactions).toEqual([]);
    expect(node.text.join(' ')).not.toContain('Later books assume');
  });
  it('preserves sequential opponents and paired combat entries', async () => {
    const result = await parseSourceBundle({ sourceType: 'files', files: [
      sourceFile('sect1.htm', '<html><body><div class="maintext"><h3>1</h3><p>You must fight them one at a time.</p><p class="combat">Giak 1: COMBAT SKILL 13 ENDURANCE 10</p><p class="combat">Giak 2: COMBAT SKILL 12 ENDURANCE 10</p><p class="choice">If you win, <a href="sect2.htm">turn to 2</a>.</p></div></body></html>'),
      sourceFile('sect2.htm', '<html><body><div class="maintext"><h3>2</h3><p>You must fight the guards two at a time.</p><p class="combat">Guards 1 and 2: COMBAT SKILL 20 ENDURANCE 32</p><p class="combat">Guards 3 and 4: COMBAT SKILL 18 ENDURANCE 32</p><p>If you lose any ENDURANCE points, turn immediately to 1.</p><p class="choice">If you win, <a href="sect1.htm">turn to 1</a>.</p></div></body></html>'),
    ] });
    expect(result.adventure.nodes['section-1'].combat).toMatchObject({
      groupSize: 1,
      subsequentEnemies: [{ name: 'Giak 2', combatSkill: 12, endurance: 10 }],
    });
    expect(result.adventure.nodes['section-2'].combat).toMatchObject({
      groupSize: 2,
      subsequentEnemies: [{ name: 'Guards 3 and 4', combatSkill: 18, endurance: 32 }],
      specialRules: [expect.stringContaining('lose any ENDURANCE')],
    });
  });
  it('parses sections, choices, combat, and image references without network access', async () => {
    const result = await parseSourceBundle({
      sourceType: 'folder',
      files: [
        sourceFile(
          'book/sect1.xhtml',
          `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Synthetic Realm</title></head><body><header><h1>Synthetic Realm</h1></header><div class="maintext table-responsive"><h3>1</h3><p>You find a warhammer.</p><p class="choice">If you have the Kai Discipline of Tracking, <a href="sect2.xhtml">turn to 2</a>.</p><img src="../images/bridge.png" alt="Stone bridge" /></div></body></html>`,
        ),
        sourceFile(
          'book/sect2.xhtml',
          `<html xmlns="http://www.w3.org/1999/xhtml"><body><div class="maintext"><h3>2</h3><p class="combat">Stone Warden: COMBAT SKILL 13 ENDURANCE 15</p><p class="choice">If you defeat it, <a href="sect3.xhtml">turn to 3</a>.</p></div></body></html>`,
        ),
        sourceFile(
          'book/sect3.xhtml',
          `<html xmlns="http://www.w3.org/1999/xhtml"><body><div class="maintext"><h3>3</h3><p>Your adventure ends here.</p></div></body></html>`,
        ),
        binarySourceFile('images/bridge.png', 'image/png', [137, 80, 78, 71]),
      ],
    });

    expect(result.adventure.title).toBe('Synthetic Realm');
    expect(result.adventure.startingNode).toBe('section-1');
    expect(result.adventure.nodes['section-1']).toMatchObject({
      choices: [
        {
          target: 'section-2',
          conditions: [{ type: 'hasDiscipline', disciplineId: 'tracking' }],
        },
      ],
      effects: [
        { type: 'addItem', itemId: 'warhammer', location: 'weapons' },
      ],
      illustrations: [{ asset: 'local:images/bridge.png', alt: 'Stone bridge' }],
    });
    expect(result.adventure.nodes['section-2'].combat).toMatchObject({
      enemy: { name: 'Stone Warden', combatSkill: 13, endurance: 15 },
      victoryTarget: 'section-3',
    });
    expect(result.assets).toHaveLength(1);
    expect(result.assets[0]).toMatchObject({
      path: 'images/bridge.png',
      mimeType: 'image/png',
    });
  });

  it('uses title-page metadata and the shared book rule-profile mapping', async () => {
    const result = await parseSourceBundle({
      sourceType: 'folder',
      files: [
        sourceFile(
          'lw/07castle/title.htm',
          '<html><head><title>Castle of Chaos: Title Page</title></head><body><header><h1>Castle of Chaos</h1><h2>Joe Dever and Gary Chalk</h2></header></body></html>',
        ),
        sourceFile(
          'lw/07castle/sect1.htm',
          '<html><body><div class="maintext table-responsive"><h3>1</h3><p>A dark hall surrounds you.</p><p class="choice">Continue, <a href="sect2.htm">turn to 2</a>.</p></div></body></html>',
        ),
        sourceFile(
          'lw/07castle/sect2.htm',
          '<html><body><div class="maintext table-responsive"><h3>2</h3><p>Mindblast cannot affect this enemy because it is immune to Mindblast.</p><p>Chaos Lord: COMBAT SKILL 16 ENDURANCE 18</p><p class="choice">Defeat it, <a href="sect3.htm">turn to 3</a>.</p></div></body></html>',
        ),
        sourceFile(
          'lw/07castle/sect3.htm',
          '<html><body><div class="maintext table-responsive"><h3>3</h3><p>Your adventure ends here.</p></div></body></html>',
        ),
      ],
    });

    expect(result.adventure).toMatchObject({
      title: 'Castle of Chaos',
      author: 'Joe Dever and Gary Chalk',
      series: 'lone-wolf',
      bookNumber: 7,
      ruleProfileId: 'lone-wolf-magnakai',
    });
    expect(result.adventure.nodes['section-2'].combat).toMatchObject({
      victoryTarget: 'section-3',
      enemy: { immunities: ['mindblast'] },
    });
  });

  it('creates a numbered puzzle from the sourcebook footnotes without making it a normal choice', async () => {
    const result = await parseSourceBundle({
      sourceType: 'folder',
      files: [
        sourceFile(
          'footnotz.htm',
          '<html><body><p>[7] <a href="sect373.htm">Section 373</a> is the correct answer to the code in <a href="sect331.htm">Section 331</a>. If you choose the wrong section, come back and try again.</p></body></html>',
        ),
        sourceFile(
          'sect331.htm',
          '<html><body><div class="maintext"><h3>331</h3><p>Study the code and select the correct section.</p></div></body></html>',
        ),
        sourceFile(
          'sect373.htm',
          '<html><body><div class="maintext"><h3>373</h3><p>The code is correct.</p></div></body></html>',
        ),
      ],
    });

    expect(result.adventure.nodes['section-331'].choices).toEqual([]);
    expect(result.adventure.nodes['section-331'].numberedPuzzle).toMatchObject({
      inputType: 'sectionNumber',
      retryAllowed: true,
      correctTarget: 'section-373',
      invalidTarget: 'section-331',
    });
  });

  it('marks an inline numbered puzzle even when no answer footnote is available', async () => {
    const result = await parseSourceBundle({
      sourceType: 'files',
      files: [sourceFile(
        'sect115.htm',
        '<html><body><div class="maintext"><h3>115</h3><p class="puzzle">If you can answer the riddle, turn to the entry number that is the same as your answer.</p><p class="choice">If you cannot answer, <a href="sect204.htm">turn to 204</a>.</p></div></body></html>',
      ), sourceFile(
        'sect204.htm',
        '<html><body><div class="maintext"><h3>204</h3><p>Another riddle.</p></div></body></html>',
      )],
    });

    expect(result.adventure.nodes['section-115'].numberedPuzzle).toMatchObject({
      inputType: 'sectionNumber',
      retryAllowed: false,
      prompt: expect.stringContaining('turn to the entry number'),
    });
  });

  it('maps footnote-only puzzle answers to the best matching puzzle source', async () => {
    const result = await parseSourceBundle({
      sourceType: 'files',
      files: [
        sourceFile(
          'footnotz.htm',
          '<html><body><p><a href="sect5.htm">Section 5</a> is the correct answer to the dagger riddle.</p><p><a href="sect6.htm">Section 6</a> is a partially correct combination for the pyramid lock.</p><p><a href="sect320.htm">Section 320</a> is a partially correct combination for the pyramid lock.</p><p><a href="sect326.htm">Section 326</a> is the correct combination for the pyramid lock.</p></body></html>',
        ),
        sourceFile(
          'sect115.htm',
          '<html><body><div class="maintext"><h3>115</h3><p>The dagger riddle must be solved.</p><p class="puzzle">Turn to the entry number that is the same as the answer.</p></div></body></html>',
        ),
        sourceFile(
          'sect241.htm',
          '<html><body><div class="maintext"><h3>241</h3><p>The pyramid combination lock has two numbers.</p><p class="puzzle">Turn to the entry with the correct number.</p></div></body></html>',
        ),
        ...['5', '6', '320', '326'].map((number) =>
          sourceFile(
            `sect${number}.htm`,
            `<html><body><div class="maintext"><h3>${number}</h3><p>Outcome.</p></div></body></html>`,
          ),
        ),
      ],
    });

    expect(result.adventure.nodes['section-115'].numberedPuzzle?.correctTarget).toBe('section-5');
    expect(result.adventure.nodes['section-241'].numberedPuzzle?.outcomes?.map((outcome) => outcome.target)).toEqual([
      'section-6', 'section-320', 'section-326',
    ]);
    expect(result.adventure.nodes['section-241'].numberedPuzzle?.correctTarget).toBe('section-326');
  });

  it('keeps optional item actions as reviewable interactions instead of automatic effects', async () => {
    const result = await parseSourceBundle({
      sourceType: 'files',
      files: [
        sourceFile(
          'sect1.htm',
          `<html><body><div class="maintext"><h3>1</h3><p>You may discard a sword or an axe.</p><p>You may take both a dagger and a healing potion.</p><p>You may take either a spear or a mace.</p><p>You may discard a sword. You may take a dagger.</p><p>One item is stolen from your backpack.</p></div></body></html>`,
        ),
      ],
    });
    const node = result.adventure.nodes['section-1'];

    expect(node.effects).toEqual([]);
    expect(node.interactions).toHaveLength(5);
    expect(node.interactions?.[0].options?.map((option) => option.id)).toEqual([
      'remove-sword',
      'remove-axe',
      'keep-items',
    ]);
    expect(node.interactions?.[1].options?.[0]).toMatchObject({
      id: 'take-items',
      effects: [
        { type: 'addItem', itemId: 'dagger' },
        { type: 'addItem', itemId: 'healing-potion' },
      ],
    });
    expect(node.interactions?.[2].options?.map((option) => option.id)).toEqual([
      'take-spear',
      'take-mace',
      'leave-items',
    ]);
    expect(node.interactions?.[3]).toMatchObject({
      type: 'itemChoice',
      options: [
        { id: 'action-removeItem-sword' },
        { id: 'action-addItem-dagger' },
        { id: 'leave-items' },
      ],
    });
    expect(node.interactions?.[4]).toMatchObject({
      type: 'itemSelection',
      effects: [{ type: 'removeSelectedItem', location: 'backpack' }],
    });
    expect(node.reviewFlags).toHaveLength(5);
  });

  it('asks for an unspecified Gold Crown amount without guessing', async () => {
    const result = await parseSourceBundle({
      sourceType: 'files',
      files: [
        sourceFile(
          'sect1.xhtml',
          `<html><body><div class="maintext"><h3>1</h3><p>You are given 5 Gold Crowns.</p><p>You are given Gold Crowns.</p><p>You may take a sword and Gold Crowns.</p><p>You discard Gold Crowns.</p></div></body></html>`,
        ),
      ],
    });
    const node = result.adventure.nodes['section-1'];

    expect(node.effects).toContainEqual({
      type: 'addGold',
      amount: 5,
    });
    expect(node.effects).toContainEqual({
      type: 'removeGold',
      amount: 1,
    });
    const goldInteractions = node.interactions?.filter((interaction) =>
      interaction.options?.some((option) => option.id === 'take-gold-crowns'),
    ) ?? [];
    expect(goldInteractions[0]?.options).toContainEqual(
      expect.objectContaining({
        id: 'take-gold-crowns',
        effects: [
          expect.objectContaining({
            type: 'addGold',
            amount: null,
            reviewRequired: true,
          }),
        ],
      }),
    );
    expect(goldInteractions[1]?.options).toContainEqual(
      expect.objectContaining({
        id: 'take-gold-crowns',
        effects: [
          expect.objectContaining({
            type: 'addGold',
            amount: null,
            reviewRequired: true,
          }),
        ],
      }),
    );
    const swordInteraction = node.interactions?.find((interaction) =>
      interaction.options?.some((option) => option.id === 'take-sword'),
    );
    expect(swordInteraction?.options).toContainEqual(
      expect.objectContaining({
        id: 'take-sword',
        effects: [expect.objectContaining({ type: 'addItem', itemId: 'sword' })],
      }),
    );
  });

  it('preserves Action Chart markings and inventory reset effects', async () => {
    const result = await parseSourceBundle({
      sourceType: 'files',
      files: [
        sourceFile(
          'sect1.xhtml',
          `<html><body><div class="maintext"><h3>1</h3><p>You are given two warhammers. Mark this on your Action Chart.</p><p>Erase all your weapons and backpack items.</p></div></body></html>`,
        ),
      ],
    });

    expect(result.adventure.nodes['section-1'].effects).toEqual([
      {
        type: 'addItem',
        itemId: 'warhammer',
        quantity: 2,
        location: 'weapons',
        actionChart: true,
      },
      {
        type: 'clearInventory',
        locations: ['weapons', 'backpack'],
      },
    ]);
  });

  it('keeps shortened Gold references inside optional Action Chart choices', async () => {
    const result = await parseSourceBundle({
      sourceType: 'files',
      files: [
        sourceFile(
          'sect1.htm',
          `<html><body><div class="maintext"><h3>1</h3><p>A quick search reveals 6 Gold Crowns, 2 Spears, and a Dagger.</p><p>You may keep the Gold and take either the Dagger or a Spear. Remember to mark this on your Action Chart.</p></div></body></html>`,
        ),
      ],
    });
    const node = result.adventure.nodes['section-1'];

    expect(node.effects).toEqual([]);
    const goldInteraction = node.interactions?.find((interaction) =>
      interaction.options?.some((option) => option.id === 'take-gold-crowns'),
    );
    const itemInteraction = node.interactions?.find((interaction) =>
      interaction.options?.some((option) => option.id === 'take-dagger'),
    );
    expect(goldInteraction?.options?.map((option) => option.id)).toEqual([
      'take-gold-crowns',
      'leave-gold-crowns',
    ]);
    expect(itemInteraction?.options?.map((option) => option.id)).toEqual([
      'take-spear',
      'take-dagger',
      'leave-items',
    ]);
    expect(goldInteraction?.options?.[0].effects).toContainEqual(
      expect.objectContaining({ type: 'addGold', amount: 6 }),
    );
  });

  it('uses EPUB spine order and rejects unsafe archive paths', async () => {
    const zip = new JSZip();
    zip.file(
      'META-INF/container.xml',
      `<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
    );
    zip.file(
      'OEBPS/content.opf',
      `<package xmlns="http://www.idpf.org/2007/opf"><manifest><item id="title" href="title.htm" media-type="application/xhtml+xml"/><item id="second" href="second.xhtml" media-type="application/xhtml+xml"/><item id="first" href="first.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="second"/><itemref idref="first"/></spine></package>`,
    );
    zip.file(
      'OEBPS/title.htm',
      `<html><body><header><h1>EPUB Chronicle</h1><h2>Project Aon</h2></header></body></html>`,
    );
    zip.file(
      'OEBPS/second.xhtml',
      `<html><body><h3>2</h3><p>Second section.</p></body></html>`,
    );
    zip.file(
      'OEBPS/first.xhtml',
      `<html><body><h3>1</h3><p>First section.</p></body></html>`,
    );
    const epubBlob = await zip.generateAsync({ type: 'blob' });
    const epub = new File([epubBlob], 'synthetic.epub', {
      type: 'application/epub+zip',
    });
    const bundle = await sourceBundleFromEpub(epub);

    expect(bundle.readingOrder).toEqual([
      'OEBPS/second.xhtml',
      'OEBPS/first.xhtml',
    ]);
    const parsed = await parseSourceBundle(bundle);
    expect(parsed.adventure.nodes['section-1'].text).toEqual(['First section.']);
    expect(parsed.adventure.startingNode).toBe('section-1');
    expect(parsed.adventure.title).toBe('EPUB Chronicle');
    expect(parsed.adventure.author).toBe('Project Aon');

    await expect(sourceBundleFromZip(
      new File([await zip.generateAsync({ type: 'blob' })], 'synthetic.zip'),
    )).resolves.toBeDefined();
    expect(() => normalizeSourcePath('../outside.xhtml')).toThrow(/Unsafe source path/);
  });

  it('produces equivalent story and diagnostics from folder and EPUB inputs', async () => {
    const pages = [
      ['title.htm', '<html><body><header><h1>Parity Book</h1><h2>Test Author</h2></header></body></html>'],
      ['sect1.htm', '<html><body><div class="maintext"><h3>1</h3><p>You find a sword.</p><p class="choice">Continue, <a href="sect2.htm">turn to 2</a>.</p></div></body></html>'],
      ['sect2.htm', '<html><body><div class="maintext"><h3>2</h3><p class="combat">First: COMBAT SKILL 10 ENDURANCE 8</p><p class="combat">Second: COMBAT SKILL 11 ENDURANCE 9</p><p class="choice">If you win, <a href="sect3.htm">turn to 3</a>.</p></div></body></html>'],
      ['sect3.htm', '<html><body><div class="maintext"><h3>3</h3><p>The end.</p></div></body></html>'],
    ] as const;
    const zip = new JSZip();
    zip.file('META-INF/container.xml', '<container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>');
    zip.file('OEBPS/content.opf', `<package><manifest>${pages.map(([name], index) => `<item id="p${index}" href="${name}" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${pages.slice(1).map((_, index) => `<itemref idref="p${index + 1}"/>`).join('')}</spine></package>`);
    for (const [name, content] of pages) zip.file(`OEBPS/${name}`, content);
    const epub = await sourceBundleFromEpub(new File([await zip.generateAsync({ type: 'blob' })], 'parity.epub'));
    const folder: SourceBundle = {
      sourceType: 'folder',
      files: pages.map(([name, content]) => sourceFile(`OEBPS/${name}`, content)),
    };
    const fromFolder = await parseSourceBundle(folder);
    const fromEpub = await parseSourceBundle(epub);
    expect(fromEpub.adventure.nodes).toEqual(fromFolder.adventure.nodes);
    expect(fromEpub.adventure.title).toBe(fromFolder.adventure.title);
    expect(fromEpub.adventure.author).toBe(fromFolder.adventure.author);
    expect(fromEpub.warnings).toEqual(fromFolder.warnings);
  });

  it('creates local file bundles and ignores unsupported file types', async () => {
    const file = new File(
      [`<html><body><h3>1</h3><p>Start.</p></body></html>`],
      'sect1.xhtml',
      { type: 'application/xhtml+xml' },
    );
    const ignored = new File(['ignored'], 'style.css', { type: 'text/css' });
    const bundle: SourceBundle = await sourceBundleFromFiles([file, ignored]);

    expect(bundle.files.map((entry) => entry.path)).toEqual(['sect1.xhtml']);
    expect(await parseSourceBundle(bundle)).toMatchObject({
      sectionsExtracted: 1,
      adventure: { startingNode: 'section-1' },
    });
  });

  it('persists imported adventures and replaces their associated local assets', async () => {
    const parsed = await parseSourceBundle({
      sourceType: 'files',
      files: [sourceFile('sect1.xhtml', '<html><body><h3>1</h3><p>Start.</p></body></html>')],
    });
    const adventure = {
      ...parsed.adventure,
      id: `storage-test-${Date.now()}`,
    };
    const image = binarySourceFile('images/test.png', 'image/png', [1, 2, 3]);
    await saveLocalImport(adventure, [image]);

    expect((await listLocalImports()).some((item) => item.id === adventure.id)).toBe(true);
    expect(await getLocalImportAsset(adventure.id, image.path)).toBeInstanceOf(Blob);

    await saveLocalImport(adventure, []);
    expect(await getLocalImportAsset(adventure.id, image.path)).toBeUndefined();
  });

  it('extracts Action Chart item actions and keeps gold as currency effects', async () => {
    const result = await parseSourceBundle({
      sourceType: 'files',
      files: [
        sourceFile(
          'sect1.htm',
          '<html><body><div class="maintext"><h3>1</h3><p>You thank him, place the chain around your neck, and slip the Crystal Star 4 inside your shirt. (Remember to mark this on your Action Chart.)</p><p>You find 5 Gold Crowns.</p><p class="choice">Continue, <a href="sect2.htm">turn to 2</a>.</p></div></body></html>',
        ),
        sourceFile(
          'sect2.htm',
          '<html><body><div class="maintext"><h3>2</h3><p>You lose 3 Gold Crowns.</p><p class="choice">If you do not have a sword, <a href="sect1.htm">turn to 1</a>.</p></div></body></html>',
        ),
      ],
    });

    const first = result.adventure.nodes['section-1'];
    expect(first.effects).toEqual(expect.arrayContaining([
      { type: 'addGold', amount: 5 },
    ]));
    expect(first.itemEvents).toEqual(expect.arrayContaining([
      expect.objectContaining({ itemId: 'crystal-star-pendant', actionChart: true }),
    ]));

    const second = result.adventure.nodes['section-2'];
    expect(second.effects).toEqual(expect.arrayContaining([
      { type: 'removeGold', amount: 3 },
    ]));
    expect(second.choices[0].conditions).toEqual([
      { type: 'lacksItem', itemId: 'sword' },
    ]);
  });

  it('extracts numeric stat effects and minimum Endurance conditions', async () => {
    const result = await parseSourceBundle({
      sourceType: 'files',
      files: [
        sourceFile(
          'sect1.htm',
          '<html><body><div class="maintext"><h3>1</h3><p>You lose 3 Endurance but recover 2 Endurance after the rest.</p><p>You increase your Combat Skill by 1.</p><p class="choice">If your Endurance is at least 10, <a href="sect2.htm">turn to 2</a>.</p></div></body></html>',
        ),
        sourceFile('sect2.htm', '<html><body><div class="maintext"><h3>2</h3><p>Continue.</p></div></body></html>'),
      ],
    });

    expect(result.adventure.nodes['section-1'].effects).toEqual([
      { type: 'modifyEndurance', amount: -3, sourceText: 'You lose 3 Endurance but recover 2 Endurance after the rest.' },
      { type: 'modifyEndurance', amount: 2, sourceText: 'You lose 3 Endurance but recover 2 Endurance after the rest.' },
      { type: 'modifyCombatSkill', amount: 1, sourceText: 'You increase your Combat Skill by 1.' },
    ]);
    expect(result.adventure.nodes['section-1'].choices[0].conditions).toEqual([
      { type: 'minimumEndurance', value: 10 },
    ]);
  });
});

function sourceFile(path: string, text: string): SourceFile {
  return {
    path,
    mimeType: 'application/xhtml+xml',
    data: new TextEncoder().encode(text).buffer as ArrayBuffer,
  };
}

function binarySourceFile(
  path: string,
  mimeType: string,
  values: number[],
): SourceFile {
  return {
    path,
    mimeType,
    data: new Uint8Array(values).buffer,
  };
}
