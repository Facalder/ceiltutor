'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { PlusCircleIcon } from '@phosphor-icons/react'
import { WorkspacePageContainer, WorkspacePageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { DataTable } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { notify } from '@/components/ui/toast'
import { usePersistedState } from '@/hooks/use-persisted-state'
import { normalizeApiError } from '@/shared/api-error'

const BINDING_SCOPE_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Cakupan' },
  { value: 'global', label: 'Global' },
  { value: 'cohort', label: 'Cohort' },
  { value: 'session', label: 'Sesi Lab' }
]
import { useConfigBindingsQuery, usePolicyConfigsQuery } from '../../hooks/use-admin-configs'
import type { ConfigBindingDto, ConfigsTabValue, PolicyConfigDto } from '../../types'
import { ConfigsActionDialogs } from './configs-action-dialogs'
import {
  ADMIN_BINDING_COLUMNS,
  ADMIN_POLICY_COLUMNS,
  buildPolicyMoreActions
} from './configs-columns'
import { PolicySimulatorPanel } from './policy-simulator-panel'

function parseTab(raw: string | null): ConfigsTabValue {
  if (raw === 'bindings' || raw === 'simulator') {
    return raw
  }
  return 'policies'
}

export function ConfigsHubView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const activeTab = parseTab(searchParams.get('tab'))

  const [policyPage, setPolicyPage] = React.useState(1)
  const [policyLimit, setPolicyLimit] = usePersistedState('admin:configs:policy-limit', 20)
  const [policySearch, setPolicySearch] = usePersistedState('admin:configs:policy-search', '')

  const [bindingPage, setBindingPage] = React.useState(1)
  const [bindingLimit, setBindingLimit] = usePersistedState('admin:configs:binding-limit', 20)
  const [bindingScopeFilter, setBindingScopeFilter] = usePersistedState(
    'admin:configs:binding-scope',
    'all'
  )

  const [freezeTarget, setFreezeTarget] = React.useState<PolicyConfigDto | null>(null)
  const [deletePolicyTarget, setDeletePolicyTarget] = React.useState<PolicyConfigDto | null>(null)
  const [deleteBindingTarget, setDeleteBindingTarget] = React.useState<ConfigBindingDto | null>(
    null
  )

  const policiesQuery = usePolicyConfigsQuery(
    {
      page: policyPage,
      limit: policyLimit,
      search: policySearch.trim() || undefined
    },
    { enabled: activeTab === 'policies' }
  )
  const bindingsQuery = useConfigBindingsQuery(
    {
      page: bindingPage,
      limit: bindingLimit,
      scopeType:
        bindingScopeFilter === 'all'
          ? undefined
          : (bindingScopeFilter as 'global' | 'cohort' | 'session')
    },
    { enabled: activeTab === 'bindings' }
  )

  const handleTabChange = (next: string) => {
    const tab = parseTab(next)
    router.replace(`/dashboard/admin/configs?tab=${tab}`, { scroll: false })
  }

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        title="Policy Hint Ceiling dan Binding"
        description="Kelola aturan deterministik HC0-HC3, ikat konfigurasi ke cohort/sesi lab, dan uji keputusan policy di simulator."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'bindings' ? (
              <Button
                nativeButton={false}
                render={<Link href="/dashboard/admin/configs/bindings/new" />}
              >
                <PlusCircleIcon data-icon="inline-start" aria-hidden="true" />
                Buat Binding Baru
              </Button>
            ) : (
              <Button
                nativeButton={false}
                render={<Link href="/dashboard/admin/configs/policies/new" />}
              >
                <PlusCircleIcon data-icon="inline-start" aria-hidden="true" />
                Buat Policy Baru
              </Button>
            )}
          </div>
        }
      />

      <Tabs value={activeTab} onValueChange={handleTabChange} className="gap-4">
        <TabsList>
          <TabsTrigger value="policies">Daftar Policy</TabsTrigger>
          <TabsTrigger value="bindings">Config Binding</TabsTrigger>
          <TabsTrigger value="simulator">Simulator Policy</TabsTrigger>
        </TabsList>

        <TabsContent value="policies">
          <DataTable
            persistenceKey="admin:configs:policies"
            data={policiesQuery.data?.items ?? []}
            columns={ADMIN_POLICY_COLUMNS}
            getRowId={(row) => row.id}
            striped
            isLoading={policiesQuery.isPending}
            isFetching={policiesQuery.isFetching}
            error={policiesQuery.isError ? normalizeApiError(policiesQuery.error).message : null}
            onRetry={() => void policiesQuery.refetch()}
            searchValue={policySearch}
            onSearchChange={(value) => {
              setPolicySearch(value)
              setPolicyPage(1)
            }}
            searchPlaceholder="Cari versi atau nama policy…"
            actions={{
              getRowLabel: (row) => row.version,
              onEdit: (row) => router.push(`/dashboard/admin/configs/policies/${row.id}`),
              onDelete: (row) => {
                if (row.isFrozen) {
                  notify.error('Policy dibekukan', 'Policy yang dibekukan tidak dapat diarsipkan.')
                  return
                }
                setDeletePolicyTarget(row)
              },
              moreActions: (row) => buildPolicyMoreActions(row, (target) => setFreezeTarget(target))
            }}
            paginationConfig={{
              mode: 'offset',
              page: policiesQuery.data?.page ?? policyPage,
              pageSize: policiesQuery.data?.limit ?? policyLimit,
              totalRows: policiesQuery.data?.total ?? 0,
              totalPages: policiesQuery.data?.totalPages ?? 1,
              onPageChange: setPolicyPage,
              onPageSizeChange: (nextSize) => {
                setPolicyLimit(nextSize)
                setPolicyPage(1)
              }
            }}
            emptyTitle="Belum ada policy tersimpan"
            emptyDescription="Buat versi policy baru untuk mengatur aturan penentuan Hint Ceiling."
          />
        </TabsContent>

        <TabsContent value="bindings">
          <DataTable
            persistenceKey="admin:configs:bindings"
            data={bindingsQuery.data?.items ?? []}
            columns={ADMIN_BINDING_COLUMNS}
            getRowId={(row) => row.id}
            striped
            isLoading={bindingsQuery.isPending}
            isFetching={bindingsQuery.isFetching}
            error={bindingsQuery.isError ? normalizeApiError(bindingsQuery.error).message : null}
            onRetry={() => void bindingsQuery.refetch()}
            enableSearch={false}
            hasActiveExternalFilters={bindingScopeFilter !== 'all'}
            onResetExternalFilters={() => {
              setBindingScopeFilter('all')
              setBindingPage(1)
            }}
            toolbarFilters={
              <div className="min-w-0 sm:flex-1 lg:flex-none">
                <Select
                  name="bindingScopeFilter"
                  items={BINDING_SCOPE_FILTER_ITEMS}
                  value={bindingScopeFilter}
                  onValueChange={(value) => {
                    setBindingScopeFilter(value ?? 'all')
                    setBindingPage(1)
                  }}
                >
                  <SelectTrigger className="w-full lg:w-44" aria-label="Filter cakupan binding">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {BINDING_SCOPE_FILTER_ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            }
            actions={{
              getRowLabel: (row) => row.name,
              onEdit: (row) => router.push(`/dashboard/admin/configs/bindings/${row.id}`),
              onDelete: (row) => setDeleteBindingTarget(row)
            }}
            paginationConfig={{
              mode: 'offset',
              page: bindingsQuery.data?.page ?? bindingPage,
              pageSize: bindingsQuery.data?.limit ?? bindingLimit,
              totalRows: bindingsQuery.data?.total ?? 0,
              totalPages: bindingsQuery.data?.totalPages ?? 1,
              onPageChange: setBindingPage,
              onPageSizeChange: (nextSize) => {
                setBindingLimit(nextSize)
                setBindingPage(1)
              }
            }}
            emptyTitle="Belum ada binding konfigurasi"
            emptyDescription="Buat binding baru untuk memetakan versi policy, prompt, LLM, dan instrumen."
          />
        </TabsContent>

        <TabsContent value="simulator">
          <PolicySimulatorPanel />
        </TabsContent>
      </Tabs>

      <ConfigsActionDialogs
        freezeTarget={freezeTarget}
        setFreezeTarget={setFreezeTarget}
        deletePolicyTarget={deletePolicyTarget}
        setDeletePolicyTarget={setDeletePolicyTarget}
        deleteBindingTarget={deleteBindingTarget}
        setDeleteBindingTarget={setDeleteBindingTarget}
      />
    </WorkspacePageContainer>
  )
}
