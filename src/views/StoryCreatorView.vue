<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { createStoryProject, deleteStoryProject, downloadText, listStoryProjects, saveStoryProject, validateStoryProject, type StoryCreatorProject } from '@/services/storyCreator';
import { exportXhtmlZip } from '@/services/xhtmlExporter';

const router = useRouter();
const projects = ref<StoryCreatorProject[]>([]);
const project = ref<StoryCreatorProject>(createStoryProject());
const selectedNodeId = ref('section-1');
const notice = ref('');
const fileInput = ref<HTMLInputElement | null>(null);
const assetInput = ref<HTMLInputElement | null>(null);

const selectedNode = computed(() => project.value.adventure.nodes[selectedNodeId.value]);
const validation = computed(() => validateStoryProject(project.value));
const nodeEntries = computed(() => Object.values(project.value.adventure.nodes));

function refreshProjects() { projects.value = listStoryProjects(); }
function selectProject(item: StoryCreatorProject) { project.value = JSON.parse(JSON.stringify(item)); selectedNodeId.value = project.value.adventure.startingNode; }
function newProject() { project.value = createStoryProject(); selectedNodeId.value = project.value.adventure.startingNode; notice.value = 'New story created.'; }
function save() { saveStoryProject(project.value); refreshProjects(); notice.value = 'Draft saved locally.'; }
function removeProject() { deleteStoryProject(project.value.projectId); refreshProjects(); newProject(); notice.value = 'Draft deleted.'; }
function updateNodeId(oldId: string, value: string) {
  const id = value.trim().replace(/\s+/g, '-').toLowerCase(); if (!id || id === oldId || project.value.adventure.nodes[id]) return;
  const node = project.value.adventure.nodes[oldId]; delete project.value.adventure.nodes[oldId]; node.id = id; project.value.adventure.nodes[id] = node;
  Object.values(project.value.adventure.nodes).forEach((item) => item.choices.forEach((choice) => { if (choice.target === oldId) choice.target = id; }));
  if (project.value.adventure.startingNode === oldId) project.value.adventure.startingNode = id; selectedNodeId.value = id;
}
function addNode() { const n = Object.keys(project.value.adventure.nodes).length + 1; let id = `section-${n}`; while (project.value.adventure.nodes[id]) id = `section-${Math.ceil(Math.random() * 9999)}`; project.value.adventure.nodes[id] = { id, title: `Section ${n}`, text: [''], choices: [] }; selectedNodeId.value = id; }
function deleteNode() { if (!selectedNode.value || Object.keys(project.value.adventure.nodes).length <= 1) return; delete project.value.adventure.nodes[selectedNodeId.value]; Object.values(project.value.adventure.nodes).forEach((node) => { node.choices = node.choices.filter((choice) => choice.target !== selectedNodeId.value); }); selectedNodeId.value = project.value.adventure.startingNode; }
function addParagraph() { selectedNode.value?.text.push(''); }
function addChoice() { if (!selectedNode.value) return; selectedNode.value.choices.push({ id: `${selectedNode.value.id}-choice-${selectedNode.value.choices.length + 1}`, label: 'Continue', target: project.value.adventure.startingNode }); }
function removeChoice(index: number) { selectedNode.value?.choices.splice(index, 1); }
function importJson(event: Event) { const file = (event.target as HTMLInputElement).files?.[0]; if (!file) return; file.text().then((text) => { const parsed = JSON.parse(text) as StoryCreatorProject | StoryCreatorProject['adventure']; project.value = 'projectId' in parsed && 'adventure' in parsed ? parsed : { schemaVersion: 1, projectId: parsed.id, updatedAt: new Date().toISOString(), adventure: parsed, assets: [] }; selectedNodeId.value = project.value.adventure.startingNode; notice.value = 'Project imported.'; }).catch(() => { notice.value = 'Could not import that JSON file.'; }); (event.target as HTMLInputElement).value = ''; }
function addAsset(event: Event) { const file = (event.target as HTMLInputElement).files?.[0]; if (!file || !selectedNode.value) return; const reader = new FileReader(); reader.onload = () => { const relativePath = `assets/${file.name}`; const asset = { id: `${file.name}-${Date.now()}`, fileName: file.name, relativePath, mimeType: file.type || 'application/octet-stream', dataUrl: String(reader.result), alt: file.name }; project.value.assets.push(asset); selectedNode.value.illustrations = [...(selectedNode.value.illustrations ?? []), { asset: relativePath, name: file.name, category: 'primary', contentName: file.name, alt: file.name }]; notice.value = 'Illustration added.'; }; reader.readAsDataURL(file); (event.target as HTMLInputElement).value = ''; }
function exportJson() { downloadText(`${project.value.adventure.id}.json`, JSON.stringify(project.value.adventure, null, 2)); }
function exportPackage() { if (validation.value.errors.length) { notice.value = 'Fix validation errors before exporting.'; return; } exportXhtmlZip(project.value); notice.value = 'XHTML package exported.'; }
function preview() { save(); router.push({ name: 'adventure' }); }

