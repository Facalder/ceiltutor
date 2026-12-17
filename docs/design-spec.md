# Design Spec — CeilTutor (Single Source of Truth)

Dokumen ini adalah **single source of truth** untuk seluruh keputusan desain UI, UX, layout responsif, tipografi, warna, gerak, dan komponen pada platform **CeilTutor**.
Semua kode UI (`src/app/**/*.css`, `src/app/**/page.tsx`, `src/app/**/layout.tsx`, `src/components/ui/**`, `src/features/*/components/**`, `stories/**`) wajib mematuhi dokumen ini, [antislop-ai.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/antislop-ai.md), serta aturan arsitektur kode di [AGENTS.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/AGENTS.md).

---

## 1. Identitas & Filosofi Desain: _Grok-Inspired Academic Workbench (Tailwind Blue)_

CeilTutor adalah **platform eksperimen terkendali** untuk menguji kebijakan **Hint Ceiling (`HC0–HC3`)** pada tutor debugging LLM (bahasa Go & Java). Referensi utama struktur layout, hirarki komponen, dan permukaan matte-nya mengambil inspirasi dari **Grok** (`grok.com`, `grok.com/help`, `docs.grok.com`), namun didominasi palet **Tailwind CSS `blue-*`** agar memiliki identitas visual laboratorium riset yang unik (bukan kloning monokrom):

1. **90–95% Permukaan Netral Matte, Dominasi Aksen Tailwind Blue di Kedua Mode:** Permukaan netral berbasis `neutral-950`/`neutral-900` (Dark Mode ala Grok) dan `#ffffff`/`neutral-100` (Light Mode ala Grok) mendominasi layar dengan garis batas tipis `1px`; warna **Tailwind Blue (`blue-50`–`blue-950`)** wajib tetap menjadi `--primary` serta warna aksen interaktif utama di **Light Mode maupun Dark Mode** (tombol primer, fokus keyboard, tab aktif, ikon aksi utama composer & `+ Sesi Baru`, grafik, dan sorotan sidebar).
2. **Dilarang Violet / Lavender:** Seluruh token `blue-*` Tailwind (`hue 251°–268°`) berada di luar zona larangan OKLCH `270°–330°`. Tidak boleh ada aksen ungu/lavender.
3. **Adaptasi Terukur dari Referensi Grok (Anti-Kloning):** Ambil prinsip ergonomi Grok (sidebar collapsible ber-hairline, composer `rounded-2xl` yang tenang, split workspace kode + chat, daftar direktori terbuka tanpa kotak berlebih, code frame bersih dengan tab bahasa, serta popover akun di kaki sidebar) dan tolak elemen marketing/slop yang tidak relevan dengan riset.
4. **Nol Dekorasi AI-Slop:** Seluruh elemen UI dan copywriting wajib lolos penyaringan anti-slop di [antislop-ai.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/antislop-ai.md).
5. **Strict Blinding Visual (Validitas Eksperimen):** UI peserta (`(student)`) dan proyeksi operasional moderator (`students-ops`, `lab-sessions`) **dilarang** membedakan warna, badge, teks loading, ikon, atau tata letak berdasarkan `experimentGroup` (`treatment`/`control`/`pilot`) maupun menampilkan level `HC0–HC3`, `extractedEvidence`, atau `promptVersion`.

---

## 2. Hierarki Kepatuhan & Peta Skill Wajib

Setiap pembuatan atau modifikasi antarmuka wajib menggabungkan dokumen rules di `docs/` bersama 4 skill desain berikut sesuai perannya:

