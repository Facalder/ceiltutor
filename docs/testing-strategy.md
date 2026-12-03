# Testing Strategy

1. **Unit Tests (`tests/unit/`, Vitest):**
   - Coverage 100% pada `src/server/policy/` (reducer bukti kumulatif & transisi deterministik `HC0–HC3`).
   - Validasi skema Zod output Stage 1 & fungsi anonimisasi ekspor blind rating.
2. **Integration Tests (`tests/integration/`, Vitest):**
   - Pengujian route Hono (`/api/v1/*`) dengan mock LLM dan pengujian kontrak blinding payload mahasiswa.
3. **E2E & Black-Box EP (`tests/e2e/`, Playwright):**
   - Alur penuh mahasiswa (Login -> Consent -> Soal Go/Java -> Chat -> TAM) serta pemetaan `docs/ep-test-matrix.md`.
4. **Concurrency Load Test (`tests/load/`, Bun):**
   - Simulasi 30 sesi paralel untuk memverifikasi ketahanan rate limit, timeout, dan konsistensi log database.
