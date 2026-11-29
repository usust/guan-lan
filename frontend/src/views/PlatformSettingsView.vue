<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { request, errorMessage } from '../api'
import CatalogFiles from '../components/CatalogFiles.vue'
import PlatformBrandingForm from '../components/PlatformBrandingForm.vue'
import PlatformReset from '../components/PlatformReset.vue'
import type { PlatformSection } from '../router/platform'
import { platform, type PlatformBranding, type PlatformSettings } from '../stores/platform'

defineProps<{ section: PlatformSection; title: string }>()
const settings = ref<PlatformSettings>()
const loading = ref(false)
const error = ref('')
const paths: Record<string, string> = { settings: '设置目录', database: '数据库文件', packages: '环境包目录', attachments: '附件目录', images: '镜像归档目录', templates: '题目模板目录', runtime: '运行实例目录', logs: '日志目录', temp: '临时文件目录', backups: '备份目录' }

async function load() {
  loading.value = true
  error.value = ''
  try {
    settings.value = await request<PlatformSettings>('/admin/platform-settings')
  } catch (e) { error.value = errorMessage(e) }
  finally { loading.value = false }
}

async function saveBranding(branding: PlatformBranding): Promise<PlatformBranding> {
  const saved = await request<PlatformBranding>('/admin/platform-settings', { method: 'PUT', body: JSON.stringify(branding) })
  Object.assign(platform, saved)
  if (settings.value) settings.value.branding = saved
  return saved
}

onMounted(load)
</script>

<template>
  <section :aria-label="title">
    <div v-loading="loading" :aria-busy="loading" class="platform-section">
      <el-alert v-if="error" :title="error" type="error" :closable="false" class="form-alert" />
      <template v-if="settings">
        <PlatformBrandingForm v-if="section === 'basic'" :branding="settings.branding" :save-branding="saveBranding" />
        <CatalogFiles v-else-if="section === 'data'" />
        <el-card v-else-if="section === 'storage'" shadow="never">
          <el-descriptions :column="1" border>
            <el-descriptions-item label="平台标识"><span class="platform-path">{{ settings.platform_id }}</span></el-descriptions-item>
            <el-descriptions-item label="启动配置文件"><span class="platform-path">{{ settings.config_file || '由部署程序提供' }}</span></el-descriptions-item>
            <el-descriptions-item label="存储根目录"><span class="platform-path">{{ settings.root }}</span></el-descriptions-item>
            <el-descriptions-item v-for="(label, key) in paths" :key="key" :label="label"><span class="platform-path">{{ settings.paths[key] }}</span></el-descriptions-item>
            <el-descriptions-item label="平台设置文件"><span class="platform-path">{{ settings.paths.settings }}/platform.json</span></el-descriptions-item>
          </el-descriptions>
        </el-card>
        <el-card v-else-if="section === 'runtime'" shadow="never">
          <el-descriptions :column="1" border>
            <el-descriptions-item label="监听地址（listen）">{{ settings.listen || '由部署程序提供' }}</el-descriptions-item>
            <el-descriptions-item label="允许的来源（allowed_origin）">{{ settings.allowed_origin || '未设置' }}</el-descriptions-item>
            <el-descriptions-item label="安全 Cookie（secure_cookie）">{{ settings.secure_cookie ? '已启用（仅 HTTPS）' : '未启用' }}</el-descriptions-item>
            <el-descriptions-item label="Docker 地址（docker_endpoint）"><span class="platform-path">{{ settings.docker_endpoint || '运行时默认地址' }}</span></el-descriptions-item>
            <el-descriptions-item label="环境访问主机（runtime_public_host）">{{ settings.runtime_public_host }}</el-descriptions-item>
            <el-descriptions-item label="最低保留磁盘空间（min_free_bytes）">{{ (settings.min_free_bytes / 1024 / 1024).toLocaleString() }} MiB</el-descriptions-item>
          </el-descriptions>
        </el-card>
      </template>
    </div>
    <PlatformReset v-if="section === 'data'" />
  </section>
</template>

<style scoped>
.platform-section { min-height: 100px; }
</style>