| Sumber / Skill                                                                                               | Peran Utama di CeilTutor                                                                                                                                                                                                                                                                                                         |
| :----------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **[docs/design-spec.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/design-spec.md)** | Spesifikasi desain utama: arsitektur breakpoint, sistem warna, tipografi, komponen, layout per persona, dan verifikasi.                                                                                                                                                                                                          |
| **[docs/antislop-ai.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/antislop-ai.md)** | Filter anti-AI-slop (20 tanda AI slop visual & copy + aturan anti-_pile-up_ + referensi kurasi UI/UX).                                                                                                                                                                                                                           |
| **`/tailwind-design-system`**                                                                                | Fondasi Tailwind CSS v4 CSS-first (`@theme inline`, `@utility`, `@custom-variant dark`), token OKLCH, CVA, dan konsistensi varian komponen.                                                                                                                                                                                      |
| **`/design-taste-frontend`**                                                                                 | Disiplin visual anti-template: 90–95% netral, 1 aksen non-violet, _equal alignment edges_, dan penataan section pada gerbang masuk `/`. _(Catatan: aturan `100svh` satu-seksi-per-layar hanya berlaku untuk landing/entry `/` jika ada, **tidak** diterapkan pada workspace interaktif `(student)`, `(rater)`, atau `(admin)`)._ |
| **`/web-design-guidelines`**                                                                                 | Aksesibilitas WCAG AA, semantik HTML, form & label, `focus-visible`, `prefers-reduced-motion`, safe area, `tabular-nums`, `translate="no"` pada kode, serta larangan `transition: all` dan `user-scalable=no`.                                                                                                                   |
| **`/apple-design`**                                                                                          | Kualitas interaksi & fisikalis: respon instan _pointer-down_, transisi simetris berjangkar pada trigger via `@starting-style`, material translusen terkontrol (maks 1–2 lapis), hirarki tipografi berbasis skala + leading + tracking adaptif ukuran, serta `prefers-reduced-transparency` dan `prefers-contrast`.               |

---

## 3. Riset UX & Arsitektur Alur per Persona (Wajib Sebelum Menyusun Layout)

Karena alur CeilTutor memiliki mekanisme eksperimen yang tidak umum bagi pengguna awam, tata letak dibangun mengikuti model mental tiap peran serta prinsip _Cognitive Load_ dan _Progressive Disclosure_:

### A. Gerbang Masuk & Autentikasi (`/` & `(auth)`)

- **Konteks Tidak Familiar:** Mahasiswa login menggunakan **4 faktor sekaligus** (`nim`, `labCode`, `otp` lab berbatas waktu, `pin` 6 digit) serta alur **Aktivasi PIN pertama kali**, berbeda dari login Staf/Peneliti (`email` + `password`).
- **Keputusan Layout:**
  - Pisahkan tab/rute login **Mahasiswa Lab** vs **Staf / Peneliti** dengan tegas.
  - Kelompokkan form mahasiswa menjadi dua blok visual jelas: _Sesi Lab (Kode Lab + OTP)_ dan _Identitas Pribadi (NIM + PIN 6 digit)_, disertai switch jelas ke form _Aktivasi PIN Pertama Kali_.
  - Gunakan `inputmode="numeric"` untuk OTP/PIN, jangan blokir `paste`, dan tampilkan pesan error **Anti-Oracle** (tidak membocorkan eksistensi akun atau status `banned` sebelum OTP lab tervalidasi).
  - Saat terkena `login_blocked_active_session`, tampilkan instruksi operasional jelas untuk menghubungi moderator lab guna membuka kunci sesi.

### B. Workspace Mahasiswa — _Strictly Blinded_ (`(student)`)

Alur berurutan: **Consent Gate → Katalog Soal → Debugging Split Workspace → Kuesioner TAM**.

