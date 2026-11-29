import { afterEach, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createPinia, setActivePinia } from 'pinia'
import { ElIcon } from 'element-plus'
import SidebarNavigation from '../src/components/SidebarNavigation.vue'
import { router } from '../src/router'
import { useAuthStore } from '../src/stores/auth'

vi.mock('vue-router', async importOriginal => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return { ...actual, createWebHistory: actual.createMemoryHistory }
})

afterEach(() => vi.unstubAllGlobals())

it('redirects old settings links and renders each platform menu as its own current page', async () => {
  vi.stubGlobal('document', { title: '' })
  setActivePinia(createPinia())
  const auth = useAuthStore()
  auth.initialized = true
  auth.user = { id: '1', username: 'admin', display_name: '管理员', role: 'ADMIN', status: 'ACTIVE' }

  for (const url of ['/admin/settings', '/admin/settings/platform', '/admin/platform']) {
    await router.push(url)
    expect(router.currentRoute.value.path).toBe('/admin/platform/basic')
  }
  await router.push('/admin/platform/reset')
  expect(router.currentRoute.value.path).toBe('/admin/platform/data')
  for (const [section, title] of Object.entries({ basic: '平台基本信息', data: '平台数据管理', storage: '配置与存储', runtime: '服务与运行环境' })) {
    const url = `/admin/platform/${section}`
    await router.push(url)
    expect(document.title).toBe(`${title} · 观澜`)
    const nav = createSSRApp(SidebarNavigation, { admin: true, label: '主导航' }).use(router).component('ElIcon', ElIcon)
    const html = await renderToString(nav)
    expect(html).toContain('平台管理')
    expect(html).not.toContain('/admin/platform/reset')
    const activeLinks = html.match(/<a\b[^>]*aria-current="page"[^>]*>/g) ?? []
    expect(activeLinks).toHaveLength(1)
    expect(activeLinks[0]).toContain(`href="${url}"`)
  }
})
