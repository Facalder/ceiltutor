# AGENTS.md — CeilTutor Engineering & Experiment Integrity Rules

Proyek ini adalah **platform eksperimen terkendali** (bukan sekadar chatbot) untuk menguji kebijakan **Hint Ceiling (`HC0–HC3`)** berbasis bukti proses pada tutor debugging LLM.

## Workflow Wajib Setiap Sesi

1. Sebelum mulai coding, baca file terbaru di `logs/checkpoints/` (jika ada) untuk memahami konteks dan langkah terakhir.
2. Setelah selesai bekerja pada sebuah fitur/sesi, perbarui `logs/checkpoints/YYYY-MM-DD-<topik>.md` dengan format:
   - **Completed**
   - **In Progress**
   - **Blockers/Bugs**
   - **Next Immediate Step**
3. Keputusan final yang berdampak pada arsitektur atau metodologi riset wajib dipromosikan dari `logs/` ke `docs/`.

---

## Arsitektur & Struktur Direktori

- `src/app/` — Next.js App Router (`(auth)`, `(student)`, `(admin)`, `(rater)`, dan `api/[[...route]]/route.ts`).
- `src/server/` — Kode khusus backend. **Wajib** `import 'server-only'` di baris pertama setiap file.
  - `src/server/api/` — Route modules Hono (`/api/v1/*`)
  - `src/server/auth/` — Better Auth & RBAC middleware
  - `src/server/db/` — Koneksi Neon, Drizzle schema, & migrations
  - `src/server/llm/` — `@google/genai` client, Stage 1 extractor, Stage 2 generator, prompts
  - `src/server/policy/` — Pure deterministic engine `HC0–HC3` & cumulative evidence reducer
- `src/features/` — Modul frontend berbasis domain (`components/`, `hooks/`, `api/`). UI menggunakan **Base UI** (`@base-ui/react`).
- `src/shared/` — Kode bersama client & server (Zod schemas, types, constants).
- `src/lib/` — Utilities (`axios.ts`, `query-client.ts`).
- `docs/` — Dokumentasi resmi ter-track Git (`adr/`, `prompt-registry.md`, `experiment-protocol.md`, `ep-test-matrix.md`, `api-contract.md`, `testing-strategy.md`).
- `logs/` — Working logs pribadi (**gitignored**).
- `tests/` — `unit/` (Vitest), `integration/` (Vitest), `e2e/` (Playwright), `load/` (Bun concurrency scripts).

---

## Rule 1: React Hooks, State Management, & Data Fetching

- **Dilarang `useFetch` custom atau `useEffect` untuk server state.** Semua request API Hono wajib melalui `api/*.ts` menggunakan `apiClient` (`src/lib/axios.ts`) dan dibungkus **TanStack Query** (`useQuery`, `useMutation`).
- **Pisahkan Server State vs UI State:** Gunakan `useState` hanya untuk ephemeral local UI state (teks input, status modal, tab aktif). Jangan pernah menyalin hasil `useQuery` ke `useState`.
- **Derived State:** Hitung langsung saat render, jangan memakai kombinasi `useEffect` + `useState`.
- **Minimalkan `useEffect`, `useMemo`, `useCallback`:** Gunakan `useEffect` hanya untuk sinkronisasi eksternal (auto-scroll chat, keyboard shortcut, timer).

## Rule 2: Boundary `'use client'`, `'use server'`, dan `server-only`

- **RSC by Default:** Semua `page.tsx` dan `layout.tsx` adalah React Server Components.
- **Push `'use client'` ke Leaf Components:** Tandai `'use client'` hanya pada komponen interaktif terkecil.
- **Single API Layer via Hono:** Jangan mencampur Next.js Server Actions (`'use server'`) dengan Hono `/api/v1/*`. Semua mutasi dan query klien melewati Hono.
- **Wajib `import 'server-only'` di `src/server/**`:** Baris pertama setiap file di `src/server/` wajib `import 'server-only'`.

## Rule 3: Security & Experiment Integrity

- **Zero Client Trust:** Klien tidak boleh mengirim `condition`, `current_ceiling`, `cumulative_evidence`, atau `system_prompt`. Server membaca semuanya dari DB berdasarkan sesi Better Auth yang terverifikasi.
- **Strict Blinding:** Endpoint `POST /api/v1/chat` untuk `student` hanya boleh mengembalikan `{ turnId, tutorResponse, createdAt }`. Dilarang mengembalikan `condition`, `lockedCeiling`, `extractedEvidence`, atau `promptVersion` ke klien mahasiswa.
- **Isolasi Prompt & Validasi Input:** Pisahkan `systemInstruction` Gemini secara tegas dari pesan mahasiswa, dan validasi batas panjang pesan (`NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH` dari `.env`) di Zod.
- **RBAC & Env Secrets:** Semua secret, kredensial, URL, parameter model LLM, dan konfigurasi operasional wajib berasal dari `.env` (terdokumentasi di `.env.example`) serta divalidasi via `src/server/env.ts` (server) atau `src/shared/env.ts` (`NEXT_PUBLIC_*`). Dilarang keras hardcode secret/URL/konfigurasi atau membaca `process.env` langsung di luar modul env validator dan entrypoint CLI config. Jangan pernah memberi prefix `NEXT_PUBLIC_` pada secret/API key.
- **Wajib Security Review (`security-audit`):** Sebelum menyatakan sebuah fitur atau perubahan selesai—terutama yang menyentuh API, auth, `.env`, logging, rate limiter, caching, maupun client state—wajib melakukan pemeriksaan keamanan berbasis trust-boundary mengacu pada skill `.agents/skills/security-audit/SKILL.md` (pastikan validasi input, redaction log, isolasi header/proxy, dan blinding eksperimen tetap terjaga).

