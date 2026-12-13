import fs from 'node:fs/promises';
import path from 'node:path';
import { LocalHtmlDirectoryImporter } from './htmlImporter';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(
      'Usage: npx tsx tools/importer/cli.ts <source-html-dir> [--out <output-json-path>] [--id <adventure-id>]',
    );
    process.exit(args.length === 0 ? 1 : 0);
  }

  const sourcePath = args[0];
  let outPath = '';
  let adventureId: string | undefined;

  for (let i = 1; i < args.length; i += 1) {
    if (args[i] === '--out' && args[i + 1]) {
      outPath = args[i + 1];
      i += 1;
    } else if (args[i] === '--id' && args[i + 1]) {
      adventureId = args[i + 1];
      i += 1;
    }
  }

  const importer = new LocalHtmlDirectoryImporter();
  const result = await importer.importFromLocal({
    format: 'html-dir',
    path: sourcePath,
    adventureId,
  });

  if (!outPath) {
    outPath = path.resolve(
      process.cwd(),
      'sourceBook',
      'sourceJson',
      `${result.adventure.id}.legacy-import.json`,
    );
  } else {
    outPath = path.resolve(process.cwd(), outPath);
  }

  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(result.adventure, null, 2), 'utf8');

  console.log(`Imported "${result.adventure.title}" (${result.sectionsExtracted} sections)`);
  console.log(`Output written to: ${outPath}`);
  console.log(`Validation warnings: ${result.warnings.length}`);
  if (result.warnings.length > 0) {
    for (const w of result.warnings.slice(0, 10)) {
      console.log(`  [${w.severity}] ${w.nodeId ?? 'global'} (${w.code}): ${w.message}`);
    }
    if (result.warnings.length > 10) {
      console.log(`  ...and ${result.warnings.length - 10} more warnings.`);
    }
  }
}

main().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
