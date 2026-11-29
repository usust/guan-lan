<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Connection, Download, Files, Grid, MoreFilled, Plus, PriceTag, RefreshLeft, Upload } from '@element-plus/icons-vue'
import type { QuestionResource } from '../questionResources'
import type { QuestionTypeEntry, QuestionTypeNode } from '../questionTypes'
import { knowledgeOptions } from '../knowledgePoints'
import { browseResources, emptySelection, indexResources, resourceDimensions, type ResourceDimension } from '../resourceFacets'
import { difficultyName } from '../stores/difficulties'

const props = defineProps<{
  items: QuestionResource[]
  types: QuestionTypeEntry[]
  points: QuestionTypeEntry[]
  loading: boolean
  error: boolean
  busy: boolean
  basePath: string
  exporting: boolean
  templateUrl: string
}>()
defineEmits<{ create: []; pickYaml: []; pickZip: []; exportYaml: [item: QuestionResource]; instantiate: [item: QuestionResource] }>()

const facets = {
  category: { label: '题型', missing: '未分类' },
  knowledge: { label: '知识点', missing: '未设知识点' },
}
const selected = ref(emptySelection())
const index = computed(() => indexResources(props.items.filter(item => !item.deleted), props.types, props.points))
const view = computed(() => browseResources(index.value, selected.value))
const hasChoices = computed(() => resourceDimensions.some(key => selected.value[key].length))
const sideDimensions = ['category', 'knowledge'] as const
const panelOpen = ref({ category: true, knowledge: true })
const tagOptions = computed(() => [...index.value.options.tags]
  .filter(value => value.trim())
  .sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true }))
)

function sideOptions(key: typeof sideDimensions[number], entries: QuestionTypeEntry[]) {
  const values = index.value.options[key]
  const rows: { name: string; depth: number; path: string; branch: boolean }[] = []
  function visit(nodes: QuestionTypeNode[], parents: string[]) {
    for (const node of nodes) {
      const path = [...parents, node.name]
      rows.push({ name: node.name, depth: parents.length, path: path.join(' › '), branch: Boolean(node.children.length) })
      visit(node.children, path)
    }
  }
  visit(knowledgeOptions(entries, [...values].filter(Boolean)), [])
  if (key === 'category' && values.has('')) rows.push({ name: '', depth: 0, path: '', branch: false })
  return rows
}
const sides = computed(() => ({
  category: sideOptions('category', props.types),
  knowledge: sideOptions('knowledge', props.points),
}))
watch(index, current => {
  for (const key of resourceDimensions) selected.value[key] = selected.value[key].filter(value => current.options[key].has(value))
})
function downloadTemplate() {
  const link = document.createElement('a')
  link.href = props.templateUrl
  link.download = 'info.yaml'
  link.click()
}

function toggle(key: ResourceDimension, value: string) {
  const choices = selected.value[key]
  selected.value[key] = choices.includes(value) ? choices.filter(choice => choice !== value) : [...choices, value]
}

</script>