## Rule 4: Database Rules (Neon PostgreSQL + Drizzle)

- **Driver Transaksi:** Gunakan `Pool` (`drizzle-orm/neon-serverless`) dengan `DATABASE_URL` (`-pooler`) untuk runtime agar `db.transaction(...)` interaktif berjalan penuh, dan `DIRECT_DATABASE_URL` untuk migrasi `drizzle-kit`.
- **Jangan Panggil LLM di Dalam Transaksi DB:** Jalankan Gemini Stage 1 & Stage 2 di luar transaksi; buka `db.transaction(...)` singkat hanya untuk commit `chat_turns` + update `tutor_sessions`.
- **Append-Only Research Logs:** `chat_turns` dan `consent_records` bersifat insert-only selama eksperimen (tidak ada `UPDATE`/`DELETE`).
- **Neon Branching:** Gunakan branch terpisah `dev`, `pilot`, dan `main` (production).

## Rule 5: Git Quality Gates, Commit, Branching, Lisensi, & CI/CT

- **Commit (Full Bahasa Indonesia):** Wajib mengikuti Conventional Commits dengan `<deskripsi>`, `body`, dan `footer` sepenuhnya dalam **Bahasa Indonesia** huruf kecil (`feat(policy): tambah pemetaan deterministik batas petunjuk hc0-hc3`, `fix(llm): tangani fallback json tahap 1 saat output tidak valid`), diverifikasi `commitlint`.
- **Aturan Branching:** Gunakan tiga branch utama yang selaras dengan Neon (`dev` untuk integrasi pengembangan, `pilot` untuk uji pendahuluan, `main` untuk produksi/eksperimen utama yang terproteksi). Branch kerja wajib dibuat dari `dev` (`feat/*`, `fix/*`, `refactor/*`, `docs/*`, `test/*`, `chore/*`) dengan format `kebab-case`, atau `hotfix/*` dari `main` pasca-freeze. Merge ke branch utama wajib via Pull Request (`.github/PULL_REQUEST_TEMPLATE.md`) dan hapus branch kerja setelah merge.
- **Lisensi & Kontributor:** Repositori bersifat **non-open-source** (lihat `LICENSE`). Kontributor diperbolehkan mengajukan Pull Request dengan mengikuti seluruh standar di `CONTRIBUTING.md`, `SECURITY.md`, dan persetujuan kontribusi di `LICENSE`.
- **Pre-commit & Pre-push (Lefthook):** `pre-commit` menjalankan `oxfmt --check`, `oxlint`, `bunx tsc --noEmit`, dan `bun run check:rules`; `pre-push` menjalankan `bun run test:unit`.
- **CI & CT (`.github/workflows/`):**
  - **CI (`ci.yml`):** Berjalan otomatis pada setiap `push`/`pull_request` ke `main`, `pilot`, dan `dev` untuk memverifikasi `format:check`, `lint`, `typecheck`, `check:rules`, `commitlint` PR, `test:coverage` (`lcov`), dan `build`. Khusus `push` ke branch `main`, CI melanjutkan ke analisis **SonarCloud** (`sonar-project.properties`, `Facalder_ceiltutor`) sesuai batas Free Plan.
  - **CT (`ct.yml`):** Berjalan pada `push`/`pull_request` ke `pilot`/`main`, jadwal malam harian, dan pemicu manual untuk menjalankan `test:coverage`, `check:rules`, `bun audit --audit-level=high`, serta Playwright E2E / matriks _Equivalence Partitioning_.
- **Experiment Freeze:** Setelah pilot study selesai, lakukan code & prompt freeze dengan tag Git `v1.0.0-experiment-frozen`.

## Rule 6: Environment Discipline, Zero Comments, & Modularity

- **Selalu Gunakan `.env`:** Seluruh secret, URL layanan, konfigurasi database, parameter LLM (`model`, `temperature`, `topP`, timeout), rate limit, dan konstanta operasional yang bergantung pada environment wajib didefinisikan di `.env` dan divalidasi lewat Zod. Hanya konstanta domain eksperimen yang bersifat tetap dan non-sensitif (misal enum `HC0–HC3`) yang boleh berada di `src/shared/constants.ts`.
- **Zero Comments di Kode:** Dilarang menulis komentar dalam bentuk apa pun (`//`, `/* ... */`, `/** ... */`, `{/* ... */}`) di dalam file kode (`src/`, `tests/`) maupun konfigurasi `.ts`/`.tsx`/`.mjs` milik proyek. Jaga kejelasan kode lewat penamaan variabel, tipe, dan pemecahan fungsi yang deskriptif; simpan penjelasan arsitektur atau rasional teknis di `docs/`.
- **Maksimal 300 LOC per File:** Setiap file source code maksimal **300 line of code (LOC)**. Jika sebuah file melebihi atau mendekati 300 baris, wajib dipecah menjadi modul/file yang lebih kecil dan modular sesuai tanggung jawabnya (misal memisahkan `schema`, `types`, `helpers`, `handlers`, `hooks`, `components`).
- **Kompleksitas Rendah & Penyederhanaan Kode:** Jaga kode tetap sederhana, langsung, dan mudah dibaca. Hindari _over-engineering_, abstraksi berlapis yang tidak perlu, maupun _nested branching_ yang dalam; gunakan _early return_, fungsi kecil ber-tanggung-jawab tunggal, dan solusi paling minimal yang efektif.