- **Consent Gate:** Gunakan kontainer baca nyaman (`reading-container`, `max-w-[65ch]`) dengan struktur dokumen etika yang jelas dan tombol konfirmasi persetujuan di akhir pembacaan.
- **Katalog Soal:** Kelompokkan soal berdasarkan `Pertemuan 1–3` dan bahasa (`Go` / `Java`), tampilkan ringkasan status sesi milik sendiri agar mahasiswa mudah melanjutkan sesi aktif (`createOrResumeSession`).
- **Debugging Split Workspace (Efisiensi Inti — Terinspirasi Grok Split Pane & Docs Code Frame):**
  - _Laptop & Wide Screen (`lg:` / `xl:`+):_ Split 2 kolom sinkron setinggi viewport (`h-dvh` shell dengan scroll internal terpisah oleh `1px` vertical divider) — **Kiri (42–48%):** Deskripsi bug, `starterCode` bernomor baris dalam elevated code frame (`.code-block`, `translate="no"`, header bahasa + tombol salin ala `docs.grok.com`), dan daftar `testCases` (`Input`, `Expected`, `Actual`); **Kanan (52–58%):** Percakapan tutor berbasis `MessageScroller` + `Message` + `Bubble` + composer mengambang `.composer-shell` (`rounded-2xl`, tombol kirim **Tailwind Blue** di kanan, penghitung karakter terhadap `NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH` di kiri, dan baris saran datar tanpa kotak saat sesi masih kosong).
  - _Mobile (`< 640px`) & Tablet (`640–1023px`):_ Gunakan **Segmented Switcher / Tabs** (`Soal & Kode` | `Tutor Chat`) agar area kode dan chat tidak menyempit menjadi pita yang memicu horizontal overflow. Sediakan `Sheet` / `Drawer` cepat untuk mengintip `starterCode` atau `testCases` tanpa meninggalkan composer.
  - _Graceful LLM Wait (>20 detik):_ Tampilkan indikator non-intrusif (`shimmer` ringan + `aria-live="polite"` bertuliskan _"Tutor sedang menganalisis langkah debugging Anda…"_), cegah kirim ganda saat pending, dan **wajib pertahankan teks input mahasiswa** di composer bila request timeout/gagal.
- **Kuesioner TAM (PU & PEOU):** Tampilkan label jangkar skala Likert (`scaleLabels`) di setiap kartu pertanyaan pada tampilan mobile/tablet agar pengguna tidak kehilangan arti angka `1–N` saat scroll; gunakan `ToggleGroup` / radio terlabel penuh.

### C. Workspace Moderator & Blind Rater (`(rater)` & Lab Ops)

Berdasarkan `src/server/auth/permissions.ts`, peran `moderator` menangani dua fungsi terpisah yang harus dipisahkan dalam navigasi jelas:

1. **Operasional Lab Real-Time:** Kontrol buka/tutup gerbang lab (`isGateOpen`), generator **OTP Lab berukuran besar** (mudah dibaca dari proyektor atau meja pengawas, lengkap dengan _countdown_ kedaluwarsa), monitor sesi aktif, lepas kunci sesi (`unlockSession` + form alasan), reset PIN mahasiswa, dan review log akses — **tanpa pernah menampilkan `experimentGroup`**.
2. **Antrean Blind Rating (`(rater)`):**
   - Gunakan pola **Master-Detail Triage Queue**: filter `onlyUnratedByMe`, cursor pagination (`cursor`/`hasMore`), panel konteks soal (`problemDescription` + `starterCode` dapat dilipat/di-pin), perbandingan `studentMessage` vs `tutorResponse`, dan kontrol penilaian 3 kelas (`over_hinting`, `exact_match`, `under_hinting`) + catatan opsional.
   - Sediakan pintasan keyboard (`1`, `2`, `3`) pada desktop untuk mempercepat triage.
   - Pengukuran `ratedDurationMs` hanya menghitung waktu aktif saat tab terlihat (`visibilitychange`) dan item terbuka, tanpa menampilkan stopwatch yang mendesak rater.

### D. Konsol Peneliti / Admin (`(admin)`)

- **Sidebar & Account Popover (Pola Grok Workspace):** Sidebar navigasi yang dapat diciutkan pada laptop/wide screen (tombol collapse di puncak rail + tombol aksi cepat) dan menjadi `Sheet` drawer pada mobile/tablet, terbagi dalam 3 kelompok tugas datar tanpa kotak berlebih: _Operasional Lab_, _Konfigurasi Eksperimen_, dan _Evaluasi & Ekspor_. Di kaki sidebar ditempatkan trigger akun + popover (`Popover`/`DropdownMenu`) berisi identitas staf, `Separator`, ganti kata sandi, theme toggle, dan keluar.
- **Direktori & Daftar Baris Tipis:** Halaman katalog dan daftar indeks menggunakan grid direktori terbuka (2–3 kolom terpisah whitespace) dan daftar `.hairline-row` daripada membungkus setiap baris ke dalam `Card`.
- **Guardrail Riset:** Tampilkan badge status `Frozen` secara tegas dan kunci field input pada entitas beku; lindungi seluruh aksi destruktif/irreversible (`Freeze`, `Ban`, `Revoke Session`, `Purge`, `Bulk Purge`) dengan `AlertDialog` dan input `reason`.
- **Tabel Adaptif:** Pada `< md:` (`< 768px`), tabel data admin wajib berubah menjadi **daftar kartu terstruktur** atau tabel ber-kontainer scroll lokal terisolasi agar halaman tidak pernah melebar melewati viewport.

