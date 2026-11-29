<script setup lang="ts">
import { ArrowRight, Box, Document, Download, Link, Plus, Warning } from '@element-plus/icons-vue'
import { difficultyLabel } from '../stores/difficulties'
import type { ChallengeSet } from '../types'

defineProps<{ items: ChallengeSet[]; loading: boolean; error: string }>()
const emit = defineEmits<{ open: [id: string] }>()
</script>

<template>
  <section class="instance-workspace" aria-label="赛题实例">
    <div class="instance-surface" :aria-busy="loading">
      <div v-if="items.length || error" class="instance-actions">
        <span v-if="items.length">共 {{ items.length }} 道题目</span>
        <router-link to="/admin/questions/new" class="create-action"><Plus aria-hidden="true" />手动创建题目</router-link>
      </div>
      <div v-if="error" class="instance-error" role="alert">
        <Warning aria-hidden="true" /><span>{{ error }}</span>
      </div>
      <ul v-if="items.length" class="instance-list" aria-label="已实例化的题目">
        <li v-for="item in items" :key="item.id" class="instance-row">
          <div class="row-icon" aria-hidden="true"><Document /></div>
          <div class="row-content">
            <h2><button type="button" class="row-open" aria-haspopup="dialog" :aria-label="`编辑赛题实例：${item.title}`" @click="emit('open', item.id)">{{ item.title }}</button></h2>
            <div class="row-meta">
              <span>{{ item.questions[0]?.category || '未分类' }}</span>
              <span v-if="item.questions[0]?.difficulty">{{ difficultyLabel(item.questions[0].difficulty) }}</span>
              <span v-if="item.questions[0]?.tags?.length">{{ item.questions[0].tags?.join('、') }}</span>
            </div>
            <div v-if="item.instance_origin" class="row-links">
              <router-link :to="{ path: `/admin/question-resources/${item.instance_origin.resource_id}`, query: { version: item.instance_origin.resource_version } }"><Link aria-hidden="true" />来源资源 · 修订 {{ item.instance_origin.resource_version }}</router-link>
              <a v-if="item.instance_origin.archive_file" :href="`/api/v1/attachments/${item.instance_origin.archive_file}`" download><Download aria-hidden="true" />下载原始 ZIP</a>
            </div>
          </div>
          <ArrowRight class="row-chevron" aria-hidden="true" />
        </li>
      </ul>
      <div v-else-if="loading" class="instance-empty" role="status">正在加载赛题实例…</div>
      <div v-else-if="!error" class="instance-empty">
        <div class="glass-stack" aria-hidden="true"><i></i><i></i><span><Box /></span></div>
        <h2>暂无赛题实例</h2>
        <router-link to="/admin/questions/new" class="create-action"><Plus aria-hidden="true" />手动创建题目</router-link>
      </div>
    </div>
  </section>
</template>

