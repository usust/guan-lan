import { expect, it } from 'vitest'
import { difficultyBands, difficulties, difficultyLabel, difficultyLevels, setDifficulties } from '../src/stores/difficulties'

it('keeps each baseline centered between its two offsets', () => {
 setDifficulties({ EASY: '简单', MEDIUM: '中等', HARD: '困难' })
 expect(difficultyLevels.value).toHaveLength(9)
 for (const { code, anchor, name } of difficultyBands) {
  expect(difficultyLabel(code)).toBe(`${anchor} 级 · ${name}`)
  expect(difficultyLabel(`${code}-1`)).toBe(`${anchor - 1} 级 · ${name}偏低`)
  expect(difficultyLabel(`${code}+1`)).toBe(`${anchor + 1} 级 · ${name}偏高`)
 }
 setDifficulties({ settings: { ...difficulties, 'EASY-1': '入门' }, order: difficultyLevels.value, legacy: { OLD: '历史名称' } })
 expect(difficultyLabel('EASY-1')).toBe('1 级 · 入门')
 expect(difficultyLabel('OLD')).toBe('历史名称')
 expect(difficultyLevels.value).not.toContain('OLD')
})
