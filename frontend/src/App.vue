<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Expand, Fold, Menu, SwitchButton } from '@element-plus/icons-vue'
import { roleLabels } from './types'
import ResourceSummary from './components/ResourceSummary.vue'
import SidebarNavigation from './components/SidebarNavigation.vue'
import PlatformMark from './components/PlatformMark.vue'
import { errorMessage } from './api'
import { useAuthStore } from './stores/auth'
import { provideSystemMonitor } from './useSystemMonitor'

import { loadDifficulties } from './stores/difficulties'

import { platform, loadPlatform } from './stores/platform'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

onMounted(() => { void loadPlatform().catch(() => {}); void loadDifficulties().catch(() => {}) })
watch(() => [platform.name, platform.icon, route.meta.title], () => {
  document.title = `${String(route.meta.title ?? '首页')} · ${platform.name}`
  let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (platform.icon) {
    if (!icon) { icon = document.createElement('link'); icon.rel = 'icon'; document.head.appendChild(icon) }
    icon.href = platform.icon
  } else { icon?.remove() }
}, { immediate: true })

const loggingOut = ref(false)
const menuOpen = ref(false)
const sidebarCollapsed = ref(false)
const isAdmin = computed(() => auth.user?.role === 'ADMIN')
provideSystemMonitor(() => isAdmin.value ? auth.user?.id : undefined)
const accountName = computed(() => auth.user?.display_name || auth.user?.username || '')
const sidebarToggleLabel = computed(() => sidebarCollapsed.value ? '展开菜单' : '收起菜单')

watch(() => route.fullPath, () => { menuOpen.value = false })
watch(() => auth.user?.id, () => {
  menuOpen.value = false
  sidebarCollapsed.value = false
})

async function logout(): Promise<void> {
  if (loggingOut.value) return
  loggingOut.value = true
  try {
    await auth.logout()
    await router.replace('/login')
    ElMessage.success('已安全退出')
  } catch (error) {
    ElMessage.error(errorMessage(error))
  } finally {
    loggingOut.value = false
  }
}
</script>

<template>
  <div v-if="!auth.initialized" class="boot-state" role="status" aria-live="polite">
    <p>{{ platform.name }}</p>
    <p class="muted">正在验证登录状态…</p>
  </div>
  <div v-else class="app-shell" :class="{ 'authenticated-shell': auth.user, 'sidebar-collapsed': sidebarCollapsed }">
    <template v-if="auth.user">
      <aside id="app-sidebar" class="app-sidebar" :inert="sidebarCollapsed">
        <router-link :to="isAdmin ? '/admin' : '/player'" class="sidebar-brand" :title="platform.description || undefined">
          <PlatformMark /><span class="sidebar-brand-text">{{ platform.name }}</span>
        </router-link>
        <SidebarNavigation :admin="isAdmin" label="主导航" />
        <ResourceSummary v-if="isAdmin" />
      </aside>
      <el-drawer v-model="menuOpen" :title="platform.name" direction="ltr" size="min(292px, calc(100vw - 28px))" class="mobile-navigation" destroy-on-close>
        <template #header="{ titleId }"><div class="sidebar-brand" :id="titleId"><PlatformMark /><span class="sidebar-brand-text">{{ platform.name }}</span></div></template>
        <SidebarNavigation :admin="isAdmin" label="移动端主导航" @navigate="menuOpen = false" />
        <ResourceSummary v-if="isAdmin" />
      </el-drawer>
    </template>
    <div id="verification-rail"></div>
    <div class="app-workspace">
      <header v-if="auth.user" class="app-header">
        <el-button class="menu-toggle" :aria-expanded="menuOpen" aria-label="打开导航菜单" @click="menuOpen = true">
          <el-icon aria-hidden="true"><Menu /></el-icon>
        </el-button>
        <el-button class="sidebar-toggle" aria-controls="app-sidebar" :aria-expanded="!sidebarCollapsed" :aria-label="sidebarToggleLabel" :title="sidebarToggleLabel" @click="sidebarCollapsed = !sidebarCollapsed">
          <el-icon aria-hidden="true"><Expand v-if="sidebarCollapsed" /><Fold v-else /></el-icon>
        </el-button>
        <div class="account-actions">
          <span class="account-avatar" aria-hidden="true">{{ Array.from(accountName)[0]?.toUpperCase() }}</span>
          <span class="account-name" :title="accountName">{{ accountName }}</span>
          <span v-if="accountName !== roleLabels[auth.user.role]" class="account-role">{{ roleLabels[auth.user.role] }}</span>
          <el-button :loading="loggingOut" class="logout-action" aria-label="退出登录" title="退出登录" :icon="SwitchButton" @click="logout" />
        </div>
      </header>
      <main :aria-label="String(route.meta.title ?? '首页')" :class="[auth.user ? 'main-content' : 'login-main', { 'main-content-wide': auth.user && route.meta.questionBrowser }]">
        <router-view v-slot="{ Component }"><Transition name="page" mode="out-in"><component :is="Component" /></Transition></router-view>
      </main>
    </div>
  </div>
</template>
