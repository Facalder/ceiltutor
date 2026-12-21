import { ArrowLeftIcon } from '@phosphor-icons/react/ssr'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = {
  title: 'Syarat dan Ketentuan | CeilTutor',
  description: 'Ketentuan penggunaan platform tutor debugging praktikum CeilTutor.'
}

export default function TermsPage() {
  return (
    <main className="app-container py-8 sm:py-12">
      <article className="reading-container flex flex-col gap-8">
        <div>
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/login" />}
            className="-ml-2.5 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeftIcon
              color="var(--primary)"
              weight="duotone"
              data-icon="inline-start"
              aria-hidden="true"
            />
            <span>Kembali ke Halaman Masuk</span>
          </Button>
        </div>

        <header className="flex flex-col gap-2">
          <h1 className="type-page-title">Syarat dan Ketentuan Penggunaan CeilTutor</h1>
          <p className="type-body-sm text-muted-foreground">
            Ketentuan ini mengatur akses dan penggunaan sistem tutor debugging selama kegiatan
            praktikum serta studi evaluasi pembelajaran di laboratorium.
          </p>
        </header>

        <section className="flex flex-col gap-2">
          <h2 className="type-card-title">Akses Sesi dan Kredensial Peserta</h2>
          <p className="type-body-sm text-muted-foreground">
            Peserta masuk menggunakan NIM terdaftar, OTP sesi lab aktif dari pengawas, serta PIN
            pribadi 6 digit. Demi menjaga validitas sesi, satu akun hanya dapat aktif pada satu
            perangkat dalam satu waktu. Hubungi moderator lab bila Anda perlu berpindah komputer
            atau mereset PIN.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="type-card-title">Kerahasiaan Perangkat Bersama</h2>
          <p className="type-body-sm text-muted-foreground">
            Jangan membagikan PIN pribadi maupun kode OTP kepada orang lain. Setelah menyelesaikan
            sesi pada komputer laboratorium bersama, selalu gunakan tombol Keluar agar sesi aktif
            ditutup dan draf kerja pada tab peramban terhapus.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="type-card-title">Pencatatan Riset dan Anonimisasi Data</h2>
          <p className="type-body-sm text-muted-foreground">
            Interaksi debugging, catatan aktivitas belajar, dan jawaban kuesioner disimpan untuk
            keperluan evaluasi sistem pembelajaran. Identitas pribadi (nama dan NIM) dipisahkan
            sebelum data dianalisis oleh penilai maupun peneliti, sesuai lembar persetujuan
            (informed consent) yang Anda tinjau setelah masuk.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="type-card-title">Etika Penggunaan Layanan</h2>
          <p className="type-body-sm text-muted-foreground">
            Gunakan tutor debugging secara wajar untuk menyelesaikan soal praktikum Go dan Java yang
            ditugaskan. Dilarang menyalahgunakan akses, mengirim permintaan otomatis secara massal,
            atau mencoba memanipulasi respons sistem di luar konteks pembelajaran.
          </p>
        </section>
      </article>
    </main>
  )
}
