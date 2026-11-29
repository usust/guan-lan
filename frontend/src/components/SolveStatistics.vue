<script setup lang="ts">
import { ref, watch } from 'vue'
import { api, errorMessage } from '../api'
import type { ChallengeSet, PlayerScores } from '../types'

const props = defineProps<{ competition: ChallengeSet }>()
const players = ref<PlayerScores[]>([])
const loading = ref(false)
const error = ref('')

watch(() => props.competition, async (competition, _, onCleanup) => {
  let current = true
  onCleanup(() => { current = false })
  loading.value = true
  error.value = ''
  players.value = []
  try {
    const result = await api.solveStatistics(competition.id)
    if (current) players.value = result.items
  } catch (e) {
    if (current) error.value = errorMessage(e)
  } finally {
    if (current) loading.value = false
  }
}, { immediate: true })
</script>

<template>
  <div v-loading="loading" class="section-gap" aria-label="解题统计" :aria-busy="loading">
    <el-alert v-if="error" type="error" :title="error" :closable="false" />
    <el-empty v-else-if="!loading && !players.length" description="暂无选手" />
    <el-table v-else class="solve-statistics-table" :data="players" row-key="user_id" empty-text="暂无选手" border>
      <el-table-column prop="display_name" label="选手" fixed width="140" />
      <el-table-column prop="points" label="总分" fixed width="80" align="center" />
      <el-table-column v-for="question in competition.questions" :key="question.id" :label="question.title" align="center">
        <el-table-column v-for="subtask in question.subtasks" :key="subtask.id" :label="subtask.title" min-width="150" align="center">
          <template #default="{ row }">{{ row.by_subtask[subtask.id] ?? 0 }}</template>
        </el-table-column>
      </el-table-column>
    </el-table>
  </div>
</template>

<style scoped>
.solve-statistics-table {
  --el-table-tr-bg-color: var(--canvas);
  --el-table-header-bg-color: var(--canvas);
}
</style>
