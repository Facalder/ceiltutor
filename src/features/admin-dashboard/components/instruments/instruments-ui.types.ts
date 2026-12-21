import type { TamConstruct } from '../../types'

export interface TamQuestionFormItem {
  construct: TamConstruct
  itemCode: string
  promptText: string
  displayOrder: number
  isRequired: boolean
}
