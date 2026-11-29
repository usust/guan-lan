<script lang="ts">
import MarkdownIt from 'markdown-it'

const markdown = new MarkdownIt({ html: false, breaks: true })
</script>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ source: string }>()
const rendered = computed(() => markdown.render(props.source))
</script>

<template>
  <div class="question-markdown" v-html="rendered" />
</template>

<style scoped>
.question-markdown {
  min-width: 0;
  overflow-x: auto;
  overflow-wrap: anywhere;
  line-height: 1.6;
}
.question-markdown :deep(p) { line-height: inherit; }
.question-markdown :deep(> *) { margin: 0 0 0.8em; }
.question-markdown :deep(> :last-child) { margin-bottom: 0; }
.question-markdown :deep(:is(h1, h2, h3, h4, h5, h6)) {
  font-weight: 600;
  line-height: 1.4;
}
.question-markdown :deep(h1) { font-size: 1.45em; }
.question-markdown :deep(h2) { font-size: 1.25em; }
.question-markdown :deep(h3) { font-size: 1.1em; }
.question-markdown :deep(h4),
.question-markdown :deep(h5),
.question-markdown :deep(h6) { font-size: 1em; }
.question-markdown :deep(:is(ul, ol)) { padding-inline-start: 1.6em; }
.question-markdown :deep(a) { color: var(--el-color-primary); text-decoration: underline; }
.question-markdown :deep(img) { max-width: 100%; height: auto; }
.question-markdown :deep(blockquote) {
  margin-inline: 0;
  padding-inline-start: 12px;
  border-inline-start: 3px solid var(--line);
  color: var(--muted);
}
.question-markdown :deep(pre) {
  overflow-x: auto;
  padding: 12px;
  background: var(--el-color-primary-light-9);
  border-radius: 6px;
}
.question-markdown :deep(:not(pre) > code) {
  padding: 0.1em 0.3em;
  background: var(--el-color-primary-light-9);
  border-radius: 3px;
}
.question-markdown :deep(table) { border-collapse: collapse; }
.question-markdown :deep(:is(th, td)) { padding: 6px 10px; border: 1px solid var(--line); }
.question-markdown :deep(th) { background: var(--el-color-primary-light-9); }
</style>
