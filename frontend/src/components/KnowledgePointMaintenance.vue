<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import TaxonomyDirectory from './TaxonomyDirectory.vue'
import TaxonomyActionIcon from './TaxonomyActionIcon.vue'
import { api, errorMessage } from '../api'
import type { KnowledgePoint } from '../knowledgePoints'
import { questionTypeTree, typeDescendants, type QuestionTypeNode } from '../questionTypes'

type Draft =
 | { action: 'add'; parent: string; name: string }
 | { action: 'rename'; source: string; name: string }
 | { action: 'move'; source: string; parent: string; originalParent: string }

const points = ref<KnowledgePoint[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const busy = computed(() => loading.value || saving.value || !!error.value)
const editor = ref<Draft | null>(null)
const treeView = ref<InstanceType<typeof TaxonomyDirectory>>()
interface KnowledgeBranch extends QuestionTypeNode {
 key: string
 label: string
 children: KnowledgeBranch[]
}

function directory(items: KnowledgePoint[], rootLabel: string) {
 const branch = (node: QuestionTypeNode): KnowledgeBranch => ({
  ...node,
  key: `point:${node.name}`,
  label: node.name,
  children: node.children.map(branch),
 })
 return [{ key: 'point:', name: '', label: rootLabel, children: questionTypeTree(items).map(branch) }]
}

const tree = computed(() => directory(points.value, '全部知识点'))
const moveOptions = computed(() => {
 const draft = editor.value
 if (draft?.action !== 'move') return []
 const excluded = typeDescendants(points.value, draft.source)
 return directory(points.value.filter(point => !excluded.has(point.name)), '全部知识点（顶层）')
})
const moveTarget = computed({
 get: () => editor.value?.action === 'move' ? `point:${editor.value.parent}` : 'point:',
 set: (key: string) => {
  if (editor.value?.action === 'move') editor.value.parent = key.slice('point:'.length)
 },
})
const titles = { add: '新增知识点', rename: '修改知识点', move: '移动知识点' }
const canSave = computed(() => {
 const draft = editor.value
 if (!draft) return false
 if (draft.action === 'move') return draft.parent !== draft.originalParent
 return !!draft.name.trim() && (draft.action === 'add' || draft.name.trim() !== draft.source)
})

async function load() {
 loading.value = true
 error.value = ''
 try {
  points.value = (await api.knowledgePoints()).items
 } catch (e) {
  error.value = errorMessage(e)
 } finally {
  loading.value = false
 }
}

async function mutate(change: () => Promise<unknown>, message: string, revealUnder?: string) {
 saving.value = true
 try {
  await change()
  editor.value = null
  ElMessage.success(message)
  await load()
  if (revealUnder !== undefined) {
   await nextTick()
   treeView.value?.reveal(`point:${revealUnder}`)
  }
 } catch (e) {
  ElMessage.error(errorMessage(e))
 } finally {
  saving.value = false
 }
}

async function save() {
 const draft = editor.value
 if (!draft || !canSave.value || saving.value) return
 if (draft.action === 'add') {
  await mutate(() => api.createKnowledgePoint(draft.name.trim(), draft.parent), '知识点已添加', draft.parent)
 } else if (draft.action === 'rename') {
  await mutate(() => api.changeTaxonomy('tag', { source: draft.source, target: draft.name.trim(), mode: 'rename' }), '知识点已修改')
 } else {
  await mutate(() => api.moveKnowledgePoint(draft.source, draft.parent), '知识点已移动', draft.parent)
 }
}

async function remove(node: QuestionTypeNode) {
 if (node.children.length) {
  ElMessage.warning('请先移动或删除下级知识点')
  return
 }
 try {
  await ElMessageBox.confirm(
   `删除“${node.name}”？题库和竞赛中引用此知识点的标签也会移除。`,
   '删除知识点',
   { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
  )
 } catch {
  return
 }
 await mutate(() => api.changeTaxonomy('tag', { source: node.name, target: '', mode: 'delete' }), '知识点已删除')
}

function openAction(action: Draft['action'] | 'delete', node: QuestionTypeNode) {
 if (busy.value) return
 if (action === 'add') {
  editor.value = { action, parent: node.name, name: '' }
 } else if (action === 'rename') {
  editor.value = { action, source: node.name, name: node.name }
 } else if (action === 'move') {
  const parent = node.parent_name ?? ''
  editor.value = { action, source: node.name, parent, originalParent: parent }
 } else {
  void remove(node)
 }
}

onMounted(load)
</script>

<template>
 <section>
  <el-alert v-if="error" :title="error" type="error" :closable="false" class="form-alert" />
  <TaxonomyDirectory ref="treeView" :nodes="tree" :count="points.length" :loading="loading" label="知识点" kind="tag" :disabled="busy" @placed="load">
   <template #actions="{ node }">
    <el-button v-if="!node.name" type="primary" class="taxonomy-add-button" :disabled="busy" @click="openAction('add', node)">
     <TaxonomyActionIcon name="add" />新增知识点
    </el-button>
   </template>
   <template #row-actions="{ node }">
    <button type="button" class="row-action add-action" title="新增子级" aria-label="新增子级" :disabled="busy" @click="openAction('add', node)"><TaxonomyActionIcon name="add" /><span>新增子级</span></button>
    <button type="button" class="row-action move-action" title="调整上级" aria-label="调整上级" :disabled="busy" @click="openAction('move', node)"><TaxonomyActionIcon name="move" /><span>调整上级</span></button>
    <button type="button" class="row-action rename-action" title="重命名" aria-label="重命名" :disabled="busy" @click="openAction('rename', node)"><TaxonomyActionIcon name="rename" /><span>重命名</span></button>
    <button type="button" class="row-action delete-action" title="删除" aria-label="删除" :disabled="busy" @click="openAction('delete', node)"><TaxonomyActionIcon name="delete" /><span>删除</span></button>
   </template>
  </TaxonomyDirectory>
  <el-dialog :model-value="!!editor" :title="editor ? titles[editor.action] : ''" width="min(520px, calc(100vw - 32px))" :close-on-click-modal="!saving" :close-on-press-escape="!saving" :show-close="!saving" @close="editor = null">
   <el-form v-if="editor" label-position="top" :disabled="saving" @submit.prevent="save">
    <template v-if="editor.action === 'move'">
     <p>移动「{{ editor.source }}」</p>
     <el-form-item label="目标上级">
      <el-tree-select
       v-model="moveTarget"
       :data="moveOptions"
       node-key="key"
       check-strictly
       default-expand-all
       placeholder="全部知识点（顶层）"
       style="width: 100%"
      />
     </el-form-item>
    </template>
    <template v-else>
     <p v-if="editor.action === 'add' && editor.parent">上级知识点：{{ editor.parent }}</p>
     <el-form-item label="知识点名称">
      <el-input v-model="editor.name" maxlength="32" />
     </el-form-item>
    </template>
   </el-form>
   <template #footer>
    <el-button :disabled="saving" @click="editor = null">取消</el-button>
    <el-button type="primary" :disabled="!canSave" :loading="saving" @click="save">保存</el-button>
   </template>
  </el-dialog>
 </section>
</template>
