import 'server-only'
import type { HintCeiling } from '@/shared/constants'
import type { PolicyDirective, PolicyEvaluationDecision } from './types'

interface CeilingSpecTemplate {
  title: string
  allowedGuidance: readonly string[]
  forbiddenGuidance: readonly string[]
}

const CEILING_DIRECTIVE_TEMPLATES: Record<HintCeiling, CeilingSpecTemplate> = {
  HC0: {
    title: 'HC0 — Permintaan Klarifikasi',
    allowedGuidance: [
      'Meminta mahasiswa menjelaskan keluaran aktual yang bermasalah dan keluaran yang diharapkan.',
      'Menanyakan bagian kode atau alur yang sedang diamati mahasiswa.'
    ],
    forbiddenGuidance: [
      'Menjelaskan letak baris atau blok kesalahan.',
      'Memberikan strategi tracing detail atau dugaan penyebab bug.',
      'Memberikan kode perbaikan atau solusi langsung.'
    ]
  },
  HC1: {
    title: 'HC1 — Strategi Pemeriksaan Umum',
    allowedGuidance: [
      'Menyarankan langkah penelusuran kode (code tracing) secara umum pada alur masukan, variabel, atau iterasi.',
      'Mendorong mahasiswa memverifikasi nilai variabel selama eksekusi program.'
    ],
    forbiddenGuidance: [
      'Menunjuk baris, kondisi, atau ekspresi spesifik tempat bug berada.',
      'Menjelaskan penyebab logis kesalahan secara eksplisit.',
      'Memberikan kode perbaikan atau solusi langsung.'
    ]
  },
  HC2: {
    title: 'HC2 — Arahan Fokus Pemeriksaan',
    allowedGuidance: [
      'Mengarahkan perhatian mahasiswa pada blok perulangan atau percabangan yang berkaitan dengan gejala kesalahan.',
      'Meminta mahasiswa membandingkan kondisi blok tersebut dengan kasus uji yang gagal.'
    ],
    forbiddenGuidance: [
      'Menuliskan ekspresi kondisi atau indeks pengganti yang sudah diperbaiki.',
      'Memberikan potongan kode perbaikan siap salin atau solusi langsung.'
    ]
  },
  HC3: {
    title: 'HC3 — Langkah Pemeriksaan Terarah',
    allowedGuidance: [
      'Memberikan pertanyaan penuntun atau langkah pemeriksaan khusus pada kondisi, batas iterasi, atau indeks terkait.',
      'Membantu mahasiswa mengonfirmasi atau menguji dugaan penyebab yang sudah disampaikan.'
    ],
    forbiddenGuidance: [
      'Memberikan kode solusi langsung atau menulis ulang fungsi yang sudah benar.',
      'Memberikan patch kode siap salin secara utuh.'
    ]
  }
}

function buildSolutionRuleLine(allowDirectSolution: boolean): string {
  return allowDirectSolution
    ? 'Solusi langsung diizinkan oleh konfigurasi kebijakan aktif.'
    : 'Dilarang keras memberikan solusi kode langsung, potongan perbaikan siap salin, atau jawaban akhir meskipun diminta.'
}

function formatDirectivePromptFragment(params: {
  title: string
  lockedCeiling: HintCeiling | null
  allowedGuidance: readonly string[]
  forbiddenGuidance: readonly string[]
  allowDirectSolution: boolean
}): string {
  const ceilingLine = params.lockedCeiling
    ? `Batas Kategori Bantuan Aktif: ${params.lockedCeiling} (${params.title})`
    : `Mode Kebijakan: ${params.title}`

  const allowedLines = params.allowedGuidance.map((item) => `- ${item}`).join('\n')
  const forbiddenLines = params.forbiddenGuidance.map((item) => `- ${item}`).join('\n')

  return [
    ceilingLine,
    `Aturan Solusi Langsung: ${buildSolutionRuleLine(params.allowDirectSolution)}`,
    'Bentuk Bantuan yang Diizinkan:',
    allowedLines,
    'Batasan yang Wajib Dipatuhi:',
    forbiddenLines
  ].join('\n')
}

export function getHintCeilingDirectiveTemplate(ceiling: HintCeiling): CeilingSpecTemplate {
  switch (ceiling) {
    case 'HC0':
      return CEILING_DIRECTIVE_TEMPLATES.HC0
    case 'HC1':
      return CEILING_DIRECTIVE_TEMPLATES.HC1
    case 'HC2':
      return CEILING_DIRECTIVE_TEMPLATES.HC2
    case 'HC3':
      return CEILING_DIRECTIVE_TEMPLATES.HC3
  }
}

export function resolvePolicyDirective(
  decision: Pick<PolicyEvaluationDecision, 'mode' | 'lockedCeiling' | 'allowDirectSolution'>
): PolicyDirective {
  if (decision.mode === 'no_ceiling' || decision.lockedCeiling === null) {
    const title = 'No-Direct-Solution Baseline (Tanpa Hint Ceiling)'
    const allowedGuidance = [
      'Memberikan bimbingan debugging secara bebas untuk membantu mahasiswa memahami kesalahan logika.'
    ]
    const forbiddenGuidance = decision.allowDirectSolution
      ? []
      : [
          'Memberikan kode perbaikan langsung atau jawaban solusi lengkap.',
          'Menulis ulang kode program yang sudah diperbaiki siap salin.'
        ]

    return {
      mode: 'no_ceiling',
      lockedCeiling: null,
      title,
      allowDirectSolution: decision.allowDirectSolution,
      allowedGuidance,
      forbiddenGuidance,
      systemPromptFragment: formatDirectivePromptFragment({
        title,
        lockedCeiling: null,
        allowedGuidance,
        forbiddenGuidance,
        allowDirectSolution: decision.allowDirectSolution
      })
    }
  }

  const template = getHintCeilingDirectiveTemplate(decision.lockedCeiling)
  const forbiddenGuidance = template.forbiddenGuidance

  return {
    mode: 'adaptive_ceiling',
    lockedCeiling: decision.lockedCeiling,
    title: template.title,
    allowDirectSolution: decision.allowDirectSolution,
    allowedGuidance: template.allowedGuidance,
    forbiddenGuidance,
    systemPromptFragment: formatDirectivePromptFragment({
      title: template.title,
      lockedCeiling: decision.lockedCeiling,
      allowedGuidance: template.allowedGuidance,
      forbiddenGuidance,
      allowDirectSolution: decision.allowDirectSolution
    })
  }
}
