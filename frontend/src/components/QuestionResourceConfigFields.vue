<script setup lang="ts">
import { ref } from 'vue'
import { Collection, Document, Files, FolderOpened } from '@element-plus/icons-vue'
import ResourceListInput from './ResourceListInput.vue'
import KnowledgePointSelect from './KnowledgePointSelect.vue'
import type { KnowledgePoint } from '../knowledgePoints'
import { difficultyOptionsFor, difficultyLabel, difficultyLevels } from '../stores/difficulties'
import { emptyResourceProblem, type ResourceConfig } from '../questionResources'

const props = defineProps<{ section: 'content' | 'files'; config: ResourceConfig; points: KnowledgePoint[]; readonly?: boolean }>()
const expandedProblem = ref('')
const problemPaths = [
  { key: 'attachments', label: '子题附件' }, { key: 'containers', label: '子题容器文件' },
] as const
const commonPaths = [
  { key: 'attachments', label: '公共附件' }, { key: 'containers', label: '公共容器文件' },
] as const

function addProblem() {
  props.config.problems.push(emptyResourceProblem())
  expandedProblem.value = String(props.config.problems.length - 1)
}

function removeProblem(index: number) {
  props.config.problems.splice(index, 1)
  expandedProblem.value = ''
}
</script>

<template>
  <template v-if="section === 'content'">
    <section class="editor-card">
      <h3><el-icon><Document /></el-icon>场景信息</h3>
      <el-form-item label="背景描述">
        <el-input v-model="config.background_description" type="textarea" :rows="3" />
      </el-form-item>
      <el-form-item label="场景描述">
        <el-input v-model="config.scenario_description" type="textarea" :rows="3" />
      </el-form-item>
    </section>

    <section class="editor-card">
      <div class="problem-header">
        <h3><el-icon><Collection /></el-icon>子题 <span class="problem-count">{{ config.problems.length }}</span></h3>
        <el-button v-if="!readonly" text type="primary" :disabled="config.problems.length >= 100" @click="addProblem">添加子题</el-button>
      </div>
      <el-collapse v-if="config.problems.length" v-model="expandedProblem" accordion class="problem-list">
        <el-collapse-item v-for="(problem, index) in config.problems" :key="index" :name="String(index)">
          <template #title>
            <span class="problem-number">{{ index + 1 }}</span>
            <span class="problem-title">{{ problem.name || problem.id || '未命名子题' }}</span>
            <el-tag v-if="!problem.answer.trim()" size="small" type="warning">答案待补充</el-tag>
          </template>
          <div class="editor-grid">
            <el-form-item label="子题编号" required><el-input v-model="problem.id" maxlength="120" placeholder="例如 001" /></el-form-item>
            <el-form-item label="名称" required><el-input v-model="problem.name" maxlength="200" /></el-form-item>
          </div>
          <el-form-item label="描述"><el-input v-model="problem.description" type="textarea" :rows="3" /></el-form-item>
          <el-form-item label="难度">
            <el-select v-model="problem.difficulty" clearable value-on-clear="">
              <el-option v-for="level in difficultyOptionsFor(problem.difficulty)" :disabled="!difficultyLevels.includes(level)" :key="level" :value="level" :label="difficultyLabel(level)" />
            </el-select>
          </el-form-item>
          <el-form-item label="知识点"><span v-if="readonly">{{ problem.knowledge_points.join('、') || '未选择知识点' }}</span><KnowledgePointSelect v-else v-model="problem.knowledge_points" :points="points" /></el-form-item>
          <el-form-item v-for="field in problemPaths" :key="field.key" :label="field.label">
            <ResourceListInput v-model="problem[field.key]" :max="50" />
          </el-form-item>
          <el-form-item label="Flag（答案）">
            <el-input v-model="problem.answer" type="text" autocomplete="off" autocapitalize="off" :spellcheck="false" />
          </el-form-item>
          <el-button v-if="!readonly" text type="danger" @click="removeProblem(index)">移除子题</el-button>
        </el-collapse-item>
      </el-collapse>
    </section>

  </template>
  <template v-else>
    <section class="editor-card">
      <h3><el-icon><FolderOpened /></el-icon>公共资源</h3>
      <el-form-item v-for="field in commonPaths" :key="field.key" :label="field.label">
        <ResourceListInput v-model="config[field.key]" :max="50" />
      </el-form-item>
    </section>

    <section class="editor-card">
      <h3><el-icon><Files /></el-icon>题解与验证</h3>
      <el-form-item label="题解文件">
        <el-input v-model="config.writeup.file" placeholder="例如 wp.docx" maxlength="1024" />
      </el-form-item>
      <el-form-item label="测试文件">
        <ResourceListInput v-model="config.writeup.test_files" :max="50" />
      </el-form-item>
      <el-form-item label="验证说明">
        <el-input v-model="config.writeup.note" type="textarea" :rows="2" />
      </el-form-item>
    </section>
  </template>
</template>

<style scoped>
.problem-header { display: flex; align-items: center; justify-content: space-between; }
.editor-card .problem-header h3 { margin: 0; }
.problem-list { margin-top: 10px; --el-collapse-header-bg-color: transparent; --el-collapse-content-bg-color: transparent; }
.problem-list :deep(.el-collapse-item__header) { gap: 8px; text-align: left; }
.problem-list :deep(.el-collapse-item__content) { padding: 8px 2px 14px; }
.problem-list .editor-grid { margin-bottom: 14px; }
.problem-number { min-width: 24px; padding: 3px 5px; border-radius: 7px; background: var(--selection); color: var(--accent); line-height: 18px; text-align: center; }
.problem-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.problem-count { font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; }
</style>
