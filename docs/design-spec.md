# Design Spec — CeilTutor (Single Source of Truth)

Dokumen ini adalah **single source of truth** untuk seluruh keputusan desain UI, UX, layout responsif, tipografi, warna, gerak, dan komponen pada platform **CeilTutor**.
Semua kode UI (`src/app/**/*.css`, `src/app/**/page.tsx`, `src/app/**/layout.tsx`, `src/components/ui/**`, `src/features/*/components/**`, `stories/**`) wajib mematuhi dokumen ini, [antislop-ai.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/antislop-ai.md), serta aturan arsitektur kode di [AGENTS.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/AGENTS.md).

---

## 1. Identitas & Filosofi Desain: _Grok-Inspired Academic Workbench (Tailwind Blue)_

CeilTutor adalah **platform eksperimen terkendali** untuk menguji kebijakan **Hint Ceiling (`HC0–HC3`)** pada tutor debugging LLM (bahasa Go & Java). Referensi utama struktur layout, hirarki komponen, dan permukaan matte-nya mengambil inspirasi dari **Grok** (`grok.com`, `grok.com/help`, `docs.grok.com`), namun didominasi palet **Tailwind CSS `blue-*`** agar memiliki identitas visual laboratorium riset yang unik (bukan kloning monokrom):

1. **90–95% Permukaan Netral Matte, Dominasi Aksen Azure Blue di Kedua Mode:** Permukaan netral berbasis `#1e1d1d`/`#191919`/`#252424` (Dark Mode ala Grok) dan `#ffffff`/`#f6f6f5` (Light Mode) mendominasi layar (termasuk hover menu `--accent` dan `--sidebar-accent` yang tetap netral agar warna aksen tidak membanjiri antarmuka) dengan garis batas tipis `1px`; warna **Azure Blue (`#146ef5` di dark dengan teks putih `#ffffff`, `#0969da` di light dengan teks putih `#ffffff`, serta `--info`/`--ring` `#3898ff` di dark untuk tautan & fokus)** menjadi `--primary` serta warna aksen interaktif utama di kedua mode (tombol primer, fokus keyboard, kontrol aktif, progress, grafik, dan sorotan utama).
2. **Dilarang Violet / Lavender:** Seluruh token `blue-*` Tailwind (`hue 251°–268°`) berada di luar zona larangan OKLCH `270°–330°`. Tidak boleh ada aksen ungu/lavender.
3. **Adaptasi Terukur dari Referensi Grok (Anti-Kloning):** Ambil prinsip ergonomi Grok (sidebar collapsible ber-hairline, composer `rounded-2xl` yang tenang, split workspace kode + chat, daftar direktori terbuka tanpa kotak berlebih, code frame bersih dengan tab bahasa, serta popover akun di kaki sidebar) dan tolak elemen marketing/slop yang tidak relevan dengan riset.
4. **Nol Dekorasi AI-Slop:** Seluruh elemen UI dan copywriting wajib lolos penyaringan anti-slop di [antislop-ai.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/antislop-ai.md).
5. **Strict Blinding Visual (Validitas Eksperimen):** UI peserta (`(student)`) dan proyeksi operasional moderator (`students-ops`, `lab-sessions`) **dilarang** membedakan warna, badge, teks loading, ikon, atau tata letak berdasarkan `experimentGroup` (`treatment`/`control`/`pilot`) maupun menampilkan level `HC0–HC3`, `extractedEvidence`, atau `promptVersion`.

---

## 2. Hierarki Kepatuhan & Peta Skill Wajib

Setiap pembuatan atau modifikasi antarmuka wajib menggabungkan dokumen rules di `docs/` bersama 4 skill desain berikut sesuai perannya:

| Sumber / Skill                                                                                               | Peran Utama di CeilTutor                                                                                                                                                                                                                                                                                                                               |
| :----------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **[docs/design-spec.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/design-spec.md)** | Spesifikasi desain utama: arsitektur breakpoint, sistem warna, tipografi, komponen, layout per persona, dan verifikasi.                                                                                                                                                                                                                                |
| **[docs/antislop-ai.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/antislop-ai.md)** | Filter anti-AI-slop (20 tanda AI slop visual & copy + aturan anti-_pile-up_ + referensi kurasi UI/UX).                                                                                                                                                                                                                                                 |
| **`/tailwind-design-system`**                                                                                | Fondasi Tailwind CSS v4 CSS-first (`@theme inline`, `@utility`, `@custom-variant dark`), token OKLCH, CVA, dan konsistensi varian komponen.                                                                                                                                                                                                            |
| **`/design-taste-frontend`**                                                                                 | Disiplin visual anti-template: 90–95% netral, 1 aksen non-violet, _equal alignment edges_, dan penataan section pada gerbang masuk `/`. _(Catatan: aturan `100svh` satu-seksi-per-layar hanya berlaku untuk landing/entry `/` jika ada, **tidak** diterapkan pada workspace interaktif `(student)` (`/lab/*`) maupun `(dashboard)` (`/dashboard/*`))._ |
| **`/web-design-guidelines`**                                                                                 | Aksesibilitas WCAG AA, semantik HTML, form & label, `focus-visible`, `prefers-reduced-motion`, safe area, `tabular-nums`, `translate="no"` pada kode, serta larangan `transition: all` dan `user-scalable=no`.                                                                                                                                         |
| **`/apple-design`**                                                                                          | Kualitas interaksi & fisikalis: respon instan _pointer-down_, transisi simetris berjangkar pada trigger via `@starting-style`, material translusen terkontrol (maks 1–2 lapis), hirarki tipografi berbasis skala + leading + tracking adaptif ukuran, serta `prefers-reduced-transparency` dan `prefers-contrast`.                                     |

---

## 3. Riset UX & Arsitektur Alur per Persona (Wajib Sebelum Menyusun Layout)

Karena alur CeilTutor memiliki mekanisme eksperimen yang tidak umum bagi pengguna awam, tata letak dibangun mengikuti model mental tiap peran serta prinsip _Cognitive Load_ dan _Progressive Disclosure_:

### A. Gerbang Masuk & Autentikasi (`/` & `(auth)`)

- **Konteks Tidak Familiar:** Mahasiswa login menggunakan **3 faktor** (`nim`, `otp` lab berbatas waktu, `pin` 6 digit — dengan kompatibilitas opsional `labCode`) serta alur **Aktivasi PIN pertama kali**, berbeda dari login Staf/Peneliti (`email` + `password`).
- **Keputusan Layout:**
  - Pisahkan tab/rute login **Mahasiswa Lab** vs **Staf / Peneliti** dengan tegas.
  - Susun form mahasiswa dengan **Aktivasi PIN Peserta** sebagai tampilan bawaan (karena peserta baru belum memiliki PIN): _NIM Peserta_ + _OTP Gerbang Lab_ berdampingan di atas _PIN Pribadi (6 digit)_ + _Konfirmasi PIN_, disertai tombol switch cepat ke **Masuk dengan PIN** serta aksi alih mode otomatis pada error `403` (belum aktivasi) maupun `409` (PIN sudah aktif).
  - Gunakan `inputmode="numeric"` untuk OTP/PIN, jangan blokir `paste`, dan tampilkan pesan error **Anti-Oracle** (tidak membocorkan eksistensi akun atau status `banned` sebelum OTP lab tervalidasi).
  - Saat terkena `login_blocked_active_session`, tampilkan instruksi operasional jelas untuk menghubungi moderator lab guna membuka kunci sesi.

### B. Workspace Mahasiswa — _Strictly Blinded_ (`(student)` di `/lab/*`)

Alur berurutan: **Consent Gate (`/lab/consent`) → Katalog Soal (`/lab/problems`) → Debugging Split Workspace (`/lab/tutor`) → Kuesioner TAM (`/lab/tam`)**.

