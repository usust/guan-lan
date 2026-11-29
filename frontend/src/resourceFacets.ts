import type { QuestionResource } from './questionResources'
import type { QuestionTypeEntry } from './questionTypes'

export const resourceDimensions = ['category', 'knowledge', 'tags'] as const
export type ResourceDimension = typeof resourceDimensions[number]
export type ResourceSelection = Record<ResourceDimension, string[]>

export function emptySelection(): ResourceSelection {
  return { category: [], knowledge: [], tags: [] }
}

// A parent covers each matching resource once, even when several children occur in it.
function withAncestors(values: string[], parents: Map<string, string | undefined>) {
  const names = new Set<string>()
  for (let name of values) {
    while (name && !names.has(name)) {
      names.add(name)
      name = parents.get(name) ?? ''
    }
  }
  if (!names.size) names.add('')
  return names
}

export function indexResources(items: QuestionResource[], types: QuestionTypeEntry[], points: QuestionTypeEntry[]) {
  const typeParents = new Map(types.map(type => [type.name, type.parent_name]))
  const pointParents = new Map(points.map(point => [point.name, point.parent_name]))
  const options = {
    category: new Set(types.map(type => type.name)),
    knowledge: new Set(points.map(point => point.name)),
    tags: new Set<string>(),
  }
  const rows = items.map(item => {
    const tags = (item.config?.tags ?? []).filter(Boolean)
    const values = {
      category: withAncestors([item.category], typeParents),
      knowledge: withAncestors(item.knowledge_points ?? [], pointParents),
      tags: new Set(tags.length ? tags : ['']),
    }
    for (const key of resourceDimensions) {
      for (const value of values[key]) options[key].add(value)
    }
    return { item, values }
  })
  return { rows, options }
}

export function browseResources(index: ReturnType<typeof indexResources>, selected: ResourceSelection) {
  const counts = { category: new Map<string, number>(), knowledge: new Map<string, number>(), tags: new Map<string, number>() }
  const results: QuestionResource[] = []
  for (const { item, values } of index.rows) {
    const misses = resourceDimensions.filter(key => selected[key].length && !selected[key].some(value => values[key].has(value)))
    if (!misses.length) results.push(item)
    // Each row of choices reflects the constraints from the other two dimensions.
    for (const key of resourceDimensions) {
      if (misses.length && !(misses.length === 1 && misses[0] === key)) continue
      for (const value of values[key]) counts[key].set(value, (counts[key].get(value) ?? 0) + 1)
    }
  }
  return { counts, results }
}
