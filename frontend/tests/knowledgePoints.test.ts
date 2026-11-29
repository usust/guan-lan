import { expect, it } from 'vitest'
import { knowledgeOptions, type KnowledgePoint } from '../src/knowledgePoints'

const points: KnowledgePoint[] = [
 { name: '身份认证', question_count: 1, usage_count: 1 },
 { name: 'JWT', parent_name: '身份认证', question_count: 1, usage_count: 1 },
 { name: '栈溢出', question_count: 0, usage_count: 0 },
]

it('offers the full knowledge hierarchy and retains selected legacy labels', () => {
 const options = knowledgeOptions(points, ['JWT', '旧标签', '旧标签'])
 expect(options.map(point => point.name)).toEqual(['身份认证', '栈溢出', '旧标签'])
 expect(options[0]?.children.map(point => point.name)).toEqual(['JWT'])
 expect(points).toHaveLength(3)
})