- **Consent Gate:** Gunakan kontainer baca nyaman (`reading-container`, `max-w-[65ch]`) dengan struktur dokumen etika yang jelas dan tombol konfirmasi persetujuan di akhir pembacaan.
- **Katalog Soal:** Kelompokkan soal berdasarkan `Pertemuan 1–3` dan bahasa (`Go` / `Java`), tampilkan ringkasan status sesi milik sendiri agar mahasiswa mudah melanjutkan sesi aktif (`createOrResumeSession`).
- **Debugging Split Workspace (Efisiensi Inti — Terinspirasi Grok Split Pane & Docs Code Frame):**
  - _Laptop & Wide Screen (`lg:` / `xl:`+):_ Split 2 kolom sinkron setinggi viewport (`h-dvh` shell dengan scroll internal terpisah oleh `1px` vertical divider) — **Kiri (42–48%):** Deskripsi bug, `starterCode` bernomor baris dalam elevated code frame (`.code-block`, `translate="no"`, header bahasa + tombol salin ala `docs.grok.com`), dan daftar `testCases` (`Input`, `Expected`, `Actual`); **Kanan (52–58%):** Percakapan tutor berbasis `MessageScroller` + `Message` + `Bubble` + composer mengambang `.composer-shell` (`rounded-2xl`, tombol kirim **Tailwind Blue** di kanan, penghitung karakter terhadap `NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH` di kiri, dan baris saran datar tanpa kotak saat sesi masih kosong).
  - _Mobile (`< 640px`) & Tablet (`640–1023px`):_ Gunakan **Segmented Switcher / Tabs** (`Soal & Kode` | `Tutor Chat`) agar area kode dan chat tidak menyempit menjadi pita yang memicu horizontal overflow. Sediakan `Sheet` / `Drawer` cepat untuk mengintip `starterCode` atau `testCases` tanpa meninggalkan composer.
  - _Graceful LLM Wait (>20 detik):_ Tampilkan indikator non-intrusif (`shimmer` ringan + `aria-live="polite"` bertuliskan _"Tutor sedang menganalisis langkah debugging Anda…"_), cegah kirim ganda saat pending, dan **wajib pertahankan teks input mahasiswa** di composer bila request timeout/gagal.
- **Kuesioner TAM (PU & PEOU):** Tampilkan label jangkar skala Likert (`scaleLabels`) di setiap kartu pertanyaan pada tampilan mobile/tablet agar pengguna tidak kehilangan arti angka `1–N` saat scroll; gunakan `ToggleGroup` / radio terlabel penuh.

### C. Workspace Moderator & Blind Rater (`/dashboard/lab-ops/*` & `/dashboard/rater`)

Berdasarkan `src/server/auth/permissions.ts`, peran `moderator` menangani dua fungsi terpisah yang berada dalam satu layout `/dashboard/*` namun dipisahkan dalam navigasi jelas:

1. **Operasional Lab Real-Time (`/dashboard/lab-ops/*`):** Kontrol buka/tutup gerbang lab (`isGateOpen`), generator **OTP Lab berukuran besar** (mudah dibaca dari proyektor atau meja pengawas, lengkap dengan _countdown_ kedaluwarsa), monitor sesi aktif, lepas kunci sesi (`unlockSession` + form alasan), reset PIN mahasiswa, dan review log akses — **tanpa pernah menampilkan `experimentGroup`**.
2. **Antrean Blind Rating (`/dashboard/rater`):**
   - Gunakan pola **Master-Detail Triage Queue**: filter `onlyUnratedByMe`, cursor pagination (`cursor`/`hasMore`), panel konteks soal (`problemDescription` + `starterCode` dapat dilipat/di-pin), perbandingan `studentMessage` vs `tutorResponse`, dan kontrol penilaian 3 kelas (`over_hinting`, `exact_match`, `under_hinting`) + catatan opsional.
   - Sediakan pintasan keyboard (`1`, `2`, `3`) pada desktop untuk mempercepat triage.
   - Pengukuran `ratedDurationMs` hanya menghitung waktu aktif saat tab terlihat (`visibilitychange`) dan item terbuka, tanpa menampilkan stopwatch yang mendesak rater.

### D. Konsol Peneliti / Admin (`/dashboard/admin/*`)

- **Sidebar & Account Popover (Pola Grok Workspace):** Sidebar navigasi yang dapat diciutkan pada laptop/wide screen (tombol collapse di puncak rail + tombol aksi cepat) dan menjadi `Sheet` drawer pada mobile/tablet, terbagi dalam 3 kelompok tugas datar tanpa kotak berlebih: _Operasional Lab_, _Konfigurasi Eksperimen_, dan _Evaluasi & Ekspor_. Di kaki sidebar ditempatkan trigger akun + popover (`Popover`/`DropdownMenu`) berisi identitas staf, `Separator`, ganti kata sandi, theme toggle, dan keluar.
- **Direktori & Daftar Baris:** Halaman katalog dan daftar indeks menggunakan grid direktori terbuka (2–3 kolom terpisah whitespace), kontras permukaan halus (`bg-surface`), atau zebra striping (`.zebra-rows`) daripada membungkus setiap baris ke dalam `Card` atau memasang garis horizontal di tiap baris. Gunakan `.hairline-row` hanya secara hemat pada area padat data yang sangat sempit.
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

