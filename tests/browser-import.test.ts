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
      type: 'addItem',
      itemId: 'gold-crowns',
      quantity: 5,
      location: 'beltPouch',
    });
    expect(node.effects).toContainEqual({
      type: 'removeItem',
      itemId: 'gold-crowns',
      quantity: 1,
      location: 'beltPouch',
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
      'take-dagger',
      'take-spear',
      'leave-items',
    ]);
    expect(goldInteraction?.options?.[0].effects).toContainEqual(
      expect.objectContaining({ type: 'addItem', itemId: 'gold-crowns', quantity: 6 }),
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
      `<package xmlns="http://www.idpf.org/2007/opf"><manifest><item id="second" href="second.xhtml" media-type="application/xhtml+xml"/><item id="first" href="first.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="second"/><itemref idref="first"/></spine></package>`,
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

    await expect(sourceBundleFromZip(
      new File([await zip.generateAsync({ type: 'blob' })], 'synthetic.zip'),
    )).resolves.toBeDefined();
    expect(() => normalizeSourcePath('../outside.xhtml')).toThrow(/Unsafe source path/);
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
