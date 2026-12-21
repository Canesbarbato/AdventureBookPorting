import type { Adventure, AdventureSummary } from '@/types/game';

export interface AdventureValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export const CURRENT_ADVENTURE_SCHEMA_VERSION = 1 as const;

export interface AdventureGraphReport {
  reachable: string[];
  unreachable: string[];
  missingTargets: string[];
  unresolvedPuzzles: string[];
}

export function auditAdventureGraph(adventure: Adventure): AdventureGraphReport {
  const { nodes } = adventure;
  const missingTargets: string[] = [];
  const unresolvedPuzzles: string[] = [];
  const reachable = new Set<string>();
  const queue = [adventure.startingNode];
  const targets = (id: string): string[] => {
    const node = nodes[id];
    if (!node) return [];
    const puzzle = node.numberedPuzzle;
    if (puzzle && !puzzle.correctTarget && !puzzle.outcomes?.length && !node.choices.length) unresolvedPuzzles.push(id);
    return [
      ...node.choices.map((choice) => choice.target),
      ...(node.diceCheck?.outcomes ?? []).map((outcome) => outcome.target),
      ...(puzzle?.outcomes ?? []).map((outcome) => outcome.target),
      puzzle?.correctTarget,
      puzzle?.invalidTarget,
      node.combat?.victoryTarget,
      node.combat?.defeatTarget,
      node.combat?.evasionTarget,
    ].filter((target): target is string => Boolean(target));
  };
  for (let index = 0; index < queue.length; index += 1) {
    const id = queue[index];
    if (!nodes[id]) {
      missingTargets.push(id);
      continue;
    }
    if (reachable.has(id)) continue;
    reachable.add(id);
    queue.push(...targets(id));
  }
  // Inspect disconnected sections as well: broken links there still need review.
  for (const id of Object.keys(nodes)) {
    if (!reachable.has(id)) {
      for (const target of targets(id)) if (!nodes[target]) missingTargets.push(target);
    }
  }
  return {
    reachable: [...reachable].sort(),
    unreachable: Object.keys(nodes).filter((id) => !reachable.has(id)).sort(),
    missingTargets: [...new Set(missingTargets)].sort(),
    unresolvedPuzzles: [...new Set(unresolvedPuzzles)].sort(),
  };
}

export function validateAdventure(candidate: unknown): AdventureValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return { valid: false, errors: ['Adventure JSON must be an object.'], warnings };
  }

  const adv = candidate as Partial<Adventure>;

  if (!adv.id || typeof adv.id !== 'string') {
    errors.push('Missing required string field "id".');
  }
  if (!adv.title || typeof adv.title !== 'string') {
    errors.push('Missing required string field "title".');
  }
  if (adv.schemaVersion !== undefined && adv.schemaVersion !== CURRENT_ADVENTURE_SCHEMA_VERSION) {
    errors.push(
      `Unsupported adventure schemaVersion "${String(adv.schemaVersion)}". Expected ${CURRENT_ADVENTURE_SCHEMA_VERSION}.`,
    );
  } else if (adv.schemaVersion === undefined) {
    warnings.push(
      `Adventure has no schemaVersion; assuming legacy schema ${CURRENT_ADVENTURE_SCHEMA_VERSION}.`,
    );
  }
  if (adv.version !== undefined && typeof adv.version !== 'string') {
    errors.push('Field "version" must be a string when provided.');
  }
  for (const [field, value] of Object.entries({
    series: adv.series,
    author: adv.author,
    subtitle: adv.subtitle,
    sourceFormat: adv.sourceFormat,
  })) {
    if (value !== undefined && typeof value !== 'string') {
      errors.push(`Field "${field}" must be a string when provided.`);
    }
  }
  if (adv.bookNumber !== undefined && (!Number.isInteger(adv.bookNumber) || adv.bookNumber < 1)) {
    errors.push('Field "bookNumber" must be a positive integer when provided.');
  }
  if (!adv.startingNode || typeof adv.startingNode !== 'string') {
    errors.push('Missing required string field "startingNode".');
  }
  if (!adv.nodes || typeof adv.nodes !== 'object' || Array.isArray(adv.nodes)) {
    errors.push('Missing required "nodes" map.');
    return { valid: false, errors, warnings };
  }

  if (adv.startingNode && !adv.nodes[adv.startingNode]) {
    errors.push(`startingNode "${adv.startingNode}" does not exist in nodes.`);
  }

  for (const [nodeId, node] of Object.entries(adv.nodes)) {
    if (!node || typeof node !== 'object') {
      errors.push(`Node "${nodeId}" is invalid.`);
      continue;
    }
    if (!Array.isArray(node.text)) {
      errors.push(`Node "${nodeId}" is missing a text array.`);
    }
    if (!Array.isArray(node.choices)) {
      errors.push(`Node "${nodeId}" is missing a choices array.`);
    } else {
      for (const choice of node.choices) {
        if (!choice.target || !adv.nodes[choice.target]) {
          warnings.push(
            `Node "${nodeId}" choice "${choice.label}" points to missing target "${choice.target}".`,
          );
        }
      }
    }
    if (node.combat) {
      if (!adv.nodes[node.combat.victoryTarget]) {
        warnings.push(
          `Node "${nodeId}" combat victoryTarget "${node.combat.victoryTarget}" is missing.`,
        );
      }
      if (node.combat.defeatTarget && !adv.nodes[node.combat.defeatTarget]) {
        warnings.push(
          `Node "${nodeId}" combat defeatTarget "${node.combat.defeatTarget}" is missing.`,
        );
      }
      if (node.combat.evasionTarget && !adv.nodes[node.combat.evasionTarget]) {
        warnings.push(`Node "${nodeId}" combat evasionTarget "${node.combat.evasionTarget}" is missing.`);
      }
    }
    for (const outcome of node.diceCheck?.outcomes ?? []) {
      if (!adv.nodes[outcome.target]) warnings.push(`Node "${nodeId}" dice outcome points to missing target "${outcome.target}".`);
    }
    const puzzle = node.numberedPuzzle;
    for (const target of [puzzle?.correctTarget, puzzle?.invalidTarget, ...(puzzle?.outcomes ?? []).map((outcome) => outcome.target)]) {
      if (target && !adv.nodes[target]) warnings.push(`Node "${nodeId}" puzzle points to missing target "${target}".`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function parseAdventureJson(jsonText: string): {
  adventure: Adventure;
  warnings: string[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    throw new Error(
      `Invalid JSON syntax: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  const validation = validateAdventure(parsed);
  if (!validation.valid) {
    throw new Error(`Invalid adventure format: ${validation.errors.join(' ')}`);
  }

  return {
    adventure: parsed as Adventure,
    warnings: validation.warnings,
  };
}

export function summarizeAdventure(adventure: Adventure): AdventureSummary {
  return {
    id: adventure.id,
    title: adventure.title,
    subtitle: adventure.subtitle,
    summary: adventure.summary,
    nodeCount: Object.keys(adventure.nodes).length,
    estimatedMinutes: adventure.estimatedMinutes,
  };
}
