import { describe, expect, it } from 'vitest'
import { parseCodeProse, parseInlineCodeSegments } from '@/components/ui/pre/parse-code-prose'

describe('parseInlineCodeSegments', () => {
  it('memisahkan teks biasa dan potongan inline code', () => {
    expect(parseInlineCodeSegments('Periksa kondisi `i < len(nums)-1` pada `sumEven`.')).toEqual([
      { type: 'text', content: 'Periksa kondisi ' },
      { type: 'code', content: 'i < len(nums)-1' },
      { type: 'text', content: ' pada ' },
      { type: 'code', content: 'sumEven' },
      { type: 'text', content: '.' }
    ])
  })

  it('mempertahankan backtick tunggal yang tidak tertutup sebagai teks biasa', () => {
    expect(parseInlineCodeSegments('Gunakan `sumEven tanpa penutup')).toEqual([
      { type: 'text', content: 'Gunakan `sumEven tanpa penutup' }
    ])
  })
})

describe('parseCodeProse', () => {
  it('mengembalikan array kosong untuk input kosong', () => {
    expect(parseCodeProse('   \n\t  ')).toEqual([])
  })

  it('memisahkan paragraf dan fenced code block dengan bahasa', () => {
    const input = [
      'Fungsi `sumEven` berhenti sebelum indeks terakhir:',
      '',
      '```go',
      'for i := 0; i < len(nums); i++ {',
      '  total += nums[i]',
      '}',
      '```',
      '',
      'Uji ulang dengan `[2, 4, 6]`.'
    ].join('\n')

    expect(parseCodeProse(input)).toEqual([
      {
        type: 'paragraph',
        inlines: [
          { type: 'text', content: 'Fungsi ' },
          { type: 'code', content: 'sumEven' },
          { type: 'text', content: ' berhenti sebelum indeks terakhir:' }
        ]
      },
      {
        type: 'code-block',
        language: 'go',
        code: 'for i := 0; i < len(nums); i++ {\n  total += nums[i]\n}'
      },
      {
        type: 'paragraph',
        inlines: [
          { type: 'text', content: 'Uji ulang dengan ' },
          { type: 'code', content: '[2, 4, 6]' },
          { type: 'text', content: '.' }
        ]
      }
    ])
  })

  it('menangani fenced code block yang belum ditutup saat streaming', () => {
    const input = '```java\nint x = 1;'
    expect(parseCodeProse(input)).toEqual([
      {
        type: 'code-block',
        language: 'java',
        code: 'int x = 1;'
      }
    ])
  })
})
