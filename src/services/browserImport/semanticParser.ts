import { DOMParser } from 'linkedom/worker';
import type {
  Adventure,
  Choice,
  Condition,
  Effect,
  IllustrationMetadata,
  Interaction,
  InteractionOption,
  NumberedPuzzle,
  NumberedPuzzleOutcome,
  StoryNode,
} from '@/types/game';
import type { SourceBundle, SourceFile } from './sourceBundle';
import { ruleProfileForBook } from '@/rules/profiles';
import type { RuleProfileId } from '@/rules/types';

export interface ImportDiagnostic {
  severity: 'info' | 'warning';
  code: string;
  message: string;
  nodeId?: string;
}

export interface ImportedAsset {
  path: string;
  mimeType: string;
  data: ArrayBuffer;
}

export interface BrowserParseResult {
  adventure: Adventure;
  sectionsExtracted: number;
  warnings: ImportDiagnostic[];
  assets: ImportedAsset[];
}

interface ParsedDocument {
  file: SourceFile;
  document: ReturnType<DOMParser['parseFromString']>;
  main: Element;
  sectionId: string;
  nodeId: string;
}

interface ParsedChoice {
  label: string;
  href: string;
  targetSectionId?: string;
}

interface ItemEvent {
  type:
    | 'addItem'
    | 'addGold'
    | 'removeGold'
    | 'removeItem'
    | 'consumeMeal'
    | 'consumePotion'
    | 'clearInventory';
  itemId?: string;
  quantity?: number;
  locations?: Array<'weapons' | 'backpack'>;
  sourceText: string;
  paragraphIndex: number;
  confidence: 'high' | 'review';
  reviewRequired: boolean;
  optional?: boolean;
  actionChart?: boolean;
  interactionOnly?: boolean;
}

interface ItemAlias {
  id: string;
  pattern: RegExp;
  location: NonNullable<Effect['location']>;
}

const SECTION_FILE_RE = /^(?:sect|section[-_]?)?(\d+)\.(?:html?|xhtml)$/i;
const SECTION_HEADING_RE = /^(?:section\s*)?(\d+)(?:\s*[:.\-–—]\s*.*)?$/i;
const NONPLAYABLE_PAGE_RE =
  /^(?:title|tssf|dedicate|acknwldg|gamerulz|discplnz|equipmnt|cmbtrulz|crsumary|crtable|random|levels|kaiwisdm|action|license|errata|footnotz|numbered|map|illstrat)\.html?$/i;
const RANGE_RE = /(?<min>\d)\s*[–-]\s*(?<max>\d)/;
const COMBAT_RE =
  /^(.*?):\s*COMBAT\s*SKILL\s*(\d+)\s*ENDURANCE\s*(\d+)\s*$/i;
const CHOICE_REFERENCE_RE =
  /(?:,?\s*(?:by\s+)?(?:turn(?:ing)?|go(?:ing)?|proceed(?:ing)?)\s+to\s+\d+\.?\s*)$/i;
const ITEM_ALIASES: ItemAlias[] = [
  { id: 'map-of-sommerlund', pattern: /\bmap\s+of\s+sommerlund\b/gi, location: 'specialItems' },
  { id: 'chainmail-waistcoat', pattern: /\bchain[\s-]?mail\s+waistcoat\b/gi, location: 'body' },
  { id: 'healing-potion', pattern: /\bhealing\s+potion(?:s)?\b/gi, location: 'backpack' },
  { id: 'quarterstaff', pattern: /\bquarterstaffs?\b/gi, location: 'weapons' },
  { id: 'broadsword', pattern: /\bbroadswords?\b/gi, location: 'weapons' },
  { id: 'warhammer', pattern: /\bwarhammers?\b/gi, location: 'weapons' },
  { id: 'gold-crowns', pattern: /\bgold\s+crown(?:s)?\b/gi, location: 'beltPouch' },
  // The books often shorten “Gold Crowns” to “the Gold” in a later
  // keep/Action Chart sentence. Restrict the alias so ordinary references
  // such as “a gold chain” are not treated as currency.
  { id: 'gold-crowns', pattern: /\bgold\b(?=\s*(?:and\s+take|[,.]|$))/gi, location: 'beltPouch' },
  { id: 'short-sword', pattern: /\bshort\s+swords?\b/gi, location: 'weapons' },
  { id: 'iron-lantern', pattern: /\b(?:iron\s+)?lanterns?\b/gi, location: 'specialItems' },
  { id: 'tomb-guardian-gems', pattern: /\btomb\s+guardian\s+gems?\b/gi, location: 'specialItems' },
  { id: 'crystal-star-pendant', pattern: /\bcrystal\s+star(?:\s+pendant)?\b/gi, location: 'specialItems' },
  { id: 'axe', pattern: /\baxes?\b/gi, location: 'weapons' },
  { id: 'sword', pattern: /\bswords?\b/gi, location: 'weapons' },
  { id: 'mace', pattern: /\bmaces?\b/gi, location: 'weapons' },
  { id: 'spear', pattern: /\bspears?\b/gi, location: 'weapons' },
  { id: 'dagger', pattern: /\bdaggers?\b/gi, location: 'weapons' },
  { id: 'helmet', pattern: /\bhelmets?\b/gi, location: 'head' },
  { id: 'meal', pattern: /\bmeals?\b/gi, location: 'backpack' },
  { id: 'laumspur', pattern: /\blaumspur\b/gi, location: 'backpack' },
  { id: 'torch', pattern: /\btorch(?:es)?\b/gi, location: 'backpack' },
  { id: 'tinderbox', pattern: /\btinderbox(?:es)?\b/gi, location: 'backpack' },
  { id: 'backpack', pattern: /\bbackpacks?\b/gi, location: 'backpack' },
  { id: 'message', pattern: /\bmessage\b/gi, location: 'specialItems' },
];
const ITEM_ADD_RE =
  /\b(?:find|finds|found|discover(?:s|ed)?|reveal(?:s|ed)?|pick(?:s|ed)?\s+up|take|takes|took|taken|keep|keeps|kept|given|give|gives|gave|receive(?:s|d)?|gain(?:s|ed)?|get|gets|got|steal|steals|stole|gather(?:s|ed)?|scrape(?:s|d)?|place(?:s|d)?|slip(?:s|ped)?|wear|wears|wore|put|puts|mark(?:s|ed)?|claim(?:s|ed)?)\b/i;
const ITEM_REMOVE_RE =
  /\b(?:erase|discard|drop(?:ped)?|lose|lost|give|gave|leave|left|remove)\b/i;
const ITEM_USE_RE =
  /\b(?:eat|eats|eating|eaten|use|uses|using|drink|drinks|drank|swallow|swallows|swallowed)\b/i;
