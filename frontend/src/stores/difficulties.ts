import { reactive, ref } from 'vue'
import { request } from '../api'

export type DifficultySettings = Record<string, string>
export interface DifficultyScale {
 settings: DifficultySettings
 order: string[]
 legacy?: DifficultySettings
}

export const difficultyBands = [
 { code: 'EASY', name: '简单', anchor: 2 },
 { code: 'MEDIUM', name: '中等', anchor: 5 },
 { code: 'HARD', name: '困难', anchor: 8 },
] as const
const defaults: DifficultySettings = {}
for (const { code, name } of difficultyBands) {
 defaults[`${code}-1`] = `${name}偏低`
 defaults[code] = name
 defaults[`${code}+1`] = `${name}偏高`
}
export const difficultyLevels = ref(Object.keys(defaults))
export const difficulties = reactive<DifficultySettings>({ ...defaults })
const legacyNames = ref<DifficultySettings>({})
export const fixedScaleAvailable = ref(false)

export function setDifficulties(data: DifficultyScale | DifficultySettings) {
 const ordered = typeof data.settings === 'object' && Array.isArray(data.order) ? data as DifficultyScale : undefined
 const names = ordered?.settings ?? (data as DifficultySettings)
 fixedScaleAvailable.value = !!ordered && ordered.order.length === 9 && difficultyLevels.value.every((code, i) => ordered.order[i] === code)
 Object.assign(difficulties, fixedScaleAvailable.value ? names : defaults)
 legacyNames.value = ordered?.legacy ?? names
}

export function difficultyOptionsFor(current?: string) {
 return current && !difficultyLevels.value.includes(current) ? [...difficultyLevels.value, current] : difficultyLevels.value
}

export function difficultyName(code?: string) {
 return code ? difficulties[code] ?? legacyNames.value[code] ?? code : '—'
}

export function difficultyLabel(code?: string) {
 if (!code) return '—'
 const rank = difficultyLevels.value.indexOf(code) + 1
 const name = difficultyName(code)
 return rank ? `${rank} 级 · ${name}` : name
}

export async function loadDifficulties() {
 setDifficulties(await request<DifficultySettings | DifficultyScale>('/difficulties?ordered=1'))
}
