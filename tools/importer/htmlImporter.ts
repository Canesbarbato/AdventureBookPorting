import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  Adventure,
  Choice,
  DisciplineDefinition,
  StoryNode,
} from '../../src/types/game';
import type {
  DraftAdventureOutput,
  ExtractedSection,
  ImporterOptions,
  LocalSourceInput,
  SourceImporter,
  ValidationWarning,
} from './types';

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&#39;': "'",
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&lsquo;': '‘',
  '&rsquo;': '’',
  '&ldquo;': '“',
  '&rdquo;': '”',
  '&eacute;': 'é',
  '&Eacute;': 'É',
  '&copy;': '©',
  '&hellip;': '…',
};

function decodeEntities(text: string): string {
  return text
    .replace(/&[a-zA-Z0-9#]+;/g, (entity) => {
      if (entity in HTML_ENTITIES) return HTML_ENTITIES[entity];
      const numMatch = /^&#(\d+);$/.exec(entity);
      if (numMatch) return String.fromCharCode(Number(numMatch[1]));
      const hexMatch = /^&#x([0-9a-fA-F]+);$/.exec(entity);
      if (hexMatch) return String.fromCharCode(parseInt(hexMatch[1], 16));
      return entity;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+([.,;!?])/g, '$1');
}

function toSemanticChoiceLabel(rawText: string): string {
  let label = rawText.trim();

  // Remove trailing "turn to X" or "turning to X" clauses while preserving intent
  label = label
    .replace(/[,;:\s]+(?:please\s+)?turn(?:ing)?\s+to\s+\d+\s*\.?$/i, '')
    .replace(/^turn\s+to\s+\d+\s*\.?$/i, '')
    .replace(/^if you (?:wish to|want to|decide to|choose to)\s+/i, '')
    .replace(/^if you\s+/i, '')
    .replace(/\s+by$/i, '')
    .replace(/[.,;:\s]+$/, '')
    .trim();

  if (!label) {
    return 'Continue';
  }

  return label.charAt(0).toUpperCase() + label.slice(1);
}

function extractMainTextBlock(html: string): string {
  const match = /<div class="maintext[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<p id="page-navigation"/i.exec(
    html,
  );
  if (match) return match[1];
  const fallback = /<article>([\s\S]*?)<\/article>/i.exec(html);
  return fallback ? fallback[1] : html;
}

function extractMetadataFromHtml(html: string): { title: string; author?: string } {
  const h1 = /<h1>([\s\S]*?)<\/h1>/i.exec(html);
  const h2 = /<h2>([\s\S]*?)<\/h2>/i.exec(html);
  return {
    title: h1 ? stripTags(h1[1]) : 'Imported Gamebook Adventure',
    author: h2 ? stripTags(h2[1]) : undefined,
  };
}

function parseDisciplinesHtml(html: string): DisciplineDefinition[] {
  const block = extractMainTextBlock(html);
  const disciplines: DisciplineDefinition[] = [];
  const headingRegex = /<h4>\s*<a id="([^"]+)">([\s\S]*?)<\/a>\s*<\/h4>\s*<p>([\s\S]*?)<\/p>/gi;
  let match: RegExpExecArray | null;

  while ((match = headingRegex.exec(block)) !== null) {
    const id = match[1].trim().toLowerCase();
    const name = stripTags(match[2]);
    const description = stripTags(match[3]);
    disciplines.push({
      id,
      name,
      description,
      ...( /weaponskill|mindblast/i.test(name) ? { tags: ['combat'] } : {}),
    });
  }

  return disciplines;
}

