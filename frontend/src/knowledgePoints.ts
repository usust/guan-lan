import { questionTypeTree, type QuestionTypeEntry } from './questionTypes'

export type KnowledgePoint = QuestionTypeEntry

export function knowledgeOptions(points: KnowledgePoint[], selected: string[]) {
 const available = [...points]
 const names = new Set(points.map(point => point.name))
 for (const name of selected) {
  if (names.has(name)) continue
  available.push({ name, question_count: 0, usage_count: 0 })
  names.add(name)
 }
 return questionTypeTree(available)
}
