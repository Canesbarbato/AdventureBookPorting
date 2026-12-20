import { describe, expect, it } from 'vitest';
import adventureSchema from '../src/adventure.schema.json';
import {
  CURRENT_ADVENTURE_SCHEMA_VERSION,
  parseAdventureJson,
  validateAdventure,
} from '../src/services/adventureLoader';

const minimalAdventure = {
  id: 'schema-test',
  title: 'Schema Test',
  schemaVersion: 1,
  version: '1.0.0',
  summary: 'A schema fixture.',
  startingNode: 'section-1',
  nodes: {
    'section-1': {
      id: 'section-1',
      title: 'Opening',
      text: ['The story begins.'],
      choices: [],
    },
  },
};

describe('versioned adventure format', () => {
  it('publishes schema version 1 and accepts a generated adventure', () => {
    expect(CURRENT_ADVENTURE_SCHEMA_VERSION).toBe(1);
    expect(adventureSchema.properties.schemaVersion.const).toBe(1);
    expect(validateAdventure(minimalAdventure)).toMatchObject({ valid: true, errors: [] });
  });

  it('rejects unsupported schema versions', () => {
    const result = validateAdventure({ ...minimalAdventure, schemaVersion: 2 });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain('Unsupported adventure schemaVersion');
  });

  it('keeps legacy JSON readable while reporting the migration warning', () => {
    const { schemaVersion: _schemaVersion, ...legacy } = minimalAdventure;
    const result = parseAdventureJson(JSON.stringify(legacy));
    expect(result.adventure.id).toBe('schema-test');
    expect(result.warnings).toContain(
      'Adventure has no schemaVersion; assuming legacy schema 1.',
    );
  });
});
