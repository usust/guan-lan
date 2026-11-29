import { onBeforeUnmount, ref, type Ref } from 'vue'

export interface TaxonomyPlacement {
 source: string
 target: string
 placement: 'before' | 'after' | 'inside'
}

function rowAt(element: Element | null) {
 return element?.closest('.el-tree-node__content')?.querySelector<HTMLElement>('.taxonomy-node') ?? null
}

export function useTaxonomyDrag(container: Ref<HTMLElement | undefined>, disabled: () => boolean, place: (move: TaxonomyPlacement) => void) {
 const dragging = ref('')
 const caption = ref('')
 const target = ref<TaxonomyPlacement | null>(null)
 const cursor = ref({ x: 0, y: 0 })
 let origin: HTMLElement | null = null
 let pointer: number | null = null
 let hold: ReturnType<typeof setTimeout> | undefined
 let frame = 0
 let ignoreClick = false
 let startX = 0
 let startY = 0

 function updateTarget() {
  const { x, y } = cursor.value
  const row = rowAt(document.elementFromPoint(x, y))
  const id = row?.dataset.entry
  const sourceNode = origin?.closest('[role="treeitem"]')
  if (!row || id === undefined || !container.value?.contains(row) || sourceNode?.contains(row)) {
   target.value = null
   return
  }
  const bounds = row.parentElement!.getBoundingClientRect()
  const fraction = (y - bounds.top) / bounds.height
  let placement: TaxonomyPlacement['placement'] = 'inside'
  if (id && fraction < 0.28) placement = 'before'
  else if (id && fraction > 0.72) placement = 'after'
  target.value = { source: dragging.value, target: id, placement }
 }

 function scrollAtEdge() {
  const y = cursor.value.y
  const step = y < 48 ? -10 : y > window.innerHeight - 48 ? 10 : 0
  if (step) {
   window.scrollBy(0, step)
   updateTarget()
  }
  frame = requestAnimationFrame(scrollAtEdge)
 }

 function cancel() {
  clearTimeout(hold)
  cancelAnimationFrame(frame)
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerup', finish)
  window.removeEventListener('pointercancel', cancelPointer)
  window.removeEventListener('blur', cancel)
  window.removeEventListener('keydown', escape)
  origin = null
  pointer = null
  dragging.value = ''
  target.value = null
 }

 function move(event: PointerEvent) {
  if (event.pointerId !== pointer) return
  cursor.value = { x: event.clientX, y: event.clientY }
  if (dragging.value) updateTarget()
  else if (Math.hypot(event.clientX - startX, event.clientY - startY) > 7) cancel()
 }

 function finish(event: PointerEvent) {
  if (event.pointerId !== pointer) return
  if (dragging.value) move(event)
  const drop = target.value
  cancel()
  if (drop && !disabled()) place(drop)
 }

 function cancelPointer(event: PointerEvent) { if (event.pointerId === pointer) cancel() }
 function escape(event: KeyboardEvent) { if (event.key === 'Escape') cancel() }

 function press(event: PointerEvent) {
  if (pointer !== null || event.button !== 0 || !event.isPrimary) return
  ignoreClick = false
  const element = event.target as Element
  if (disabled() || element.closest('button, .taxonomy-node-actions, .el-tree-node__expand-icon')) return
  const row = rowAt(element)
  const id = row?.dataset.entry
  if (!row || !id) return
  origin = row
  pointer = event.pointerId
  startX = event.clientX
  startY = event.clientY
  cursor.value = { x: startX, y: startY }
  hold = setTimeout(() => {
   if (disabled() || !row.isConnected) { cancel(); return }
   dragging.value = id
   caption.value = row.dataset.label ?? id
   ignoreClick = true
   row.setPointerCapture(event.pointerId)
   frame = requestAnimationFrame(scrollAtEdge)
  }, 380)
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', finish)
  window.addEventListener('pointercancel', cancelPointer)
  window.addEventListener('blur', cancel)
  window.addEventListener('keydown', escape)
 }

 function suppressClick(event: MouseEvent) {
  if (ignoreClick && event.detail) {
   event.preventDefault()
   event.stopPropagation()
   ignoreClick = false
  }
 }

 // A swipe before the hold threshold still scrolls the page.
 function touchMove(event: TouchEvent) { if (dragging.value && event.cancelable) event.preventDefault() }
 onBeforeUnmount(cancel)
 return { dragging, caption, target, cursor, press, suppressClick, touchMove, cancel }
}
