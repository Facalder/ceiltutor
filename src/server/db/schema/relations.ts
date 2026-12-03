import 'server-only'
import { relations } from 'drizzle-orm'
import { account } from './account'
import { activityEvents } from './activity-events'
import { auditLogs } from './audit-logs'
import { blindRatings } from './blind-ratings'
import { chatTurns } from './chat-turns'
import { configBindings } from './config-bindings'
import { consentProtocols } from './consent-protocols'
import { consentRecords } from './consent-records'
import { labSessions } from './lab-sessions'
import { llmCallLogs } from './llm-call-logs'
import { llmConfigs } from './llm-configs'
import { participantCredentials } from './participant-credentials'
import { policyConfigs } from './policy-configs'
import { problems } from './problems'
import { promptConfigs } from './prompt-configs'
import { rbacPermissions } from './rbac-permissions'
import { rbacRolePermissions } from './rbac-role-permissions'
import { rbacRoles } from './rbac-roles'
import { session } from './session'
import { sessionAccessLogs } from './session-access-logs'
import { softDeleteArchives } from './soft-delete-archives'
import { tamInstruments } from './tam-instruments'
import { tamItemScores } from './tam-item-scores'
import { tamQuestions } from './tam-questions'
import { tamResponses } from './tam-responses'
import { turnConsensusRatings } from './turn-consensus-ratings'
import { tutorSessions } from './tutor-sessions'
import { user } from './user'
import { userRoleAssignments } from './user-role-assignments'

export const userRelations = relations(user, ({ one, many }) => ({
  sessions: many(session, { relationName: 'sessionOwner' }),
  sessionAccessLogs: many(sessionAccessLogs, { relationName: 'sessionAccessActor' }),
  accounts: many(account),
  participantCredential: one(participantCredentials, {
    fields: [user.id],
    references: [participantCredentials.userId],
    relationName: 'participantCredentialOwner'
  }),
  roleAssignments: many(userRoleAssignments, { relationName: 'userRoleTarget' }),
  consentRecords: many(consentRecords),
  tutorSessions: many(tutorSessions),
  blindRatings: many(blindRatings, { relationName: 'raterRatings' }),
  tamResponses: many(tamResponses),
  auditLogs: many(auditLogs),
  activityEvents: many(activityEvents)
}))

export const sessionRelations = relations(session, ({ one, many }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
    relationName: 'sessionOwner'
  }),
  labSession: one(labSessions, {
    fields: [session.labSessionId],
    references: [labSessions.id]
  }),
  accessLogs: many(sessionAccessLogs)
}))

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] })
}))

export const participantCredentialsRelations = relations(participantCredentials, ({ one }) => ({
  user: one(user, {
    fields: [participantCredentials.userId],
    references: [user.id],
    relationName: 'participantCredentialOwner'
  })
}))

export const rbacRolesRelations = relations(rbacRoles, ({ many }) => ({
  rolePermissions: many(rbacRolePermissions),
  userAssignments: many(userRoleAssignments)
}))

export const rbacPermissionsRelations = relations(rbacPermissions, ({ many }) => ({
  rolePermissions: many(rbacRolePermissions)
}))

export const rbacRolePermissionsRelations = relations(rbacRolePermissions, ({ one }) => ({
  role: one(rbacRoles, { fields: [rbacRolePermissions.roleId], references: [rbacRoles.id] }),
  permission: one(rbacPermissions, {
    fields: [rbacRolePermissions.permissionId],
    references: [rbacPermissions.id]
  })
}))

export const userRoleAssignmentsRelations = relations(userRoleAssignments, ({ one }) => ({
  user: one(user, {
    fields: [userRoleAssignments.userId],
    references: [user.id],
    relationName: 'userRoleTarget'
  }),
  role: one(rbacRoles, { fields: [userRoleAssignments.roleId], references: [rbacRoles.id] })
}))

export const problemsRelations = relations(problems, ({ many }) => ({
  tutorSessions: many(tutorSessions)
}))

export const policyConfigsRelations = relations(policyConfigs, ({ many }) => ({
  tutorSessions: many(tutorSessions),
  configBindings: many(configBindings)
}))

export const llmConfigsRelations = relations(llmConfigs, ({ many }) => ({
  defaultPromptConfigs: many(promptConfigs),
  chatTurns: many(chatTurns),
  llmCallLogs: many(llmCallLogs),
  configBindings: many(configBindings)
}))

export const promptConfigsRelations = relations(promptConfigs, ({ one, many }) => ({
  defaultLlmConfig: one(llmConfigs, {
    fields: [promptConfigs.defaultLlmConfigId],
    references: [llmConfigs.id]
  }),
  tutorSessions: many(tutorSessions),
  chatTurns: many(chatTurns),
  llmCallLogs: many(llmCallLogs),
  configBindings: many(configBindings)
}))

export const consentProtocolsRelations = relations(consentProtocols, ({ many }) => ({
  consentRecords: many(consentRecords),
  configBindings: many(configBindings)
}))

export const consentRecordsRelations = relations(consentRecords, ({ one }) => ({
  user: one(user, { fields: [consentRecords.userId], references: [user.id] }),
  consentProtocol: one(consentProtocols, {
    fields: [consentRecords.consentProtocolId],
    references: [consentProtocols.id]
  })
}))

export const labSessionsRelations = relations(labSessions, ({ many }) => ({
  tutorSessions: many(tutorSessions),
  sessions: many(session),
  accessLogs: many(sessionAccessLogs)
}))

