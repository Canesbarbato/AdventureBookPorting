import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LocalHtmlDirectoryImporter } from '../tools/importer/htmlImporter';

describe('LocalHtmlDirectoryImporter', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs) {
      await fs.rm(dir, { recursive: true, force: true });
    }
    tempDirs.length = 0;
  });

  it('extracts sections, semanticizes choices, preserves internal sourceRef, and detects combat & deadend', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'importer-test-'));
    tempDirs.push(tmpDir);

    await fs.writeFile(
      path.join(tmpDir, 'sect1.htm'),
      `<html><body>
        <header><h1>Synthetic Realm</h1><h2>Test Author</h2></header>
        <article><div class="numbered"><div class="maintext">
          <h3>1</h3>
          <p>You stand before an ancient stone bridge.</p>
          <p class="choice">If you wish to cross the bridge, <a href="sect2.htm">turn to 2</a>.</p>
          <p class="choice">If you descend to the riverbank, <a href="sect3.htm">turn to 3</a>.</p>
        </div><p id="page-navigation"/></div></article>
      </body></html>`,
      'utf8',
    );

    await fs.writeFile(
      path.join(tmpDir, 'sect2.htm'),
      `<html><body>
        <article><div class="numbered"><div class="maintext">
          <h3>2</h3>
          <p>A bridge guardian blocks your path.</p>
          <p class="combat">Stone Warden: <span class="smallcaps">COMBAT&nbsp;SKILL</span>&nbsp;13 &nbsp;&nbsp;<span class="smallcaps">ENDURANCE</span>&nbsp;15</p>
          <p class="choice">If you defeat it, <a href="sect3.htm">turn to 3</a>.</p>
        </div><p id="page-navigation"/></div></article>
      </body></html>`,
      'utf8',
    );

    await fs.writeFile(
      path.join(tmpDir, 'sect3.htm'),
      `<html><body>
        <article><div class="numbered"><div class="maintext">
          <h3>3</h3>
          <p>The riverbank collapses beneath you.</p>
          <p class="deadend">You have failed in your mission.</p>
        </div><p id="page-navigation"/></div></article>
      </body></html>`,
      'utf8',
    );

    const importer = new LocalHtmlDirectoryImporter();
    const out = await importer.importFromLocal({
      format: 'html-dir',
      path: tmpDir,
      adventureId: 'synthetic-realm',
    });

    expect(out.sectionsExtracted).toBe(3);
    expect(out.adventure.startingNode).toBe('section-1');
    expect(out.adventure.nodes['section-1'].choices[0]).toMatchObject({
      label: 'Cross the bridge',
      target: 'section-2',
    });
    expect(out.adventure.nodes['section-1'].sourceReference).toBe('1');
    expect(out.adventure.nodes['section-2'].combat?.enemy).toMatchObject({
      name: 'Stone Warden',
      combatSkill: 13,
      endurance: 15,
    });
    expect(out.adventure.nodes['section-3'].ending).toBe('death');
  });
});
