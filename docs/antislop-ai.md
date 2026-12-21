# Anti-Slop AI Rules — CeilTutor UI, Layout, & Copywriting Guardrails

Dokumen ini menjadi pendamping wajib [design-spec.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/design-spec.md) untuk mencegah tampilan antarmuka, tata letak, maupun teks CeilTutor jatuh ke pola generik hasil generasi AI (_distributional convergence / AI slop_).

---

## 1. Prinsip Inti: _Anti-Pile-Up_ & Tujuan Eksplisit

Berdasarkan analisis pola visual _"20 Signs a Design Is AI Slop"_ (`jonahwest.ai` — _"None of these are bad alone, the pile-up..."_) serta kerangka _Purpose-Gate_:

1. **Larangan Mutlak (_Hard Bans_):** Pola yang merusak integritas riset, keterbacaan, atau secara langsung menandai template AI tanpa nilai guna — **dilarang tanpa pengecualian**.
2. **Aturan Terkendali (_Purpose-Gate_):** Elemen yang masih sah dipakai **hanya** jika memiliki alasan fungsional spesifik yang dapat dijelaskan dalam satu kalimat (misal alur sekuensial nyata atau indikator status live nyata).
3. **Batas Klaster (_Anti-Pile-Up Rule_):** Sebuah layar **gagal audit antislop** apabila **3 atau lebih** pola kondisional menumpuk pada satu tampilan sekaligus (contoh: tombol berpanah + kartu bersusun + penomoran seksi + warna latar dekoratif). Desain harus terasa disengaja untuk tugas debugging/riset CeilTutor, bukan meniru halaman SaaS generik.

---

## 2. Pemetaan 20 Tanda AI Slop ke Aturan CeilTutor

### A. Tipografi & Copywriting (8 Tanda)