---

## 4. Sistem Breakpoint, Grid, & Anti-Overflow (Mobile-First)

Semua styling dibangun **mobile-first** (base = `< 40rem` / `< 640px`), beradaptasi mulus tanpa elemen melebihi layar pada 4 layar utama:

| Layar Utama                   | Prefix Breakpoint                                             | Target Uji Wajib         | Kontainer & Grid                                                                                 | Perilaku Navigasi & Layout                                                                                                                                                           |
| :---------------------------- | :------------------------------------------------------------ | :----------------------- | :----------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mobile (Base)**             | `< 40rem` (`0–639px`)                                         | `320×568` & `390×844`    | `app-container` (`px-4`), `grid-cols-1`, `workspace-shell` (`min-h-dvh`)                         | 1 kolom penuh. Nav menjadi compact header + `Sheet` menu berlabel (`Menu`). Split workspace memakai tab switcher. Kontrol minimal `44×44px` (`touch-target`).                        |
| **Tablet**                    | `md:` `48rem` (`768–1023px`) _(transisi `sm:` `640px`)_       | `768×1024` & `820×1180`  | `app-container` (`px-6`), grid 2 kolom untuk katalog/metrik                                      | Hindari 3–4 kolom padat. Drawer navigasi tetap slide-over; workspace memakai tab atau susunan vertikal ergonomis agar kode tidak terpotong.                                          |
| **Laptop**                    | `lg:` `64rem` (`1024–1279px`) & `xl:` `80rem` (`1280–1439px`) | `1024×768` & `1280×800`  | `app-container` (`px-8`), Admin rail `240px–256px` + konten `min-w-0 flex-1`                     | Split 2 panel penuh aktif untuk Student Debugging Workspace dan Rater Triage. Grid maksimal 3 kolom; kolom teks baca tetap `<= 65ch`.                                                |
| **Wide Laptop / Wide Screen** | `2xl:` `96rem` (`1440px+` / `1536px+`)                        | `1440×900` & `1920×1080` | Shell maksimal `max-w-[90rem]` (`1440px`) terpusat; teks baca tetap `reading-container` (`65ch`) | Cegah baris teks atau bubble chat membentang melebihi lebar nyaman. Ruang ekstra dimanfaatkan untuk menampilkan panel konteks soal dan panel aksi berdampingan tanpa menumpuk modal. |

**Aturan Keras Anti-Overflow:**

1. Seluruh flex/grid child yang menampung teks dinamis, kode, atau email/NIM wajib memiliki `min-w-0`.
2. Seluruh blok kode (`<pre><code>`) wajib memakai utility `.code-block` (`max-w-full overflow-x-auto`), tidak boleh memaksa lebar halaman.
3. Workspace layar penuh wajib memakai `h-dvh` / `min-h-dvh` + `env(safe-area-inset-*)`, **dilarang** memakai `100vh` mentah.
4. Target sentuh di viewport sentuh (`< md:` atau `pointer: coarse`) minimal `44×44px` (`touch-target`) dengan jarak antar-target minimal `8px` (`gap-2`).

---

## 5. Arsitektur CSS Tailwind v4 (`src/app/css/`)

Seluruh referensi gaya CSS wajib berasal dari **Tailwind CSS v4** dengan pengelompokan rapi di dalam folder terdedikasi `src/app/css/`:

1. **[src/app/css/color.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/color.css):** Seluruh token warna semantik `:root` (Light), `.dark` (Dark Mode ala Grok), `@media (prefers-contrast: more)`, dan `@theme inline` (`--color-*`) menggunakan palet resmi Tailwind `blue-*`, `neutral-*`, `red-*`, `emerald-*`, dan `amber-*`.
2. **[src/app/css/typography.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/typography.css):** Definisi `--font-sans`, `--font-heading`, `--font-mono`, token `--tracking-*` adaptif ukuran, `@utility type-*`, dan `@utility prose-measure`.
3. **[src/app/css/globals.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/globals.css):** Entry CSS tunggal (dirujuk oleh `components.json`, `src/app/layout.tsx`, dan `.ladle/components.tsx`) yang mengimpor `tailwindcss`, `tw-animate-css`, `shadcn/tailwind.css`, `./color.css`, dan `./typography.css`, serta mendefinisikan radius, `@keyframes`, aturan aksesibilitas gerak/transparansi, dan `@utility` berulang (`.app-container`, `.reading-container`, `.workspace-shell`, `.surface-chrome`, `.composer-shell`, `.hairline-row`, `.touch-target`, `.press-feedback`, `.focus-ring`, `.scroll-contain`, `.code-block`, `.skip-link`).

**Larangan Keras CSS:**

- Dilarang memakai warna mentah di luar token semantik atau mengarang kode OKLCH/hex baru jika skala Tailwind (`blue-*`, `neutral-*`) sudah menyediakannya; di komponen React gunakan token semantik (`bg-primary`, `text-primary`, `bg-card`, `text-success`, `bg-muted`).
- Dilarang memakai `space-x-*` / `space-y-*`; wajib gunakan `flex` / `grid` dengan `gap-*`.
- Dilarang menulis CSS file baru di luar folder `src/app/css/` atau menyisipkan style inline berulang; jika sebuah pola layout/interaksi dipakai berulang di lintas komponen, promosikan ke `@utility` di [src/app/css/globals.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/globals.css).
- Ketika `bunx --bun shadcn@latest add ...` menulis token CSS ke `src/app/css/globals.css`, pindahkan token warna ke `src/app/css/color.css` dan token tipografi ke `src/app/css/typography.css`.

---

## 6. Sistem Warna (`src/app/css/color.css`)

- **Basis Palet:** Menggunakan skala bawaan Tailwind CSS v4 — permukaan netral **`neutral-50`..`neutral-950`** dan dominasi warna aksen/brand **Tailwind `blue-50`..`blue-950`** (hue `251.8°–267.9°`, nol violet/lavender).
- **Mode:** **Dark Mode & Light Mode Setara (terinspirasi Grok Light & Dark)** (`@custom-variant dark (&:where(.dark, .dark *));`) dengan tombol pengubah tema di top header (seperti `docs.grok.com`). Keduanya mempertahankan **Tailwind Blue sebagai `--primary` dan aksen interaktif utama**:
  - **Dark Mode (`.dark`):** Kanvas utama `neutral-950` (`#0a0a0a`), permukaan elevasi/sidebar/card/popover `neutral-900`, hover/secondary `neutral-800`, border `1px` `neutral-800`, teks utama `neutral-50`, teks sekunder `neutral-400`, aksen utama **`blue-500`** (`--primary`, kontras `5.26:1` dengan `neutral-950` foreground & `4.76:1` di atas `neutral-900` card), ring fokus **`blue-400`**, serta aksen biru lembut `blue-950` dengan teks/ikon `blue-300` (`8.13:1`).
  - **Light Mode (`:root`, terinspirasi screenshot Grok Light Mode):** Kanvas utama `#ffffff` yang bersih agar kontras dengan panel sidebar & panel sekunder `neutral-100` / `neutral-50`, border `1px` `neutral-200`, composer & pil sidebar `#ffffff` dengan elevasi bayangan halus (`0 1px 3px oklch(0 0 0 / 0.06)`), input border `neutral-500` (`4.73:1`), teks utama `neutral-950`, teks sekunder `neutral-600`, aksen utama **`blue-600`** (`--primary`, kontras `5.26:1` dengan `#ffffff` foreground & di atas kanvas putih), ring fokus **`blue-600`**, serta aksen biru lembut `blue-100` (`--accent`) / `blue-50` (`--sidebar-accent`) dengan teks/ikon **`blue-700`** (`5.59:1` / `6.26:1`) menyerupai tombol aksi biru pada Grok Light Mode.