<template>
  <div class="directory">
    <div class="directory-layout">
      <div class="facet tags tag-strip">
        <div class="panel-switches" role="group" aria-label="筛选面板">
          <button v-for="key in sideDimensions" :key="key" type="button" :class="['panel-switch', key]"
            :aria-controls="`directory-${key}`" :aria-expanded="panelOpen[key]"
            :aria-label="`${panelOpen[key] ? '收起' : '展开'}${facets[key].label}面板`"
            :title="`${panelOpen[key] ? '收起' : '展开'}${facets[key].label}面板`"
            @click="panelOpen[key] = !panelOpen[key]">
            <span class="panel-symbol" aria-hidden="true"></span>{{ facets[key].label }}
          </button>
        </div>
        <div class="choices" role="group" aria-label="标签">
          <button type="button" class="chip" :aria-pressed="!selected.tags.length" @click="selected.tags = []">全部</button>
          <button v-for="value in tagOptions" :key="value" type="button" class="chip"
            :aria-pressed="selected.tags.includes(value)" @click="toggle('tags', value)">
            {{ value }}<span class="count">{{ view.counts.tags.get(value) ?? 0 }}</span>
          </button>
        </div>
        <div class="catalog-bar" role="group" aria-label="目录操作">
          <button v-if="hasChoices" type="button" class="reset" @click="selected = emptySelection()"><el-icon><RefreshLeft /></el-icon>清除选择</button>
          <button type="button" class="tool primary" :disabled="busy" @click="$emit('create')"><el-icon><Plus /></el-icon>添加赛题</button>
          <el-dropdown trigger="click" placement="bottom-end">
            <button type="button" class="tool more" aria-label="更多赛题操作" title="更多赛题操作"><el-icon><MoreFilled /></el-icon></button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item :icon="Download" @click="downloadTemplate">下载模板</el-dropdown-item>
                <el-dropdown-item :icon="Upload" :disabled="busy" @click="$emit('pickYaml')">导入 YAML</el-dropdown-item>
                <el-dropdown-item :icon="Files" :disabled="busy" @click="$emit('pickZip')">从 ZIP 导入</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </div>

      <Transition v-for="key in sideDimensions" :key="key" name="facet-panel">
        <aside v-show="panelOpen[key]" :id="`directory-${key}`" :class="['facet', 'rail', key]" :aria-label="facets[key].label">
          <div class="rail-choices">
            <button type="button" class="chip rail-option" :aria-pressed="!selected[key].length" @click="selected[key] = []">全部{{ facets[key].label }}</button>
            <button v-for="row in sides[key]" :key="row.name" type="button" class="chip rail-option"
              :class="{ nested: row.depth, branch: row.branch }" :style="{ '--depth': Math.min(row.depth, 3) }"
              :title="row.path || facets[key].missing" :aria-pressed="selected[key].includes(row.name)" @click="toggle(key, row.name)">
              <span>{{ row.name || facets[key].missing }}</span><span class="count">{{ view.counts[key].get(row.name) ?? 0 }}</span>
            </button>
          </div>
        </aside>
      </Transition>

      <section class="results" aria-label="赛题列表" :aria-busy="loading">
        <div v-if="view.results.length" class="resource-list">
          <div v-for="item in view.results" :key="item.id" class="resource">
            <router-link :to="`${basePath}/${encodeURIComponent(item.id)}`" class="resource-link" aria-haspopup="dialog"
              :aria-label="`查看赛题：${item.title}`">
              <span class="resource-body">
                <span class="resource-heading">
                  <strong>{{ item.title }}</strong>
                  <span v-if="item.version_label" class="version">版本 {{ item.version_label }}</span>
                  <span v-if="item.difficulty" class="difficulty" :data-level="item.difficulty">
                    <span class="sr-only">难度：</span>{{ difficultyName(item.difficulty) }}
                  </span>
                </span>
                <span class="metadata">
                  <span class="property category"><el-icon><Grid /></el-icon><span class="sr-only">题型：</span>{{ item.category || facets.category.missing }}</span>
                  <span v-if="item.knowledge_points?.length" class="property knowledge"><el-icon><Connection /></el-icon><span class="sr-only">知识点：</span>{{ item.knowledge_points.join('、') }}</span>
                  <span v-if="item.config?.tags?.some(tag => tag.trim())" class="property tags"><el-icon><PriceTag /></el-icon><span class="sr-only">标签：</span>{{ item.config?.tags?.filter(tag => tag.trim()).join('、') }}</span>
                </span>
              </span>
            </router-link>
            <button type="button" class="tool" :aria-label="`创建实例：${item.title}`" :disabled="busy" @click="$emit('instantiate', item)">创建实例</button>
            <button type="button" class="tool export-yaml" title="导出 YAML" :disabled="exporting" :aria-label="`导出 YAML：${item.title}`" @click="$emit('exportYaml', item)">
              <el-icon aria-hidden="true"><Download /></el-icon>
            </button>
          </div>
        </div>
        <div v-else class="empty" role="status">
          <el-icon><Files /></el-icon>
          <strong>{{ loading ? '正在加载赛题…' : error ? '赛题加载失败' : hasChoices ? '没有匹配的赛题' : '暂无赛题资源' }}</strong>
          <template v-if="!loading && !error">
            <button v-if="hasChoices" type="button" class="reset" @click="selected = emptySelection()">查看全部赛题</button>
            <button v-else type="button" class="reset" @click="$emit('create')">添加第一道赛题</button>
          </template>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.directory { container-type: inline-size; color: var(--ink); }
