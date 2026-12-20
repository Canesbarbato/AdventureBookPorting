import { describe, expect, it } from 'vitest';
import { MAGNAKAI_DISCIPLINES, getMagnakaiLoreCircleBonuses } from '@/data/magnakaiRules';
import { getRuleProfile } from '@/rules/profiles';

describe('Magnakai rule profile', () => {
  it('defines the ten Magnakai Disciplines and three-discipline starting selection', () => {
    const profile = getRuleProfile('lone-wolf-magnakai');
    expect(profile.status).toBe('implemented');
    expect(profile.disciplines).toHaveLength(10);
    expect(profile.disciplines?.map((discipline) => discipline.id)).toEqual(
      MAGNAKAI_DISCIPLINES.map((discipline) => discipline.id),
    );
    expect(profile.settings.disciplineSelection).toEqual({ available: 10, required: 3 });
    expect(profile.settings.startingRank).toBe('Kai Master Superior');
    expect(profile.settings.carryOverFrom).toEqual(['lone-wolf-kai']);
  });

  it('calculates completed Lore-circle bonuses without double counting disciplines', () => {
    expect(getMagnakaiLoreCircleBonuses([
      'magnakai-weaponmastery',
      'magnakai-huntmastery',
      'magnakai-animal-control',
      'magnakai-curing',
    ])).toEqual({ combatSkill: 1, endurance: 5 });
  });

  it('keeps Magnakai equipment limits faithful to the rules', () => {
    const profile = getRuleProfile('lone-wolf-magnakai');
    expect(profile.settings.inventory).toEqual({
      maxWeapons: 2,
      maxBackpackItems: 8,
      maxGold: 50,
    });
    expect(profile.defaultItems).toHaveProperty('bow');
    expect(profile.defaultItems).toHaveProperty('quiver');
    expect(profile.defaultItems).toHaveProperty('padded-leather-waistcoat');
  });
});
