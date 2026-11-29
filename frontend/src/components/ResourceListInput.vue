<script setup lang="ts">
defineProps<{ max: number }>()
const values = defineModel<string[]>({
  required: true,
  set: (entries: string[] = []) => [...new Set(entries)],
})
// InputTag adds the entry on keyup. Keep Enter from submitting its parent form first.
function handleEnter(event: KeyboardEvent) {
  if (!event.isComposing) event.preventDefault()
}
</script>

<template>
  <el-input-tag v-model="values" :max="max" autocomplete="off" @keydown.enter="handleEnter" />
</template>
