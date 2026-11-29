<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Collection, Files, Operation } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import KnowledgePointMaintenance from '../components/KnowledgePointMaintenance.vue'
import DifficultyMaintenance from '../components/DifficultyMaintenance.vue'
import TaxonomyDirectory from '../components/TaxonomyDirectory.vue'
import TaxonomyActionIcon from '../components/TaxonomyActionIcon.vue'
import { api, errorMessage } from '../api'
import { questionTypeTree, typeDescendants, type QuestionTypeEntry as Entry } from '../questionTypes'
const activeTab = ref('types')
const items = ref<Entry[]>([])
const creating = ref(false)
const name = ref('')
const parent = ref('')
const nameInput = ref<{ focus: () => void }>()
const moving = ref<{ name: string; parent: string } | null>(null)
const tree = computed(() => questionTypeTree(items.value))
const moveOptions = computed(() => { const excluded = typeDescendants(items.value, moving.value?.name ?? ''); return questionTypeTree(items.value.filter(i => !excluded.has(i.name))) })
async function move() {
 if (!moving.value) return
 busy.value = true
 try { await api.moveQuestionType(moving.value.name, moving.value.parent); moving.value = null; ElMessage.success('上级题型已更新'); await load() } catch (e) { ElMessage.error(errorMessage(e)) } finally { busy.value = false }
}
function addChild(item?: Entry) { parent.value = item?.name ?? ''; name.value = ''; creating.value = true }
const loading = ref(false)
const busy = ref(false)
const error = ref('')
type DirectoryNode = Entry & { key: string; label: string; root?: boolean; children: DirectoryNode[] }
const directory = computed(() => {
 const decorate = (nodes: ReturnType<typeof questionTypeTree>): DirectoryNode[] => nodes.map(node => ({ ...node, key: `type:${node.name}`, label: node.name, children: decorate(node.children) }))
 return [{ key: 'root', name: '全部题型', label: '全部题型', root: true, question_count: 0, usage_count: 0, children: decorate(tree.value) }]
})
const change = ref<{ source: string; target: string; mode: 'rename' | 'merge'; count: number } | null>(null)
const targetOptions = computed(() => items.value.filter(i => !typeDescendants(items.value, change.value?.source ?? '').has(i.name)))
const operation = computed(() => ({ rename: '重命名', merge: '合并' })[change.value?.mode ?? 'rename'])
async function load() {
 loading.value = true; error.value = ''
 try { items.value = (await api.questionTypes()).items } catch (e) { error.value = errorMessage(e) } finally { loading.value = false }
}
async function create() {
 if (!name.value.trim()) return
 busy.value = true
 try { await api.createQuestionType(name.value.trim(), parent.value); name.value = ''; creating.value = false; ElMessage.success('题型已创建'); await load() } catch (e) { ElMessage.error(errorMessage(e)) } finally { busy.value = false }
}
function openChange(item: Entry, mode: 'rename' | 'merge') {
 change.value = { source: item.name, target: mode === 'rename' ? item.name : '', mode, count: item.usage_count }
}
async function applyChange() {
 if (!change.value) return
 busy.value = true
 try { const { updated } = await api.changeTaxonomy('type', { source: change.value.source, target: change.value.target, mode: change.value.mode }); ElMessage.success(`整理完成，已更新 ${updated} 道题目`); change.value = null; await load() } catch (e) { ElMessage.error(errorMessage(e)) } finally { busy.value = false }
}
async function remove(item: Entry) {
 try { await ElMessageBox.confirm(`删除未使用的题型“${item.name}”？`, '删除题型', { type: 'warning' }) } catch { return }
 busy.value = true
 try { await api.deleteQuestionType(item.name); ElMessage.success('题型已删除'); await load() } catch (e) { ElMessage.error(errorMessage(e)) } finally { busy.value = false }
}
onMounted(load)
</script>
<template>
 <section class="maintenance-page" aria-label="题目属性配置">
  <el-tabs v-model="activeTab" class="maintenance-tabs segmented-tabs">
   <el-tab-pane label="类型维护" name="types">
    <template #label><el-icon aria-hidden="true"><Files /></el-icon>类型维护</template>
    <el-alert v-if="error" :title="error" type="error" :closable="false" class="form-alert" />
    <TaxonomyDirectory :nodes="directory" :count="items.length" :loading="loading" label="题型" kind="type" :disabled="busy || !!error" @placed="load">
     <template #actions="{ node: data }">
      <el-button v-if="data.root" type="primary" class="taxonomy-add-button" :disabled="busy" @click="addChild()">
       <TaxonomyActionIcon name="add" />新增题型
      </el-button>
     </template>
     <template #row-actions="{ node: data }">
      <button type="button" class="row-action add-action" title="新增子级" aria-label="新增子级" :disabled="busy" @click="addChild(data)"><TaxonomyActionIcon name="add" /><span>新增子级</span></button>
      <button type="button" class="row-action move-action" title="调整上级" aria-label="调整上级" :disabled="busy" @click="moving = { name: data.name, parent: data.parent_name || '' }"><TaxonomyActionIcon name="move" /><span>调整上级</span></button>
      <button type="button" class="row-action rename-action" title="重命名" aria-label="重命名" :disabled="busy" @click="openChange(data, 'rename')"><TaxonomyActionIcon name="rename" /><span>重命名</span></button>
      <button type="button" class="row-action merge-action" title="合并" aria-label="合并" :disabled="busy || !data.parent_name && tree.length < 2" @click="openChange(data, 'merge')"><TaxonomyActionIcon name="merge" /><span>合并</span></button>
      <button type="button" class="row-action delete-action" :title="data.usage_count || data.children?.length ? '有引用或子级，无法删除' : '删除'" aria-label="删除" :disabled="busy || !!data.usage_count || !!data.children?.length" @click="remove(data)"><TaxonomyActionIcon name="delete" /><span>删除</span></button>
     </template>
    </TaxonomyDirectory>
    <el-dialog v-model="creating" :title="parent ? '新增子题型' : '新增题型'" width="min(520px, calc(100vw - 32px))" :close-on-click-modal="!busy" :close-on-press-escape="!busy" :show-close="!busy" @opened="nameInput?.focus()">
     <el-form label-position="top" :disabled="busy" @submit.prevent="create">
      <el-form-item label="上级题型"><el-tree-select v-model="parent" :data="tree" node-key="name" :props="{ label: 'name', value: 'name' }" check-strictly clearable filterable placeholder="全部题型（顶层）" style="width: 100%" /></el-form-item>
      <el-form-item label="题型名称"><el-input ref="nameInput" v-model="name" maxlength="32" show-word-limit placeholder="请输入题型名称" /></el-form-item>
     </el-form>
     <template #footer><el-button :disabled="busy" @click="creating = false">取消</el-button><el-button type="primary" :loading="busy" :disabled="!name.trim()" @click="create">添加题型</el-button></template>
    </el-dialog>
    <el-dialog :model-value="!!moving" title="调整上级题型" width="min(520px, calc(100vw - 32px))" :close-on-click-modal="!busy" :show-close="!busy" :close-on-press-escape="!busy" @close="moving = null"><template v-if="moving"><p>当前题型：{{ moving.name }}</p><el-tree-select v-model="moving.parent" :data="moveOptions" node-key="name" :props="{ label: 'name', value: 'name' }" check-strictly clearable filterable placeholder="无上级（顶层题型）" :disabled="busy" style="width: 100%" /></template><template #footer><el-button :disabled="busy" @click="moving = null">取消</el-button><el-button type="primary" :loading="busy" @click="move">保存</el-button></template></el-dialog>
    <el-dialog :model-value="!!change" :title="`${operation}题型`" width="min(520px, calc(100vw - 32px))" :close-on-click-modal="!busy" :close-on-press-escape="!busy" :show-close="!busy" @close="change = null">
     <template v-if="change">
      <p>当前题型：<strong>{{ change.source }}</strong></p>
      <el-form label-position="top" @submit.prevent="applyChange">
       <el-form-item :label="change.mode === 'merge' ? '合并到已有名称' : '新名称'">
        <el-select v-if="change.mode === 'merge'" v-model="change.target" filterable :disabled="busy" placeholder="请选择合并目标"><el-option v-for="option in targetOptions" :key="option.name" :label="option.name" :value="option.name" /></el-select>
        <el-input v-else v-model="change.target" maxlength="32" show-word-limit :disabled="busy" />
       </el-form-item>
      </el-form>
      <el-alert type="warning" :closable="false" show-icon :title="`将影响 ${change.count} 处题目引用`" :description="change.mode === 'merge' ? '关联题目将改用目标名称；源题型的直接子级移到目标下。' : '关联题目将统一使用新名称。'" />
     </template>
     <template #footer><el-button :disabled="busy" @click="change = null">取消</el-button><el-button type="primary" :loading="busy" :disabled="!change || !change.target.trim() || change.target.trim() === change.source" @click="applyChange">确认{{ operation }}</el-button></template>
    </el-dialog>
   </el-tab-pane>
   <el-tab-pane label="知识点管理" name="knowledge">
    <template #label><el-icon aria-hidden="true"><Collection /></el-icon>知识点管理</template>
    <KnowledgePointMaintenance v-if="activeTab === 'knowledge'" />
   </el-tab-pane>
   <el-tab-pane label="难度维护" name="difficulty">
    <template #label><el-icon aria-hidden="true"><Operation /></el-icon>难度维护</template>
    <DifficultyMaintenance v-if="activeTab === 'difficulty'" />
   </el-tab-pane>
  </el-tabs>
 </section>
</template>

<style scoped>
.maintenance-tabs :deep(.el-tabs__content) { overflow: visible; }
</style>
