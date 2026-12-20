<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import { useGameStore } from '@/stores/gameStore';

const store = useGameStore();
const route = useRoute();
const router = useRouter();

function goHome() {
  router.push({ name: 'home' });
}

function goSheet() {
  router.push({ name: 'character-sheet' });
}

function goAdventure() {
  router.push({ name: 'adventure' });
}

function goCreator() {
  router.push({ name: 'story-creator' });
}

function goAccessibleHome() {
  router.push({ name: 'accessible-home' });
}
</script>

<template>
  <header class="app-header">
    <div class="header-inner">
      <button type="button" class="brand-btn" @click="goHome">
        <span class="brand-crest" aria-hidden="true">⚔</span>
        <span class="brand-title">Chronicle Engine</span>
      </button>

      <nav class="header-nav" aria-label="Primary navigation">
        <button
          v-if="route.name !== 'story-creator'"
          type="button"
          class="btn btn-sm btn-ghost"
          @click="goCreator"
        >
          Creator
        </button>
        <button
          v-if="store.state && route.name !== 'adventure'"
          type="button"
          class="btn btn-sm btn-primary"
          @click="goAdventure"
        >
          Adventure
        </button>
        <button
          v-if="store.state && route.name !== 'character-sheet'"
          type="button"
          class="btn btn-sm"
          @click="goSheet"
        >
          Character
        </button>
        <button
          v-if="route.name !== 'accessible-home' && route.name !== 'accessible-create-character' && route.name !== 'accessible-adventure'"
          type="button"
          class="btn btn-sm btn-ghost"
          @click="goAccessibleHome"
        >
          Accessible mode
        </button>
        <button
          v-if="route.name !== 'home'"
          type="button"
          class="btn btn-sm btn-ghost"
          @click="goHome"
        >
          Menu
        </button>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 20;
  background:
    linear-gradient(180deg, rgba(28, 17, 12, 0.98), rgba(15, 10, 8, 0.96));
  backdrop-filter: blur(8px);
  border-bottom: 1px solid rgba(178, 123, 50, 0.82);
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.28);
}

.header-inner {
  max-width: 1080px;
  margin: 0 auto;
  padding: 0.65rem 1rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 0.75rem;
}

@media (min-width: 768px) {
  .header-inner {
    padding: 0.75rem 2rem;
  }
}

.brand-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background: none;
  border: none;
  padding: 0.25rem 0;
  cursor: pointer;
  color: var(--text-primary);
  min-width: 0;
}

.brand-crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--bg-elevated);
  border: 1px solid var(--border-accent);
  color: var(--accent-gold);
  font-size: 0.95rem;
  box-shadow: inset 0 0 0 2px rgba(214, 154, 69, 0.2);
  flex-shrink: 0;
}

.brand-title {
  font-family: var(--font-story);
  font-size: 1.1rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  white-space: nowrap;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.header-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

@media (max-width: 640px) {
  .header-inner {
    align-items: stretch;
    padding: 0.55rem 0.75rem;
  }

  .brand-btn {
    width: 100%;
  }

  .brand-title {
    font-size: 0.94rem;
  }

  .header-nav {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .header-nav .btn {
    min-width: 0;
    padding-inline: 0.35rem;
    font-size: 0.75rem;
  }
}
</style>