export const configBindingsRelations = relations(configBindings, ({ one }) => ({
  policyConfig: one(policyConfigs, {
    fields: [configBindings.policyConfigId],
    references: [policyConfigs.id]
  }),
  promptConfig: one(promptConfigs, {
    fields: [configBindings.promptConfigId],
    references: [promptConfigs.id]
  }),
  llmConfig: one(llmConfigs, {
    fields: [configBindings.llmConfigId],
    references: [llmConfigs.id]
  }),
  tamInstrument: one(tamInstruments, {
    fields: [configBindings.tamInstrumentId],
    references: [tamInstruments.id]
  }),
  consentProtocol: one(consentProtocols, {
    fields: [configBindings.consentProtocolId],
    references: [consentProtocols.id]
  })
}))

export const tutorSessionsRelations = relations(tutorSessions, ({ one, many }) => ({
  user: one(user, { fields: [tutorSessions.userId], references: [user.id] }),
  problem: one(problems, { fields: [tutorSessions.problemId], references: [problems.id] }),
  labSession: one(labSessions, {
    fields: [tutorSessions.labSessionId],
    references: [labSessions.id]
  }),
  policyConfig: one(policyConfigs, {
    fields: [tutorSessions.policyConfigId],
    references: [policyConfigs.id]
  }),
  promptConfig: one(promptConfigs, {
    fields: [tutorSessions.promptConfigId],
    references: [promptConfigs.id]
  }),
  chatTurns: many(chatTurns),
  llmCallLogs: many(llmCallLogs),
  activityEvents: many(activityEvents)
}))

export const chatTurnsRelations = relations(chatTurns, ({ one, many }) => ({
  session: one(tutorSessions, { fields: [chatTurns.sessionId], references: [tutorSessions.id] }),
  promptConfig: one(promptConfigs, {
    fields: [chatTurns.promptConfigId],
    references: [promptConfigs.id]
  }),
  llmConfig: one(llmConfigs, { fields: [chatTurns.llmConfigId], references: [llmConfigs.id] }),
  blindRatings: many(blindRatings),
  consensusRating: one(turnConsensusRatings, {
    fields: [chatTurns.id],
    references: [turnConsensusRatings.turnId]
  }),
  llmCallLogs: many(llmCallLogs)
}))

export const blindRatingsRelations = relations(blindRatings, ({ one }) => ({
  turn: one(chatTurns, { fields: [blindRatings.turnId], references: [chatTurns.id] }),
  rater: one(user, {
    fields: [blindRatings.raterId],
    references: [user.id],
    relationName: 'raterRatings'
  })
}))

export const turnConsensusRatingsRelations = relations(turnConsensusRatings, ({ one }) => ({
  turn: one(chatTurns, {
    fields: [turnConsensusRatings.turnId],
    references: [chatTurns.id]
  })
}))

export const tamInstrumentsRelations = relations(tamInstruments, ({ many }) => ({
  questions: many(tamQuestions),
  responses: many(tamResponses),
  configBindings: many(configBindings)
}))

export const tamQuestionsRelations = relations(tamQuestions, ({ one, many }) => ({
  instrument: one(tamInstruments, {
    fields: [tamQuestions.instrumentId],
    references: [tamInstruments.id]
  }),
  itemScores: many(tamItemScores)
}))

export const tamResponsesRelations = relations(tamResponses, ({ one, many }) => ({
  user: one(user, { fields: [tamResponses.userId], references: [user.id] }),
  instrument: one(tamInstruments, {
    fields: [tamResponses.instrumentId],
    references: [tamInstruments.id]
  }),
  itemScores: many(tamItemScores)
}))

export const tamItemScoresRelations = relations(tamItemScores, ({ one }) => ({
  response: one(tamResponses, {
    fields: [tamItemScores.tamResponseId],
    references: [tamResponses.id]
  }),
  question: one(tamQuestions, {
    fields: [tamItemScores.questionId],
    references: [tamQuestions.id]
  })
}))

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  actor: one(user, { fields: [auditLogs.actorId], references: [user.id] })
}))

export const llmCallLogsRelations = relations(llmCallLogs, ({ one }) => ({
  session: one(tutorSessions, { fields: [llmCallLogs.sessionId], references: [tutorSessions.id] }),
  turn: one(chatTurns, { fields: [llmCallLogs.turnId], references: [chatTurns.id] }),
  promptConfig: one(promptConfigs, {
    fields: [llmCallLogs.promptConfigId],
    references: [promptConfigs.id]
  }),
  llmConfig: one(llmConfigs, { fields: [llmCallLogs.llmConfigId], references: [llmConfigs.id] })
}))

export const activityEventsRelations = relations(activityEvents, ({ one }) => ({
  user: one(user, { fields: [activityEvents.userId], references: [user.id] }),
  session: one(tutorSessions, {
    fields: [activityEvents.sessionId],
    references: [tutorSessions.id]
  })
}))

export const softDeleteArchivesRelations = relations(softDeleteArchives, ({ one }) => ({
  deletedByUser: one(user, {
    fields: [softDeleteArchives.deletedBy],
    references: [user.id]
  })
}))

export const sessionAccessLogsRelations = relations(sessionAccessLogs, ({ one }) => ({
  user: one(user, {
    fields: [sessionAccessLogs.userId],
    references: [user.id],
    relationName: 'sessionAccessActor'
  }),
  session: one(session, {
    fields: [sessionAccessLogs.sessionId],
    references: [session.id]
  }),
  labSession: one(labSessions, {
    fields: [sessionAccessLogs.labSessionId],
    references: [labSessions.id]
  })
}))
