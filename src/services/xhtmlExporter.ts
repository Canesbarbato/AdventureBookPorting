import type { StoryCreatorProject, StoryAssetManifestEntry } from '@/services/storyCreator';

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function nodeNumberMap(project: StoryCreatorProject): Map<string, number> {
  const ids = Object.keys(project.adventure.nodes);
  const start = project.adventure.startingNode;
  return new Map([start, ...ids.filter((id) => id !== start)].map((id, index) => [id, index + 1]));
}

export function buildSectionXhtml(project: StoryCreatorProject, nodeId: string, number: number): string {
  const node = project.adventure.nodes[nodeId];
  const numberMap = nodeNumberMap(project);
  const paragraphs = node.text.map((line) => `<p>${escapeHtml(line)}</p>`).join('\n    ');
  const illustration = (node.illustrations ?? []).map((image) =>
    `<figure><img class="img-responsive" src="${escapeHtml(image.asset)}" alt="${escapeHtml(image.alt ?? image.name)}" /></figure>`,
  ).join('\n    ');
  const choices = node.choices.map((choice) => {
    const target = numberMap.get(choice.target);
    return target ? `<p class="choice">${escapeHtml(choice.label)} <a href="sect${target}.htm">turn to ${target}</a></p>` : '';
  }).filter(Boolean).join('\n    ');
  const ending = node.ending === 'death' ? '<p class="deadend">Your mission ends here.</p>' : node.ending === 'victory' ? '<p>You have completed your quest.</p>' : '';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8" /><title>${escapeHtml(node.title)}</title></head><body><div class="maintext table-responsive"><h3>${number}</h3><h2>${escapeHtml(node.title)}</h2>${illustration}${paragraphs}${ending}${choices}</div></body></html>`;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
  return (crc ^ 0xffffffff) >>> 0;
}

function u16(value: number): number[] { return [value & 255, (value >>> 8) & 255]; }
function u32(value: number): number[] { return [value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255]; }

function createZip(files: Array<{ name: string; content: string | Uint8Array }>): Blob {
  const encoder = new TextEncoder(); const chunks: number[] = []; const central: number[] = []; let offset = 0;
  files.forEach(({ name, content }) => {
    const nameBytes = encoder.encode(name); const data = typeof content === 'string' ? encoder.encode(content) : content; const crc = crc32(data);
    chunks.push(...[0x50,0x4b,0x03,0x04,20,0,0,0,0,0,0,0,0,0,...u32(crc),...u32(data.length),...u32(data.length),...u16(nameBytes.length),0,0,...nameBytes,...data]);
    central.push(...[0x50,0x4b,0x01,0x02,20,0,20,0,0,0,0,0,0,0,...u32(crc),...u32(data.length),...u32(data.length),...u16(nameBytes.length),0,0,0,0,0,0,0,0,0,0,...u32(offset),...nameBytes]);
    offset += chunks.length - offset;
  });
  const centralOffset = chunks.length; chunks.push(...central); const end = [0x50,0x4b,0x05,0x06,0,0,0,0,...u16(files.length),...u16(files.length),...u32(central.length),...u32(centralOffset),0,0]; chunks.push(...end);
  return new Blob([new Uint8Array(chunks)], { type: 'application/zip' });
}

export function exportXhtmlZip(project: StoryCreatorProject): void {
  const files: Array<{ name: string; content: string | Uint8Array }> = [];
  const map = nodeNumberMap(project);
  Object.entries(project.adventure.nodes).forEach(([id]) => files.push({ name: `sect${map.get(id)}.htm`, content: buildSectionXhtml(project, id, map.get(id)!) }));
  files.push({ name: 'adventure.json', content: JSON.stringify(project.adventure, null, 2) });
  files.push({ name: 'manifest.json', content: JSON.stringify({ schemaVersion: 1, title: project.adventure.title, assets: project.assets }, null, 2) });
  project.assets.forEach((asset: StoryAssetManifestEntry) => { if (asset.dataUrl) { const [, encoded] = asset.dataUrl.split(','); const binary = atob(encoded); files.push({ name: asset.relativePath, content: Uint8Array.from(binary, (char) => char.charCodeAt(0)) }); } });
  const url = URL.createObjectURL(createZip(files)); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${project.adventure.id}.zip`; anchor.click(); URL.revokeObjectURL(url);
}
