import type { Story } from '@ladle/react'
import {
  CheckCircleIcon,
  InfoIcon,
  ListMagnifyingGlassIcon,
  WarningCircleIcon,
  WarningIcon,
  XCircleIcon
} from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FormErrorAlert } from '@/components/ui/form'
import { LoadingStatus } from '@/components/ui/loading-status'
import { Spinner } from '@/components/ui/spinner'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@/components/ui/empty'
import { notify } from '@/components/ui/toast'

export default {
  title: 'UI / Umpan Balik dan Status'
}

export const Alerts: Story = () => (
  <div className="flex max-w-2xl flex-col gap-3">
    <Alert>
      <InfoIcon aria-hidden="true" />
      <AlertTitle>Informasi Sesi</AlertTitle>
      <AlertDescription>
        Sesi debugging berlangsung selama 45 menit dan seluruh riwayat tercatat otomatis.
      </AlertDescription>
    </Alert>
    <Alert variant="info">
      <InfoIcon aria-hidden="true" />
      <AlertTitle>Kode Lab Aktif</AlertTitle>
      <AlertDescription>
        Gerbang lab sedang terbuka untuk Pertemuan 1 hingga pukul 15.00 WIB.
      </AlertDescription>
      <AlertAction>
        <Button size="sm">Muat Ulang</Button>
      </AlertAction>
    </Alert>
    <Alert variant="destructive">
      <WarningCircleIcon aria-hidden="true" />
      <AlertTitle>Koneksi Tutor Gagal</AlertTitle>
      <AlertDescription>
        <p>Teks pesan Anda tetap dipertahankan di kotak input. Periksa hal berikut:</p>
        <ul>
          <li>Koneksi jaringan laboratorium</li>
          <li>Status gerbang lab sesi aktif</li>
          <li>Coba kirim ulang pesan ke tutor</li>
        </ul>
      </AlertDescription>
      <AlertAction>
        <Button size="sm" variant="destructive">
          Kirim Ulang
        </Button>
      </AlertAction>
    </Alert>
    <Alert variant="success">
      <CheckCircleIcon aria-hidden="true" />
      <AlertTitle>Kuesioner TAM Tersimpan</AlertTitle>
      <AlertAction>
        <Button size="icon-sm" variant="secondary" aria-label="Tutup pemberitahuan">
          <XCircleIcon />
        </Button>
      </AlertAction>
    </Alert>
    <Alert variant="info">
      <Spinner aria-hidden="true" />
      <AlertTitle>Memproses Langkah Debugging</AlertTitle>
      <AlertDescription>
        Tutor sedang menganalisis riwayat langkah Anda sebelum menyusun petunjuk.
      </AlertDescription>
    </Alert>
    <Alert variant="warning">
      <WarningIcon aria-hidden="true" />
      <AlertTitle>Sesi Terkunci di Perangkat Lain</AlertTitle>
      <AlertDescription>
        Hubungi moderator lab untuk membuka kunci sesi sebelum masuk ulang.
      </AlertDescription>
    </Alert>
    <FormErrorAlert
      title="Verifikasi masuk gagal"
      error="NIM, OTP sesi lab, atau PIN tidak valid."
    />
    <FormErrorAlert
      title="Gangguan sementara pada server"
      error="Sistem sedang mengalami kendala teknis. Silakan coba beberapa saat lagi."
      requestId="req_9f2a1c"
    />
  </div>
)

export const EmptyAndToasts: Story = () => (
  <div className="flex max-w-2xl flex-col gap-6">
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ListMagnifyingGlassIcon aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>Belum ada turn yang perlu dinilai</EmptyTitle>
        <EmptyDescription>
          Semua turn pada filter aktif sudah memiliki rating, atau ubah filter antrean.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline">Reset Filter Antrean</Button>
      </EmptyContent>
    </Empty>

    <div className="flex flex-wrap gap-2">
      <Button
        onClick={() =>
          notify.success('Rating tersimpan', 'Penilaian blind rating berhasil dicatat.')
        }
      >
        Toast Sukses
      </Button>
      <Button
        variant="outline"
        onClick={() => notify.info('Ekspor disiapkan', 'Dataset anonim sedang dipersiapkan.')}
      >
        Toast Info
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          notify.warning('Koneksi melambat', 'Pesan Anda tetap tersimpan di perangkat ini.')
        }
      >
        Toast Peringatan
      </Button>
      <Button
        variant="destructive"
        onClick={() =>
          notify.error('Gagal mengirim pesan', 'Periksa koneksi laboratorium lalu coba ulang.', {
            actionProps: {
              children: 'Coba Lagi',
              onClick: () => notify.info('Mengirim ulang pesan…')
            }
          })
        }
      >
        Toast Error + Aksi
      </Button>
    </div>
  </div>
)

export const LoadingStatusVariants: Story = () => (
  <div className="flex max-w-2xl flex-col gap-4">
    <LoadingStatus status="fetching" indeterminate />
    <LoadingStatus
      status="filtering"
      description="Menyesuaikan daftar protokol berdasarkan kata kunci aktif."
      indeterminate
    />
    <LoadingStatus
      status="exporting"
      description="Menggabungkan turn percakapan ber-label konsensus (RQ1)."
      progress={68}
    />
    <LoadingStatus status="saving" progress={100} />
    <LoadingStatus variant="inline" status="syncing" progress={42} />
    <LoadingStatus variant="card" status="fetching" rows={3} />
  </div>
)
