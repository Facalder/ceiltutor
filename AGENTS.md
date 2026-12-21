# AGENTS.md — CeilTutor Engineering & Experiment Integrity Rules

Proyek ini adalah **platform eksperimen terkendali** (bukan sekadar chatbot) untuk menguji kebijakan **Hint Ceiling (`HC0–HC3`)** berbasis bukti proses pada tutor debugging LLM.

## Workflow Wajib Setiap Sesi

1. Sebelum mulai coding, baca file terbaru di `logs/checkpoints/` (jika ada) untuk memahami konteks dan langkah terakhir.
2. **Terapkan Decision Gate (Code-Only vs Code-for-Design) sebelum mulai bekerja:**
   - **Code-Only** (`src/server/**`, `src/shared/**`, `src/lib/**`, `src/features/*/api/**`, `src/features/*/hooks/**`, `src/features/*/types.ts`, skema DB/migrasi, `tests/**`, `scripts/**`): gunakan [AGENTS.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/AGENTS.md) + skill `ponytail` & `security-audit`. Tidak perlu membaca `DESIGN.md` atau skill desain.
   - **Code-for-Design** (`src/app/**/*.css`, `src/app/**/layout.tsx`, `src/app/**/page.tsx`, `src/app/**/error.tsx`, `src/app/**/global-error.tsx`, `src/app/**/not-found.tsx`, `src/components/ui/**`, `src/features/*/components/**`, `stories/**`, `.ladle/**`): wajib membaca **[docs/design-spec.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/design-spec.md)** (_single source of truth_ desain) dan **[docs/antislop-ai.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/antislop-ai.md)** (_anti-AI-slop rules_) **bersama** [AGENTS.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/AGENTS.md), serta menerapkan skill `/tailwind-design-system`, `/design-taste-frontend`, `/web-design-guidelines`, `/apple-design`, `ponytail`, dan `security-audit`.
   - **Hybrid (Full-Stack Fitur Frontend):** kerjakan dari dalam ke luar — selesaikan lapis kontrak/data (`shared/`, `api/`, `hooks/`, `types.ts`) dalam mode **Code-Only** terlebih dahulu, lalu bangun lapis UI (`components/`, `app/`, `stories/`) dalam mode **Code-for-Design**.
3. **Wajib Terapkan Skill `ponytail` & `security-audit` pada Setiap Pembuatan Kode:**
   - **`ponytail` (`/home/calderaly/.agents/skills/ponytail/SKILL.md`):** Prioritaskan solusi paling sederhana, minimal, mudah dibaca/ditracing, YAGNI, tanpa abstraksi berlebihan maupun kode mati—dengan pengecualian eksplisit pemisahan file tipe terpusat (`<feature>.types.ts` / `types.ts`) demi keterbacaan dan kemudahan tracing.
   - **`security-audit` (`.agents/skills/security-audit/SKILL.md`):** Jalankan pemeriksaan keamanan berbasis trust-boundary (validasi input, RBAC, anti-TOCTOU/atomicity, redaction log, isolasi proxy/CSRF, dan strict blinding eksperimen) sebelum menyatakan perubahan selesai.
4. Setelah selesai bekerja pada sebuah fitur/sesi, perbarui `logs/checkpoints/YYYY-MM-DD-<topik>.md` dengan format:
   - **Completed**
   - **In Progress**
   - **Blockers/Bugs**
   - **Next Immediate Step**
5. Keputusan final yang berdampak pada arsitektur, desain, atau metodologi riset wajib dipromosikan dari `logs/` ke `docs/`.

---

## Arsitektur & Struktur Direktori

- `src/app/` — Next.js App Router (`(auth)`, `(student)` di `/lab/*`, `(dashboard)` di `/dashboard/*`, dan `api/[[...route]]/route.ts`).
- `src/server/` — Kode khusus backend. **Wajib** `import 'server-only'` di baris pertama setiap file.
  - `src/server/api/` — Bootstrap Hono app (`app.ts`), middleware global, error classes, response envelope, & `asyncHandler`
  - `src/server/auth/` — Better Auth, RBAC permissions (`permissions.ts`), & auth middleware
  - `src/server/db/` — Singleton Neon `Pool`, `DbExecutor`, Drizzle schema, migrations, pagination, query guard, & soft-delete
  - `src/server/llm/` — `@google/genai` client, Stage 1 extractor, Stage 2 generator, prompts
  - `src/server/policy/` — Pure deterministic engine `HC0–HC3` & cumulative evidence reducer
  - `src/server/modules/` — Modul fitur backend berbasis domain (`<feature>.controller.ts`, `<feature>.service.ts`, `<feature>.repository.ts`, `<feature>.types.ts`, serta opsional `.helpers.ts`/`.mapper.ts`)
