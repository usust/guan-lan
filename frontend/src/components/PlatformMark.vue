<script setup lang="ts">
import { platform } from '../stores/platform'
</script>

<template>
  <span class="platform-mark" aria-hidden="true" :class="{ 'custom-mark': platform.icon }">
    <img v-if="platform.icon" :src="platform.icon" alt="" />
  </span>
</template>

<style scoped>
.platform-mark {
  position: relative; isolation: isolate; display: inline-grid; flex: none; overflow: hidden;
  width: var(--mark-size, 38px); aspect-ratio: 1; border-radius: 29%;
  background: linear-gradient(145deg, #9cb9ff 0%, #5978dd 48%, #43469d 100%);
  box-shadow: inset 0 1px 1px #ffffff91, 0 3px 8px #46499b29;
}
.platform-mark:not(.custom-mark)::before, .platform-mark:not(.custom-mark)::after {
  position: absolute; content: ''; width: 105%; height: 70%; border-radius: 50%;
  border-top: 2px solid #e6f3ff; background: linear-gradient(#cadaff 0%, #819af5 18%, #5565be 65%);
  transform: rotate(-32deg); top: 44%; left: -14%; box-shadow: 0 -2px 6px #444da842;
}
.platform-mark:not(.custom-mark)::after { left: 20%; top: 60%; transform: rotate(-37deg); }
.custom-mark { background: #fff; }
.custom-mark img { width: 100%; height: 100%; object-fit: contain; }
</style>
