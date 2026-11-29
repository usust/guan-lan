<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ArrowRight, Box, Calendar, Connection, Cpu, Files, FullScreen, Monitor, Refresh, Trophy, Warning } from '@element-plus/icons-vue'
import { api, errorMessage } from '../api'
import GlassWave from '../components/GlassWave.vue'
import { gibibytes, monitorInterval, useSystemMonitor } from '../useSystemMonitor'
import type { ChallengeSet } from '../types'

const { info, error, loading, updatedAt, refresh } = useSystemMonitor()
const board = ref<HTMLElement>()
const isFullscreen = ref(false)
const canFullscreen = ref(false)
const fullscreenError = ref('')
const sets = ref<ChallengeSet[] | null>(null)
const setsError = ref('')
const setsLoading = ref(false)
const now = ref(new Date())
let timer: ReturnType<typeof setInterval> | undefined

const dateFormat = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })
const timeFormat = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
const activeCompetitions = computed(() => sets.value?.filter(item => item.status === 'PUBLISHED' && item.starts_at <= +now.value && +now.value < item.ends_at).length)
const disk = computed(() => info.value?.disk?.available && info.value.disk.total > 0 ? info.value.disk : null)
const usage = computed(() => disk.value ? Math.max(0, Math.min(100, Math.round(disk.value.used / disk.value.total * 100))) : null)
const resources = computed(() => info.value?.resources?.available ? info.value.resources : null)
const docker = computed(() => info.value?.docker)
const hostOS = computed(() => ({ darwin: 'macOS', linux: 'Linux', windows: 'Windows' })[info.value?.os ?? ''] || info.value?.os || '—')
const waiting = computed(() => loading.value && !info.value)

async function loadSets() {
  if (setsLoading.value) return
  setsLoading.value = true
  try {
    sets.value = (await api.sets()).items
    setsError.value = ''
  } catch (cause) { setsError.value = errorMessage(cause) }
  finally { setsLoading.value = false }
}
function refreshDashboard() {
  now.value = new Date()
  void refresh()
  void loadSets()
}
function syncFullscreen() { isFullscreen.value = document.fullscreenElement === board.value }
async function toggleFullscreen() {
  fullscreenError.value = ''
  try {
    if (isFullscreen.value) await document.exitFullscreen()
    else await board.value?.requestFullscreen()
  } catch { fullscreenError.value = '浏览器未能切换全屏，请重试。' }
}
onMounted(() => {
  void loadSets()
  timer = setInterval(() => { now.value = new Date(); void loadSets() }, monitorInterval)
  canFullscreen.value = document.fullscreenEnabled && typeof board.value?.requestFullscreen === 'function'
  document.addEventListener('fullscreenchange', syncFullscreen)
})
onUnmounted(() => { clearInterval(timer); document.removeEventListener('fullscreenchange', syncFullscreen) })
</script>