- `src/features/` — Modul frontend berbasis domain (`components/`, `hooks/`, `api/`). UI menggunakan **Base UI** (`@base-ui/react`).
- `src/shared/` — Kode bersama client & server (Zod schemas, types, constants).
- `src/lib/` — Utilities (`axios.ts`, `query-client.ts`).
- `docs/` — Dokumentasi resmi ter-track Git (`adr/`, `prompt-registry.md`, `experiment-protocol.md`, `ep-test-matrix.md`, `api-contract.md`, `testing-strategy.md`, `design-spec.md`, `antislop-ai.md`).
- `logs/` — Working logs pribadi (**gitignored**).
- `tests/` — `unit/` (Vitest), `integration/` (Vitest), `e2e/` (Playwright), `load/` (Bun concurrency scripts).

---

## Rule 1: React Hooks, State Management, & Data Fetching

- **Dilarang `useFetch` custom atau `useEffect` untuk server state.** Semua request API Hono wajib melalui `src/features/<feature>/api/*.ts` menggunakan `apiClient` (`src/lib/axios.ts`) dan dibungkus **TanStack Query** (`useQuery`, `useMutation`). Dilarang mengimpor `axios` langsung di `src/features/**`/`src/app/**`, memanggil `fetch()` mentah di `src/features/**`, atau mengimpor `hono/client`.
- **Isolasi Layer Frontend (`api/` → `hooks/` → `components/`):**
  - `src/features/<f>/types.ts` (atau `*.types.ts`): file tipe khusus fitur yang murni berisi `import type` dan `export type`/`export interface` (dilarang `'use client'`, kode runtime, `@/lib/axios`, `@tanstack/react-query`, maupun `@base-ui/react`). Semua tipe domain/fitur wajib ditempatkan di sini atau `src/shared/` (kecuali `*Props` pada `components/` serta `*Options`/`*Return` pada `hooks/`).
  - `src/features/<f>/api/*`: murni kontrak call `apiClient` (dilarang `'use client'`, `react`, `@tanstack/react-query`, `@base-ui/react`, maupun mengimpor `hooks/`/`components/`).
  - `src/features/<f>/hooks/*`: membungkus TanStack Query/UI hook (dilarang mengimpor `@base-ui/react`, `components/`, atau menggabungkan `useEffect` + `apiClient`).
  - `src/features/<f>/components/*`: murni UI menggunakan `@base-ui/react` (**dilarang `@radix-ui/*`**) yang mengonsumsi `hooks/` (dilarang mengimpor `apiClient`, `@/lib/axios`, atau `../api/*` langsung).
  - Dilarang impor internal lintas fitur (`@/features/<other>/(api|hooks|components)/*`); antar-fitur hanya boleh berbagi lewat `src/shared/` atau barrel publik fitur bila ada.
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
- **Aturan Keamanan & Konkurensi Umum:**
  - **Atomic Counter & Anti-TOCTOU:** Seluruh counter keamanan, lockout, kuota, atau batas percobaan wajib diperbarui secara atomik di database (`col = col + 1` + `CASE WHEN ... RETURNING`); dilarang membaca nilai lama di JS lalu menimpanya (_read-then-overwrite_) karena rentan bypass oleh request paralel.
  - **Pemetaan Unique Constraint (`23505`):** Pelanggaran unique constraint PostgreSQL (`23505`) wajib dipetakan terpusat di `toAppError` (`src/server/api/errors.ts`) atau service menjadi `ConflictError` (`409`), tidak boleh bocor sebagai `500 INTERNAL_ERROR`.
  - **Proteksi CSRF & Sanitasi Key Pra-Validasi:** Seluruh endpoint mutasi Hono (`POST`/`PUT`/`PATCH`/`DELETE`) wajib dilindungi `csrfProtectionMiddleware` (`Origin` & `Sec-Fetch-Site: same-origin`). Key rate limiter yang dibaca sebelum `zValidator` wajib membatasi ukuran payload, panjang key, serta karakter yang diizinkan.
  - **Anti-Oracle Error Autentikasi:** Endpoint autentikasi publik dilarang membedakan status/pesan error antara akun tidak ditemukan dan akun terblokir/`banned` sebelum faktor verifikasi pertama (misalnya OTP gerbang lab) tervalidasi.