function parseSectionHtml(
  fileName: string,
  html: string,
  semanticize: boolean,
): ExtractedSection {
  const block = extractMainTextBlock(html);
  const sectionMatch = /<h3>\s*(\d+)\s*<\/h3>/i.exec(block);
  const numFromFile = /^sect(\d+)\.htm$/i.exec(fileName)?.[1];
  const sectionId = sectionMatch?.[1] ?? numFromFile ?? fileName.replace(/\.[^.]+$/, '');
  const nodeId = `section-${sectionId}`;

  const paragraphs: string[] = [];
  const links: ExtractedSection['links'] = [];
  const combats: ExtractedSection['combats'] = [];
  const warnings: string[] = [];

  const hasIllustration = /<figure>/i.test(block);
  const isDeadendClass = /<p\s+class="deadend"/i.test(block);

  // Extract combat lines
  const combatRegex = /<p class="combat">([\s\S]*?)<\/p>/gi;
  let cMatch: RegExpExecArray | null;
  while ((cMatch = combatRegex.exec(block)) !== null) {
    const text = stripTags(cMatch[1]);
    const parsed =
      /^(.*?):\s*COMBAT\s*SKILL\s*(\d+)\s*ENDURANCE\s*(\d+)/i.exec(text);
    if (parsed) {
      combats.push({
        enemyName: parsed[1].trim(),
        combatSkill: Number(parsed[2]),
        endurance: Number(parsed[3]),
      });
    } else {
      warnings.push(`Could not fully parse combat block: "${text}"`);
    }
  }

  // Extract choice paragraphs
  const choiceRegex = /<p class="choice">([\s\S]*?)<\/p>/gi;
  let chMatch: RegExpExecArray | null;
  while ((chMatch = choiceRegex.exec(block)) !== null) {
    const inner = chMatch[1];
    const rawText = stripTags(inner);
    const linkMatch = /<a[^>]+href="sect(\d+)\.htm"[^>]*>/i.exec(inner);
    if (linkMatch) {
      const targetSectionId = linkMatch[1];
      const targetNodeId = `section-${targetSectionId}`;
      links.push({
        rawText,
        semanticLabel: semanticize ? toSemanticChoiceLabel(rawText) : rawText,
        targetSectionId,
        targetNodeId,
      });
    }
  }

  // Extract narrative paragraphs (excluding choice & combat paragraphs)
  const pRegex = /<p(?:\s+class="([^"]*)")?[^>]*>([\s\S]*?)<\/p>/gi;
  let pMatch: RegExpExecArray | null;
  while ((pMatch = pRegex.exec(block)) !== null) {
    const cls = pMatch[1] ?? '';
    if (cls.includes('choice') || cls.includes('combat')) continue;
    const text = stripTags(pMatch[2]);
    if (text) {
      paragraphs.push(text);
    }
  }

  return {
    sectionId,
    nodeId,
    title: `Section ${sectionId}`,
    paragraphs,
    links,
    combats,
    hasIllustration,
    isDeadendClass,
    warnings,
  };
}

export class LocalHtmlDirectoryImporter implements SourceImporter {
  readonly supportedFormats = ['html-dir'] as const;