1. **[src/app/css/color.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/color.css):** Seluruh token warna semantik `:root` (Light), `.dark` (Dark Mode ala Grok), `@media (prefers-contrast: more)`, dan `@theme inline` (`--color-*`) termasuk token permukaan & kontrol semantik (`--surface`, `--control`, `--control-hover`, `--control-disabled`, `--primary-tint`, `--destructive-surface`, `--switch-track`, `--switch-thumb`, `--scrim`) sehingga komponen bebas override `dark:` manual.
2. **[src/app/css/typography.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/typography.css):** Definisi `--font-sans`, `--font-heading`, `--font-mono`, token `--tracking-*` adaptif ukuran, `@utility type-*`, dan `@utility prose-measure`.
3. **[src/app/css/globals.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/globals.css):** Entry CSS tunggal (dirujuk oleh `components.json`, `src/app/layout.tsx`, dan `.ladle/components.tsx`) yang mengimpor `tailwindcss`, `tw-animate-css`, `shadcn/tailwind.css`, `./color.css`, dan `./typography.css`, serta mendefinisikan radius, `@keyframes`, aturan aksesibilitas gerak/transparansi, dan `@utility` berulang (`.app-container`, `.reading-container`, `.workspace-shell`, `.surface-chrome`, `.composer-shell`, `.divider-x`, `.divider-y`, `.hairline-row`, `.zebra-rows`, `.touch-target`, `.press-feedback`, `.focus-ring`, `.scroll-contain`, `.code-block`, `.skip-link`).

**Larangan Keras CSS:**

- Dilarang memakai warna mentah di luar token semantik atau mengarang kode OKLCH/hex baru jika skala Tailwind (`blue-*`, `neutral-*`) sudah menyediakannya; di komponen React gunakan token semantik (`bg-primary`, `text-primary`, `bg-card`, `text-success`, `bg-muted`).
- Dilarang memakai `space-x-*` / `space-y-*`; wajib gunakan `flex` / `grid` dengan `gap-*`.
- Dilarang menulis CSS file baru di luar folder `src/app/css/` atau menyisipkan style inline berulang; jika sebuah pola layout/interaksi dipakai berulang di lintas komponen, promosikan ke `@utility` di [src/app/css/globals.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/globals.css).
- **Bare Primitive First (Dilarang Style Ad-Hoc Sampai Dibutuhkan):** Dilarang menambahkan `className` override visual (padding, margin, tinggi, border, radius, warna, ukuran font, atau shadow manual) pada komponen primitif (`Button`, `Badge`, `Card`, `CardContent`, `Field`, `FieldLabel`, `Form`, `Input`, `Textarea`, `SelectTrigger`, `Switch`, `SheetContent`, `Pre`, `Kbd`, `DataTable`) apabila primitif tersebut sudah memilikinya. Gunakan `className` hanya bila benar-benar dibutuhkan untuk struktur/layout (`flex`, `grid`, `grid-cols-*`, `gap-*`, `min-w-0`, `truncate`, `max-h-*`, lebar filter responsif `w-full lg:w-44`) atau memakai `@utility` tipografi/permukaan resmi (`type-*`, `prose-measure`, `zebra-rows`, `scroll-contain`, `tabular-nums`, `font-mono` hanya untuk token kode inline).
- Ketika `bunx --bun shadcn@latest add ...` menulis token CSS ke `src/app/css/globals.css`, pindahkan token warna ke `src/app/css/color.css` dan token tipografi ke `src/app/css/typography.css`.

---

## 6. Sistem Warna (`src/app/css/color.css`)

