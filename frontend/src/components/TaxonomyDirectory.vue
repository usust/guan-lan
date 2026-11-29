<script setup lang="ts">
import { ref, watch } from 'vue'
import { ElMessage, ElTree } from 'element-plus'
import { ArrowRight, Document, Folder, FolderOpened, Files } from '@element-plus/icons-vue'

import { errorMessage, request } from '../api'
import { useTaxonomyDrag, type TaxonomyPlacement } from '../useTaxonomyDrag'

interface DirectoryNode {
 key: string
 label: string
 name?: string
 code?: string
 children?: DirectoryNode[]
}

const props = defineProps<{
 nodes: DirectoryNode[]
 label: string
 count: number
 loading: boolean
 disabled: boolean
 kind: 'type' | 'tag'
}>()
const emit = defineEmits<{ placed: [] }>()
const container = ref<HTMLElement>()
const placing = ref(false)
async function place(move: TaxonomyPlacement) {
 placing.value = true
 try {
  await request(`/admin/taxonomy/${props.kind}/placement`, { method: 'PUT', body: JSON.stringify(move) })
  emit('placed')
  ElMessage.success('位置已保存')
 } catch (error) {
  ElMessage.error(errorMessage(error))
 } finally {
  placing.value = false
 }
}
const { dragging, caption, target, cursor, press, suppressClick, touchMove, cancel } =
 useTaxonomyDrag(container, () => props.disabled || props.loading || placing.value, place)
watch(() => props.nodes, cancel)
function entry(node: DirectoryNode, level: number) {
 return level === 1 ? '' : (node.code ?? node.name ?? '')
}
const tree = ref<InstanceType<typeof ElTree>>()

function reveal(key: string) {
 tree.value?.getNode(key)?.expand(undefined, true)
}
defineExpose({ reveal })
</script>

<template>
 <div ref="container" v-loading="loading || placing" class="taxonomy-directory" @pointerdown="press"
  @click.capture="suppressClick" @touchmove="touchMove" @contextmenu="dragging && $event.preventDefault()">
  <el-tree
   ref="tree"
   :data="nodes"
   node-key="key"
   :indent="0"
   :icon="ArrowRight"
   default-expand-all
   :aria-label="label"
   class="taxonomy-tree"
  >
   <template #default="{ data, node }">
    <div class="taxonomy-node" :data-entry="entry(data, node.level)" :data-label="data.label"
     :class="{ 'drag-source': dragging && dragging === entry(data, node.level) }"
     :data-drop="target?.target === entry(data, node.level) ? target.placement : undefined">
     <div class="taxonomy-node-label" :title="node.level > 1 ? '长按拖动' : undefined">
      <el-icon class="taxonomy-node-icon" :class="{ 'taxonomy-group-icon': !node.isLeaf }" aria-hidden="true">
       <Files v-if="node.level === 1" />
       <Document v-else-if="node.isLeaf" />
       <FolderOpened v-else-if="node.expanded" />
       <Folder v-else />
      </el-icon>
      <span>{{ data.label }}</span>
      <small v-if="node.level === 1 && !loading" class="directory-count">{{ count }} 项</small>
     </div>
     <div class="taxonomy-node-actions" @click.stop @keydown.stop>
      <slot v-if="node.level === 1" name="actions" :node="data" />
      <slot v-else name="row-actions" :node="data" />
     </div>
    </div>
   </template>
  </el-tree>
  <Teleport to="body">
   <div v-if="dragging" class="taxonomy-drag-preview" aria-hidden="true"
    :style="{ left: 'clamp(4px, ' + (cursor.x + 12) + 'px, 100vw - 150px)', top: cursor.y + 16 + 'px' }">
    {{ caption }}<small v-if="target">{{ { before: '放到上方', after: '放到下方', inside: '移入此项' }[target.placement] }}</small>
   </div>
  </Teleport>
 </div>
</template>

