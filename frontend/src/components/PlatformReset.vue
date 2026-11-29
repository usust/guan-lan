<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { InfoFilled } from '@element-plus/icons-vue'
import { request, errorMessage } from '../api'

const resetting = ref(false)
const resetGroups = [
  { value: 'question', label: '全部赛题实例', detail: '题面、小题、答案、题解、专属附件、原始 ZIP 和容器环境包，以及相关容器、运行网络、绑定和验收记录。同步移除竞赛中的用题引用及对应提交和成绩。' },
  { value: 'competition', label: '全部竞赛实例', detail: '竞赛信息、赛程、用题、分值、提交和排行榜成绩，以及竞赛专属的附件、题解、容器环境包、运行环境和验收记录。历史活动归档保留。' },
  { value: 'staged_packages', label: '未绑定的容器环境包', detail: '清理已上传但尚未绑定题目的暂存包、对应的已完成上传记录和文件。正在编辑的草稿如要使用这些包，需重新上传。' },
  { value: 'results', label: '提交记录与成绩', detail: '清空所有用户的提交记录和解题成绩。' },
  { value: 'users', label: '其他用户（保留当前管理员）', detail: '删除其他用户，同时清空全平台的提交成绩和运行环境。所有用户都需要重新登录。' },
  { value: 'runtime', label: '运行环境与验收记录', detail: '清理运行实例、环境绑定和验收记录。' },
  { value: 'branding', label: '平台名称、标语与图标', detail: '移除自定义平台名称、标语和图标，恢复默认设置。' },
  { value: 'logs', label: '系统日志与操作记录', detail: '清空日志目录，并删除数据库中的操作记录。' },
  { value: 'backups', label: '备份文件', detail: '清空备份目录，删除其中的所有备份。' },
]
const explicitGroups = ref<string[]>([])
const resetDependencies = computed(() => explicitGroups.value.includes('users'))
const preservedResources = '即使勾选全部项目，也会保留题目属性配置、赛题资源目录及其版本历史，以及竞赛与练习集的归档和用题配置。'
const selectedResetGroups = computed(() => resetDependencies.value
  ? [...new Set([...explicitGroups.value, 'results', 'runtime'])] : explicitGroups.value)
function toggleGroup(value: string, checked: boolean) {
  explicitGroups.value = checked ? [...explicitGroups.value, value] : explicitGroups.value.filter(group => group !== value)
}
async function resetSystem() {
  if (!selectedResetGroups.value.length) { ElMessage.warning('请至少选择一组需要删除的数据'); return }
  const groups = [...selectedResetGroups.value]
  const selected = resetGroups.filter(group => groups.includes(group.value))
  const message = h('div', { class: 'reset-summary' }, [
    h('p', '以下数据将永久删除或重置：'),
    h('ul', selected.map(group => h('li', [h('strong', group.label), h('div', group.detail)]))),
    h('p', preservedResources),
    h('p', '请输入“重置系统”确认。'),
  ])
  try {
    await ElMessageBox.prompt(message, '重置系统', {
      type: 'warning', confirmButtonText: '永久删除并重置', cancelButtonText: '取消',
      inputValidator: value => value === '重置系统' || '请输入“重置系统”',
      closeOnClickModal: false, closeOnPressEscape: false,
    })
  } catch { return }
  resetting.value = true
  try {
    const result = await request<{ logged_out: boolean }>('/admin/system/reset', { method: 'POST', body: JSON.stringify({ confirmation: '重置系统', groups }) })
    ElMessage.success(result.logged_out ? '所选数据已清空，请重新登录' : '所选数据已清空')
    if (result.logged_out) window.location.assign('/login')
    else window.location.reload()
  } catch (e) { ElMessage.error(errorMessage(e)) }
  finally { resetting.value = false }
}
</script>

<template>
  <el-card v-loading="resetting" element-loading-text="正在处理，请勿关闭页面" shadow="never" class="section-gap">
    <h2>系统重置</h2>
    <div role="group" aria-label="选择要重置的数据" class="reset-options section-gap">
      <div v-for="group in resetGroups" :key="group.value" class="reset-option">
        <el-checkbox :model-value="selectedResetGroups.includes(group.value)"
          :disabled="resetting || (resetDependencies && ['results', 'runtime'].includes(group.value))" @change="toggleGroup(group.value, $event === true)">
          {{ group.label }}
        </el-checkbox>
        <el-tooltip :content="group.detail" :trigger="['hover', 'focus']" placement="top" popper-class="reset-option-tooltip">
          <button type="button" class="reset-info" :aria-label="`${group.label}的删除范围`"><el-icon><InfoFilled /></el-icon></button>
        </el-tooltip>
      </div>
    </div>
    <el-button type="danger" class="section-gap" :loading="resetting" :disabled="!selectedResetGroups.length" @click="resetSystem">删除所选数据</el-button>
  </el-card>
</template>

<style scoped>
.reset-options { display: flex; flex-direction: column; align-items: flex-start; }
.reset-option { display: flex; align-items: center; gap: 4px; }
.reset-options :deep(.el-checkbox) { height: auto; min-height: 32px; white-space: normal; margin-right: 0; }
.reset-info { display: inline-flex; padding: 4px; border: 0; background: transparent; color: var(--el-text-color-secondary); cursor: help; }
.reset-info:hover, .reset-info:focus-visible { color: var(--el-color-primary); }
:global(.reset-option-tooltip) { max-width: min(26rem, 85vw); line-height: 1.55; }
:global(.reset-summary) { max-height: 45vh; overflow-y: auto; }
</style>