- **Basis Palet:** Permukaan netral matte hangat terinspirasi Grok (`#1e1d1d`/`#191919`/`#252424` di dark mode; `#ffffff`/`#f6f6f5`/`#ecebe9` di light mode) dan dominasi aksen tunggal **Azure Blue** (`#146ef5` dark, `#0969da` light, nol violet/lavender).
- **Mode:** **Dark Mode & Light Mode Setara (terinspirasi Grok)** (`@custom-variant dark (&:where(.dark, .dark *));`) dengan tombol pengubah tema di top header. Keduanya menjaga **90–95% netral matte** (termasuk `--accent` & `--sidebar-accent` netral untuk hover wash) dan **Azure Blue sebagai `--primary`**:
  - **Dark Mode (`.dark`):** Kanvas utama & sidebar `#1e1d1d`, permukaan kartu/composer/kontrol `#191919`, popover mengambang `#252424`, secondary/muted `#2a2929`/`#272626`, hover wash netral `--accent` `#2e2d2d`, border hairline seragam (`--border`/`--input` `1px` `#353433`, sedangkan `--switch-track` dan indikator kontrol 16px `#6a6967` `>= 3.07:1`), teks utama `#faf9f7`, teks sekunder `#9e9d9c`, aksen utama **`#146ef5`** (`--primary`, kontras `4.59:1` dengan teks & thumb putih **`#ffffff`** serta `3.67:1` di atas `#1e1d1d`), ring fokus & tautan info **`#3898ff`** (`5.97:1` di atas `#1e1d1d`), serta tint biru `--primary-tint` `#152942` dengan teks `#b8dbff`.
  - **Light Mode (`:root`):** Kanvas utama `#ffffff` yang bersih agar kontras dengan permukaan/sidebar `#f6f6f5`, border hairline seragam (`--border`/`--input` `1px` `#dddcda` `1.37:1` vs `#ffffff`), hover wash netral `--accent` `#ecebe9`, border indikator toggle & track switch (`--switch-track` `#959490`, `3.04:1` vs `#ffffff`), teks utama `#161615`, teks sekunder `#605f5d` (`6.38:1`), aksen utama **`#0969da`** (`--primary`, kontras `5.19:1` dengan `#ffffff` foreground & di atas kanvas putih), ring fokus **`#0969da`**, serta tint biru `--primary-tint` `#e8f2ff` dengan teks `#0958b8` (`5.99:1`).
- **Status Semantik & Chart:** Memakai token semantik terkalibrasi (`#b91c1c`/`#f87171` untuk `destructive` beserta `--destructive-surface` dengan kontras `>= 5.69:1`, `#047857`/`#34d399` untuk `success`, `#f59e0b`/`#fbbf24` untuk `warning`, `#0969da`/`#3898ff` untuk `info`), sedangkan `--chart-1..5` memakai gradasi **Azure Blue** agar seluruh visualisasi konsisten.
- **Kontras Terverifikasi WCAG AA:** Seluruh pasangan teks utama (`>= 13.05:1`), teks muted (`>= 5.57:1`), tombol primer (`>= 4.59:1` dengan `#ffffff` di kedua mode), badge/alert semantik (`>= 4.63:1`), serta batas kontrol input & switch (`>= 3.04:1` — WCAG 2.2 SC 1.4.11) telah diverifikasi memenuhi WCAG 2.2 AA, dengan mode kontras tinggi (`@media (prefers-contrast: more)`) memperkuat border, input, dan aksen (`#a3a29e`/`#52514e`/`#0550ae` light; `#5a5957`/`#9e9d9c`/`#0969da` dark).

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

