<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { api, errorMessage } from '../api'
import {
  activityKinds, catalogApi, formatCatalogDate, formatResourceRevision,
  type ArchivedActivity, type ArchivedQuestion, type ArchiveDetails, type ArchiveInput,
  type QuestionResource, type ResourceVersion,
} from '../questionResources'
import type { ChallengeSet } from '../types'

const route = useRoute()
const router = useRouter()
const base = '/admin/activity-archives'
const id = computed(() => String(route.params.id ?? ''))
const items = ref<ArchivedActivity[]>([])
const details = ref<ArchiveDetails>()
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const formError = ref('')
const editor = ref(false)
const mode = ref<'platform' | 'external'>('platform')
const sets = ref<ChallengeSet[]>([])
const eligibleSets = computed(() => sets.value.filter(set =>
  !items.value.some(item => item.set_id === set.id) &&
  (set.status === 'CLOSED' || (set.status === 'PUBLISHED' && set.ends_at <= Date.now())),
))
type ArchiveDraft = Omit<ArchiveInput, 'kind' | 'starts_at' | 'ends_at'> & {
  kind?: ArchiveInput['kind']
  starts_at?: string
  ends_at?: string
}
const emptyForm = (): ArchiveDraft => ({
  set_id: '', title: '', organizer: '', notes: '', questions: [],
})
const form = ref<ArchiveDraft>(emptyForm())
const resources = ref<QuestionResource[]>([])
const linkDialog = ref(false)
const linkQuestion = ref<ArchivedQuestion>()
const resourceId = ref('')
const resourceVersion = ref(0)
const versions = ref<ResourceVersion[]>([])
const versionLoading = ref(false)

let loadGeneration = 0
async function load(archiveId = id.value) {
  const generation = ++loadGeneration
  loading.value = true
  error.value = ''
  try {
    if (archiveId) {
      const result = await catalogApi.archive(archiveId)
      if (generation === loadGeneration) details.value = result
    } else {
      const result = await catalogApi.archives()
      if (generation === loadGeneration) items.value = result.items
    }
  } catch (e) {
    if (generation === loadGeneration) error.value = errorMessage(e)
  } finally {
    if (generation === loadGeneration) loading.value = false
  }
}
watch(id, value => {
  details.value = undefined
  void load(value)
}, { immediate: true })

async function openEditor() {
  formError.value = ''
  form.value = emptyForm()
  mode.value = 'external'
  busy.value = true
  try {
    sets.value = (await api.sets()).items
    if (eligibleSets.value.length) mode.value = 'platform'
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    busy.value = false
    editor.value = true
  }
}

