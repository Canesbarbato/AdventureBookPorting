<script setup lang="ts">
import AssetIcon from '@/components/AssetIcon.vue';
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useGameStore } from '@/stores/gameStore';

const store = useGameStore();
const route = useRoute();
const router = useRouter();
const menuOpen = ref(false);
watch(() => route.fullPath, () => { menuOpen.value = false; });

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
  router.push(route.name === 'adventure'
    ? { name: 'accessible-adventure', query: route.query }
    : { name: 'accessible-home' });
}
</script>

<template>
  <header class="app-header">
    <div class="header-inner">
      <button type="button" class="brand-btn" @click="goHome">
        <AssetIcon name="combat" :size="30" />
        <span class="brand-title">Chronicle Engine</span>
      </button>

      <div class="header-actions">
      <button v-if="store.state && route.name === 'adventure'" type="button" class="character-shortcut" @click="goSheet">Character</button>
      <button type="button" class="menu-toggle" :aria-expanded="menuOpen" aria-controls="main-menu" aria-label="Toggle navigation menu" @click="menuOpen = !menuOpen" @keydown.esc="menuOpen = false">
        <span aria-hidden="true">☰</span><span>Menu</span>
      </button>
      </div>
      <nav id="main-menu" v-show="menuOpen" class="header-nav" aria-label="Primary navigation" @click="menuOpen = false" @keydown.esc="menuOpen = false">
        <div id="adventure-menu-actions" class="adventure-menu-actions"></div>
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
          v-if="route.name !== 'home' && route.name !== 'adventure'"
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
  background: #10211a;
  backdrop-filter: blur(8px);
  border-bottom: 1px solid #6c9980;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.28);
}

.header-inner {
  position: relative;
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
  position: absolute;
  top: 100%;
  right: 1rem;
  width: min(22rem, calc(100vw - 2rem));
  max-height: calc(100vh - 5rem);
  overflow-y: auto;
  display: grid;
  gap: .45rem;
  padding: .8rem;
  border: 2px solid #789981;
  background: #10251f;
  box-shadow: 0 12px 24px #000b;
}

.header-actions { display: flex; align-items: center; gap: .4rem; }
.character-shortcut { min-height: 48px; padding: .5rem .75rem; background: #254c38; color: var(--text-primary); font-weight: 600; cursor: pointer; }
.character-shortcut:focus-visible { outline: 3px solid var(--accent-gold-hover); outline-offset: 2px; }
.menu-toggle {
  display: inline-flex;
  align-items: center;
  gap: .5rem;
  min-height: 48px;
  padding: .5rem .85rem;
  border: 1px solid #789981;
  background: #193a30;
  color: #f3f8e9;
  cursor: pointer;
}
.menu-toggle span:first-child { font-size: 1.3rem; }
.header-nav :deep(.adventure-menu-actions) { display: grid; gap: .45rem; }
.header-nav :deep(.btn) { width: 100%; min-height: 48px; justify-content: flex-start; }

@media (max-width: 640px) {
  .header-inner {
    align-items: center;
    padding: 0.55rem 0.75rem;
  }

  .brand-btn {
    width: auto;
  }

  .brand-title {
    font-size: 0.94rem;
  }

  .header-nav {
    right: .75rem;
    width: min(22rem, calc(100vw - 1.5rem));
  }

  .header-nav .btn {
    min-width: 0;
    padding-inline: 0.35rem;
    font-size: 0.75rem;
  }
}
</style>
