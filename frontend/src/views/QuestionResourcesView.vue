<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Calendar, Collection, Document, FolderOpened, Loading, MoreFilled, PriceTag, Timer } from '@element-plus/icons-vue'
import { api, errorMessage } from '../api'
import manifestTemplateUrl from '../assets/info.yaml?url&no-inline'
import CreateQuestionInstance from '../components/CreateQuestionInstance.vue'
import ResourceDirectory from '../components/ResourceDirectory.vue'
import ResourceListInput from '../components/ResourceListInput.vue'
import QuestionResourceConfigFields from '../components/QuestionResourceConfigFields.vue'
import type { KnowledgePoint } from '../knowledgePoints'
import { questionTypeTree, type QuestionTypeEntry } from '../questionTypes'
import { difficultyOptionsFor, difficultyLabel, difficultyLevels, loadDifficulties } from '../stores/difficulties'
import {
  activityKinds, catalogApi, formatCatalogDate, formatResourceRevision, resourceConfig,
  type QuestionResource, type ResourceContent, type ResourceDetails, type ResourceInput,
} from '../questionResources'

const route = useRoute()
const router = useRouter()
const base = '/admin/question-resources'
const id = computed(() => String(route.params.id ?? ''))
const items = ref<QuestionResource[]>([])
const details = ref<ResourceDetails>()
const loading = ref(false)
const error = ref('')
const detailLoading = ref(false)
const detailError = ref('')
const creating = ref(false)
const busy = ref(false)
const updatingVersion = ref(false)
const formError = ref('')
const instanceResource = ref<QuestionResource>()
const activeTab = ref('overview')
const actionsOpen = ref(false)
const importing = ref<'' | 'yaml' | 'zip'>('')
const exporting = ref(false)
const importWarnings = ref<string[]>([])
let importController: AbortController | undefined
onBeforeUnmount(() => resetImport())
const yamlPicker = ref<HTMLInputElement>()
const zipPicker = ref<HTMLInputElement>()
let importGeneration = 0
const optionsError = ref('')
const types = ref<QuestionTypeEntry[]>([])
const points = ref<KnowledgePoint[]>([])
const maxLocations = 20
const emptyForm = (): ResourceInput => ({
  title: '', version_label: '', description: '', locations: [''], category: '', difficulty: '',
  version: 0, change_note: '', config: resourceConfig(),
})
const form = ref<ResourceInput>(emptyForm())
const drawerOpen = computed(() => creating.value || Boolean(id.value))
const showForm = computed(() => creating.value || Boolean(details.value && !details.value.item.deleted))
const typeTree = computed(() => questionTypeTree(types.value))
const knowledgeSummary = computed(() => [...new Set(form.value.config.problems.flatMap(problem => problem.knowledge_points))])
const actions = { CREATE: '首次入库', UPDATE: '更新', DELETE: '删除', RESTORE: '恢复' }

function resourceAction(command: string) {
  if (!details.value) return
  if (command === 'delete' || command === 'restore') void changeDeleted(details.value.item)
  else if (command === 'export') void downloadManifest(details.value.item)
}

function fillForm(item: ResourceContent, version = 0, keepVersionDraft = false) {
  form.value = {
    title: item.title, locations: item.locations?.length ? [...item.locations] : [''], description: item.description,
    category: item.category, difficulty: item.difficulty,
    version_label: keepVersionDraft ? form.value.version_label : item.version_label,
    version,
    change_note: keepVersionDraft ? form.value.change_note : '',
    config: resourceConfig(item.config),
  }
}

let listGeneration = 0
async function loadList() {
  const generation = ++listGeneration
  loading.value = true
  error.value = ''
  try {
    const result = await catalogApi.resources()
    if (generation === listGeneration) items.value = result.items
  } catch (e) {
    if (generation === listGeneration) error.value = errorMessage(e)
  } finally {
    if (generation === listGeneration) loading.value = false
  }
}

