<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const canvas = ref<HTMLCanvasElement>()
let observer: ResizeObserver | undefined

// Parallel sections of a folded sheet. The angle changes along its length so
// the front and back edges cross and catch the light at different positions.
function draw() {
  const element = canvas.value
  const ctx = element?.getContext('2d')
  if (!element || !ctx) return
  const { width, height } = element.getBoundingClientRect()
  if (!width || !height) return
  const scale = Math.min(window.devicePixelRatio || 1, 2)
  element.width = Math.round(width * scale)
  element.height = Math.round(height * scale)
  ctx.setTransform(scale, 0, 0, scale, 0, 0)

  function point(t: number, depth: number, layer: number) {
    const phase = 6.7 * t + depth * .82 + layer * .49
    const swell = Math.exp(-((t - .68) ** 2) / .14)
    const x = t + depth * .07 * Math.cos(phase)
    const y = .85 + Math.sin(phase - .09) * .36 * swell + .15 * depth * Math.cos(phase + .85)
      - .12 * Math.sin(t * 9 - depth * 1.7) * swell + layer * .12
    return [x * width, y * height]
  }

  const sections = 72
  for (let layer = 0; layer < 3; layer++) {
    for (let index = 0; index <= sections; index++) {
      const depth = index / sections * 2 - 1
      const band = ctx.createLinearGradient(width * .18, 0, width * 1.02, 0)
      // Narrow specular bands bend across the sheet as it twists. Wider bands
      // underneath supply the darker, saturated colour of the glass body.
      for (let stop = 0; stop <= 16; stop++) {
        const position = stop / 16
        const reflection = depth - .55 * Math.sin(position * 6 + layer * .7)
        const highlight = Math.exp(-((reflection + .25) ** 2) / .018)
        const edge = Math.abs(depth) ** 9
        const hue = 216 + layer * 4 + 18 * Math.sin(position * 7 - layer) - highlight * 15
        const lightness = 39 + 10 * depth + 34 * highlight + 23 * edge
        band.addColorStop(position, `hsl(${hue} 83% ${lightness}%)`)
      }
      ctx.beginPath()
      for (let step = 0; step <= 140; step++) {
        const [x, y] = point(step / 140 * 1.25 - .1, depth, layer)
        if (!step) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      if (index === 0 || index === sections) {
        ctx.strokeStyle = index === 0 ? '#d9faff' : '#abc6ff'
        ctx.globalAlpha = .92
        ctx.lineWidth = 1.4
      } else {
        ctx.strokeStyle = band
        ctx.globalAlpha = .45
        ctx.lineWidth = .85
      }
      ctx.stroke()
      if (index === sections) continue
      for (let step = 140; step >= 0; step--) {
        const [x, y] = point(step / 140 * 1.25 - .1, depth + 2 / sections, layer)
        ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fillStyle = band
      ctx.globalAlpha = .50 + .28 * ((depth + 1) / 2) ** 2
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
}

onMounted(() => {
  if (canvas.value) {
    observer = new ResizeObserver(draw)
    observer.observe(canvas.value)
  }
})
onUnmounted(() => observer?.disconnect())
</script>

<template><canvas ref="canvas" class="glass-wave" aria-hidden="true"></canvas></template>

<style scoped>
.glass-wave { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
</style>
