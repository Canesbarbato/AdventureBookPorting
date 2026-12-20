export type SourceType = 'files' | 'folder' | 'zip' | 'epub';

export interface SourceFile {
  path: string;
  mimeType: string;
  data: ArrayBuffer;
}

export interface SourceBundle {
  sourceType: SourceType;
  files: SourceFile[];
  readingOrder?: string[];
}

export const MAX_SOURCE_BYTES = 256 * 1024 * 1024;
export const MAX_SOURCE_FILES = 10_000;

const HTML_EXTENSIONS = /\.(?:html?|xhtml)$/i;
const IMAGE_TYPES: Record<string, string> = {
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export function normalizeSourcePath(path: string): string {
  const normalized = path.replace(/\\/g, '/');
  if (
    normalized.startsWith('/') ||
    /^[a-zA-Z]:/.test(normalized) ||
    normalized.split('/').some((part) => part === '..')
  ) {
    throw new Error(`Unsafe source path "${path}".`);
  }
  const parts = normalized.split('/').filter((part) => part && part !== '.');
  if (parts.length === 0) throw new Error('Source file path is empty.');
  return parts.join('/');
}

export function sourceFileMimeType(path: string): string | undefined {
  if (HTML_EXTENSIONS.test(path)) return 'application/xhtml+xml';
  return IMAGE_TYPES[extension(path)];
}

export function isSourceContentFile(path: string): boolean {
  return sourceFileMimeType(path) !== undefined;
}

export async function sourceBundleFromFiles(
  files: File[],
  sourceType: 'files' | 'folder' = 'files',
): Promise<SourceBundle> {
  const selected = files.filter((file) =>
    isSourceContentFile(file.webkitRelativePath || file.name),
  );
  if (selected.length > MAX_SOURCE_FILES) {
    throw new Error(`The source contains more than ${MAX_SOURCE_FILES} supported files.`);
  }
  const totalBytes = selected.reduce((total, file) => total + file.size, 0);
  if (totalBytes > MAX_SOURCE_BYTES) {
    throw new Error('The selected source exceeds the 256 MiB import limit.');
  }

  const paths = new Set<string>();
  const entries = await Promise.all(
    selected.map(async (file) => {
      const sourcePath = normalizeSourcePath(file.webkitRelativePath || file.name);
      const pathKey = sourcePath.toLocaleLowerCase();
      if (paths.has(pathKey)) {
        throw new Error(`Duplicate source path "${sourcePath}".`);
      }
      paths.add(pathKey);
      return {
        path: sourcePath,
        mimeType: sourceFileMimeType(sourcePath) ?? file.type,
        data: await file.arrayBuffer(),
      };
    }),
  );

  if (!entries.some((entry) => HTML_EXTENSIONS.test(entry.path))) {
    throw new Error('No XHTML, HTML, or HTM files were found in the selected source.');
  }
  return { sourceType, files: entries };
}

export function sortSourceFiles(files: SourceFile[]): SourceFile[] {
  return [...files].sort((left, right) =>
    left.path.localeCompare(right.path, undefined, { numeric: true, sensitivity: 'base' }),
  );
}

function extension(path: string): string {
  const name = path.split('/').at(-1) ?? '';
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
}
