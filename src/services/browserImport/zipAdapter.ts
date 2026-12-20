import JSZip from 'jszip';
import {
  isSourceContentFile,
  MAX_SOURCE_BYTES,
  MAX_SOURCE_FILES,
  normalizeSourcePath,
  type SourceBundle,
  type SourceFile,
} from './sourceBundle';

const MAX_COMPRESSED_BYTES = 128 * 1024 * 1024;
const MAX_ENTRY_BYTES = 64 * 1024 * 1024;

export async function sourceBundleFromZip(file: File): Promise<SourceBundle> {
  if (file.size > MAX_COMPRESSED_BYTES) {
    throw new Error('The compressed archive exceeds the 128 MiB import limit.');
  }
  const zip = await JSZip.loadAsync(file);
  const entries = Object.values(zip.files).filter((entry) => !entry.dir);
  if (entries.length > MAX_SOURCE_FILES) {
    throw new Error(`The archive contains more than ${MAX_SOURCE_FILES} files.`);
  }

  const files: SourceFile[] = [];
  let totalBytes = 0;
  const paths = new Set<string>();

  for (const entry of entries) {
    const rawPath = entry.unsafeOriginalName ?? entry.name;
    const path = normalizeSourcePath(rawPath);
    if (!isSourceContentFile(path)) continue;
    const pathKey = path.toLocaleLowerCase();
    if (paths.has(pathKey)) throw new Error(`Duplicate archive path "${path}".`);
    paths.add(pathKey);

    const declaredSize = (entry as JSZip.JSZipObject & {
      _data?: { uncompressedSize?: number };
    })._data?.uncompressedSize;
    if (declaredSize !== undefined && declaredSize > MAX_ENTRY_BYTES) {
      throw new Error(`Archive entry "${path}" exceeds the 64 MiB per-file limit.`);
    }

    const data = await entry.async('arraybuffer');
    totalBytes += data.byteLength;
    if (data.byteLength > MAX_ENTRY_BYTES) {
      throw new Error(`Archive entry "${path}" exceeds the 64 MiB per-file limit.`);
    }
    if (totalBytes > MAX_SOURCE_BYTES) {
      throw new Error('The extracted archive exceeds the 256 MiB import limit.');
    }

    files.push({
      path,
      mimeType: mimeTypeFromPath(path),
      data,
    });
  }

  if (!files.some((item) => /\.(?:html?|xhtml)$/i.test(item.path))) {
    throw new Error('No XHTML, HTML, or HTM files were found in the archive.');
  }
  return { sourceType: 'zip', files };
}

export function mimeTypeFromPath(path: string): string {
  const extension = path.slice(path.lastIndexOf('.')).toLowerCase();
  if (/\.(?:html?|xhtml)$/i.test(path)) return 'application/xhtml+xml';
  switch (extension) {
    case '.gif':
      return 'image/gif';
    case '.jpeg':
    case '.jpg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    default:
      return 'application/octet-stream';
  }
}
