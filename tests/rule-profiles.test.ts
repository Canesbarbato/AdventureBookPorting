import { describe, expect, it } from 'vitest';
import { getRuleProfile, ruleProfileForBook } from '@/rules/profiles';

describe('rule profiles', () => {
  it('maps Lone Wolf books to progression profiles', () => {
    expect(ruleProfileForBook('lone-wolf', 1)).toBe('lone-wolf-kai');
    expect(ruleProfileForBook('lone-wolf', 6)).toBe('lone-wolf-magnakai');
    expect(ruleProfileForBook('lone-wolf', 13)).toBe('lone-wolf-grand-master');
    expect(ruleProfileForBook('lone-wolf', 21)).toBe('lone-wolf-new-order');
  });

  it('keeps Freeway Warrior rules separate from Kai rules', () => {
    const profile = getRuleProfile('freeway-warrior');
    expect(profile.status).toBe('planned');
    expect(profile.skills?.map((skill) => skill.id)).toEqual([
      'driving', 'shooting', 'field-craft', 'stealth', 'perception',
    ]);
    expect(profile.features).toContain('ammunition');
    expect(profile.features).not.toContain('kai-disciplines');
  });

  it('marks the current Kai profile as implemented', () => {
    expect(getRuleProfile('lone-wolf-kai').status).toBe('implemented');
  });
});
