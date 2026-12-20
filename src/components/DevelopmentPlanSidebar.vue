<script setup lang="ts">
defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

const milestones = [
  {
    number: '01',
    title: 'Foundation & GitHub Pages',
    status: 'done',
    detail: 'Vite/Vue app, repository, deployment and mobile smoke test.',
  },
  {
    number: '02',
    title: 'Browser XHTML/EPUB parser',
    status: 'done',
    detail: 'Worker-based import, local storage, semantic JSON and image references.',
  },
  {
    number: '03',
    title: 'Flight from the Dark parity',
    status: 'done',
    detail: '350 nodes, choices, combats, illustrations and full-run verification.',
  },
  {
    number: '04',
    title: 'Items, Gold & optional effects',
    status: 'done',
    detail: 'Independent Gold decisions, Action Chart actions and reviewable effects.',
  },
  {
    number: '05',
    title: 'Import the Project Aon library',
    status: 'active',
    detail: 'Download and compare Kai, Magnakai, Grand Master and New Order books.',
  },
  {
    number: '06',
    title: 'Rule profiles & progression',
    status: 'next',
    detail: 'Separate Kai, Magnakai, Grand Master, New Order and World of Lone Wolf rules.',
  },
  {
    number: '07',
    title: 'Automated accessibility audit',
    status: 'active',
    detail: 'Playwright keyboard flows, ARIA checks and axe-core WCAG reports.',
  },
  {
    number: '08',
    title: 'Assets & visual polish',
    status: 'next',
    detail: 'Replace proof assets, refine mobile layouts and improve illustrations.',
  },
  {
    number: '09',
    title: 'Release testing',
    status: 'next',
    detail: 'Full-book runs, import regression suite and mobile/tablet QA.',
  },
] as const;
</script>

<template>
  <Transition name="plan-fade">
    <div v-if="open" class="plan-layer" @click.self="emit('close')">
      <aside
        class="plan-sidebar"
        role="dialog"
        aria-modal="true"
        aria-labelledby="development-plan-title"
      >
        <div class="plan-header">
          <div>
            <p class="plan-eyebrow">Chronicle Engine</p>
            <h2 id="development-plan-title">Development plan</h2>
          </div>
          <button
            type="button"
            class="plan-close"
            aria-label="Close development plan"
            @click="emit('close')"
          >
            ×
          </button>
        </div>

        <p class="plan-summary">
          Parser, game engine, accessibility and content expansion roadmap.
        </p>

        <ol class="milestone-list">
          <li v-for="milestone in milestones" :key="milestone.number" class="milestone">
            <span class="milestone-marker" :class="`is-${milestone.status}`" aria-hidden="true">
              {{ milestone.status === 'done' ? '✓' : milestone.number }}
            </span>
            <div class="milestone-content">
              <div class="milestone-heading">
                <h3>{{ milestone.title }}</h3>
                <span class="milestone-status" :class="`status-${milestone.status}`">
                  {{ milestone.status === 'done' ? 'Done' : milestone.status === 'active' ? 'Active' : 'Next' }}
                </span>
              </div>
              <p>{{ milestone.detail }}</p>
            </div>
          </li>
        </ol>
      </aside>
    </div>
  </Transition>
</template>

<style scoped>
.plan-layer {
  position: fixed;
  inset: 0;
  z-index: 40;
  background: rgba(5, 4, 3, 0.62);
}

.plan-sidebar {
  width: min(390px, 92vw);
  height: 100%;
  margin-left: auto;
  overflow-y: auto;
  padding: 1.25rem 1rem 2rem;
  background: linear-gradient(160deg, #211a14 0%, #100d0b 78%);
  border-left: 1px solid var(--border-accent);
  box-shadow: -16px 0 42px rgba(0, 0, 0, 0.4);
}

.plan-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid rgba(173, 132, 72, 0.35);
}

.plan-eyebrow {
  margin: 0 0 0.25rem;
  color: var(--accent-gold);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.plan-header h2 {
  margin: 0;
  color: var(--text-primary);
  font-family: var(--font-story);
  font-size: 1.55rem;
}

.plan-close {
  width: 2.4rem;
  height: 2.4rem;
  border: 1px solid var(--border-accent);
  border-radius: 0.5rem;
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-primary);
  font-size: 1.5rem;
  cursor: pointer;
}

.plan-summary {
  margin: 1rem 0 1.25rem;
  color: var(--text-secondary);
  line-height: 1.5;
}

.milestone-list {
  display: grid;
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.milestone {
  display: grid;
  grid-template-columns: 2rem 1fr;
  gap: 0.7rem;
  position: relative;
}

.milestone:not(:last-child)::after {
  position: absolute;
  top: 2rem;
  bottom: -1rem;
  left: 0.92rem;
  width: 1px;
  background: rgba(173, 132, 72, 0.32);
  content: '';
}

.milestone-marker {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border: 1px solid var(--border-accent);
  border-radius: 50%;
  background: #17110d;
  color: var(--text-secondary);
  font-size: 0.68rem;
  font-weight: 700;
}

.milestone-marker.is-done {
  background: rgba(72, 132, 84, 0.22);
  border-color: #709b73;
  color: #b7dbb7;
}

.milestone-marker.is-active {
  background: rgba(194, 143, 57, 0.2);
  border-color: var(--accent-gold);
  color: var(--accent-gold);
}

.milestone-content {
  min-width: 0;
}

.milestone-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.milestone-heading h3 {
  margin: 0;
  color: var(--text-primary);
  font-size: 0.92rem;
}

.milestone-content p {
  margin: 0.25rem 0 0;
  color: var(--text-secondary);
  font-size: 0.8rem;
  line-height: 1.45;
}

.milestone-status {
  flex-shrink: 0;
  font-size: 0.63rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.status-done { color: #a9d0a8; }
.status-active { color: var(--accent-gold); }
.status-next { color: var(--text-secondary); }

.plan-fade-enter-active,
.plan-fade-leave-active { transition: opacity 0.18s ease; }
.plan-fade-enter-from,
.plan-fade-leave-to { opacity: 0; }

@media (max-width: 640px) {
  .plan-sidebar {
    width: 100%;
    max-width: none;
    border-left: 0;
  }
}
</style>
