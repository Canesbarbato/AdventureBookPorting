<script setup lang="ts">
import { ref } from 'vue';
import { useGameStore } from '@/stores/gameStore';
import { sourceBundleFromEpub } from '@/services/browserImport/epubAdapter';
import { parseInWorker } from '@/services/browserImport/workerClient';
import { sourceBundleFromFiles } from '@/services/browserImport/sourceBundle';
import { sourceBundleFromZip } from '@/services/browserImport/zipAdapter';
import type { ImportDiagnostic } from '@/services/browserImport/semanticParser';

const store = useGameStore();
const fileInput = ref<HTMLInputElement | null>(null);
const folderInput = ref<HTMLInputElement | null>(null);
const zipInput = ref<HTMLInputElement | null>(null);
const epubInput = ref<HTMLInputElement | null>(null);
const isImporting = ref(false);
const progress = ref<{ completed: number; total: number } | null>(null);
const notice = ref<string | null>(null);
const error = ref<string | null>(null);
const warnings = ref<string[]>([]);
let currentImport: AbortController | undefined;

async function handleSelection(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const selected = Array.from(input.files ?? []);
  input.value = '';
  if (selected.length === 0) return;

  currentImport?.abort();
  currentImport = new AbortController();
  isImporting.value = true;
  progress.value = null;
  notice.value = null;
  error.value = null;
  warnings.value = [];

  try {
    const format = input.dataset.format;
    const bundle =
      format === 'epub'
        ? await sourceBundleFromEpub(selected[0])
        : format === 'zip'
          ? await sourceBundleFromZip(selected[0])
          : await sourceBundleFromFiles(
              selected,
              format === 'folder' ? 'folder' : 'files',
            );
    const parsed = await parseInWorker(bundle, {
      signal: currentImport.signal,
      onProgress: (nextProgress) => {
        progress.value = nextProgress;
      },
    });
    const saved = await store.importBrowserAdventure(
      parsed.adventure,
      parsed.assets,
    );
    warnings.value = [
      ...parsed.warnings.map(formatDiagnostic),
      ...saved.warnings,
    ];
    notice.value = `Imported "${saved.adventure.title}" with ${parsed.sectionsExtracted} playable sections. The adventure and referenced images are stored in this browser.`;
  } catch (reason) {
    if (reason instanceof DOMException && reason.name === 'AbortError') {
      notice.value = 'Import cancelled.';
    } else {
      error.value =
        reason instanceof Error ? reason.message : 'The local source could not be imported.';
    }
  } finally {
    currentImport = undefined;
    isImporting.value = false;
  }
}

function cancelImport(): void {
  currentImport?.abort();
}

function formatDiagnostic(diagnostic: ImportDiagnostic): string {
  const location = diagnostic.nodeId ? `${diagnostic.nodeId}: ` : '';
  return `${location}${diagnostic.message}`;
}
</script>

<template>
  <section class="browser-importer panel stack-sm" aria-labelledby="browser-import-title">
    <div>
      <h2 id="browser-import-title" class="panel-title">Import a local XHTML adventure</h2>
      <p class="muted-text">
        Choose an XHTML folder, multiple files, a ZIP archive, or an EPUB. Parsing and storage
        happen in this browser; source files are not uploaded.
      </p>
    </div>

    <div class="import-actions" aria-label="Choose a local adventure source">
      <label class="btn btn-sm">
        Choose XHTML files
        <input
          ref="fileInput"
          class="sr-only"
          type="file"
          accept=".htm,.html,.xhtml,.png,.jpg,.jpeg,.gif,.webp"
          multiple
          data-format="files"
          :disabled="isImporting"
          @change="handleSelection"
        />
      </label>
      <label class="btn btn-sm">
        Choose XHTML folder
        <input
          ref="folderInput"
          class="sr-only"
          type="file"
          webkitdirectory
          directory
          multiple
          data-format="folder"
          :disabled="isImporting"
          @change="handleSelection"
        />
      </label>
      <label class="btn btn-sm">
        Choose ZIP
        <input
          ref="zipInput"
          class="sr-only"
          type="file"
          accept=".zip,application/zip"
          data-format="zip"
          :disabled="isImporting"
          @change="handleSelection"
        />
      </label>
      <label class="btn btn-sm">
        Choose EPUB
        <input
          ref="epubInput"
          class="sr-only"
          type="file"
          accept=".epub,application/epub+zip"
          data-format="epub"
          :disabled="isImporting"
          @change="handleSelection"
        />
      </label>
      <button
        v-if="isImporting"
        type="button"
        class="btn btn-sm btn-ghost"
        @click="cancelImport"
      >
        Cancel import
      </button>
    </div>

    <div v-if="isImporting" class="import-progress" role="status" aria-live="polite">
      <span>
        {{ progress ? `Processing source page ${progress.completed} of ${progress.total}` : 'Preparing local files…' }}
      </span>
      <progress
        v-if="progress"
        :value="progress.completed"
        :max="progress.total"
        :aria-label="`Processed ${progress.completed} of ${progress.total} source pages`"
      />
      <progress v-else aria-label="Preparing local files" />
    </div>

    <p v-if="notice" class="success-banner" role="status">{{ notice }}</p>
    <p v-if="error" class="error-banner" role="alert">{{ error }}</p>
    <details v-if="warnings.length" class="import-warnings">
      <summary>{{ warnings.length }} import warning(s)</summary>
      <ul>
        <li v-for="(warning, index) in warnings" :key="`${index}-${warning}`">
          {{ warning }}
        </li>
      </ul>
    </details>
  </section>
</template>

<style scoped>
.browser-importer {
  margin-top: 1rem;
}

.browser-importer h2 {
  margin: 0;
}

.browser-importer .muted-text {
  margin: 0.4rem 0 0;
  max-width: 75ch;
}

.import-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.import-progress {
  display: grid;
  gap: 0.35rem;
  max-width: 36rem;
}

.import-progress progress {
  width: 100%;
}

.import-warnings {
  color: var(--text-secondary);
}

.import-warnings summary {
  cursor: pointer;
  color: var(--accent-gold);
}

.import-warnings ul {
  max-height: 15rem;
  overflow: auto;
  padding-left: 1.4rem;
}
</style>
