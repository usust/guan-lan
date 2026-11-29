export const platformPages = [
  { section: 'basic', path: '/admin/platform/basic', title: '平台基本信息' },
  { section: 'data', path: '/admin/platform/data', title: '平台数据管理' },
  { section: 'storage', path: '/admin/platform/storage', title: '配置与存储' },
  { section: 'runtime', path: '/admin/platform/runtime', title: '服务与运行环境' },
] as const

export type PlatformSection = typeof platformPages[number]['section']
