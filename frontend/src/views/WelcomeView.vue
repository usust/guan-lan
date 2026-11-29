<script setup lang="ts">
import { useAuthStore } from '../stores/auth'
import { homeFor } from '../router/access'
const auth = useAuthStore()
</script>

<template>
  <nav aria-label="返回导航">
    <router-link :to="homeFor(auth.user)" class="detail-back">返回首页 →</router-link>
  </nav>
</template>