- **Aturan Keamanan Khusus Modul `auth` & `users`:**
  - **Lockout PIN & Single-Session:** `incrementCredentialFailure` pada `participant_credentials` wajib memakai atomic increment SQL di DB; `issueAndAuditSession` dan `activateStudentPin` wajib menangani `23505` dari `session_one_active_per_user_idx` / `participant_credentials_user_active_unique_idx` sebagai `ConflictError`.
  - **Sinkronisasi Kredensial & Pencabutan Sesi Mutasi User:** Perubahan `nim` pada `user` wajib menyinkronkan (atau me-revoke bila dikosongkan) `participant_credentials` aktif di transaksi yang sama; mutasi `role`, `experimentGroup`, `banned`, maupun `soft-delete` wajib langsung mencabut seluruh sesi terbuka (`isRevoked = true`).
  - **Isolasi RBAC Moderator & Blind Rater:** Proyeksi operasional `moderator` (`GET /api/v1/users/students-ops`) dilarang mengekspos `experimentGroup`, dan `credential:reset_pin` oleh moderator dibatasi hanya untuk target `role === 'student'`.
  - **Key Rate Limiter Login Lab:** `resolveLoginRateLimitKey` wajib menggabungkan identitas (`nim`/`email`) yang disanitasi dengan IP tepercaya (`TRUST_PROXY_HEADERS`) agar penyalahgunaan per-NIM dari luar tidak memblokir mahasiswa di dalam lab.
- **Aturan Cookie, Client Storage, Cache, & Filterisasi Feedback Error:**
  - **Cookie Sesi Eksklusif & Zero Token Persistence di Storage:** Token/identitas sesi wajib disimpan pada signed `HttpOnly` cookie (`SameSite=Lax`, `cookieCache: false`, `useSecureCookies` aktif di `production` non-loopback), terisolasi total dari `localStorage`/`sessionStorage`; rute sensitif (`/login`, workspace student/rater/admin) wajib mengirim `Cache-Control: no-store, no-cache, must-revalidate, private`.
  - **Draf Lokal Lab Aman:** Draf editor sementara dilarang disimpan ke `localStorage` dan wajib memakai `sessionStorage` per-tab dengan `userScope` terautentikasi (tanpa fallback `'anonymous'`), serta dibersihkan menyeluruh bersama `QueryCache` (`queryClient.clear()` + `clearAllDrafts()`) saat login, logout, dan `401`.
  - **Filterisasi Feedback Error UI (`api-error.ts` & `api-feedback.ts`):** Pesan error yang tampil ke UI wajib berbahasa Indonesia operasional, non-duplikatif antara judul dan deskripsi, serta bebas pesan exception JS/proxy mentah maupun token riset (`treatment`/`control`/`HC0–HC3`). **Dilarang** mengekspos `requestId` (`Ref:`/`Referensi:`) pada error `4xx` (`400`/`401`/`403`/`404`/`408`/`409`/`429`) maupun toast error rutin; `requestId` hanya boleh ditampilkan pada kegagalan server tak terduga `>= 500`.
  - **Senyap untuk Probe Auth Latar Belakang & Rute Login:** Probe sesi latar belakang (`useAuthSession` dengan `meta.suppressGlobalErrorToast`) dan respons `401` pada `/login` atau logout yang sudah kedaluwarsa wajib tetap memicu pembersihan cache (`onUnauthorized`), namun **dilarang** memunculkan toast error global `"Sesi berakhir"`.

## Rule 4: Database Rules (Neon PostgreSQL + Drizzle)