- **Status Semantik & Chart:** Memakai skala resmi Tailwind (`red-600`/`red-400` untuk `destructive`, `emerald-700`/`emerald-400` untuk `success`, `amber-300`/`amber-800` & `amber-400`/`amber-300` untuk `warning`, `blue-600`/`blue-400` untuk `info`), sedangkan `--chart-1..5` memakai gradasi **Tailwind Blue (`blue-200`–`blue-700`)** agar seluruh visualisasi konsisten.
- **Kontras Terverifikasi WCAG AA:** Seluruh pasangan teks utama (`>= 18:1`), teks muted (`>= 5.8:1`), tombol primer (`>= 4.8:1`), status semantik (`>= 4.5:1`), serta batas kontrol input (`>= 3.7:1`) telah diverifikasi memenuhi WCAG 2.2 AA.

---

## 7. Sistem Tipografi (`src/app/css/typography.css`)

- **Pasangan Font:** `IBM Plex Sans` (`400, 500, 600, 700`) untuk UI & prosa Bahasa Indonesia, dipasangkan dengan `IBM Plex Mono` (`400, 500, 600`) untuk kode Go/Java, test case, NIM, dan `blindCode`. Dimuat via `next/font/google` dengan `display: 'swap'` di [src/app/layout.tsx](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/layout.tsx).
- **Tracking (`letter-spacing`) Adaptif Ukuran (Mengikuti Skill `/apple-design` & `/design-taste-frontend`):**
  - `--tracking-display: -0.025em` untuk judul display besar (`type-display`).
  - `--tracking-heading: -0.015em` untuk judul halaman, judul seksi, dan KPI (`type-page-title`, `type-section-title`, `type-kpi`).
  - `--tracking-subheading: -0.01em` untuk judul kartu (`type-card-title`).
  - `--tracking-body: 0em` untuk seluruh prosa, paragraf consent, pesan chat, dan body copy (`type-lead`, `type-body`, `type-body-sm`).
  - `--tracking-label: 0.005em` untuk label kontrol & metadata kecil (`type-label`, `type-meta`) — **dilarang** memakai uppercase ber-tracking lebar ala template AI (`tracking-widest`).
  - `--tracking-code: 0em` untuk blok kode (`type-code`).
- **Leading (`line-height`) & Aturan Keterbacaan:**
  - Heading besar ketat (`1.12`–`1.25`), subheading (`1.35`), body panjang nyaman (`1.6`, panjang baris dibatasi `prose-measure` `65ch`), kode (`1.55`).
  - Minimal ukuran teks UI yang dapat dibaca adalah `13px` (`0.8125rem` pada `type-label`/`type-meta`/`type-code`).
  - Gunakan `tabular-nums` pada angka metrik, OTP countdown, indeks turn, skor TAM, dan nilai $\kappa$.
  - Gunakan `text-wrap: balance` pada heading dan `text-wrap: pretty` pada paragraf.
  - Wajib tambahkan `translate="no"` dan `spellCheck={false}` pada potongan kode Go/Java, token ID, NIM, dan input kode.

---

## 8. Sistem Radius, Material, Elevasi, & Gerak

- **Radius Terukur (`--radius: 0.5rem` / `soft`):** Hindari serba-pill pada card, input, dan badge. Gunakan `rounded-md` untuk kontrol/input, `rounded-lg` untuk kartu/panel, dan `rounded-xl` hanya untuk dialog/sheet besar.
- **Material & Translusi (`/apple-design`):** Gunakan `.surface-chrome` (`backdrop-blur-md` + semi-transparan) maksimal pada **1–2 lapis fungsional** (header navigasi sticky dan sheet/toolbar mengambang), tidak pernah menumpuk dua permukaan kaca sekaligus.
- **Elevasi:** Utamakan batas `1px solid var(--border)` dan kontras permukaan (`--background` vs `--card` vs `--muted`) daripada bayangan tebal; gunakan shadow hanya untuk lapisan mengambang (`popover`, `dialog`, `sheet`, `toast`).
- **Gerak & Transisi:**
  - Gunakan `.press-feedback` pada kontrol interaktif untuk respon instan saat _pointer-down_ (`scale(0.98)`).
  - Gunakan properti ramah kompositor (`transform`, `opacity`) dan daftar properti eksplisit; **dilarang** `transition-all`.
  - Dialog, sheet, dan popover muncul/hilang secara simetris mengikuti arah asalnya menggunakan varian `data-open` / `data-closed` Base UI + `@keyframes` di [src/app/css/globals.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/globals.css).
  - Dilarang animasi berulang tanpa pemicu pengguna (infinite pulse/bounce).
  - Wajib mendukung `@media (prefers-reduced-motion: reduce)`, `@media (prefers-reduced-transparency: reduce)`, dan `@media (prefers-contrast: more)`.

