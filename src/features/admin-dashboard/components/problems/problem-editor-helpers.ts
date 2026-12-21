import type { ProblemMetadataValues } from '../../admin-ui.types'
import type { AdminProblemDto, ProblemTestCaseInput } from '../../types'

export const INITIAL_PROBLEM_METADATA: ProblemMetadataValues = {
  code: '',
  version: 'v1.0.0',
  title: '',
  language: 'go',
  meetingNumber: '1',
  topic: '',
  bugCategory: '',
  description: '',
  referenceFaultLocation: '',
  isActive: true
}

export function mapProblemToMetadata(problem: AdminProblemDto): ProblemMetadataValues {
  return {
    code: problem.code,
    version: problem.version,
    title: problem.title,
    language: problem.language,
    meetingNumber: String(problem.meetingNumber),
    topic: problem.topic,
    bugCategory: problem.bugCategory,
    description: problem.description,
    referenceFaultLocation: problem.referenceFaultLocation,
    isActive: problem.isActive
  }
}

export function getInitialProblemState(problem?: AdminProblemDto) {
  return {
    metadata: problem ? mapProblemToMetadata(problem) : INITIAL_PROBLEM_METADATA,
    starterCode: problem?.starterCode ?? '',
    referenceSolution: problem?.referenceSolution ?? '',
    testCases:
      problem && problem.testCases.length > 0
        ? problem.testCases
        : [{ input: '', expectedOutput: '', actualOutput: '' }]
  }
}

export function buildProblemSubmitPayload(
  state: ReturnType<typeof getInitialProblemState>,
  asDraft: boolean
) {
  const nextMeta = asDraft ? { ...state.metadata, isActive: false } : state.metadata
  const snapshot = { ...state, metadata: nextMeta }
  return {
    snapshot,
    payload: buildProblemPayload(
      nextMeta,
      state.starterCode,
      state.referenceSolution,
      state.testCases
    )
  }
}

export function buildProblemPayload(
  metadata: ProblemMetadataValues,
  starterCode: string,
  referenceSolution: string,
  testCases: ProblemTestCaseInput[]
) {
  return {
    code: metadata.code.trim().toUpperCase(),
    version: metadata.version.trim(),
    title: metadata.title.trim(),
    language: metadata.language,
    meetingNumber: Number(metadata.meetingNumber),
    topic: metadata.topic.trim(),
    bugCategory: metadata.bugCategory.trim(),
    description: metadata.description,
    starterCode,
    testCases,
    referenceFaultLocation: metadata.referenceFaultLocation.trim(),
    referenceSolution,
    isActive: metadata.isActive
  }
}
