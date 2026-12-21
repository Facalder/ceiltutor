import { apiClient, unwrapApiResponse } from '@/lib/axios'
import type { ApiResponse, OffsetPageDto } from '@/shared/api-contract'
import type {
  AdminConsentProtocolDto,
  AdminTamInstrumentDto,
  ConsentArchiveResultDto,
  CreateConsentProtocolInput,
  CreateTamInstrumentInput,
  FreezeConsentProtocolInput,
  FreezeTamInstrumentInput,
  ListConsentProtocolsQuery,
  ListTamInstrumentsQuery,
  SoftDeleteConsentProtocolInput,
  SoftDeleteTamInstrumentInput,
  TamArchiveResultDto,
  UpdateConsentProtocolInput,
  UpdateTamInstrumentInput
} from '../types'

export async function listConsentProtocols(
  query: Partial<ListConsentProtocolsQuery>,
  signal?: AbortSignal
): Promise<OffsetPageDto<AdminConsentProtocolDto>> {
  const response = await apiClient.get<ApiResponse<OffsetPageDto<AdminConsentProtocolDto>>>(
    '/consent/protocols',
    { params: query, signal }
  )
  return unwrapApiResponse(response.data)
}

export async function getConsentProtocolById(protocolId: string): Promise<AdminConsentProtocolDto> {
  const response = await apiClient.get<ApiResponse<AdminConsentProtocolDto>>(
    `/consent/protocols/${protocolId}`
  )
  return unwrapApiResponse(response.data)
}

export async function createConsentProtocol(
  input: CreateConsentProtocolInput
): Promise<AdminConsentProtocolDto> {
  const response = await apiClient.post<ApiResponse<AdminConsentProtocolDto>>(
    '/consent/protocols',
    input
  )
  return unwrapApiResponse(response.data)
}

export async function updateConsentProtocol(
  protocolId: string,
  input: UpdateConsentProtocolInput
): Promise<AdminConsentProtocolDto> {
  const response = await apiClient.patch<ApiResponse<AdminConsentProtocolDto>>(
    `/consent/protocols/${protocolId}`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function freezeConsentProtocol(
  protocolId: string,
  input: FreezeConsentProtocolInput
): Promise<AdminConsentProtocolDto> {
  const response = await apiClient.post<ApiResponse<AdminConsentProtocolDto>>(
    `/consent/protocols/${protocolId}/freeze`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function softDeleteConsentProtocol(
  protocolId: string,
  input: SoftDeleteConsentProtocolInput
): Promise<ConsentArchiveResultDto> {
  const response = await apiClient.delete<ApiResponse<ConsentArchiveResultDto>>(
    `/consent/protocols/${protocolId}`,
    { data: input }
  )
  return unwrapApiResponse(response.data)
}

export async function listTamInstruments(
  query: Partial<ListTamInstrumentsQuery>,
  signal?: AbortSignal
): Promise<OffsetPageDto<AdminTamInstrumentDto>> {
  const response = await apiClient.get<ApiResponse<OffsetPageDto<AdminTamInstrumentDto>>>(
    '/tam/instruments',
    { params: query, signal }
  )
  return unwrapApiResponse(response.data)
}

export async function getTamInstrumentById(instrumentId: string): Promise<AdminTamInstrumentDto> {
  const response = await apiClient.get<ApiResponse<AdminTamInstrumentDto>>(
    `/tam/instruments/${instrumentId}`
  )
  return unwrapApiResponse(response.data)
}

export async function createTamInstrument(
  input: CreateTamInstrumentInput
): Promise<AdminTamInstrumentDto> {
  const response = await apiClient.post<ApiResponse<AdminTamInstrumentDto>>(
    '/tam/instruments',
    input
  )
  return unwrapApiResponse(response.data)
}

export async function updateTamInstrument(
  instrumentId: string,
  input: UpdateTamInstrumentInput
): Promise<AdminTamInstrumentDto> {
  const response = await apiClient.patch<ApiResponse<AdminTamInstrumentDto>>(
    `/tam/instruments/${instrumentId}`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function freezeTamInstrument(
  instrumentId: string,
  input: FreezeTamInstrumentInput
): Promise<AdminTamInstrumentDto> {
  const response = await apiClient.post<ApiResponse<AdminTamInstrumentDto>>(
    `/tam/instruments/${instrumentId}/freeze`,
    input
  )
  return unwrapApiResponse(response.data)
}

export async function softDeleteTamInstrument(
  instrumentId: string,
  input: SoftDeleteTamInstrumentInput
): Promise<TamArchiveResultDto> {
  const response = await apiClient.delete<ApiResponse<TamArchiveResultDto>>(
    `/tam/instruments/${instrumentId}`,
    { data: input }
  )
  return unwrapApiResponse(response.data)
}