watch(project, save, { deep: true });
onMounted(() => { refreshProjects(); });
</script>

<template>
  <main class="page-container creator-page">
    <div class="creator-heading"><div><span class="badge badge-gold">Story Creator</span><h1>Build an Adventure</h1><p class="muted-text">Create branching XHTML-ready stories from your tablet or phone.</p></div><button class="btn btn-ghost" type="button" @click="router.push({ name: 'home' })">Back to Menu</button></div>
    <div class="creator-toolbar"><button class="btn btn-primary" type="button" @click="newProject">New Story</button><button class="btn" type="button" @click="save">Save Draft</button><button class="btn" type="button" @click="fileInput?.click()">Import JSON</button><button class="btn" type="button" @click="exportJson">Export JSON</button><button class="btn btn-primary" type="button" :disabled="validation.errors.length > 0" @click="exportPackage">Export XHTML ZIP</button><input ref="fileInput" hidden type="file" accept="application/json" aria-label="Import adventure JSON file" @change="importJson" /></div>
    <p v-if="notice" class="creator-notice">{{ notice }}</p>
    <div class="creator-layout">
      <aside class="panel creator-sidebar"><div class="panel-header"><h2 class="panel-title">Nodes</h2><button class="btn btn-sm" type="button" @click="addNode">+ Add</button></div><button v-for="node in nodeEntries" :key="node.id" class="node-list-item" :class="{ selected: node.id === selectedNodeId }" type="button" @click="selectedNodeId = node.id"><span>{{ node.title || 'Untitled node' }}</span><small>{{ node.id }}</small></button><div class="saved-projects"><h3>Saved drafts</h3><button v-for="item in projects" :key="item.projectId" type="button" class="saved-item" @click="selectProject(item)">{{ item.adventure.title }}<small>{{ Object.keys(item.adventure.nodes).length }} nodes</small></button></div></aside>
      <section class="creator-editor">
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Story Details</h2></div><div class="form-grid"><label>Title<input v-model="project.adventure.title" /></label><label>Story ID<input v-model="project.adventure.id" /></label><label class="wide">Summary<textarea v-model="project.adventure.summary" rows="2" /></label><label>Starting node<select v-model="project.adventure.startingNode"><option v-for="node in nodeEntries" :key="node.id" :value="node.id">{{ node.title }} ({{ node.id }})</option></select></label></div></div>
        <div v-if="selectedNode" class="panel"><div class="panel-header"><h2 class="panel-title">Node Editor</h2><button class="btn btn-sm btn-danger" type="button" @click="deleteNode">Delete</button></div><div class="form-grid"><label>Node ID<input :value="selectedNode.id" @change="updateNodeId(selectedNode.id, ($event.target as HTMLInputElement).value)" /></label><label>Title<input v-model="selectedNode.title" /></label><label class="wide">Ending<select v-model="selectedNode.ending"><option :value="undefined">Normal</option><option value="victory">Victory</option><option value="death">Death</option></select></label></div><div class="editor-section"><h3>Narrative</h3><div v-for="(_, index) in selectedNode.text" :key="index" class="inline-row"><textarea v-model="selectedNode.text[index]" rows="3" :aria-label="`Narrative paragraph ${index + 1}`" placeholder="Write the story text..." /><button class="btn btn-sm btn-ghost" type="button" :aria-label="`Remove narrative paragraph ${index + 1}`" @click="selectedNode.text.splice(index, 1)">×</button></div><button class="btn btn-sm" type="button" @click="addParagraph">+ Paragraph</button></div><div class="editor-section"><h3>Illustration</h3><button class="btn btn-sm" type="button" @click="assetInput?.click()">+ Add image</button><input ref="assetInput" hidden type="file" accept="image/*" aria-label="Add illustration file" @change="addAsset" /><span v-for="image in selectedNode.illustrations" :key="image.asset" class="badge">{{ image.name }}</span></div><div class="editor-section"><div class="section-heading"><h3>Choices</h3><button class="btn btn-sm" type="button" @click="addChoice">+ Choice</button></div><div v-for="(choice, index) in selectedNode.choices" :key="choice.id" class="choice-row"><input v-model="choice.label" :aria-label="`Choice ${index + 1} label`" placeholder="Choice label" /><select v-model="choice.target" :aria-label="`Choice ${index + 1} target`"><option v-for="node in nodeEntries" :key="node.id" :value="node.id">{{ node.title }} ({{ node.id }})</option></select><button class="btn btn-sm btn-ghost" type="button" :aria-label="`Remove choice ${index + 1}`" @click="removeChoice(index)">×</button></div><p v-if="!selectedNode.choices.length" class="muted-text">This node has no choices. Mark it as an ending or add a choice.</p></div></div>
        <div class="creator-actions"><button class="btn btn-primary" type="button" @click="preview">Play Preview</button><button class="btn" type="button" @click="removeProject">Delete Draft</button></div>
      </section>
      <aside class="panel creator-validation"><div class="panel-header"><h2 class="panel-title">Validation</h2><span class="badge" :class="validation.errors.length ? 'badge-danger' : 'badge-success'">{{ validation.errors.length ? 'Needs attention' : 'Ready' }}</span></div><p v-for="error in validation.errors" :key="error" class="validation-error">{{ error }}</p><p v-for="warning in validation.warnings" :key="warning" class="validation-warning">{{ warning }}</p><p v-if="!validation.errors.length && !validation.warnings.length" class="muted-text">The story is ready to export.</p></aside>
    </div>
  </main>