.facet-panel-enter-active, .facet-panel-leave-active { transition: opacity var(--motion-fast), transform var(--motion-fast); }
.facet-panel-enter-from, .facet-panel-leave-to { opacity: 0; transform: translateY(-4px); }
.directory button, .tool { font-family: inherit; cursor: pointer; }
.directory :is(button, a):focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.catalog-bar, .tool, .reset, .chip, .resource-heading, .metadata, .difficulty {
  display: flex; align-items: center;
}
.catalog-bar { justify-content: flex-end; flex-wrap: wrap; gap: 5px; margin-inline-start: auto; max-width: 100%; }
.directory-layout {
  display: grid; align-items: start;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-rows: auto 1fr;
  grid-template-areas: "category tags knowledge" "category results knowledge";
  row-gap: 10px;
}
.tool {
  justify-content: center; gap: 6px; min-height: 30px; padding: 4px 10px; border: 1px solid #ffffffdb;
  border-radius: 999px; background: #ffffffaa; color: var(--el-text-color-regular);
  box-shadow: 0 1px 3px #27473225; font-size: 13px; font-weight: 600;
}
.tool.more { width: 30px; padding: 0; }
.tool.more .el-icon { transform: rotate(90deg); }
.tool:hover { background: #fff; }
.tool.primary { border-color: var(--accent); background: var(--accent); color: white; box-shadow: inset 0 1px 1px #ffffff4d, 0 2px 5px #27473226; }
.tool.primary:hover { background: var(--el-color-primary-dark-2); }
.tool:disabled { opacity: .6; cursor: wait; }
.category { --facet-ink: var(--accent); --facet-wash: var(--selection); }
.knowledge { --facet-ink: #426185; --facet-wash: #e5eef7; }
.tags { --facet-ink: var(--accent); --facet-wash: var(--selection); }
.rail.category { grid-area: category; margin-inline-end: 12px; }
.rail.knowledge { grid-area: knowledge; margin-inline-start: 12px; }
.facet {
  min-width: 0; border-radius: 16px; border: 1px solid var(--line);
  background: var(--glass);
  box-shadow: var(--glass-shadow);
  -webkit-backdrop-filter: var(--blur); backdrop-filter: var(--blur);
}
.rail { width: clamp(152px, 17cqi, 220px); padding: 7px; }
.rail-choices { display: grid; gap: 2px; max-height: max(250px, 68vh); overflow-y: auto; scrollbar-width: thin; padding: 3px; }
.rail .rail-option {
  width: 100%; justify-content: space-between; border-color: transparent; border-radius: 8px;
  background: transparent; padding: 7px 8px; text-align: start;
}
.rail .rail-option:hover { background: var(--facet-wash); }
.rail .rail-option[aria-pressed="true"] { background: var(--facet-wash); color: var(--facet-ink); border-color: color-mix(in srgb, var(--facet-ink) 22%, transparent); font-weight: 600; }
.rail .rail-option.nested { padding-inline-start: calc(8px + var(--depth) * 12px); }
.rail-option.branch { font-weight: 600; }
.rail-option .count { border: 0; padding: 1px 5px; color: var(--facet-ink); background: #ffffff9c; border-radius: 5px; }
.rail-option:focus-visible { outline-offset: -2px !important; }
.tag-strip { grid-area: tags; display: flex; flex-wrap: wrap; align-items: center; gap: 7px 10px; padding: 7px 9px; }
.panel-switches {
  display: flex; gap: 2px; padding: 2px; border-radius: 11px;
  background: #405c5610; box-shadow: inset 0 1px 3px #253e3817;
}
.panel-switch {
  display: inline-flex; align-items: center; justify-content: center; gap: 5px;
  padding: 5px 8px; min-height: 30px; border: 1px solid transparent;
  border-radius: 9px; background: transparent; color: var(--muted); font-size: 12px;
}
.panel-switch[aria-expanded="true"] {
  color: var(--facet-ink); background: #ffffffbd; border-color: #ffffffd0; box-shadow: 0 1px 3px #324d4326;
}
.panel-switch:hover { background: var(--facet-wash); }
.panel-symbol { display: flex; width: 15px; height: 12px; border: 1.5px solid currentColor; border-radius: 3px; overflow: hidden; }
.panel-symbol::before { content: ''; width: 4px; border-inline-end: 1px solid currentColor; }
.knowledge .panel-symbol { transform: scaleX(-1); }
.panel-switch[aria-expanded="true"] .panel-symbol::before { background: currentColor; }
.choices { display: flex; flex-wrap: wrap; gap: 7px; min-width: 0; }
.chip {
  max-width: 100%; min-height: 29px; gap: 7px; padding: 3px 10px; border: 1px solid var(--line);
  color: var(--el-text-color-regular); background: #ffffffba; border-radius: 999px; font-size: 13px; line-height: 1.45; overflow-wrap: anywhere;
}
.chip:hover { background: var(--facet-wash); border-color: var(--facet-ink); }
.chip[aria-pressed="true"] { color: white; background: var(--facet-ink); border-color: var(--facet-ink); box-shadow: inset 0 1px 1px #ffffff42; }
.count { padding-inline-start: 6px; border-inline-start: 1px solid #cfdad3; font-size: 11px; font-variant-numeric: tabular-nums; }
.results { grid-area: results; min-width: 0; container-type: inline-size; container-name: resources; }
.reset { gap: 5px; padding: 5px; border: 0; background: transparent; color: var(--accent); font-size: 13px; }
.reset:hover { text-decoration: underline; }
.resource-list { display: grid; gap: 10px; }
.resource {
  width: 100%; display: grid; grid-template-columns: minmax(0,1fr) auto auto; gap: 10px; align-items: center;
  padding-inline-end: 12px; border: 1px solid var(--line); border-radius: 12px; text-align: start; color: inherit;
  background: var(--surface);
  box-shadow: var(--panel-shadow); transition: border-color var(--motion-fast), box-shadow var(--motion-fast);
}
.resource-link { min-width: 0; display: block; border-radius: inherit; padding: 11px 0 11px 13px; color: inherit; }
.export-yaml { width: 34px; height: 34px; padding: 0; font-size: 16px; }
.resource:hover { border-color: var(--el-color-primary-light-5); box-shadow: var(--glass-shadow); }
.resource-body { display: grid; min-width: 0; gap: 3px; overflow-wrap: anywhere; }
.resource-heading { flex-wrap: wrap; gap: 2px 8px; }
.resource-heading strong { font-size: 16px; font-weight: 650; line-height: 1.45; }
.version { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
.metadata { flex-wrap: wrap; gap: 2px 12px; }
.property { max-width: 100%; color: var(--muted); font-size: 12px; line-height: 1.6; }
.property .el-icon { margin-inline-end: 5px; color: var(--facet-ink); vertical-align: -2px; }
.difficulty {
  --tint: #e8edf2;
  max-width: 100%; padding: 1px 8px; border-radius: 999px;
  color: #4e5e70; background: linear-gradient(#ffffff70, transparent), var(--tint);
  border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
  box-shadow: inset 0 1px 0 #ffffffab; font-size: 12px; font-weight: 600; line-height: 1.5;
}
.difficulty[data-level="EASY"] { --tint: #dcefe7; color: #286449; }
.difficulty[data-level="MEDIUM"] { --tint: #faeacc; color: #7d5317; }
.difficulty[data-level="HARD"] { --tint: #f6e1df; color: #903e42; }
.empty { display: grid; justify-items: center; gap: 9px; padding: 34px 16px; border: 1px solid var(--line); border-radius: 16px; color: var(--muted); background: var(--surface); }
.empty > .el-icon { font-size: 26px; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@container (max-width: 735px) {
  .directory-layout { display: flex; flex-wrap: wrap; gap: 10px; }
  .tag-strip, .results { flex: 0 0 100%; }
  .rail.category, .rail.knowledge { flex: 1 1 0; margin: 0; }
  .rail-choices { max-height: 155px; }
}
@container resources (max-width: 540px) {
  .resource { gap: 6px; padding-inline-end: 8px; }
}
@media (prefers-reduced-transparency: reduce) {
  .directory { background: none; }
  .facet, .resource, .panel-switch[aria-expanded="true"], .tool:not(.primary) { background: var(--surface); backdrop-filter: none; }
}
</style>
