<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { FormInstance, FormRules } from 'element-plus'
import { api, errorMessage } from '../api'
import { useAuthStore } from '../stores/auth'
import { homeFor } from '../router/access'

import GlassLandscape from '../components/GlassLandscape.vue'
import PlatformMark from '../components/PlatformMark.vue'
import { platform } from '../stores/platform'

const auth = useAuthStore()
const router = useRouter()
const formRef = ref<FormInstance>()
const registering = ref(false)
const form = reactive({ username: '', password: '', confirmPassword: '' })
const rules = computed<FormRules>(() => ({
  username: [
    { required: true, whitespace: true, message: '请输入用户名', trigger: 'blur' },
    ...(registering.value ? [{ validator: (_rule: unknown, value: string, callback: (error?: Error) => void) => {
      callback(/^[a-z0-9][a-z0-9_.-]{2,63}$/.test(value.trim().toLowerCase()) ? undefined : new Error('请输入3–64位字母、数字或 _ . -，以字母或数字开头'))
    }, trigger: 'blur' }] : []),
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    ...(registering.value ? [{ validator: (_rule: unknown, value: string, callback: (error?: Error) => void) => {
      const bytes = new TextEncoder().encode(value).length
      callback(bytes >= 12 && bytes <= 128 ? undefined : new Error('密码须为12–128字节（中文通常占3字节）'))
    }, trigger: 'blur' }] : []),
  ],
  confirmPassword: [{ validator: (_rule: unknown, value: string, callback: (error?: Error) => void) => {
    callback(value && value === form.password ? undefined : new Error('两次输入的密码不一致'))
  }, trigger: 'blur' }],
}))
const submitting = ref(false)
const error = ref('')
const success = ref('')

async function switchMode(): Promise<void> {
  if (submitting.value) return
  registering.value = !registering.value
  form.password = ''
  form.confirmPassword = ''
  error.value = ''
  success.value = ''
  await nextTick()
  formRef.value?.clearValidate()
}

async function submit(): Promise<void> {
  if (submitting.value) return
  submitting.value = true
  try {
    if (!(await formRef.value?.validate().catch(() => false))) return
    error.value = ''
    success.value = ''
    if (registering.value) {
      const { user } = await api.register(form.username.trim(), form.password)
      form.username = user.username
      form.password = ''
      form.confirmPassword = ''
      registering.value = false
      success.value = '注册成功，请登录。'
      await nextTick()
      formRef.value?.clearValidate()
    } else {
      await auth.login(form.username.trim(), form.password)
      form.password = ''
      await router.replace(homeFor(auth.user))
    }
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    submitting.value = false
  }
}

async function retrySession(): Promise<void> {
  await auth.initialize(true)
  if (auth.user) await router.replace(homeFor(auth.user))
}
</script>

<template>
  <section class="login-layout">
    <GlassLandscape />
    <section class="login-card" :aria-label="registering ? '注册账号' : '登录账号'">
      <div class="login-brand"><PlatformMark /><span>{{ platform.name }}</span></div>
      <div class="auth-mode" role="group" aria-label="账号操作" :class="{ registering }">
        <button type="button" :aria-pressed="!registering" :disabled="submitting" @click="registering && switchMode()">登录</button>
        <button type="button" :aria-pressed="registering" :disabled="submitting" @click="!registering && switchMode()">注册</button>
      </div>
      <el-alert v-if="auth.initializationError" :title="auth.initializationError" type="warning" :closable="false" show-icon>
        <el-button link type="primary" :loading="auth.initializing" @click="retrySession">重新验证登录状态</el-button>
      </el-alert>
      <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon class="form-alert" />
      <el-alert v-if="success" :title="success" type="success" :closable="false" show-icon class="form-alert" />
      <el-form ref="formRef" :model="form" :rules="rules" :validate-on-rule-change="false" label-position="top" hide-required-asterisk @submit.prevent="submit">
        <el-form-item label="用户名" for="auth-username" prop="username">
          <el-input v-model="form.username" id="auth-username" name="username" autocomplete="username" :placeholder="registering ? '3–64 位字母、数字或 _ . -' : undefined" :disabled="submitting" />
        </el-form-item>
        <el-form-item label="密码" for="auth-password" prop="password">
          <el-input v-model="form.password" id="auth-password" name="password" type="password" :autocomplete="registering ? 'new-password' : 'current-password'" :placeholder="registering ? '12–128 字节' : undefined" show-password :disabled="submitting" />
        </el-form-item>
        <el-collapse-transition>
          <el-form-item v-if="registering" label="确认密码" for="auth-confirm-password" prop="confirmPassword" required>
            <el-input v-model="form.confirmPassword" id="auth-confirm-password" name="confirm-password" type="password" autocomplete="new-password" show-password :disabled="submitting" />
          </el-form-item>
        </el-collapse-transition>
        <el-button class="full-width" type="primary" native-type="submit" :loading="submitting">{{ registering ? '注册账号' : '登录' }}</el-button>
      </el-form>
    </section>
  </section>
</template>

<style scoped>
.login-layout { position: relative; isolation: isolate; display: grid; place-items: center; min-height: 100dvh; padding: 32px 18px; }
.login-card { position: relative; width: min(100%, 384px); padding: 34px clamp(22px, 4vw, 36px) 36px; text-align: center; border: 1px solid var(--glass-edge); border-radius: 28px; background: var(--glass); -webkit-backdrop-filter: var(--blur); backdrop-filter: var(--blur); box-shadow: inset 0 1px 0 #fff, 0 16px 60px -18px #35436a47; }
.login-brand { --mark-size: 32px; display: flex; justify-content: center; align-items: center; gap: 9px; margin-bottom: 18px; font-weight: 600; overflow-wrap: anywhere; }
.auth-mode { position: relative; display: grid; grid-template-columns: 1fr 1fr; padding: 3px; margin-bottom: 23px; border-radius: 12px; background: #2b3d7110; box-shadow: inset 0 1px 2px #303d5e0c; }
.auth-mode::before { content: ''; position: absolute; top: 3px; bottom: 3px; left: 3px; width: calc(50% - 3px); z-index: 0; border-radius: 9px; background: #fff; box-shadow: 0 1px 4px #3d4c6f26; transition: transform var(--motion-panel); }
.auth-mode.registering::before { transform: translateX(100%); }
.auth-mode button { z-index: 1; padding: 7px; border: 0; border-radius: 9px; background: transparent; color: var(--muted); cursor: pointer; font: inherit; font-size: 14px; }
.auth-mode button[aria-pressed="true"] { color: var(--accent); font-weight: 600; }
.login-card .el-form { text-align: left; }
.login-card .el-alert { margin-bottom: 16px; text-align: left; }
.login-card :deep(.el-input__wrapper) { min-height: 42px; background: #ffffffd9; }
.login-card .full-width { height: 43px; margin-top: 4px; }
</style>
