import type { AdminTamInstrumentDto } from '../../types'
import type { TamQuestionFormItem } from './instruments-ui.types'

export const DEFAULT_TAM_SCALE_LABELS = JSON.stringify(
  { '1': 'Sangat Tidak Setuju', '4': 'Netral', '7': 'Sangat Setuju' },
  null,
  2
)

export function getInitialTamQuestions(instrument?: AdminTamInstrumentDto): TamQuestionFormItem[] {
  if (!instrument) {
    return [
      {
        construct: 'PU',
        itemCode: 'PU1',
        promptText: 'Tutor membantu saya menemukan penyebab bug dengan lebih terarah.',
        displayOrder: 1,
        isRequired: true
      }
    ]
  }
  return instrument.questions.map((q) => ({
    construct: q.construct,
    itemCode: q.itemCode,
    promptText: q.promptText,
    displayOrder: q.displayOrder,
    isRequired: q.isRequired
  }))
}

export function getInitialTamState(instrument?: AdminTamInstrumentDto) {
  return {
    version: instrument?.version ?? 'tam-v1',
    title: instrument?.title ?? '',
    description: instrument?.description ?? '',
    scaleMin: instrument ? String(instrument.scaleMin) : '1',
    scaleMax: instrument ? String(instrument.scaleMax) : '7',
    scaleLabelsJson: instrument
      ? JSON.stringify(instrument.scaleLabels, null, 2)
      : DEFAULT_TAM_SCALE_LABELS,
    questions: getInitialTamQuestions(instrument),
    isActive: instrument?.isActive ?? true
  }
}

export function buildTamSubmitPayload(values: ReturnType<typeof getInitialTamState>) {
  try {
    const scaleLabels = JSON.parse(values.scaleLabelsJson) as Record<string, string>
    return {
      invalidLabels: false,
      payload: {
        version: values.version.trim(),
        title: values.title.trim(),
        description: values.description.trim() || null,
        scaleMin: Number(values.scaleMin),
        scaleMax: Number(values.scaleMax),
        scaleLabels,
        isActive: values.isActive,
        questions: values.questions.map((q) => ({
          ...q,
          itemCode: q.itemCode.trim().toUpperCase(),
          promptText: q.promptText.trim()
        }))
      }
    }
  } catch {
    return { invalidLabels: true, payload: null }
  }
}
