<script setup lang="ts">
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { errorMessage } from '../api'
import type { PlatformBranding } from '../stores/platform'

const props = defineProps<{ branding: PlatformBranding; saveBranding: (branding: PlatformBranding) => Promise<PlatformBranding> }>()
const form = reactive({ ...props.branding })
const saving = ref(false)
const iconReading = ref(false)

async function chooseIcon(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 256 * 1024) {
    ElMessage.error('请选择不超过256 KB的 PNG 或 JPEG 图标'); return
  }
  iconReading.value = true
  try {
    form.icon = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('图标读取失败'))
      reader.readAsDataURL(file)
    })
  } catch (e) { ElMessage.error(errorMessage(e)) }
  finally { iconReading.value = false }
}
async function save() {
  if (!form.name.trim()) { ElMessage.error('请输入平台名称'); return }
  saving.value = true
  try {
    const result = await props.saveBranding(form)
    Object.assign(form, result)
    ElMessage.success('平台基本信息已保存')
  } catch (e) { ElMessage.error(errorMessage(e)) }
  finally { saving.value = false }
}
</script>

<template>
  <el-card shadow="never">
    <el-form label-position="top" :disabled="saving" @submit.prevent="save">
      <el-form-item label="平台名称" required><el-input v-model="form.name" maxlength="64" show-word-limit /></el-form-item>
      <el-form-item label="平台标语"><el-input v-model="form.description" maxlength="200" show-word-limit /></el-form-item>
      <el-form-item label="平台图标">
        <div class="platform-icon-editor">
          <img v-if="form.icon" :src="form.icon" alt="平台图标预览" class="platform-icon-preview" />
          <input type="file" accept="image/png,image/jpeg" aria-label="选择平台图标" :disabled="saving || iconReading" @change="chooseIcon" />
          <el-button v-if="form.icon" @click="form.icon = ''">移除图标</el-button>
        </div>
      </el-form-item>
      <el-button type="primary" native-type="submit" :loading="saving" :disabled="iconReading">保存设置</el-button>
    </el-form>
  </el-card>
</template>