<style scoped>
.taxonomy-directory {
 min-width: 0;
 container-type: inline-size;
 border: 1px solid rgb(203 216 232 / 85%);
 border-radius: 19px;
 background: #fff;
 box-shadow: 0 5px 24px rgb(38 64 101 / 6%);
}
.taxonomy-tree {
 --el-tree-node-hover-bg-color: #f0f7ff;
 --tree-guide: #d8e3ee;
 color: #263b55;
}
.taxonomy-tree :deep(.el-tree-node__content) {
 position: relative;
 height: auto;
 min-height: 41px;
 padding-inline-end: 10px;
 border-radius: 8px;
 cursor: default;
}
.taxonomy-tree :deep(.el-tree-node__content:has(> .el-tree-node__expand-icon:not(.is-leaf))) { cursor: pointer; }
.taxonomy-tree :deep(.el-tree-node:focus-visible > .el-tree-node__content) {
 outline: 2px solid var(--el-color-primary);
 outline-offset: -2px;
}
.taxonomy-tree > :deep(.el-tree-node > .el-tree-node__content) {
 min-height: 61px;
 border-radius: 18px 18px 0 0;
 padding-inline-end: 18px;
 border-bottom: 1px solid #e4eaf2;
 background: #f7faff;
 color: #1a3553;
}
.taxonomy-tree > :deep(.el-tree-node > .el-tree-node__content > .el-tree-node__expand-icon) { margin-inline-start: 15px; }
.taxonomy-tree > :deep(.el-tree-node:not(.is-expanded) > .el-tree-node__content),
.taxonomy-tree > :deep(.el-tree-node > .el-tree-node__content:has(> .el-tree-node__expand-icon.is-leaf)) {
 border-radius: 18px;
 border-bottom-color: transparent;
}
.taxonomy-tree :deep(.el-tree-node__children:not(:empty)) {
 margin-inline-start: 15px;
 padding-inline-start: 10px;
}
.taxonomy-tree > :deep(.el-tree-node > .el-tree-node__children:not(:empty)) {
 margin: 8px 14px 12px 27px;
}
.taxonomy-tree :deep(.el-tree-node__children > .el-tree-node) { position: relative; }
.taxonomy-tree :deep(.el-tree-node__children > .el-tree-node::before) {
 position: absolute;
 inset: 0 auto 0 -10px;
 border-inline-start: 1px solid var(--tree-guide);
 content: '';
}
.taxonomy-tree :deep(.el-tree-node__children .el-tree-node__content::before) {
 position: absolute;
 inset: 0 auto auto -10px;
 width: 10px;
 height: 50%;
 border-bottom: 1px solid var(--tree-guide);
 pointer-events: none;
 content: '';
}
.taxonomy-tree :deep(.el-tree-node__children > .el-tree-node:last-child::before) { display: none; }
.taxonomy-tree :deep(.el-tree-node__children > .el-tree-node:last-child > .el-tree-node__content::before) {
 border-inline-start: 1px solid var(--tree-guide);
 border-end-start-radius: 4px;
}
.taxonomy-tree :deep(.el-tree-node__expand-icon) {
 display: grid;
 flex: 0 0 26px;
 place-items: center;
 height: 26px;
 padding: 0;
 color: #667e97;
 font-size: 13px;
}
.taxonomy-node {
 display: flex;
 align-items: center;
 justify-content: space-between;
 flex: 1;
 gap: 12px;
 min-width: 0;
 padding-block: 4px;
}
.taxonomy-node-label {
 display: grid;
 grid-template-columns: auto minmax(0, 1fr) auto;
 align-items: center;
 gap: 10px;
 min-width: 0;
 font-size: 14px;
 line-height: 1.5;
 overflow-wrap: anywhere;
 white-space: normal;
}
.taxonomy-node-label:has(.taxonomy-group-icon) { font-weight: 600; }
.taxonomy-tree > :deep(.el-tree-node > .el-tree-node__content) .taxonomy-node-label {
 font-size: 16px;
 font-weight: 700;
}
.taxonomy-node-icon {
 width: 26px;
 height: 26px;
 border-radius: 6px;
 background: #edf3fa;
 color: #57799d;
 font-size: 15px;
}
.taxonomy-node-icon.taxonomy-group-icon,
.taxonomy-tree > :deep(.el-tree-node > .el-tree-node__content) .taxonomy-node-icon {
 background: #deeeff;
 color: #126ac1;
}
.taxonomy-tree > :deep(.el-tree-node > .el-tree-node__content) .taxonomy-node-icon {
 width: 34px;
 height: 34px;
 font-size: 18px;
}
.taxonomy-node-actions {
 display: flex;
 flex: 0 0 auto;
 align-items: center;
 justify-content: flex-end;
 gap: 2px;
}
.taxonomy-node-actions :deep(.el-button + .el-button) { margin-left: 0; }
.taxonomy-node-actions :deep(.taxonomy-icon-button) { width: 30px; height: 32px; padding: 5px; border-radius: 6px; }
.taxonomy-node-actions :deep(.taxonomy-add-button) {
 height: 32px;
 margin: 0;
 padding-inline: 13px;
 border-radius: 99px;
 font-size: 13px;
}
.taxonomy-node-actions :deep(.taxonomy-add-button svg) { width: 15px; height: 15px; margin-inline-end: 4px; }
.directory-count { font-size: 12px; font-weight: 450; color: #5c7088; white-space: nowrap; font-variant-numeric: tabular-nums; }
.taxonomy-node:not([data-entry=""]) .taxonomy-node-label { cursor: grab; user-select: none; -webkit-touch-callout: none; }
.taxonomy-node:not([data-entry=""]) .taxonomy-node-icon { touch-action: none; }
.taxonomy-node.drag-source { opacity: .5; }
.taxonomy-tree :deep(.el-tree-node__content:has(> [data-drop="inside"])) { background: #e2f0ff; outline: 2px solid #297dd5; outline-offset: -2px; }
.taxonomy-tree :deep(.el-tree-node__content:has(> [data-drop="before"])) { box-shadow: inset 0 2px #297dd5; }
.taxonomy-tree :deep(.el-tree-node__content:has(> [data-drop="after"])) { box-shadow: inset 0 -2px #297dd5; }
.taxonomy-drag-preview {
 position: fixed; z-index: 3000; pointer-events: none; max-width: 145px; padding: 7px 12px;
 border-radius: 11px; border: 1px solid #c3d9ef; background: #f5faff; color: #215886;
 box-shadow: 0 4px 18px #223a6026; font-size: 13px; overflow-wrap: anywhere;
}
.taxonomy-drag-preview small { display: block; color: #516778; }
.taxonomy-node-actions :deep(.row-action) {
 display: inline-flex; align-items: center; justify-content: center; gap: 4px; min-height: 32px;
 padding: 4px 7px; border: 0; border-radius: 8px; background: transparent;
 color: #375d83; font: inherit; font-size: 12px; cursor: pointer;
}
.taxonomy-node-actions :deep(.row-action svg) { width: 15px; height: 15px; }
.taxonomy-node-actions :deep(.row-action:hover:not(:disabled)) { background: #e8f2ff; }
.taxonomy-node-actions :deep(.row-action:focus-visible) { outline: 2px solid #0769cf; }
.taxonomy-node-actions :deep(.delete-action) { color: #ac3b43; }
.taxonomy-node-actions :deep(.row-action:disabled) { opacity: .42; cursor: default; }
@container (max-width: 690px) {
 .taxonomy-node-actions :deep(.row-action) { width: 32px; padding: 4px; }
 .taxonomy-node-actions :deep(.row-action span) { display: none; }
}
.taxonomy-tree :deep(.el-tree-node__children .el-tree-node__children .el-tree-node__children .el-tree-node__children .el-tree-node__children) {
 margin-inline-start: 0;
 padding-inline-start: 0;
}
@container (max-width: 460px) {
 .taxonomy-tree > :deep(.el-tree-node > .el-tree-node__content) { padding-inline-end: 9px; }
 .taxonomy-tree > :deep(.el-tree-node > .el-tree-node__content > .el-tree-node__expand-icon) { margin-inline-start: 2px; }
 .taxonomy-tree > :deep(.el-tree-node > .el-tree-node__children:not(:empty)) { margin-inline: 13px 3px; }
 .taxonomy-tree :deep(.el-tree-node__children .el-tree-node__children) { margin-inline-start: 3px; }
 .taxonomy-tree :deep(.el-tree-node__content) { min-height: 44px; padding-inline-end: 4px; }
 .taxonomy-node { gap: 3px 6px; flex-wrap: wrap; }
 .taxonomy-node-actions { flex-wrap: wrap; max-width: 100%; margin-inline-start: auto; }
 .taxonomy-node:not([data-entry=""]) .taxonomy-node-label { flex: 1 1 84px; }
 .taxonomy-node-actions :deep(.row-action) { width: 30px; min-height: 34px; }
 .taxonomy-node-label { gap: 5px; }
 .taxonomy-tree > :deep(.el-tree-node > .el-tree-node__content) .taxonomy-node-icon { width: 25px; height: 25px; }
 .taxonomy-tree > :deep(.el-tree-node > .el-tree-node__content) .taxonomy-node-label { font-size: 14px; }
 .taxonomy-tree :deep(.el-tree-node__expand-icon) { flex-basis: 16px; }
 .directory-count { font-size: 11px; }
}
</style>
