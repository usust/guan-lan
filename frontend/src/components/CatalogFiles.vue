<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { errorMessage, request } from '../api'
import { loadDifficulties } from '../stores/difficulties'

const catalogs = [
  { kind: 'question-attributes', label: '题目属性配置', action: '替换全部题型、知识点和难度配置。文件须包含正在使用的题目属性。' },
  { kind: 'question-resources', label: '赛题资源目录', action: '替换完整赛题资源目录及版本记录。现有归档和实例引用的版本必须在文件中。' },
  { kind: 'activity-archives', label: '竞赛与练习集', action: '替换全部活动归档和用题记录。跨平台恢复时，请先导入对应的赛题资源目录。' },
] as const
type Catalog = typeof catalogs[number]
const busy = ref('')
const fileInput = ref<HTMLInputElement>()
const selected = ref<Catalog>()
const endpoint = (item: Catalog) => `/admin/platform-settings/catalogs/${item.kind}`

async function download(item: Catalog) {
  busy.value = `export-${item.kind}`
  try {
    const { yaml } = await request<{ yaml: string }>(endpoint(item))
    const url = URL.createObjectURL(new Blob([yaml], { type: 'application/yaml;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${item.kind}.yaml`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (e) { ElMessage.error(errorMessage(e)) }
  finally { busy.value = '' }
}
function choose(item: Catalog) {
  selected.value = item
  fileInput.value?.click()
}
async function upload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  const item = selected.value
  input.value = ''
  if (!file || !item) return
  busy.value = `import-${item.kind}`
  try {
    try {
      await ElMessageBox.confirm(`导入「${file.name}」将${item.action}`, `导入${item.label}`, { type: 'warning', confirmButtonText: '确认导入', cancelButtonText: '取消' })
    } catch { return }
    await request(endpoint(item), { method: 'POST', headers: { 'Content-Type': 'application/yaml' }, body: file })
    ElMessage.success(`${item.label}已导入`)
    if (item.kind === 'question-attributes') await loadDifficulties()
  } catch (e) { ElMessage.error(errorMessage(e)) }
  finally { busy.value = '' }
}
</script>

<template>
  <el-card shadow="never">
    <h2>赛题资源管理数据</h2>
    <input ref="fileInput" type="file" accept=".yaml,.yml,application/yaml" hidden @change="upload" />
    <div v-for="item in catalogs" :key="item.kind" class="catalog-row" role="group" :aria-label="item.label">
      <div><strong>{{ item.label }}</strong><div class="catalog-filename">{{ item.kind }}.yaml</div></div>
      <div>
        <el-button :disabled="!!busy" :loading="busy === `import-${item.kind}`" @click="choose(item)">导入 YAML</el-button>
        <el-button :disabled="!!busy" :loading="busy === `export-${item.kind}`" @click="download(item)">导出 YAML</el-button>
      </div>
    </div>
  </el-card>
</template>

<style scoped>
.catalog-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 16px; padding: 12px 0; border-bottom: 1px solid var(--el-border-color-lighter); }
.catalog-row:last-child { border: 0; }
.catalog-filename { margin-top: 3px; color: var(--el-text-color-secondary); font-size: 13px; }
</style>
