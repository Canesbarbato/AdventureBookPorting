<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { getLocalImportAsset } from '@/services/browserImport/localImportStorage';
import type { IllustrationMetadata } from '@/types/game';

const props = defineProps<{
  illustrations?: IllustrationMetadata[];
  adventureId?: string;
}>();

const isDevelopment = import.meta.env.DEV;
const unavailableAssets = ref<string[]>([]);
const localAssetSources = ref<Record<string, string>>({});
let loadGeneration = 0;

function illustrationSource(asset: string): string | undefined {
  if (asset.startsWith('local:')) return localAssetSources.value[asset];
  return isDevelopment ? `/__dev-illustrations/${encodeURIComponent(asset)}` : undefined;
}

function markUnavailable(asset: string): void {
  unavailableAssets.value = [...unavailableAssets.value, asset];
}

watch(
  () => [props.adventureId, ...(props.illustrations ?? []).map((item) => item.asset)],
  async () => {
    const generation = ++loadGeneration;
    for (const source of Object.values(localAssetSources.value)) {
      URL.revokeObjectURL(source);
    }
    localAssetSources.value = {};
    unavailableAssets.value = [];
    if (!props.adventureId) return;

    const sources: Record<string, string> = {};
    for (const illustration of props.illustrations ?? []) {
      if (!illustration.asset.startsWith('local:')) continue;
      const path = illustration.asset.slice('local:'.length);
      const blob = await getLocalImportAsset(props.adventureId, path);
      if (generation !== loadGeneration) {
        for (const source of Object.values(sources)) {
          URL.revokeObjectURL(source);
        }
        return;
      }
      if (blob) sources[illustration.asset] = URL.createObjectURL(blob);
    }
    if (generation === loadGeneration) localAssetSources.value = sources;
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  loadGeneration += 1;
  for (const source of Object.values(localAssetSources.value)) {
    URL.revokeObjectURL(source);
  }
});
</script>

<template>
  <div v-if="illustrations && illustrations.length" class="illustrations-stack">
    <figure
      v-for="ill in illustrations"
      :key="ill.asset"
      v-show="illustrationSource(ill.asset) && !unavailableAssets.includes(ill.asset)"
      class="illustration-slot"
      :class="`cat-${ill.category}`"
      :aria-label="ill.name"
    >
      <div class="illustration-frame">
        <img
          v-if="illustrationSource(ill.asset) && !unavailableAssets.includes(ill.asset)"
          class="illustration-image"
          :src="illustrationSource(ill.asset)"
          :alt="ill.alt || ill.name"
          loading="lazy"
          decoding="async"
          @error="markUnavailable(ill.asset)"
        />
        <figcaption class="illustration-caption">
          <strong>{{ ill.name }}</strong>
          <span class="small-text"> · {{ ill.category }}</span>
        </figcaption>
      </div>
    </figure>
  </div>
</template>

<style scoped>
.illustrations-stack {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.illustration-slot { margin: 0; }
.illustration-frame { text-align: center; }

.illustration-image {
  display: block;
  width: 100%;
  max-height: 28rem;
  object-fit: contain;
  border-radius: var(--radius-sm);
}

.illustration-caption {
  color: var(--text-secondary);
  font-size: 0.88rem;
}
</style>