const QUANTITY_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  another: 1,
  eight: 8,
  five: 5,
  four: 4,
  nine: 9,
  one: 1,
  seven: 7,
  six: 6,
  ten: 10,
  three: 3,
  two: 2,
};
const DISCIPLINE_PATTERNS: Array<[string, RegExp]> = [
  ['sixth-sense', /\bsixth sense\b/i],
  ['tracking', /\btracking\b/i],
  ['camouflage', /\bcamouflage\b/i],
  ['hunting', /\bhunting\b/i],
  ['animal-kinship', /\banimal kinship\b/i],
  ['mind-over-matter', /\bmind over matter\b/i],
  ['healing', /\bhealing\b/i],
  ['weaponskill', /\bweaponskill\b/i],
  ['mindshield', /\bmindshield\b/i],
  ['mindblast', /\bmindblast\b/i],
];

export async function parseSourceBundle(
  bundle: SourceBundle,
  onProgress?: (completed: number, total: number) => void,
  ruleProfileId?: RuleProfileId,
): Promise<BrowserParseResult> {
  const warnings: ImportDiagnostic[] = [];
  const htmlFiles = orderedHtmlFiles(bundle);
  if (htmlFiles.length === 0) {
    throw new Error('No XHTML, HTML, or HTM files are available to parse.');
  }

  const parsedDocuments: ParsedDocument[] = [];
  const seenSections = new Set<string>();
  const parser = new DOMParser();
  for (const [index, file] of htmlFiles.entries()) {
    const document = parser.parseFromString(
      new TextDecoder().decode(file.data),
      'text/html',
    );
    onProgress?.(index + 1, htmlFiles.length);
    const main =
      document.querySelector('.maintext.table-responsive') ??
      document.querySelector('.maintext') ??
      document.querySelector('article') ??
      document.body ??
      document.documentElement;
    const sectionId = sectionIdFrom(file.path, main);
    if (!sectionId) {
      if (NONPLAYABLE_PAGE_RE.test(basename(file.path))) {
        warnings.push({
          severity: 'info',
          code: 'IGNORED_REFERENCE_PAGE',
          message: `Reference or front-matter page "${file.path}" was not added as a playable section.`,
        });
      }
      await yieldToWorker();
      continue;
    }
    if (seenSections.has(sectionId)) {
      warnings.push({
        severity: 'warning',
        code: 'DUPLICATE_SECTION',
        message: `More than one document maps to section ${sectionId}; the duplicate was skipped.`,
        nodeId: `section-${sectionId}`,
      });
      continue;
    }
    seenSections.add(sectionId);
    parsedDocuments.push({
      file,
      document,
      main,
      sectionId,
      nodeId: `section-${sectionId}`,
    });
    await yieldToWorker();
  }
  if (parsedDocuments.length === 0) {
    throw new Error(
      'No numbered gamebook sections were found. Expected sectN files or numeric section headings.',
    );
  }

  const pathToNode = new Map(
    parsedDocuments.map((item) => [item.file.path.toLowerCase(), item.nodeId]),
  );
  const nodeIds = new Set(pathToNode.values());
  const imageFiles = new Map(
    bundle.files
      .filter((file) => file.mimeType.startsWith('image/'))
      .map((file) => [file.path.toLowerCase(), file]),
  );
  const usedAssets = new Map<string, ImportedAsset>();
  const nodes: Record<string, StoryNode> = {};
  const numberedPuzzles = extractNumberedPuzzles(bundle);

  for (const parsed of parsedDocuments) {
    const narrative: string[] = [];
    const puzzlePrompts: string[] = [];
    const choices: Choice[] = [];
    const parsedChoices: ParsedChoice[] = [];
    const combats: Array<{ name: string; combatSkill: number; endurance: number }> = [];
    // Project Aon's EPUB pages have no .maintext wrapper. The fallback to
    // <body> includes editorial footnotes; those are not playable narrative.
    const crystalStarEpubSection =
      bundle.sourceType === 'epub' &&
      parsed.nodeId === 'section-349' &&
      /^Flight from the Dark:\s*349$/i.test(parsed.document.querySelector('title')?.textContent?.trim() ?? '');
    const sectionParagraphs = Array.from(parsed.main.querySelectorAll('p')).filter(
      (paragraph) => bundle.sourceType !== 'epub' || !paragraph.closest('#footnotes'),
    );

    for (const paragraph of sectionParagraphs) {
      const text = crystalStarEpubSection
        ? cleanText(paragraph.textContent ?? '').replace(/\bCrystal Star4\b/g, 'Crystal Star')
        : cleanText(paragraph.textContent ?? '');
      if (!text) continue;
      const className = paragraph.getAttribute('class') ?? '';
      if (
        className.split(/\s+/).includes('puzzle') ||
        /\bturn\s+to\s+the\s+entry\b/i.test(text)
      ) {
        puzzlePrompts.push(text);
        narrative.push(text);
        continue;
      }
      const combat = COMBAT_RE.exec(text);
      if (combat || /\bcombat\s*skill\b/i.test(className)) {
        if (combat) {
          combats.push({
            name: combat[1].trim(),
            combatSkill: Number(combat[2]),
            endurance: Number(combat[3]),
          });
        } else {
          warnings.push({
            severity: 'warning',
            code: 'MANUAL_EFFECT_REVIEW',
            message: `Could not parse combat details: "${text}".`,
            nodeId: parsed.nodeId,
          });
          narrative.push(text);
        }
        continue;
      }

      const link = Array.from(paragraph.querySelectorAll('a[href]')).find((anchor) =>
        Boolean(sectionReference(anchor.getAttribute('href') ?? '', anchor.textContent ?? '')),
      );
      if (className.split(/\s+/).includes('choice') || link) {
        if (link) {
          const href = link.getAttribute('href') ?? '';
          const targetSectionId = sectionReference(href, link.textContent ?? '');
          if (targetSectionId) {
            parsedChoices.push({ label: text, href, targetSectionId });
            continue;
          }
        }
        if (!link && /\b(?:ends? here|failed in your mission)\b/i.test(text)) {
          narrative.push(text);
          continue;
        }
        warnings.push({
          severity: 'warning',
          code: 'UNRESOLVED_CHOICE_TARGET',
          message: `A choice has no resolvable numbered destination: "${text}".`,
          nodeId: parsed.nodeId,
        });
        continue;
      }
      narrative.push(text);
    }

    const illustrations = extractIllustrations(
      parsed,
      imageFiles,
      usedAssets,
      warnings,
    );
    for (const [index, choice] of parsedChoices.entries()) {
      const target = resolveChoiceTarget(parsed, choice, pathToNode, nodeIds);
      if (!target) {
        warnings.push({
          severity: 'warning',
          code: 'BROKEN_LINK',
          message: `Choice "${choice.label}" points to a missing section.`,
          nodeId: parsed.nodeId,
        });
        continue;
      }
      choices.push({
        id: `${parsed.nodeId}-choice-${index + 1}`,
        label: semanticizeChoiceLabel(choice.label),
        target,
        ...choiceConditions(choice.label),
      });
    }

    const actionData = extractItemActions(narrative);
    const statEffects = extractStatEffects(narrative);
    const interactionItemIds = new Set(
      actionData.interactions.flatMap((interaction) =>
        (interaction.options ?? []).flatMap((option) =>
          option.effects.flatMap((effect) => (effect.itemId ? [effect.itemId] : [])),
        ),
      ),
    );
    const effects = actionData.events
      .filter(
        (event) =>
          !event.reviewRequired &&
          (!event.itemId || !interactionItemIds.has(event.itemId)),
      )
      .map(itemEventToEffect);

    const rangeOutcomes = choices.map((choice) => {
      const match = RANGE_RE.exec(choice.label);
      return match
        ? {
            min: Number(match.groups?.min),
            max: Number(match.groups?.max),
            label: choice.label,
            target: choice.target,
          }
        : undefined;
    });
    const isDiceCheck =
      rangeOutcomes.length >= 2 && rangeOutcomes.every((outcome) => outcome !== undefined);
    const diceCheck = isDiceCheck
      ? {
          prompt: 'Pick a number from the Random Number Table (0–9)',
          rollType: 'table' as const,
          outcomes: rangeOutcomes.filter(
            (outcome): outcome is NonNullable<typeof outcome> => Boolean(outcome),
          ),
        }
      : undefined;

    const prose = narrative.join(' ');
    const mindblastImmune = /immune\s+to\s+mindblast/i.test(prose);
    const terminal = choices.length === 0 && !diceCheck;
    const ending = terminal
      ? parsed.nodeId === 'section-350' ||
        /begin your adventure with book 2/i.test(prose)
        ? 'victory'
        : 'death'
      : undefined;
    const fullChoices = isDiceCheck ? [] : choices;
    const mappedPuzzle = numberedPuzzles.get(parsed.nodeId);
    const numberedPuzzle = puzzlePrompts.length > 0
      ? {
          ...(mappedPuzzle ?? {
            inputType: 'sectionNumber' as const,
            retryAllowed: false,
          }),
          prompt: puzzlePrompts.join(' '),
        }
      : mappedPuzzle;
    const node: StoryNode = {
      id: parsed.nodeId,
      title: `Section ${parsed.sectionId}`,
      text: narrative,
      choices: fullChoices,
      illustrations,
      effects: [...statEffects, ...effects],
      itemEvents: actionData.events
        .filter((event) => !event.interactionOnly)
        .map((event) => ({ ...event })),
      interactions: actionData.interactions,
      reviewFlags: actionData.reviewFlags,
      terminal,
      sourceReference: parsed.sectionId,
      ...(ending ? { ending } : {}),
      ...(diceCheck ? { diceCheck } : {}),
      ...(numberedPuzzle ? { numberedPuzzle } : {}),
    };

    if (combats.length > 0) {
      const [primary, ...additional] = combats;
      const specialRules = narrative.filter((line) =>
        /\b(?:carry over|already inflicted|if you lose any endurance|six rounds|seven rounds|first guard|subsequent combats|duration of (?:this|the) (?:fight|combat)|cannot evade)\b/i.test(line),
      );
      const groupSize = /\bfight (?:the\s+\w+\s+)?two at a time\b/i.test(prose) ? 2 : 1;
      const victoryChoice = choices.find((choice) => !/\bevade\b/i.test(choice.label));
      const evasionChoice = choices.find((choice) => /\bevade\b/i.test(choice.label));
      if (victoryChoice || choices.length > 0) {
        node.combat = {
          enemy: {
            id: `enemy-section-${parsed.sectionId}-1`,
            name: primary.name,
            combatSkill: primary.combatSkill,
            endurance: primary.endurance,
            ...(mindblastImmune ? { immunities: ['mindblast'] } : {}),
          },
          ...(additional.length ? { subsequentEnemies: additional.map((enemy, index) => ({
            id: `enemy-section-${parsed.sectionId}-${index + 2}`,
            ...enemy,
            ...(mindblastImmune ? { immunities: ['mindblast'] } : {}),
          })) } : {}),
          ...(additional.length ? { groupSize } : {}),
          ...(specialRules.length ? { specialRules } : {}),
          victoryTarget: victoryChoice?.target ?? choices[0].target,
          evasionAllowed: Boolean(evasionChoice),
          ...(evasionChoice ? { evasionTarget: evasionChoice.target } : {}),
        };
      } else {
        warnings.push({
          severity: 'warning',
          code: 'MANUAL_EFFECT_REVIEW',
          message: 'Combat details were found without a victory destination.',
          nodeId: parsed.nodeId,
        });
      }
    }

    if (/random number table/i.test(prose) && !diceCheck) {
      warnings.push({
        severity: 'info',
        code: 'UNRESOLVED_RANDOM_TABLE',
        message: `Section ${parsed.sectionId} refers to the Random Number Table without parseable range choices.`,
        nodeId: parsed.nodeId,
      });
    }
    nodes[node.id] = node;
  }

  const metadata = extractAdventureMetadata(bundle, parsedDocuments[0].document);
  const adventureId = slugify(metadata.title) || 'imported-adventure';
  const resolvedRuleProfileId =
    ruleProfileId ?? ruleProfileForBook(metadata.series, metadata.bookNumber);
  const adventure: Adventure = {
    id: adventureId,
    title: metadata.title,
    schemaVersion: 1,
    ruleProfileId: resolvedRuleProfileId,
    ...(metadata.subtitle ? { subtitle: metadata.subtitle } : {}),
    ...(metadata.author ? { author: metadata.author } : {}),
    ...(metadata.series ? { series: metadata.series } : {}),
    ...(metadata.bookNumber !== undefined ? { bookNumber: metadata.bookNumber } : {}),
    version: '1.0.0-imported',
    summary: `Locally imported adventure (${Object.keys(nodes).length} sections).`,
    estimatedMinutes: Math.max(5, Object.keys(nodes).length * 2),
    startingNode: nodes['section-1'] ? 'section-1' : Object.keys(nodes)[0],
    nodes,
    sourceFormat: `browser-${bundle.sourceType}`,
  };
  return {
    adventure,
    sectionsExtracted: Object.keys(nodes).length,
    warnings,
    assets: Array.from(usedAssets.values()),
  };
}

