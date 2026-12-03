# API Contract Standard (`/api/v1/*`)

## Format Envelope

Setiap endpoint Hono wajib mengembalikan format terstandar dari `src/shared/api-contract.ts`:

- **Sukses:** `{ "success": true, "data": ... }`
- **Gagal:** `{ "success": false, "error": { "code": "...", "message": "...", "details"?: ... } }`

## Aturan Blinding Response Mahasiswa

Endpoint chat mahasiswa hanya mengembalikan payload minimal (`{ turnId, tutorResponse, createdAt }`) tanpa field `condition`, `lockedCeiling`, `extractedEvidence`, maupun `promptVersion`.

## Graceful Degradation

Jika pemanggilan Gemini API timeout (>20 detik) atau terkena rate limit (`429`), backend mengembalikan error terstruktur tanpa menyimpan giliran rusak ke `chat_turns`, dan frontend menampilkan pesan ramah berbahasa Indonesia sambil mempertahankan teks input mahasiswa.
