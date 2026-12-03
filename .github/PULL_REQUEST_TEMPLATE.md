## Ringkasan Perubahan

<!-- Jelaskan perubahan yang dilakukan dan alasan teknis/risetnya dalam Bahasa Indonesia -->

## Tipe Perubahan

- [ ] `feat`: Fitur baru
- [ ] `fix`: Perbaikan bug
- [ ] `refactor`: Penyederhanaan kode / pemecahan modul
- [ ] `docs`: Pembaruan dokumentasi (`docs/` atau panduan repo)
- [ ] `test`: Penambahan atau perbaikan pengujian (unit / integration / E2E / load)
- [ ] `ci`: Perubahan CI/CT atau tooling
- [ ] `chore`: Pemeliharaan konfigurasi atau dependensi

## Referensi Terkait

- Issue / Checkpoint (`logs/checkpoints/...`):
- ADR / Dokumen (`docs/...`):

## Checklist Wajib CeilTutor

- [ ] Pesan commit mengikuti Conventional Commits **full Bahasa Indonesia**
- [ ] Seluruh konfigurasi, URL, secret, dan batas operasional menggunakan `.env` + validasi Zod (tidak ada hardcode)
- [ ] Kode bebas komentar (`0` komentar di `src/`, `tests/`, `scripts/`, dan config `.ts`)
- [ ] Setiap file kode berukuran maksimal `300` LOC dan memiliki kompleksitas rendah
- [ ] Seluruh file di `src/server/**` diawali `import 'server-only'`
- [ ] Integritas eksperimen & _blinding_ terjaga (tidak membocorkan `condition` / `HC0–HC3` ke klien mahasiswa)
- [ ] Pemeriksaan keamanan (`/security-audit`) telah dilakukan pada perubahan API, auth, `.env`, logging, cache, rate limiter, atau state klien
- [ ] Pemeriksaan lokal lulus: `bun run format:check`, `bun run lint`, `bun run typecheck`, `bun run check:rules`, `bun run test`, dan `bun run build`

## Bukti Pengujian

<!-- Cantumkan ringkasan hasil test atau tangkapan layar UI jika menyentuh frontend -->
