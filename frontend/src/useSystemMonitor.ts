import { inject, provide, ref, watch, type InjectionKey } from 'vue'
import { api, errorMessage } from './api'
import type { SystemInfo, User } from './types'

function createMonitor() {
  const info = ref<SystemInfo | null>(null)
  const error = ref('')
  const loading = ref(false)
  const updatedAt = ref<Date | null>(null)
  let generation = 0

  async function refresh() {
    if (loading.value) return
    const session = generation
    loading.value = true
    try {
      const result = await api.system()
      if (session !== generation) return
      info.value = result
      updatedAt.value = new Date()
      error.value = ''
    } catch (cause) {
      if (session === generation) error.value = errorMessage(cause)
    } finally {
      if (session === generation) loading.value = false
    }
  }

  function clear() {
    generation++
    loading.value = false
    info.value = null
    updatedAt.value = null
    error.value = ''
  }

  return { info, error, loading, updatedAt, refresh, clear }
}

const monitorKey: InjectionKey<ReturnType<typeof createMonitor>> = Symbol('system-monitor')
export const monitorInterval = 30_000

export function provideSystemMonitor(adminId: () => User['id'] | undefined) {
  const monitor = createMonitor()
  provide(monitorKey, monitor)
  watch(adminId, (id, _, onCleanup) => {
    if (id === undefined) return
    void monitor.refresh()
    const timer = setInterval(monitor.refresh, monitorInterval)
    onCleanup(() => { clearInterval(timer); monitor.clear() })
  }, { immediate: true })
}

export function useSystemMonitor() {
  const monitor = inject(monitorKey)
  if (!monitor) throw new Error('System monitor provider is missing')
  return monitor
}

export function gibibytes(bytes: number) {
  return `${(bytes / 1024 ** 3).toFixed(1)} GiB`
}