- **Radius Terukur & Konsisten (`--radius: 0.5rem`, skala seragam `rounded-xl` / `12px`):** Hindari radius campur-aduk antar-komponen. Seluruh kontrol utama, input, tombol (`xs`/`icon-xs` memakai `rounded-lg`), select, popover, menu mengambang, alert, card, dialog, tabel, dan panel memakai **`rounded-xl` (`12px`)** yang sama, sedangkan item bersarang di dalam kontainer memakai radius konsentris **`rounded-lg` (`8px`)** (menu item, tab trigger, sel kalender, badge); hindari serba-pill kecuali kontrol melingkar atau bilah aksi mengambang.
- **Material & Translusi (`/apple-design`):** Gunakan `.surface-chrome` (`backdrop-blur-md` + semi-transparan) maksimal pada **1–2 lapis fungsional** (header navigasi sticky dan sheet/toolbar mengambang), tidak pernah menumpuk dua permukaan kaca sekaligus.
- **Pemisahan Konten Tanpa `<hr>` & Minim Divider (`Space-First Separation`):**
  - Dilarang memakai elemen `<hr>` mentah atau menumpuk garis pemisah (`Separator`, `border-b`/`border-t` berulang) sebagai pemisah utama antar-seksi, antar-grup form, maupun antar-baris daftar biasa.
  - Prioritaskan enam teknik pemisahan berikut sebelum memakai garis pemisah:
    1. **Whitespace (Prinsip Proximity Gestalt):** Jarak antar-grup wajib lebih renggang (`gap-12` / `48px`–`64px`) dibanding jarak antar-item di dalam grup (`gap-4` / `16px`).
    2. **Perbedaan Warna Latar Belakang (Background Tints):** Bedakan area primer dan sekunder melalui kontras permukaan halus (`bg-background` vs `bg-surface` / `bg-card` / `bg-popover`), bukan garis batas.
    3. **Hierarki Tipografi:** Gunakan judul seksi (`type-section-title`, `type-card-title`), ketebalan huruf, dan warna teks kontras sebagai jangkar pemisah alami antar-topik.
    4. **Card atau Kontainer Borderless:** Untuk daftar item atau ringkasan berulang yang butuh batas visual kelompok, gunakan `Card variant="borderless"` (kontras permukaan + shadow sangat lembut tanpa garis tepi tegas, tetap mematuhi batas maksimal 2 lapis kotak).
    5. **Zebra Striping pada Daftar / Tabel Padat:** Gunakan `Table striped` atau `.zebra-rows` (selang-seling latar transparan `3–5%`) untuk memandu pemindaian horizontal tanpa garis antar-baris yang melelahkan mata.
    6. **Alignment Konsisten:** Pertahankan garis grid dan kolom sejajar lurus (`equal alignment edges`) agar pemisahan antar-kolom terbaca alami.
  - **Kapan Divider Tetap Sah:** Hanya boleh dipakai secara hemat untuk memisahkan kelompok aksi di dalam menu dropdown/popover sempit (`DropdownMenuSeparator`, `SelectSeparator`, `ContextMenuSeparator`, `MenubarSeparator`, `CommandSeparator`, `ChatComposerMenuSeparator`), memisahkan footer/header internal (`ChatHeader`, `CardFooter`, `DialogFooter`, `CodeBlockHeader`), atau memisahkan elemen di ruang sangat terbatas (layar ponsel padat data / split-pane workspace), dan **wajib** memakai token `--divider` (`border-divider`, `bg-divider`, `.divider-x`, `.divider-y`) agar garis pemisah tetap tipis dan halus dibanding border luar komponen (`--border`).
- **Elevasi:** Utamakan kontras permukaan (`--background` vs `--surface` vs `--card`) dan ruang kosong; gunakan hairline `1px solid var(--border)` secara hemat serta shadow lembut hanya pada lapisan mengambang (`popover`, `dialog`, `sheet`, `toast`) atau `Card` `borderless`.
- **Gerak & Transisi:**
  - Gunakan `.press-feedback` pada kontrol interaktif untuk respon instan saat _pointer-down_ (`scale(0.98)`).
  - Gunakan properti ramah kompositor (`transform`, `opacity`) dan daftar properti eksplisit; **dilarang** `transition-all`.
  - Dialog, sheet, dan popover terbuka/tertutup secara interuptibel mengikuti arah trigger atau tepinya menggunakan transisi `data-starting-style` / `data-ending-style` Base UI via `@utility overlay-*-motion` (`overlay-backdrop-motion`, `overlay-dialog-motion`, `overlay-sheet-motion`, `overlay-popover-motion`) di [src/app/css/globals.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/globals.css).
  - Dilarang animasi berulang tanpa pemicu pengguna (infinite pulse/bounce).
  - Wajib mendukung `@media (prefers-reduced-motion: reduce)`, `@media (prefers-reduced-transparency: reduce)`, dan `@media (prefers-contrast: more)`.

---

## 9. Standar Komponen (`shadcn base-nova` + `@base-ui/react` + Custom)