  async importFromLocal(
    input: LocalSourceInput,
    options: ImporterOptions = {},
  ): Promise<DraftAdventureOutput> {
    if (input.format !== 'html-dir') {
      return {
        adventure: {
          id: input.adventureId ?? 'unsupported',
          title: 'Unsupported Source Format',
          version: '0.1.0',
          summary: '',
          startingNode: 'start',
          nodes: {},
        },
        sectionsExtracted: 0,
        warnings: [
          {
            severity: 'warning',
            code: 'UNSUPPORTED_FORMAT',
            message: `Format "${input.format}" parser is not implemented in this milestone; supply an HTML directory or use the interface specification.`,
          },
        ],
      };
    }

    const dirPath = path.resolve(input.path);
    const entries = await fs.readdir(dirPath);
    const sectionFiles = entries
      .filter((f) => /^sect\d+\.htm$/i.test(f))
      .sort((a, b) => {
        const na = Number(/^sect(\d+)\.htm$/i.exec(a)?.[1] ?? 0);
        const nb = Number(/^sect(\d+)\.htm$/i.exec(b)?.[1] ?? 0);
        return na - nb;
      });

    if (sectionFiles.length === 0) {
      throw new Error(`No section HTML files (sect*.htm) found in ${dirPath}`);
    }

    const semanticize = options.semanticizeChoices ?? true;
    const preserveSourceRef = options.preserveSourceRef ?? true;
    const warnings: ValidationWarning[] = [];

    const firstHtml = await fs.readFile(path.join(dirPath, sectionFiles[0]), 'utf8');
    const meta = extractMetadataFromHtml(firstHtml);
    let disciplines: DisciplineDefinition[] | undefined;
    if (entries.includes('discplnz.htm')) {
      const discHtml = await fs.readFile(path.join(dirPath, 'discplnz.htm'), 'utf8');
      const parsedDisc = parseDisciplinesHtml(discHtml);
      if (parsedDisc.length > 0) {
        disciplines = parsedDisc;
      }
    }

    const nodes: Record<string, StoryNode> = {};

    for (const file of sectionFiles) {
      const html = await fs.readFile(path.join(dirPath, file), 'utf8');
      const extracted = parseSectionHtml(file, html, semanticize);

      for (const w of extracted.warnings) {
        warnings.push({
          severity: 'warning',
          nodeId: extracted.nodeId,
          code: 'MANUAL_EFFECT_REVIEW',
          message: w,
        });
      }

      const fullText = extracted.paragraphs.join(' ');
      const isDeath =
        extracted.isDeadendClass ||
        (extracted.links.length === 0 &&
          /(?:life and your quest end here|mission ends here|failed in your mission|you are dead|you die|fatal|perish)/i.test(
            fullText,
          ));
      const isVictory =
        extracted.links.length === 0 &&
        !isDeath &&
        /(?:begin your adventure with Book|achieved your mission|victory|completed your quest)/i.test(
          fullText,
        );

      const choices: Choice[] = extracted.links.map((link, idx) => ({
        id: `${extracted.nodeId}-choice-${idx + 1}`,
        label: link.semanticLabel,
        target: link.targetNodeId,
      }));

      const node: StoryNode = {
        id: extracted.nodeId,
        title: extracted.title,
        text: extracted.paragraphs,
        choices,
        ...(isDeath ? { ending: 'death' as const } : {}),
        ...(isVictory ? { ending: 'victory' as const } : {}),
        ...(preserveSourceRef
          ? { sourceReference: extracted.sectionId }
          : {}),
      };

      if (extracted.combats.length > 0) {
        const primary = extracted.combats[0];
        if (extracted.combats.length > 1) {
          warnings.push({
            severity: 'info',
            nodeId: extracted.nodeId,
            code: 'MULTIPLE_ENEMIES',
            message: `Section ${extracted.sectionId} lists ${extracted.combats.length} enemies; attached first enemy (${primary.enemyName}) and preserved full combat text in narrative.`,
          });
        }
        const victoryTarget = choices[0]?.target ?? extracted.nodeId;
        node.combat = {
          enemy: {
            id: `enemy-${extracted.sectionId}`,
            name: primary.enemyName,
            combatSkill: primary.combatSkill,
            endurance: primary.endurance,
          },
          victoryTarget,
        };
      }

      if (/Random Number Table/i.test(fullText)) {
        warnings.push({
          severity: 'info',
          nodeId: extracted.nodeId,
          code: 'MANUAL_CONDITION_REVIEW',
          message: `Section ${extracted.sectionId} references the Random Number Table in prose; review automated diceCheck branching if desired.`,
        });
      }

      if (choices.length === 0 && !node.ending) {
        warnings.push({
          severity: 'warning',
          nodeId: extracted.nodeId,
          code: 'DEAD_END',
          message: `Section ${extracted.sectionId} has no outgoing choices and no detected ending.`,
        });
      }

      nodes[node.id] = node;
    }

    // Validate links
    for (const node of Object.values(nodes)) {
      for (const choice of node.choices) {
        if (!nodes[choice.target]) {
          warnings.push({
            severity: 'warning',
            nodeId: node.id,
            code: 'BROKEN_LINK',
            message: `Choice "${choice.label}" points to missing node "${choice.target}".`,
          });
        }
      }
    }

    const adventureId =
      input.adventureId ??
      meta.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    const adventure: Adventure = {
      id: adventureId,
      title: meta.title,
      version: '0.1.0-imported',
      summary: `Locally imported edition (${sectionFiles.length} sections).`,
      estimatedMinutes: 60,
      startingNode: nodes['section-1'] ? 'section-1' : Object.keys(nodes)[0],
      ...(disciplines ? { disciplines } : {}),
      nodes,
      sourceFormat: 'legacy-local-html-import',
    };

    return {
      adventure,
      sectionsExtracted: sectionFiles.length,
      warnings,
    };
  }
}
