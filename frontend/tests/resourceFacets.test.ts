import { describe, expect, it } from 'vitest'
import { browseResources, emptySelection, indexResources } from '../src/resourceFacets'
import { resourceConfig, type QuestionResource } from '../src/questionResources'

function item(id: string, category: string, points: string[], tags?: string[]): QuestionResource {
  return {
    id, title: id, number: id, version: 1, version_label: '', description: '', locations: [],
    category, knowledge_points: points, difficulty: '', deleted: false, created_at: 0, updated_at: 0,
    config: tags ? { ...resourceConfig(), tags } : undefined,
  }
}
const entry = (name: string, parent_name = '') => ({ name, parent_name, question_count: 0, usage_count: 0 })
const index = indexResources([
  item('a', '分析', ['编码', '协议'], ['基础', '基础']),
  item('b', '其他', ['基础'], ['进阶']),
  item('c', '', []),
], [entry('数据安全'), entry('分析', '数据安全'), entry('空题型')], [entry('网络'), entry('编码', '网络'), entry('协议', '网络')])

describe('资源目录分布', () => {
  it('上级题型和知识点按资源去重，保留零题属性和历史资源', () => {
    const { counts } = browseResources(index, emptySelection())
    expect(counts.category.get('数据安全')).toBe(1)
    expect(counts.knowledge.get('网络')).toBe(1)
    expect(counts.tags.get('基础')).toBe(1)
    expect(index.options.category.has('空题型')).toBe(true)
    expect(index.options.category.has('其他')).toBe(true)
    expect(browseResources(index, { category: [''], knowledge: [''], tags: [''] }).results.map(row => row.id)).toEqual(['c'])
  })

  it('同维度取并集、跨维度取交集，各选项题量仅受其他维度约束', () => {
    const selected = { category: ['数据安全', '其他'], knowledge: [], tags: ['进阶'] }
    const view = browseResources(index, selected)
    expect(view.results.map(row => row.id)).toEqual(['b'])
    expect(view.counts.tags.get('基础')).toBe(1)
    expect(view.counts.knowledge.get('基础')).toBe(1)
    expect(view.counts.knowledge.has('网络')).toBe(false)
    expect(browseResources(index, { ...selected, knowledge: ['网络'] }).results).toEqual([])
  })
})