let detailGeneration = 0
async function loadDetails(resourceId: string, keepVersionDraft = false) {
  const generation = ++detailGeneration
  detailLoading.value = Boolean(resourceId)
  detailError.value = ''
  if (!resourceId) return
  try {
    const result = await catalogApi.resource(resourceId)
    if (generation !== detailGeneration) return
    details.value = result
    fillForm(result.item, result.item.version, keepVersionDraft)
  } catch (e) {
    if (generation === detailGeneration) detailError.value = errorMessage(e)
  } finally {
    if (generation === detailGeneration) detailLoading.value = false
  }
}

function openDetails(resourceId: string) {
  return router.push(`${base}/${resourceId}`)
}

function closeDrawer() {
  if (busy.value) return
  resetImport()
  if (creating.value) {
    creating.value = false
    form.value = emptyForm()
  } else void router.replace(base)
}

onMounted(async () => {
  void loadList()
  await Promise.all([
    loadDifficulties().catch(e => ElMessage.warning(`无法加载难度配置：${errorMessage(e)}`)),
    api.questionTypes().then(result => { types.value = result.items })
      .catch(e => ElMessage.warning(`无法加载题型目录：${errorMessage(e)}`)),
    api.knowledgePoints().then(result => { points.value = result.items })
      .catch(e => ElMessage.warning(`无法加载知识点目录：${errorMessage(e)}`)),
  ])
})
watch([id, () => route.query.version], ([, version]) => {
  activeTab.value = version ? 'version' : 'overview'
}, { immediate: true })
watch(id, resourceId => {
  resetImport()
  if (resourceId) {
    creating.value = false
    details.value = undefined
    formError.value = ''
  }
  void loadDetails(resourceId)
}, { immediate: true })
function openCreate() {
  details.value = undefined
  form.value = emptyForm()
  formError.value = ''
  activeTab.value = 'overview'
  resetImport()
  creating.value = true
}

function resetImport() {
  importGeneration++
  importController?.abort()
  importing.value = ''
  importWarnings.value = []
}

async function importManifest(event: Event, format: 'yaml' | 'zip') {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || busy.value || detailLoading.value || importing.value || drawerOpen.value) return
  openCreate()
  const isZip = format === 'zip'
  if (!(isZip ? /\.zip$/i : /\.ya?ml$/i).test(file.name)) {
    formError.value = isZip ? '请选择包含 info.yaml 的 ZIP 文件' : '请选择 YAML 或 YML 文件'
    return
  }
  if (file.size === 0) {
    formError.value = '所选文件为空，请重新选择'
    return
  }
  const generation = ++importGeneration
  importing.value = format
  importController = new AbortController()
  try {
    const preview = await catalogApi.previewManifest(file, '', importController.signal)
    if (generation !== importGeneration) return
    fillForm(preview.content)
    importWarnings.value = [
      ...preview.warnings,
      ...(preview.archive?.files ?? []).filter(file => !file.exists).map(file => `ZIP 中缺少引用文件：${file.path}（${file.field}）`),
    ]
    formError.value = ''
  } catch (e) {
    if (generation === importGeneration) formError.value = errorMessage(e)
  } finally {
    if (generation === importGeneration) importing.value = ''
  }
}

async function downloadManifest(item: QuestionResource) {
  if (exporting.value) return
  try {
    await ElMessageBox.confirm('下载的 YAML 将包含已保存的答案和题解路径，请仅在有权限的人员之间传递。', '导出完整配置', { type: 'warning' })
  } catch { return }
  exporting.value = true
  try {
    const response = await catalogApi.exportManifest(item.id, true)
    const url = URL.createObjectURL(new Blob([response.yaml], { type: 'application/yaml' }))
    const link = document.createElement('a')
    link.href = url
    const title = item.title.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    link.download = `${item.id}-${title}.yaml`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    exporting.value = false
  }
}

async function loadFormOptions() {
  optionsError.value = ''
  try {
    const [taxonomies, knowledge] = await Promise.all([api.questionTypes(), api.knowledgePoints(), loadDifficulties()])
    types.value = taxonomies.items
    points.value = knowledge.items
  } catch (e) {
    optionsError.value = `无法加载题目属性选项：${errorMessage(e)}`
  }
}

