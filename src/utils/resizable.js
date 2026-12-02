import { ref } from 'vue'

/**
 * Create a persisted drag-resize state for a panel width or height.
 * @param {object} opts
 * @param {string} opts.storageKey - localStorage key
 * @param {number} opts.defaultSize - initial pixel size
 * @param {number} opts.min - minimum pixel size
 * @param {number} opts.max - maximum pixel size
 * @param {'x'|'y'} [opts.axis='x'] - drag axis
 * @param {number} [opts.direction=1] - 1 if dragging right/down increases size, -1 if left/up increases size
 */
export function useResizable({ storageKey, defaultSize, min, max, axis = 'x', direction = 1 }) {
  let initial = defaultSize
  try {
    const saved = Number(localStorage.getItem(storageKey))
    if (!Number.isNaN(saved) && saved >= min && saved <= max) {
      initial = saved
    }
  } catch {
    // ignore
  }

  const size = ref(initial)
  const isResizing = ref(false)

  function startResize(e) {
    e.preventDefault()
    const startPos = axis === 'x' ? e.clientX : e.clientY
    const startSize = size.value
    isResizing.value = true

    const onMove = (ev) => {
      const currentPos = axis === 'x' ? ev.clientX : ev.clientY
      const delta = (currentPos - startPos) * direction
      const next = Math.max(min, Math.min(max, startSize + delta))
      size.value = next
    }

    const onUp = () => {
      isResizing.value = false
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      try {
        localStorage.setItem(storageKey, String(size.value))
      } catch {
        // ignore
      }
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  return {
    size,
    isResizing,
    startResize
  }
}
