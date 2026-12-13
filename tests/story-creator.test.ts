import { describe, expect, it } from 'vitest';
import { createStoryProject, validateStoryProject } from '@/services/storyCreator';
import { buildSectionXhtml } from '@/services/xhtmlExporter';

describe('story creator', () => {
  it('creates a playable starter project', () => {
    const project = createStoryProject('The Lost Road');
    expect(project.adventure.startingNode).toBe('section-1');
    expect(project.adventure.nodes['section-1'].text).toHaveLength(1);
    expect(validateStoryProject(project).errors).toEqual([]);
  });

  it('detects broken links and unreachable nodes', () => {
    const project = createStoryProject();
    project.adventure.nodes['section-1'].choices.push({
      id: 'choice-1',
      label: 'Enter the tower',
      target: 'section-99',
    });
    project.adventure.nodes['section-2'] = {
      id: 'section-2',
      title: 'Unreachable',
      text: ['Hidden text'],
      choices: [],
    };
    const result = validateStoryProject(project);
    expect(result.errors.some((error) => error.includes('section-99'))).toBe(true);
    expect(result.warnings.some((warning) => warning.includes('section-2'))).toBe(true);
  });

  it('exports parser-compatible choice links', () => {
    const project = createStoryProject('Branching Story');
    project.adventure.nodes['section-2'] = {
      id: 'section-2',
      title: 'The Tower',
      text: ['A tower rises from the mist.'],
      choices: [],
      ending: 'victory',
    };
    project.adventure.nodes['section-1'].choices.push({
      id: 'choice-1',
      label: 'Enter the tower',
      target: 'section-2',
    });
    const xhtml = buildSectionXhtml(project, 'section-1', 1);
    expect(xhtml).toContain('class="maintext table-responsive"');
    expect(xhtml).toContain('class="choice"');
    expect(xhtml).toContain('href="sect2.htm"');
  });
});