watch(drawerOpen, open => {
  if (open) void loadFormOptions()
}, { immediate: true })

async function save(updateVersion = false) {
  if (busy.value || detailLoading.value || importing.value || !showForm.value) return
  const resourceId = id.value
  const keepVersionDraft = Boolean(resourceId) && !updateVersion
  const input = { ...form.value }
  if (resourceId && details.value && !updateVersion) {
    input.version_label = details.value.item.version_label
    input.change_note = ''
  }
  if (updateVersion) input.update_version = true
  busy.value = true
  updatingVersion.value = updateVersion
  formError.value = ''
  try {
    const saved = await catalogApi.saveResource(resourceId, input)
    ElMessage.success(`${saved.number} ${updateVersion ? '已更新版本' : '已保存'}`)
    if (creating.value) await openDetails(saved.id)
    else if (id.value === resourceId && details.value) {
      details.value.item = saved
      fillForm(saved, saved.version, keepVersionDraft)
    }
    await Promise.all([
      loadList(),
      resourceId && id.value === resourceId ? loadDetails(resourceId, keepVersionDraft) : undefined,
    ])
  } catch (e) {
    formError.value = errorMessage(e)
  } finally {
    busy.value = false
    updatingVersion.value = false
  }
}

async function changeDeleted(item: QuestionResource) {
  if (!item.deleted) {
    try {
      await ElMessageBox.confirm(`删除 ${item.number}？编号、版本和活动关联会保留。`, '删除赛题资源', { type: 'warning' })
    } catch { return }
  }
  busy.value = true
  try {
    await catalogApi.setResourceDeleted(item, !item.deleted)
    await Promise.all([loadList(), id.value === item.id ? loadDetails(item.id) : undefined])
    ElMessage.success(item.deleted ? '已恢复赛题资源' : '已删除赛题资源')
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="resource-directory-page" aria-label="赛题资源目录">
    <el-alert v-if="error" :title="error" type="error" :closable="false" class="form-alert" />
    <ResourceDirectory
      :items="items" :types="types" :points="points" :loading="loading" :error="Boolean(error)"
      :base-path="base" :template-url="manifestTemplateUrl" :busy="busy" :exporting="exporting" @export-yaml="downloadManifest" @instantiate="instanceResource = $event"
      @create="openCreate" @pick-yaml="yamlPicker?.click()" @pick-zip="zipPicker?.click()"
    />
    <CreateQuestionInstance v-if="instanceResource" :resource="instanceResource" @close="instanceResource = undefined" />
    <input ref="yamlPicker" type="file" accept=".yaml,.yml" hidden @change="importManifest($event, 'yaml')" />
    <input ref="zipPicker" type="file" accept=".zip" hidden @change="importManifest($event, 'zip')" />

    <el-drawer
      :model-value="drawerOpen"
      class="resource-editor"
      modal-class="resource-editor-overlay"
      :title="creating ? '添加赛题' : details?.item.title || '赛题资源详情'"
      direction="rtl"
      size="min(740px, calc(100vw - 24px))"
      destroy-on-close
      :close-on-click-modal="!showForm"
      :close-on-press-escape="!actionsOpen"
      :before-close="closeDrawer"
    >
      <template #header="{ titleId }">
        <div class="editor-identity">
          <span class="editor-mark" aria-hidden="true"><el-icon><Collection /></el-icon></span>
          <div class="editor-title">
            <el-tag v-if="details?.item.deleted" type="info" size="small">已删除</el-tag>
            <h2 :id="titleId">{{ creating ? '添加赛题' : details?.item.title || '赛题资源详情' }}</h2>
          </div>
        </div>
        <el-dropdown v-if="details && !creating" trigger="click" :disabled="busy || Boolean(importing) || exporting" @visible-change="actionsOpen = $event" @command="resourceAction">
          <el-button class="editor-more" circle aria-label="更多赛题操作" :icon="MoreFilled" :loading="exporting" />
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="export">导出完整 YAML</el-dropdown-item>
              <el-dropdown-item v-if="details.item.deleted" command="restore" divided>恢复资源</el-dropdown-item>
              <el-dropdown-item v-else command="delete" divided><span class="resource-danger">删除赛题</span></el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </template>
      <div v-loading="detailLoading" class="editor-body" :aria-busy="detailLoading">
        <el-alert v-if="detailError" :title="detailError" type="error" :closable="false" />
        <div v-if="importing" class="import-status" role="status">
          <el-icon class="is-loading" aria-hidden="true"><Loading /></el-icon>
          <span>{{ importing === 'zip' ? '正在上传并解析 ZIP 文件…' : '正在读取 YAML 文件…' }}</span>
        </div>
        <el-form v-else-if="showForm || details" id="question-resource-form" autocomplete="off" label-position="top" :disabled="busy || detailLoading || Boolean(importing) || !showForm" @submit.prevent="save()">
          <el-tabs v-model="activeTab" class="editor-tabs">
            <el-tab-pane name="overview">
              <template #label><el-icon><Document /></el-icon>基本信息</template>
              <el-alert v-if="showForm && optionsError" :title="optionsError" type="warning" :closable="false" />
              <template v-if="showForm">
                <section class="editor-card">
                  <h3><el-icon><Document /></el-icon>题目信息</h3>
                  <div class="editor-grid">
                    <el-form-item label="题目名称" required><el-input v-model="form.title" maxlength="200" /></el-form-item>
                    <el-form-item label="出题人或团队"><el-input v-model="form.config.author" maxlength="200" clearable /></el-form-item>
                    <el-form-item class="full-row" label="备注"><el-input v-model="form.description" type="textarea" :rows="2" /></el-form-item>
                  </div>
                </section>
                <section class="editor-card">
                  <h3><el-icon><PriceTag /></el-icon>分类与标签</h3>
                  <div class="editor-grid">
                    <el-form-item label="题型">
                      <el-tree-select v-model="form.category" :data="typeTree" node-key="name" :props="{ label: 'name' }" check-strictly filterable clearable value-on-clear="" />
                    </el-form-item>
                    <el-form-item label="难度">
                      <el-select v-model="form.difficulty" clearable value-on-clear="">
                        <el-option v-for="level in difficultyOptionsFor(form.difficulty)" :disabled="!difficultyLevels.includes(level)" :key="level" :value="level" :label="difficultyLabel(level)" />
                      </el-select>
                    </el-form-item>
                    <el-form-item class="full-row" label="标签">
                      <ResourceListInput v-model="form.config.tags" :max="30" />
                    </el-form-item>
                    <el-form-item v-if="knowledgeSummary.length" class="full-row" label="知识点汇总">
                      <div class="knowledge-summary"><el-tag v-for="point in knowledgeSummary" :key="point" size="small">{{ point }}</el-tag></div>
                    </el-form-item>
                  </div>
                </section>
              </template>
              <el-descriptions v-else-if="details" class="resource-readonly-details" :column="1" border>
                <el-descriptions-item v-if="form.config.author" label="出题人或团队">{{ form.config.author }}</el-descriptions-item>
                <el-descriptions-item v-if="form.config.tags.length" label="标签">{{ form.config.tags.join('、') }}</el-descriptions-item>
                <el-descriptions-item label="题型">{{ details.item.category || '—' }}</el-descriptions-item>
                <el-descriptions-item label="难度">{{ difficultyLabel(details.item.difficulty) }}</el-descriptions-item>
                <el-descriptions-item label="知识点">{{ details.item.knowledge_points.join('、') || '—' }}</el-descriptions-item>
                <el-descriptions-item label="说明"><span class="catalog-text">{{ details.item.description || '—' }}</span></el-descriptions-item>
              </el-descriptions>
            </el-tab-pane>
            <el-tab-pane name="content" lazy>
              <template #label><el-icon><Collection /></el-icon>场景与子题</template>
              <QuestionResourceConfigFields section="content" :config="form.config" :points="points" :readonly="!showForm" />
            </el-tab-pane>
            <el-tab-pane name="files" lazy>
              <template #label><el-icon><FolderOpened /></el-icon>资源文件</template>
              <section class="editor-card">
                <h3><el-icon><FolderOpened /></el-icon>资料存储</h3>
                <el-form-item label="资料存放位置">
                  <div class="resource-locations">
                    <div v-for="(_, index) in form.locations" :key="index" class="resource-location-row">
                      <el-input
                        v-model="form.locations[index]"
                        :aria-label="`资料存放位置 ${index + 1}`"
                        placeholder="填写文件路径、仓库地址或网盘位置"
                        maxlength="4096"
                        clearable
                      />
                      <el-button
                        v-if="showForm && form.locations.length > 1"
                        text
                        type="danger"
                        :aria-label="`移除资料存放位置 ${index + 1}`"
                        @click="form.locations.splice(index, 1)"
                      >移除</el-button>
                    </div>
                    <el-button v-if="showForm" text type="primary" :disabled="form.locations.length >= maxLocations" @click="form.locations.push('')">添加路径</el-button>
                  </div>
                </el-form-item>
              </section>
              <QuestionResourceConfigFields section="files" :config="form.config" :points="points" :readonly="!showForm" />
            </el-tab-pane>
            <el-tab-pane name="version" lazy>
              <template #label><el-icon><Timer /></el-icon>{{ creating ? '版本信息' : '版本记录' }}</template>
              <section class="editor-card">
                <h3><el-icon><Timer /></el-icon>版本信息</h3>
                <el-form-item v-if="showForm" label="版本"><el-input v-model="form.version_label" maxlength="120" clearable placeholder="例如 1.2.0 或 2026 决赛版" /></el-form-item>
                <p v-else-if="details" class="resource-current-version">当前版本 {{ details.item.version_label || '—' }}</p>
                <el-form-item v-if="showForm || details?.item.config" label="配置版本说明"><el-input v-model="form.config.version_description" type="textarea" :rows="2" /></el-form-item>
                <template v-if="showForm && !creating">
                  <el-form-item label="修订说明"><el-input v-model="form.change_note" type="textarea" :rows="2" /></el-form-item>
                  <div class="resource-version-actions">
                    <el-button type="primary" plain :loading="updatingVersion" @click="save(true)">更新版本</el-button>
                  </div>
                </template>
              </section>
              <section v-if="!creating && details" class="editor-card">
                <h3>修订记录</h3>
                <ul class="resource-history">
                  <li
                    v-for="version in details.versions"
                    :key="version.version"
                    class="resource-history-entry"
                    :class="{ 'is-linked': route.query.version === String(version.version) }"
                  >
                    {{ formatResourceRevision(version.version, version.version_label) }} · {{ actions[version.action] }} · {{ formatCatalogDate(version.created_at) }}
                    <template v-if="version.actor"> · {{ version.actor }}</template>
                    <span v-if="version.change_note" class="resource-history-note"> · {{ version.change_note }}</span>
                  </li>
                </ul>
              </section>
            </el-tab-pane>
            <el-tab-pane v-if="!creating && details" name="usage" lazy>
              <template #label><el-icon><Calendar /></el-icon>活动记录</template>
              <section class="editor-card">
                <h3><el-icon><Calendar /></el-icon>活动用题记录</h3>
                <el-table :data="details.usage" empty-text="暂无关联活动">
                  <el-table-column label="活动" min-width="160">
                    <template #default="{ row }"><router-link :to="`/admin/activity-archives/${row.archive_id}`">{{ row.archive_title }}</router-link></template>
                  </el-table-column>
                  <el-table-column label="类型" width="100">
                    <template #default="{ row }">{{ activityKinds[row.kind as keyof typeof activityKinds] }}</template>
                  </el-table-column>
                  <el-table-column prop="question_title" label="当时题名" min-width="160" />
                  <el-table-column label="用题版本" min-width="150" show-overflow-tooltip>
                    <template #default="{ row }">{{ formatResourceRevision(row.resource_version, row.resource_version_label) }}</template>
                  </el-table-column>
                </el-table>
              </section>
            </el-tab-pane>
          </el-tabs>
        </el-form>
      </div>
      <template v-if="showForm" #footer>
        <el-alert v-if="importWarnings.length" class="import-report" title="导入检查" type="warning" closable @close="importWarnings = []">
          <ul class="import-warnings"><li v-for="(warning, index) in importWarnings" :key="index">{{ warning }}</li></ul>
        </el-alert>
        <el-alert v-if="formError" :title="formError" type="error" :closable="false" class="resource-save-error" />
        <el-button :disabled="busy" @click="closeDrawer">取消</el-button>
        <el-button type="primary" native-type="submit" form="question-resource-form" :loading="busy && !updatingVersion" :disabled="busy || detailLoading || Boolean(importing)">{{ creating ? '确认添加赛题' : '保存修改' }}</el-button>
      </template>
    </el-drawer>
  </section>
</template>

<style>
.resource-editor.el-drawer.rtl {
  --editor-inset: 24px;
  inset: 12px 12px 12px auto;
  height: auto; overflow: hidden; border-radius: 22px;
  background: var(--sheet, rgb(245 247 253 / 92%));
}
.resource-editor .el-drawer__header { flex-shrink: 0; gap: 8px; margin: 0; padding: 22px var(--editor-inset) 18px; }
.resource-editor .editor-identity { min-width: 0; display: flex; align-items: center; gap: 13px; }
.resource-editor .editor-mark {
  flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 14px;
  color: var(--accent); font-size: 22px; background: var(--selection); box-shadow: var(--panel-shadow);
}
.resource-editor .editor-title { min-width: 0; }
.resource-editor .editor-title h2 { margin-top: 3px; color: var(--ink); font-size: 21px; line-height: 1.35; overflow-wrap: anywhere; max-height: 3em; overflow-y: auto; }
.resource-editor :is(.editor-more, .el-drawer__close-btn) {
  display: grid; place-items: center; width: 32px; height: 32px; padding: 0; flex: none;
  border-radius: 50%; color: var(--muted); border: 1px solid var(--line); background: rgb(255 255 255 / 70%);
}
.resource-editor .el-drawer__close-btn:focus-visible { outline: 2px solid var(--el-color-primary); }
.resource-editor .el-drawer__body { min-height: 0; padding: 0; overflow: hidden; }
.resource-editor :is(.editor-body, #question-resource-form, .editor-tabs) { height: 100%; min-height: 0; }
.resource-editor .editor-tabs { display: flex; flex-direction: column; }
.resource-editor .editor-tabs > .el-tabs__header {
  margin: 0 var(--editor-inset) 14px; padding: 4px; border-radius: 15px;
  background: var(--wash); border: 1px solid var(--line);
  box-shadow: inset 0 1px 2px #3e635211;
}
.resource-editor .el-tabs__nav-wrap::after, .resource-editor .el-tabs__active-bar { display: none; }
.resource-editor .el-tabs__nav-wrap { margin: 0; }
.resource-editor .el-tabs__nav { min-width: 100%; }
.resource-editor .editor-tabs .el-tabs__item {
  flex: 1; height: 36px; padding: 0 8px; gap: 6px; border-radius: 11px;
  font-size: 13px; font-weight: 550; color: var(--muted);
}
.resource-editor .el-tabs__item .el-icon { font-size: 15px; }
.resource-editor .editor-tabs .el-tabs__item.is-active {
  color: var(--accent); background: var(--surface);
  box-shadow: inset 0 0 0 1px #ffffffd9, 0 1px 4px #1d48332b;
}
.resource-editor .el-tabs__content { flex: 1; min-height: 0; }
.resource-editor .el-tab-pane { height: 100%; overflow-y: auto; overscroll-behavior: contain; padding: 2px var(--editor-inset) 20px; }
.resource-editor .editor-card, .resource-editor .resource-readonly-details {
  min-width: 0; padding: 18px; border: 1px solid var(--line); border-radius: 17px;
  background: var(--surface); box-shadow: var(--panel-shadow);
}
.resource-editor .el-tab-pane > * + * { margin-top: 12px; }
.resource-editor .editor-card h3 { display: flex; align-items: center; gap: 8px; color: var(--ink); font-size: 15px; margin: 0 0 16px; }
.resource-editor .editor-card h3 .el-icon { color: var(--accent); font-size: 17px; }
.resource-editor .editor-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 16px; }
.resource-editor .full-row { grid-column: 1 / -1; }
.resource-editor .el-form-item { min-width: 0; margin: 0 0 14px; }
.resource-editor .editor-grid > .el-form-item, .resource-editor .editor-card > :last-child { margin-bottom: 0; }
.resource-editor .el-form-item .el-form-item__label { color: var(--el-text-color-regular); font-size: 13px; margin-bottom: 5px; line-height: 19px; }
.resource-editor :is(.el-input__wrapper, .el-select__wrapper, .el-textarea__inner) { background-color: rgb(255 255 255 / 90%); }
.resource-editor .knowledge-summary { display: flex; gap: 6px; flex-wrap: wrap; }
.resource-editor .el-drawer__footer { flex-shrink: 0; padding: 12px var(--editor-inset); border-top: 1px solid var(--line); background: #ffffff62; }
.resource-editor .el-drawer__footer .el-button { border-radius: 20px; padding-inline: 20px; height: 35px; }
.resource-editor .el-drawer__footer .el-button--primary { background: var(--el-button-bg-color); }
.resource-editor .el-drawer__footer .el-button--primary.is-disabled { opacity: .6; }
.resource-editor .resource-save-error { text-align: left; margin-bottom: 8px; }
.resource-danger { color: var(--el-color-danger-dark-2); }
.resource-editor .catalog-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.resource-editor .resource-locations { display: grid; width: 100%; gap: 6px; justify-items: start; }
.resource-editor .resource-location-row { display: flex; gap: 8px; width: 100%; align-items: center; }
.resource-editor .resource-location-row .el-input { min-width: 0; }
.resource-editor .resource-version-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; color: var(--muted); font-size: 13px; }
.resource-editor .import-status { height: 100%; display: grid; align-content: center; justify-items: center; gap: 10px; color: var(--accent); }
.resource-editor .import-status .el-icon { font-size: 26px; }
@media (prefers-reduced-motion: reduce) {
  .resource-editor .import-status .el-icon { animation: none; }
}
.resource-editor .import-report { text-align: start; margin-bottom: 10px; }
.resource-editor .import-report .el-alert__content { min-width: 0; flex: 1; padding-inline-end: 24px; }
.resource-editor .import-warnings { max-height: 24vh; overflow-y: auto; margin: 0; padding-inline-start: 20px; overflow-wrap: anywhere; }
.resource-editor .resource-history { margin: 0; padding-left: 16px; border-left: 2px solid var(--line); list-style: none; }
.resource-editor .resource-history-entry { position: relative; padding: 8px; font-size: 13px; line-height: 1.6; overflow-wrap: anywhere; }
.resource-editor .resource-history-entry::before { content: ''; position: absolute; left: -21px; top: 15px; width: 8px; height: 8px; background: var(--accent); border-radius: 50%; }
.resource-editor .resource-history-entry.is-linked { background: var(--selection); border-radius: 8px; }
@media (max-width: 600px) {
  .resource-editor.el-drawer.rtl { --editor-inset: 12px; inset: 5px 5px 5px auto; width: calc(100vw - 10px) !important; border-radius: 18px; }
  .resource-editor .editor-mark { width: 37px; height: 37px; border-radius: 12px; font-size: 19px; }
  .resource-editor .editor-title h2 { font-size: 18px; }
  .resource-editor .el-drawer__header { padding-block: 14px; }
  .resource-editor .editor-tabs .el-tabs__item { flex-direction: column; gap: 2px; height: 43px; padding-inline: 3px; font-size: 12px; }
  .resource-editor .editor-card { padding: 14px; }
  .resource-editor .editor-grid { grid-template-columns: minmax(0, 1fr); gap: 12px; }
}
</style>
