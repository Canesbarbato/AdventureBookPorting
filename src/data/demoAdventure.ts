import type { Adventure } from '@/types/game';

/** Public smoke-test content. It contains no sourcebook-derived text or assets. */
export const DEMO_ADVENTURE: Adventure = {
  id: 'public-smoke-test',
  title: 'The Lantern at Dusk',
  schemaVersion: 1,
  subtitle: 'Public Engine Smoke Test',
  version: '1.0.0',
  summary: 'A short synthetic adventure for checking the public deployment on mobile devices.',
  estimatedMinutes: 2,
  startingNode: 'section-1',
  sourceFormat: 'synthetic-demo',
  nodes: {
    'section-1': {
      id: 'section-1',
      title: 'The Forked Road',
      text: ['A brass lantern hangs from a weathered signpost. Two paths disappear into the dusk.'],
      choices: [
        { id: 'take-lantern', label: 'Take the lantern and follow the river', target: 'section-2' },
        { id: 'leave-lantern', label: 'Leave the lantern and climb the hill', target: 'section-3' },
      ],
    },
    'section-2': {
      id: 'section-2',
      title: 'The River Path',
      text: ['The lantern reveals a safe crossing. By dawn, you reach the village gates.'],
      choices: [],
      ending: 'victory',
      terminal: true,
    },
    'section-3': {
      id: 'section-3',
      title: 'The Silent Hill',
      text: ['Mist closes around the hilltop and the road vanishes beneath your feet.'],
      choices: [],
      ending: 'death',
      terminal: true,
    },
  },
};