- **Wajib `@base-ui/react`:** Dilarang keras mengimpor `@radix-ui/*` (diverifikasi otomatis oleh `bun run check:rules`). Gunakan pola komposisi Base UI:
  - `render={<Button />}` (bukan `asChild`), dan sertakan `nativeButton={false}` jika merender elemen non-button (`<a>`, `<Link>`).
  - `Select` wajib menerima prop `items`.
  - `ToggleGroup` dan `Accordion` memakai boolean `multiple` (bukan `type="single"`).
- **Wajib `@phosphor-icons/react` (`duotone` & `var(--primary)` default):** Seluruh ikon UI dan halaman wajib menggunakan `@phosphor-icons/react` dengan default `weight="duotone"` dan `color="var(--primary)"` melalui `IconProvider` ([src/components/ui/icon-provider.tsx](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/components/ui/icon-provider.tsx)) di [src/app/layout.tsx](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/layout.tsx) dan [.ladle/components.tsx](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/.ladle/components.tsx), sementara ikon di dalam permukaan kontras/status semantik (`bg-primary`, `destructive`, `alert`, `toast-icon`, `badge`, `tooltip-content`, `checkbox-indicator`) mewarisi `currentColor` secara otomatis. Komponen RSC atau non-client wajib mengimpor dari `@phosphor-icons/react/ssr` dengan `weight="duotone"` dan `color="var(--primary)"`. Dilarang mengimpor `lucide-react`.
- **Komponen Wajib Pakai dari `shadcn` sebelum Custom (Pola Kanonik Lintas Screen):**
  - **Form, Atribut Aksesibilitas, & Switch:** `<Form>` (`@/components/ui/form`) memfokuskan kontrol error pertama secara otomatis saat submit gagal, dipasangkan dengan `<FieldGroup>` + `<Field data-invalid={...}>` + `<FieldLabel htmlFor={id}>` + `<FieldDescription id={...}>` + `aria-describedby` (`buildFieldDescribedBy`) + `aria-invalid`; `InputGroup` + `InputGroupInput`/`InputGroupTextarea` + `InputGroupAddon`; `ToggleGroup` untuk 2–5 pilihan. Setiap kontrol (`Input`, `Textarea`, `InputGroupInput`, `InputGroupTextarea`, `Select`, `InputOTP`) pada layar role wajib memiliki `name`, `autoComplete` eksplisit (`"off"` di luar token autentikasi), dan `placeholder` berakhiran elipsis tunggal `…` (kecuali `type="file"`). Input numerik wajib memakai `inputMode` (`"numeric"`/`"decimal"`); `SelectContent` wajib membungkus `<SelectItem>` dalam `<SelectGroup>`, dan `<SelectTrigger>` yang sudah memiliki `<FieldLabel htmlFor={id}>` dilarang mengulang `aria-label`. Toggle boolean/`Switch` wajib memakai `<Field orientation="horizontal">` + `<FieldLabel>` (+ `<FieldContent>` & `<FieldDescription>` bila ada keterangan) + `<Switch>` (atau `<FormSwitchField>`), **dilarang** membungkusnya dengan `<label className="rounded-lg border ... px-3 py-2 text-xs">` yang bervariasi antar-layar. Tombol bersihkan (_clear button_) wajib mengembalikan fokus ke input/trigger, form/sheet dengan state kotor wajib mengaktifkan `useUnsavedGuard`, dan seluruh ikon dekoratif `*Icon` wajib memakai `aria-hidden="true"`.
  - **Sheet Formulir & Detail:** `<SheetContent>` menggunakan `<Form className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">` dengan `<SheetFooter className="mt-4 px-0">` (agar tepi kiri/kanan tombol sejajar `16px` dengan `SheetHeader` dan input), atau `<Sheet>` detail menggunakan wadah scroll `min-h-0 flex-1 overflow-y-auto px-4 pb-6`.
  - **Tabel Data & Filter Toolbar:** Tabel operasional memakai `<DataTable striped ... />`; `toolbarFilters` membungkus tiap `<Select>` dengan `<div className="min-w-0 sm:flex-1 lg:flex-none">` dan `<SelectTrigger className="w-full lg:w-44">` (atau `lg:w-48`/`lg:w-52` bila label panjang) agar responsif di `320px` hingga `1440px`.
  - **Kode, JSON, & Pratinjau Prompt:** `MessageScrollerProvider` → `MessageScroller` → `MessageScrollerViewport` → `MessageScrollerContent` → `MessageScrollerItem` + `Message` + `Bubble` + `Marker`, disertai `<Pre>`, `<InlineCode>`, dan `<CodeProse>` ([src/components/ui/pre.tsx](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/components/ui/pre.tsx)) serta `<Kbd>` ([src/components/ui/kbd.tsx](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/components/ui/kbd.tsx)); **dilarang** merender `<pre>` atau `<kbd>` bertata-gaya ad-hoc di komponen fitur.
  - **Tipografi & Metrik:** Angka statistik/KPI memakai `type-kpi`; metadata, subteks tabel, dan cap waktu memakai `type-meta text-muted-foreground`; token/ID memakai `type-code`; judul kartu tambahan memakai `type-card-title`. **Dilarang** `text-[11px]`/`text-[0.75rem]` pada konten UI maupun override ukuran teks/lebar redundan pada `<Badge>`. Untuk sub-blok metrik atau ringkasan di dalam `<Card>`, gunakan permukaan matte `rounded-xl bg-surface p-3.5` (tanpa border kotak bersarang di dalam `Card`, tanpa `divide-y`, dan tanpa `CardContent className="pt-6"` tanpa `CardHeader`).
  - **Feedback & State:** `Alert`, `Empty`, `Badge`, `Skeleton`, `Spinner`, `toast` (`@base-ui/react`), `AlertDialog` (aksi destruktif/freeze).
