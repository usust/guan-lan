<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Calendar, Plus, Right } from '@element-plus/icons-vue'
import { api, errorMessage } from '../api'
import { useAuthStore } from '../stores/auth'
import type { ChallengeSet } from '../types'
const auth = useAuthStore()
const admin = computed(() => auth.user?.role === 'ADMIN')
const router = useRouter()
const route = useRoute()
const createPage = computed(() => route.path === '/admin/competitions/create')
const draft = ref({ title: '', description: '', starts_at: Date.now(), ends_at: Date.now() + 7 * 86400000 })
watch(createPage, () => { error.value = '' })
const items = ref<ChallengeSet[]>([])
const loading = ref(false)
const error = ref('')
const creating = ref(false)
async function load() {
  loading.value = true; error.value = ''
  try { items.value = (await api.sets()).items } catch (e) { error.value = errorMessage(e) } finally { loading.value = false }
}
async function create() {
  if (creating.value) return
  creating.value = true
  try {
    if (!draft.value.title.trim()) { ElMessage.warning('请输入竞赛名称'); return }
    if (draft.value.ends_at <= draft.value.starts_at) { ElMessage.warning('结束时间必须晚于开始时间'); return }
    const result = await api.saveSet({ id: '', ...draft.value, title: draft.value.title.trim(), status: 'DRAFT', version: 0, questions: [] })
    await router.push(`/admin/sets/${result.set.id}?choose=1`)
  } catch (e) { ElMessage.error(errorMessage(e)) } finally { creating.value = false }
}
function label(item: ChallengeSet) {
  if (item.status === 'DRAFT') return '草稿'
  if (item.status === 'CLOSED') return '已下架'
  if (Date.now() >= item.ends_at) return '已结束'
  return Date.now() < item.starts_at ? '即将开放' : '进行中'
}
const scheduleFormat = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
onMounted(load)
</script>
<template>
  <section v-if="createPage">
    <el-card shadow="never"><el-form label-position="top" :disabled="creating" @submit.prevent="create">
      <el-form-item label="竞赛名称" required><el-input v-model="draft.title" maxlength="100" placeholder="请输入竞赛名称" /></el-form-item>
      <el-form-item label="竞赛介绍"><el-input v-model="draft.description" type="textarea" :rows="3" maxlength="5000" /></el-form-item>
      <div class="two-columns"><el-form-item label="开始时间" required><el-date-picker v-model="draft.starts_at" type="datetime" value-format="x" :clearable="false" @change="draft.starts_at = Number(draft.starts_at)" /></el-form-item><el-form-item label="结束时间" required><el-date-picker v-model="draft.ends_at" type="datetime" value-format="x" :clearable="false" @change="draft.ends_at = Number(draft.ends_at)" /></el-form-item></div>
      <el-button type="primary" native-type="submit" :loading="creating">创建并选择题目</el-button><el-button @click="router.push('/admin/sets')">返回列表</el-button>
    </el-form></el-card>
  </section>
  <section v-else>
    <div v-if="admin" class="button-row page-actions">
      <el-button type="primary" :icon="Plus" :loading="creating" @click="router.push('/admin/competitions/create')">创建竞赛</el-button>
    </div>
    <el-alert v-if="error" :title="error" type="error" :closable="false" class="form-alert" />
    <div v-loading="loading" class="set-grid" :aria-busy="loading">
      <el-card v-for="item in items" :key="item.id" shadow="never" class="set-card">
        <div class="card-heading"><h2>{{ item.title }}</h2><el-tag size="small" :type="item.status === 'DRAFT' ? 'info' : label(item) === '进行中' ? 'success' : 'warning'">{{ label(item) }}</el-tag></div>
        <p v-if="item.description" class="muted description-text">{{ item.description }}</p>
        <div class="set-schedule"><el-icon aria-hidden="true"><Calendar /></el-icon><span>{{ scheduleFormat.formatRange(item.starts_at, item.ends_at) }}</span></div>
        <router-link class="set-link" :to="`/${admin ? 'admin' : 'player'}/sets/${item.id}`">{{ admin ? '管理内容' : '查看题目' }}<el-icon aria-hidden="true"><Right /></el-icon></router-link>
      </el-card>
    </div>
    <el-empty v-if="!loading && !items.length && !error" :description="admin ? '暂无竞赛' : '暂无已发布的竞赛'" />
  </section>
</template>

<style scoped>
.set-card :deep(.el-card__body) { display: flex; flex-direction: column; align-items: flex-start; flex: 1; gap: 14px; }
.set-card .card-heading { width: 100%; }
.set-card h2 { min-width: 0; overflow-wrap: anywhere; }
.set-card .description-text { margin: 0; font-size: 14px; }
.set-schedule { display: flex; align-items: baseline; gap: 8px; margin-top: auto; color: var(--muted); font-size: 12px; line-height: 1.6; }
.set-link { display: inline-flex; align-items: center; gap: 8px; border-radius: 99px; padding: 7px 12px; background: var(--el-color-primary-light-9); color: var(--accent); font-size: 13px; }
.set-link:hover { background: var(--selection); }
</style>