async function save() {
  busy.value = true
  formError.value = ''
  try {
    if (mode.value === 'platform' && !form.value.set_id) {
      formError.value = '请选择已结束或已关闭的活动'
      return
    }
    if (!form.value.kind) {
      formError.value = '请选择活动类型'
      return
    }
    const saved = await catalogApi.createArchive({
      ...form.value,
      kind: form.value.kind,
      set_id: mode.value === 'platform' ? form.value.set_id : '',
      questions: mode.value === 'platform' ? [] : form.value.questions,
      starts_at: Number(form.value.starts_at || 0),
      ends_at: Number(form.value.ends_at || 0),
    })
    editor.value = false
    await router.push(`${base}/${saved.id}`)
    ElMessage.success('活动已归档')
  } catch (e) {
    formError.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function loadVersions(selected: string, previousVersion = 0) {
  resourceId.value = selected || ''
  resourceVersion.value = 0
  versions.value = []
  if (!selected) {
    versionLoading.value = false
    return
  }
  versionLoading.value = true
  try {
    const result = await catalogApi.resource(selected)
    if (resourceId.value !== selected) return
    versions.value = result.versions.filter(version => !version.deleted)
    resourceVersion.value = previousVersion || versions.value[0]?.version || 0
  } catch (e) {
    if (resourceId.value === selected) formError.value = errorMessage(e)
  } finally {
    if (resourceId.value === selected) versionLoading.value = false
  }
}

async function openLink(question: ArchivedQuestion) {
  busy.value = true
  formError.value = ''
  try {
    resources.value = (await catalogApi.resources()).items
    linkQuestion.value = question
    linkDialog.value = true
    await loadVersions(question.resource_id, question.resource_version)
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    busy.value = false
  }
}

async function saveLink() {
  if (!linkQuestion.value) return
  busy.value = true
  formError.value = ''
  try {
    await catalogApi.linkQuestion(id.value, linkQuestion.value.position, resourceId.value, resourceVersion.value)
    linkDialog.value = false
    await load()
  } catch (e) {
    formError.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section v-loading="loading">
    <el-alert v-if="error" :title="error" type="error" :closable="false" class="form-alert" />
    <template v-if="!id">
      <div class="button-row page-actions">
        <el-button type="primary" :loading="busy" @click="openEditor">归档活动</el-button>
      </div>
      <el-table :data="items" empty-text="暂无活动归档">
        <el-table-column label="活动名称" min-width="220">
          <template #default="{ row }"><router-link :to="`${base}/${row.id}`">{{ row.title }}</router-link></template>
        </el-table-column>
        <el-table-column label="类型" width="100">
          <template #default="{ row }">{{ activityKinds[row.kind as keyof typeof activityKinds] }}</template>
        </el-table-column>
        <el-table-column label="开始时间" min-width="170">
          <template #default="{ row }">{{ formatCatalogDate(row.starts_at) }}</template>
        </el-table-column>
        <el-table-column prop="organizer" label="主办方" min-width="150" />
      </el-table>
    </template>
    <template v-else>
      <nav class="detail-navigation"><router-link :to="base" class="detail-back">← 返回竞赛与练习集</router-link></nav>
      <template v-if="details">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="活动名称">{{ details.item.title }}</el-descriptions-item>
          <el-descriptions-item label="类型">{{ activityKinds[details.item.kind] }}</el-descriptions-item>
          <el-descriptions-item label="起止时间">{{ formatCatalogDate(details.item.starts_at) }} 至 {{ formatCatalogDate(details.item.ends_at) }}</el-descriptions-item>
          <el-descriptions-item label="主办方">{{ details.item.organizer || '—' }}</el-descriptions-item>
          <el-descriptions-item v-if="details.item.set_id" label="平台活动">
            <router-link :to="`/admin/sets/${details.item.set_id}`">查看平台活动</router-link>
          </el-descriptions-item>
          <el-descriptions-item label="备注"><span class="archive-notes">{{ details.item.notes || '—' }}</span></el-descriptions-item>
        </el-descriptions>
        <h3>用题清单</h3>
        <el-table :data="details.questions" empty-text="暂无用题记录">
          <el-table-column prop="position" label="顺序" width="80" />
          <el-table-column prop="title" label="当时题名" min-width="180" />
          <el-table-column label="分值" width="80">
            <template #default="{ row }">{{ row.points ?? '—' }}</template>
          </el-table-column>
          <el-table-column label="赛题资源" min-width="150">
            <template #default="{ row }">
              <router-link v-if="row.resource_id" :to="{ path: `/admin/question-resources/${row.resource_id}`, query: { version: row.resource_version } }">
                {{ row.resource_number }} · {{ formatResourceRevision(row.resource_version, row.resource_version_label) }}
              </router-link>
              <span v-else>未关联</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="120">
            <template #default="{ row }">
              <el-button link type="primary" :disabled="busy" @click="openLink(row)">{{ row.resource_id ? '修改关联' : '关联资源' }}</el-button>
            </template>
          </el-table-column>
        </el-table>
      </template>
    </template>

    <el-dialog v-model="editor" title="归档活动" width="min(680px, 94vw)" :close-on-click-modal="false">
      <el-alert v-if="formError" :title="formError" type="error" :closable="false" class="form-alert" />
      <el-form label-position="top" @submit.prevent="save">
        <el-form-item label="活动来源">
          <el-radio-group v-model="mode">
            <el-radio value="platform">平台活动</el-radio>
            <el-radio value="external">手工登记</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="mode === 'platform'" label="已结束或已关闭的活动" required>
          <el-select v-model="form.set_id" filterable no-data-text="暂无可归档的平台活动">
            <el-option v-for="set in eligibleSets" :key="set.id" :value="set.id" :label="set.title" />
          </el-select>
        </el-form-item>
        <el-form-item v-else label="活动名称" required><el-input v-model="form.title" maxlength="200" /></el-form-item>
        <el-form-item label="类型" required>
          <el-select v-model="form.kind">
            <el-option v-for="(label, value) in activityKinds" :key="value" :value="value" :label="label" />
          </el-select>
        </el-form-item>
        <template v-if="mode === 'external'">
          <el-form-item label="开始时间" required><el-date-picker v-model="form.starts_at" type="datetime" value-format="x" /></el-form-item>
          <el-form-item label="结束时间" required><el-date-picker v-model="form.ends_at" type="datetime" value-format="x" /></el-form-item>
        </template>
        <el-form-item label="主办方"><el-input v-model="form.organizer" maxlength="200" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="form.notes" type="textarea" :rows="2" /></el-form-item>
        <div v-if="mode === 'external'" class="archive-question-editor">
          <div v-for="(question, index) in form.questions" :key="index" class="archive-question-row">
            <el-input v-model="question.title" :aria-label="`第 ${index + 1} 题名称`" placeholder="当时题名" maxlength="200" />
            <el-input-number :model-value="question.points ?? undefined" :min="0" :precision="0" :controls="false" :aria-label="`第 ${index + 1} 题分值`" placeholder="分值" @update:model-value="question.points = $event ?? null" />
            <el-button text type="danger" @click="form.questions.splice(index, 1)">移除</el-button>
          </div>
          <el-button :disabled="form.questions.length >= 500" @click="form.questions.push({ title: '', points: null })">添加用题</el-button>
        </div>
        <el-button :disabled="busy" @click="editor = false">取消</el-button>
        <el-button type="primary" native-type="submit" :loading="busy">保存归档</el-button>
      </el-form>
    </el-dialog>

    <el-dialog v-model="linkDialog" title="关联赛题资源" width="min(540px, 94vw)" :close-on-click-modal="false">
      <el-alert v-if="formError" :title="formError" type="error" :closable="false" class="form-alert" />
      <el-form label-position="top" @submit.prevent="saveLink">
        <el-form-item label="赛题资源">
          <el-select :model-value="resourceId" filterable clearable placeholder="选择题目，清空可解除关联" @change="loadVersions">
            <el-option v-for="item in resources" :key="item.id" :value="item.id" :label="`${item.number} · ${item.title}${item.deleted ? '（已删除）' : ''}`" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="resourceId" label="用题版本" required>
          <el-select v-model="resourceVersion" :loading="versionLoading">
            <el-option v-for="version in versions" :key="version.version" :value="version.version" :label="`${formatResourceRevision(version.version, version.version_label)} · ${formatCatalogDate(version.created_at)}`" />
          </el-select>
        </el-form-item>
        <el-button :disabled="busy" @click="linkDialog = false">取消</el-button>
        <el-button type="primary" native-type="submit" :loading="busy" :disabled="versionLoading || (!!resourceId && !resourceVersion)">保存关联</el-button>
      </el-form>
    </el-dialog>
  </section>
</template>

<style scoped>
.archive-notes { white-space: pre-wrap; overflow-wrap: anywhere; }
.archive-question-editor { display: grid; justify-items: start; gap: 8px; margin-bottom: 18px; }
.archive-question-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; width: 100%; }
.archive-question-row .el-input { flex: 1 0 160px; }
.archive-question-row .el-input-number { width: 105px; }
</style>
