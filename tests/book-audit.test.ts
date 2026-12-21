import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import JSZip from 'jszip';
import { auditAdventureGraph } from '../src/services/adventureLoader';
import { parseSourceBundle } from '../src/services/browserImport/semanticParser';
import type { SourceFile } from '../src/services/browserImport/sourceBundle';

it.skipIf(!existsSync('sourceBook/project-aon/books'))('audits all local books', async () => {
const root = 'sourceBook/project-aon/books';
const books = (await readdir(root, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
const report = [];

for (const book of books) {
  const directory = join(root, book, 'en/xhtml/lw', book);
  const names = await readdir(directory);
  const files: SourceFile[] = await Promise.all(
    names.filter((name) => /\.(?:html?|xhtml|png|jpe?g|gif|webp)$/i.test(name)).map(async (name) => ({
      path: name,
      mimeType: /\.(?:html?|xhtml)$/i.test(name) ? 'application/xhtml+xml' : `image/${name.split('.').at(-1)?.toLowerCase() === 'jpg' ? 'jpeg' : name.split('.').at(-1)?.toLowerCase()}`,
      data: new Uint8Array(await readFile(join(directory, name))).buffer,
    })),
  );
  const parsed = await parseSourceBundle({ sourceType: 'folder', files });
  const zip = await JSZip.loadAsync(await readFile(join('sourceBook/project-aon/zips', `${book}.zip`)));
  const archiveFiles: SourceFile[] = await Promise.all(Object.values(zip.files)
    .filter((entry) => !entry.dir && /\.(?:html?|xhtml|png|jpe?g|gif|webp)$/i.test(entry.name))
    .map(async (entry) => ({
      path: entry.name.split('/').at(-1) ?? entry.name,
      mimeType: /\.(?:html?|xhtml)$/i.test(entry.name) ? 'application/xhtml+xml' : `image/${entry.name.split('.').at(-1)?.toLowerCase() === 'jpg' ? 'jpeg' : entry.name.split('.').at(-1)?.toLowerCase()}`,
      data: await entry.async('arraybuffer'),
    })));
  const archived = await parseSourceBundle({ sourceType: 'zip', files: archiveFiles });
  expect(archived.adventure.nodes, `${book} nodes differ between ZIP and folder`).toEqual(parsed.adventure.nodes);
  expect(archived.warnings, `${book} diagnostics differ between ZIP and folder`).toEqual(parsed.warnings);
  const graph = auditAdventureGraph(parsed.adventure);
  report.push({
    book,
    nodes: Object.keys(parsed.adventure.nodes).length,
    reachable: graph.reachable.length,
    unreachable: graph.unreachable,
    missingTargets: graph.missingTargets,
    unresolvedPuzzles: graph.unresolvedPuzzles,
    specialRules: Object.entries(parsed.adventure.nodes).flatMap(([nodeId, node]) =>
      (node.combat?.specialRules ?? []).map((text) => ({ nodeId, text })),
    ),
    review: parsed.warnings.filter((warning) => warning.severity === 'warning' && warning.code !== 'IGNORED_REFERENCE_PAGE'),
    diagnostics: parsed.warnings.reduce<Record<string, number>>((counts, warning) => {
      counts[warning.code] = (counts[warning.code] ?? 0) + 1;
      return counts;
    }, {}),
  });
}

for (const book of report) {
  console.log(JSON.stringify({
    book: book.book,
    nodes: book.nodes,
    reachable: book.reachable,
    unreachable: book.unreachable,
    missingTargets: book.missingTargets,
    unresolvedPuzzles: book.unresolvedPuzzles,
    specialRules: book.specialRules,
    review: book.review,
    diagnostics: book.diagnostics,
  }));
}
expect(report).toHaveLength(12);
expect(report.flatMap((book) => book.missingTargets)).toEqual([]);
expect(report.flatMap((book) => book.unresolvedPuzzles)).toEqual([]);
expect(report.flatMap((book) => book.unreachable.map((id) => `${book.book}/${id}`))).toEqual(['10tdot/section-30']);
}, 120_000);