<style scoped>
.instance-workspace {
  --glass-border: 1px solid rgb(255 255 255 / 90%);
  position: relative;
  isolation: isolate;
}
.instance-workspace::before {
  content: ''; position: absolute; z-index: -1; pointer-events: none; inset: 0;
  background: radial-gradient(ellipse at 8% 24%, #d7e7f9 0%, transparent 49%),
    radial-gradient(ellipse at 91% 95%, #dadcf8 0%, transparent 50%);
  border-radius: 24px;
}
.instance-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; padding: 16px 20px 0; color: var(--muted); font-size: 13px; }
.instance-actions .create-action { margin-inline-start: auto; }
.instance-surface {
  position: relative; border: var(--glass-border); border-radius: 24px;
  background: linear-gradient(125deg, rgb(255 255 255 / 72%), rgb(246 248 255 / 47%) 55%, rgb(255 255 255 / 60%));
  -webkit-backdrop-filter: var(--blur); backdrop-filter: var(--blur);
  box-shadow: inset 0 1px 2px #fff, inset 0 -1px 2px #ffffffc7, 0 0 0 1px #3b477311, 0 12px 32px -20px #58688a45;
}
.instance-empty { display: grid; justify-items: center; align-content: center; min-height: clamp(320px, 48vh, 490px); padding: 40px 20px; text-align: center; color: var(--muted); }
.instance-empty h2 { color: var(--ink); font-size: 22px; letter-spacing: -.025em; }
.instance-empty .create-action { margin-top: 20px; }
.glass-stack { position: relative; width: 100px; height: 96px; margin-bottom: 20px; }
.glass-stack > * {
  position: absolute; left: 14px; top: 19px; width: 68px; height: 68px; border-radius: 18px; border: var(--glass-border);
  box-shadow: inset 0 1px 2px #fff, 0 6px 14px -6px #435ca966;
}
.glass-stack i:first-child { background: linear-gradient(140deg, #96bfec, #6678cc); transform: translate(-7px, -5px) rotate(-15deg); }
.glass-stack i:nth-child(2) { background: linear-gradient(135deg, #c5e7ff, #a69bde); transform: translate(7px, -9px) rotate(13deg); }
.glass-stack span {
  display: grid; place-items: center; top: 24px; color: #425a93;
  background: linear-gradient(135deg, #ffffffc9, #d9e6fb8c 55%, #e9eaffba);
  -webkit-backdrop-filter: blur(5px); backdrop-filter: blur(5px);
}
.glass-stack svg { width: 35px; height: 35px; }
.create-action {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 40px; padding: 9px 18px;
  border: 1px solid #4052a5; border-radius: 99px; background: linear-gradient(175deg, #667bd0, var(--accent) 75%);
  color: #fff; font-size: 14px; font-weight: 600; box-shadow: inset 0 1px 1px #ffffff66, 0 4px 10px -4px #485aae80;
}
.create-action:hover { background: linear-gradient(175deg, #5b71c6, #394a9b 75%); }
.create-action:active { transform: translateY(1px); }
.create-action svg, .instance-error svg { width: 16px; height: 16px; flex: none; }
.instance-list { list-style: none; margin: 0; padding: 8px; }
.instance-row { position: relative; isolation: isolate; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 16px; padding: 18px 20px; border-radius: 16px; }
.instance-row + .instance-row::before { content: ''; position: absolute; height: 1px; inset: 0 20px auto 78px; background: #8796b72c; }
.instance-row:hover, .instance-row:focus-within { background: rgb(255 255 255 / 65%); }
.row-icon { display: grid; place-items: center; width: 42px; height: 46px; border: var(--glass-border); border-radius: 13px; color: #5164a5; background: linear-gradient(145deg, #fafcff, #dbe4f9); box-shadow: inset 0 1px 0 white, 0 2px 5px #41517d19; }
.row-icon svg { width: 23px; height: 23px; }
.row-content h2 { font-size: 16px; line-height: 1.5; }
.row-open { padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; overflow-wrap: anywhere; }
.row-open::after { content: ''; position: absolute; inset: 0; border-radius: 16px; }
.row-open:focus-visible { outline: none; }
.row-open:focus-visible::after { outline: 2px solid var(--accent); outline-offset: -2px; }
.row-meta, .row-links { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 12px; margin-top: 5px; font-size: 13px; color: var(--muted); overflow-wrap: anywhere; }
.row-meta > span + span { padding-inline-start: 12px; border-inline-start: 1px solid #8796b75c; }
.row-links { gap: 4px 16px; margin-top: 8px; }
.row-links a { position: relative; display: inline-flex; align-items: center; gap: 5px; color: var(--accent); }
.row-links a:hover { text-decoration: underline; }
.row-links svg, .row-chevron { width: 14px; height: 14px; }
.row-chevron { color: var(--muted); pointer-events: none; }
.instance-error { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; padding: 20px; color: var(--el-color-danger); }
@media (max-width: 540px) {
  .instance-workspace::before, .instance-surface { border-radius: 20px; }
  .instance-row { padding: 14px 8px; gap: 10px; }
  .instance-row + .instance-row::before { inset-inline: 60px 8px; }
}
@media (prefers-reduced-transparency: reduce) {
  .instance-surface, .glass-stack span { background: #f7f9ff; -webkit-backdrop-filter: none; backdrop-filter: none; }
}
</style>
