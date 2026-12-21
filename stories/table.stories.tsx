import * as React from 'react'
import type { Story } from '@ladle/react'
import {
  ArchiveIcon,
  ArrowLeftIcon,
  DownloadSimpleIcon,
  KeyIcon,
  LockOpenIcon
} from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  createDataTableColumnHelper,
  DataTable,
  DataTableColumnHeader,
  DataTableFilterPopover,
  type DataTableMoreAction,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useStagedFilters
} from '@/components/ui/table'
import { toast } from '@/components/ui/toast'

export default {
  title: 'UI / TanStack Table'
}

type LabParticipantRow = {
  id: string
  nim: string
  name: string
  labRoom: string
  language: 'Go' | 'Java'
  turnCount: number
  sessionStatus: 'active' | 'locked' | 'completed'
}

const initialParticipants: LabParticipantRow[] = [
  {
    id: '1',
    nim: '2201020041',
    name: 'Aulia Pratama',
    labRoom: 'Lab RPL A',
    language: 'Go',
    turnCount: 6,
    sessionStatus: 'active'
  },
  {
    id: '2',
    nim: '2201020042',
    name: 'Bima Nugraha',
    labRoom: 'Lab RPL A',
    language: 'Java',
    turnCount: 9,
    sessionStatus: 'completed'
  },
  {
    id: '3',
    nim: '2201020043',
    name: 'Citra Lestari',
    labRoom: 'Lab RPL B',
    language: 'Go',
    turnCount: 4,
    sessionStatus: 'locked'
  },
  {
    id: '4',
    nim: '2201020044',
    name: 'Dimas Saputra',
    labRoom: 'Lab RPL B',
    language: 'Java',
    turnCount: 7,
    sessionStatus: 'active'
  },
  {
    id: '5',
    nim: '2201020045',
    name: 'Eka Wijaya',
    labRoom: 'Lab RPL A',
    language: 'Go',
    turnCount: 5,
    sessionStatus: 'completed'
  },
  {
    id: '6',
    nim: '2201020046',
    name: 'Farah Nadia',
    labRoom: 'Lab RPL C',
    language: 'Java',
    turnCount: 11,
    sessionStatus: 'active'
  },
  {
    id: '7',
    nim: '2201020047',
    name: 'Gilang Ramadhan',
    labRoom: 'Lab RPL C',
    language: 'Go',
    turnCount: 3,
    sessionStatus: 'locked'
  },
  {
    id: '8',
    nim: '2201020048',
    name: 'Hana Kusuma',
    labRoom: 'Lab RPL B',
    language: 'Java',
    turnCount: 8,
    sessionStatus: 'completed'
  }
]

const columnHelper = createDataTableColumnHelper<LabParticipantRow>()

const columns = columnHelper.columns([
  columnHelper.accessor('nim', {
    header: ({ column }) => <DataTableColumnHeader column={column} title="NIM" />,
    cell: (info) => (
      <span className="font-mono tabular-nums" translate="no">
        {info.getValue()}
      </span>
    )
  }),
  columnHelper.accessor('name', {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Nama Mahasiswa" />
  }),
  columnHelper.accessor('labRoom', {
    header: 'Ruang Lab'
  }),
  columnHelper.accessor('language', {
    header: 'Bahasa',
    cell: (info) => <Badge variant="info">{info.getValue()}</Badge>
  }),
  columnHelper.accessor('turnCount', {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Jumlah Turn" />,
    cell: (info) => <span className="tabular-nums">{info.getValue()}</span>
  }),
  columnHelper.accessor('sessionStatus', {
    header: 'Status Sesi',
    cell: (info) => {
      const value = info.getValue()
      if (value === 'active') {
        return (
          <Badge variant="status" dot="success">
            Aktif
          </Badge>
        )
      }
      if (value === 'locked') {
        return (
          <Badge variant="status" dot="warning">
            Terkunci
          </Badge>
        )
      }
      return (
        <Badge variant="status" dot="neutral">
          Selesai
        </Badge>
      )
    }
  })
])

