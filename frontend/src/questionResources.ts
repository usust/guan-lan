import { request } from './api'

export interface ResourceProblem {
  id: string
  name: string
  description: string
  difficulty: string
  knowledge_points: string[]
  attachments: string[]
  containers: string[]
  answer: string
}

export interface ResourceConfig {
  author: string
  tags: string[]
  background_description: string
  scenario_description: string
  attachments: string[]
  containers: string[]
  problems: ResourceProblem[]
  writeup: { file: string; test_files: string[]; note: string }
  version_description: string
}

export const emptyResourceProblem = (): ResourceProblem => ({
  id: '', name: '', description: '', difficulty: '', knowledge_points: [],
  attachments: [], containers: [], answer: '',
})

export function resourceConfig(config?: ResourceConfig): ResourceConfig {
  return {
    author: config?.author ?? '', tags: config?.tags ?? [],
    background_description: config?.background_description ?? '', scenario_description: config?.scenario_description ?? '',
    attachments: config?.attachments ?? [], containers: config?.containers ?? [],
    problems: (config?.problems ?? []).map(problem => ({
      ...problem,
      knowledge_points: problem.knowledge_points ?? [], attachments: problem.attachments ?? [],
      containers: problem.containers ?? [],
    })),
    writeup: { file: config?.writeup.file ?? '', test_files: config?.writeup.test_files ?? [], note: config?.writeup.note ?? '' },
    version_description: config?.version_description ?? '',
  }
}

export interface QuestionArchiveReport {
  manifest: string
  files: { field: string; path: string; exists: boolean }[]
}

interface ManifestPreview {
  archive?: QuestionArchiveReport
  content: ResourceContent
  warnings: string[]
  version?: number
}

export interface ResourceContent {
  title: string
  version_label: string
  description: string
  locations: string[]
  category: string
  difficulty: string
  config?: ResourceConfig
}

export interface ResourceInput extends ResourceContent {
  config: ResourceConfig
  version: number
  change_note: string
  update_version?: boolean
}

export interface QuestionResource extends ResourceContent {
  readonly knowledge_points: string[]
  id: string
  number: string
  version: number
  deleted: boolean
  created_at: number
  updated_at: number
}

export interface ResourceVersion {
  version_label: string
  version: number
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'RESTORE'
  change_note: string
  deleted: boolean
  actor: string
  created_at: number
}

export const activityKinds = { COMPETITION: '竞赛', PRACTICE: '练习', OTHER: '其他' }
type ActivityKind = keyof typeof activityKinds

export interface ArchivedActivity {
  id: string
  set_id: string
  title: string
  kind: ActivityKind
  starts_at: number
  ends_at: number
  organizer: string
  notes: string
  created_at: number
}

interface ArchiveQuestionInput {
  title: string
  points: number | null
}

export interface ArchiveInput extends Omit<ArchivedActivity, 'id' | 'created_at'> {
  questions: ArchiveQuestionInput[]
}

export interface ArchivedQuestion extends ArchiveQuestionInput {
  position: number
  instance_id: string
  resource_id: string
  resource_number: string
  resource_version: number
  resource_version_label: string
}

export interface ActivityResourceUsage {
  archive_id: string
  archive_title: string
  kind: ActivityKind
  starts_at: number
  position: number
  question_title: string
  resource_version: number
  resource_version_label: string
}

export interface ResourceDetails {
  item: QuestionResource
  versions: ResourceVersion[]
  usage: ActivityResourceUsage[]
}

export interface ArchiveDetails {
  item: ArchivedActivity
  questions: ArchivedQuestion[]
}

const resources = '/admin/question-resources'
const archives = '/admin/activity-archives'

export interface ManifestDifficulty {
  number: number
  name: string
}

export const catalogApi = {
  instantiate: (item: QuestionResource, file: File, key: string, onUploadProgress: (loaded: number, total: number) => void) =>
    request<{ id: string; warnings: string[] }>(`${resources}/${encodeURIComponent(item.id)}/instances?version=${item.version}`, {
      method: 'POST', body: file, headers: { 'Content-Type': 'application/zip', 'Idempotency-Key': key }, onUploadProgress,
    }),
  manifestDifficulties: () => request<{ items: ManifestDifficulty[] }>(`${resources}/manifest-difficulties`),
  previewManifest: (file: File, id = '', signal?: AbortSignal) => request<ManifestPreview>(
    `${resources}${id ? `/${encodeURIComponent(id)}` : ''}/manifest-preview`,
    { method: 'POST', body: file, signal, headers: { 'Content-Type': /\.zip$/i.test(file.name) ? 'application/zip' : 'application/yaml' } },
  ),
  exportManifest: (id: string, includePrivate: boolean) => request<{ yaml: string }>(
    `${resources}/${encodeURIComponent(id)}/manifest${includePrivate ? '?private=true' : ''}`,
  ),
  resources: () => request<{ items: QuestionResource[] }>(resources),
  resource: (id: string) => request<ResourceDetails>(`${resources}/${encodeURIComponent(id)}`),
  saveResource: (id: string, input: ResourceInput) => request<QuestionResource>(id ? `${resources}/${encodeURIComponent(id)}` : resources, {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(input),
  }),
  setResourceDeleted: (item: QuestionResource, deleted: boolean) => request<unknown>(
    `${resources}/${encodeURIComponent(item.id)}${deleted ? '' : '/restore'}`,
    { method: deleted ? 'DELETE' : 'POST', body: JSON.stringify({ version: item.version }) },
  ),
  archives: () => request<{ items: ArchivedActivity[] }>(archives),
  archive: (id: string) => request<ArchiveDetails>(`${archives}/${encodeURIComponent(id)}`),
  createArchive: (input: ArchiveInput) => request<{ id: string }>(archives, { method: 'POST', body: JSON.stringify(input) }),
  linkQuestion: (id: string, position: number, resource_id: string, resource_version: number) => request<unknown>(
    `${archives}/${encodeURIComponent(id)}/questions/${position}/resource`,
    { method: 'PUT', body: JSON.stringify({ resource_id, resource_version }) },
  ),
}

export function formatCatalogDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-CN', { hour12: false })
}

export function formatResourceRevision(revision: number, label: string): string {
  return label ? `${label} · 修订 ${revision}` : `修订 ${revision}`
}
