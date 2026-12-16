function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderInline(rawText) {
  const codeTokens = []
  let text = String(rawText || '').replace(/`([^`]+)`/g, (_m, code) => {
    const idx = codeTokens.length
    codeTokens.push(`<code>${escapeHtml(code)}</code>`)
    return `\u0000CODE_${idx}\u0000`
  })

  text = escapeHtml(text)

  // Links: [label](https://...)
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
  })

  // Bold, italic, strikethrough
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>')
  text = text.replace(/~~([^~]+)~~/g, '<del>$1</del>')
  text = text.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>')

  // Restore inline code tokens
  text = text.replace(/\u0000CODE_(\d+)\u0000/g, (_m, idx) => codeTokens[Number(idx)] || '')
  return text
}

/**
 * Render Release Notes Markdown into safe HTML (headings, nested lists, code, bold, links, quotes).
 */
export function renderSimpleMarkdown(markdown) {
  const source = String(markdown || '').replace(/\r\n?/g, '\n').trim()
  if (!source) return ''

  const lines = source.split('\n')
  const out = []
  const listStack = [] // { type: 'ul' | 'ol', indent: number }
  let inCodeBlock = false
  let codeLines = []

  const closeAllLists = () => {
    while (listStack.length > 0) {
      const top = listStack.pop()
      out.push(`</${top.type}>`)
    }
  }

  const syncListStack = (type, indent) => {
    while (listStack.length > 0) {
      const top = listStack[listStack.length - 1]
      if (indent < top.indent) {
        out.push(`</${listStack.pop().type}>`)
      } else if (indent === top.indent && top.type !== type) {
        out.push(`</${listStack.pop().type}>`)
      } else {
        break
      }
    }
    if (listStack.length === 0 || indent > listStack[listStack.length - 1].indent) {
      listStack.push({ type, indent })
      out.push(`<${type}>`)
    }
  }

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      closeAllLists()
      if (!inCodeBlock) {
        inCodeBlock = true
        codeLines = []
      } else {
        out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`)
        inCodeBlock = false
        codeLines = []
      }
      continue
    }

    if (inCodeBlock) {
      codeLines.push(line)
      continue
    }

    if (!line.trim()) {
      closeAllLists()
      continue
    }

    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      closeAllLists()
      out.push('<hr />')
      continue
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/)
    if (headingMatch) {
      closeAllLists()
      const level = headingMatch[1].length
      out.push(`<h${level}>${renderInline(headingMatch[2].trim())}</h${level}>`)
      continue
    }

    const quoteMatch = line.match(/^\s*>\s?(.*)$/)
    if (quoteMatch) {
      closeAllLists()
      out.push(`<blockquote>${renderInline(quoteMatch[1])}</blockquote>`)
      continue
    }

    const ulMatch = line.match(/^(\s*)[-*+]\s+(.+)$/)
    if (ulMatch) {
      const indent = ulMatch[1].replace(/\t/g, '  ').length
      syncListStack('ul', indent)
      out.push(`<li>${renderInline(ulMatch[2])}</li>`)
      continue
    }

    const olMatch = line.match(/^(\s*)\d+\.\s+(.+)$/)
    if (olMatch) {
      const indent = olMatch[1].replace(/\t/g, '  ').length
      syncListStack('ol', indent)
      out.push(`<li>${renderInline(olMatch[2])}</li>`)
      continue
    }

    closeAllLists()
    out.push(`<p>${renderInline(line.trim())}</p>`)
  }

  if (inCodeBlock && codeLines.length > 0) {
    out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`)
  }
  closeAllLists()

  return out.join('')
}