---

## 9. Standar Komponen (`shadcn base-nova` + `@base-ui/react` + Custom)

- **Wajib `@base-ui/react`:** Dilarang keras mengimpor `@radix-ui/*` (diverifikasi otomatis oleh `bun run check:rules`). Gunakan pola komposisi Base UI:
  - `render={<Button />}` (bukan `asChild`), dan sertakan `nativeButton={false}` jika merender elemen non-button (`<a>`, `<Link>`).
  - `Select` wajib menerima prop `items`.
  - `ToggleGroup` dan `Accordion` memakai boolean `multiple` (bukan `type="single"`).
- **Komponen Wajib Pakai dari `shadcn` sebelum Custom:**
  - Form: `FieldGroup` + `Field` + `FieldLabel` + `FieldDescription` + `data-invalid` / `aria-invalid`; `InputGroup` + `InputGroupInput`/`InputGroupTextarea` + `InputGroupAddon`; `ToggleGroup` untuk 2–5 pilihan.
  - Percakapan Tutor: `MessageScrollerProvider` → `MessageScroller` → `MessageScrollerViewport` → `MessageScrollerContent` → `MessageScrollerItem` + `Message` + `Bubble` + `Marker`.
  - Feedback & State: `Alert`, `Empty`, `Badge`, `Skeleton`, `Spinner`, `toast` (`@base-ui/react`), `AlertDialog` (aksi destruktif/freeze).
- **Kepatuhan `check:rules`:** Setiap komponen yang ditambah lewat CLI `shadcn` wajib diperiksa untuk:
  - Menghapus seluruh komentar (`//`, `/* ... */`, `{/* ... */}`).
  - Memecah file jika melebihi `300` baris (`MAX_LINES_PER_FILE = 300`), misal memisahkan sub-komponen ke file terpisah.
  - Menjaga kedalaman `if` `<= 4` dan bebas explicit `any`.
  - Memastikan varian ukuran mobile tombol/aksi memenuhi `touch-target` (`>= 44px`).

---

## 10. Copywriting, UI States, & Gate Verifikasi

- **Bahasa Indonesia Operasional yang Spesifik:** Gunakan kalimat aktif dan label aksi spesifik (_"Kirim ke Tutor"_, _"Selesaikan Sesi Soal"_, _"Simpan Rating"_, _"Buka Kunci Sesi"_), bukan kata generik (_"Lanjutkan"_, _"Submit"_). Gunakan `…` (karakter elipsis) pada placeholder & status loading (_"Memuat sesi…"_).
- **3 State Wajib pada Setiap View Data:** Setiap komponen/halaman yang menampilkan data wajib memiliki **Empty State** (menjelaskan sebab + aksi berikutnya), **Loading State** (kontekstual, tidak berkedip kasar), dan **Error State** (menjelaskan masalah + tombol coba ulang).
- **Verifikasi Wajib Sebelum Selesai:**
  1. Preview setiap komponen UI baru/dimodifikasi di **Ladle** (`bun run ui:build`) pada mode **Light** dan **Dark**.
  2. Jalankan `bun run format:check`, `bun run lint`, `bun run typecheck`, `bun run check:rules`, dan `bun run build`.
  3. Verifikasi layout & navigasi keyboard (`Tab`, `Enter`, `Space`, `Escape`, Skip Link) di Playwright pada lebar `320px`, `390px`, `768px`, `1024px`, dan `1440px` tanpa _horizontal overflow_ atau elemen terpotong.
  4. Lakukan audit kepatuhan anti-slop mengacu pada [antislop-ai.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/antislop-ai.md) sebelum menyatakan antarmuka selesai.
