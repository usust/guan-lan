<script setup lang="ts">
import { defineAsyncComponent, onMounted, ref } from 'vue'
import { api, errorMessage } from '../api'
import QuestionInstanceList from '../components/QuestionInstanceList.vue'
import type { ChallengeSet } from '../types'

const SetDetailView = defineAsyncComponent(() => import('./SetDetailView.vue'))

const items = ref<ChallengeSet[]>([])
const loading = ref(true)
const error = ref('')
const selectedQuestion = ref('')
const editorOpen = ref(false)
const questionEditor = ref<{ confirmLeave: () => Promise<boolean> }>()
let loadVersion = 0

async function load() {
  const version = ++loadVersion
  loading.value = true
  error.value = ''
  try {
    const result = await api.questions()
    if (version === loadVersion) items.value = result.items
  } catch (e) {
    if (version === loadVersion) error.value = errorMessage(e)
  } finally {
    if (version === loadVersion) loading.value = false
  }
}

function openQuestion(id: string) {
  selectedQuestion.value = id
  editorOpen.value = true
}
async function closeEditor(done: () => void) {
  if (await questionEditor.value?.confirmLeave() !== false) done()
}
async function questionDeleted() {
  editorOpen.value = false
  await load()
}
onMounted(load)
</script>

<template>
  <div>
    <QuestionInstanceList :items="items" :loading="loading" :error="error" @open="openQuestion" />
    <el-drawer v-model="editorOpen" title="编辑赛题实例" direction="rtl" size="min(960px, 100vw)" destroy-on-close :before-close="closeEditor" class="question-editor-drawer">
      <SetDetailView v-if="editorOpen" :key="selectedQuestion" ref="questionEditor" :question-id="selectedQuestion" embedded @saved="load" @deleted="questionDeleted" />
    </el-drawer>
  </div>
</template>