|   #    | Tanda AI Slop (dari Referensi)                                            | Status di CeilTutor     | Aturan Praktis di CeilTutor                                                                                                                                                                                                              |
| :----: | :------------------------------------------------------------------------ | :---------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **2**  | **Little dots between words** (`Cepat · Aman · Pintar`)                   | **Dilarang**            | Jangan gabungkan fragmen kata dengan titik tengah dekoratif di judul, subtitle, atau nav. Gunakan kalimat utuh atau metadata terstruktur (misal `Go · Pertemuan 1` hanya sebagai metadata pasangan nilai nyata).                         |
| **3**  | **Overusing eyebrows** (label kecil berulang di atas tiap judul)          | **Dilarang**            | Judul halaman dan judul seksi harus langsung berdiri sendiri. Jangan taruh label kategori kecil di atas setiap `h1`/`h2`.                                                                                                                |
| **5**  | **One italic word in the headline** (_"Belajar debugging lebih *cepat*"_) | **Dilarang**            | Jangan menekankan satu kata di headline dengan gaya miring dekoratif. Gunakan struktur kalimat lugas dan weight tipografi konsisten.                                                                                                     |
| **8**  | **The word "quiet"** (kata sifat puitis abstrak: _quiet, calm, serene_)   | **Dilarang di UI Copy** | Hindari kata puitis/pemasaran abstrak (_"Tenang"`, `"Mulus"`, `"Elegan"`, `"Cerdas"`, `"Tanpa batas"`_). Jelaskan aksi atau kondisi nyata (_"Sesi aktif 45 menit"_).                                                                     |
| **12** | **Instrument Serif** (dipakai seragam agar terasa "editorial")            | **Dilarang**            | Tipografi CeilTutor dikunci ke **`IBM Plex Sans` + `IBM Plex Mono`** di [src/app/css/typography.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/typography.css). Jangan menyisipkan font serif dekoratif. |
| **15** | **Pills above the headline** (kapsul/badge kecil di atas `h1`)            | **Dilarang**            | Jangan taruh pil berborder atau badge status di atas judul halaman utama untuk mengulang konteks yang sudah tertulis di `h1`.                                                                                                            |
| **16** | **The word "real"** (_real results, real intelligence, nyata/asli_)       | **Dilarang di UI Copy** | Hindari kata klaim subjektif tanpa bukti. Tunjukkan fakta konkret (bahasa soal, jumlah test case, batas karakter).                                                                                                                       |
| **18** | **Two word sentences** (_"Debug cepat. Belajar dalam. Tanpa gangguan."_)  | **Dilarang**            | Jangan gunakan rentetan kalimat pendek 2–3 kata (_staccato drama_) sebagai gaya penulisan judul, deskripsi, maupun empty state.                                                                                                          |

### B. Warna, Atmosfer, & Dekorasi Visual (6 Tanda)

|   #    | Tanda AI Slop (dari Referensi)                                     | Status di CeilTutor   | Aturan Praktis di CeilTutor                                                                                                                                                                                                   |
| :----: | :----------------------------------------------------------------- | :-------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **4**  | **Cream backgrounds** (latar krem hangat generik)                  | **Dilarang**          | Gunakan palet netral terkalibrasi + dominasi Tailwind Blue di [src/app/css/color.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/color.css), bukan latar krem dekoratif.                       |
| **6**  | **Sparkle icons** (✨ `Sparkles`, `Wand2`, `Bot`, `Robot`)         | **Dilarang**          | Jangan pakai ikon _sparkle_/sihir/robot untuk menandakan tutor LLM. Gunakan ikon aksi teknis Phosphor (`duotone`) yang akurat (`PaperPlaneTiltIcon`, `CodeIcon`, `TerminalIcon`, `CheckIcon`, `LockIcon`, `WarningIcon`).     |
| **10** | **Pulsing green dots** (titik hijau berdenyut tanpa henti)         | **Kondisional Ketat** | Dilarang sebagai hiasan "AI Online". Hanya boleh dipakai untuk **status operasional live nyata** (misal status `Gerbang Terbuka` di konsol moderator), tanpa animasi berdenyut terus-menerus, dan wajib disertai teks status. |
| **11** | **Blurry glows behind the hero** (orb/glow blur di latar belakang) | **Dilarang**          | Dilarang total. Tidak boleh ada `blur-3xl` dekoratif atau radial glow di belakang hero, kartu, maupun panel chat.                                                                                                             |
| **13** | **Colored left borders** (garis vertikal aksen di sisi kiri kartu) | **Kondisional Ketat** | Dilarang pada kartu katalog, kartu soal, atau panel statistik biasa. Hanya boleh dipakai pada komponen **`Alert` semantik** (`destructive`, `warning`, `success`, `info`) untuk menandai urgensi status.                      |
| **20** | **Dithering** (tekstur noise / halftone / grid retro dekoratif)    | **Dilarang**          | Dilarang pada latar belakang, kartu, atau header karena mengganggu kontras teks panjang dan keterbacaan kode Go/Java.                                                                                                         |

### C. Komponen, Tombol, & Struktur Layout (6 Tanda)

|   #    | Tanda AI Slop (dari Referensi)                                               | Status di CeilTutor   | Aturan Praktis di CeilTutor                                                                                                                                                                                                                                                              |
| :----: | :--------------------------------------------------------------------------- | :-------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1**  | **Arrows on every button** (`→` / `↗` di semua CTA)                          | **Kondisional Ketat** | Dilarang dipasang otomatis di setiap tombol. Panah hanya sah pada tautan navigasi keluar atau alur bertahap yang berpindah halaman (_"Lanjut ke Katalog Soal →"_). Tombol eksekusi seperti _"Kirim ke Tutor"_, _"Simpan Rating"_, _"Masuk Lab"_ tanpa panah.                             |
| **7**  | **Everything in a card** (kotak-di-dalam-kotak di seluruh layar)             | **Dilarang**          | Jangan bungkus setiap daftar, teks, dan filter ke dalam `Card` terpisah. Gunakan whitespace (Gestalt proximity), kontras permukaan (`bg-surface`), hierarki tipografi, atau zebra striping; batasi pembungkusan maksimal 2 lapis kotak (pakai `borderless` bila butuh pemisahan ringan). |
| **9**  | **Numbered sections** (`01`, `02`, `03` dekoratif di tiap bagian)            | **Kondisional Ketat** | Dilarang untuk menomori seksi konten umum atau admin dashboard. Nomor langkah hanya sah pada **progres alur wajib yang memang berurutan** (misal tahapan _Consent → Soal → Sesi → TAM_).                                                                                                 |
| **14** | **Three icon cards in a row** (grid 3 kartu identik: ikon + judul + 2 baris) | **Dilarang**          | Jangan bangun layout fitur atau dashboard memakai template 3 kartu seragam. Rancang tampilan sesuai keputusan utama pengguna di layar tersebut (split workspace, triage queue, tabel operasional).                                                                                       |
| **17** | **Made up stats** (angka fiktif, persentase palsu, dummy KPI)                | **Dilarang Keras**    | Seluruh angka di UI wajib berasal dari respons API nyata (`Cohen's kappa`, jumlah turn, skor TAM, sesi aktif) atau tidak ditampilkan sama sekali. Melanggar aturan ini merusak integritas riset.                                                                                         |
| **19** | **Sections fading on a scroll** (fade-in/slide-up tiap kali scroll)          | **Dilarang**          | Dilarang memakai animasi _scroll-reveal_ pada seksi, kartu, atau baris tabel karena menghambat pemindaian cepat di workspace belajar dan admin.                                                                                                                                          |

---

## 3. Aturan Tambahan Anti-Slop untuk Aplikasi & Copywriting

Selain 20 tanda di atas, terapkan aturan berikut untuk mencegah _app slop_ dan _prose slop_:

1. **Anti-Template Dashboard (`Sidebar + 4 Stat Card + Chart + Table` Tanpa Tujuan):**
   - Jangan memaksa membuat 4 kartu KPI di atas halaman admin/rater bila pengguna langsung membutuhkan tabel/antrean keputusan. Letakkan fokus utama layar di bagian atas.
   - Jangan pernah menampilkan _chart_ tanpa pertanyaan analitik eksplisit pada judulnya, atau _activity feed_ dengan nama fiktif (`"Budi mengubah soal 2 jam lalu"`).
2. **Anti-Slop Data Dummy & Atribut Kontrol Form:**
   - Placeholder field form wajib menunjukkan pola nyata atau instruksi jelas yang diakhiri karakter elipsis tunggal `…` (`Contoh: 2201020045…`, `Pilih sesi lab…`), dilarang memakai tiga titik ASCII (`...`) maupun nama fiktif generik (`John Doe`, `Lorem ipsum`, `"Mari bangun sesuatu"`).
   - Kontrol formulir wajib lengkap secara semantik (`name`, `autoComplete`, `inputMode`, `spellCheck={false}` & `translate="no"` untuk kode/ID/JSON, `SelectGroup`, `aria-describedby` / `aria-invalid`, fokus otomatis ke error pertama, restorasi fokus saat clear, dan `aria-hidden="true"` pada ikon dekoratif).
3. **Anti-Slop Teks AI (`Signs of AI Writing`):**
   - **Dilarang karakter em dash (`—`) di teks copywriting UI** (kecuali pemisah formal judul dokumen di metadata bila disepakati; di paragraf, deskripsi error, toast, dan label UI gunakan koma, titik, atau titik dua).
   - **Dilarang _Rule of Three_ paksa** dan **Negative Parallelism** (_"Bukan sekadar X, melainkan Y"_).
   - **Dilarang CTA generik** (_"Mulai Sekarang"_, _"Pelajari Lebih Lanjut"_, _"Jelajahi"_). Setiap CTA harus menamai aksi + objek (_"Mulai Sesi Debugging"_, _"Ekspor Data RQ1 (CSV)"_).
   - **Dilarang emoji dekoratif** di heading, tab, tombol, atau daftar fitur.
4. **Anti-Kloning Produk Lain:**
   - Referensi struktur dari **Grok** (`grok.com` / `docs.grok.com`) dipakai hanya untuk ergonomi layout, komponen, dan permukaan matte netral; identitas warna tetap menggunakan dominasi **Tailwind Blue** di [src/app/css/color.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/color.css) dan tipografi [src/app/css/typography.css](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/src/app/css/typography.css), serta dilarang menyalin logo, copy, atau elemen merek Grok/Linear/Vercel/ChatGPT.
5. **Kejujuran 3 State (`Empty`, `Loading`, `Error`):**
   - Dilarang menampilkan placeholder kosong bertuliskan `"Tidak ada data"` tanpa alasan. Nyatakan kondisi sebenarnya (_"Belum ada turn yang perlu dinilai untuk paket soal ini"_ + tombol reset filter atau muat ulang).
6. **Anti-`<hr>` & Minim Garis Pemisah (`Space-First Separation`):**
   - **Dilarang memakai tag `<hr>`** (diverifikasi otomatis oleh `bun run check:rules`) dan dilarang memasang garis pemisah (`Separator`, border berulang) di antara seksi halaman, di dalam `Card`, maupun di setiap baris daftar panjang.
   - Gunakan 6 teknik pemisah alami: (1) **Whitespace** (jarak intra-grup `~16px` vs antar-seksi `48–64px`), (2) **Kontras Latar Halus** (`bg-background` vs `bg-surface`), (3) **Hierarki Tipografi** pada heading seksi, (4) **Kontainer/Card Borderless** (`Card variant="borderless"`), (5) **Zebra Striping** (`Table striped` / `.zebra-rows` latar `3–5%` pada tabel/daftar padat), dan (6) **Alignment Grid Konsisten**.
   - Garis pemisah (`Separator` atau border `1px`) hanya diizinkan secara hemat pada menu dropdown/popover sempit, batas footer dengan latar sama, atau ruang ponsel/split-pane yang sangat padat data.
7. **Higiene Pesan Error & Anti-Kebocoran Diagnostik:**
   - **Dilarang menempelkan UUID `(Ref: ...)` / `Referensi:`** pada toast atau alert error `4xx` (`400`, `401`, `403`, `404`, `409`, `429`) dan dilarang mengulang kalimat yang sama antara judul dan deskripsi error (misal `"Sesi berakhir"` + `"Sesi ... telah berakhir"`).
   - **Dilarang membocorkan pesan exception JS mentah** (`TypeError`, `JSON.parse`, proxy HTML) atau mengagetkan pengguna dengan toast merah `"Sesi berakhir"` saat berada di halaman `/login` maupun dari sinkronisasi sesi latar belakang.
8. **Disiplin Gaya Minimal (_Bare Primitive First_):**
   - **Dilarang** menambahkan `className` / style ad-hoc pada primitif UI (`Button`, `Badge`, `Card`, `Field`, `Form`, `Input`, `Select`, `Switch`, `Sheet`, `Pre`, `Kbd`, `DataTable`) kecuali benar-benar dibutuhkan untuk tata letak/grid/scroll atau `@utility` resmi (`type-*`, `zebra-rows`, `scroll-contain`). Konsistensi antar-layar dicapai dengan membiarkan primitif tampil apa adanya tanpa variasi lokal (`rounded-lg` vs `rounded-xl`, `text-[11px]` vs `type-meta`, `<label border>` switch box, atau `<pre>` manual).

---

## 4. Daftar Referensi & Rekomendasi Eksternal (Terverifikasi)

Gunakan rujukan eksternal berikut saat meninjau atau menyempurnakan komponen, tipografi, UX, dan audit anti-slop CeilTutor:

| Kategori                                              | Sumber / Referensi                                                                                                                                                  | Fokus & Penerapan Langsung di CeilTutor                                                                                                                                                             |
| :---------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Anti-Slop Frontend & _Distributional Convergence_** | Anthropic `frontend-design` Art Direction & Konsep _Distributional Convergence_ ([claude.com](https://claude.com))                                                  | Memahami mengapa LLM default jatuh ke rata-rata statistik (Inter/purple gradient/3-card grid) dan pentingnya _art direction_ eksplisit + _negative blocklist_ sebelum menulis CSS.                  |
| **Anti-Slop Penulisan & Prosa**                       | Wikipedia `WikiProject AI Cleanup` — _Signs of AI writing_ ([wikipedia.org](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing))                           | Audit kalimat UI, panduan consent, empty state, dan pesan error Bahasa Indonesia agar bebas _buzzword_, _rule of three_, _inflated significance_, dan _em dash_ berlebih.                           |
| **Tipografi Web & Keterbacaan**                       | Matthew Butterick — _Practical Typography_ ([practicaltypography.com](https://practicaltypography.com/))                                                            | Dasar penetapan `prose-measure` (`65ch`), perbandingan skala ukuran, _leading_, dan _optical hierarchy_ tanpa trik dekoratif.                                                                       |
| **Taktik Visual Developer-First**                     | Adam Wathan & Steve Schoger — _Refactoring UI_ ([refactoringui.com](https://www.refactoringui.com/))                                                                | Prinsip memakai _font weight_ & kontras warna sebelum ukuran, mengurangi border kotak berlebih (_border-everything_), serta struktur whitespace.                                                    |
| **Arsitektur Komponen Aksesibel**                     | Heydon Pickering — _Inclusive Components_ ([inclusive-components.design](https://inclusive-components.design/))                                                     | Panduan semantik HTML & WAI-ARIA untuk tab, dialog, toggle, dan antrean kontrol berbasis keyboard (melengkapi `@base-ui/react`).                                                                    |
| **Standar Aksesibilitas Resmi**                       | W3C _Web Content Accessibility Guidelines (WCAG) 2.2_ ([w3.org/TR/WCAG22](https://www.w3.org/TR/WCAG22/))                                                           | Standar wajib kontras teks `4.5:1` (SC 1.4.3), kontras batas kontrol & ikon `3:1` (SC 1.4.11), indikator fokus (SC 2.4.13), dan target minimum sentuh (SC 2.5.8).                                   |
| **Ergonomi Interaksi & Gerak**                        | Apple _Human Interface Guidelines_ & _Designing Fluid Interfaces_ ([developer.apple.com/design](https://developer.apple.com/design/))                               | Standar target sentuh `44×44pt`, respon instan _pointer-down_, transisi simetris berjangkar pada trigger, serta dukungan _reduced motion_ & _reduced transparency_.                                 |
| **Psikologi UX & Beban Kognitif**                     | Nielsen Norman Group ([nngroup.com](https://www.nngroup.com/)) & _Laws of UX_ ([lawsofux.com](https://lawsofux.com/))                                               | Penerapan _Cognitive Load Theory_, _Progressive Disclosure_, _Hick's Law_, _Tesler's Law_, _Fitts's Law_, dan _Law of Common Region_ pada split IDE-chat mahasiswa, triage rater, dan konsol admin. |
| **Referensi Visual & Audit Anti-Slop**                | Jonah West — _20 Signs a Design Is AI Slop_; serta skill lokal proyek: `antislop`, `antislop-ui`, `antislop-copywriting`, `antislop-human`, `antislop-layoutmobile` | Checklist audit akhir sebelum PR/merge untuk memverifikasi nol klaster AI slop pada seluruh halaman dan stories Ladle.                                                                              |

---

## 5. Checklist Audit Cepat (Wajib Lolos Sebelum Selesai)

- [ ] Tidak ada satu pun tanda **Hard Ban** dari 20 daftar AI slop (#2, #3, #4, #5, #6, #7, #8, #11, #12, #14, #15, #16, #17, #18, #19, #20) di UI maupun copy.
- [ ] Elemen kondisional (#1 panah CTA, #9 nomor seksi, #10 status dot, #13 border kiri Alert) memiliki alasan fungsional eksplisit dan **tidak menumpuk >= 3 sekaligus** dalam satu layar.
- [ ] Semua copy Bahasa Indonesia aktif, spesifik pada aksi, bebas `—`, bebas emoji dekoratif, dan bebas angka fiktif.
- [ ] Tidak ada kebocoran _Strict Blinding_ (`treatment`/`control`/`pilot`/`HC0–HC3`) pada UI mahasiswa maupun moderator.
- [ ] Nol elemen `<hr>` dan pemisahan antar-seksi/daftar mengutamakan whitespace, kontras permukaan, tipografi, borderless card, atau zebra striping daripada divider berlebih.
- [ ] Seluruh kontrol form role memiliki `name`, `autoComplete`, `placeholder="…"` (tanpa `...`), `<SelectGroup>` di `<SelectContent>`, fokus error pertama/restorasi fokus, serta `aria-hidden="true"` pada ikon dekoratif tanpa `transition-all`.
- [ ] Setiap view memiliki _Empty_, _Loading_, dan _Error state_ yang jujur serta lolos pemeriksaan di Ladle dan 5 viewport uji (`320`, `390`, `768`, `1024`, `1440`).
