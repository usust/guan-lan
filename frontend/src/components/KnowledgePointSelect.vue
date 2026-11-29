<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { knowledgeOptions, type KnowledgePoint } from '../knowledgePoints'
const props = defineProps<{ modelValue?: string[]; points: KnowledgePoint[] }>()
const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>()
const choosing = ref(false)
const directory = computed(() => knowledgeOptions(props.points, props.modelValue ?? []))
function toggle(point: string, checked: boolean) {
 const selected = props.modelValue ?? []
 if (checked && selected.length >= 20) { ElMessage.warning('每道题最多选择 20 个知识点'); return }
 emit('update:modelValue', checked ? [...new Set([...selected, point])] : selected.filter(p => p !== point))
}
</script>
<template>
 <div class="knowledge-select">
  <div class="knowledge-selected">
   <el-tag v-for="name in modelValue ?? []" :key="name" closable @close="toggle(name, false)">{{ name }}</el-tag>
   <span v-if="!modelValue?.length" class="knowledge-empty">未选择知识点</span>
   <el-button text type="primary" :aria-expanded="choosing" @click="choosing = !choosing">{{ choosing ? '完成选择' : '选择知识点' }}</el-button>
  </div>
  <div v-if="choosing" class="knowledge-picker">
  <div class="knowledge-choice-tree">
   <el-tree :data="directory" node-key="name" :props="{ label: 'name' }" :indent="20" default-expand-all :expand-on-click-node="true" empty-text="暂无可选知识点">
    <template #default="{ data }">
     <div class="knowledge-choice-node">
       <el-checkbox :model-value="(modelValue ?? []).includes(data.name)" :aria-label="`选择知识点${data.name}`" @click.stop @keydown.stop @change="(value: unknown) => toggle(data.name, !!value)">{{ data.name }}</el-checkbox>
     </div>
    </template>
   </el-tree>
  </div>
  </div>
 </div>

</template>
<style scoped>
.knowledge-select { width: 100%; }
.knowledge-selected { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-height: 32px; }
.knowledge-selected :deep(.el-tag) { max-width: 100%; height: auto; white-space: normal; overflow-wrap: anywhere; }
.knowledge-empty { color: var(--el-text-color-secondary); font-size: 14px; }
.knowledge-picker { margin-top: 8px; padding: 12px; border: 1px solid var(--el-border-color-light); border-radius: 6px; }
.knowledge-choice-tree { max-height: 420px; overflow: auto; }
.knowledge-choice-tree :deep(.el-tree) { --el-tree-node-hover-bg-color: transparent; }
.knowledge-choice-tree :deep(.el-tree-node__content) { min-height: 40px; height: auto; background: transparent; }
.knowledge-choice-tree :deep(.el-tree-node:focus > .el-tree-node__content) { background: transparent; }
.knowledge-choice-node { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
.knowledge-choice-node :deep(.el-checkbox__label) { white-space: normal; overflow-wrap: anywhere; }
</style>
