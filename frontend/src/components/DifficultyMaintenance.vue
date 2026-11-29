<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import TaxonomyActionIcon from './TaxonomyActionIcon.vue'
import { ApiError, errorMessage, request } from '../api'
import { difficulties, difficultyBands, difficultyLevels, fixedScaleAvailable, loadDifficulties, setDifficulties, type DifficultyScale } from '../stores/difficulties'

const offsets = [-1, 0, 1] as const
const error = ref('')
const loading = ref(true)
const saving = ref(false)
const editor = ref<{ code: string; rank: number; name: string; previous: DifficultyScale } | null>(null)

async function load() {
 loading.value = true
 error.value = ''
 try {
  await loadDifficulties()
  if (!fixedScaleAvailable.value) error.value = '请重启更新后的后端，以启用九级难度配置。'
 } catch (e) { error.value = errorMessage(e) }
 finally { loading.value = false }
}

function edit(rank: number) {
 const code = difficultyLevels.value[rank - 1]
 editor.value = { code, rank, name: difficulties[code], previous: { settings: { ...difficulties }, order: [...difficultyLevels.value] } }
}

async function save() {
 if (!editor.value || saving.value) return
 const { code, name, previous } = editor.value
 const label = name.trim()
 if (!label) return
 if (Object.entries(previous.settings).some(([id, text]) => id !== code && text.toLowerCase() === label.toLowerCase())) {
  ElMessage.error('难度名称不能重复'); return
 }
 saving.value = true
 try {
  const result = await request<DifficultyScale>('/admin/difficulty-settings?ordered=1', {
   method: 'PUT', body: JSON.stringify({ settings: { ...previous.settings, [code]: label }, order: previous.order, previous }),
  })
  setDifficulties(result)
  editor.value = null
  ElMessage.success('难度名称已保存')
 } catch (e) {
  if (e instanceof ApiError && e.code === 'DIFFICULTY_CONFLICT') { editor.value = null; await load() }
  ElMessage.error(errorMessage(e))
 } finally { saving.value = false }
}
onMounted(load)
</script>

<template>
 <section class="difficulty-scale" aria-label="难度等级" v-loading="loading">
  <el-alert v-if="error" :title="error" type="warning" :closable="false" />
  <div class="bands">
   <section v-for="band in difficultyBands" :key="band.code" class="band" :data-band="band.code" :aria-labelledby="`band-${band.code}`">
    <h2 :id="`band-${band.code}`">{{ difficulties[band.code] }}</h2>
    <ol :start="band.anchor - 1">
     <li v-for="offset in offsets" :key="offset" :class="{ anchor: offset === 0 }">
      <span class="level-number">{{ band.anchor + offset }} 级</span>
      <div class="level-text"><strong>{{ difficulties[difficultyLevels[band.anchor + offset - 1]] }}</strong><small>{{ offset === 0 ? '基准' : offset < 0 ? '基准 −1' : '基准 +1' }}</small></div>
      <button type="button" class="edit-action" title="编辑名称" :aria-label="`编辑第${band.anchor + offset}级名称`" :disabled="loading || saving || !!error" @click="edit(band.anchor + offset)"><TaxonomyActionIcon name="rename" /></button>
     </li>
    </ol>
   </section>
  </div>
  <el-dialog :model-value="!!editor" :title="`编辑第 ${editor?.rank ?? ''} 级名称`" width="min(400px, calc(100vw - 32px))" :close-on-click-modal="!saving" :close-on-press-escape="!saving" :show-close="!saving" @close="editor = null">
   <el-form v-if="editor" label-position="top" :disabled="saving" @submit.prevent="save">
    <el-form-item label="难度名称"><el-input v-model="editor.name" maxlength="16" show-word-limit /></el-form-item>
   </el-form>
   <template #footer><el-button :disabled="saving" @click="editor = null">取消</el-button><el-button type="primary" :loading="saving" :disabled="!editor?.name.trim()" @click="save">保存</el-button></template>
  </el-dialog>
 </section>
</template>

<style scoped>
.difficulty-scale { container-type: inline-size; color: #263b55; }
.bands { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.difficulty-scale .el-alert { margin-bottom: 12px; }
.band { border: 1px solid #dbe5ef; border-radius: 14px; background: #fff; overflow: hidden; }
.band[data-band="EASY"] { --badge-ink: #21644f; --badge-fill: #e8f5ee; --anchor-fill: #cdebdc; }
.band[data-band="MEDIUM"] { --badge-ink: #79501c; --badge-fill: #fbf2e2; --anchor-fill: #f6e1b9; }
.band[data-band="HARD"] { --badge-ink: #8d4053; --badge-fill: #faedef; --anchor-fill: #f5d6df; }
.band h2 { margin: 0; padding: 12px 14px; font-size: 15px; overflow-wrap: anywhere; background: #f4f8fc; border-bottom: 1px solid #dbe5ef; }
.level-text small { font-size: 12px; color: #526980; }
.band ol { list-style: none; padding: 4px; margin: 0; }
.band li { display: flex; gap: 10px; align-items: center; min-height: 61px; padding: 7px 8px; }
.level-number { flex: none; padding: 4px 9px; background: var(--badge-fill); color: var(--badge-ink); border-radius: 99px; font-size: 13px; font-variant-numeric: tabular-nums; }
.anchor .level-number { background: var(--anchor-fill); font-weight: 650; }
.level-text { display: grid; gap: 2px; overflow-wrap: anywhere; }
.level-text strong { font-size: 14px; font-weight: 550; }
.edit-action { flex: none; margin-left: auto; display: grid; place-items: center; width: 32px; height: 32px; border: 0; border-radius: 8px; background: transparent; color: #406385; cursor: pointer; }
.edit-action:hover:not(:disabled) { background: #e8f2ff; }
.edit-action:focus-visible { outline: 2px solid #0769cf; }
.edit-action:disabled { opacity: .45; cursor: default; }
@container (max-width: 650px) { .bands { grid-template-columns: 1fr; } .band li { min-height: 48px; } }
</style>
