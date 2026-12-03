# ADR-002: Standarisasi Backend Pattern `Controller → Service → Repository` Berbasis Fitur di Hono

- **Status:** Accepted
- **Tanggal:** 2026-12-04

## Konteks

Proyek CeilTutor terus berkembang ke berbagai modul domain (`auth`, `consent`, `problems`, `lab-sessions`, `sessions`, `chat`, `tam`, `ratings`, `admin`, `exports`, `session-monitor`). Tanpa aturan batas layer yang seragam, route handler Hono berisiko mencampur validasi HTTP, kueri Drizzle langsung, pemanggilan LLM, dan kebocoran field eksperimen (_blinding leak_). Selain itu, perlu keputusan tegas mengenai sinkronisasi kontrak API dengan frontend antara Hono RPC (`hc`) dan `apiClient` (Axios + TanStack Query) yang sudah ditetapkan di `AGENTS.md` Rule 1.

## Keputusan

1. **Struktur Berbasis Fitur (`src/server/modules/<feature>/`):**
   - Infrastruktur inti tetap terpusat di `src/server/{api,auth,cache,db,llm,logging,policy,rate-limit}/`.
   - Fitur bisnis dipecah ke modul domain berisi `<feature>.controller.ts`, `<feature>.service.ts`, dan `<feature>.repository.ts` (serta `.types.ts`/`.mapper.ts` jika diperlukan agar tetap ≤ 300 LOC), memakai _plain exported object_ atau fungsi bernama tanpa interface `I*Repository` atau DI container berat.
2. **Strict Layer Boundaries:**
   - **Controller:** Hono sub-app ter-_chain_, hanya menangani HTTP, middleware, `zValidator(..., zodValidationHook)`, handler langsung `async (c) => ...` (dengan `withTimeout` bila perlu agar inferensi `c.req.valid(...)` utuh), dan `jsonOk`/`jsonCreated`. Dilarang mengakses DB, repository, LLM, atau policy engine langsung.
   - **Service:** _Framework-agnostic_ (dilarang mengimpor `hono` atau helper HTTP), menampung business logic, kontrol `db.transaction(...)` singkat di luar LLM call, pemetaan DTO ter-_blinding_, dan melempar subclass `AppError`.
   - **Repository:** Murni kueri Drizzle dengan injeksi opsional `executor: DbExecutor = getDb()`, wajib memakai `measureDbQuery`/`runHeavyDbQuery`, pagination `.limit()`, zero N+1, dan filter `isNull(deletedAt)`.
3. **Kontrak DTO `src/shared/` + Axios `apiClient` (Bukan Dual-Client dengan `hc`):**
   - Frontend tetap memakai `apiClient` (`src/lib/axios.ts`) + TanStack Query + `normalizeApiError` dengan schema DTO bersama di `src/shared/` agar batas _Strict Blinding_ eksplisit dan format envelope `{ success, data/error, meta }` konsisten.
   - Controller dan `createApiApp()` tetap me-chain `.route()` dan mengekspor `AppType` agar kompatibel dengan pengujian `app.request()` dan tetap menjaga keteraturan tipe Hono.
4. **Penegakan Otomatis:**
   - Aturan import antar-layer, isolasi `Pool`/`@google/genai`, larangan `'use server'`, dan larangan `process.env` langsung ditegakkan secara statis via `scripts/backend-pattern-rules.ts` dalam `bun run check:rules`.

## Konsekuensi

- **Positif:** Service dan pure policy engine dapat di-unit-test tanpa mock Hono `Context`; batas _blinding_ dan transaksi DB terkontrol di satu layer; pelanggaran arsitektur tertangkap sebelum commit via Lefthook & CI.
- **Negatif:** Perubahan tipe request/response memerlukan pembaruan schema/DTO di `src/shared/` dan modul `src/server/modules/<feature>/` secara eksplisit (bukan otomatis via `hc`), yang memang disengaja demi keamanan kontrak riset.
