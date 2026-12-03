import { expect, it } from 'vitest'
import { difficultyLabel, difficultyLevels, difficultyOptionsFor, setDifficulties } from '../src/stores/difficulties'

it('reads labels and level order from the configuration and clears removed names', () => {
 expect(difficultyLevels.value).toEqual([])
 setDifficulties({ settings: { EASY: '入门', MEDIUM: '进阶' }, order: ['EASY', 'MEDIUM'], legacy: { OLD: '历史名称' } })
 expect(difficultyLabel('MEDIUM')).toBe('2 级 · 进阶')
 expect(difficultyLabel('OLD')).toBe('历史名称')
 expect(difficultyOptionsFor()).toEqual(['EASY', 'MEDIUM'])
 setDifficulties({ settings: {}, order: [] })
 expect(difficultyOptionsFor()).toEqual([])
 expect(difficultyLabel('EASY')).toBe('EASY')
 expect(difficultyLabel('OLD')).toBe('OLD')
})