function QuickParticipantEditForm({
  row,
  onSave,
  onCancel
}: {
  row: LabParticipantRow
  onSave: (nextName: string, nextRoom: string) => void
  onCancel: () => void
}) {
  const [name, setName] = React.useState(row.name)
  const [labRoom, setLabRoom] = React.useState(row.labRoom)

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onSave(name.trim() || row.name, labRoom.trim() || row.labRoom)
      }}
      className="flex flex-col gap-4"
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={`edit-name-${row.id}`}>Nama Mahasiswa</FieldLabel>
          <Input
            id={`edit-name-${row.id}`}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`edit-room-${row.id}`}>Ruang Lab</FieldLabel>
          <Input
            id={`edit-room-${row.id}`}
            value={labRoom}
            onChange={(event) => setLabRoom(event.target.value)}
          />
        </Field>
      </FieldGroup>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit">Simpan Perubahan</Button>
      </div>
    </form>
  )
}

export const InteractiveDataTable: Story = () => {
  const [rows, setRows] = React.useState<LabParticipantRow[]>(initialParticipants)
  const [viewMode, setViewMode] = React.useState<'ready' | 'loading' | 'error' | 'empty'>('ready')
  const [formDensity, setFormDensity] = React.useState<'compact' | 'modal' | 'fullpage'>('compact')
  const [showMoreMenu, setShowMoreMenu] = React.useState(true)
  const [activePageRoute, setActivePageRoute] = React.useState<{
    href: string
    row: LabParticipantRow
    intent: 'view' | 'edit'
  } | null>(null)

  if (activePageRoute) {
    return (
      <div className="flex max-w-2xl flex-col gap-4">
        <div>
          <Button variant="outline" size="sm" onClick={() => setActivePageRoute(null)}>
            <ArrowLeftIcon data-icon="inline-start" />
            Kembali ke Tabel
          </Button>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>
              {activePageRoute.intent === 'edit' ? 'Halaman Edit Lengkap' : 'Halaman Detail'}:{' '}
              {activePageRoute.row.name}
            </CardTitle>
            <CardDescription className="font-mono">{activePageRoute.href}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
            <p>
              Karena jumlah field form lebih dari 5, klik kolom atau tombol edit otomatis membuka
              halaman penuh baru alih-alih panel samping.
            </p>
            <p className="font-mono text-foreground" translate="no">
              NIM: {activePageRoute.row.nim} · {activePageRoute.row.labRoom} ·{' '}
              {activePageRoute.row.language}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const extraActions = (row: LabParticipantRow): DataTableMoreAction<LabParticipantRow>[] => {
    if (!showMoreMenu) {
      return []
    }
    return [
      {
        id: 'unlock',
        label: 'Buka Kunci Sesi',
        icon: <LockOpenIcon />,
        disabled: row.sessionStatus !== 'locked',
        onSelect: (target) => {
          setRows((prev) =>
            prev.map((item) =>
              item.id === target.id ? { ...item, sessionStatus: 'active' } : item
            )
          )
          toast.add({
            type: 'success',
            title: 'Sesi dibuka',
            description: `Sesi untuk ${target.name} kembali aktif.`
          })
        }
      },
      {
        id: 'reset-pin',
        label: 'Reset PIN Lab',
        icon: <KeyIcon />,
        onSelect: (target) => {
          toast.add({
            type: 'info',
            title: 'PIN direset',
            description: `Mahasiswa ${target.name} diminta aktivasi PIN baru.`
          })
        }
      }
    ]
  }

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={viewMode === 'ready' ? 'default' : 'outline'}
          onClick={() => setViewMode('ready')}
        >
          Data Normal
        </Button>
        <Button
          size="sm"
          variant={viewMode === 'loading' ? 'default' : 'outline'}
          onClick={() => setViewMode('loading')}
        >
          Loading
        </Button>
        <Button
          size="sm"
          variant={viewMode === 'error' ? 'default' : 'outline'}
          onClick={() => setViewMode('error')}
        >
          Error
        </Button>
        <Button
          size="sm"
          variant={viewMode === 'empty' ? 'default' : 'outline'}
          onClick={() => setViewMode('empty')}
        >
          Kosong
        </Button>
        <Button
          size="sm"
          variant={formDensity === 'compact' ? 'secondary' : 'outline'}
          onClick={() => setFormDensity('compact')}
        >
          Form Ringkas (Panel)
        </Button>
        <Button
          size="sm"
          variant={formDensity === 'modal' ? 'secondary' : 'outline'}
          onClick={() => setFormDensity('modal')}
        >
          Form Ringkas (Modal)
        </Button>
        <Button
          size="sm"
          variant={formDensity === 'fullpage' ? 'secondary' : 'outline'}
          onClick={() => setFormDensity('fullpage')}
        >
          Form Banyak (Page Baru)
        </Button>
        <Button
          size="sm"
          variant={showMoreMenu ? 'secondary' : 'outline'}
          onClick={() => setShowMoreMenu((prev) => !prev)}
        >
          {showMoreMenu ? 'More: Aktif' : 'More: Tidak Ada'}
        </Button>
      </div>

      <DataTable
        data={viewMode === 'empty' ? [] : rows}
        columns={columns}
        getRowId={(row) => row.id}
        pageSize={5}
        pageSizeOptions={[5, 10, 20]}
        enableRowSelection
        columnLabels={{
          nim: 'NIM',
          name: 'Nama Mahasiswa',
          labRoom: 'Ruang Lab',
          language: 'Bahasa',
          turnCount: 'Jumlah Turn',
          sessionStatus: 'Status Sesi'
        }}
        filters={[
          {
            columnId: 'language',
            label: 'Bahasa',
            options: [
              { label: 'Go', value: 'Go' },
              { label: 'Java', value: 'Java' }
            ]
          },
          {
            columnId: 'sessionStatus',
            label: 'Status Sesi',
            options: [
              { label: 'Aktif', value: 'active' },
              { label: 'Terkunci', value: 'locked' },
              { label: 'Selesai', value: 'completed' }
            ]
          }
        ]}
        actions={{
          presentation: formDensity === 'modal' ? 'modal' : 'auto',
          fieldCount: formDensity === 'fullpage' ? 9 : 4,
          getRowLabel: (row) => `${row.name} (${row.nim})`,
          getViewHref: (row) => `/admin/participants/${row.id}`,
          getEditHref: (row) => `/admin/participants/${row.id}/edit`,
          onNavigate: (href, row, intent) => setActivePageRoute({ href, row, intent }),
          moreActions: extraActions,
          bulkActions: [
            {
              id: 'export',
              label: 'Ekspor',
              icon: <DownloadSimpleIcon data-icon="inline-start" />,
              onSelect: (selected) => {
                toast.add({
                  type: 'info',
                  title: 'Ekspor disiapkan',
                  description: `Menyiapkan ekspor untuk ${selected.length} baris terpilih.`
                })
              }
            },
            {
              id: 'archive',
              label: 'Arsipkan',
              icon: <ArchiveIcon data-icon="inline-start" />,
              onSelect: (selected) => {
                const ids = new Set(selected.map((item) => item.id))
                setRows((prev) =>
                  prev.map((item) =>
                    ids.has(item.id) ? { ...item, sessionStatus: 'completed' } : item
                  )
                )
                toast.add({
                  type: 'success',
                  title: 'Sesi diarsipkan',
                  description: `${selected.length} sesi ditandai selesai.`
                })
              }
            }
          ],
          onBulkDelete: (selected) => {
            const ids = new Set(selected.map((item) => item.id))
            setRows((prev) => prev.filter((item) => !ids.has(item.id)))
            toast.add({
              type: 'success',
              title: 'Data massal dihapus',
              description: `${selected.length} baris dihapus dari tabel.`
            })
          },
          renderEditPanel: (row, { close }) => (
            <QuickParticipantEditForm
              row={row}
              onCancel={close}
              onSave={(nextName, nextRoom) => {
                setRows((prev) =>
                  prev.map((item) =>
                    item.id === row.id ? { ...item, name: nextName, labRoom: nextRoom } : item
                  )
                )
                toast.add({
                  type: 'success',
                  title: 'Perubahan tersimpan',
                  description: `Data ${nextName} berhasil diperbarui.`
                })
                close()
              }}
            />
          ),
          onDelete: (row) => {
            setRows((prev) => prev.filter((item) => item.id !== row.id))
            toast.add({
              type: 'success',
              title: 'Data dihapus',
              description: `Baris ${row.name} dihapus dari tabel.`
            })
          }
        }}
        isLoading={viewMode === 'loading'}
        error={
          viewMode === 'error'
            ? 'Koneksi ke server monitor lab terputus. Periksa jaringan dan muat ulang.'
            : null
        }
        onRetry={() => setViewMode('ready')}
        searchPlaceholder="Cari NIM atau nama mahasiswa…"
        emptyTitle="Belum ada sesi mahasiswa aktif"
        emptyDescription="Buka gerbang lab agar mahasiswa dapat memulai sesi debugging."
      />
    </div>
  )
}

export const PrimitiveTable: Story = () => (
  <div className="max-w-2xl overflow-hidden rounded-xl border border-border bg-card">
    <Table>
      <TableCaption>Ringkasan kasus uji soal debugging Go.</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Kasus Uji</TableHead>
          <TableHead>Input</TableHead>
          <TableHead>Expected</TableHead>
          <TableHead>Actual</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell className="font-mono tabular-nums">TC-01</TableCell>
          <TableCell className="font-mono">[2, 4, 6]</TableCell>
          <TableCell className="font-mono">12</TableCell>
          <TableCell className="font-mono text-destructive">10</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </div>
)

const BATCH_LANG_ITEMS = [
  { value: 'all', label: 'Semua Bahasa' },
  { value: 'Go', label: 'Go' },
  { value: 'Java', label: 'Java' }
]

const BATCH_STATUS_ITEMS = [
  { value: 'all', label: 'Semua Status' },
  { value: 'active', label: 'Aktif' },
  { value: 'locked', label: 'Terkunci' },
  { value: 'completed', label: 'Selesai' }
]

export const BatchFilterAndDebouncedSearch: Story = () => {
  const [search, setSearch] = React.useState('')
  const [commitCount, setCommitCount] = React.useState(0)
  const [isFetching, setIsFetching] = React.useState(false)
  const filters = useStagedFilters({
    initialValues: { language: 'all', sessionStatus: 'all' },
    onCommit: () => setCommitCount((prev) => prev + 1)
  })

  const filtered = React.useMemo(
    () =>
      initialParticipants.filter((row) => {
        if (filters.applied.language !== 'all' && row.language !== filters.applied.language) {
          return false
        }
        if (
          filters.applied.sessionStatus !== 'all' &&
          row.sessionStatus !== filters.applied.sessionStatus
        ) {
          return false
        }
        const term = search.trim().toLowerCase()
        if (!term) {
          return true
        }
        return (
          row.nim.toLowerCase().includes(term) ||
          row.name.toLowerCase().includes(term) ||
          row.labRoom.toLowerCase().includes(term)
        )
      }),
    [filters.applied.language, filters.applied.sessionStatus, search]
  )

  return (
    <div className="flex max-w-4xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span data-testid="commit-count">Filter commit: {commitCount}</span>
        <span data-testid="committed-search">Search: {search || '-'}</span>
        <Button size="sm" variant="outline" onClick={() => setIsFetching((prev) => !prev)}>
          {isFetching ? 'Hentikan Simulasi Fetch' : 'Simulasi Fetching'}
        </Button>
      </div>
      <DataTable
        data={filtered}
        columns={columns}
        getRowId={(row) => row.id}
        striped
        isFetching={isFetching}
        searchValue={search}
        onSearchChange={(next) => {
          setSearch(next)
          setCommitCount((prev) => prev + 1)
        }}
        searchPlaceholder="Cari NIM atau nama…"
        hasActiveExternalFilters={filters.activeCount > 0}
        onResetExternalFilters={filters.reset}
        toolbarFilters={
          <DataTableFilterPopover
            activeCount={filters.activeCount}
            isDirty={filters.isDirty}
            title="Filter Peserta"
            onApply={filters.apply}
            onReset={filters.reset}
            onDiscard={filters.discard}
          >
            <Field orientation="vertical">
              <FieldLabel htmlFor="story-filter-lang">Bahasa</FieldLabel>
              <Select
                items={BATCH_LANG_ITEMS}
                value={filters.draft.language}
                onValueChange={(value) => filters.setDraftField('language', value ?? 'all')}
              >
                <SelectTrigger id="story-filter-lang" className="w-full" aria-label="Filter bahasa">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BATCH_LANG_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field orientation="vertical">
              <FieldLabel htmlFor="story-filter-status">Status Sesi</FieldLabel>
              <Select
                items={BATCH_STATUS_ITEMS}
                value={filters.draft.sessionStatus}
                onValueChange={(value) => filters.setDraftField('sessionStatus', value ?? 'all')}
              >
                <SelectTrigger
                  id="story-filter-status"
                  className="w-full"
                  aria-label="Filter status"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BATCH_STATUS_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </DataTableFilterPopover>
        }
      />
    </div>
  )
}
