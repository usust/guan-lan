<script setup lang="ts">
import { gibibytes, useSystemMonitor } from '../useSystemMonitor'
const { info, error } = useSystemMonitor()
</script>
<template>
  <section class="resource-summary" aria-label="资源使用情况">
    <strong>资源概况</strong>
    <p v-if="error" role="status">资源获取失败</p>
    <p v-else-if="!info" role="status">正在获取资源…</p>
    <template v-else>
      <dl>
        <template v-if="info.resources?.available">
          <div><dt>容器</dt><dd>{{ info.resources.running }} 运行 / {{ info.resources.containers }} 总数</dd></div>
          <div><dt>内存</dt><dd>{{ gibibytes(info.resources.memory_used) }} / {{ gibibytes(info.resources.memory_total) }}</dd></div>
        </template>
        <div v-else><dt>容器统计</dt><dd>暂不可用</dd></div>
        <div><dt>磁盘</dt><dd>{{ info.disk?.available ? `${gibibytes(info.disk.used)} / ${gibibytes(info.disk.total)}` : '—' }}</dd></div>
      </dl>
      <el-progress v-if="info.disk?.available && info.disk.total" aria-label="磁盘使用率" :percentage="Math.min(100, Math.round(info.disk.used / info.disk.total * 100))" :show-text="false" :stroke-width="4" />
    </template>
  </section>
</template>