</template>

<style scoped>
.creator-page { max-width: 1280px; }
.creator-heading, .creator-toolbar, .section-heading, .creator-actions { display: flex; align-items: center; justify-content: space-between; gap: .75rem; flex-wrap: wrap; }
.creator-heading { margin-bottom: 1rem; }
.creator-toolbar { margin-bottom: .75rem; }
.creator-notice { color: var(--accent-emerald); min-height: 1.5rem; }
.creator-layout { display: grid; grid-template-columns: minmax(180px, 240px) minmax(0, 1fr) minmax(200px, 280px); gap: 1rem; align-items: start; }
.creator-sidebar, .creator-validation { position: sticky; top: 5rem; }
.node-list-item, .saved-item { display: flex; flex-direction: column; align-items: flex-start; width: 100%; padding: .7rem; border: 1px solid transparent; background: transparent; color: var(--text-primary); text-align: left; cursor: pointer; border-radius: var(--radius-sm); }
.node-list-item:hover, .node-list-item.selected, .saved-item:hover { border-color: var(--border-accent); background: var(--bg-interactive); }
.node-list-item small, .saved-item small { color: var(--text-muted); font-family: var(--font-mono); font-size: .68rem; }
.saved-projects { border-top: 1px solid var(--border-subtle); margin-top: 1rem; padding-top: 1rem; }
.saved-projects h3, .editor-section h3 { font-size: .85rem; text-transform: uppercase; letter-spacing: .08em; color: var(--accent-gold); }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem; }
label { display: flex; flex-direction: column; gap: .3rem; color: var(--text-secondary); font-size: .85rem; }
input, select, textarea { width: 100%; padding: .7rem; border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); background: var(--bg-elevated); color: var(--text-primary); }
textarea { resize: vertical; }
.wide { grid-column: 1 / -1; }
.editor-section { margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid var(--border-subtle); }
.inline-row, .choice-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .5rem; margin-bottom: .6rem; }
.choice-row { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; }
.editor-section .badge { margin-left: .5rem; }
.creator-actions { margin-top: 1rem; }
.validation-error, .validation-warning { padding: .55rem .65rem; border-radius: var(--radius-sm); font-size: .85rem; }
.validation-error { color: #ffcaca; background: var(--accent-crimson-bg); }
.validation-warning { color: #f0d48a; background: rgba(212,168,79,.12); }
.badge-danger { color: #ffcaca; border-color: var(--accent-crimson); }
.badge-success { color: #c4dfad; border-color: var(--accent-emerald); }
@media (max-width: 900px) { .creator-layout { grid-template-columns: 200px minmax(0, 1fr); } .creator-validation { grid-column: 1 / -1; position: static; } }
@media (max-width: 640px) { .creator-layout { display: flex; flex-direction: column; } .creator-sidebar, .creator-validation { position: static; width: 100%; } .form-grid, .choice-row, .inline-row { grid-template-columns: 1fr; } .wide { grid-column: auto; } .choice-row .btn { justify-self: end; } }
</style>
