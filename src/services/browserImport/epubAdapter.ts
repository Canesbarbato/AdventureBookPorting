import { DOMParser } from 'linkedom/worker';
import JSZip from 'jszip';
import {
  MAX_SOURCE_BYTES,
  MAX_SOURCE_FILES,
  normalizeSourcePath,
  type SourceBundle,
  type SourceFile,
} from './sourceBundle';
import { mimeTypeFromPath } from './zipAdapter';

const MAX_COMPRESSED_BYTES = 128 * 1024 * 1024;
const MAX_ENTRY_BYTES = 64 * 1024 * 1024;

export async function sourceBundleFromEpub(file: File): Promise<SourceBundle> {
  if (file.size > MAX_COMPRESSED_BYTES) {
    throw new Error('The EPUB exceeds the 128 MiB compressed import limit.');
  }
  const zip = await JSZip.loadAsync(file);
  const containerFile = zip.file('META-INF/container.xml');
  if (!containerFile) {
    throw new Error('The EPUB is missing META-INF/container.xml.');
  }

  const parser = new DOMParser();
  const container = parser.parseFromString(
    await containerFile.async('string'),
    'text/xml',
  );
  const packagePath = container.querySelector('rootfile')?.getAttribute('full-path');
  if (!packagePath) throw new Error('The EPUB container does not declare a package file.');
  const normalizedPackagePath = normalizeSourcePath(decodeSourcePath(packagePath));
  const packageFile = zip.file(normalizedPackagePath);
  if (!packageFile) throw new Error(`EPUB package "${normalizedPackagePath}" was not found.`);

  const packageDocument = parser.parseFromString(
    await packageFile.async('string'),
    'text/xml',
  );
  const manifest = new Map<string, string>();
  for (const item of packageDocument.querySelectorAll('manifest item')) {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    const mediaType = item.getAttribute('media-type') ?? '';
    if (id && href && /(?:xhtml|html)/i.test(mediaType)) {
      manifest.set(id, resolvePackagePath(normalizedPackagePath, href));
    }
  }

  const titlePath = Array.from(manifest.values()).find((path) =>
    /^title\.html?$/i.test(path.split('/').at(-1) ?? ''),
  );

  const readingOrder: string[] = [];
  for (const itemref of packageDocument.querySelectorAll('spine itemref')) {
    const idref = itemref.getAttribute('idref');
    const path = idref ? manifest.get(idref) : undefined;
    if (path && !readingOrder.includes(path)) readingOrder.push(path);
  }
  if (readingOrder.length === 0) {
    throw new Error('The EPUB package contains no readable XHTML documents in its spine.');
  }

  const paths = new Set<string>();
  const files: SourceFile[] = [];
  let totalBytes = 0;
  const entries = Object.values(zip.files).filter((entry) => !entry.dir);
  if (entries.length > MAX_SOURCE_FILES) {
    throw new Error(`The EPUB contains more than ${MAX_SOURCE_FILES} files.`);
  }

  for (const entry of entries) {
    const path = normalizeSourcePath(entry.unsafeOriginalName ?? entry.name);
    if (!readingOrder.includes(path) && path !== titlePath && !isImagePath(path)) continue;
    const pathKey = path.toLocaleLowerCase();
    if (paths.has(pathKey)) continue;
    paths.add(pathKey);

    const declaredSize = (entry as JSZip.JSZipObject & {
      _data?: { uncompressedSize?: number };
    })._data?.uncompressedSize;
    if (declaredSize !== undefined && declaredSize > MAX_ENTRY_BYTES) {
      throw new Error(`EPUB entry "${path}" exceeds the 64 MiB per-file limit.`);
    }
    const data = await entry.async('arraybuffer');
    totalBytes += data.byteLength;
    if (data.byteLength > MAX_ENTRY_BYTES) {
      throw new Error(`EPUB entry "${path}" exceeds the 64 MiB per-file limit.`);
    }
    if (totalBytes > MAX_SOURCE_BYTES) {
      throw new Error('The extracted EPUB content exceeds the 256 MiB import limit.');
    }
    files.push({ path, mimeType: mimeTypeFromPath(path), data });
  }

  const availablePaths = new Set(files.map((item) => item.path));
  const missingDocuments = readingOrder.filter((path) => !availablePaths.has(path));
  if (missingDocuments.length > 0) {
    throw new Error(`EPUB spine document "${missingDocuments[0]}" is missing.`);
  }
  return { sourceType: 'epub', files, readingOrder };
}

function resolvePackagePath(packagePath: string, href: string): string {
  const base = packagePath.split('/').slice(0, -1);
  const path = href.split(/[?#]/, 1)[0];
  if (path.startsWith('/')) {
    throw new Error(`EPUB manifest path "${href}" must be package-relative.`);
  }
  for (const segment of path.split('/')) {
    if (segment === '..') {
      if (base.length === 0) throw new Error(`Unsafe EPUB manifest path "${href}".`);
      base.pop();
    } else if (segment && segment !== '.') {
      base.push(decodePathSegment(segment));
    }
  }
  return normalizeSourcePath(base.join('/'));
}

function decodeSourcePath(path: string): string {
  return path
    .split('/')
    .map(decodePathSegment)
    .join('/');
}

function decodePathSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    throw new Error(`Invalid URL encoding in EPUB path "${segment}".`);
  }
}

function isImagePath(path: string): boolean {
  return /\.(?:gif|jpe?g|png|webp)$/i.test(path);
}