<template>
  <section ref="board" class="dashboard" aria-label="平台运行总览">
    <div class="board-content">
      <header class="board-hero">
        <GlassWave />
        <div class="hero-shade" aria-hidden="true"></div>
        <div class="hero-top">
          <span class="signal" :class="{ online: info && !error, troubled: error }"><i></i>{{ error ? '采样异常' : info ? '平台在线' : '正在连接' }}</span>
          <div class="hero-controls">
            <button type="button" aria-label="刷新大屏" title="刷新大屏" :disabled="loading || setsLoading" @click="refreshDashboard"><el-icon :class="{ spinning: loading || setsLoading }"><Refresh /></el-icon></button>
            <button v-if="canFullscreen" type="button" :aria-label="isFullscreen ? '退出全屏' : '全屏展示'" :title="isFullscreen ? '退出全屏' : '全屏展示'" :aria-pressed="isFullscreen" @click="toggleFullscreen"><el-icon><FullScreen /></el-icon></button>
          </div>
        </div>
        <div class="hero-title"><h1>系统总览</h1><p><el-icon aria-hidden="true"><Calendar /></el-icon>{{ dateFormat.format(now) }}</p></div>
        <div class="hero-foot"><span><el-icon aria-hidden="true"><Monitor /></el-icon>{{ hostOS }}<b> / </b>{{ info?.arch || '—' }}</span><span><i class="sample-dot"></i>{{ updatedAt ? `上次采样 ${timeFormat.format(updatedAt)}` : '等待系统采样' }}</span></div>
      </header>
      <p v-if="fullscreenError" class="board-alert" role="status">{{ fullscreenError }}</p>
      <p v-if="error" class="board-alert" role="status"><el-icon><Warning /></el-icon><span>系统采样失败{{ info ? '，显示上次结果' : '' }}。{{ error }}</span></p>

      <div class="metric-grid">
        <article class="metric-card disk-card">
          <div class="metric-label"><span class="metric-icon"><Files /></span><h2>磁盘使用率</h2></div>
          <div class="metric-value">{{ usage ?? '—' }}<small v-if="usage !== null">%</small></div>
          <p>{{ disk ? `已用 ${gibibytes(disk.used)} / ${gibibytes(disk.total)}` : waiting ? '正在采样…' : '磁盘统计不可用' }}</p>
          <div class="disk-ring" :style="{ '--arc': `${usage || 0}%` }" aria-hidden="true"><span><Files /></span></div>
        </article>
        <article class="metric-card container-card">
          <div class="metric-label"><span class="metric-icon"><Box /></span><h2>运行容器</h2></div>
          <div class="metric-value">{{ resources?.running ?? '—' }}<small v-if="resources">个</small></div>
          <p>{{ resources ? `容器总数 ${resources.containers} 个` : waiting ? '正在采样…' : '容器统计不可用' }}</p>
          <div class="container-tiles" aria-hidden="true"><i v-for="n in 3" :key="n"></i></div>
        </article>
        <router-link to="/admin/sets" class="metric-card competition-card" aria-label="查看竞赛管理">
          <div class="metric-label"><span class="metric-icon"><Trophy /></span><h2>竞赛总数</h2><ArrowRight class="card-arrow" /></div>
          <div class="metric-value">{{ sets?.length ?? '—' }}<small v-if="sets">场</small></div>
          <p>{{ setsError ? (sets ? '更新失败，显示上次结果' : '竞赛数据获取失败') : sets ? `其中 ${activeCompetitions} 场进行中` : '正在读取竞赛…' }}</p>
          <div class="event-orbit" aria-hidden="true"><i></i><i></i><i></i></div>
        </router-link>
      </div>

      <div class="detail-grid">
        <section class="detail-card" aria-labelledby="host-title">
          <header class="detail-head"><span class="detail-icon"><Cpu /></span><h2 id="host-title">平台信息</h2><router-link to="/admin/platform/storage" class="detail-link" aria-label="查看配置与存储">配置与存储<ArrowRight /></router-link></header>
          <dl class="detail-facts">
            <div><dt>平台标识</dt><dd><code>{{ info?.platform_id || '—' }}</code></dd></div>
            <div><dt>根目录</dt><dd><code>{{ info?.root || '—' }}</code></dd></div>
            <div><dt>操作系统</dt><dd>{{ hostOS }}</dd></div>
            <div><dt>系统架构</dt><dd>{{ info?.arch || '—' }}</dd></div>
          </dl>
        </section>
        <section class="detail-card" aria-labelledby="docker-title">
          <header class="detail-head"><span class="detail-icon engine-icon"><Connection /></span><h2 id="docker-title">Docker 环境</h2><span class="engine-state" :class="{ connected: docker?.available, unavailable: docker && !docker.available }"><i></i>{{ docker ? (docker.available ? '已连接' : '不可用') : waiting ? '探测中' : '未知' }}</span></header>
          <dl class="detail-facts">
            <div><dt>连接端点</dt><dd><code>{{ docker?.endpoint || '—' }}</code></dd></div>
            <div><dt>引擎版本</dt><dd>{{ docker?.version || '—' }}</dd></div>
            <div><dt>系统 / 架构</dt><dd>{{ docker?.os || '—' }} / {{ docker?.architecture || '—' }}</dd></div>
            <div v-if="resources"><dt>容器内存</dt><dd>{{ gibibytes(resources.memory_used) }} / {{ gibibytes(resources.memory_total) }}</dd></div>
          </dl>
          <p v-if="docker?.error" class="engine-note"><el-icon aria-hidden="true"><Warning /></el-icon>{{ docker.error }}</p>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped src="./admin-home.css"></style>
