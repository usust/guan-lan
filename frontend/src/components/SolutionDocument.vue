<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

const model = defineModel<{ name: string; data: string } | null>()
const props = defineProps<{ editable: boolean; disabled: boolean }>()
const url = ref('')
const reading = ref(false)
const preview = ref('')
const previewFailed = ref(false)
const pdfType = 'application/pdf'
const docxType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
function isDocx(name: string) {
  return name.toLowerCase().endsWith('.docx')
}
const docx = computed(() => isDocx(model.value?.name ?? ''))
watch(model, async (doc, _, onCleanup) => {
  let current = true
  onCleanup(() => { current = false })
  if (url.value) URL.revokeObjectURL(url.value)
  url.value = ''
  preview.value = ''
  previewFailed.value = false
  if (!doc) return

  const wordDocument = isDocx(doc.name)
  const bytes = Uint8Array.from(atob(doc.data), c => c.charCodeAt(0))
  const blob = new Blob([bytes], { type: wordDocument ? docxType : pdfType })
  url.value = URL.createObjectURL(blob)
  if (!wordDocument) return

  try {
    const { renderAsync } = await import('docx-preview')
    if (!current) return
    const container = document.createElement('template').content.ownerDocument.createElement('div')
    await renderAsync(blob, container, undefined, { useBase64URL: true, renderAltChunks: false })
    if (!current) return
    for (const link of container.querySelectorAll('a[href]')) {
      link.removeAttribute('href')
    }
    preview.value = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:">
      <style>body { margin: 0; }</style></head><body>${container.innerHTML}</body></html>`
  } catch {
    if (current) previewFailed.value = true
  }
}, { immediate: true })
onUnmounted(() => { if (url.value) URL.revokeObjectURL(url.value) })
async function upload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || props.disabled || reading.value) return
  const wordDocument = isDocx(file.name)
  if (!(wordDocument || file.name.toLowerCase().endsWith('.pdf')) || !file.size || file.size > 20 * 1024 * 1024) {
    ElMessage.warning('请选择不超过 20 MiB 的 PDF 或 DOCX 文件')
    return
  }
  reading.value = true
  try {
    if (wordDocument) {
      const signature = new Uint8Array(await file.slice(0, 4).arrayBuffer())
      if (signature.length !== 4 || new DataView(signature.buffer).getUint32(0) !== 0x504b0304) {
        throw new Error('文件内容不是有效的 DOCX')
      }
    } else if (await file.slice(0, 5).text() !== '%PDF-') {
      throw new Error('文件内容不是有效的 PDF')
    }
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result).split(',')[1]!)
      reader.onerror = () => reject(new Error('文档读取失败，请重试'))
      reader.readAsDataURL(file)
    })
    model.value = { name: file.name, data }
    ElMessage.success('解题文档已添加，请保存修改')
  } catch (error) { ElMessage.error(error instanceof Error ? error.message : '文档读取失败') }
  finally { reading.value = false }
}
</script>

<template>
  <section class="solution-document" aria-label="解题文档">
    <div class="document-heading">
      <h3>解题文档</h3>
      <div v-if="editable" class="button-row">
        <label class="el-button el-button--primary" :class="{ 'is-disabled': disabled || reading }">
          {{ reading ? '正在读取…' : model ? '替换文档' : '上传文档' }}
          <input type="file" :accept="`.pdf,.docx,${pdfType},${docxType}`" :disabled="disabled || reading" hidden @change="upload" />
        </label>
        <el-button v-if="model" type="danger" plain :disabled="disabled || reading" @click="model = null">移除</el-button>
      </div>
    </div>
    <template v-if="model && url">
      <p class="document-name">
        {{ model.name }}
        <a v-if="docx" :href="url" :download="model.name">下载 DOCX</a>
        <a v-else :href="url" target="_blank" rel="noopener">新窗口打开</a>
      </p>
      <template v-if="docx">
        <iframe v-if="preview" :srcdoc="preview" sandbox="" class="document-preview" :title="`解题文档：${model.name}`" />
        <p v-else class="muted" role="status">{{ previewFailed ? '无法预览此 DOCX，请下载后打开。' : '正在生成 DOCX 预览…' }}</p>
      </template>
      <object v-else :key="url" :data="url" :type="pdfType" class="document-preview" :aria-label="`解题文档：${model.name}`">
        <p>浏览器无法内嵌预览 PDF，<a :href="url" target="_blank" rel="noopener">点击打开文档</a>。</p>
      </object>
    </template>
    <el-empty v-else description="暂无解题文档" />
  </section>
</template>

<style scoped>
.solution-document { width: 100%; min-width: 0; margin-bottom: 24px; }
.document-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; }
h3 { margin: 0; }
.muted { margin: 8px 0; font-size: 13px; }
.document-name { overflow-wrap: anywhere; }
.document-name a { margin-left: 16px; }
.document-preview { display: block; width: 100%; height: 75vh; min-height: 480px; border: 1px solid #dfe6e2; border-radius: 8px; }
</style>