interface AdventureMetadata {
  title: string;
  author?: string;
  series?: string;
  bookNumber?: number;
  subtitle?: string;
}

function extractAdventureMetadata(
  bundle: SourceBundle,
  fallbackDocument: ParsedDocument['document'],
): AdventureMetadata {
  const titleFile = bundle.files.find((file) => /^title\.html?$/i.test(basename(file.path)));
  const document = titleFile
    ? new DOMParser().parseFromString(new TextDecoder().decode(titleFile.data), 'text/html')
    : fallbackDocument;
  const title =
    [
      cleanText(document.querySelector('header h1')?.textContent ?? ''),
      cleanText(document.querySelector('h1')?.textContent ?? ''),
      cleanText(document.querySelector('title')?.textContent ?? ''),
    ]
      .map((candidate) => candidate.replace(/\s*:\s*Title Page\s*$/i, '').trim())
      .find((candidate) => candidate && !/^\d+$/.test(candidate)) ??
    'Imported Gamebook Adventure';
  const author =
    cleanText(document.querySelector('header h2')?.textContent ?? '') ||
    cleanText(document.querySelector('h2')?.textContent ?? '') ||
    undefined;
  const source = bundle.files.map((file) => file.path).join(' ').toLowerCase();
  const series = /grey star|grey-star|(?:^|\/)gs(?:\/|\b)/.test(source)
    ? 'grey-star'
    : /freeway warrior|freeway-warrior|(?:^|\/)fw(?:\/|\b)/.test(source)
      ? 'freeway-warrior'
      : /lone wolf|lone-wolf|(?:^|\/)lw(?:\/|\b)/.test(source)
        ? 'lone-wolf'
        : undefined;
  const bookNumber = findBookNumber(bundle);
  const resolvedSeries = series ?? (bookNumber !== undefined ? 'lone-wolf' : undefined);
  return {
    title,
    ...(author ? { author } : {}),
    ...(resolvedSeries ? { series: resolvedSeries } : {}),
    ...(bookNumber !== undefined ? { bookNumber } : {}),
    ...(resolvedSeries && bookNumber !== undefined
      ? {
          subtitle: `${resolvedSeries
            .replace(/-/g, ' ')
            .replace(/\b\w/g, (letter) => letter.toUpperCase())} Book ${bookNumber} — Browser Imported Edition`,
        }
      : {}),
  };
}