- **Kepatuhan `check:rules`:** Setiap komponen yang ditambah lewat CLI `shadcn` wajib diperiksa untuk:
  - Menghapus seluruh komentar (`//`, `/* ... */`, `{/* ... */}`).
  - Memecah file jika melebihi `300` baris (`MAX_LINES_PER_FILE = 300`), misal memisahkan sub-komponen ke file terpisah.
  - Menjaga kedalaman `if` `<= 4` dan bebas explicit `any`.
  - Memastikan varian ukuran mobile tombol/aksi memenuhi `touch-target` (`>= 44px`).

---

## 10. Copywriting, UI States, & Gate Verifikasi

- **Bahasa Indonesia Operasional yang Spesifik:** Gunakan kalimat aktif dan label aksi spesifik (_"Kirim ke Tutor"_, _"Selesaikan Sesi Soal"_, _"Simpan Rating"_, _"Buka Kunci Sesi"_), bukan kata generik (_"Lanjutkan"_, _"Submit"_). Gunakan elipsis tunggal `…` (bukan `...`) pada seluruh placeholder, label loading (_"Memuat sesi…"_), dan tombol/menu yang membuka tindakan lanjutan.
- **3 State Wajib pada Setiap View Data:** Setiap komponen/halaman yang menampilkan data wajib memiliki **Empty State** (menjelaskan sebab + aksi berikutnya), **Loading State** (kontekstual, tidak berkedip kasar), dan **Error State** (menjelaskan masalah + tombol coba ulang).
- **Higiene Notifikasi Toast & Alert Error:** Pesan umpan balik (`formatApiFeedback` / `notifyApiError` / `FormErrorAlert`) wajib ringkas, berorientasi aksi, serta tidak mengulang makna yang sama antara judul dan deskripsi. Dilarang menampilkan UUID `Ref:` / `Referensi:` maupun pesan teknis mentah pada kesalahan `4xx` atau toast rutin (`requestId` hanya untuk kegagalan server `>= 500`), dan probe sesi latar belakang atau status `401` di `/login` wajib membersihkan state secara senyap tanpa toast error merah.
- **Verifikasi Wajib Sebelum Selesai:**
  1. Preview setiap komponen UI baru/dimodifikasi di **Ladle** (`bun run ui:build`) pada mode **Light** dan **Dark**.
  2. Jalankan `bun run format:check`, `bun run lint`, `bun run typecheck`, `bun run check:rules`, dan `bun run build`.
  3. Verifikasi layout & navigasi keyboard (`Tab`, `Enter`, `Space`, `Escape`, Skip Link) di Playwright pada lebar `320px`, `390px`, `768px`, `1024px`, dan `1440px` tanpa _horizontal overflow_ atau elemen terpotong.
  4. Lakukan audit kepatuhan anti-slop mengacu pada [antislop-ai.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/antislop-ai.md) sebelum menyatakan antarmuka selesai.
