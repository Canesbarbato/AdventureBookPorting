import type { Adventure } from '../../src/types/game';

export type LocalSourceFormat = 'epub' | 'pdf' | 'html-dir';

export interface LocalSourceInput {
  format: LocalSourceFormat;
  path: string;
  adventureId?: string;
}

export interface ImporterOptions {
  /** Preserve internal source references on generated nodes (never shown in player UI). */
  preserveSourceRef?: boolean;
  /** Strip "turn to N" navigation text into semantic choice labels. */
  semanticizeChoices?: boolean;
  /** Optional book identifier recorded in internal sourceRef. */
  bookId?: string;
}

export interface ExtractedSection {
  sectionId: string;
  nodeId: string;
  title: string;
  paragraphs: string[];
  links: Array<{
    rawText: string;
    semanticLabel: string;
    targetSectionId: string;
    targetNodeId: string;
  }>;
  combats: Array<{
    enemyName: string;
    combatSkill: number;
    endurance: number;
  }>;
  hasIllustration: boolean;
  isDeadendClass: boolean;
  warnings: string[];
}

export interface ValidationWarning {
  severity: 'info' | 'warning';
  nodeId?: string;
  code:
    | 'BROKEN_LINK'
    | 'MULTIPLE_ENEMIES'
    | 'MANUAL_CONDITION_REVIEW'
    | 'MANUAL_EFFECT_REVIEW'
    | 'DEAD_END'
    | 'UNSUPPORTED_FORMAT';
  message: string;
}

export interface DraftAdventureOutput {
  adventure: Adventure;
  sectionsExtracted: number;
  warnings: ValidationWarning[];
}

export interface SourceImporter {
  readonly supportedFormats: readonly LocalSourceFormat[];
  importFromLocal(
    input: LocalSourceInput,
    options?: ImporterOptions,
  ): Promise<DraftAdventureOutput>;
}