function findBookNumber(bundle: SourceBundle): number | undefined {
  for (const file of bundle.files) {
    for (const part of file.path.toLowerCase().split('/')) {
      const match = /^(\d{1,2})[a-z][a-z0-9_-]*$/.exec(part.replace(/\.[^.]+$/, ''));
      if (match) return Number(match[1]);
    }
  }
  return undefined;
}

function extractNumberedPuzzles(bundle: SourceBundle): Map<string, NumberedPuzzle> {
  const puzzles = new Map<string, NumberedPuzzle>();
  const footnoteFiles = bundle.files.filter((file) => /^footnotz\.html?$/i.test(basename(file.path)));
  const parser = new DOMParser();
  const puzzleSources = new Map<string, string>();

  for (const file of bundle.files) {
    const sectionMatch = SECTION_FILE_RE.exec(basename(file.path));
    if (!sectionMatch) continue;
    const document = parser.parseFromString(new TextDecoder().decode(file.data), 'text/html');
    const main = document.querySelector('.maintext.table-responsive') ?? document.querySelector('.maintext');
    if (!main) continue;
    const puzzleText = (Array.from(main.querySelectorAll('p')) as Element[])
      .filter((paragraph) => {
        const text = cleanText(paragraph.textContent ?? '');
        return (paragraph.getAttribute('class') ?? '').split(/\s+/).includes('puzzle') ||
          /\bturn\s+to\s+the\s+entry\b/i.test(text);
      })
      .map((paragraph) => cleanText(paragraph.textContent ?? ''))
      .join(' ');
    if (puzzleText) {
      puzzleSources.set(`section-${normalizeSectionId(sectionMatch[1])}`, cleanText(main.textContent ?? ''));
    }
  }

  for (const file of footnoteFiles) {
    const document = parser.parseFromString(new TextDecoder().decode(file.data), 'text/html');
    for (const paragraph of document.querySelectorAll('p')) {
      const source = cleanText(paragraph.textContent ?? '');
      if (!/\b(?:correct answer|correspond(?:ing|s) to|correct section|correct combination|partial(?:ly)? correct)\b/i.test(source)) continue;
      const sectionLinks = (Array.from(paragraph.querySelectorAll('a[href]')) as Element[])
        .map((anchor) => sectionReference(anchor.getAttribute('href') ?? '', anchor.textContent ?? ''))
        .filter((section): section is string => Boolean(section));
      const uniqueSections = [...new Set(sectionLinks)];
      if (uniqueSections.length === 0) continue;
      if (
        uniqueSections.length === 1 &&
        /\bsection corresponding to the correct (?:answer|code)\b/i.test(source)
      ) continue;
      const answerTarget = `section-${uniqueSections[0]}`;
      const sourceNodeId = uniqueSections.length > 1
        ? `section-${uniqueSections.at(-1)!}`
        : findPuzzleSource(source, puzzleSources);
      if (!sourceNodeId) continue;
      const retryAllowed = /\b(?:wrong|come back|again|reconsider|repeat|until)\b/i.test(source);
      const partial = /\bpartial(?:ly)?\s+correct\b/i.test(source);
      const outcome: NumberedPuzzleOutcome = {
        target: answerTarget,
        label: source,
        ...(partial ? {} : { correct: true }),
      };
      const existing = puzzles.get(sourceNodeId);
      const outcomes = existing?.outcomes ?? [];
      if (!outcomes.some((item) => item.target === outcome.target)) outcomes.push(outcome);
      puzzles.set(sourceNodeId, {
        prompt: existing?.prompt ?? 'Enter the section number that solves the puzzle',
        inputType: 'sectionNumber',
        retryAllowed: existing?.retryAllowed || retryAllowed || partial,
        ...(existing?.invalidTarget || retryAllowed || partial ? { invalidTarget: sourceNodeId } : {}),
        ...(outcomes.find((item) => item.correct)?.target
          ? { correctTarget: outcomes.find((item) => item.correct)!.target }
          : {}),
        outcomes,
        sourceText: existing?.sourceText ? `${existing.sourceText} ${source}` : source,
      });
    }
  }
  return puzzles;
}

function findPuzzleSource(
  footnoteText: string,
  puzzleSources: Map<string, string>,
): string | undefined {
  const stopWords = new Set(['this', 'section', 'correct', 'answer', 'the', 'for', 'to', 'a', 'an', 'is', 'will', 'have', 'with', 'from', 'that', 'you', 'your']);
  const tokens = (footnoteText.toLowerCase().match(/[a-z]+/g) ?? [])
    .filter((token) => token.length >= 4 && !stopWords.has(token));
  let best: { nodeId: string; score: number } | undefined;
  for (const [nodeId, puzzleText] of puzzleSources) {
    const candidate = puzzleText.toLowerCase();
    const score = tokens.reduce((total, token) => total + (candidate.includes(token) ? 1 : 0), 0);
    if (!best || score > best.score) best = { nodeId, score };
  }
  return best && best.score > 0 ? best.nodeId : undefined;
}

