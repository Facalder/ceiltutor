# API Contract Standard (`/api/v1/*`)

## Format Envelope

Setiap endpoint Hono wajib mengembalikan format terstandar dari `src/shared/api-contract.ts` melalui helper `jsonOk`, `jsonCreated`, atau `jsonFail` (`src/server/api/response.ts`):

- **Sukses:** `{ "success": true, "data": ..., "meta": { "requestId": "...", "timestamp": "..." } }`
- **Gagal:** `{ "success": false, "error": { "code": "...", "message": "...", "details"?: ... }, "meta": { "requestId": "...", "timestamp": "..." } }`

## Pola Controller, Validasi, & Error Handling

1. Setiap modul fitur berada di `src/server/modules/<feature>/` dengan pemisahan `Controller → Service → Repository` dan di-_mount_ secara berantai di `createApiApp()` (`src/server/api/app.ts`).
2. Setiap endpoint yang menerima `json`, `query`, atau `param` wajib memvalidasi input menggunakan `zValidator(target, schema, zodValidationHook)` dengan schema Zod dari `src/shared/`.
3. Handler ditulis langsung sebagai `async (c) => ...` (gunakan `withTimeout` dari `src/server/api/async-handler.ts` bila butuh timeout eksplisit; jangan bungkus handler tervalidasi dengan `asyncHandler` agar inferensi tipe `c.req.valid(...)` tetap utuh). Tidak boleh ada `try-catch` boilerplate HTTP; seluruh domain error dilempar dari Service sebagai subclass `AppError` (`src/server/api/errors.ts`) dan ditangani terpusat di `globalErrorHandler`.
4. Konsumsi API di frontend wajib melalui `apiClient` (`src/lib/axios.ts`) + TanStack Query + normalisasi error `normalizeApiError` (`src/shared/api-error.ts`).

## Aturan Blinding Response Mahasiswa

Endpoint chat mahasiswa hanya mengembalikan payload minimal (`{ turnId, tutorResponse, createdAt }`) tanpa field `condition`, `lockedCeiling`, `extractedEvidence`, maupun `promptVersion`.

## Graceful Degradation

Jika pemanggilan Gemini API timeout (>20 detik) atau terkena rate limit (`429`), backend mengembalikan error terstruktur tanpa menyimpan giliran rusak ke `chat_turns`, dan frontend menampilkan pesan ramah berbahasa Indonesia sambil mempertahankan teks input mahasiswa.

## Filterisasi Feedback & Privasi Error Klien

1. **Redaksi Pesan Teknis & Proxy (`normalizeApiError`):** Kesalahan `status >= 500` dan exception JavaScript (`CLIENT_ERROR`) wajib dinormalisasi ke pesan netral Bahasa Indonesia tanpa meneruskan pesan runtime mentah, HTML gateway, atau stack trace ke UI.
2. **Pembatasan `requestId` (`Ref:` / `Referensi:`):** Fungsi `formatApiFeedback` dan `notifyApiError` hanya boleh menampilkan `requestId` ketika `status >= 500`; seluruh kesalahan klien/autentikasi `4xx` (`400`, `401`, `403`, `404`, `408`, `409`, `429`) dan error jaringan wajib menyembunyikan UUID referensi agar tidak membebani maupun membocorkan pelacakan internal kepada pengguna.
3. **Pemisahan Pembersihan `401` vs Toast Global:** `makeQueryClient` memisahkan hook `onUnauthorized` (selalu membersihkan cache non-auth, me-reset sesi klien, dan menghapus draf `sessionStorage` pada `401`) dari `onError` toast global yang menghormati `meta.suppressGlobalErrorToast` (pada query maupun mutation) serta menekan toast `401` saat pengguna berada di `/login` atau melakukan logout sesi yang sudah berakhir.
