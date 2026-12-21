import * as React from 'react'
import type { Story } from '@ladle/react'
import { Field, FieldLabel } from '@/components/ui/field'
import { MarkdownEditor } from '@/components/ui/markdown-editor'
import { MarkdownViewer } from '@/components/ui/markdown-viewer'

export default {
  title: 'Inputs / Markdown Editor & Viewer'
}

const SAMPLE_PROBLEM_MARKDOWN = `## Gejala Bug

Fungsi \`sumSlice\` mengalami **panic: index out of range** ketika menerima slice kosong atau panjang maksimum.

### Target Perbaikan

1. Periksa batas atas kondisi perulangan \`for\`.
2. Pastikan nilai kembalian tetap \`0\` untuk input kosong.

\`\`\`go
func sumSlice(nums []int) int {
  total := 0
  for i := 0; i <= len(nums); i++ {
    total += nums[i]
  }
  return total
}
\`\`\`
`

export const EditorAndStudentPreview: Story = () => {
  const [markdown, setMarkdown] = React.useState(SAMPLE_PROBLEM_MARKDOWN)

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Field>
        <FieldLabel id="story-md-label" htmlFor="story-md-editor">
          Editor Deskripsi Soal (TipTap Markdown)
        </FieldLabel>
        <MarkdownEditor
          id="story-md-editor"
          name="storyDescription"
          labelledBy="story-md-label"
          value={markdown}
          onChange={setMarkdown}
        />
      </Field>

      <div className="flex flex-col gap-2">
        <span className="type-label text-foreground">Pratinjau Sisi Mahasiswa</span>
        <div className="rounded-xl bg-surface p-5">
          <MarkdownViewer content={markdown} />
        </div>
      </div>
    </div>
  )
}

export const ReadOnlyFrozenMode: Story = () => (
  <Field>
    <FieldLabel id="story-md-frozen-label" htmlFor="story-md-frozen">
      Mode Dibekukan (Baca Saja)
    </FieldLabel>
    <MarkdownEditor
      id="story-md-frozen"
      labelledBy="story-md-frozen-label"
      readOnly
      value={SAMPLE_PROBLEM_MARKDOWN}
    />
  </Field>
)