function orderedHtmlFiles(bundle: SourceBundle): SourceFile[] {
  const htmlFiles = bundle.files.filter((file) => /\.(?:html?|xhtml)$/i.test(file.path));
  if (bundle.readingOrder) {
    const byPath = new Map(htmlFiles.map((file) => [file.path, file]));
    const ordered = bundle.readingOrder.flatMap((path) => {
      const file = byPath.get(path);
      return file ? [file] : [];
    });
    const included = new Set(ordered.map((file) => file.path));
    return [
      ...ordered,
      ...htmlFiles
        .filter((file) => !included.has(file.path))
        .sort(compareSourceFiles),
    ];
  }
  return htmlFiles.sort(compareSourceFiles);
}

function compareSourceFiles(left: SourceFile, right: SourceFile): number {
  const leftNumber = SECTION_FILE_RE.exec(basename(left.path))?.[1];
  const rightNumber = SECTION_FILE_RE.exec(basename(right.path))?.[1];
  if (leftNumber && rightNumber) return Number(leftNumber) - Number(rightNumber);
  if (leftNumber) return -1;
  if (rightNumber) return 1;
  return left.path.localeCompare(right.path, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

function sectionIdFrom(path: string, main: Element): string | undefined {
  if (NONPLAYABLE_PAGE_RE.test(basename(path))) return undefined;
  const fileMatch = SECTION_FILE_RE.exec(basename(path));
  if (fileMatch) return normalizeSectionId(fileMatch[1]);
  for (const heading of main.querySelectorAll('h1, h2, h3, h4')) {
    const match = SECTION_HEADING_RE.exec(cleanText(heading.textContent ?? ''));
    if (match) return normalizeSectionId(match[1]);
  }
  return undefined;
}

function sectionReference(href: string, label: string): string | undefined {
  const cleanHref = href.split(/[?#]/, 1)[0];
  const textualReference = /\b(?:turn|go|proceed)\s+to\s+(\d+)\b/i.exec(label)?.[1];
  if (/^(?:[a-z]+:)?\/\//i.test(cleanHref)) {
    return textualReference ? normalizeSectionId(textualReference) : undefined;
  }
  const hrefMatch = /(?:^|\/)(?:sect|section[-_]?)?(\d+)\.(?:html?|xhtml)$/i.exec(
    cleanHref,
  );
  if (hrefMatch) return normalizeSectionId(hrefMatch[1]);
  const fragmentMatch = /^#(?:section[-_]?|sect)(\d+)$/i.exec(href);
  if (fragmentMatch) return normalizeSectionId(fragmentMatch[1]);
  return textualReference ? normalizeSectionId(textualReference) : undefined;
}

function resolveChoiceTarget(
  source: ParsedDocument,
  choice: ParsedChoice,
  pathToNode: Map<string, string>,
  nodeIds: Set<string>,
): string | undefined {
  if (choice.targetSectionId) {
    const target = `section-${choice.targetSectionId}`;
    if (nodeIds.has(target)) return target;
  }
  const targetPath = resolveRelativePath(source.file.path, choice.href);
  return targetPath ? pathToNode.get(targetPath.toLowerCase()) : undefined;
}

function resolveRelativePath(basePath: string, relative: string): string | undefined {
  if (!relative || /^(?:[a-z]+:)?\/\//i.test(relative) || relative.startsWith('data:')) {
    return undefined;
  }
  const path = relative.split(/[?#]/, 1)[0];
  const parts = basePath.split('/').slice(0, -1);
  try {
    for (const rawPart of path.split('/')) {
      const part = decodeURIComponent(rawPart);
      if (!part || part === '.') continue;
      if (part === '..') {
        if (parts.length === 0) return undefined;
        parts.pop();
      } else {
        parts.push(part);
      }
    }
  } catch {
    return undefined;
  }
  return parts.join('/');
}

function extractIllustrations(
  parsed: ParsedDocument,
  imageFiles: Map<string, SourceFile>,
  usedAssets: Map<string, ImportedAsset>,
  warnings: ImportDiagnostic[],
): IllustrationMetadata[] {
  const illustrations: IllustrationMetadata[] = [];
  for (const image of parsed.main.querySelectorAll('img[src]')) {
    const source = image.getAttribute('src') ?? '';
    const path = resolveRelativePath(parsed.file.path, source);
    if (!path) continue;
    const sourceFile = imageFiles.get(path.toLowerCase());
    const asset = `local:${path}`;
    const alt = cleanText(image.getAttribute('alt') ?? '');
    const stem = basename(path).replace(/\.[^.]+$/, '');
    const primary = /^ill(\d+)$/i.exec(stem);
    const secondary = /^small(\d+)$/i.exec(stem);
    const number = Number(primary?.[1] ?? secondary?.[1]);
    illustrations.push({
      asset,
      name: primary
        ? `Illustration ${toRoman(number)}`
        : secondary
          ? `Secondary illustration ${number}`
          : `Illustration asset ${stem}`,
      category: primary ? 'primary' : secondary ? 'secondary' : 'reference',
      contentName: primary
        ? `Illustration ${number}`
        : secondary
          ? `Secondary illustration ${number}`
          : stem,
      ...(alt ? { alt } : {}),
    });
    if (!sourceFile) {
      warnings.push({
        severity: 'warning',
        code: 'MISSING_ASSET',
        message: `Illustration file "${path}" is missing from the imported source.`,
        nodeId: parsed.nodeId,
      });
      continue;
    }
    usedAssets.set(path, {
      path,
      mimeType: sourceFile.mimeType,
      data: sourceFile.data,
    });
  }
  return illustrations;
}

function toRoman(number: number): string {
  const values: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let result = '';
  let remaining = number;
  for (const [value, symbol] of values) {
    while (remaining >= value) {
      result += symbol;
      remaining -= value;
    }
  }
  return result;
}

function cleanText(value: string): string {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,;:.!?])/g, '$1')
    .trim();
}

function semanticizeChoiceLabel(value: string): string {
  const label = cleanText(value)
    .replace(/^\s*(?:turn|go|proceed)\s+to\s+\d+\s+/i, '')
    .replace(CHOICE_REFERENCE_RE, '')
    .replace(/\s*\.\s*$/, '')
    .trim();
  if (!label) return 'Continue';
  return label[0].toUpperCase() + label.slice(1);
}

function choiceConditions(label: string): Pick<Choice, 'conditions'> {
  const conditions: Condition[] = [];
  const lower = label.toLowerCase();
  const negative = /\b(?:do not|don't|do not possess|lack|without)\b/.test(lower);
  const conditionSubject = /\b(?:if|when|unless)\s+you\s+(?:do not|don't|have|possess|carry|are carrying|lack|without)\b/i.test(label);
  const disciplineContext = conditionSubject || [
    'use your kai discipline',
    'use the kai discipline',
    'possess the kai discipline',
    'have the kai discipline',
  ].some((phrase) => lower.includes(phrase));
  for (const [disciplineId, pattern] of DISCIPLINE_PATTERNS) {
    if (pattern.test(label) && (negative || disciplineContext)) {
      conditions.push({
        type: negative ? 'lacksDiscipline' : 'hasDiscipline',
        disciplineId,
      });
      break;
    }
  }
  const gold = /\bif you have\s+(\d+)\s+gold\s+crowns\b/i.exec(label);
  if (gold && !negative) {
    conditions.push({ type: 'minimumGold', value: Number(gold[1]) });
  }
  const endurance = /\b(?:if|when)\s+(?:your\s+)?endurance\s+(?:is|remains)\s+(?:at\s+least|above|over)\s+(\d+)\b/i.exec(label);
  if (endurance) {
    conditions.push({ type: 'minimumEndurance', value: Number(endurance[1]) });
  }
  const item = /\b(?:if|when|unless)\s+you\s+(?:(?:do not|don't)\s+have|have|possess|carry|are carrying|lack|without)\s+(?:a|an|the)?\s*([\w -]+?)(?:,|\.|$)/i.exec(label);
  if (item && !gold) {
    const itemId = matchItemId(item[1]);
    if (itemId) {
      conditions.push({
        type: negative ? 'lacksItem' : 'hasItem',
        itemId,
      });
    }
  }
  return conditions.length ? { conditions } : {};
}

function extractStatEffects(paragraphs: string[]): Effect[] {
  const effects: Effect[] = [];
  for (const paragraph of paragraphs) {
    for (const sentence of paragraph.split(/(?<=[.!?])\s+/)) {
      const endurance = /\b(?:lose|loses|lost|suffer(?:s|ed)?|reduce|reduces|reduced|deduct)\s+(\d+)\s+(?:points?\s+of\s+)?endurance\b/i.exec(sentence);
      if (endurance) {
        effects.push({
          type: 'modifyEndurance',
          amount: -Number(endurance[1]),
          sourceText: sentence,
        });
      }
      const restore = /\b(?:recover|recovers|recovered|restore|restores|restored|regain|regains|regained|gain|gains|gained)\s+(\d+)\s+(?:points?\s+of\s+)?endurance\b/i.exec(sentence);
      if (restore) {
        effects.push({
          type: 'modifyEndurance',
          amount: Number(restore[1]),
          sourceText: sentence,
        });
      }
      const combatSkill = /\b(?:increase|increases|increased|reduce|reduces|reduced|modify|modifies|modified)\s+(?:your\s+)?combat skill\s+(?:by\s+)?([+-]?\d+)\b/i.exec(sentence);
      if (combatSkill) {
        effects.push({
          type: 'modifyCombatSkill',
          amount: Number(combatSkill[1]),
          sourceText: sentence,
        });
      }
    }
  }
  return effects;
}

function extractItemActions(paragraphs: string[]): {
  events: ItemEvent[];
  interactions: Interaction[];
  reviewFlags: unknown[];
} {
  const events: ItemEvent[] = [];
  paragraphs.forEach((paragraph, paragraphIndex) => {
    const sentences = paragraph.split(/(?<=[.!?])\s+/);
    const paragraphOptional = /\b(?:may|if you wish|if you choose|if you decide|decide whether or not to keep)\b/i.test(paragraph);
    for (const [sentenceIndex, sentence] of sentences.entries()) {
      if (
        /\berase all (?:your )?weapons and backpack items\b|\berase all.*backpack\b/i.test(
          sentence,
        )
      ) {
        events.push({
          type: 'clearInventory',
          quantity: 1,
          locations: ['weapons', 'backpack'],
          sourceText: sentence,
          paragraphIndex,
          confidence: 'high',
          reviewRequired: false,
        });
      }
      if (/\b(?:take|takes|took) your backpack and weapons\b/i.test(sentence)) {
        events.push({
          type: 'clearInventory',
          quantity: 1,
          locations: ['backpack', 'weapons'],
          sourceText: sentence,
          paragraphIndex,
          confidence: 'high',
          reviewRequired: false,
        });
        continue;
      }
      const randomItemStolen = /\bone item is stolen from your backpack\b/i.test(sentence);
      if (randomItemStolen) {
        events.push({
          type: 'removeItem',
          itemId: 'random-backpack-item',
          quantity: 1,
          sourceText: sentence,
          paragraphIndex,
          confidence: 'high',
          reviewRequired: true,
        });
        continue;
      }
      const mentionsWithContext = itemMentions(sentence).map((mention) => ({
        mention,
        itemSentence: sentence,
        sourceText: sentence,
        fromActionChart: /\b(?:mark|remember to mark)\b[^.]{0,80}\baction chart\b/i.test(sentence),
      }));
      if (sentenceIndex > 0) {
        const previousSentence = sentences[sentenceIndex - 1];
        if (/\b(?:take|takes|took)\s+(?:them|it)\b/i.test(sentence)) {
          for (const mention of itemMentions(previousSentence)) {
            if (mention.itemId !== 'backpack' && mention.itemId !== 'meal') {
              mentionsWithContext.push({
                mention,
                itemSentence: previousSentence,
                sourceText: `${previousSentence.trim()} ${sentence.trim()}`,
                fromActionChart: false,
              });
            }
          }
        }
        if (/\bmark\s+(?:this|these|it|them)\s+on\s+(?:your\s+)?(?:kai\s+)?action chart\b/i.test(sentence)) {
          for (const mention of itemMentions(previousSentence)) {
            if (mention.itemId !== 'backpack') {
              mentionsWithContext.push({
                mention,
                itemSentence: previousSentence,
                sourceText: `${previousSentence.trim()} ${sentence.trim()}`,
                fromActionChart: true,
              });
            }
          }
        }
      }
      // Match the Python parser's per-sentence de-duplication. If an Action
      // Chart follow-up names the same item, that context wins because it
      // carries the persistence semantics needed by the game engine.
      const uniqueMentions = new Map<
        string,
        (typeof mentionsWithContext)[number]
      >();
      for (const context of mentionsWithContext) {
        const existing = uniqueMentions.get(context.mention.itemId);
        if (!existing || context.fromActionChart) {
          uniqueMentions.set(context.mention.itemId, context);
        }
      }
      for (const context of uniqueMentions.values()) {
        const { mention, itemSentence, sourceText, fromActionChart } = context;
        if (
          mention.itemId === 'backpack' &&
          (!/\b(?:find|found|discover|discovered|two|three|four|five|a|an)\s+(?:\w+\s+)*backpacks?\b/i.test(
            sentence,
          ) ||
            /\b(?:in|into|from|of|no longer have|have no)\s+(?:your\s+)?backpack\b|\bsingle backpack item\b/i.test(
              sentence,
            ))
        ) {
          continue;
        }
        const preceding = itemSentence.slice(0, mention.index);
        if (
          /\b(?:no|not|never|without|neither)\s+(?:a|an|any|the)?\s*$/i.test(preceding)
        ) {
          continue;
        }
        const explicitQuantity = quantityBefore(preceding);
        const quantity = explicitQuantity ?? 1;
        const detectedType = fromActionChart
          ? mention.itemId === 'gold-crowns'
            ? 'addGold'
            : 'addItem'
          : getItemEventType(mention.itemId, sentence);
        const unknownGoldAmount =
          (detectedType === 'addItem' || detectedType === 'addGold') &&
          mention.itemId === 'gold-crowns' &&
          explicitQuantity === undefined &&
          /\bgold crowns\b/i.test(mention.text);
        const type = unknownGoldAmount ? 'addGold' : detectedType;
        if (!type) continue;
        if (
          type === 'addItem' &&
          /\b(?:do not|don't|never)\s+(?:get|find|take|keep|receive|claim|pick up)\b|\bif you\s+(?:get|find|take|receive|claim|pick up)\b/i.test(sentence)
        ) {
          continue;
        }
        const reviewRequired =
          unknownGoldAmount ||
          paragraphOptional ||
          /\b(?:may|if you wish|if you choose|if you decide|either|both)\b/i.test(sentence);
        if (fromActionChart) {
          const previousEvent = [...events]
            .reverse()
            .find(
              (event) =>
                event.paragraphIndex <= paragraphIndex &&
                event.itemId === mention.itemId &&
                (event.type === 'addItem' || event.type === 'addGold'),
            );
          if (previousEvent) {
            previousEvent.actionChart = true;
            previousEvent.sourceText = sourceText;
            if (reviewRequired) {
              previousEvent.optional = true;
              previousEvent.reviewRequired = true;
              previousEvent.confidence = 'review';
            }
            continue;
          }
        }
        events.push({
          type,
          itemId: mention.itemId,
          ...(unknownGoldAmount ? {} : { quantity }),
          sourceText,
          paragraphIndex,
          confidence: reviewRequired ? 'review' : 'high',
          reviewRequired,
          ...(reviewRequired ? { optional: true } : {}),
          ...((fromActionChart || /\baction chart\b/i.test(paragraph)) &&
          mention.itemId === 'gold-crowns' &&
          /\b(?:the\s+)?gold\b(?!\s+crowns?)/i.test(sourceText)
            ? { interactionOnly: true }
            : {}),
          ...(fromActionChart || /\baction chart\b/i.test(paragraph)
            ? { actionChart: true }
            : {}),
        });
      }
    }
  });

  // A later optional Action Chart sentence can refer back to an item named in
  // an earlier paragraph (for example: “You find 6 Gold Crowns. You may keep
  // the Gold…”). Promote the earlier event into the same review interaction
  // so it is not applied automatically before the player makes the choice.
  for (const [eventIndex, event] of events.entries()) {
    if (!event.reviewRequired || !event.actionChart || !event.itemId) continue;
    const previousEvent = events
      .slice(0, eventIndex)
      .reverse()
      .find(
        (candidate) =>
          candidate.itemId === event.itemId &&
          (candidate.type === 'addItem' || candidate.type === 'addGold'),
      );
    if (previousEvent) {
      previousEvent.reviewRequired = true;
      previousEvent.optional = true;
      previousEvent.confidence = 'review';
      previousEvent.actionChart = true;
      previousEvent.sourceText = event.sourceText;
    }
  }

  const grouped = new Map<number, ItemEvent[]>();
  for (const event of events.filter((item) => item.reviewRequired)) {
    const group = grouped.get(event.paragraphIndex) ?? [];
    group.push(event);
    grouped.set(event.paragraphIndex, group);
  }
  const interactions: Interaction[] = [];
  for (const [index, group] of Array.from(grouped.values()).entries()) {
    const sourceText = group
      .map((event) => event.sourceText)
      .sort((left, right) => {
        const score = (text: string) =>
          ( /\b(?:may|either|both|take|keep)\b/i.test(text) ? 2 : 0) +
          ( /\baction chart\b/i.test(text) ? 1 : 0);
        return score(right) - score(left) || right.length - left.length;
      })[0];
    if (group.some((event) => event.itemId === 'random-backpack-item')) {
      interactions.push({
        id: `item-interaction-${index + 1}`,
        type: 'itemSelection',
        prompt: sourceText,
        selectionMode: 'single',
        source: 'backpack',
        effects: [{ type: 'removeSelectedItem', location: 'backpack', quantity: 1 }],
        reviewRequired: true,
        sourceText,
      });
      continue;
    }
    const unique = Array.from(
      new Map(
        group
          .filter(
            (event): event is ItemEvent & { itemId: string } =>
              Boolean(event.itemId),
          )
            .map((event) => [`${event.type}:${event.itemId}`, event]),
      ).values(),
    );
    if (unique.length === 0) continue;
    const removing = group.every((event) => event.type === 'removeItem');
    const adding = group.every(
      (event) => event.type === 'addItem' || event.type === 'addGold',
    );
    let options: InteractionOption[];
    if (removing) {
      options = unique.map((event) => ({
        id: `remove-${event.itemId}`,
        label: `Discard the ${displayName(event.itemId)}`,
        conditions: [{ type: 'hasItem', itemId: event.itemId }],
        effects: [itemEventToEffect({ ...event, reviewRequired: false })],
      }));
      options.push({ id: 'keep-items', label: 'Keep the items', effects: [] });
    } else if (adding) {
      const goldEvent = unique.find((event) => event.itemId === 'gold-crowns');
      const otherEvents = unique.filter((event) => event.itemId !== 'gold-crowns');
      if (goldEvent && otherEvents.length > 0) {
        const shorthandGold = /\b(?:the\s+)?gold\b(?!\s+crowns?)/i.test(sourceText);
        const effectiveGoldEvent = shorthandGold
          ? [...events]
              .reverse()
              .find(
                (event) =>
                  event.itemId === 'gold-crowns' &&
                  event.type === 'addGold' &&
                  (event.quantity ?? 0) > 1,
              ) ?? goldEvent
          : goldEvent;
        const goldInteraction: Interaction = {
          id: `item-interaction-${index + 1}-gold`,
          type: 'itemChoice',
          prompt: `${sourceText} Gold Crowns are a separate choice.`,
          selectionMode: 'single',
          options: [
            {
              id: 'take-gold-crowns',
              label: 'Take the Gold Crowns',
              effects: [itemEventToEffect({ ...effectiveGoldEvent, reviewRequired: false })],
            },
            { id: 'leave-gold-crowns', label: 'Leave the Gold Crowns', effects: [] },
          ],
          reviewRequired: true,
          sourceText,
        };
        const itemOptions = /\bboth\b/i.test(sourceText)
          ? [{
              id: 'take-items',
              label: `Take both ${otherEvents.map((event) => displayName(event.itemId)).join(' and ')}`,
              conditions: otherEvents.flatMap((event) =>
                event.type === 'addItem'
                  ? [{ type: 'canCarry' as const, itemId: event.itemId }]
                  : [],
              ),
              effects: otherEvents.map((event) => itemEventToEffect({ ...event, reviewRequired: false })),
            }]
          : otherEvents.map((event) => ({
              id: `take-${event.itemId}`,
              label: `Take the ${displayName(event.itemId)}`,
              conditions: event.type === 'addItem'
                ? [{ type: 'canCarry' as const, itemId: event.itemId }]
                : [],
              effects: [itemEventToEffect({ ...event, reviewRequired: false })],
            }));
        const itemInteraction: Interaction = {
          id: `item-interaction-${index + 1}-items`,
          type: 'itemChoice',
          prompt: sourceText,
          selectionMode: 'single',
          options: [...itemOptions, { id: 'leave-items', label: 'Leave the items', effects: [] }],
          reviewRequired: true,
          sourceText,
        };
        interactions.push(goldInteraction, itemInteraction);
        continue;
      }
      if (/\bboth\b/i.test(sourceText)) {
        options = [{
          id: 'take-items',
          label: `Take both ${unique.map((event) => displayName(event.itemId)).join(' and ')}`,
          conditions: unique.flatMap((event) =>
            event.type === 'addItem'
              ? [{ type: 'canCarry' as const, itemId: event.itemId }]
              : [],
          ),
          effects: unique.map((event) => itemEventToEffect({ ...event, reviewRequired: false })),
        }];
      } else {
        options = unique.map((event) => ({
          id: `take-${event.itemId}`,
          label: `Take the ${displayName(event.itemId)}`,
          conditions: event.type === 'addItem'
            ? [{ type: 'canCarry' as const, itemId: event.itemId }]
            : [],
          effects: [itemEventToEffect({ ...event, reviewRequired: false })],
        }));
      }
      options.push({ id: 'leave-items', label: 'Leave the items', effects: [] });
    } else {
      options = unique.map((event) => {
        const label =
          event.type === 'addItem' || event.type === 'addGold'
            ? `Take the ${displayName(event.itemId)}`
            : event.type === 'removeItem'
              ? `Discard the ${displayName(event.itemId)}`
              : `Use the ${displayName(event.itemId)}`;
        const conditions: Condition[] =
          event.type === 'addItem'
            ? [{ type: 'canCarry', itemId: event.itemId }]
            : event.type === 'addGold'
              ? []
              : [{ type: 'hasItem', itemId: event.itemId }];
        return {
          id: `action-${event.type}-${event.itemId}`,
          label,
          conditions,
          effects: [itemEventToEffect({ ...event, reviewRequired: false })],
        };
      });
      options.push({ id: 'leave-items', label: 'Leave the items', effects: [] });
    }
    interactions.push({
      id: `item-interaction-${index + 1}`,
      type: 'itemChoice',
      prompt: sourceText,
      selectionMode: 'single',
      options,
      reviewRequired: true,
      sourceText,
    });
  }

  const reviewFlags = interactions.map((interaction) => ({
    type: 'ambiguous-action',
    message: 'Action requires manual review',
    sourceText: interaction.sourceText,
  }));
  return { events, interactions, reviewFlags };
}

function itemMentions(
  sentence: string,
): Array<{ itemId: string; index: number; text: string }> {
  const matches: Array<{ itemId: string; index: number; end: number; text: string }> = [];
  const claimed: Array<{ start: number; end: number }> = [];
  for (const alias of ITEM_ALIASES) {
    alias.pattern.lastIndex = 0;
    for (const match of sentence.matchAll(alias.pattern)) {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      if (claimed.some((range) => range.start < end && start < range.end)) continue;
      claimed.push({ start, end });
      matches.push({ itemId: alias.id, index: start, end, text: match[0] });
    }
  }
  return matches
    .sort((left, right) => left.index - right.index)
    .map(({ itemId, index, text }) => ({ itemId, index, text }));
}

function getItemEventType(itemId: string, sentence: string): ItemEvent['type'] | undefined {
  if (
    itemId === 'meal' &&
    (/\byou\b[^.]{0,50}\b(?:eat|eats|eating)\b|\b(?:must|should|need to|have to)\s+(?:now\s+)?eat\b|^\s*eat\b/i.test(
      sentence,
    ) ||
      /\bmust\s+(?:now\s+)?take\s+(?:a\s+)?meal\b/i.test(sentence))
  ) {
    return 'consumeMeal';
  }
  if (
    itemId === 'healing-potion' &&
    ITEM_USE_RE.test(sentence) &&
    /\b(?:use|drink|swallow)/i.test(sentence)
  ) {
    return 'consumePotion';
  }
  if (ITEM_REMOVE_RE.test(sentence) && !/\bgives you\b/i.test(sentence)) {
    return itemId === 'gold-crowns' ? 'removeGold' : 'removeItem';
  }
  if (ITEM_ADD_RE.test(sentence)) {
    return itemId === 'gold-crowns' ? 'addGold' : 'addItem';
  }
  return undefined;
}

function itemEventToEffect(event: ItemEvent): Effect {
  if (event.type === 'addGold' || event.type === 'removeGold') {
    return {
      type: event.type,
      amount: event.quantity ?? null,
      ...(event.quantity === undefined
        ? { reviewRequired: true, sourceText: event.sourceText }
        : {}),
    };
  }
  if (event.type === 'clearInventory') {
    return {
      type: 'clearInventory',
      locations: event.locations,
    };
  }
  if (event.type === 'consumeMeal' || event.type === 'consumePotion') {
    return {
      type: event.type,
      ...(event.itemId ? { itemId: event.itemId } : {}),
      quantity: event.quantity ?? 1,
    };
  }
  if (!event.itemId) throw new Error('An imported item action is missing its item ID.');
  const alias = ITEM_ALIASES.find((item) => item.id === event.itemId);
  if (event.itemId === 'random-backpack-item') {
    return { type: 'removeSelectedItem', location: 'backpack', quantity: 1 };
  }
  if (!alias) throw new Error(`Unsupported imported item "${event.itemId}".`);
  return {
    type: event.type,
    itemId: event.itemId,
    quantity: event.quantity ?? 1,
    location: alias.location,
    ...(event.actionChart ? { actionChart: true } : {}),
  };
}

function quantityBefore(text: string): number | undefined {
  const match =
    /\b(?<quantity>\d+|a|an|one|single|another|two|three|four|five|six|seven|eight|nine|ten)\s+(?:of\s+the\s+)?$/i.exec(
      text,
    );
  if (!match?.groups?.quantity) return undefined;
  const token = match.groups.quantity.toLowerCase();
  return Number(token) || QUANTITY_WORDS[token] || 1;
}

function matchItemId(text: string): string | undefined {
  const match = itemMentions(text)[0];
  return match?.itemId;
}

function displayName(itemId: string): string {
  return itemId.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function basename(path: string): string {
  return path.split('/').at(-1) ?? path;
}

function normalizeSectionId(sectionId: string): string {
  return sectionId.replace(/^0+(?=\d)/, '');
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function yieldToWorker(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
