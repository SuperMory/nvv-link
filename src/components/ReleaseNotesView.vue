<template>
  <div
    class="release-md selectable-text"
    :class="compact ? 'release-md-compact' : ''"
    v-html="renderedHtml"
  />
</template>

<script setup>
import { computed } from 'vue'
import { renderSimpleMarkdown } from '../utils/markdown'

const props = defineProps({
  notes: { type: String, default: '' },
  fallback: { type: String, default: '' },
  compact: { type: Boolean, default: false }
})

const renderedHtml = computed(() => {
  const raw = props.notes && props.notes.trim() ? props.notes : props.fallback
  return renderSimpleMarkdown(raw)
})
</script>

<style scoped>
.release-md {
  font-size: 12.5px;
  line-height: 1.65;
  color: #334155;
  word-break: break-word;
}

.release-md :deep(h1),
.release-md :deep(h2),
.release-md :deep(h3),
.release-md :deep(h4) {
  color: #1f2329;
  font-weight: 600;
  margin: 0.65em 0 0.35em;
  line-height: 1.4;
}

.release-md :deep(h1:first-child),
.release-md :deep(h2:first-child),
.release-md :deep(h3:first-child),
.release-md :deep(h4:first-child) {
  margin-top: 0;
}

.release-md :deep(h1) {
  font-size: 14.5px;
}

.release-md :deep(h2) {
  font-size: 13.5px;
  padding-bottom: 4px;
  border-bottom: 1px solid #e5e6eb;
}

.release-md :deep(h3) {
  font-size: 12.5px;
}

.release-md :deep(h4) {
  font-size: 12px;
}

.release-md :deep(p) {
  margin: 0.3em 0;
}

.release-md :deep(ul),
.release-md :deep(ol) {
  margin: 0.3em 0;
  padding-left: 1.35em;
}

.release-md :deep(ul) {
  list-style-type: disc;
}

.release-md :deep(ul ul) {
  list-style-type: circle;
  margin: 0.15em 0;
}

.release-md :deep(ol) {
  list-style-type: decimal;
}

.release-md :deep(li) {
  margin: 0.2em 0;
}

.release-md :deep(strong) {
  color: #1f2329;
  font-weight: 600;
}

.release-md :deep(code) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.9em;
  background-color: #eef0f4;
  color: #1f2329;
  padding: 1px 5px;
  border-radius: 4px;
}

.release-md :deep(pre) {
  margin: 0.45em 0;
  padding: 8px 10px;
  background-color: #eef0f4;
  border-radius: 6px;
  overflow-x: auto;
}

.release-md :deep(pre code) {
  background: transparent;
  padding: 0;
  font-size: 11.5px;
}

.release-md :deep(blockquote) {
  margin: 0.4em 0;
  padding-left: 10px;
  border-left: 3px solid #cbd5e1;
  color: #64748b;
}

.release-md :deep(hr) {
  margin: 0.6em 0;
  border: none;
  border-top: 1px solid #e5e6eb;
}

.release-md :deep(a) {
  color: #2f7cf6;
  text-decoration: none;
}

.release-md :deep(a:hover) {
  text-decoration: underline;
}

/* Compact amber-banner variant inside SettingsModal */
.release-md-compact {
  font-size: 11.5px;
  line-height: 1.55;
  color: rgba(146, 64, 14, 0.92);
}

.release-md-compact :deep(h1),
.release-md-compact :deep(h2),
.release-md-compact :deep(h3),
.release-md-compact :deep(h4),
.release-md-compact :deep(strong) {
  color: #78350f;
}

.release-md-compact :deep(h2) {
  font-size: 12.5px;
  border-bottom-color: rgba(217, 119, 6, 0.22);
}

.release-md-compact :deep(h3) {
  font-size: 12px;
}

.release-md-compact :deep(code) {
  background-color: rgba(217, 119, 6, 0.14);
  color: #78350f;
}
</style>