- **Driver Transaksi & Singleton Pool:** Gunakan `Pool` (`drizzle-orm/neon-serverless`) dengan `DATABASE_URL` (`-pooler`) untuk runtime agar `db.transaction(...)` interaktif berjalan penuh, dan `DIRECT_DATABASE_URL` untuk migrasi `drizzle-kit`. Wajib gunakan singleton `Pool` dengan guard `globalThis` (mencegah kebocoran koneksi saat HMR `dev`), pasang handler `pool.on('error', ...)` ke Pino logger (`src/server/logging/logger.ts`), dan sediakan cleanup `pool.end()` untuk graceful shutdown.
- **Konfigurasi Pool & Statement Timeout via `.env`:** Seluruh parameter pool dan batas eksekusi query (`DB_POOL_MAX`, `DB_POOL_IDLE_TIMEOUT_MS`, `DB_POOL_CONNECTION_TIMEOUT_MS`, `DB_STATEMENT_TIMEOUT_MS`) wajib didefinisikan di `.env` dan divalidasi di `src/server/env.ts`—dilarang hardcode.
- **Jangan Panggil LLM di Dalam Transaksi DB:** Jalankan Gemini Stage 1 & Stage 2 di luar transaksi; buka `db.transaction(...)` singkat hanya untuk commit `chat_turns` + update `tutor_sessions` agar slot pool hanya ditahan beberapa milidetik.
- **Append-Only Research Logs:** `chat_turns` dan `consent_records` bersifat insert-only selama eksperimen (tidak ada `UPDATE`/`DELETE`).
- **Indexing Wajib Sejak Skema:** Setiap tabel di `src/server/db/schema.ts` wajib mendefinisikan `uniqueIndex` dan composite `index` sesuai pola query utama (`WHERE`, `JOIN`, `ORDER BY`), antara lain `session(token)` & `session(userId, expiresAt)`, `consent_records(userId, protocolVersion)`, `tutor_sessions(userId, problemId, createdAt)` & `(condition, createdAt)`, `chat_turns(sessionId, turnIndex)` unique & `(createdAt, id)`, serta `blind_ratings(turnId, raterId)` unique & `(raterId, createdAt)`. **Dilarang** meng-index kolom teks/JSONB besar (`studentMessage`, `tutorResponse`, `extractedEvidence`) tanpa kebutuhan filter query eksplisit agar throughput `INSERT` tetap tinggi.
- **Zero N+1 Query:** **Dilarang** menjalankan query DB di dalam loop (`for`, `while`, `.map()`, `.reduce()`, atau `Promise.all` per-item `SELECT`). Pengambilan data relasional (`tutor_sessions` + `problems`, `chat_turns` + `blind_ratings`, ekspor RQ1, daftar rater/admin) wajib memakai `JOIN`, agregasi SQL, atau batched `inArray(...)` sehingga jumlah query tetap konstan `O(1)` terhadap jumlah baris (`N`), dan wajib diverifikasi pada test integrasi DB.
- **Paginate Every List (Wajib `.limit()`):** **Dilarang** menulis query daftar `SELECT` tanpa `.limit(...)` di `src/server/`. Gunakan **cursor/keyset pagination** (`cursor`, `limit`, `nextCursor`, `hasMore` dengan fetch `limit + 1` dan urutan deterministik seperti `(createdAt, id)` atau `(sessionId, turnIndex)`) untuk seluruh data append-only/bertumbuh (`chat_turns`, antrean rating, log, ekspor RQ1). **Offset pagination** (`page`, `limit`, `total`, `totalPages`) hanya diizinkan untuk daftar admin/katalog berukuran kecil. Batas `DB_DEFAULT_PAGE_LIMIT` dan `DB_MAX_PAGE_LIMIT` wajib berasal dari `.env`.
- **Observabilitas Slow Query (Tanpa Kebocoran PII):** Setiap eksekusi query wajib diukur durasinya; query dengan durasi melebihi `DB_SLOW_QUERY_THRESHOLD_MS` (`.env`) wajib dicatat lewat Pino `warn` dengan `requestId`, label operasi, dan `durationMs`. **Dilarang** mencatat parameter query mentah, pesan mahasiswa, atau PII di log slow query.
- **Queue Slow Queries & Isolasi Query Berat:** Query analitik/ekspor/agregasi berat (ekspor anonim RQ1, perhitungan Cohen's kappa, rekap admin) wajib melewati antrean konkurensi terbatas (`DB_HEAVY_QUERY_MAX_CONCURRENCY`, `DB_HEAVY_QUERY_QUEUE_LIMIT` di `.env`) agar tidak menghabiskan slot `DB_POOL_MAX` dan mengganggu latensi chat mahasiswa; tolak overflow dengan `503`/`408`. Ekspor dataset besar wajib menggunakan iterasi batch keyset/streaming yang dipadukan dengan `withTimeout` (`src/server/api/async-handler.ts`) dan `statement_timeout`.
- **Isolasi Branch Schema & Migrasi:** Pembuatan maupun perubahan skema (`src/server/db/schema.ts`) dan migrasi (`src/server/db/migrations/`) **wajib** dikerjakan pada branch kerja baru dari `dev` (misal `feat/db-schema`) yang diuji di Neon branch terpisah sebelum merge via Pull Request; dilarang mengerjakan implementasi skema langsung di `dev`, `pilot`, atau `main`.
- **Neon Branching:** Gunakan branch terpisah `dev`, `pilot`, dan `main` (production).

## Rule 5: Git Quality Gates, Commit, Branching, Lisensi, & CI/CT

- **Commit (Full Bahasa Indonesia):** Wajib mengikuti Conventional Commits dengan `<deskripsi>`, `body`, dan `footer` sepenuhnya dalam **Bahasa Indonesia** huruf kecil (`feat(policy): tambah pemetaan deterministik batas petunjuk hc0-hc3`, `fix(llm): tangani fallback json tahap 1 saat output tidak valid`), diverifikasi `commitlint`.
- **Aturan Branching:** Gunakan tiga branch utama yang selaras dengan Neon (`dev` untuk integrasi pengembangan, `pilot` untuk uji pendahuluan, `main` untuk produksi/eksperimen utama yang terproteksi). Branch kerja wajib dibuat dari `dev` (`feat/*`, `fix/*`, `refactor/*`, `docs/*`, `test/*`, `chore/*`) dengan format `kebab-case`, atau `hotfix/*` dari `main` pasca-freeze—termasuk branch khusus untuk setiap pembuatan/perubahan skema DB dan migrasi. Merge ke branch utama wajib via Pull Request (`.github/PULL_REQUEST_TEMPLATE.md`) dan hapus branch kerja setelah merge.
- **Lisensi & Kontributor:** Repositori bersifat **non-open-source** (lihat `LICENSE`). Kontributor diperbolehkan mengajukan Pull Request dengan mengikuti seluruh standar di `CONTRIBUTING.md`, `SECURITY.md`, dan persetujuan kontribusi di `LICENSE`.
- **Pre-commit & Pre-push (Lefthook):** `pre-commit` menjalankan `oxfmt --check`, `oxlint`, `bunx tsc --noEmit`, dan `bun run check:rules`; `pre-push` menjalankan `bun run test:unit`.
- **CI & CT (`.github/workflows/`):**
  - **CI (`ci.yml`):** Berjalan otomatis pada setiap `push`/`pull_request` ke `main`, `pilot`, dan `dev` untuk memverifikasi `format:check`, `lint`, `typecheck`, `check:rules`, `commitlint` PR, `test:coverage` (`lcov`), dan `build`. Khusus `push` ke branch `main`, CI melanjutkan ke analisis **SonarCloud** (`sonar-project.properties`, `Facalder_ceiltutor`) sesuai batas Free Plan.
  - **CT (`ct.yml`):** Berjalan pada `push`/`pull_request` ke `pilot`/`main`, jadwal malam harian, dan pemicu manual untuk menjalankan `test:coverage`, `check:rules`, `bun audit --audit-level=high`, serta Playwright E2E / matriks _Equivalence Partitioning_.
- **Experiment Freeze:** Setelah pilot study selesai, lakukan code & prompt freeze dengan tag Git `v1.0.0-experiment-frozen`.

## Rule 6: Environment Discipline, Zero Comments, & Modularity

- **Selalu Gunakan `.env`:** Seluruh secret, URL layanan, konfigurasi database (pool, timeout, pagination limit, slow-query threshold/queue), parameter LLM (`model`, `temperature`, `topP`, timeout), rate limit, dan konstanta operasional yang bergantung pada environment wajib didefinisikan di `.env` dan divalidasi lewat Zod. Hanya konstanta domain eksperimen yang bersifat tetap dan non-sensitif (misal enum `HC0–HC3`) yang boleh berada di `src/shared/constants.ts`.
- **Zero Comments di Kode:** Dilarang menulis komentar dalam bentuk apa pun (`//`, `/* ... */`, `/** ... */`, `{/* ... */}`) di dalam file kode (`src/`, `tests/`) maupun konfigurasi `.ts`/`.tsx`/`.mjs` milik proyek. Jaga kejelasan kode lewat penamaan variabel, tipe, dan pemecahan fungsi yang deskriptif; simpan penjelasan arsitektur atau rasional teknis di `docs/`.
- **Maksimal 300 LOC per File:** Setiap file source code maksimal **300 line of code (LOC)**. Jika sebuah file melebihi atau mendekati 300 baris, wajib dipecah menjadi modul/file yang lebih kecil dan modular sesuai tanggung jawabnya (misal memisahkan `schema`, `types`, `helpers`, `handlers`, `hooks`, `components`).
- **Kompleksitas Rendah, Switch-Case, & Batas Kedalaman `if`:** Terapkan disiplin `ponytail` agar kode tetap sederhana, langsung, YAGNI, dan mudah dibaca. Hindari _over-engineering_, abstraksi berlapis yang tidak perlu, micro-file `< 50` LOC (kecuali file tipe terdedikasi `<feature>.types.ts`/`types.ts`, isolasi blinding, atau untuk menjaga batas 300 LOC), maupun _nested branching_ yang dalam (maksimal **4 kedalaman `if`** per fungsi, dengan `else if` tetap datar — diverifikasi otomatis via `check:rules`). Gunakan `switch-case` atau _lookup table_ disertai _early return_ dan fungsi kecil ber-tanggung-jawab tunggal. Lint (`.oxlintrc.json`) juga mewajibkan zero explicit `any`, `===` (`eqeqeq`), `prefer-const`, dan `no-var`.
- **Drizzle Type Derivation (Tanpa Duplikasi Tipe Row):** Turunkan tipe row DB dan input repository langsung dari skema Drizzle (`typeof table.$inferSelect` / `$inferInsert` dengan `Pick`/`Omit`) alih-alih menulis ulang interface `*RowRecord` atau `Insert*Input` manual.

## Rule 7: Backend Pattern & Layer Architecture (Berlaku Seluruh Modul)

- **Pemisahan Core Infrastructure vs Domain Modules:** `src/server/{api,auth,cache,db,llm,logging,policy,rate-limit}/` adalah infrastruktur lintas-modul; seluruh fitur bisnis wajib dikelompokkan berbasis fitur di `src/server/modules/<feature>/` dengan tiga layer tegas: **Controller → Service → Repository** menggunakan _plain exported object_ atau fungsi bernama (dilarang `interface I*Repository`/`I*Service` atau DI container berat). Jika file mendekati 300 LOC, pecah menjadi `.helpers.ts` / `.types.ts` atau sub-service berdomain jelas.
- **Dedicated Module Types (`<feature>.types.ts`):** Setiap modul di `src/server/modules/<feature>/` wajib menyatukan seluruh deklarasi tipe ter-ekspornya (`Row`, `Input`, `Filter`, `Projection`, `Result`) pada satu file terdedikasi `<feature>.types.ts` yang **murni tipe** (`import 'server-only'`, hanya `import type` dan `export type`/`export interface`, tanpa `hono` maupun kode runtime). Hanya `*Deps` (`*ServiceDeps`, `*GateDeps`) dan `Create*ControllerOptions` yang tetap ko-lokasi bersama factory controller/service-nya.
- **Reuse Infrastruktur Bersama & Strict Blinding:** Wajib memakai `RequestActorContext` (`@/server/auth/permissions`) + `extractRequestActor` (`@/server/auth/session-guard`, dilarang menulis `extractActor` lokal di controller) serta `insertAuditLog` (`@/server/db/audit`, dilarang mengimpor tabel `auditLogs` langsung di `src/server/modules/**` selain `audit-logs.repository.ts` dan type-only di `audit-logs.types.ts`). Semua DTO ter-_blinding_ (`student`, `moderator`, `rater`, `exports`, `auth`) wajib mempertahankan _explicit field allowlist_ (dilarang object spread `{ ...row }`).
- **Controller (`*.controller.ts`):** Mengekspor Hono sub-app yang di-_chain_ (`new Hono<AppEnv>().get(...).post(...)`) dan di-_mount_ berantai pada `createApiApp()` di `src/server/api/app.ts` (`AppType`). Controller hanya menangani HTTP, middleware `requireAuth` & `requirePermission(...)` langsung di rute (dilarang menyuntikkan opsi `requirePermissionMiddleware`), rate-limit, validasi input via `zValidator(target, schema, zodValidationHook)` memakai schema dari `src/shared/`, handler langsung `async (c) => ...` (dengan `withTimeout` di dalam handler/service bila butuh timeout), dan respons terstandar `jsonOk`/`jsonCreated`. **Dilarang** mengimpor `drizzle-orm`, `@/server/db/*`, `*.repository`, `@/server/llm/*`, `@/server/policy/*`, membaca `c.req.json()` mentah tanpa `zValidator`, atau menulis `try-catch` boilerplate HTTP.
- **Service (`*.service.ts`):** Menampung seluruh _business logic_, pengecekan permission RBAC (`assertRolePermission`), resolusi konfigurasi (`resolveEffectiveConfigSet`), orkestrasi `policy/` & `llm/`, kontrol `getDb().transaction(...)` singkat (di luar panggilan LLM), audit/activity logging (`recordAuditLog` default `insertAuditLog`), dan pemetaan DTO ter-_blinding_. Dilarang mengimpor repository dari modul lain (`@/server/modules/<other>/*.repository`); komunikasi antar-modul wajib melalui layer service/lookup modul terkait. Kegagalan bisnis wajib melempar subclass `AppError` (`src/server/api/errors.ts`), bukan `Error` generik; `try-catch` hanya diizinkan untuk _graceful degradation_ atau failover eksternal. **Dilarang** mengimpor `hono`, `Context`, atau helper HTTP (`jsonOk`/`jsonFail`).
- **Repository (`*.repository.ts`):** Murni interaksi DB Drizzle menggunakan `getDb()` atau parameter opsional `executor: DbExecutor = getDb()` (`src/server/db/index.ts`), dengan kewajiban `measureDbQuery`/`runHeavyDbQuery`, `.limit(...)` + `buildCursorPage`/`buildOffsetPage`, zero N+1, dan filter `isNull(table.deletedAt)` secara default pada tabel mutable. **Dilarang** mengimpor `hono`, `@/server/api/*`, `@/server/llm/*`, `@/server/policy/*`, `*.service`, `*.controller`, maupun repository modul lain.
- **Kontrak DTO & Single HTTP Client (`src/shared/` + `apiClient`):** Kontrak request/response lintas client–server wajib didefinisikan di `src/shared/` (termasuk proyeksi minimal _Strict Blinding_ mahasiswa). Frontend (`src/features/*/api/*.ts`) wajib mengonsumsi API melalui `apiClient` (`src/lib/axios.ts`) + TanStack Query, **dilarang** memakai Hono `hc` (`hono/client`).
- **Penegakan Statis (`check:rules`):** Batas import antar-layer backend & frontend, aturan pemisahan file tipe terdedikasi (`*.types.ts`/`types.ts`), larangan cross-module repo, larangan `hono/client`/`@radix-ui/*`/`fetch`/`useFetch`/`c.req.json()`, `extractRequestActor`, `requirePermission` langsung, `insertAuditLog`, isolasi `Pool`/`@google/genai`, larangan `'use server'` & akses `process.env` langsung, `import 'server-only'`, _zero comments_, max kedalaman `if` (`<= 4`), dan batas 300 LOC diverifikasi otomatis oleh `scripts/check-code-rules.ts` (`backend-pattern-rules.ts`, `frontend-pattern-rules.ts`, `complexity-rules.ts`).

## Rule 8: Design System, Anti-Slop AI, & CSS Architecture (`docs/design-spec.md` & `docs/antislop-ai.md`)

- **Single Source of Truth Desain & Anti-Slop:** Seluruh aturan visual, riset UX per persona, hierarki tipografi, palet warna OKLCH, arsitektur breakpoint (_mobile-first_, tablet, laptop, wide screen), sistem gerak/material, aksesibilitas, dan komposisi UI diatur di **[docs/design-spec.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/design-spec.md)**, disertai aturan pencegahan pola generik AI (20 tanda AI slop & anti-_pile-up_) di **[docs/antislop-ai.md](file:///home/calderaly/Caldera/Project/Ceiltutor/v2/ceiltutor/docs/antislop-ai.md)**.
- **Pemisahan File CSS Tailwind v4 (`src/app/css/`):**
  - `src/app/css/color.css`: seluruh definisi warna semantik `:root`, `.dark`, `@media (prefers-contrast: more)`, dan `@theme inline` (`--color-*`) menggunakan palet Tailwind `blue-*` dan `neutral-*`.
  - `src/app/css/typography.css`: definisi `--font-*`, `--tracking-*`, serta `@utility` tipografi (`type-*`, `prose-measure`).
  - `src/app/css/globals.css`: entry CSS tunggal yang mengimpor `tailwindcss`, `tw-animate-css`, `shadcn/tailwind.css`, `./color.css`, dan `./typography.css`, serta menampung radius, animasi, dan `@utility` berulang untuk seluruh halaman, layout, komponen, dan preview Ladle (`.ladle/components.tsx`).
- **Tailwind-Only & Komponen Base UI:** Seluruh gaya wajib memakai utility Tailwind v4 / token semantik dari `docs/design-spec.md` (dilarang hardcode warna mentah, `space-x-*`/`space-y-*`, tag `<hr>`, atau stylesheet ad-hoc di luar 3 file CSS di atas; pisahkan konten dengan whitespace, kontras permukaan, tipografi, borderless card, atau zebra striping kecuali pada menu dropdown sempit, footer, dan ruang padat data). Komponen `shadcn` (`base-nova`) dan custom di `src/components/ui/**` wajib memakai `@base-ui/react`, bebas komentar, `<= 300` LOC, serta diverifikasi lewat `bun run ui:build` (Ladle).
- **Bare Primitive First (Zero Ad-Hoc Style Until Needed):** **Dilarang menambahkan `className` / style ad-hoc apa pun pada komponen UI (`Button`, `Badge`, `Card`, `Field`, `Form`, `Input`, `Textarea`, `SelectTrigger`, `Switch`, `SheetContent`, `Pre`, `Kbd`, `DataTable`) sampai benar-benar dibutuhkan untuk tata letak atau struktur** (`flex`/`grid`/`gap-*`/`min-w-0`/`truncate`/ukuran responsif filter toolbar/tinggi scroll `max-h-*`), dan gunakan varian bawaan primitif serta `@utility` resmi (`type-*`, `prose-measure`, `zebra-rows`, `scroll-contain`) secara seragam di setiap layar. Dilarang menambahkan `text-[11px]`/`text-xs` pada `Badge` maupun teks metadata (`type-meta` min `13px`), kotak `<label className="rounded-lg border ...">` ad-hoc untuk `Switch` (wajib `<Field orientation="horizontal">` + `<FieldLabel>` + `<Switch>`), `<pre>` manual (wajib `<Pre>` / `<CodeProse>`), `<form className="flex flex-col gap-...">` (wajib `<Form>` + `<FieldGroup>`), atau `divide-y` / sub-kotak berborder di dalam `<Card>` (`bg-surface rounded-xl` matte tanpa border).
- **Aksesibilitas Formulir, Placeholder, Fokus, & Ikon (Semua Role Frontend):**
  - Setiap `<Input>`, `<Textarea>`, `<InputGroupInput>`, `<InputGroupTextarea>`, `<Select>`, dan `<InputOTP>` pada layar role (`src/features/**`, `src/components/layout/**`) wajib memiliki `name` yang bermakna; kontrol teks/angka (`type !== 'file'`) wajib memiliki `autoComplete` eksplisit (`"off"` untuk entri operasional/riset, token standar untuk login/password) serta `placeholder` berformat contoh/instruksi konkret yang diakhiri karakter elipsis tunggal `…` (bukan `...`).
  - Input angka wajib menyertakan `inputMode` (`"numeric"` / `"decimal"`); input kode/ID/NIM/email/password/token/Markdown/JSON wajib menyertakan `spellCheck={false}` dan `translate="no"`.
  - Validasi field wajib menghubungkan `<Field data-invalid={...}>`, `aria-invalid`, `FieldDescription` (`id` + `aria-describedby` melalui `buildFieldDescribedBy`), `FieldError`, dan `<Form>` memindahkan fokus otomatis ke kontrol tidak valid pertama saat submit gagal.
  - Setiap `<SelectContent>` wajib membungkus opsi dengan `<SelectGroup>`, dan `<SelectTrigger>` yang terhubung ke `<FieldLabel htmlFor={id}>` dilarang menduplikasi `aria-label`. Tombol bersihkan (_clear button_) wajib mengembalikan fokus ke input/trigger pemicunya, sheet formulir yang dapat diedit wajib memasang `useUnsavedGuard` (`SheetUnsavedGuard`), seluruh ikon dekoratif `*Icon` wajib `aria-hidden="true"`, dan `transition-all` dilarang keras (diverifikasi otomatis via `check:rules`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
