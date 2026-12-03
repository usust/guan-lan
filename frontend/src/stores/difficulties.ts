import { ref } from 'vue'
import { request } from '../api'

export type DifficultySettings = Record<string, string>
export interface DifficultyScale {
 settings: DifficultySettings
 order: string[]
 legacy?: DifficultySettings
}

export const difficultyLevels = ref<string[]>([])
export const difficulties = ref<DifficultySettings>({})
const legacyNames = ref<DifficultySettings>({})
let revision = 0

export function setDifficulties(data: DifficultyScale) {
 revision++
 difficultyLevels.value = data.order
 difficulties.value = data.settings
 legacyNames.value = data.legacy ?? {}
}

export function difficultyOptionsFor(current?: string) {
 return current && !difficultyLevels.value.includes(current) ? [...difficultyLevels.value, current] : difficultyLevels.value
}

export function difficultyName(code?: string) {
 return code ? difficulties.value[code] ?? legacyNames.value[code] ?? code : '—'
}

export function difficultyLabel(code?: string) {
 if (!code) return '—'
 const rank = difficultyLevels.value.indexOf(code) + 1
 const name = difficultyName(code)
 return rank ? `${rank} 级 · ${name}` : name
}

export async function loadDifficulties() {
 const requested = ++revision
 try {
  const data = await request<DifficultyScale | DifficultySettings>('/difficulties?ordered=1')
  if (requested !== revision) return
  if (typeof data.settings === 'object' && Array.isArray(data.order)) setDifficulties(data as DifficultyScale)
  else setDifficulties({ settings: {}, order: [], legacy: data as DifficultySettings })
 } catch (error) {
  if (requested !== revision) return
  setDifficulties({ settings: {}, order: [] })
  throw error
 }
}
