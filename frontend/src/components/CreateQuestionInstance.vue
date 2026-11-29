<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { errorMessage } from '../api'
import { catalogApi, formatResourceRevision, type QuestionResource } from '../questionResources'

const props = defineProps<{ resource?: QuestionResource }>()
const emit = defineEmits<{ close: []; created: [] }>()
const router = useRouter()
const options = ref<QuestionResource[]>(props.resource ? [props.resource] : [])
const resourceId = ref(props.resource?.id || '')
const selected = computed(() => options.value.find(item => item.id === resourceId.value))
const file = ref<File>()
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const createdId = ref('')
const warnings = ref<string[]>([])
const progress = ref(0)
const requestKey = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')

async function loadResources() {
  loading.value = true
  error.value = ''
  try { options.value = (await catalogApi.resources()).items.filter(item => !item.deleted) }
  catch (e) { error.value = errorMessage(e) }
  finally { loading.value = false }
}
onMounted(() => { if (!props.resource) void loadResources() })

function chooseFile(event: Event) {
  file.value = (event.target as HTMLInputElement).files?.[0]
  error.value = ''
}
function close() { if (!busy.value) emit('close') }
async function openInstance() {
  await router.push(`/admin/questions/${createdId.value}`)
  emit('close')
}
async function create() {
  if (!selected.value || !file.value || busy.value || createdId.value) return
  if (!file.value.size || !/\.zip$/i.test(file.value.name)) { error.value = '请选择非空的 ZIP 文件'; return }
  error.value = ''
  progress.value = 0
  busy.value = true
  try {
    const result = await catalogApi.instantiate(selected.value, file.value, requestKey, (loaded, total) => { progress.value = Math.floor(100 * loaded / total) })
    createdId.value = result.id
    warnings.value = result.warnings
    emit('created')
    ElMessage.success('赛题实例已创建')
    if (!warnings.value.length) await openInstance()
  } catch (e) { error.value = errorMessage(e) }
  finally { busy.value = false }
}
</script>
<template>
  <el-dialog :model-value="true" :title="createdId ? '赛题实例已创建' : '从资源创建赛题实例'" width="min(480px, 94vw)" :before-close="close" :close-on-click-modal="false" :close-on-press-escape="!busy">
    <el-form v-if="!createdId" label-position="top" :disabled="busy" @submit.prevent="create">
      <el-form-item label="赛题资源" required>
        <span v-if="resource">{{ resource.title }}</span>
        <el-select v-else v-model="resourceId" filterable :loading="loading" placeholder="选择赛题资源" no-data-text="资源目录暂无赛题">
          <el-option v-for="item in options" :key="item.id" :value="item.id" :label="`${item.number} · ${item.title}`" />
        </el-select>
        <small v-if="selected" class="revision muted">{{ formatResourceRevision(selected.version, selected.version_label) }}</small>
      </el-form-item>
      <el-form-item label="赛题 ZIP" required><input type="file" aria-label="赛题 ZIP" accept=".zip,application/zip" :disabled="busy" @change="chooseFile" /></el-form-item>
      <p v-if="busy" role="status">{{ progress < 100 ? `正在上传 ${progress}%` : '正在校验文件并创建实例…' }}</p>
    </el-form>
    <ul v-if="warnings.length"><li v-for="warning in warnings" :key="warning">{{ warning }}</li></ul>
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <template #footer>
      <el-button :disabled="busy" @click="close">{{ createdId ? '关闭' : '取消' }}</el-button>
      <el-button v-if="createdId" type="primary" @click="openInstance">打开实例</el-button>
      <el-button v-else type="primary" :loading="busy" :disabled="!selected || !file || busy" @click="create">创建实例</el-button>
    </template>
  </el-dialog>
</template>
<style scoped>
.revision { display: block; width: 100%; }
input[type=file] { width: 100%; }
</style>
