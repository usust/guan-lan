import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import QuestionMarkdown from '../src/components/QuestionMarkdown.vue'

describe('QuestionMarkdown', () => {
  it('renders question formatting and preserves single line breaks', async () => {
    const source = [
      '## 范围评估',
      '',
      '**提交格式要求**',
      '请按以下示例提交。',
      '',
      '- 使用 `分类:数量`',
      '',
      '```text',
      '个人身份信息:100',
      '  保留缩进',
      '```',
      '',
      '| 分类 | 数量 |',
      '| --- | --- |',
      '| 个人身份信息 | 100 |',
    ].join('\n')

    const html = await renderToString(h(QuestionMarkdown, { source }))

    expect(html).toContain('<h2>范围评估</h2>')
    expect(html).toMatch(/<strong>提交格式要求<\/strong><br\s*\/?>\s*请按以下示例提交。/)
    expect(html).toContain('<li>使用 <code>分类:数量</code></li>')
    expect(html).toContain('<pre><code class="language-text">个人身份信息:100\n  保留缩进\n</code></pre>')
    expect(html).toContain('<table>')
  })

  it('escapes raw HTML and blocks unsafe links while rendering ordinary links', async () => {
    const source = '<b>原始标签</b>\n\n[无效链接](javascript:alert%281%29) [参考资料](/reference)'
    const html = await renderToString(h(QuestionMarkdown, { source }))

    expect(html).toContain('&lt;b&gt;原始标签&lt;/b&gt;')
    expect(html).not.toContain('href="javascript:')
    expect(html).toContain('<a href="/reference">参考资料</a>')
  })
})
