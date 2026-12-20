import type { Adventure, IllustrationMetadata, StoryNode } from '@/types/game';

export interface StoryAssetManifestEntry {
  id: string;
  fileName: string;
  relativePath: string;
  mimeType: string;
  dataUrl?: string;
  alt?: string;
}

export interface StoryCreatorProject {
  schemaVersion: 1;
  projectId: string;
  updatedAt: string;
  adventure: Adventure;
  assets: StoryAssetManifestEntry[];
}

const STORAGE_KEY = 'chronicle_story_creator_projects_v1';

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'untitled-story';
}

export function createStoryProject(title = 'Untitled Story'): StoryCreatorProject {
  const id = `${slugify(title)}-${Date.now().toString(36)}`;
  const node: StoryNode = {
    id: 'section-1',
    title: 'Opening',
    text: ['Begin your adventure here.'],
    choices: [],
  };
  return {
    schemaVersion: 1,
    projectId: id,
    updatedAt: new Date().toISOString(),
    adventure: {
      id,
      title,
      schemaVersion: 1,
      version: '0.1.0-created',
      summary: '',
      startingNode: node.id,
      nodes: { [node.id]: node },
      sourceFormat: 'story-creator-v1',
    },
    assets: [],
  };
}

export function cloneProject(project: StoryCreatorProject): StoryCreatorProject {
  return JSON.parse(JSON.stringify(project)) as StoryCreatorProject;
}

export function listStoryProjects(): StoryCreatorProject[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as StoryCreatorProject[]) : [];
  } catch {
    return [];
  }
}

export function saveStoryProject(project: StoryCreatorProject): void {
  if (typeof window === 'undefined') return;
  const next = { ...project, updatedAt: new Date().toISOString() };
  const projects = listStoryProjects().filter((item) => item.projectId !== project.projectId);
  projects.unshift(next);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
}

export function deleteStoryProject(projectId: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(listStoryProjects().filter((p) => p.projectId !== projectId)));
}

export interface CreatorValidation {
  errors: string[];
  warnings: string[];
}

export function validateStoryProject(project: StoryCreatorProject): CreatorValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { adventure } = project;
  const nodes = adventure.nodes ?? {};

  if (!adventure.id.trim()) errors.push('Story ID is required.');
  if (!adventure.title.trim()) errors.push('Story title is required.');
  if (!adventure.startingNode || !nodes[adventure.startingNode]) errors.push('Starting node does not exist.');

  const reachable = new Set<string>();
  const visit = (id: string) => {
    if (reachable.has(id) || !nodes[id]) return;
    reachable.add(id);
    nodes[id].choices.forEach((choice) => visit(choice.target));
  };
  visit(adventure.startingNode);

  Object.entries(nodes).forEach(([id, node]) => {
    if (!node.title.trim()) errors.push(`Node "${id}" has no title.`);
    if (!node.text.some((line) => line.trim())) errors.push(`Node "${id}" has no narrative text.`);
    const ids = new Set<string>();
    node.choices.forEach((choice) => {
      if (ids.has(choice.id)) errors.push(`Node "${id}" has duplicate choice IDs.`);
      ids.add(choice.id);
      if (!nodes[choice.target]) errors.push(`Choice "${choice.label || choice.id}" points to missing node "${choice.target}".`);
      if (!choice.label.trim()) warnings.push(`Node "${id}" contains an unlabeled choice.`);
    });
    if (!node.choices.length && !node.ending && !node.terminal) warnings.push(`Node "${id}" has no choices or ending.`);
    if (!reachable.has(id)) warnings.push(`Node "${id}" is unreachable from the starting node.`);
  });
  return { errors, warnings };
}

export function addIllustrationToNode(node: StoryNode, asset: StoryAssetManifestEntry): void {
  const illustration: IllustrationMetadata = {
    asset: asset.relativePath,
    name: asset.fileName,
    category: 'primary',
    contentName: asset.fileName,
    alt: asset.alt,
  };
  node.illustrations = [...(node.illustrations ?? []), illustration];
}

export function downloadText(fileName: string, content: string, type = 'application/json'): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
